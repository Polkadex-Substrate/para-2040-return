// Copyright (C) 2026 The Polkadex Authors.
// The relay leg of the para 2040 call and its clean-up task: the calls (used by build.mjs) and the relay fork steps that
// rehearse them (used by rehearse.mjs).
//
// Since relay spec 2007001 (relay #34,260,857, 11 Dec 2026), registrar.deregister keeps an on-demand para's deposit
// reserved on the manager and records it in Registrar.PendingRefunds until the para is offboarded, at the second
// session change after the call; a second deregister by Root or the manager then unreserves it (polkadot-sdk 00e1348a,
// polkadot/runtime/common/src/paras_registrar/mod.rs). The relay leg moves the deposit at once instead: Root
// force-unreserves it and the manager's transfer sends exactly that amount to the Council multisig, in the same
// batch_all. The PendingRefunds entry is then stale, so the leg schedules the second deregister as a named Root task a
// day later, with retries, only to clear it; with nothing reserved on the manager it moves no DOT.
import { setStorage } from '@acala-network/chopsticks';
import { stringToU8a } from '@polkadot/util';
import { blake2AsHex } from '@polkadot/util-crypto';
import { ACCOUNTS, PARA, assert, hex } from './lib.mjs';

// after: relay blocks from the relay leg to the clean-up, a day; offboarding takes at most two 4-hour sessions.
export const FOLLOW_UP = { label: 'para 2040 refund clean-up', after: 14_400, retries: 24, period: 600, priority: 63 };
export const FOLLOW_UP_ID = blake2AsHex(stringToU8a(FOLLOW_UP.label), 256);

// The clean-up: the second deregister, which removes the stale Registrar.PendingRefunds(2040) entry once 2040 is
// offboarded (before that it fails with CannotDeregister and the scheduler retries it). Its unreserve of the recorded
// deposit finds nothing reserved on the manager, so it moves no DOT.
export function followUpCall(api) {
  return api.tx.registrar.deregister(PARA);
}

// The relay Root call: clean 2040's HRMP channels, deregister it, move the para account's DOT to the multisig, release
// the manager's deposit and move exactly that amount to the multisig, and schedule the clean-up with its retries.
// batch_all and dispatch_as_fallible make it all or nothing: if a transfer fails, nothing of the relay leg stays.
export function relayLegCall(api, { inbound, outbound, deposit }) {
  const f = FOLLOW_UP;
  return api.tx.utility.batchAll([
    api.tx.hrmp.forceCleanHrmp(PARA, inbound, outbound),
    api.tx.registrar.deregister(PARA),
    api.tx.utility.dispatchAsFallible({ system: { Signed: ACCOUNTS.paraAccount } },
      api.tx.balances.transferAll({ Id: hex(ACCOUNTS.multisig) }, false)),
    api.tx.balances.forceUnreserve({ Id: hex(ACCOUNTS.manager) }, deposit),
    api.tx.utility.dispatchAsFallible({ system: { Signed: ACCOUNTS.manager } },
      api.tx.balances.transferKeepAlive({ Id: hex(ACCOUNTS.multisig) }, deposit)),
    api.tx.scheduler.scheduleNamedAfter(FOLLOW_UP_ID, f.after, null, f.priority, followUpCall(api)),
    api.tx.scheduler.setRetryNamed(FOLLOW_UP_ID, f.retries, f.period),
  ]);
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
