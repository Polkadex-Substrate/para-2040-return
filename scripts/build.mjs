// Copyright (C) 2026 The Polkadex Authors.
// Builds the para 2040 referendum call from a Polkadex snapshot and Asset Hub / relay state.
// Usage: node build.mjs --snapshot <pdex-snapshot.json> [--ah-block 0x..] [--relay-block 0x..] [--out <dir>]
// Same snapshot and heads in, same call out: every read is pinned and every list is sorted.
import { blake2AsHex, createKeyMulti, sortAddresses } from '@polkadot/util-crypto';
import { u8aToHex } from '@polkadot/util';
import {
  ACCOUNTS, ASSETS, ASSET_ID, COUNCIL, ENDPOINTS, NEVER_PAY_REASON, PARA, assert, callWeight, connect, hex, json, multi,
  parseArgs, parseUnits, readJson, sovereign, ss58, units, weightPct, writeOut, xcmToRelay,
} from './lib.mjs';
import { AH_CHECK_ACCOUNT, AH_PARA, FOLLOW_UP, FOLLOW_UP_ID, SWEEP_AH_FEES, followUpCall, relayLegCall, sweepDryRun, sweepProgram, teleportDryRun } from './relayleg.mjs';

// The late withdrawal is paid to its relay destination (14QvqdDw…), decided 6 Dec. 'polkadex_account' pays esmaiDTZP….
export const LATE_WITHDRAWAL_PAYEE = 'relay_destination';
// Where the relay leg sends the DOT of the para account and the manager's deposit. 'asset_hub_sweep', decided 14 Dec and
// changed 15 Dec: the para account's DOT and the deposit, which only Root can move, go to the Council multisig on Asset
// Hub in one teleport whose fees come out of the DOT itself, the para account is reaped, the manager keeps its own DOT
// on the relay, and C also sweeps the manager's DOT on Asset Hub. The earlier designs stay reproducible:
// 'asset_hub_teleport' (two teleports, each sender keeping a margin) and 'relay_multisig' (the multisig on the relay).
export const RELAY_DOT_DESTINATION = 'asset_hub_sweep';
const TELEPORT_MARGIN = 10n ** 9n;   // 0.1 DOT each teleporting account keeps for the relay's delivery fee, taken after the DOT
const SWEEP_WEIGHT_HEADROOM = 5n;   // xcm_pallet.execute's max_weight: five times the program's weight at the relay head
// Asset accounts of the sibling outside the five tokens that go back to a named receiver. Every other asset account the
// sibling holds at the build head goes to the multisig. Each is emptied before the last DOT sweep, so the sibling keeps
// no consumer reference and the last balances.transfer_all reaps it. An asset that reaches the sibling after the build
// is not in the call: it keeps the sibling open, with the existential deposit if it holds a consumer reference.
const RETURNS = [{ id: 31337, to: '15AkdzR1XwZq87tUYdPdSnBvZpZcEaDYKEhaepLmbRGpYHpa' }];
const MAX_CONSUMERS = 64;          // Asset Hub frame_system::Config::MaxConsumers (runtime source; not in metadata)
const PART_SHARE = 2n;             // each scheduled part stays at or under MaximumWeight / 2 in both dimensions
const PRIORITY = 63;               // scheduler priority of the parts (the referenda enactment uses 63 too)
const PART_AFTER = 1;              // schedule_after offset of each part: C schedules part 1 and each part schedules the
                                   // next, so a part runs 2 relay blocks after the one that scheduled it
// The payout groups, in chain order: DOT lines and the top-ups first, then USDC, DED and PINK; then USDT. No line of
// one group needs a line of the other (the top-ups precede the DED and PINK lines they fund), so the order between the
// groups does not matter for any line. A group over the part limit is split by weight.
const GROUPS = [['DOT', 'topup', 'USDC', 'DED', 'PINK'], ['USDT']];
const WITNESS_HEADROOM = 2n;       // C's weight witness is this many times its measured weight, so a runtime upgrade that
                                   // raises weights before enactment does not fail it with InvalidCallWeightWitness
const TRACKS = { whitelisted: 'WhitelistedCaller', root: 'Root' };
const KIND_ORDER = ['holder', 'late_sender', 'late_withdrawal', 'old_deposit', 'topup'];

async function pinned(endpoints, block) {
  const api = await connect(endpoints);
  const hash = block ?? (await api.rpc.chain.getFinalizedHead()).toHex();
  const at = await api.at(hash);
  const number = (await api.rpc.chain.getHeader(hash)).number.toNumber();
  assert(at.runtimeVersion.specVersion.eq(api.runtimeVersion.specVersion), 'pinned block runs the latest runtime');
  return { api, at, head: { number, hash, spec: at.runtimeVersion.specVersion.toNumber() } };
}

// Every claim on the sibling account before exclusions: Polkadex holders, late senders, late withdrawal, old deposits.
function claims(snap, dec) {
  const out = [];
  const scale = (sym) => 10n ** BigInt(12 - dec[sym]);
  for (const [sym] of ASSETS) {
    for (const h of snap.holders[sym]) {
      const claim12 = BigInt(h.balance);
      out.push({ pubkey: h.pubkey, asset: sym, claim12, amount: claim12 / scale(sym), kind: 'holder', pdex: true,
        source: `Polkadex #${snap.block} Assets.Account` });
    }
  }
  const late = new Map();
  for (const r of snap.late_deposits.rows) {
    const e = late.get(hex(r.beneficiary)) ?? { amount: 0n, blocks: [] };
    e.amount += parseUnits(r.dot, 10);
    e.blocks.push(r.relay_block);
    late.set(hex(r.beneficiary), e);
  }
  for (const [pubkey, e] of late) {
    out.push({ pubkey, asset: 'DOT', claim12: e.amount * 100n, amount: e.amount, kind: 'late_sender', pdex: false,
      source: `relay transfers to 2040 at #${e.blocks.join(' #')}` });
  }
  // Withdrawals of the five tokens burned on Polkadex after 2040's last block (snapshot late_withdrawals): each is a claim
  // of the account its destination names. The one of 17 Jan 2025 (snapshot late_withdrawal) is paid per its setting.
  const lw = snap.late_withdrawal;
  const first = (w) => w.account === lw.relay_pubkey && w.symbol === 'DOT' && BigInt(w.amount_foreign) * 100n === BigInt(lw.dot_12);
  assert(snap.late_withdrawals.rows.filter(first).length === 1, 'the 17 Jan 2025 withdrawal is in the late withdrawals, once');
  for (const w of snap.late_withdrawals.rows) {
    assert(w.foreign_decimals === dec[w.symbol], `late withdrawal decimals ${w.symbol}`);
    const amount = BigInt(w.amount_foreign);
    if (first(w)) {
      out.push({ pubkey: LATE_WITHDRAWAL_PAYEE === 'relay_destination' ? lw.relay_pubkey : lw.polkadex_pubkey, asset: 'DOT',
        claim12: BigInt(lw.dot_12), amount: BigInt(lw.dot_12) / 100n, kind: 'late_withdrawal', pdex: false,
        source: `Polkadex #${lw.block} withdrawal by ${lw.polkadex_account} to ${lw.relay_destination}`,
        note: `payee ${LATE_WITHDRAWAL_PAYEE} (decided 6 Dec)` });
    } else {
      out.push({ pubkey: w.account, asset: w.symbol, claim12: amount * scale(w.symbol), amount, kind: 'late_withdrawal', pdex: false,
        source: `Polkadex withdrawal ${w.id} in the batch of #${w.batch} to ${w.destination}` });
    }
  }
  const old = new Map();
  for (const d of snap.old_deposits.filter((x) => x.layout === 'old' && ['DOT', 'USDT'].includes(x.symbol))) {
    assert(d.foreign_decimals === dec[d.symbol], `old deposit decimals ${d.symbol}`);
    const key = `${d.pubkey}|${d.symbol}`;
    old.set(key, (old.get(key) ?? 0n) + BigInt(d.amount_foreign));
  }
  for (const [key, amount] of old) {
    const [pubkey, sym] = key.split('|');
    out.push({ pubkey, asset: sym, claim12: amount * scale(sym), amount, kind: 'old_deposit', pdex: true,
      source: 'Polkadex TheaExecutor.ApprovedDeposits (old layout, never credited)' });
  }
  return out;
}

// Why a claim is not paid as a line, or null when it is.
function exclusion(c, ctx) {
  if (c.pubkey === ctx.multisig) return 'multisig: receives the sweep';
  if (c.pubkey === ctx.neverPay) return NEVER_PAY_REASON;
  if (ctx.pools.has(c.pubkey)) return `swap pool account (Polkadex AssetConversion pool ${ctx.pools.get(c.pubkey)}): no key signs for it on Asset Hub`;
  const tag = Buffer.from(c.pubkey.slice(2, 10), 'hex').toString('latin1');
  if (['modl', 'sibl', 'para'].includes(tag)) return `pallet or sovereign account (${tag})`;
  const acct = ctx.accounts[c.pubkey];
  if (c.pdex && acct && acct.proxies > 0 && acct.nonce === 0) return 'likely pure proxy (Polkadex proxies set, nonce 0)';
  if (c.amount < ctx.minimum[c.asset]) return 'below the Asset Hub minimum';
  return null;
}

// Asset Hub facts the lines depend on, at the pinned block.
async function ahFacts(at) {
  const q = at.query;
  const ed = at.consts.balances.existentialDeposit.toBigInt();
  const assets = {};
  for (const [sym, id] of ASSETS) {
    if (id === null) { assets[sym] = { id, decimals: 10, minBalance: ed, sufficient: true }; continue; }
    const d = (await q.assets.asset(id)).unwrap();
    assert(d.status.isLive, `${sym} asset is live`);
    assets[sym] = { id, decimals: (await q.assets.metadata(id)).decimals.toNumber(), minBalance: d.minBalance.toBigInt(),
      sufficient: d.isSufficient.isTrue, status: d.status.type,
      roles: { owner: d.owner.toString(), issuer: d.issuer.toString(), admin: d.admin.toString(), freezer: d.freezer.toString() } };
  }
  assert(assets.DOT.decimals === at.registry.chainDecimals[0], 'DOT decimals');
  const sib = await q.system.account(ACCOUNTS.sibling);
  const held = { DOT: sib.data.free.toBigInt() };
  const sibAssets = {};
  for (const [sym, id] of ASSETS.slice(1)) {
    const a = (await q.assets.account(id, ACCOUNTS.sibling)).unwrap();
    assert(a.status.isLiquid, `sibling ${sym} account is Liquid`);
    held[sym] = a.balance.toBigInt();
    sibAssets[sym] = a.reason.type;
  }
  assert(sib.data.reserved.isZero() && sib.data.frozen.isZero(), 'sibling has nothing reserved or frozen');
  const ids = (await q.assets.asset.keys()).map((k) => k.args[0].toNumber()).sort((a, b) => a - b);
  const other = (await multi(q.assets.account, ids.map((id) => [id, ACCOUNTS.sibling])))
    .map((a, i) => [ids[i], a]).filter(([id, a]) => a.isSome && !Object.values(ASSET_ID).includes(id))
    .map(([id, a]) => ({ id, balance: a.unwrap().balance.toBigInt(), reason: a.unwrap().reason.type }));
  const plan = await otherAssetFacts(q, other);
  const returns = plan.filter((r) => r.rule !== 'left');
  const left = plan.filter((r) => r.rule === 'left');
  const consumersAfter = sib.consumers.toNumber()
    - [...Object.values(sibAssets), ...returns.map((r) => r.reason)].filter((r) => r === 'Consumer').length;
  return {
    ed, assets, held, other, returns, left, asset_ids: ids, maxWeight: at.consts.scheduler.maximumWeight, blockWeights: at.consts.system.blockWeights,
    sibling: { ...sib.toJSON(), assetReasons: sibAssets, consumersAfterSweeps: consumersAfter, keepsEd: consumersAfter > 0,
      leftAssets: left.map((r) => r.id) },
    multisig: (await q.system.account(ACCOUNTS.multisig)).toJSON(),
  };
}

// The sibling's asset accounts outside the five, each with where the sweep part sends it: a RETURNS entry back to its
// receiver, which must be able to take its whole balance (asset live, both accounts Liquid, or a new account the
// receiver can hold); any other to the multisig when the asset is live and the sibling's account Liquid; otherwise it
// stays in the sibling ('left'), which then keeps its existential deposit.
async function otherAssetFacts(q, other) {
  const out = [];
  for (const o of other) {
    const d = (await q.assets.asset(o.id)).unwrap();
    const src = (await q.assets.account(o.id, ACCOUNTS.sibling)).unwrap();
    const r = RETURNS.find((x) => x.id === o.id);
    const movable = d.status.isLive && src.status.isLiquid;
    const base = { id: o.id, amount: src.balance.toBigInt(), reason: src.reason.type, decimals: (await q.assets.metadata(o.id)).decimals.toNumber() };
    if (r) {
      const dst = await q.assets.account(r.id, r.to);
      const dstSys = await q.system.account(r.to);
      assert(movable, `asset ${r.id} live and the sibling's account Liquid`);
      assert(dst.isSome ? dst.unwrap().status.isLiquid : dstSys.providers.toNumber() > 0 && src.balance.gte(d.minBalance),
        `asset ${r.id}: ${r.to} can receive it`);
      out.push({ ...base, rule: 'return', to: r.to, to_pubkey: hex(r.to), receiver_has_account: dst.isSome });
    } else if (movable) {
      out.push({ ...base, rule: 'multisig', to: ACCOUNTS.multisig, to_pubkey: hex(ACCOUNTS.multisig),
        receiver_has_account: (await q.assets.account(o.id, ACCOUNTS.multisig)).isSome });
    } else {
      out.push({ ...base, rule: 'left', to: null, to_pubkey: null, why: `asset ${d.status.type}, the sibling's account ${src.status.type}` });
    }
  }
  return out;
}

// Pre-checks each line against Asset Hub state; returns failing lines and each recipient's System.Account.
async function precheck(at, lines, facts) {
  const accts = [...new Set(lines.map((l) => l.pubkey))].sort();
  const sys = new Map((await multi(at.query.system.account, accts)).map((a, i) => [accts[i], a]));
  const assetLines = lines.filter((l) => l.asset !== 'DOT');
  const acc = await multi(at.query.assets.account, assetLines.map((l) => [facts.assets[l.asset].id, l.pubkey]));
  const failures = [];
  assetLines.forEach((l, i) => {
    const a = acc[i];
    const s = sys.get(l.pubkey);
    const info = facts.assets[l.asset];
    let why = null;
    if (a.isSome && !a.unwrap().status.isLiquid) why = `asset account ${a.unwrap().status.type}`;
    else if (a.isNone && l.amount < info.minBalance) why = `below min_balance ${info.minBalance} for a new asset account`;
    else if (a.isNone && !info.sufficient && s.consumers.toNumber() >= MAX_CONSUMERS - 2) why = `consumers ${s.consumers} >= MaxConsumers - 2`;
    l.hadAssetAccount = a.isSome;
    if (why) failures.push({ ...l, why });
  });
  for (const l of lines.filter((x) => x.asset === 'DOT')) {
    if (sys.get(l.pubkey).data.free.isZero() && l.amount < facts.ed) failures.push({ ...l, why: 'below ED for a new account' });
  }
  return { failures, sys };
}

const order = (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || (a.pubkey < b.pubkey ? -1 : a.pubkey > b.pubkey ? 1 : 0);

// The payout lines in call order, group by group (GROUPS): DOT, top-ups, USDC, DED, PINK, then USDT.
const groupOf = (l) => GROUPS.findIndex((g) => g.includes(l.kind === 'topup' ? 'topup' : l.asset));
function ordered(lines, topups) {
  const by = (key) => (key === 'topup' ? topups.slice().sort(order) : lines.filter((l) => l.asset === key).sort(order));
  return GROUPS.flat().flatMap(by);
}

function lineCall(api, l) {
  return l.asset === 'DOT'
    ? api.tx.balances.transferKeepAlive({ Id: l.pubkey }, l.amount)
    : api.tx.assets.transferKeepAlive(ASSET_ID[l.asset], { Id: l.pubkey }, l.amount);
}

// The sweeps, in call order: DOT (down to the ED while asset accounts remain), the four assets to the multisig, the
// other asset accounts to their receivers (otherAssetFacts), then DOT again (with no consumer left, this reaps the
// sibling).
function sweepList(remainder, returns) {
  const ms = hex(ACCOUNTS.multisig);
  return [{ asset: 'DOT', id: null, to: ms }, ...ASSETS.slice(1).filter(([sym]) => remainder[sym] > 0n).map(([sym, id]) => ({ asset: sym, id, to: ms })),
    ...returns.map((r) => ({ asset: String(r.id), id: r.id, to: r.to_pubkey })), { asset: 'DOT', id: null, to: ms }];
}

function sweepCalls(api, list) {
  return list.map((s) => (s.id === null ? api.tx.balances.transferAll({ Id: s.to }, false) : api.tx.assets.transferAll(s.id, { Id: s.to }, false)));
}

// The parts as scheduler tasks, built from the last: the sweep part is the sibling's dispatch alone, and each earlier
// part is a batch_all of its dispatch and the schedule_after of the next part. A part is in the agenda only once the
// part before it has run, so the sweep runs only after every payout part; a part the scheduler drops leaves what it and
// the later parts would move in the sibling. dispatch_as returns Ok whatever its transfers do, so the batch_all fails
// only if the schedule_after does, and then the part's own transfers are reverted with it.
function chain(api, dispatches) {
  const parts = [];
  for (let k = dispatches.length - 1; k >= 0; k--) {
    parts.unshift(k === dispatches.length - 1 ? dispatches[k]
      : api.tx.utility.batchAll([dispatches[k], api.tx.scheduler.scheduleAfter(PART_AFTER, null, PRIORITY, parts[0])]));
  }
  return parts;
}

// What chaining adds to a part's declared weight: batch_all over two calls and the schedule_after of the next part (the
// scheduler declares the same weight whatever call it schedules).
async function linkCost(api, at, sample) {
  const bare = await callWeight(at, sample);
  const linked = await callWeight(at, api.tx.utility.batchAll([sample, api.tx.scheduler.scheduleAfter(PART_AFTER, null, PRIORITY, sample)]));
  return { refTime: linked.refTime - bare.refTime, proofSize: linked.proofSize - bare.proofSize };
}
const asSibling = (api, calls) => api.tx.utility.dispatchAs({ system: { Signed: ACCOUNTS.sibling } }, api.tx.utility.forceBatch(calls));
const fits = (w, limit) => w.refTime <= limit.refTime && w.proofSize <= limit.proofSize;
const add = (a, b) => ({ refTime: a.refTime + b.refTime, proofSize: a.proofSize + b.proofSize });

// Splits the lines into parts at or under the limit (estimate from two samples per call kind, then exact check).
async function split(api, at, lines, limit) {
  const per = {};
  for (const kind of ['DOT', 'asset']) {
    const sample = lines.find((l) => (l.asset === 'DOT') === (kind === 'DOT'));
    if (!sample) continue;
    const one = await callWeight(at, asSibling(api, [lineCall(api, sample)]));
    const two = await callWeight(at, asSibling(api, [lineCall(api, sample), lineCall(api, sample)]));
    per[kind] = { line: { refTime: two.refTime - one.refTime, proofSize: two.proofSize - one.proofSize } };
    per.base = { refTime: one.refTime - per[kind].line.refTime, proofSize: one.proofSize - per[kind].line.proofSize };
  }
  const parts = [];
  let cur = [];
  let est = per.base;
  for (const l of lines) {
    const w = per[l.asset === 'DOT' ? 'DOT' : 'asset'].line;
    if (cur.length && !fits(add(est, w), limit)) { parts.push(cur); cur = []; est = per.base; }
    cur.push(l);
    est = add(est, w);
  }
  if (cur.length) parts.push(cur);
  for (let k = 0; k < parts.length; k++) {
    while (!fits(await callWeight(at, asSibling(api, parts[k].map((l) => lineCall(api, l)))), limit)) {
      (parts[k + 1] ??= []).unshift(parts[k].pop());
    }
  }
  return parts;
}

// The sweep's amount and xcm_pallet.execute's max_weight (SWEEP_WEIGHT_HEADROOM times the program's weight).
async function sweepPlanOf(at, api, amount) {
  const w = await at.call.xcmPaymentApi.queryXcmWeight(api.createType('XcmVersionedXcm', sweepProgram(amount)));
  assert(w.isOk, `the sweep program's weight on the relay: ${JSON.stringify(w.toJSON())}`);
  const programWeight = { refTime: w.asOk.refTime.toBigInt(), proofSize: w.asOk.proofSize.toBigInt() };
  return { amount, programWeight,
    maxWeight: { refTime: programWeight.refTime * SWEEP_WEIGHT_HEADROOM, proofSize: programWeight.proofSize * SWEEP_WEIGHT_HEADROOM } };
}

// The relay Root call (relayleg.mjs): clean 2040's HRMP channels, deregister it, send the para account's DOT, release
// the manager's deposit and send it on to the multisig, and schedule the clean-up of the stale PendingRefunds entry a
// day later. Whatever else the manager holds is recorded, not required: other reserves, holds, freezes or locks change
// nothing in the leg, and the clean-up's unreserve would release up to the deposit of another reserve into the
// manager's own free balance.
// With the teleport, the para account teleports all it holds but the relay ED and the margin, the manager the deposit
// less the margin; the call is then dry-run on the relay and its messages on Asset Hub (`ahAt`), for the exact fees.
// With the sweep, the manager sends exactly the deposit to the para account, whose program withdraws `amount`: what only
// Root can move, the para account's DOT (its reserved HRMP deposits are released by force_clean_hrmp first) and the
// deposit. The manager keeps its own DOT. The call is then dry-run on the relay and its message on Asset Hub
// (sweepDryRun), which also stops the build if the leg would not complete at the head.
async function relayCall(relay, ahAt) {
  const { api, at } = relay;
  assert(['asset_hub_sweep', 'asset_hub_teleport', 'relay_multisig'].includes(RELAY_DOT_DESTINATION), `RELAY_DOT_DESTINATION ${RELAY_DOT_DESTINATION}`);
  const reg = (await at.query.registrar.paras(PARA)).unwrap();
  assert(reg.manager.toString() === ACCOUNTS.manager, 'Registrar.Paras(2040).manager');
  assert((await at.query.paras.paraLifecycles(PARA)).unwrap().isParathread, '2040 is a Parathread');
  assert(at.query.registrar.pendingRefunds && (await at.query.registrar.pendingRefunds(PARA)).isNone, 'Registrar.PendingRefunds exists and holds nothing for 2040');
  assert((await at.query.scheduler.lookup(FOLLOW_UP_ID)).isNone, 'the clean-up task name is unused on the relay');
  assert(api.tx.utility.dispatchAsFallible && api.tx.balances.forceUnreserve, 'utility.dispatch_as_fallible and balances.force_unreserve on the relay');
  const inbound = (await at.query.hrmp.hrmpIngressChannelsIndex(PARA)).length;
  const outbound = (await at.query.hrmp.hrmpEgressChannelsIndex(PARA)).length;
  const deposit = reg.deposit.toBigInt();
  const para = await at.query.system.account(ACCOUNTS.paraAccount);
  const manager = await at.query.system.account(ACCOUNTS.manager);
  const ed = at.consts.balances.existentialDeposit.toBigInt();
  const m = ACCOUNTS.manager;
  const other = { holds: (await at.query.balances.holds(m)).toJSON(), reserves: (await at.query.balances.reserves(m)).toJSON(),
    freezes: (await at.query.balances.freezes(m)).toJSON(), locks: (await at.query.balances.locks(m)).toJSON(),
    reserved_besides_the_deposit: (manager.data.reserved.toBigInt() - deposit).toString(), frozen: manager.data.frozen.toString() };
  const step1 = para.data.free.toBigInt() + para.data.reserved.toBigInt();
  const amounts = RELAY_DOT_DESTINATION === 'asset_hub_teleport' ? { para: step1 - ed - TELEPORT_MARGIN, manager: deposit - TELEPORT_MARGIN } : null;
  const sweep = RELAY_DOT_DESTINATION === 'asset_hub_sweep' ? await sweepPlanOf(at, api, step1 + deposit) : null;
  const call = relayLegCall(api, { inbound, outbound, deposit, teleport: amounts, sweep });
  const followUp = followUpCall(api);
  assert(followUp.method.encodedLength <= 128, 'the clean-up fits the scheduler inline bound, so no preimage is needed');
  const out = {
    call, followUp, inbound, outbound, deposit, dispatchAs: 'dispatch_as_fallible',
    weight: await callWeight(at, call), followUpWeight: await callWeight(at, followUp), ed,
    paraAccount: para.toJSON(), manager: manager.toJSON(), managerOther: other, expectedStep1: step1 + deposit, expectedMultisig: step1 + deposit,
    expectedManager: { free: manager.data.free.toBigInt(), reserved: 0n },
  };
  if (sweep) {
    const dry = await sweepDryRun(at, ahAt, call, sweep.amount);
    const check = await ahAt.query.system.account(AH_CHECK_ACCOUNT);
    assert(check.data.free.toBigInt() >= sweep.amount, 'the Asset Hub teleport check account holds at least the swept DOT');
    return { ...out, expectedStep1: 0n, expectedMultisig: 0n,
      expectedManager: { free: manager.data.free.toBigInt(), reserved: manager.data.reserved.toBigInt() - deposit },
      sweep: { ...sweep, dry, paraBefore: step1, managerKeeps: manager.data.free.toBigInt(), checkAccount: check.toJSON() } };
  }
  if (!amounts) return out;
  const dry = await teleportDryRun(at, ahAt, call, amounts);
  const [pm, mm] = dry.messages;
  const check = await ahAt.query.system.account(AH_CHECK_ACCOUNT);
  assert(check.data.free.toBigInt() >= amounts.para + amounts.manager, 'the Asset Hub teleport check account holds at least the teleported DOT');
  return { ...out, expectedStep1: 0n, expectedMultisig: 0n,
    expectedManager: { free: manager.data.free.toBigInt() + TELEPORT_MARGIN - mm.relay_delivery_fee, reserved: 0n },
    teleport: { amounts, dry, paraBefore: step1, paraKeeps: step1 - amounts.para - pm.relay_delivery_fee, checkAccount: check.toJSON() } };
}

// The manager's DOT on Asset Hub, swept to the multisig as C's third item: utility.dispatch_as, which returns Ok whatever
// the transfer does (so a failure there reverts nothing), of balances.transfer_all(multisig, keep_alive false). Dry-run
// as Root at the head for the amount. While the manager has other asset accounts (consumer references), pallet-balances
// keeps its existential deposit there; they are listed with what they hold.
async function managerOnAssetHub(api, at, dec) {
  const call = api.tx.utility.dispatchAs({ system: { Signed: ACCOUNTS.manager } }, api.tx.balances.transferAll({ Id: hex(ACCOUNTS.multisig) }, false));
  const acct = await at.query.system.account(ACCOUNTS.manager);
  const dry = await at.call.dryRunApi.dryRunCall({ system: 'Root' }, call.method, 5);
  assert(dry.isOk && dry.asOk.executionResult.isOk, `Asset Hub dry run of the manager's sweep: ${JSON.stringify(dry.toJSON()).slice(0, 300)}`);
  const events = dry.asOk.emittedEvents.map((e) => ({ event: `${e.section}.${e.method}`, data: e.data.toJSON() }));
  const done = events.find((e) => e.event === 'utility.DispatchedAs');
  const moved = events.filter((e) => e.event === 'balances.Transfer' && e.data[0] === ACCOUNTS.manager && e.data[1] === ACCOUNTS.multisig);
  assert(done?.data[0]?.ok !== undefined && moved.length === 1, `the manager's sweep on Asset Hub moves its DOT once: ${JSON.stringify(events).slice(0, 300)}`);
  const held = [];
  for (const [sym, id] of ASSETS.filter(([, id]) => id !== null)) {
    const a = await at.query.assets.account(id, ACCOUNTS.manager);
    if (a.isSome) held.push({ asset: sym, amount: units(a.unwrap().balance.toBigInt(), dec[sym]) });
  }
  const fkeys = await at.query.foreignAssets.asset.keys();
  const faccs = await multi(at.query.foreignAssets.account, fkeys.map((k) => [k.args[0], ACCOUNTS.manager]));
  faccs.forEach((a, i) => { if (a.isSome) held.push({ foreign_asset: fkeys[i].args[0].toJSON(), balance: a.unwrap().balance.toString() }); });
  const free = acct.data.free.toBigInt();
  const out = BigInt(moved[0].data[2]);
  return { call, account: acct.toJSON(), free, moved: out, keeps: free - out, held, dry_events: events };
}

// The manifest's account of the sweep: the amount, the program, what the relay withdraws, both fees with where they
// go, and what reaches the multisig on Asset Hub (from the dry runs at the heads).
function sweepManifest(r) {
  const S = r.sweep;
  const P = S.dry;
  const dot = (x) => units(x, 10);
  return {
    call: `balances.force_unreserve of the deposit; utility.dispatch_as_fallible(manager, balances.transfer_keep_alive(para account, ${dot(r.deposit)} DOT)); utility.dispatch_as_fallible(para account, xcm_pallet.execute(program, max_weight)) for ${dot(S.amount)} DOT`,
    program: `WithdrawAsset of the amount, then InitiateTeleport of all of it to Asset Hub (para ${AH_PARA}) with BuyExecution offering ${dot(SWEEP_AH_FEES)} DOT and DepositAsset of everything to the multisig's 32 bytes (XCM v5); no PayFees and no jit_withdraw, so the relay takes its delivery fee out of the teleported DOT`,
    to: { chain: `Asset Hub (para ${AH_PARA})`, account: ACCOUNTS.multisig },
    amount: S.amount, amount_dot: dot(S.amount), para_account_before: dot(S.paraBefore), deposit: dot(r.deposit),
    manager_keeps: S.managerKeeps, manager_keeps_dot: dot(S.managerKeeps),
    why: `the para account's ${dot(S.paraBefore)} DOT and the ${dot(r.deposit)} DOT deposit, which only Root can move: nobody holds the para account's key, and the manager's key holder can neither move the reserved deposit nor make the exact transfer of it fail (whatever else the manager holds stays with it). The manager's transfer_keep_alive moves exactly the deposit into the para account, whose program then withdraws the amount. The manager keeps its own ${dot(S.managerKeeps)} DOT on the relay`,
    asset_hub_fees_offered: dot(SWEEP_AH_FEES), program_weight: S.programWeight, max_weight: S.maxWeight, max_weight_headroom: `${SWEEP_WEIGHT_HEADROOM} times the program's weight`,
    withdrawn: P.withdrawn, withdrawn_dot: dot(P.withdrawn), relay_delivery_fee: P.relay_delivery_fee, relay_delivery_fee_dot: dot(P.relay_delivery_fee),
    relay_delivery_fee_to: P.relay_delivery_fee_to, to_asset_hub: P.to_asset_hub, to_asset_hub_dot: dot(P.to_asset_hub), asset_hub_fee: P.asset_hub_fee,
    asset_hub_fee_dot: dot(P.asset_hub_fee), asset_hub_fee_to: P.asset_hub_fee_to, to_multisig: P.to_multisig, to_multisig_dot: dot(P.to_multisig),
    fees_total: P.relay_delivery_fee + P.asset_hub_fee, fees_total_dot: dot(P.relay_delivery_fee + P.asset_hub_fee), message_hex: P.message_hex, message_len: P.message_len,
    dry_run_topic: P.dry_run_topic, relay_execution: P.relay_execution, asset_hub_execution: P.asset_hub_execution,
    left_on_relay: `the manager's own ${dot(S.managerKeeps)} DOT, and nothing on the para account, which is reaped. DOT anyone sends to the manager before the leg stays with the manager. DOT anyone sends to the para account is not swept: 1 DOT or more stays on the para account, where only Root can move it; less than the relay's 1 DOT existential deposit is lost as dust when the para account is reaped`,
    asset_hub_check_account: { address: AH_CHECK_ACCOUNT, free_at_head: dot(BigInt(S.checkAccount.data.free)),
      note: 'Asset Hub takes each teleport from the relay out of this account; the build checks it holds at least the swept DOT' },
    topic_note: 'The message ends with SetTopic(id); the gates compare it with the dry run\'s without those 32 bytes.',
  };
}

// The manifest's account of the teleport: what each sender teleports, pays and keeps on the relay, the messages to
// Asset Hub, the fees, and what the multisig receives there (from the dry runs at the build heads).
function teleportManifest(r) {
  const t = r.teleport;
  const dot = (x) => units(x, 10);
  const [pm, mm] = t.dry.messages;
  const received = pm.to_multisig + mm.to_multisig;
  const relayFees = pm.relay_delivery_fee + mm.relay_delivery_fee;
  const ahFees = pm.asset_hub_fee + mm.asset_hub_fee;
  const mgrFree = BigInt(r.manager.data.free);
  return {
    call: `xcm_pallet.limited_teleport_assets, from each sender by utility.dispatch_as_fallible: destination Asset Hub (para ${AH_PARA}), beneficiary the multisig's 32 bytes (AccountId32, no network), DOT, fee asset item 0, weight limit Unlimited (XCM v5)`,
    to: { chain: `Asset Hub (para ${AH_PARA})`, account: ACCOUNTS.multisig },
    margin: dot(TELEPORT_MARGIN), margin_planck: TELEPORT_MARGIN, relay_ed: dot(r.ed), relay_ed_planck: r.ed,
    para_account: { before: dot(t.paraBefore), before_planck: t.paraBefore, teleported: dot(t.amounts.para), teleported_planck: t.amounts.para,
      relay_delivery_fee: dot(pm.relay_delivery_fee), keeps: dot(t.paraKeeps), keeps_planck: t.paraKeeps,
      why: `the relay takes its delivery fee from the sender after the teleported DOT, so the para account keeps the ${dot(TELEPORT_MARGIN)} DOT margin for it and the ${dot(r.ed)} DOT existential deposit, which keeps it open until then; nobody holds its key, so only Root can move what stays` },
    manager: { teleported: dot(t.amounts.manager), teleported_planck: t.amounts.manager, relay_delivery_fee: dot(mm.relay_delivery_fee),
      keeps: dot(r.expectedManager.free), keeps_planck: r.expectedManager.free, own_free_before: dot(mgrFree),
      why: `the manager teleports the deposit less the ${dot(TELEPORT_MARGIN)} DOT margin and pays its fee from that margin; it keeps its own ${dot(mgrFree)} DOT and what the fee leaves of the margin` },
    teleported_total: dot(t.amounts.para + t.amounts.manager), teleported_total_planck: t.amounts.para + t.amounts.manager,
    expected_multisig_asset_hub: dot(received), expected_multisig_asset_hub_planck: received,
    fees: { relay_delivery: [dot(pm.relay_delivery_fee), dot(mm.relay_delivery_fee)], asset_hub_execution: [dot(pm.asset_hub_fee), dot(mm.asset_hub_fee)],
      relay_delivery_to: 'the relay treasury (Balances.Deposit in the dry run)', asset_hub_execution_to: [...new Set([...pm.asset_hub_fee_to, ...mm.asset_hub_fee_to])],
      unpaid: 'the Transact that carries the relay call from Asset Hub (UnpaidExecution)' },
    fees_total: dot(relayFees + ahFees), fees_total_planck: relayFees + ahFees,
    left_on_relay: { para_account: dot(t.paraKeeps), manager_over_its_own: dot(r.expectedManager.free - mgrFree) },
    asset_hub_check_account: { address: AH_CHECK_ACCOUNT, free_at_head: dot(BigInt(t.checkAccount.data.free)),
      note: 'Asset Hub takes each teleport from the relay out of this account; the build checks it holds at least the teleported DOT' },
    messages: t.dry.messages,
    topic_note: 'Each downward message ends with SetTopic(id), an id the relay draws per block: on chain it differs from the dry run\'s (dry_run_topic) and the rest of the message is the same.',
    dry_run: { relay: 'the relay call as Root at the relay head (DryRunApi.dry_run_call)', relay_execution: t.dry.relay_execution,
      asset_hub: 'each downward message from the relay\'s location at the Asset Hub head (DryRunApi.dry_run_xcm)' },
  };
}

// Referendum wrappers for the Whitelisted Caller track (the plan) and the Root track (fallback).
async function wrappers(api, at, C, weightC) {
  const hash = blake2AsHex(C.method.toU8a(), 256);
  const len = C.method.encodedLength;
  const tracks = Object.fromEntries([...at.consts.referenda.tracks].map(([id, t]) => [String(t.name.toHuman()).replace(/\0+$/, ''), { id: id.toNumber(), t }]));
  const minEnact = (name) => tracks[name].t.minEnactmentPeriod.toNumber();
  const witness = { refTime: weightC.refTime * WITNESS_HEADROOM, proofSize: weightC.proofSize * WITNESS_HEADROOM };
  const inner = api.tx.whitelist.dispatchWhitelistedCall(hash, len, witness);
  const wl = api.tx.referenda.submit({ Origins: TRACKS.whitelisted }, { Inline: inner.method.toHex() }, { After: minEnact('whitelisted_caller') });
  const root = api.tx.referenda.submit({ system: 'Root' }, { Lookup: { hash, len } }, { After: minEnact('root') });
  const fellowship = api.tx.whitelist.whitelistCall(hash);
  const info = (x) => ({ hex: x.method.toHex(), hash: blake2AsHex(x.method.toU8a(), 256), len: x.method.encodedLength });
  return {
    preimage: { hash, len, deposit_note: 'measured on the fork (Balances.Holds of the noter); preimage deposit constants are not in metadata' },
    whitelisted: { track: tracks.whitelisted_caller.id, min_enactment: minEnact('whitelisted_caller'), weight_witness: witness,
      weight_witness_headroom: Number(WITNESS_HEADROOM),
      decision_deposit: tracks.whitelisted_caller.t.decisionDeposit.toBigInt(), dispatch_whitelisted_call: info(inner),
      enactment_weight: await callWeight(at, inner), submit: info(wl), fellowship_whitelist_call: info(fellowship) },
    root: { track: tracks.root.id, min_enactment: minEnact('root'), decision_deposit: tracks.root.t.decisionDeposit.toBigInt(),
      enactment_weight: weightC, submit: info(root) },
    submission_deposit: at.consts.referenda.submissionDeposit.toBigInt(),
  };
}

async function main() {
  const args = parseArgs();
  const snap = readJson(args.snapshot);
  const ah = await pinned(ENDPOINTS.ah, args['ah-block']);
  const relay = await pinned(ENDPOINTS.relay, args['relay-block']);
  const out = args.out ?? `out/call-${snap.block}`;
  const { api, at } = ah;

  // Accounts: derived and asserted.
  assert(ss58(sovereign('sibl')) === ACCOUNTS.sibling, 'sibling = "sibl" + 2040');
  assert(ss58(sovereign('para')) === ACCOUNTS.paraAccount, 'relay para account = "para" + 2040');
  assert(hex(ACCOUNTS.multisig) === hex(ACCOUNTS.multisigPolkadex), 'multisig: same 32 bytes on Polkadex and Polkadot');
  assert(u8aToHex(createKeyMulti(sortAddresses(COUNCIL.signers, 0), COUNCIL.threshold)) === hex(ACCOUNTS.multisig),
    `multisig = ${COUNCIL.threshold} of the ${COUNCIL.signers.length} council keys (pallet-multisig)`);
  assert(snap.never_pay.pubkey === hex(ACCOUNTS.neverPay), 'the snapshot records the never-pay account');

  const facts = await ahFacts(at);
  const dec = Object.fromEntries(ASSETS.map(([sym]) => [sym, facts.assets[sym].decimals]));
  // Swap pool accounts on Polkadex, both derivations, each with its pool for the exclusion reason.
  const pools = new Map(snap.swap_pools.pools.flatMap((p) => p.accounts.map((a) => [a, `${p.pair}, lp token ${p.lp_token}`])));
  const ctx = { multisig: hex(ACCOUNTS.multisig), neverPay: hex(ACCOUNTS.neverPay), pools, accounts: snap.accounts,
    minimum: { DOT: 10n ** BigInt(dec.DOT - 2), USDT: 10n ** BigInt(dec.USDT - 2), USDC: 10n ** BigInt(dec.USDC - 2), DED: 1n, PINK: 1n } };
  const all = claims(snap, dec);
  const lateTotal = all.filter((c) => c.kind === 'late_sender').reduce((s, c) => s + c.amount, 0n);
  assert(lateTotal === 24195252020100n && all.filter((c) => c.kind === 'late_sender').length === 9, 'late senders 2,419.5252020100 DOT, 9 accounts');
  const excluded = [];
  let lines = [];
  for (const c of all) {
    const why = exclusion(c, ctx);
    if (why) excluded.push({ ...c, why }); else lines.push(c);
  }
  const { failures, sys } = await precheck(at, lines, facts);
  const failed = new Set(failures.map((f) => `${f.pubkey}|${f.asset}|${f.kind}`));
  lines = lines.filter((l) => !failed.has(`${l.pubkey}|${l.asset}|${l.kind}`));
  excluded.push(...failures.map((f) => ({ ...f, why: `pre-check: ${f.why}` })));

  // DOT top-ups for DED/PINK recipients with no provider and no DOT line.
  const dotPaid = new Set(lines.filter((l) => l.asset === 'DOT' && l.amount >= facts.ed).map((l) => l.pubkey));
  const topupFor = [...new Set(lines.filter((l) => ['DED', 'PINK'].includes(l.asset)).map((l) => l.pubkey))]
    .filter((p) => sys.get(p).providers.toNumber() === 0 && !dotPaid.has(p)).sort();
  const topups = topupFor.map((pubkey) => ({ pubkey, asset: 'DOT', amount: facts.ed, claim12: 0n, kind: 'topup',
    source: 'Asset Hub providers 0 at the fork block', note: 'existential deposit so the DED/PINK account can exist' }));
  const payout = ordered(lines, topups);
  assert(payout.every((l) => !pools.has(l.pubkey) && l.pubkey !== ctx.neverPay), 'no payout line to a swap pool account or the never-pay account');

  // Totals, remainders and the multisig's expected receipts.
  const sum = (rows) => rows.reduce((s, r) => s + r.amount, 0n);
  const paid = Object.fromEntries(ASSETS.map(([sym]) => [sym, sum(payout.filter((l) => l.asset === sym))]));
  const remainder = Object.fromEntries(ASSETS.map(([sym]) => [sym, facts.held[sym] - paid[sym]]));
  for (const [sym] of ASSETS) assert(remainder[sym] >= facts.assets[sym].minBalance, `${sym}: lines leave the sibling at or above its minimum`);
  const leftConsumers = facts.left.filter((r) => r.reason === 'Consumer').length;
  assert(facts.sibling.consumersAfterSweeps === leftConsumers,
    `the consumer references the sweeps leave on the sibling (${facts.sibling.consumersAfterSweeps}) are those of the asset accounts that stay (${leftConsumers})`);
  const edLeft = facts.sibling.keepsEd ? facts.ed : 0n;
  const receipts = { ...remainder, DOT: remainder.DOT - edLeft };

  // DOT breakdown of the multisig receipt, in Polkadex units (12 decimals). The never-pay account's claims count neither
  // as claims (shortfall) nor as excluded shares: what they would take stays in the remainder either way.
  const dotClaims = all.filter((c) => c.asset === 'DOT' && c.pubkey !== ctx.neverPay);
  const share12 = BigInt(snap.multisig.holds.DOT);
  const shortfall12 = dotClaims.reduce((s, c) => s + c.claim12, 0n) - facts.held.DOT * 100n;
  const dust12 = payout.filter((l) => l.asset === 'DOT' && l.kind !== 'topup').reduce((s, l) => s + l.claim12 - l.amount * 100n, 0n);
  const excl12 = excluded.filter((c) => c.asset === 'DOT' && c.pubkey !== ctx.multisig && c.pubkey !== ctx.neverPay).reduce((s, c) => s + c.claim12, 0n);
  const top12 = sum(topups) * 100n;
  const breakdown = { multisig_holder_share: share12, shortfall: -shortfall12, topups: -top12, dust: dust12, excluded_shares: excl12, ed_left_in_sibling: -edLeft * 100n };
  const total12 = Object.values(breakdown).reduce((s, v) => s + v, 0n);
  assert(total12 === receipts.DOT * 100n, `DOT breakdown ${total12} = receipt ${receipts.DOT * 100n}`);

  // Calls: the payout groups, each split into parts at or under half of MaximumWeight, then the sweep part, chained
  // (chain); the relay leg; the manager's sweep on Asset Hub. A part that schedules the next one carries the link cost
  // on top of its lines, so the lines of a part fill the limit less that cost.
  const max = { refTime: facts.maxWeight.refTime.toBigInt(), proofSize: facts.maxWeight.proofSize.toBigInt() };
  const limit = { refTime: max.refTime / PART_SHARE, proofSize: max.proofSize / PART_SHARE };
  const sweepPlan = sweepList(remainder, facts.returns);
  const sweeps = sweepCalls(api, sweepPlan);
  const singleWeight = await callWeight(at, asSibling(api, [...payout.map((l) => lineCall(api, l)), ...sweeps]));
  const sweepPart = asSibling(api, sweeps);
  const link = await linkCost(api, at, sweepPart);
  const room = { refTime: limit.refTime - link.refTime, proofSize: limit.proofSize - link.proofSize };
  const groups = [];
  for (const [g, names] of GROUPS.entries()) {
    const ls = payout.filter((l) => groupOf(l) === g);
    for (const p of ls.length ? await split(api, at, ls, room) : []) groups.push({ group: g + 1, names, lines: p });
  }
  assert(groups.reduce((n, g) => n + g.lines.length, 0) === payout.length && payout.every((l) => groupOf(l) >= 0), 'every payout line in one group');
  const parts = chain(api, [...groups.map((g) => asSibling(api, g.lines.map((l) => lineCall(api, l)))), sweepPart]);
  const payoutItem = api.tx.scheduler.scheduleAfter(PART_AFTER, null, PRIORITY, parts[0]);
  const r = await relayCall(relay, at);
  const xcm = xcmToRelay(api, r.call.method.toHex());
  const mgr = RELAY_DOT_DESTINATION === 'asset_hub_sweep' ? await managerOnAssetHub(api, at, dec) : null;
  const C = api.tx.utility.forceBatch([payoutItem, xcm, ...(mgr ? [mgr.call] : [])]);
  const weightC = await callWeight(at, C);
  const partInfo = [];
  for (const [k, p] of parts.entries()) {
    const w = await callWeight(at, p);
    assert(fits(w, limit), `part ${k + 1} at or under half of MaximumWeight`);
    const g = groups[k];
    partInfo.push({ part: k + 1, after: PART_AFTER, scheduled_by: k === 0 ? 'C' : `part ${k}`, schedules: k < parts.length - 1 ? `part ${k + 2}` : null,
      group: g ? g.group : 'sweeps', group_assets: g ? g.names : ['sweeps'], lines: g ? g.lines.length : 0, sweeps: g ? 0 : sweeps.length,
      assets: g ? [...new Set(g.lines.map((l) => (l.kind === 'topup' ? 'DOT top-up' : l.asset)))] : ['sweeps'],
      call_len: p.method.encodedLength, call_hash: blake2AsHex(p.method.toU8a(), 256), weight: w, pct_of_max: weightPct(w, max) });
  }
  const wrap = await wrappers(api, at, C, weightC);
  writeFiles(out, { snap, ah, relay, facts, payout, excluded, topups, all, paid, remainder, receipts, breakdown, edLeft,
    max, limit, link, room, singleWeight, partInfo, parts, sweepPlan, r, C, weightC, wrap, xcm, payoutItem, dec, groups, mgr, ctx });
  const tp = r.teleport && teleportManifest(r);
  const sw = r.sweep && sweepManifest(r);
  console.log(`call ${wrap.preimage.hash} len ${wrap.preimage.len} parts ${parts.length} (chained) lines ${payout.length}${tp
    ? `; relay leg teleports ${tp.teleported_total} DOT, the multisig receives ${tp.expected_multisig_asset_hub} DOT on Asset Hub, fees ${tp.fees_total} DOT` : ''}${sw
    ? `; relay leg sweeps ${sw.withdrawn_dot} DOT, the multisig receives ${sw.to_multisig_dot} DOT on Asset Hub, fees ${sw.fees_total_dot} DOT; C sweeps the manager's ${units(mgr.moved, 10)} DOT on Asset Hub` : ''} -> ${out}`);
  await Promise.all([ah.api.disconnect(), relay.api.disconnect()]);
}

function counts(rows) {
  const out = {};
  for (const r of rows) out[r.asset] = { ...(out[r.asset] ?? {}), [r.kind]: (out[r.asset]?.[r.kind] ?? 0) + 1 };
  return out;
}

function writeFiles(out, d) {
  const sym = (s) => d.dec[s];
  const row = (l) => [ss58(l.pubkey), l.pubkey, l.asset, l.amount, units(l.amount, sym(l.asset)), l.kind, `"${l.source}"`, `"${l.note ?? ''}"`].join(',');
  const sweepRows = Object.entries(d.receipts).map(([s, v]) => ({ pubkey: hex(ACCOUNTS.multisig), asset: s, amount: v, kind: 'sweep',
    source: 'remainder of the sibling account (transfer_all)', note: s === 'DOT' && d.edLeft ? 'sibling keeps the DOT ED (other consumer)' : '' }));
  writeOut(`${out}/list.csv`, ['address,pubkey,asset,amount_units,amount,kind,source,note', ...d.payout.map(row), ...sweepRows.map(row)].join('\n') + '\n');
  writeOut(`${out}/call.hex`, d.C.method.toHex() + '\n');
  d.parts.forEach((p, k) => writeOut(`${out}/part-${k + 1}.hex`, p.method.toHex() + '\n'));
  writeOut(`${out}/relay-call.hex`, d.r.call.method.toHex() + '\n');
  writeOut(`${out}/relay-follow-up.hex`, d.r.followUp.method.toHex() + '\n');
  writeOut(`${out}/wrappers.json`, json(d.wrap));
  // Every call with its blake2-256 hash and encoded size. Only C is noted as a preimage by a signed account; the
  // scheduler stores each part (over 128 bytes) as a preimage of its own when C or the part before it schedules it.
  const info = (x, file) => ({ file, hash: blake2AsHex(x.method.toU8a(), 256), len: x.method.encodedLength });
  const w = d.wrap;
  writeOut(`${out}/hashes.json`, json({
    preimage_C: { ...info(d.C, 'call.hex'), weight: d.weightC },
    parts: d.parts.map((p, k) => ({ part: k + 1, ...info(p, `part-${k + 1}.hex`), scheduled_by: d.partInfo[k].scheduled_by,
      weight: d.partInfo[k].weight, pct_of_max: d.partInfo[k].pct_of_max })),
    payout_schedule: info(d.payoutItem, null), xcm_send: info(d.xcm, null), relay_call: { ...info(d.r.call, 'relay-call.hex'), weight: d.r.weight },
    relay_follow_up: { ...info(d.r.followUp, 'relay-follow-up.hex'), weight: d.r.followUpWeight, task_name: FOLLOW_UP_ID, task_label: FOLLOW_UP.label },
    whitelisted_caller: { dispatch_whitelisted_call: w.whitelisted.dispatch_whitelisted_call, submit: w.whitelisted.submit,
      fellowship_whitelist_call: w.whitelisted.fellowship_whitelist_call },
    root: { submit: w.root.submit },
  }));
  const per = Object.fromEntries(ASSETS.map(([s]) => [s, {
    decimals: sym(s), held: units(d.facts.held[s], sym(s)), paid_lines: units(d.payout.filter((l) => l.asset === s && l.kind !== 'topup').reduce((a, l) => a + l.amount, 0n), sym(s)),
    topups: units(d.topups.filter((l) => l.asset === s).reduce((a, l) => a + l.amount, 0n), sym(s)),
    multisig_receives: units(d.receipts[s], sym(s)), polkadex_holder_supply: units(BigInt(d.snap.assets[s].supply), 12),
    min_balance: units(d.facts.assets[s].minBalance, sym(s)), sufficient: d.facts.assets[s].sufficient }]));
  const manifest = {
    heads: { polkadex: { number: d.snap.block, hash: d.snap.hash, spec: d.snap.spec, time: d.snap.block_time_utc }, asset_hub: d.ah.head, relay: d.relay.head },
    accounts: { ...ACCOUNTS, sibling_derivation: '"sibl" + 2040 LE, zero padded', para_derivation: '"para" + 2040 LE, zero padded' },
    council: { multisig: ACCOUNTS.multisig, threshold: COUNCIL.threshold, signers: COUNCIL.signers,
      derivation: `pallet-multisig: blake2-256 of "modlpy/utilisuba", the ${COUNCIL.signers.length} keys sorted and the threshold (createKeyMulti); the build checks it gives the multisig` },
    never_pay: { address: ss58(d.ctx.neverPay), polkadex_address: d.snap.never_pay.ss58, pubkey: d.ctx.neverPay, reason: NEVER_PAY_REASON,
      polkadex_holdings_at_snapshot: d.snap.never_pay.holds,
      claims: d.all.filter((c) => c.pubkey === d.ctx.neverPay).map((c) => ({ asset: c.asset, kind: c.kind, amount: units(c.amount, sym(c.asset)), source: c.source })),
      note: 'each claim of this account is an exclusion with this reason; in dot_breakdown_12dec its DOT counts neither in the shortfall nor in excluded_shares' },
    swap_pools: { ...d.snap.swap_pools, rule: 'each pool account, in both derivations, is an exclusion with its own reason; the build checks no payout line goes to one' },
    late_withdrawal_payee: { setting: LATE_WITHDRAWAL_PAYEE, decision: 'decided 6 Dec: the relay destination 14QvqdDw5j2AbkBtcBFEoxED6kSzyBrrB9MfCQrgmJuCfbw' },
    relay_dot_destination: { setting: RELAY_DOT_DESTINATION, decision: {
      asset_hub_sweep: `decided 14 Dec, changed 15 Dec: what only Root can move on the relay, the para account's DOT and the manager's deposit, goes to the Council multisig ${ACCOUNTS.multisig} on Asset Hub in one teleport, its fees paid out of the DOT itself, and the para account is reaped; the manager keeps its own DOT on the relay, so nothing the manager's key holder does can revert the relay leg; C also sweeps the manager's DOT on Asset Hub to the multisig (the manager's funds were raised for the project and belong to no individual)`,
      asset_hub_teleport: `decided 14 Dec: the relay leg teleports the para account's DOT and the manager's deposit to the Council multisig ${ACCOUNTS.multisig} on Asset Hub (none of the council signers holds DOT on the relay)`,
      relay_multisig: `the relay leg moves the para account's DOT and the manager's deposit to the Council multisig ${ACCOUNTS.multisig} on the relay` }[RELAY_DOT_DESTINATION] },
    ...(d.mgr ? { asset_hub_manager_sweep: { call: 'utility.dispatch_as(manager, balances.transfer_all(multisig, keep_alive false)), the third item of C (utility.force_batch)',
      why: 'dispatch_as returns Ok whatever the transfer does, and force_batch runs every item, so a failure there reverts neither the payouts nor anything else',
      manager: ACCOUNTS.manager, account_at_head: d.mgr.account, free_at_head: units(d.mgr.free, 10), moved: units(d.mgr.moved, 10), moved_planck: d.mgr.moved,
      keeps: units(d.mgr.keeps, 10), keeps_planck: d.mgr.keeps, other_accounts: d.mgr.held,
      keeps_why: d.mgr.keeps ? `pallet-balances keeps the existential deposit while the account has consumer references (${d.mgr.account.consumers}): its other asset accounts, listed in other_accounts` : 'nothing',
      call_hex: d.mgr.call.method.toHex(), dry_run_events: d.mgr.dry_events } } : {}),
    asset_hub: { existential_deposit: units(d.facts.ed, 10), assets: d.facts.assets, max_consumers_assumed: MAX_CONSUMERS,
      sibling: d.facts.sibling, sibling_other_assets: d.facts.other, sibling_assets_left: d.facts.left, multisig_before: d.facts.multisig, asset_ids: d.facts.asset_ids,
      freezer_note: 'each asset\'s freezer can freeze the sibling\'s account of that asset before enactment: that asset\'s lines then fail and its tokens stay in the sibling (roles in assets)' },
    sweeps: d.sweepPlan.map((s, k) => ({ item: k + 1, call: s.id === null ? 'balances.transfer_all' : 'assets.transfer_all', asset: s.asset, to: ss58(s.to) })),
    returns: d.facts.returns.map((r) => ({ id: r.id, rule: r.rule, to: r.to, to_pubkey: r.to_pubkey, amount_units: r.amount, amount: units(r.amount, r.decimals),
      decimals: r.decimals, reason: r.reason, receiver_has_account: r.receiver_has_account })),
    returns_rule: 'an asset account of the sibling outside the five goes back to its named sender (RETURNS in build.mjs), any other to the multisig; an asset that reaches the sibling after the build head is not in the call and keeps the sibling open',
    totals: per, line_counts: counts(d.payout), lines: d.payout.length,
    exclusions: d.excluded.map((e) => ({ address: ss58(e.pubkey), pubkey: e.pubkey, asset: e.asset, kind: e.kind, amount: units(e.amount, sym(e.asset)), reason: e.why })),
    topups: d.topups.map((t) => ss58(t.pubkey)),
    multisig_expected: Object.fromEntries(Object.entries(d.receipts).map(([s, v]) => [s, { units: v, amount: units(v, sym(s)) }])),
    dot_breakdown_12dec: Object.fromEntries(Object.entries(d.breakdown).map(([k, v]) => [k, units(v, 12)])),
    dot_breakdown_note: 'every DOT claim is paid at face value, converted from 12 to 10 decimals and rounded down (dust); the shortfall and the top-ups come out of the multisig\'s own share; the never-pay account\'s claims are left out of the shortfall and of excluded_shares',
    weights: { scheduler_maximum: d.max, part_limit: d.limit, link_cost: d.link, part_room_for_lines: d.room,
      single_payout_call: d.singleWeight, single_pct: weightPct(d.singleWeight, d.max), call_C: d.weightC, block_weights_max: d.facts.blockWeights.maxBlock.toJSON() },
    parts: d.partInfo, priority: PRIORITY, part_after: PART_AFTER, groups: GROUPS,
    parts_chain: `C schedules part 1 with schedule_after(${PART_AFTER}); each payout part is a batch_all of its dispatch_as and the schedule_after(${PART_AFTER}) of the next part; the last part sweeps. A part exists only once the part before it has run, so the sweep runs after every payout part, and a part the scheduler drops leaves what it and the later parts would move in the sibling`,
    relay: { ...(d.r.teleport || d.r.sweep ? { destination: RELAY_DOT_DESTINATION } : {}),
      call_hex_len: d.r.call.method.encodedLength, call_hash: blake2AsHex(d.r.call.method.toU8a(), 256), num_inbound: d.r.inbound, num_outbound: d.r.outbound,
      deposit: units(d.r.deposit, 10), deposit_planck: d.r.deposit, dispatch_as: d.r.dispatchAs, weight: d.r.weight, para_account: d.r.paraAccount, manager: d.r.manager,
      manager_other_reserves: d.r.managerOther, manager_after_leg: { free: d.r.expectedManager.free, reserved: d.r.expectedManager.reserved },
      deposit_moves: d.r.sweep
        ? `in the relay leg: balances.force_unreserve(manager, ${units(d.r.deposit, 10)} DOT), then utility.dispatch_as_fallible(manager, balances.transfer_keep_alive(para account, ${units(d.r.deposit, 10)} DOT)), then the para account's one teleport of ${units(d.r.sweep.amount, 10)} DOT to the multisig on Asset Hub; the manager keeps its own DOT`
        : d.r.teleport
        ? `in the relay leg: balances.force_unreserve(manager, ${units(d.r.deposit, 10)} DOT), then utility.dispatch_as_fallible(manager, xcm_pallet.limited_teleport_assets of ${units(d.r.teleport.amounts.manager, 10)} DOT to the multisig on Asset Hub)`
        : `in the relay leg: balances.force_unreserve(manager, ${units(d.r.deposit, 10)} DOT), then utility.dispatch_as_fallible(manager, balances.transfer_keep_alive(multisig, ${units(d.r.deposit, 10)} DOT))`,
      expected_multisig: units(d.r.expectedMultisig, 10), expected_multisig_planck: d.r.expectedMultisig,
      expected_multisig_relay_leg: units(d.r.expectedStep1, 10), expected_multisig_relay_leg_planck: d.r.expectedStep1, xcm_version: 5,
      ...(d.r.teleport ? { teleport: teleportManifest(d.r) } : {}),
      ...(d.r.sweep ? { sweep: sweepManifest(d.r) } : {}),
      follow_up: { task_label: FOLLOW_UP.label, task_name: FOLLOW_UP_ID, after: FOLLOW_UP.after, runs_at: `relay block of the relay leg + ${FOLLOW_UP.after + 1}`,
        retries: FOLLOW_UP.retries, retry_period: FOLLOW_UP.period, priority: FOLLOW_UP.priority, origin: 'Root (the relay leg schedules it)',
        call_hex: d.r.followUp.method.toHex(), call_hash: blake2AsHex(d.r.followUp.method.toU8a(), 256), call_len: d.r.followUp.method.encodedLength,
        weight: d.r.followUpWeight, call: 'registrar.deregister(2040)', purpose: 'clean-up: removes the stale Registrar.PendingRefunds(2040) entry; moves no DOT',
        expected_multisig: '0',
        why: 'relay spec 2007001 records the deposit of a deregistered on-demand para in Registrar.PendingRefunds until the para is offboarded; the relay leg has already moved the deposit, and a second registrar.deregister by Root removes the entry, its unreserve finding nothing reserved on the manager' } },
    call: { hash: d.wrap.preimage.hash, len: d.wrap.preimage.len, weight: d.weightC },
    wrappers: d.wrap,
  };
  writeOut(`${out}/manifest.json`, json(manifest));
}

main().catch((e) => { console.error(e); process.exit(1); });
