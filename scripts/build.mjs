// Copyright (C) 2026 The Polkadex Authors.
// Builds the para 2040 referendum call from a Polkadex snapshot and Asset Hub / relay state.
// Usage: node build.mjs --snapshot <pdex-snapshot.json> [--ah-block 0x..] [--relay-block 0x..] [--out <dir>]
// Same snapshot and heads in, same call out: every read is pinned and every list is sorted.
import { blake2AsHex } from '@polkadot/util-crypto';
import {
  ACCOUNTS, ASSETS, ASSET_ID, ENDPOINTS, PARA, assert, callWeight, connect, hex, json, multi, parseArgs, parseUnits,
  readJson, sovereign, ss58, units, weightPct, writeOut, xcmToRelay,
} from './lib.mjs';
import { FOLLOW_UP, FOLLOW_UP_ID, followUpCall, relayLegCall } from './relayleg.mjs';

// The late withdrawal is paid to its relay destination (14QvqdDw…), decided 6 Dec. 'polkadex_account' pays esmaiDTZP….
export const LATE_WITHDRAWAL_PAYEE = 'relay_destination';
// Asset accounts of the sibling outside the five tokens, each with its receiver. Each is emptied before the last DOT
// sweep, so the sibling keeps no consumer reference and the last balances.transfer_all reaps it.
const RETURNS = [{ id: 31337, to: '15AkdzR1XwZq87tUYdPdSnBvZpZcEaDYKEhaepLmbRGpYHpa' }];
const MAX_CONSUMERS = 64;          // Asset Hub frame_system::Config::MaxConsumers (runtime source; not in metadata)
const PART_SHARE = 2n;             // each scheduled part stays at or under MaximumWeight / 2 in both dimensions
const PRIORITY = 63;               // scheduler priority of the parts (the referenda enactment uses 63 too)
const SWEEP_GAP = 10;              // relay blocks from the last payout part to the sweep part, so the sweep runs after them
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
  const lw = snap.late_withdrawal;
  out.push({ pubkey: LATE_WITHDRAWAL_PAYEE === 'relay_destination' ? lw.relay_pubkey : lw.polkadex_pubkey, asset: 'DOT',
    claim12: BigInt(lw.dot_12), amount: BigInt(lw.dot_12) / 100n, kind: 'late_withdrawal', pdex: false,
    source: `Polkadex #${lw.block} withdrawal by ${lw.polkadex_account} to ${lw.relay_destination}`,
    note: `payee ${LATE_WITHDRAWAL_PAYEE} (decided 6 Dec)` });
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
  assert(c.pubkey !== ctx.neverPay, 'the never-pay account is in the list');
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
      sufficient: d.isSufficient.isTrue, status: d.status.type };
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
  const returns = await returnFacts(q, other);
  const consumersAfter = sib.consumers.toNumber()
    - [...Object.values(sibAssets), ...returns.map((r) => r.reason)].filter((r) => r === 'Consumer').length;
  return {
    ed, assets, held, other, returns, asset_ids: ids, maxWeight: at.consts.scheduler.maximumWeight, blockWeights: at.consts.system.blockWeights,
    sibling: { ...sib.toJSON(), assetReasons: sibAssets, consumersAfterSweeps: consumersAfter, keepsEd: consumersAfter > 0 },
    multisig: (await q.system.account(ACCOUNTS.multisig)).toJSON(),
  };
}

// The sibling's asset accounts outside the five must be exactly RETURNS, and each receiver must be able to take its
// whole balance (asset live, both accounts Liquid, or a new account the receiver can hold).
async function returnFacts(q, other) {
  const want = RETURNS.map((r) => r.id).sort((a, b) => a - b);
  assert(JSON.stringify(other.map((o) => o.id)) === JSON.stringify(want), `sibling's other asset accounts [${other.map((o) => o.id)}] = [${want}]`);
  const out = [];
  for (const r of RETURNS) {
    const d = (await q.assets.asset(r.id)).unwrap();
    const src = (await q.assets.account(r.id, ACCOUNTS.sibling)).unwrap();
    const dst = await q.assets.account(r.id, r.to);
    const dstSys = await q.system.account(r.to);
    assert(d.status.isLive && src.status.isLiquid, `asset ${r.id} live and the sibling's account Liquid`);
    assert(dst.isSome ? dst.unwrap().status.isLiquid : dstSys.providers.toNumber() > 0 && src.balance.gte(d.minBalance),
      `asset ${r.id}: ${r.to} can receive it`);
    out.push({ id: r.id, to: r.to, to_pubkey: hex(r.to), amount: src.balance.toBigInt(), reason: src.reason.type,
      decimals: (await q.assets.metadata(r.id)).decimals.toNumber(), receiver_has_account: dst.isSome });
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

// The payout lines in call order: DOT, top-ups, USDT, USDC, DED, PINK.
function ordered(lines, topups) {
  const by = (sym) => lines.filter((l) => l.asset === sym).sort(order);
  return [...by('DOT'), ...topups.slice().sort(order), ...ASSETS.slice(1).flatMap(([sym]) => by(sym))];
}

function lineCall(api, l) {
  return l.asset === 'DOT'
    ? api.tx.balances.transferKeepAlive({ Id: l.pubkey }, l.amount)
    : api.tx.assets.transferKeepAlive(ASSET_ID[l.asset], { Id: l.pubkey }, l.amount);
}

// The sweeps, in call order: DOT (down to the ED while asset accounts remain), the four assets to the multisig, the
// RETURNS entries to their receivers, then DOT again (the sibling has no consumer left, so this reaps it).
function sweepList(remainder, returns) {
  const ms = hex(ACCOUNTS.multisig);
  return [{ asset: 'DOT', id: null, to: ms }, ...ASSETS.slice(1).filter(([sym]) => remainder[sym] > 0n).map(([sym, id]) => ({ asset: sym, id, to: ms })),
    ...returns.map((r) => ({ asset: String(r.id), id: r.id, to: r.to_pubkey })), { asset: 'DOT', id: null, to: ms }];
}

function sweepCalls(api, list) {
  return list.map((s) => (s.id === null ? api.tx.balances.transferAll({ Id: s.to }, false) : api.tx.assets.transferAll(s.id, { Id: s.to }, false)));
}

// Scheduler offset of part k (0-based) after C: the payout parts one relay block apart from 1, the sweep part SWEEP_GAP
// relay blocks after the last payout part.
const partAfter = (k, n) => (k === n - 1 ? k + SWEEP_GAP : k + 1);
const asSibling = (api, calls) => api.tx.utility.dispatchAs({ system: { Signed: ACCOUNTS.sibling } }, api.tx.utility.forceBatch(calls));
const fits = (w, limit) => w.refTime <= limit.refTime && w.proofSize <= limit.proofSize;
const add = (a, b) => ({ refTime: a.refTime + b.refTime, proofSize: a.proofSize + b.proofSize });

// Splits the lines into parts at or under the limit (estimate from two samples per call kind, then exact check).
async function split(api, at, lines, limit) {
  const per = {};
  for (const kind of ['DOT', 'asset']) {
    const sample = lines.find((l) => (l.asset === 'DOT') === (kind === 'DOT'));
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

// The relay Root call (relayleg.mjs): clean 2040's HRMP channels, deregister it, move the para account's DOT, release
// the manager's deposit and move exactly that amount to the multisig, and schedule the clean-up of the stale
// PendingRefunds entry a day later. The manager must hold nothing reserved but the deposit (no holds, named reserves,
// freezes or locks): the clean-up's unreserve would otherwise release up to the deposit of that other reserve.
async function relayCall(relay) {
  const { api, at } = relay;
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
    freezes: (await at.query.balances.freezes(m)).toJSON(), locks: (await at.query.balances.locks(m)).toJSON() };
  assert(manager.data.reserved.toBigInt() === deposit && Object.values(other).every((x) => x.length === 0),
    `the manager holds exactly the deposit reserved and nothing else: reserved ${manager.data.reserved}, ${JSON.stringify(other)}`);
  assert(manager.data.free.toBigInt() >= ed && manager.data.frozen.toBigInt() === 0n, 'the manager holds the ED free, nothing frozen');
  const call = relayLegCall(api, { inbound, outbound, deposit });
  const followUp = followUpCall(api);
  assert(followUp.method.encodedLength <= 128, 'the clean-up fits the scheduler inline bound, so no preimage is needed');
  const step1 = para.data.free.toBigInt() + para.data.reserved.toBigInt();
  return {
    call, followUp, inbound, outbound, deposit, dispatchAs: 'dispatch_as_fallible',
    weight: await callWeight(at, call), followUpWeight: await callWeight(at, followUp), ed,
    paraAccount: para.toJSON(), manager: manager.toJSON(), managerOther: other, expectedStep1: step1 + deposit, expectedMultisig: step1 + deposit,
    expectedManager: { free: manager.data.free.toBigInt(), reserved: 0n },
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
  assert(Object.values(snap.sweep_account.holds).every((v) => v === '0'), 'esrSTmn holds none of the five tokens');

  const facts = await ahFacts(at);
  const dec = Object.fromEntries(ASSETS.map(([sym]) => [sym, facts.assets[sym].decimals]));
  const ctx = { multisig: hex(ACCOUNTS.multisig), neverPay: hex(ACCOUNTS.neverPay), accounts: snap.accounts,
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

  // Totals, remainders and the multisig's expected receipts.
  const sum = (rows) => rows.reduce((s, r) => s + r.amount, 0n);
  const paid = Object.fromEntries(ASSETS.map(([sym]) => [sym, sum(payout.filter((l) => l.asset === sym))]));
  const remainder = Object.fromEntries(ASSETS.map(([sym]) => [sym, facts.held[sym] - paid[sym]]));
  for (const [sym] of ASSETS) assert(remainder[sym] >= facts.assets[sym].minBalance, `${sym}: lines leave the sibling at or above its minimum`);
  assert(!facts.sibling.keepsEd, `the sweeps leave the sibling no consumer reference (${facts.sibling.consumersAfterSweeps} left), so it is reaped`);
  const edLeft = facts.sibling.keepsEd ? facts.ed : 0n;
  const receipts = { ...remainder, DOT: remainder.DOT - edLeft };

  // DOT breakdown of the multisig receipt, in Polkadex units (12 decimals).
  const dotClaims = all.filter((c) => c.asset === 'DOT');
  const share12 = BigInt(snap.multisig.holds.DOT);
  const shortfall12 = dotClaims.reduce((s, c) => s + c.claim12, 0n) - facts.held.DOT * 100n;
  const dust12 = payout.filter((l) => l.asset === 'DOT' && l.kind !== 'topup').reduce((s, l) => s + l.claim12 - l.amount * 100n, 0n);
  const excl12 = excluded.filter((c) => c.asset === 'DOT' && c.pubkey !== ctx.multisig).reduce((s, c) => s + c.claim12, 0n);
  const top12 = sum(topups) * 100n;
  const breakdown = { multisig_holder_share: share12, shortfall: -shortfall12, topups: -top12, dust: dust12, excluded_shares: excl12, ed_left_in_sibling: -edLeft * 100n };
  const total12 = Object.values(breakdown).reduce((s, v) => s + v, 0n);
  assert(total12 === receipts.DOT * 100n, `DOT breakdown ${total12} = receipt ${receipts.DOT * 100n}`);

  // Calls: payouts (split into scheduled parts if one call is over half of MaximumWeight), sweeps, relay leg.
  const max = { refTime: facts.maxWeight.refTime.toBigInt(), proofSize: facts.maxWeight.proofSize.toBigInt() };
  const limit = { refTime: max.refTime / PART_SHARE, proofSize: max.proofSize / PART_SHARE };
  const sweepPlan = sweepList(remainder, facts.returns);
  const sweeps = sweepCalls(api, sweepPlan);
  const single = asSibling(api, [...payout.map((l) => lineCall(api, l)), ...sweeps]);
  const singleWeight = await callWeight(at, single);
  const groups = fits(singleWeight, limit) ? [] : await split(api, at, payout, limit);
  const parts = groups.length ? [...groups.map((g) => asSibling(api, g.map((l) => lineCall(api, l)))), asSibling(api, sweeps)] : [single];
  const r = await relayCall(relay);
  const xcm = xcmToRelay(api, r.call.method.toHex());
  const payoutItem = groups.length
    ? api.tx.utility.batchAll(parts.map((p, k) => api.tx.scheduler.scheduleAfter(partAfter(k, parts.length), null, PRIORITY, p)))
    : single;
  const C = api.tx.utility.forceBatch([payoutItem, xcm]);
  const weightC = await callWeight(at, C);
  const partInfo = [];
  for (const [k, p] of parts.entries()) {
    const w = await callWeight(at, p);
    assert(groups.length === 0 || fits(w, limit), `part ${k + 1} at or under half of MaximumWeight`);
    partInfo.push({ part: k + 1, after: groups.length ? partAfter(k, parts.length) : null, lines: k < groups.length ? groups[k].length : (groups.length ? 0 : payout.length),
      sweeps: (k === parts.length - 1) ? sweeps.length : 0,
      assets: k < groups.length ? [...new Set(groups[k].map((l) => l.asset))] : groups.length ? ['sweeps'] : ASSETS.map(([s]) => s),
      call_len: p.method.encodedLength, call_hash: blake2AsHex(p.method.toU8a(), 256), weight: w, pct_of_max: weightPct(w, max) });
  }
  const wrap = await wrappers(api, at, C, weightC);
  writeFiles(out, { snap, ah, relay, facts, payout, excluded, topups, all, paid, remainder, receipts, breakdown, edLeft,
    max, limit, singleWeight, partInfo, parts, sweepPlan, r, C, weightC, wrap, xcm, payoutItem, dec, groups });
  console.log(`call ${wrap.preimage.hash} len ${wrap.preimage.len} parts ${parts.length} lines ${payout.length} -> ${out}`);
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
  // scheduler stores each part (over 128 bytes) as a preimage of its own when C runs.
  const info = (x, file) => ({ file, hash: blake2AsHex(x.method.toU8a(), 256), len: x.method.encodedLength });
  const w = d.wrap;
  writeOut(`${out}/hashes.json`, json({
    preimage_C: { ...info(d.C, 'call.hex'), weight: d.weightC },
    parts: d.parts.map((p, k) => ({ part: k + 1, ...info(p, `part-${k + 1}.hex`), weight: d.partInfo[k].weight, pct_of_max: d.partInfo[k].pct_of_max })),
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
    late_withdrawal_payee: { setting: LATE_WITHDRAWAL_PAYEE, decision: 'decided 6 Dec: the relay destination 14QvqdDw5j2AbkBtcBFEoxED6kSzyBrrB9MfCQrgmJuCfbw' },
    asset_hub: { existential_deposit: units(d.facts.ed, 10), assets: d.facts.assets, max_consumers_assumed: MAX_CONSUMERS,
      sibling: d.facts.sibling, sibling_other_assets: d.facts.other, multisig_before: d.facts.multisig, asset_ids: d.facts.asset_ids },
    sweeps: d.sweepPlan.map((s, k) => ({ item: k + 1, call: s.id === null ? 'balances.transfer_all' : 'assets.transfer_all', asset: s.asset, to: ss58(s.to) })),
    returns: d.facts.returns.map((r) => ({ id: r.id, to: r.to, to_pubkey: r.to_pubkey, amount_units: r.amount, amount: units(r.amount, r.decimals),
      decimals: r.decimals, reason: r.reason, receiver_has_account: r.receiver_has_account })),
    totals: per, line_counts: counts(d.payout), lines: d.payout.length,
    exclusions: d.excluded.map((e) => ({ address: ss58(e.pubkey), pubkey: e.pubkey, asset: e.asset, kind: e.kind, amount: units(e.amount, sym(e.asset)), reason: e.why })),
    topups: d.topups.map((t) => ss58(t.pubkey)),
    multisig_expected: Object.fromEntries(Object.entries(d.receipts).map(([s, v]) => [s, { units: v, amount: units(v, sym(s)) }])),
    dot_breakdown_12dec: Object.fromEntries(Object.entries(d.breakdown).map(([k, v]) => [k, units(v, 12)])),
    weights: { scheduler_maximum: d.max, part_limit: d.limit, single_payout_call: d.singleWeight, single_pct: weightPct(d.singleWeight, d.max),
      call_C: d.weightC, block_weights_max: d.facts.blockWeights.maxBlock.toJSON() },
    parts: d.partInfo, priority: PRIORITY,
    relay: { call_hex_len: d.r.call.method.encodedLength, call_hash: blake2AsHex(d.r.call.method.toU8a(), 256), num_inbound: d.r.inbound, num_outbound: d.r.outbound,
      deposit: units(d.r.deposit, 10), deposit_planck: d.r.deposit, dispatch_as: d.r.dispatchAs, weight: d.r.weight, para_account: d.r.paraAccount, manager: d.r.manager,
      manager_other_reserves: d.r.managerOther, manager_after_leg: { free: d.r.expectedManager.free, reserved: d.r.expectedManager.reserved },
      deposit_moves: `in the relay leg: balances.force_unreserve(manager, ${units(d.r.deposit, 10)} DOT), then utility.dispatch_as_fallible(manager, balances.transfer_keep_alive(multisig, ${units(d.r.deposit, 10)} DOT))`,
      expected_multisig: units(d.r.expectedMultisig, 10), expected_multisig_planck: d.r.expectedMultisig,
      expected_multisig_relay_leg: units(d.r.expectedStep1, 10), expected_multisig_relay_leg_planck: d.r.expectedStep1, xcm_version: 5,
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
