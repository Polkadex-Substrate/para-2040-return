// Copyright (C) 2026 The Polkadex Authors.
// Rehearses the para 2040 call through a referendum on chopsticks forks of Asset Hub and the relay (xcm mode).
// Usage: node rehearse.mjs --call-dir out/call-<block> --mode <mode> [--stop-after <step>]
// The six paths: whitelisted (the Fellowship whitelists before submission), root (Root track), negative (whitelisted,
// with two lines broken just before enactment), deferred (the Fellowship whitelists only after enactment; a signed
// account that is neither the proposer nor the Fellowship then dispatches the deferred call), spent (Root track, with
// the manager's DOT on Asset Hub set to its floor, the existential deposit its other asset accounts keep, just before
// enactment, as if the holder of its key had spent all it can there), proxy (whitelisted, with the manager's key holder
// adding a proxy on the relay before the relay leg, relayleg.mjs managerProxy).
// Two more runs on the whitelisted path: crowded (a Root task of three quarters of MaximumWeight at priority 0 in part
// 1's agenda, so the scheduler postpones part 1) and extra (one block before the sweep part, an asset outside the five
// reaches the sibling); these two stop after the parts and the relay leg, without the clean-up.
// On the relay it then runs the clean-up of the stale refund entry: two session changes, then the clean-up's block
// (relayleg.mjs). The relay's downward message goes into the next Asset Hub block, before part 1's relay number. The
// parts are followed as a chain: C schedules part 1 and each part, when it runs, schedules the next (followParts).
// Writes <call-dir>/rehearsal-<mode>/run.json (events, balances before and after, relay state); verdict.mjs judges it.
import { readFileSync } from 'node:fs';
import { stringToU8a, u8aToHex } from '@polkadot/util';
import { blake2AsU8a } from '@polkadot/util-crypto';
import { Driver, KEEP, log, relayState, signed, startForks, stopForks } from './forks.mjs';
import { deliverDownward, followUpPhase, legState, managerProxy, trackDownward } from './relayleg.mjs';
import {
  ACCOUNTS, ASSET_ID, FELLOWSHIP_ORIGIN, assert, hex, json, multi, parseArgs, readJson, writeOut,
} from './lib.mjs';

export const MODES = ['whitelisted', 'root', 'negative', 'deferred', 'spent', 'proxy', 'crowded', 'extra'];
const CROWD_SHARE = [3n, 4n];         // the crowded run's Root task declares 3/4 of MaximumWeight in both dimensions
const EXTRA_ASSET = 20_402_040;       // the extra run's asset id if Assets.NextAssetId is unset (if set, create takes only that id)

const DEV = u8aToHex(blake2AsU8a(stringToU8a('p2040 rehearsal dev account'), 256));   // a key nobody holds

// The spent run: the manager's free DOT on Asset Hub set to the existential deposit, the floor its other asset
// accounts (consumer references) keep it at, everything else in the account as it was, as if the holder of its key had
// spent all it can there before enactment. The relay is not touched.
async function spendManager(ah, api) {
  const ed = api.consts.balances.existentialDeposit.toBigInt();
  const before = (await api.query.system.account(ACCOUNTS.manager)).toJSON();
  await ah.set([[api.query.system.account, [ACCOUNTS.manager], { ...before, data: { ...before.data, free: ed } }]]);
  return { asset_hub: { existential_deposit: ed.toString(), before, after: (await api.query.system.account(ACCOUNTS.manager)).toJSON() } };
}
const DEV_FUNDS = 300_000n * 10n ** 10n;
const RELAYER = u8aToHex(blake2AsU8a(stringToU8a('p2040 rehearsal relayer account'), 256));   // a key nobody holds
const RELAYER_FUNDS = 10n * 10n ** 10n;
const devAccount = (free) => ({ nonce: 0, consumers: 0, providers: 1, sufficients: 0,
  data: { free, reserved: 0, frozen: 0, flags: '0x80000000000000000000000000000000' } });
const assetId = (s) => ASSET_ID[s] ?? Number(s);   // the five by symbol, any other asset by its id

// Free DOT and asset balances of [pubkey, asset] pairs at one block (asset accounts: balance and status).
async function balancesAt(api, hash, pairs) {
  const at = await api.at(hash);
  const accts = [...new Set(pairs.map(([p]) => p))];
  const sys = await multi(at.query.system.account, accts);
  const sysMap = new Map(accts.map((a, i) => [a, sys[i]]));
  const assetPairs = pairs.filter(([, s]) => s !== 'DOT');
  const acc = await multi(at.query.assets.account, assetPairs.map(([p, s]) => [assetId(s), p]));
  const out = {};
  for (const [p, s] of pairs.filter(([, x]) => x === 'DOT')) {
    const a = sysMap.get(p);
    out[`${p}|DOT`] = { free: a.data.free.toBigInt(), reserved: a.data.reserved.toBigInt(), providers: a.providers.toNumber(), consumers: a.consumers.toNumber() };
  }
  assetPairs.forEach(([p, s], i) => {
    out[`${p}|${s}`] = acc[i].isSome ? { balance: acc[i].unwrap().balance.toBigInt(), status: acc[i].unwrap().status.type } : { balance: 0n, status: 'none' };
  });
  return out;
}

// The sibling at one block: its System.Account and every asset account it holds, over all asset ids of the build.
async function siblingState(api, hash, ids) {
  const at = await api.at(hash);
  const acc = await multi(at.query.assets.account, ids.map((id) => [id, ACCOUNTS.sibling]));
  return { account: (await at.query.system.account(ACCOUNTS.sibling)).toJSON(), asset_ids_checked: ids.length,
    asset_accounts: acc.map((a, i) => [ids[i], a]).filter(([, a]) => a.isSome).map(([id, a]) => ({ id, ...a.unwrap().toJSON() })) };
}

function readList(dir) {
  const rows = readFileSync(`${dir}/list.csv`, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
  return rows.map(([address, pubkey, asset, amount, , kind]) => ({ address, pubkey, asset, amount: BigInt(amount), kind }));
}

// Puts the referendum into its confirming phase with a full aye tally, then lets the pallet confirm it on a Root nudge.
async function pass(drv, index, track) {
  const { api } = drv;
  const st = (await api.query.referenda.referendumInfoFor(index)).unwrap().asOngoing.toJSON();
  const total = (await api.query.balances.totalIssuance()).toBigInt();
  const when = drv.now + 1;
  st.deciding = { since: when - 1, confirming: when - 1 };
  st.tally = { ayes: total, nays: 0, support: total };
  const deciding = (await api.query.referenda.decidingCount(track)).toNumber();
  await drv.set([[api.query.referenda.referendumInfoFor, [index], { Ongoing: st }], [api.query.referenda.decidingCount, [track], deciding + 1]]);
  const b = await drv.run('nudge: referendum confirms', [{ origin: { system: 'Root' }, call: api.tx.referenda.nudgeReferendum(index) }]);
  const confirmed = b.events.find((e) => e.event === 'Referenda.Confirmed' && e.data[0] === index);
  const scheduled = b.events.filter((e) => e.event === 'Scheduler.Scheduled').map((e) => e.data);
  assert(confirmed, 'Referenda.Confirmed');
  return { block: b.number, now: b.now, scheduled, tally: st.tally };
}

// Deferred path, after the enactment block: the enactment only recorded a deferral (C was not whitelisted yet). A relayer
// is refused while C is off the whitelist; the Fellowship whitelists; the relayer then dispatches C as Root, fee-free.
// Returns the relayer's block and the relay block number C saw there.
async function deferredDispatch(ah, m, en, siblingBefore, fellowshipWhitelists, step) {
  const { api } = ah;
  const hash = m.call.hash;
  const entry = async () => (await api.query.whitelist.deferredDispatch(hash)).toJSON();
  const sibFree = async (at) => (await (await api.at(at)).query.system.account(ACCOUNTS.sibling)).data.free.toBigInt();
  step('deferred at enactment', { block: en.number, now: en.now, expire_at: await entry(),
    dispatch_deferred: en.events.some((e) => e.event === 'Whitelist.DispatchDeferred' && e.data[0] === hash),
    whitelisted_call_dispatched: en.events.some((e) => e.event === 'Whitelist.WhitelistedCallDispatched'),
    scheduled: en.events.filter((e) => e.event === 'Scheduler.Scheduled').map((e) => e.data),
    xcm_sent: en.events.some((e) => e.event === 'PolkadotXcm.Sent'),
    sibling_free_before: BigInt(siblingBefore.account.data.free), sibling_free_after: await sibFree(en.hash) });

  await ah.set([[api.query.system.account, [RELAYER], devAccount(RELAYER_FUNDS)]]);
  const dispatchTx = () => api.tx(api.createType('Call', m.wrappers.whitelisted.dispatch_whitelisted_call.hex));
  const early = await signed(ah, 'relayer dispatch before whitelisting', [[RELAYER, dispatchTx()]], true);
  step('relayer before whitelisting', { block: early.number, ok: early.results[0].ok, error: early.results[0].error,
    entry_kept: (await entry()) !== null, sibling_free_after: await sibFree(early.hash) });

  await fellowshipWhitelists('whitelist.whitelistCall by the Fellowship origin, after enactment');
  const free = async () => (await api.query.system.account(RELAYER)).data.free.toBigInt();
  const freeBefore = await free();
  const rel = await signed(ah, 'relayer dispatches the deferred call', [[RELAYER, dispatchTx()]]);
  const when = (await (await api.at(rel.hash)).query.parachainSystem.lastRelayChainBlockNumber()).toNumber();
  const ev = (name) => rel.events.filter((e) => e.event === name);
  step('relayed', { block: rel.number, now: rel.now, relay_number: when, relayer: RELAYER, fee: freeBefore - (await free()),
    dispatched: ev('Whitelist.WhitelistedCallDispatched').map((e) => ({ hash: e.data[0], result: e.data[1], error: e.error ?? null })),
    executed: ev('Whitelist.DeferredDispatchExecuted').map((e) => e.data),
    fee_events: rel.events.filter((e) => /^(TransactionPayment|AssetTxPayment|AssetConversionTxPayment)\./.test(e.event)).map((e) => [e.event, e.data]),
    entry_after: await entry(), whitelisted_after: (await api.query.whitelist.whitelistedCall(hash)).isSome,
    xcm_sent: ev('PolkadotXcm.Sent').length });
  return { block: rel, when };
}

// Follows the chain of parts from the block in which C ran: each part is matched to the task that schedules it by the hash
// of the call in the agenda (the scheduler binds a part over 128 bytes as a Lookup), and recorded with the block that
// scheduled it, by C or by the part before it, and the block it ran in. `hook(next)` runs before each block; it may
// build blocks of its own through `next`, which records them like the others. Stops one block after the last part ran.
async function followParts(drv, hashes, first, dmp, hook) {
  const { api } = drv;
  const want = hashes.parts.map((p) => p.hash);
  const chain = [];
  const see = async (b, track = true) => {
    if (track) await trackDownward(api, dmp, b);
    const agendaAt = await api.at(b.hash);
    for (const [i, e] of b.events.entries()) {
      if (e.event === 'Scheduler.Scheduled') {
        const [when, index] = e.data;
        const t = (await agendaAt.query.scheduler.agenda(when))[index];
        const call = t?.isSome ? t.unwrap().call : null;
        // The Lookup's own hash field (polkadot.js keeps it as hash_; .hash is the hash of the codec's encoding).
        const hash = call?.isLookup ? call.asLookup.toJSON().hash : null;
        const k = want.indexOf(hash);
        if (k < 0) continue;
        const by = b.events.slice(i).find((x) => x.event === 'Scheduler.Dispatched');
        const parent = by && chain.find((c) => c.when === by.data[0][0] && c.index === by.data[0][1]);
        chain.push({ part: k + 1, when, index, hash, len: call.asLookup.len.toNumber(), priority: t.unwrap().priority.toNumber(),
          origin: t.unwrap().origin.toJSON(), scheduled_block: b.number, scheduled_now: b.now, scheduled_by: parent ? `part ${parent.part}` : 'C' });
      }
      if (e.event === 'Scheduler.Dispatched') {
        const c = chain.find((x) => x.when === e.data[0][0] && x.index === e.data[0][1]);
        if (c) Object.assign(c, { dispatched_block: b.number, dispatched_now: b.now, result: e.data[2], error: e.error ?? null });
      }
      if (e.event === 'Scheduler.AgendaIncomplete') chain.incomplete = [...(chain.incomplete ?? []), { block: b.number, now: b.now, when: e.data[0] }];
    }
    return b;
  };
  const next = async (label, build = () => drv.block(label)) => see(await build());
  await see(first, false);
  const done = () => chain.length === want.length && chain.every((c) => c.dispatched_block !== undefined);
  for (let guard = 0; !done(); guard++) {
    assert(guard < 60, `parts: the chain did not finish (${JSON.stringify(chain.map((c) => [c.part, c.when, c.dispatched_block ?? null]))})`);
    if (hook) await hook(chain, next);
    if (!done()) await next('parts');
  }
  await next('after the parts');
  return { chain, incomplete: chain.incomplete ?? [] };
}

// The crowded run: a Root task that declares three quarters of MaximumWeight (utility.with_weight of a remark) is put in
// part 1's agenda at priority 0, ahead of part 1 (priority 63), so the scheduler runs it first and postpones part 1.
async function crowd(drv, m, when) {
  const { api } = drv;
  const [n, d] = CROWD_SHARE;
  const w = { refTime: BigInt(m.weights.scheduler_maximum.refTime) * n / d, proofSize: BigInt(m.weights.scheduler_maximum.proofSize) * n / d };
  const call = api.tx.utility.withWeight(api.tx.system.remark('0x7032303430'), w);
  const index = await drv.schedule(when, [{ origin: { system: 'Root' }, call }]);
  return { when, index, weight: w, share: `${n}/${d}`, call_hex: call.method.toHex(), agenda: (await api.query.scheduler.agenda(when)).toJSON().map((t) => t && { priority: t.priority, call: t.call }) };
}

// The extra run: one block before the sweep part, a new asset is created on the fork and 1 unit of it is minted to the
// sibling, as anyone can do, so the sibling holds an asset account that the call does not sweep.
async function extraAsset(drv, dev, next) {
  const { api } = drv;
  const nextId = await api.query.assets.nextAssetId();
  const id = nextId.isSome ? nextId.unwrap().toNumber() : EXTRA_ASSET;
  assert((await api.query.assets.asset(id)).isNone, `asset ${id} unused on Asset Hub`);
  const b = await next('extra: an asset outside the five reaches the sibling', () => signed(drv, 'extra: an asset outside the five reaches the sibling',
    [[dev, api.tx.assets.create(id, { Id: dev }, 1)], [dev, api.tx.assets.mint(id, { Id: hex(ACCOUNTS.sibling) }, 1)]]));
  const at = await api.at(b.hash);
  return { block: b.number, now: b.now, asset: id, sibling_asset_account: (await at.query.assets.account(id, ACCOUNTS.sibling)).toJSON(),
    sibling: (await at.query.system.account(ACCOUNTS.sibling)).toJSON() };
}

// Moves a scheduled task to the agenda of another relay block, keeping its name lookup (used for the Root track's 1-day wait).
async function moveTask(drv, [when, index], to) {
  const { api } = drv;
  const agenda = (await api.query.scheduler.agenda(when)).toJSON();
  const task = agenda[index];
  agenda[index] = null;
  const target = (await api.query.scheduler.agenda(to)).toJSON();
  await drv.set([[api.query.scheduler.agenda, [when], agenda], [api.query.scheduler.agenda, [to], [...target, task]],
    [api.query.scheduler.lookup, [task.maybeId], [to, target.length]]]);
  return { from: [when, index], to: [to, target.length], id: task.maybeId };
}

// The two lines the negative run breaks: a DED recipient (provider, no DOT/PINK line, no DED account yet) is reaped,
// and a USDT recipient's existing asset account is set to Blocked.
async function breakTwo(drv, list, before) {
  const { api } = drv;
  const has = (p, s) => list.some((l) => l.pubkey === p && l.asset === s);
  const ded = list.find((l) => l.asset === 'DED' && !has(l.pubkey, 'DOT') && !has(l.pubkey, 'PINK') && !has(l.pubkey, 'USDT')
    && before[`${l.pubkey}|DOT`]?.providers > 0 && before[`${l.pubkey}|DED`]?.status === 'none');
  const usdt = list.find((l) => l.asset === 'USDT' && l.kind === 'holder' && before[`${l.pubkey}|USDT`]?.status === 'Liquid'
    && before[`${l.pubkey}|USDT`].balance > 0n);
  assert(ded && usdt, 'negative-run candidates found');
  const acc = (await api.query.assets.account(ASSET_ID.USDT, usdt.pubkey)).unwrap().toJSON();
  await drv.set([[api.query.system.account, [ded.pubkey], null],
    [api.query.assets.account, [ASSET_ID.USDT, usdt.pubkey], { ...acc, status: 'Blocked' }]]);
  return { reaped_ded: ded, blocked_usdt: usdt };
}

async function main() {
  const args = parseArgs();
  const dir = args['call-dir'];
  const mode = args.mode ?? 'whitelisted';
  const stopAfter = args['stop-after'];
  assert(MODES.includes(mode), `mode ${mode}`);
  const m = readJson(`${dir}/manifest.json`);
  const C = readFileSync(`${dir}/call.hex`, 'utf8').trim();
  const list = readList(dir).filter((l) => l.kind !== 'sweep');
  const out = `${dir}/rehearsal-${mode}`;
  const run = { mode, call: m.call, heads: m.heads, started: new Date().toISOString(), steps: [], notes: [] };
  const step = (name, data) => { run.steps.push({ name, ...data }); log(name, JSON.stringify(data, (_, x) => (typeof x === 'bigint' ? x.toString() : x)).slice(0, 300)); };
  const t0 = Date.now();

  const forks = await startForks(m.heads);
  const { ahApi: api, relayApi } = forks;
  try {
    const L0 = (await api.query.parachainSystem.lastRelayChainBlockNumber()).toNumber();
    const ah = new Driver('asset_hub', api, forks.ah.chain, L0);
    const relay = new Driver('relay', relayApi, forks.relay.chain, null);
    step('forks', { ah: m.heads.asset_hub.number, relay: m.heads.relay.number, relay_number_seen_by_ah: L0, incomplete_since: (await api.query.scheduler.incompleteSince()).toJSON() });

    // Balances before (this also warms the fork's storage cache for every recipient).
    const returns = (m.returns ?? []).flatMap((r) => [`${r.to_pubkey}|${r.id}`, `${hex(ACCOUNTS.sibling)}|${r.id}`]);
    const pairs = [...new Set(list.map((l) => `${l.pubkey}|${l.asset}`)), ...['DOT', 'USDT', 'USDC', 'DED', 'PINK'].flatMap((s) => [`${hex(ACCOUNTS.multisig)}|${s}`, `${hex(ACCOUNTS.sibling)}|${s}`]), ...returns]
      .filter((v, i, a) => a.indexOf(v) === i).map((k) => k.split('|'));
    // DOT state of every account is needed for the negative run's candidate choice.
    const allPairs = [...pairs, ...[...new Set(list.map((l) => l.pubkey))].map((p) => [p, 'DOT'])].filter((v, i, a) => a.findIndex((x) => x[0] === v[0] && x[1] === v[1]) === i);
    const before = await balancesAt(api, m.heads.asset_hub.hash, allPairs);
    // The relay just before the relay leg: the head, or (proxy) the block in which the manager added its proxy.
    let relayHash = m.heads.relay.hash;
    if (mode === 'proxy') {
      const px = await managerProxy(relay);
      step('proxy: the manager adds a proxy on the relay before the relay leg', px);
      relayHash = px.hash;
    }
    const relayBefore = await relayState(relayApi, relayHash);
    const managerAh = async () => (await api.query.system.account(ACCOUNTS.manager)).toJSON();
    const ahManager = { head: await managerAh() };
    const legBefore = await legState(relayApi, relayHash, m.relay.follow_up.call_hex);
    const ids = m.asset_hub.asset_ids;
    const siblingBefore = await siblingState(api, m.heads.asset_hub.hash, ids);
    step('balances before', { pairs: allPairs.length, sibling_asset_accounts: siblingBefore.asset_accounts.length, seconds: (Date.now() - t0) / 1000 });

    await ah.set([[api.query.system.account, [DEV], devAccount(DEV_FUNDS)]]);
    const noted = await signed(ah, 'preimage.notePreimage', [[DEV, api.tx.preimage.notePreimage(C)]]);
    const holds = (await api.query.balances.holds(DEV)).toJSON();
    const devAfter = (await api.query.system.account(DEV)).toJSON();
    step('preimage noted', { block: noted.number, holds, preimage_status: (await api.query.preimage.requestStatusFor(m.call.hash)).toJSON(),
      noted_event: noted.events.some((e) => e.event === 'Preimage.Noted' && e.data[0] === m.call.hash), dev_reserved: devAfter.data.reserved });
    if (stopAfter === 'preimage') return;

    const rootTrack = mode === 'root' || mode === 'spent';
    const whitelisted = !rootTrack;
    const deferred = mode === 'deferred';
    // The Fellowship's whitelist_call, run through the agenda with its XCM origin.
    const fellowshipWhitelists = async (label) => {
      const wl = await ah.run(label, [{ origin: FELLOWSHIP_ORIGIN, call: api.tx.whitelist.whitelistCall(m.call.hash) }]);
      const disp = wl.events.find((e) => e.event === 'Scheduler.Dispatched');
      step('whitelisted', { block: wl.number, now: wl.now, dispatched: disp?.data, error: disp?.error ?? null,
        call_whitelisted: wl.events.some((e) => e.event === 'Whitelist.CallWhitelisted' && e.data[0] === m.call.hash),
        stored: (await api.query.whitelist.whitelistedCall(m.call.hash)).isSome });
    };
    if (whitelisted && !deferred) await fellowshipWhitelists('whitelist.whitelistCall by the Fellowship origin');
    const w = m.wrappers[whitelisted ? 'whitelisted' : 'root'];
    const submitTx = api.tx(api.createType('Call', w.submit.hex));
    const index = (await api.query.referenda.referendumCount()).toNumber();
    const sub = await signed(ah, 'referenda.submit + placeDecisionDeposit', [[DEV, submitTx], [DEV, api.tx.referenda.placeDecisionDeposit(index)]]);
    const info = (await api.query.referenda.referendumInfoFor(index)).unwrap().asOngoing.toJSON();
    step('submitted', { block: sub.number, index, track: info.track, origin: info.origin, proposal: info.proposal, enactment: info.enactment,
      decision_deposit: info.decisionDeposit, events: sub.events.filter((e) => e.event.startsWith('Referenda.')).map((e) => e.event) });
    if (stopAfter === 'submit') return;

    const confirmed = await pass(ah, index, w.track);
    const enact = confirmed.scheduled.find(([when]) => when >= confirmed.now + w.min_enactment);
    assert(enact, 'enactment scheduled after the minimum enactment period');
    step('confirmed', { ...confirmed, enactment: enact });
    let when = enact[0];
    if (rootTrack) {
      const moved = await moveTask(ah, enact, ah.now + 1);
      run.notes.push(`Root track: the enactment task was moved from relay block ${moved.from[0]} to ${moved.to[0]} in the agenda (the 14,400-block wait was skipped); the scheduler dispatched it.`);
      step('enactment moved', moved);
      when = moved.to[0];
    }
    while (ah.now < when) await ah.block('waiting for enactment');
    if (mode === 'negative') step('negative: lines broken just before enactment', await breakTwo(ah, list, before));
    if (mode === 'spent') step('spent: the manager\'s DOT on Asset Hub set to its floor (the existential deposit) just before enactment', await spendManager(ah, api));
    ahManager.before_c = await managerAh();   // after the spent run's override

    // Enactment, then one block per scheduled part.
    const en = await ah.block('enactment');
    assert(en.now === when, `enactment serviced at ${en.now}`);
    let dispatch = { block: en, when: en.now };   // the block in which C itself ran, and the relay number it saw
    if (deferred) dispatch = await deferredDispatch(ah, m, en, siblingBefore, fellowshipWhitelists, step);
    const parts = dispatch.block.events.filter((e) => e.event === 'Scheduler.Scheduled').map((e) => e.data).filter(([w2]) => w2 > dispatch.when);
    step('enacted', { block: en.number, now: en.now, dispatch_block: dispatch.block.number, dispatch_when: dispatch.when, parts,
      events: en.events.filter((e) => KEEP.test(e.event)).map((e) => [e.event, e.error ?? null]) });
    await new Promise((r) => setTimeout(r, 3000));   // the UMP subscription hands the message to the relay pool
    const rb = await relay.block('relay: UMP from Asset Hub');
    step('relay block', { block: rb.number, events: rb.events.filter((e) => KEEP.test(e.event)).map((e) => [e.event, e.data, e.error ?? null]) });
    let dmp = null;
    if (m.relay.teleport || m.relay.sweep) {
      assert(parts.length > 0 && ah.now < Math.min(...parts.map(([w2]) => w2)), 'the downward messages go in before part 1');
      dmp = await deliverDownward(ah, relayApi, rb);
      step('downward messages delivered', { relay_block: dmp.relay_block, messages: dmp.messages.length, asset_hub_block: dmp.delivered.block, now: dmp.delivered.now,
        processed: dmp.processed.map((p) => [p.block, p.success]), multisig: [dmp.multisig_before, dmp.multisig_after?.free ?? null] });
    }
    // The chain of parts, with the crowded or extra run's step at its place.
    const hashes = readJson(`${dir}/hashes.json`);
    let crowded = null;
    let extraRun = null;
    // Runs before each block; ah.now is the relay number whose agenda the next block services.
    const hook = async (chain, next) => {
      const n = hashes.parts.length;
      if (mode === 'crowded' && !crowded && chain[0] && ah.now === chain[0].when) {
        crowded = await crowd(ah, m, chain[0].when);
        step('crowded: a Root task of 3/4 of MaximumWeight put ahead of part 1 in its agenda', crowded);
      }
      const last = chain.find((c) => c.part === n);
      if (mode === 'extra' && !extraRun && last && last.dispatched_block === undefined && ah.now + 1 === last.when) {
        extraRun = await extraAsset(ah, DEV, next);
        step('extra: one block before the sweep part, 1 unit of a new asset minted to the sibling', extraRun);
      }
    };
    const followed = await followParts(ah, hashes, dispatch.block, dmp, hook);
    step('parts', { chain: followed.chain.map((c) => [c.part, c.scheduled_by, c.when, c.dispatched_now, c.error]), incomplete: followed.incomplete });
    const rb2 = await relay.block('relay: next block');

    const head = (await api.rpc.chain.getHeader()).hash.toHex();
    const after = await balancesAt(api, head, allPairs);
    ahManager.end = await managerAh();
    const relayAfter = await relayState(relayApi, rb2.hash);
    const sibIds = extraRun ? [...ids, extraRun.asset] : ids;
    Object.assign(run, { ump: forks.ump, referendum: index, enactment_when: when, dispatch_when: dispatch.when, dispatch_block: dispatch.block.number,
      parts_scheduled: parts, parts_chain: followed.chain, agenda_incomplete: followed.incomplete, crowded, extra: extraRun,
      before, after, sibling_before: siblingBefore, sibling_after: await siblingState(api, head, sibIds),
      relay_before: relayBefore, relay_after: relayAfter, relay_leg_before: legBefore, relay_leg_block: rb.number,
      relay_leg_balance_events: rb.events.filter((e) => e.event.startsWith('Balances.')).map((e) => ({ event: e.event, data: e.data })),
      ...(dmp ? { teleport: dmp } : {}), ah_manager: ahManager, ah_blocks: ah.blocks, relay_blocks: relay.blocks, relay_leg: {} });
    // The clean-up on the relay (relayleg.mjs): two session changes, then the clean-up's block. The crowded and extra
    // runs record the relay leg's state and stop there.
    if (mode === 'crowded' || mode === 'extra') {
      run.relay_leg.leg = await legState(relayApi, rb.hash, m.relay.follow_up.call_hex);
      run.notes.push(`${mode}: the relay's clean-up was not run (the six paths run it); the relay leg's state after its block is recorded.`);
    } else {
      await followUpPhase(relay, rb.hash, m.relay.follow_up.call_hex, mode === 'negative', step, run.relay_leg);
      run.relay_final = await relayState(relayApi, run.relay_leg.final.hash);
    }
    run.seconds = (Date.now() - t0) / 1000;
    step('done', { seconds: run.seconds });
  } finally {
    run.finished = new Date().toISOString();
    writeOut(`${out}/run.json`, json(run));
    await stopForks(forks);
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
