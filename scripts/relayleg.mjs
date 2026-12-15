// Copyright (C) 2026 The Polkadex Authors.
// The relay leg of the para 2040 call and its clean-up task: the calls (used by build.mjs), the relay fork steps that
// rehearse them (used by rehearse.mjs and variant_b.mjs), and the checks of the teleport (used by verdict.mjs and
// variant_b.mjs).
//
// Since relay spec 2007001 (relay #34,260,857, 11 Dec 2026), registrar.deregister keeps an on-demand para's deposit
// reserved on the manager and records it in Registrar.PendingRefunds until the para is offboarded, at the second
// session change after the call; a second deregister by Root or the manager then unreserves it (polkadot-sdk 00e1348a,
// polkadot/runtime/common/src/paras_registrar/mod.rs). The relay leg moves the deposit at once instead: Root
// force-unreserves it and the manager sends it on to the Council multisig, in the same batch_all. The PendingRefunds
// entry is then stale, so the leg schedules the second deregister as a named Root task a day later, with retries, only
// to clear it; with nothing reserved on the manager it moves no DOT.
//
// Where the DOT goes is RELAY_DOT_DESTINATION in build.mjs. With the teleport, the para account and the manager each
// teleport their DOT to the multisig on Asset Hub (xcm_pallet.limited_teleport_assets): the relay burns it and sends
// Asset Hub one message per teleport; Asset Hub takes the same amount from its teleport check account, keeps its
// execution fee and deposits the rest to the multisig. The relay takes a delivery fee from the sender after the
// teleported DOT, so each sender keeps a margin for it, on top of the existential deposit that keeps it open.
// With the sweep, what only Root can move goes to the multisig on Asset Hub in one teleport: the manager sends exactly
// the released deposit to the para account (transfer_keep_alive), then the para account runs one XCM program
// (sweepProgram) for its own DOT and the deposit, in which the relay takes its delivery fee out of the teleported DOT,
// so nothing is kept back and the para account is reaped. Both amounts are fixed: nobody holds the para account's key,
// and the manager's key holder can neither touch the reserved deposit nor make the exact transfer of it fail. The
// manager keeps its own DOT on the relay. Until 15 Dec the manager sent all it held (transfer_all) and the program
// withdrew that too; a reserve the key holder took before the leg then kept the manager's existential deposit back,
// the fixed withdrawal failed and batch_all reverted the whole leg.
import { setStorage } from '@acala-network/chopsticks';
import { stringToU8a } from '@polkadot/util';
import { blake2AsHex } from '@polkadot/util-crypto';
import { signed } from './forks.mjs';
import { ACCOUNTS, PARA, assert, hex, units } from './lib.mjs';

export const AH_PARA = 1000;
// Asset Hub's teleport check account ("modl" + "py/xcmch"): Asset Hub takes each teleport from the relay out of it.
export const AH_CHECK_ACCOUNT = '13UVJyLnbVp9x5XDyJv8g8r3UddNwBrdaH7AADCmw9XQWvYW';

// after: relay blocks from the relay leg to the clean-up, a day; offboarding takes at most two 4-hour sessions.
export const FOLLOW_UP = { label: 'para 2040 refund clean-up', after: 14_400, retries: 24, period: 600, priority: 63 };
export const FOLLOW_UP_ID = blake2AsHex(stringToU8a(FOLLOW_UP.label), 256);

// The clean-up: the second deregister, which removes the stale Registrar.PendingRefunds(2040) entry once 2040 is
// offboarded (before that it fails with CannotDeregister and the scheduler retries it). Its unreserve of the recorded
// deposit finds nothing reserved on the manager, so it moves no DOT.
export function followUpCall(api) {
  return api.tx.registrar.deregister(PARA);
}

// A teleport of `amount` DOT from the dispatching account to the multisig on Asset Hub (the call variant_b.mjs used on
// 6 Dec): destination Asset Hub, beneficiary the multisig's 32 bytes, DOT as the fee asset, no weight limit.
export function teleportCall(api, amount) {
  const loc = (interior) => ({ V5: { parents: 0, interior: { X1: [interior] } } });
  return api.tx.xcmPallet.limitedTeleportAssets(loc({ Parachain: AH_PARA }),
    loc({ AccountId32: { network: null, id: hex(ACCOUNTS.multisig) } }),
    { V5: [{ id: { parents: 0, interior: 'Here' }, fun: { Fungible: amount } }] }, 0, 'Unlimited');
}

// The sweep's XCM program, run on the relay by the para account (xcm_pallet.execute): WithdrawAsset of `amount` DOT,
// then InitiateTeleport of all of it to Asset Hub. With no PayFees and no jit_withdraw, the relay takes its delivery fee
// out of the teleported DOT, so whatever the fee is at enactment, nothing is left behind. On Asset Hub, BuyExecution
// offers SWEEP_AH_FEES of the DOT for execution and DepositAsset puts all that is left, the unused fee included, in the
// multisig, so a higher Asset Hub fee only lowers what the multisig receives.
export const SWEEP_AH_FEES = 10n ** 11n;   // 10 DOT offered for execution on Asset Hub, where it costs about 0.0008 DOT
export function sweepProgram(amount) {
  const all = { Wild: { AllCounted: 1 } };
  return { V5: [
    { WithdrawAsset: [{ id: { parents: 0, interior: 'Here' }, fun: { Fungible: amount } }] },
    { InitiateTeleport: { assets: all, dest: { parents: 0, interior: { X1: [{ Parachain: AH_PARA }] } }, xcm: [
      { BuyExecution: { fees: { id: { parents: 1, interior: 'Here' }, fun: { Fungible: SWEEP_AH_FEES } }, weightLimit: 'Unlimited' } },
      { DepositAsset: { assets: all, beneficiary: { parents: 0, interior: { X1: [{ AccountId32: { network: null, id: hex(ACCOUNTS.multisig) } }] } } } },
    ] } },
  ] };
}
const sweepExecute = (api, amount, maxWeight) => api.tx.utility.dispatchAsFallible({ system: { Signed: ACCOUNTS.paraAccount } },
  api.tx.xcmPallet.execute(sweepProgram(amount), maxWeight));

// The relay Root call: clean 2040's HRMP channels, deregister it, send the para account's DOT to the multisig, release
// the manager's deposit and send it on to the multisig, and schedule the clean-up with its retries. Without `teleport`
// or `sweep` the DOT moves to the multisig on the relay (balances.transfer_all, and transfer_keep_alive of exactly the
// deposit); with `teleport` ({ para, manager }: the amounts) both senders teleport it to the multisig on Asset Hub.
// With `sweep` ({ amount, maxWeight }) the manager sends exactly the deposit to the para account (transfer_keep_alive),
// and the para account runs its program for `amount`: its own DOT and the deposit.
// batch_all and dispatch_as_fallible make it all or nothing: if a transfer fails, nothing of the relay leg stays.
export function relayLegCall(api, { inbound, outbound, deposit, teleport = null, sweep = null }) {
  const f = FOLLOW_UP;
  const ms = { Id: hex(ACCOUNTS.multisig) };
  const as = (who, call) => api.tx.utility.dispatchAsFallible({ system: { Signed: who } }, call);
  const unreserve = api.tx.balances.forceUnreserve({ Id: hex(ACCOUNTS.manager) }, deposit);
  const dot = sweep
    ? [unreserve, as(ACCOUNTS.manager, api.tx.balances.transferKeepAlive({ Id: hex(ACCOUNTS.paraAccount) }, deposit)),
      sweepExecute(api, sweep.amount, sweep.maxWeight)]
    : [as(ACCOUNTS.paraAccount, teleport ? teleportCall(api, teleport.para) : api.tx.balances.transferAll(ms, false)), unreserve,
      as(ACCOUNTS.manager, teleport ? teleportCall(api, teleport.manager) : api.tx.balances.transferKeepAlive(ms, deposit))];
  return api.tx.utility.batchAll([
    api.tx.hrmp.forceCleanHrmp(PARA, inbound, outbound),
    api.tx.registrar.deregister(PARA),
    ...dot,
    api.tx.scheduler.scheduleNamedAfter(FOLLOW_UP_ID, f.after, null, f.priority, followUpCall(api)),
    api.tx.scheduler.setRetryNamed(FOLLOW_UP_ID, f.retries, f.period),
  ]);
}

// The manager's key holder acting before the relay leg, on the relay fork (run R1 of the 15 Dec review): the manager's
// free DOT is topped up to 21.941 DOT, as anyone can do by a transfer, then the manager adds a proxy, which reserves the
// proxy deposit (20.041 DOT) next to the 2040 deposit and leaves it about 1.9 DOT free. With the relay call of 16f9018
// (transfer_all of the manager into the para account, then a fixed withdrawal that counted the manager's own DOT), the
// manager then keeps its existential deposit back, the withdrawal fails and batch_all reverts the whole leg. Conviction
// voting, vesting and staking calls are filtered on the relay since governance and staking moved to Asset Hub, so the
// key holder cannot put a lock on the account instead.
export const MANAGER_PROXY = { free: 219_410_000_000n, delegate: blake2AsHex(stringToU8a('p2040 rehearsal proxy delegate'), 256) };
export async function managerProxy(drv) {
  const { api } = drv;
  const m = ACCOUNTS.manager;
  const acct = (await api.query.system.account(m)).toJSON();
  await drv.set([[api.query.system.account, [m], { ...acct, data: { ...acct.data, free: MANAGER_PROXY.free } }]]);
  const b = await signed(drv, 'relay: the manager adds a proxy', [[m, api.tx.proxy.addProxy({ Id: MANAGER_PROXY.delegate }, 'Any', 0)]]);
  const at = await api.at(b.hash);
  return { block: b.number, hash: b.hash, free_set_to: MANAGER_PROXY.free, before: acct, after: (await at.query.system.account(m)).toJSON(),
    proxies: (await at.query.proxy.proxies(m)).toJSON(), events: b.results[0].events.map((e) => [e.event, e.data]) };
}

const big = (x) => BigInt(x ?? 0);
const accountOf = (location) => location?.interior?.x1?.[0]?.accountId32?.id ?? null;
const ev = (list, name) => (list ?? []).filter((e) => e.event === name);

// Each downward message ends with SetTopic(id), 32 bytes the relay draws per block: on chain the id differs from the dry
// run's, and the rest of the message is the same.
const body = (msgHex) => msgHex.slice(0, -64);

// The teleport at the pinned heads, by the two chains' dry-run APIs: the relay call as Root on the relay, then each
// downward message it queues for Asset Hub, from the relay's location on Asset Hub. Returns the exact fees, the
// messages and what the multisig receives; stops the build when either side does not complete.
export async function teleportDryRun(rAt, aAt, call, amounts) {
  const r = await rAt.call.dryRunApi.dryRunCall({ system: 'Root' }, call.method, 5);
  assert(r.isOk && r.asOk.executionResult.isOk, `relay dry run of the relay call as Root: ${JSON.stringify(r.toJSON()).slice(0, 400)}`);
  const events = r.asOk.emittedEvents.map((e) => ({ event: `${e.section}.${e.method}`, data: e.data.toJSON() }));
  const toAh = r.asOk.forwardedXcms.map(([dest, msgs]) => ({ dest: dest.toJSON(), msgs }))
    .filter((x) => JSON.stringify(x.dest) === JSON.stringify({ v5: { parents: 0, interior: { x1: [{ parachain: AH_PARA }] } } }));
  const msgs = toAh.flatMap((x) => x.msgs);
  const senders = [['para_account', ACCOUNTS.paraAccount, amounts.para], ['manager', ACCOUNTS.manager, amounts.manager]];
  assert(msgs.length === 2 && ev(events, 'xcmPallet.Sent').length === 2, `two teleport messages to Asset Hub, got ${msgs.length}`);
  const out = { relay_execution: r.asOk.executionResult.toJSON(), messages: [] };
  for (const [k, [name, who, amount]] of senders.entries()) {
    const sent = ev(events, 'xcmPallet.Sent').find((e) => accountOf(e.data[0]) === hex(who));
    const paid = ev(events, 'xcmPallet.FeesPaid').filter((e) => accountOf(e.data[0]) === hex(who));
    const msg = sent && msgs.find((x) => x.toHex().endsWith(String(sent.data[3]).slice(2)));
    assert(msg && big(sent.data[2][0].receiveTeleportedAsset[0].fun.fungible) === amount && paid.length === 1, `relay dry run: ${name}'s teleport of ${amount}`);
    const a = await aAt.call.dryRunApi.dryRunXcm({ V5: { parents: 1, interior: 'Here' } }, msg.toHex());
    assert(a.isOk && a.asOk.executionResult.isComplete, `Asset Hub dry run of message ${k + 1}: ${JSON.stringify(a.toJSON()).slice(0, 400)}`);
    const ae = a.asOk.emittedEvents.map((e) => ({ event: `${e.section}.${e.method}`, data: e.data.toJSON() }));
    const deposits = ev(ae, 'balances.Deposit');
    const toMs = deposits.filter((e) => e.data[0] === ACCOUNTS.multisig).reduce((s, e) => s + big(e.data[1]), 0n);
    const fee = deposits.filter((e) => e.data[0] !== ACCOUNTS.multisig).reduce((s, e) => s + big(e.data[1]), 0n);
    const burned = ev(ae, 'balances.Burned').filter((e) => e.data[0] === AH_CHECK_ACCOUNT).reduce((s, e) => s + big(e.data[1]), 0n);
    assert(burned === amount && toMs + fee === amount && toMs > 0n, `Asset Hub dry run of message ${k + 1}: burned ${burned}, multisig ${toMs}, fee ${fee}, of ${amount}`);
    out.messages.push({ from: name, from_address: who, teleported: amount, relay_delivery_fee: big(paid[0].data[1][0].fun.fungible),
      message_hex: msg.toHex(), message_len: msg.encodedLength, dry_run_topic: sent.data[3], asset_hub_execution: a.asOk.executionResult.toJSON(),
      asset_hub_fee: fee, asset_hub_fee_to: deposits.filter((e) => e.data[0] !== ACCOUNTS.multisig).map((e) => e.data[0]), to_multisig: toMs });
  }
  return out;
}

// The sweep at the pinned heads, by the two chains' dry-run APIs: the relay call as Root on the relay, then the one
// message it queues for Asset Hub, run there from the relay's location. Returns what is withdrawn, both fees with where
// they go and what the multisig receives; stops the build when the program does not complete or leaves anything trapped.
export async function sweepDryRun(rAt, aAt, call, amount) {
  const toAhDest = JSON.stringify({ v5: { parents: 0, interior: { x1: [{ parachain: AH_PARA }] } } });
  const r = await rAt.call.dryRunApi.dryRunCall({ system: 'Root' }, call.method, 5);
  assert(r.isOk && r.asOk.executionResult.isOk, `relay dry run of the sweep: ${JSON.stringify(r.toJSON()).slice(0, 400)}`);
  const events = r.asOk.emittedEvents.map((e) => ({ event: `${e.section}.${e.method}`, data: e.data.toJSON() }));
  const withdrawn = ev(events, 'balances.Withdraw').filter((e) => e.data[0] === ACCOUNTS.paraAccount).map((e) => big(e.data[1]));
  const sent = ev(events, 'xcmPallet.Sent');
  const attempted = ev(events, 'xcmPallet.Attempted');
  const msgs = r.asOk.forwardedXcms.map(([dest, m]) => ({ dest: JSON.stringify(dest.toJSON()), m })).filter((x) => x.dest === toAhDest).flatMap((x) => x.m);
  assert(withdrawn.length === 1 && withdrawn[0] === amount && sent.length === 1 && attempted.length === 1 && !!attempted[0].data[0]?.complete
    && msgs.length === 1 && !ev(events, 'xcmPallet.AssetsTrapped').length,
    `relay dry run of the sweep: ${JSON.stringify({ withdrawn: withdrawn.map(String), sent: sent.length, attempted: attempted.length, msgs: msgs.length })}`);
  const msg = msgs[0];
  const toAh = big(msg.toJSON().v5[0].receiveTeleportedAsset[0].fun.fungible);
  const feeIn = ev(events, 'balances.Deposit');
  assert(feeIn.length === 1 && big(feeIn[0].data[1]) === amount - toAh, `relay delivery fee of the sweep: ${JSON.stringify(feeIn)}`);
  const a = await aAt.call.dryRunApi.dryRunXcm({ V5: { parents: 1, interior: 'Here' } }, msg.toHex());
  assert(a.isOk && a.asOk.executionResult.isComplete, `Asset Hub dry run of the sweep message: ${JSON.stringify(a.toJSON()).slice(0, 400)}`);
  const ae = a.asOk.emittedEvents.map((e) => ({ event: `${e.section}.${e.method}`, data: e.data.toJSON() }));
  const deposits = ev(ae, 'balances.Deposit');
  const toMs = deposits.filter((e) => e.data[0] === ACCOUNTS.multisig).reduce((s, e) => s + big(e.data[1]), 0n);
  const fees = deposits.filter((e) => e.data[0] !== ACCOUNTS.multisig);
  const ahFee = fees.reduce((s, e) => s + big(e.data[1]), 0n);
  const burned = ev(ae, 'balances.Burned').filter((e) => e.data[0] === AH_CHECK_ACCOUNT).reduce((s, e) => s + big(e.data[1]), 0n);
  assert(burned === toAh && toMs + ahFee === toAh && toMs > 0n, `Asset Hub dry run of the sweep message: burned ${burned}, multisig ${toMs}, fee ${ahFee}, of ${toAh}`);
  return { withdrawn: amount, relay_delivery_fee: amount - toAh, relay_delivery_fee_to: feeIn[0].data[0], to_asset_hub: toAh,
    asset_hub_fee: ahFee, asset_hub_fee_to: [...new Set(fees.map((e) => e.data[0]))], to_multisig: toMs, message_hex: msg.toHex(), message_len: msg.encodedLength,
    dry_run_topic: sent[0].data[3], relay_execution: r.asOk.executionResult.toJSON(), asset_hub_execution: a.asOk.executionResult.toJSON() };
}

// The relay leg at one block: 2040's registration, lifecycle and pending refund, every agenda task that carries the
// clean-up call (the named task, or the unnamed retry the scheduler makes of it) with its retry configuration, the
// relay blocks that hold agenda tasks, and the three relay accounts.
export async function legState(api, hash, followUpHex) {
  const at = await api.at(hash);
  const acct = async (a) => (await at.query.system.account(a)).toJSON();
  const agendas = await at.query.scheduler.agenda.entries();
  const tasks = [];
  for (const [k, v] of agendas) {
    const size = v.filter((t) => t.isSome).length;
    v.forEach((t, index) => {
      const x = t.isSome ? t.unwrap() : null;
      if (x?.call.isInline && x.call.asInline.toHex() === followUpHex) tasks.push({ when: k.args[0].toNumber(), index, agenda_size: size, task: x.toJSON() });
    });
  }
  for (const t of tasks) t.retry = (await at.query.scheduler.retries([t.when, t.index])).toJSON();
  return {
    number: (await at.query.system.number()).toNumber(), session: (await at.query.session.currentIndex()).toNumber(),
    registrar: (await at.query.registrar.paras(PARA)).toJSON(), lifecycle: (await at.query.paras.paraLifecycles(PARA)).toJSON(),
    pending_refund: (await at.query.registrar.pendingRefunds(PARA)).toJSON(),
    lookup: (await at.query.scheduler.lookup(FOLLOW_UP_ID)).toJSON(), tasks: tasks.sort((a, b) => a.when - b.when),
    agenda_blocks: agendas.filter(([, v]) => v.some((t) => t.isSome)).map(([k]) => k.args[0].toNumber()).sort((a, b) => a - b),
    para_account: await acct(ACCOUNTS.paraAccount), manager: await acct(ACCOUNTS.manager), multisig: await acct(ACCOUNTS.multisig),
  };
}

// The sessions whose ParasDisputes.Included entries the next session change prunes: those that leave the dispute
// window (polkadot-sdk polkadot/runtime/parachains/src/disputes.rs, initializer_on_new_session).
async function prunedSessions(api) {
  const next = (await api.query.session.currentIndex()).toNumber() + 1;
  const period = (await api.query.configuration.activeConfig()).disputePeriod.toNumber();
  if (next <= period + 1) return [];
  const target = next - period - 1;
  const last = await api.query.parasDisputes.lastPrunedSession();
  const first = last.isSome ? last.unwrap().toNumber() + 1 : target;
  return Array.from({ length: Math.max(0, target - first + 1) }, (_, i) => first + i);
}

// One session change on the relay fork. chopsticks takes a block's slot from Timestamp.Now, so Timestamp.Now is put on
// the slot before the next BABE epoch: the next block opens the epoch and pallet_session rotates in that block.
// That block also prunes ParasDisputes.Included for the session leaving the dispute window, one entry per parachain
// candidate included in it. chopsticks walks a prefix longer than 32 bytes one key per request to the public node,
// which takes hours, so those entries are marked deleted on the fork just before the block: the same deletion the
// pruning makes, done in one step. Nothing else is touched; the pruning still runs and moves LastPrunedSession.
export async function sessionChange(drv, label) {
  const { api } = drv;
  const dur = api.consts.babe.epochDuration.toBigInt();
  const next = (await api.query.babe.genesisSlot()).toBigInt() + ((await api.query.babe.epochIndex()).toBigInt() + 1n) * dur;
  const before = (await api.query.session.currentIndex()).toNumber();
  const t0 = Date.now();
  const pruned = await prunedSessions(api);
  const prefixes = pruned.map((s) => api.query.parasDisputes.included.keyPrefix(s));
  if (prefixes.length) await setStorage(drv.chain, prefixes.map((p) => [p, 'DeletedPrefix']));
  await drv.set([[api.query.timestamp.now, [], (next - 1n) * api.consts.babe.expectedBlockTime.toBigInt()]]);
  const b = await drv.block(label);
  const at = await api.at(b.hash);
  return { block: b.number, hash: b.hash, epoch_start_slot: next, session_before: before, seconds: (Date.now() - t0) / 1000,
    session_after: (await at.query.session.currentIndex()).toNumber(),
    included_pruned: { sessions: pruned, prefixes, last_pruned_after: (await at.query.parasDisputes.lastPrunedSession()).toJSON() },
    events: b.events.filter((e) => /^(Session|Registrar|Scheduler)\./.test(e.event)).map((e) => [e.event, e.data]) };
}

// Brings the relay fork to block `target`: one block at target - 1 (chopsticks' unsafeBlockHeight) with
// Scheduler.IncompleteSince set to it, so the scheduler does not walk the empty agendas in between, then the target
// block as an ordinary block. Returns the target block with all its events, the leg state just before and after it,
// and the agenda blocks that the jump passed over unserviced.
export async function jumpTo(drv, target, label, state) {
  const { api } = drv;
  const head = (await api.rpc.chain.getHeader()).number.toNumber();
  assert(target - 1 > head, `${label}: target ${target} after head ${head}`);
  const since = (await api.query.scheduler.incompleteSince()).toJSON() ?? head + 1;
  await drv.set([[api.query.scheduler.incompleteSince, [], target - 1]]);
  const j = await drv.block(`${label}: jump to ${target - 1}`, { unsafeBlockHeight: target - 1 });
  const before = await state(j.hash);
  const b = await drv.block(label);
  assert(b.number === target, `${label}: built ${b.number}, expected ${target}`);
  return { from: head, jump_block: j.number, block: b.number, hash: b.hash, before, after: await state(b.hash),
    skipped: before.agenda_blocks.filter((n) => n >= since && n < target - 1),
    events: b.events.map((e) => ({ event: e.event, data: e.data, error: e.error ?? null })) };
}

const brief = (s) => ({ number: s.number, session: s.session, lifecycle: s.lifecycle, pending_refund: s.pending_refund, lookup: s.lookup,
  tasks: s.tasks.map((t) => ({ when: t.when, index: t.index, named: t.task.maybeId !== null, retry: t.retry })) });

// The relay after the relay leg ran in block `legHash`: two session changes offboard 2040, then the fork is brought to
// the clean-up's block. In the negative run the clean-up first runs at its block before the session changes: it
// must fail, move nothing and be queued for a retry (an unnamed task), which then runs after them.
// Fills `out` step by step, so a failure part way leaves what ran in the record.
export async function followUpPhase(drv, legHash, followUpHex, negative, step, out = {}) {
  const state = (hash) => legState(drv.api, hash, followUpHex);
  out.leg = await state(legHash);
  step('relay: clean-up scheduled', brief(out.leg));
  assert(out.leg.tasks.length === 1, 'one clean-up task in the relay agenda');
  if (negative) {
    out.early = await jumpTo(drv, out.leg.tasks[0].when, 'relay: clean-up before offboarding', state);
    step('relay: clean-up before offboarding', { block: out.early.block, skipped: out.early.skipped, after: brief(out.early.after) });
  }
  out.sessions = [];
  for (const k of [1, 2]) {
    out.sessions.push(await sessionChange(drv, `relay: session change ${k}`));
    step(`relay: session change ${k}`, { block: out.sessions.at(-1).block, sessions: [out.sessions.at(-1).session_before, out.sessions.at(-1).session_after], seconds: out.sessions.at(-1).seconds });
  }
  out.offboarded = await state(out.sessions[1].hash);
  step('relay: after two session changes', brief(out.offboarded));
  assert(out.offboarded.tasks.length === 1, 'the clean-up is still queued after the session changes');
  out.final = await jumpTo(drv, out.offboarded.tasks[0].when, 'relay: clean-up', state);
  step('relay: clean-up', { block: out.final.block, skipped: out.final.skipped, after: brief(out.final.after) });
  return out;
}

const multisigFree = async (api, hash) => (await (await api.at(hash)).query.system.account(ACCOUNTS.multisig)).data.free.toBigInt();

// Teleport: the downward messages the relay queued for Asset Hub in relay block `rb` (the relay leg's teleports), handed
// to the Asset Hub fork in its next block, as Asset Hub takes them from the relay. Returns the record trackDownward
// completes: each message's processing on Asset Hub, and the multisig's Asset Hub DOT before and after it.
export async function deliverDownward(ah, relayApi, rb) {
  const dmq = await (await relayApi.at(rb.hash)).call.parachainHost.dmqContents(AH_PARA);
  const messages = dmq.filter((d) => d.sentAt.toNumber() === rb.number).map((d) => ({ sentAt: d.sentAt.toNumber(), msg: d.msg.toHex() }));
  const head = (await ah.api.rpc.chain.getHeader()).hash.toHex();
  const out = { relay_block: rb.number, queued_earlier: dmq.length - messages.length, messages,
    sent_ids: rb.events.filter((e) => e.event === 'XcmPallet.Sent').map((e) => e.data[3]),
    multisig_before: await multisigFree(ah.api, head), processed: [], failed: [], blocks: [] };
  const b = await ah.block('downward messages from the relay', { downwardMessages: messages });
  out.delivered = { block: b.number, now: b.now, events: b.events.filter((e) => /^ParachainSystem\.DownwardMessages/.test(e.event)).map((e) => [e.event, e.data]) };
  await trackDownward(ah.api, out, b);
  return out;
}

// The processing of the relay's messages in one Asset Hub block: for each, the events from the end of the message
// before it (or the start of its phase) up to its MessageQueue.Processed. Records nothing once every one is processed.
export async function trackDownward(api, out, b) {
  if (!out || out.multisig_after) return;
  const evs = b.events;
  evs.forEach((e, i) => {
    if (e.event === 'MessageQueue.ProcessingFailed' && out.sent_ids.includes(e.data[0])) out.failed.push({ block: b.number, data: e.data });
    if (e.event !== 'MessageQueue.Processed' || !out.sent_ids.includes(e.data[0])) return;
    let k = i - 1;
    while (k >= 0 && evs[k].event !== 'MessageQueue.Processed' && JSON.stringify(evs[k].phase) === JSON.stringify(e.phase)) k--;
    out.processed.push({ id: e.data[0], block: b.number, now: b.now, success: e.data[3] === true, weight: e.data[2],
      events: evs.slice(k + 1, i + 1).map((x) => ({ event: x.event, data: x.data, error: x.error ?? null })) });
  });
  out.blocks.push(b.number);
  if (out.processed.length === out.sent_ids.length) out.multisig_after = { block: b.number, free: await multisigFree(api, b.hash) };
}

// The teleport's gates against the build's dry-run figures (manifest relay.teleport), each [gate, pass, detail]: those
// of the relay leg block, and those of Asset Hub. `leg`: the relay leg block's events (XcmPallet ones at least) and its
// Balances events, the relay accounts before and after it (relayState), and the record of deliverDownward.
export function teleportGates(m, leg) {
  const T = m.relay.teleport;
  const dot = (x) => units(big(x), 10);
  const total = (x) => big(x?.data?.free) + big(x?.data?.reserved);
  const { before: b, after: a, dmp } = leg;
  const sent = ev(leg.events, 'XcmPallet.Sent');
  const paid = ev(leg.events, 'XcmPallet.FeesPaid');
  const bal = leg.balances ?? [];
  const [pm, mm] = T.messages;   // the para account's teleport, then the manager's
  const fee = (who) => paid.filter((e) => accountOf(e.data[0]) === hex(who)).map((e) => big(e.data[1]?.[0]?.fun?.fungible));
  const [fp, fm] = [fee(ACCOUNTS.paraAccount), fee(ACCOUNTS.manager)];
  const ahDest = JSON.stringify({ parents: 0, interior: { x1: [{ parachain: AH_PARA }] } });
  const toMsId = (instr) => instr.depositAsset?.beneficiary?.interior?.x1?.[0]?.accountId32?.id;
  const unres = bal.filter((e) => e.event === 'Balances.Unreserved' && e.data[0] === ACCOUNTS.manager);
  const mgrOut = bal.filter((e) => e.event === 'Balances.Withdraw' && e.data[0] === ACCOUNTS.manager && big(e.data[1]) === big(mm.teleported));
  const transfers = bal.filter((e) => e.event === 'Balances.Transfer');
  // Each teleport's XcmPallet.Sent on the relay, its message id, and its processing on Asset Hub under that id.
  const mine = T.messages.map((x) => sent.find((e) => accountOf(e.data[0]) === hex(x.from_address)));
  const ids = mine.map((e) => e?.data?.[3] ?? null);
  const proc = ids.map((id) => dmp?.processed?.find((p) => p.id === id));
  const seg = (p, name, who) => (p?.events ?? []).filter((e) => e.event === name && (who === undefined || e.data[0] === who)).reduce((s, e) => s + big(e.data[1]), 0n);
  const ah = T.messages.map((x, k) => ({ burned: seg(proc[k], 'Balances.Burned', AH_CHECK_ACCOUNT), toMs: seg(proc[k], 'Balances.Deposit', ACCOUNTS.multisig),
    fee: seg(proc[k], 'Balances.Deposit') - seg(proc[k], 'Balances.Deposit', ACCOUNTS.multisig) }));
  const received = ah.reduce((s, x) => s + x.toMs, 0n);
  const R = big(T.expected_multisig_asset_hub_planck);
  const outOfRelay = total(b.para_account) - total(a.para_account) + total(b.manager) - total(a.manager);
  const fees = [...fp, ...fm, ...ah.map((x) => x.fee)];
  const feeSum = fees.reduce((s, x) => s + x, 0n);
  const relay = [
    [`relay leg: two teleports to Asset Hub (para ${AH_PARA}), each to the Council multisig there: the para account's ${dot(pm.teleported)} DOT, then the manager's ${dot(mm.teleported)} DOT`,
      sent.length === 2 && T.messages.every((x, k) => !!mine[k] && JSON.stringify(mine[k].data[1]) === ahDest
        && big(mine[k].data[2]?.[0]?.receiveTeleportedAsset?.[0]?.fun?.fungible) === big(x.teleported) && (mine[k].data[2] ?? []).some((i) => toMsId(i) === hex(ACCOUNTS.multisig))),
      sent.map((e) => `${accountOf(e.data[0])?.slice(0, 10)}… ${dot(e.data[2]?.[0]?.receiveTeleportedAsset?.[0]?.fun?.fungible)} DOT, id ${String(e.data[3]).slice(0, 10)}…`).join('; ')],
    [`relay leg: one delivery fee per teleport, taken from its sender (XcmPallet.FeesPaid): ${dot(pm.relay_delivery_fee)} DOT from the para account, ${dot(mm.relay_delivery_fee)} DOT from the manager, as in the build's dry run`,
      fp.length === 1 && fm.length === 1 && fp[0] === big(pm.relay_delivery_fee) && fm[0] === big(mm.relay_delivery_fee), `para account ${fp.map(dot).join(', ') || 'none'}, manager ${fm.map(dot).join(', ') || 'none'}`],
    [`relay leg: the para account teleported ${dot(pm.teleported)} DOT, paid its fee and keeps ${dot(T.para_account.keeps_planck)} DOT (the ${dot(T.relay_ed_planck)} DOT existential deposit and the ${dot(T.margin_planck)} DOT margin less the fee), nothing reserved`,
      total(b.para_account) - big(a.para_account?.data?.free) === big(pm.teleported) + (fp[0] ?? -1n) && big(a.para_account?.data?.reserved) === 0n && big(a.para_account?.data?.free) === big(T.para_account.keeps_planck),
      `before ${dot(b.para_account?.data?.free)} free + ${dot(b.para_account?.data?.reserved)} reserved, after ${dot(a.para_account?.data?.free)} free + ${dot(a.para_account?.data?.reserved)} reserved`],
    [`relay leg: the deposit moved once: one Balances.Unreserved of ${m.relay.deposit} DOT on the manager, then its teleport of ${dot(mm.teleported)} DOT (the deposit less the margin); no Balances.Transfer on the relay`,
      unres.length === 1 && big(unres[0].data[1]) === big(m.relay.deposit_planck) && mgrOut.length === 1 && transfers.length === 0,
      [...unres, ...mgrOut, ...transfers].map((e) => `${e.event} ${JSON.stringify(e.data)}`).join('; ').slice(0, 300)],
    [`relay leg: the manager keeps its ${dot(b.manager?.data?.free)} DOT and ${dot(big(T.manager.keeps_planck) - big(b.manager?.data?.free))} DOT of the margin left after the fee (${dot(T.manager.keeps_planck)} DOT), nothing reserved`,
      !!a.manager && a.manager.providers >= 1 && big(a.manager.data.free) === big(T.manager.keeps_planck) && big(a.manager.data.free) === big(b.manager.data.free) + big(T.margin_planck) - (fm[0] ?? -1n) && big(a.manager.data.reserved) === 0n,
      `free ${dot(a.manager?.data?.free)}, reserved ${dot(a.manager?.data?.reserved)}`],
    ['relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it)',
      JSON.stringify(a.multisig) === JSON.stringify(b.multisig) && !bal.some((e) => JSON.stringify(e.data).includes(ACCOUNTS.multisig)), `free ${dot(b.multisig?.data?.free)} -> ${dot(a.multisig?.data?.free)}`],
  ];
  const assetHub = [
    [`Asset Hub: the relay's two downward messages delivered in Asset Hub block #${dmp?.delivered?.block}: byte for byte the build's dry-run messages, but for the message id the relay drew in its block`,
      !!dmp && dmp.messages.length === 2 && T.messages.every((x, k) => !!ids[k] && dmp.messages.some((d) => d.msg === `${body(x.message_hex)}${String(ids[k]).slice(2)}`)),
      dmp ? `${dmp.messages.length} new for Asset Hub (${dmp.queued_earlier} queued earlier, left as they are); ${JSON.stringify(dmp.delivered?.events ?? [])}`.slice(0, 300) : 'not delivered'],
    ['Asset Hub: both messages processed with success (MessageQueue.Processed)',
      proc.every((p) => p?.success === true) && (dmp?.failed ?? []).length === 0, proc.map((p, k) => (p ? `message ${k + 1} in #${p.block}: ${p.success}` : `message ${k + 1} not processed`)).join('; ')
        + ((dmp?.failed ?? []).length ? `; failed ${JSON.stringify(dmp.failed)}` : '')],
    [`Asset Hub: each message took its teleported DOT from the teleport check account, deposited ${T.messages.map((x) => dot(x.to_multisig)).join(' and ')} DOT to the multisig and kept ${T.messages.map((x) => dot(x.asset_hub_fee)).join(' and ')} DOT as its execution fee, as in the build's dry run`,
      T.messages.every((x, k) => ah[k].burned === big(x.teleported) && ah[k].toMs === big(x.to_multisig) && ah[k].fee === big(x.asset_hub_fee) && ah[k].toMs + ah[k].fee === big(x.teleported)),
      ah.map((x, k) => `message ${k + 1}: check account -${dot(x.burned)}, multisig +${dot(x.toMs)}, fee ${dot(x.fee)}`).join('; ')],
    [`Asset Hub: the Council multisig received exactly ${dot(R)} DOT from the teleports (its Asset Hub DOT before and after the messages)`,
      received === R && !!dmp?.multisig_after && big(dmp.multisig_after.free) - big(dmp.multisig_before) === R,
      `received ${dot(received)}; multisig ${dot(dmp?.multisig_before)} -> ${dot(dmp?.multisig_after?.free)} at #${dmp?.multisig_after?.block}`],
    [`relay leg fees, all of them: relay delivery ${[pm, mm].map((x) => dot(x.relay_delivery_fee)).join(' + ')}, Asset Hub execution ${T.messages.map((x) => dot(x.asset_hub_fee)).join(' + ')}, ${dot(T.fees_total_planck)} DOT in all (the Transact from Asset Hub is unpaid); DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that`,
      fees.length === 4 && feeSum === big(T.fees_total_planck) && outOfRelay - received === feeSum,
      `out of the relay accounts ${dot(outOfRelay)}, into the multisig ${dot(received)}, fees ${fees.map(dot).join(' + ')} = ${dot(feeSum)}`],
  ];
  return { relay, assetHub };
}

// The sweep's gates against the build's dry-run figures (manifest relay.sweep). `leg` as for teleportGates: the relay
// leg block's events (XcmPallet ones at least) and Balances events, the relay accounts before and after it
// (relayState), and the record of deliverDownward.
export function sweepGates(m, leg) {
  const P = m.relay.sweep;
  const dot = (x) => units(big(x), 10);
  const total = (x) => big(x?.data?.free) + big(x?.data?.reserved);
  const gone = (x) => !!x && big(x.providers) === 0n && big(x.consumers) === 0n && total(x) === 0n;
  const { before: b, after: a, dmp } = leg;
  const evs = leg.events ?? [];
  const bal = leg.balances ?? [];
  const deposit = big(m.relay.deposit_planck);
  const show = (list) => list.map((e) => `${e.event} ${JSON.stringify(e.data)}`).join('; ').slice(0, 300);
  const unres = bal.filter((e) => e.event === 'Balances.Unreserved' && e.data[0] === ACCOUNTS.manager);
  const transfers = bal.filter((e) => e.event === 'Balances.Transfer');
  const withdraw = bal.filter((e) => e.event === 'Balances.Withdraw' && e.data[0] === ACCOUNTS.paraAccount);
  const burnt = bal.filter((e) => e.event === 'Balances.BurnedDebt');
  const feeIn = bal.filter((e) => e.event === 'Balances.Deposit' && e.data[0] === P.relay_delivery_fee_to);
  const sent = ev(evs, 'XcmPallet.Sent');
  const attempted = ev(evs, 'XcmPallet.Attempted');
  const proc = dmp?.processed?.find((p) => p.id === sent[0]?.data?.[3]);
  const seg = (name, who) => (proc?.events ?? []).filter((e) => e.event === name && (who === undefined || e.data[0] === who)).reduce((s, e) => s + big(e.data[1]), 0n);
  const ah = { burned: seg('Balances.Burned', AH_CHECK_ACCOUNT), toMs: seg('Balances.Deposit', ACCOUNTS.multisig), fee: seg('Balances.Deposit') - seg('Balances.Deposit', ACCOUNTS.multisig) };
  const outOfRelay = total(b.para_account) - total(a.para_account) + total(b.manager) - total(a.manager);
  const fees = big(P.relay_delivery_fee) + big(P.asset_hub_fee);
  const relay = [
    [`relay leg: the manager's ${m.relay.deposit} DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer)`,
      unres.length === 1 && big(unres[0].data[1]) === deposit && transfers.length === 1 && transfers[0].data[0] === ACCOUNTS.manager
        && transfers[0].data[1] === ACCOUNTS.paraAccount && big(transfers[0].data[2]) === deposit, show([...unres, ...transfers])],
    ['relay leg: the para account\'s one XCM program completed (XcmPallet.Attempted)',
      attempted.length === 1 && !!attempted[0].data[0]?.complete, show(attempted)],
    [`relay leg: the program withdrew ${dot(P.withdrawn)} DOT from the para account, sent ${dot(P.to_asset_hub)} DOT to Asset Hub (Balances.BurnedDebt) and paid the ${dot(P.relay_delivery_fee)} DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped`,
      withdraw.length === 1 && big(withdraw[0].data[1]) === big(P.withdrawn) && burnt.length === 1 && big(burnt[0].data[0]) === big(P.to_asset_hub)
        && feeIn.length === 1 && big(feeIn[0].data[1]) === big(P.relay_delivery_fee) && !ev(evs, 'XcmPallet.AssetsTrapped').length,
      show([...withdraw, ...burnt, ...feeIn])],
    [`relay leg: one message to Asset Hub (para ${AH_PARA}), from the para account (XcmPallet.Sent)`,
      sent.length === 1 && JSON.stringify(sent[0].data[1]) === JSON.stringify({ parents: 0, interior: { x1: [{ parachain: AH_PARA }] } }) && accountOf(sent[0].data[0]) === hex(ACCOUNTS.paraAccount),
      JSON.stringify(sent.map((e) => [accountOf(e.data[0]), e.data[3]]))],
    ['relay leg: the para account holds nothing and is reaped (no account left on the relay)', gone(a.para_account),
      `para account ${JSON.stringify(a.para_account)}`.slice(0, 300)],
    [`relay leg: the manager keeps its own ${dot(b.manager?.data?.free)} DOT free, and its reserved balance falls by exactly the deposit, to ${dot(big(b.manager?.data?.reserved) - deposit)} DOT`,
      !!a.manager && big(a.manager.providers) >= 1n && big(a.manager.data.free) === big(b.manager?.data?.free) && big(a.manager.data.reserved) === big(b.manager?.data?.reserved) - deposit,
      `free ${dot(b.manager?.data?.free)} -> ${dot(a.manager?.data?.free)}, reserved ${dot(b.manager?.data?.reserved)} -> ${dot(a.manager?.data?.reserved)}`],
    ['relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it)',
      JSON.stringify(a.multisig) === JSON.stringify(b.multisig) && !bal.some((e) => JSON.stringify(e.data).includes(ACCOUNTS.multisig)), `free ${dot(b.multisig?.data?.free)} -> ${dot(a.multisig?.data?.free)}`],
  ];
  const got = dmp?.messages?.[0]?.msg ?? '';
  const assetHub = [
    [`Asset Hub: the relay's one message delivered in Asset Hub block #${dmp?.delivered?.block}: byte for byte the build's dry-run message, but for the topic id at its end`,
      !!dmp && dmp.messages.length === 1 && body(got) === body(P.message_hex),
      dmp ? `${dmp.messages.length} new for Asset Hub (${dmp.queued_earlier} queued earlier); topic ${got.slice(-64) === P.message_hex.slice(-64) ? 'the same as in the dry run' : 'differs from the dry run'}` : 'not delivered'],
    ['Asset Hub: the message processed with success (MessageQueue.Processed)', proc?.success === true && (dmp?.failed ?? []).length === 0,
      proc ? `in #${proc.block}: ${proc.success}` : 'not processed'],
    [`Asset Hub: it took ${dot(P.to_asset_hub)} DOT from the teleport check account, kept ${dot(P.asset_hub_fee)} DOT as its execution fee and deposited ${dot(P.to_multisig)} DOT to the multisig, as in the build's dry run`,
      ah.burned === big(P.to_asset_hub) && ah.toMs === big(P.to_multisig) && ah.fee === big(P.asset_hub_fee), `check account -${dot(ah.burned)}, multisig +${dot(ah.toMs)}, fee ${dot(ah.fee)}`],
    [`Asset Hub: the Council multisig received exactly ${dot(P.to_multisig)} DOT from the relay (its Asset Hub DOT before and after the message)`,
      !!dmp?.multisig_after && big(dmp.multisig_after.free) - big(dmp.multisig_before) === big(P.to_multisig),
      `multisig ${dot(dmp?.multisig_before)} -> ${dot(dmp?.multisig_after?.free)} at #${dmp?.multisig_after?.block}`],
    [`relay leg fees, all of them: relay delivery ${dot(P.relay_delivery_fee)} and Asset Hub execution ${dot(P.asset_hub_fee)}, ${dot(fees)} DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that`,
      outOfRelay === big(P.withdrawn) && outOfRelay - ah.toMs === fees, `out of the relay accounts ${dot(outOfRelay)}, into the multisig ${dot(ah.toMs)}, fees ${dot(P.relay_delivery_fee)} + ${dot(ah.fee)}`],
  ];
  return { relay, assetHub };
}
