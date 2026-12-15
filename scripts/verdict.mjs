// Copyright (C) 2026 The Polkadex Authors.
// Judges one rehearsal run: PASS or FAIL per gate, from the run's events, balances and relay state.
// Usage: node verdict.mjs --call-dir out/call-<block> --mode whitelisted|root|negative|deferred|spent|proxy|crowded|extra
// Writes <call-dir>/rehearsal-<mode>/verdict.json and <call-dir>/rehearsal-<mode>-<ah block>.md; exit 0 only on all PASS.
import { readFileSync } from 'node:fs';
import { ACCOUNTS, ASSETS, hex, json, parseArgs, parseUnits, readJson, units, writeOut } from './lib.mjs';
import { sweepGates, teleportGates } from './relayleg.mjs';

const RC_DAY = 14_400;   // relay blocks per day (6 s blocks)

const DEC = { DOT: 10, USDT: 6, USDC: 6, DED: 10, PINK: 10 };
const BAD = /^Scheduler\.(PermanentlyOverweight|CallUnavailable|RetryFailed|AgendaIncomplete)$/;

function readList(dir) {
  return readFileSync(`${dir}/list.csv`, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','))
    .map(([address, pubkey, asset, amount, , kind]) => ({ address, pubkey, asset, amount: BigInt(amount), kind }));
}

// Events of one scheduled task: those after the previous Scheduler.Dispatched in the block, up to its own.
function segment(block, task) {
  const ev = block.events;
  const end = ev.findIndex((e) => e.event === 'Scheduler.Dispatched' && e.data[0][0] === task[0] && e.data[0][1] === task[1]);
  if (end < 0) return null;
  let start = end - 1;
  while (start >= 0 && ev[start].event !== 'Scheduler.Dispatched') start--;
  return { events: ev.slice(start + 1, end + 1), dispatched: ev[end] };
}

const ok = (e) => e && (e.data?.[2]?.ok !== undefined || e.data?.[0]?.ok !== undefined || e.data?.[1]?.ok !== undefined) && !e.error;
const count = (events, name) => events.filter((e) => e.event === name).length;

// The chain of parts (rehearse.mjs followParts): part 1 scheduled by C and each later part by the part before it, for
// the relay number `after` + 1 past the one at which that one ran, as the bytes of part-<k>.hex; each part dispatched Ok
// at that number (the crowded run: part 1 one number later, postponed behind the crowded task), its dispatch_as Ok and,
// but in the negative run, every line and sweep completed; each payout part's batch_all scheduled the next part.
// Returns the gates and the result of every line and sweep, in call order.
function partGates(run, m, list, mode) {
  const gates = [];
  const items = [];
  const chain = run.parts_chain ?? [];
  const byNumber = new Map(run.ah_blocks.map((b) => [b.number, b]));
  const n = m.parts.length;
  for (const [k, p] of m.parts.entries()) {
    const name = `part ${k + 1}`;
    const c = chain.find((x) => x.part === k + 1);
    const by = k === 0 ? 'C' : `part ${k}`;
    const ranAt = k === 0 ? run.dispatch_when : chain.find((x) => x.part === k)?.dispatched_now;
    const due = ranAt + p.after + 1;
    gates.push([`${name}: scheduled by ${by} for relay ${due} (${p.after + 1} after the relay number ${by} ran at), Root, priority ${m.priority}, as part-${k + 1}.hex (Lookup ${p.call_hash.slice(0, 10)}…, ${p.call_len} bytes)`,
      !!c && c.scheduled_by === by && c.when === due && c.hash === p.call_hash && c.len === p.call_len && c.priority === m.priority && same(c.origin, { system: { root: null } }),
      c ? `scheduled in AH #${c.scheduled_block} at relay ${c.scheduled_now} by ${c.scheduled_by}, for relay ${c.when}` : 'not scheduled']);
    if (!c || c.dispatched_block === undefined) { gates.push([`${name}: dispatched`, false, 'no Scheduler.Dispatched for the task']); continue; }
    const seg = segment(byNumber.get(c.dispatched_block), [c.when, c.index]);
    const late = c.dispatched_now - c.when;
    const postponed = mode === 'crowded' && k === 0;
    gates.push([`${name}: Scheduler.Dispatched Ok at relay ${c.dispatched_now} (AH #${c.dispatched_block}), ${postponed ? 'one relay number after it was due (postponed behind the crowded task)' : 'the relay number it was due'}`,
      !!seg && ok(seg.dispatched) && seg.dispatched.data[2].ok !== undefined && late === (postponed ? 1 : 0), `${seg?.dispatched?.error ?? ''}${late ? `ran ${late} relay number(s) after it was due` : ''}`]);
    if (!seg) continue;
    const at = seg.events.findIndex((e) => e.event === 'Utility.DispatchedAs');
    const inner = at < 0 ? [] : seg.events.slice(0, at);
    const outer = at < 0 ? [] : seg.events.slice(at + 1);
    inner.filter((e) => /^Utility\.Item(Completed|Failed)$/.test(e.event)).forEach((e) => items.push({ part: k + 1, ok: e.event === 'Utility.ItemCompleted', error: e.error ?? null }));
    gates.push([`${name}: Utility.DispatchedAs Ok`, at >= 0 && seg.events[at].data[0].ok !== undefined, at >= 0 ? (seg.events[at].error ?? '') : 'no Utility.DispatchedAs']);
    const failed = inner.filter((e) => e.event === 'Utility.ItemFailed');
    const done = count(inner, 'Utility.ItemCompleted');
    const expectItems = p.lines + p.sweeps;
    if (mode !== 'negative') {
      gates.push([`${name}: BatchCompleted, ${done}/${expectItems} items, 0 ItemFailed`, count(inner, 'Utility.BatchCompleted') === 1 && failed.length === 0 && done === expectItems,
        failed.map((f) => f.error).join('; ')]);
    }
    if (k < n - 1) {
      const next = outer.filter((e) => e.event === 'Scheduler.Scheduled');
      const nextDue = c.dispatched_now + m.parts[k + 1].after + 1;
      gates.push([`${name}: its batch_all completed and scheduled part ${k + 2} (Scheduler.Scheduled for relay ${nextDue})`,
        count(outer, 'Utility.BatchCompleted') === 1 && next.length === 1 && next[0].data[0] === nextDue, next.map((e) => JSON.stringify(e.data)).join('; ') || 'no Scheduler.Scheduled']);
    }
  }
  const ran = chain.filter((c) => c.dispatched_block !== undefined).sort((a, b) => a.part - b.part);
  gates.push([`part ${n} (the sweep) ran after every payout part, each part after the one that scheduled it`,
    ran.length === n && ran.every((c, i) => i === 0 || c.dispatched_block > ran[i - 1].dispatched_block),
    ran.map((c) => `part ${c.part} relay ${c.dispatched_now} AH #${c.dispatched_block}`).join(', ')]);
  return { gates, items };
}

function deltaGates(run, m, list, extra, mode) {
  const want = new Map();
  for (const l of list.filter((x) => x.kind !== 'sweep')) want.set(`${l.pubkey}|${l.asset}`, (want.get(`${l.pubkey}|${l.asset}`) ?? 0n) + l.amount);
  for (const r of m.returns ?? []) want.set(`${r.to_pubkey}|${r.id}`, (want.get(`${r.to_pubkey}|${r.id}`) ?? 0n) + BigInt(r.amount_units));
  for (const [k, v] of extra.lineAdjust) want.set(k, (want.get(k) ?? 0n) - v);
  const val = (side, k) => (k.endsWith('|DOT') ? BigInt(side[k]?.free ?? 0) : BigInt(side[k]?.balance ?? 0));
  const bad = [...want].filter(([k, v]) => val(run.after, k) - val(run.before, k) !== v);
  const gates = [[`every line's Asset Hub delta equals its amount (${want.size} account-asset pairs, top-ups included)`, bad.length === 0,
    bad.slice(0, 10).map(([k, v]) => `${k}: want ${v} got ${val(run.after, k) - val(run.before, k)}`).join('; ')]];
  const sib = hex(ACCOUNTS.sibling);
  const ed = parseUnits(m.asset_hub.existential_deposit, 10);
  const keep = mode === 'extra' ? { DOT: ed } : {};   // the extra run: the extra asset keeps the sibling open with its ED
  const left = ASSETS.map(([s]) => [s, val(run.after, `${sib}|${s}`)]).filter(([s, v]) => v !== (keep[s] ?? 0n));
  gates.push([mode === 'extra' ? `sibling account empty in the four tokens, DOT down to the ${units(ed, 10)} DOT existential deposit` : 'sibling account empty in all five assets (DOT 0 or reaped)', left.length === 0,
    left.map(([s, v]) => `${s} ${units(v, DEC[s])} left`).join('; ') + (left.length ? `; other assets held: ${JSON.stringify(m.asset_hub.sibling_other_assets)}` : '')]);
  // Strict: the account itself is gone (no provider, consumer or balance) and it holds no asset account of any id. The
  // extra run: the account stays, with the ED and the extra asset's account, and no other asset account.
  const sa = run.sibling_after;
  const acct = sa?.account;
  const reaped = !!acct && ['providers', 'consumers', 'sufficients'].every((k) => Number(acct[k]) === 0)
    && BigInt(acct.data.free) === 0n && BigInt(acct.data.reserved) === 0n;
  const detail = !sa ? 'not recorded' : `${reaped ? '' : `System.Account ${JSON.stringify(acct)}`}${sa.asset_accounts.length ? ` asset accounts left: ${JSON.stringify(sa.asset_accounts)}` : ''}`;
  if (mode === 'extra') {
    const x = run.extra?.asset;
    gates.push([`extra: the sibling is not reaped: it keeps ${units(ed, 10)} DOT and the 1 unit of asset ${x}, and no other asset account (${sa?.asset_ids_checked ?? 0} asset ids checked)`,
      !!acct && !reaped && BigInt(acct.data.free) === ed && sa.asset_accounts.length === 1 && sa.asset_accounts[0].id === x && BigInt(sa.asset_accounts[0].balance) === 1n, detail]);
  } else {
    gates.push([`sibling account reaped: no System.Account and no asset account left (${sa?.asset_ids_checked ?? 0} asset ids checked)`,
      reaped && sa.asset_accounts.length === 0 && sa.asset_ids_checked > 0, detail]);
  }
  const ms = hex(ACCOUNTS.multisig);
  const msBad = ASSETS.map(([s]) => [s, BigInt(m.multisig_expected[s].units) + (extra.multisigAdd[s] ?? 0n), val(run.after, `${ms}|${s}`) - val(run.before, `${ms}|${s}`)])
    .filter(([, w, g]) => w !== g);
  gates.push([`multisig deltas equal the expected sweep${extra.teleport ? `, DOT with the ${/DOT/.test(extra.teleport) ? extra.teleport : `${extra.teleport} DOT the relay leg teleports to it`}` : ''} (${ASSETS.map(([s]) => `${s} ${units(BigInt(m.multisig_expected[s].units) + (extra.multisigAdd[s] ?? 0n), DEC[s])}`).join(', ')})`,
    msBad.length === 0, msBad.map(([s, w, g]) => `${s}: want ${units(w, DEC[s])} got ${units(g, DEC[s])}`).join('; ')]);
  return gates;
}

// Deferred path: the enactment only defers; a relayer is refused until the Fellowship whitelists after enactment; then
// any signed account dispatches C as Root, fee-free, and the deferral and whitelist entries are cleared.
function deferredGates(run, m, step, gates, wlGate) {
  const d = step('deferred at enactment');
  const e = step('relayer before whitelisting');
  const r = step('relayed');
  const partTimes = [d.now + m.parts[0].after + 1];
  gates.push(['enactment: Whitelist.DispatchDeferred (C not whitelisted yet); no part scheduled, no XCM sent, sibling unchanged',
    d.dispatch_deferred === true && d.whitelisted_call_dispatched === false && !(d.scheduled ?? []).some(([w]) => partTimes.includes(w))
      && d.xcm_sent === false && String(d.sibling_free_before) === String(d.sibling_free_after),
    `sibling DOT ${units(BigInt(d.sibling_free_before ?? 0), 10)} -> ${units(BigInt(d.sibling_free_after ?? 0), 10)}`]);
  const window = Number.isInteger(d.expire_at) ? d.expire_at - d.now : null;
  gates.push([`deferral stored until relay ${d.expire_at} (${window} relay blocks after enactment, ${window === null ? '?' : window / RC_DAY} days)`,
    Number.isInteger(d.expire_at) && d.expire_at > r.relay_number, `relayed at relay ${r.relay_number}`]);
  gates.push(['relayer before the Fellowship whitelists: refused with Whitelist.CallIsNotWhitelisted, deferral kept, nothing moved',
    e.ok === false && e.error === 'Whitelist.CallIsNotWhitelisted' && e.entry_kept === true && String(e.sibling_free_after) === String(d.sibling_free_before),
    `${e.error}`]);
  wlGate('whitelist.whitelistCall dispatched with the Fellowship XCM origin, after enactment');
  const disp = r.dispatched ?? [];
  const exec = r.executed ?? [];
  gates.push(['relayer (a signed account with no role) dispatches: Whitelist.WhitelistedCallDispatched Ok and DeferredDispatchExecuted',
    disp.length === 1 && disp[0].hash === m.call.hash && disp[0].result?.ok !== undefined && !disp[0].error
      && exec.length === 1 && exec[0][0] === m.call.hash && hex(exec[0][1]) === r.relayer,
    `relay ${r.relay_number}${disp[0]?.error ? `; ${disp[0].error}` : ''}`]);
  gates.push(['relayer paid no fee', String(r.fee) === '0', `fee ${units(BigInt(r.fee ?? 0), 10)} DOT`]);
  gates.push(['deferral and whitelist entries cleared by the dispatch', r.entry_after === null && r.whitelisted_after === false, '']);
}

const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const free = (x) => BigInt(x?.data?.free ?? 0);
const reserved = (x) => BigInt(x?.data?.reserved ?? 0);

// The manager's DOT on Asset Hub: C's third item, utility.dispatch_as of transfer_all to the multisig, ran in C's block
// (Utility.DispatchedAs), and the manager's free DOT went from what it held before C to what pallet-balances keeps (the
// existential deposit while its other asset accounts keep it open). In the spent run the baseline is the manager's
// account as the override left it (the spent step's record, read after the override): it is already at that floor,
// so nothing moves.
function managerAhGate(run, g, dispatchBlock, spent) {
  const da = (dispatchBlock?.events ?? []).filter((e) => e.event === 'Utility.DispatchedAs');
  const override = spent ? run.steps.find((x) => x.name.startsWith('spent'))?.asset_hub : null;
  const base = spent ? override?.after : run.ah_manager?.before_c;
  const b = BigInt(base?.data?.free ?? -1);
  const e = BigInt(run.ah_manager?.end?.data?.free ?? -1);
  const keeps = BigInt(g.keeps_planck);
  const moved = spent ? 0n : BigInt(g.moved_planck);
  const atFloor = !spent || (b === BigInt(override?.existential_deposit ?? -2) && BigInt(run.ah_manager?.before_c?.data?.free ?? -1) === b);
  return [`Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved ${units(moved, 10)} DOT to the multisig${spent ? ', the manager being at its floor after the override' : ''}; the manager keeps ${units(keeps, 10)} DOT (the existential deposit: its other asset accounts keep the account open)`,
    da.length === 1 && b - e === moved && e === keeps && atFloor,
    `${da.map((x) => JSON.stringify(x.data)).join('; ') || 'no Utility.DispatchedAs'}; manager free ${units(b, 10)} -> ${units(e, 10)}${spent ? ` (override ${units(BigInt(override?.before?.data?.free ?? 0), 10)} -> ${units(b, 10)} before enactment)` : ''}`];
}

// The relay leg in its block: HRMP cleaned, 2040 deregistered and offboarding, the para account's DOT and the manager's
// deposit at the multisig (the deposit moved once), the manager left with its free balance and nothing reserved, the
// stale PendingRefunds entry, and one clean-up task with its retries. With the teleport (relayleg.mjs teleportGates):
// the two teleports, their fees and what stays with each sender, nothing at the multisig on the relay; then on Asset
// Hub the two messages, each processed, and exactly the expected DOT at the multisig there. With the sweep
// (relayleg.mjs sweepGates): the manager's DOT into the para account, the one teleport with its fees, both accounts
// reaped; then on Asset Hub the one message and exactly the expected DOT at the multisig.
function relayLegGates(run, m) {
  const ump = run.relay_blocks.find((b) => b.label === 'relay: UMP from Asset Hub');
  const evs = ump?.events ?? [];
  const processed = evs.filter((e) => e.event === 'MessageQueue.Processed');
  const [a, b, r] = [run.relay_after, run.relay_before, m.relay];
  const f = r.follow_up;
  const deposit = BigInt(r.deposit_planck);
  const s1 = run.relay_leg?.leg ?? {};
  const t = s1.tasks?.[0];
  const when = ump ? ump.number + f.after + 1 : null;
  const added = (s1.agenda_blocks ?? []).filter((n) => !(run.relay_leg_before?.agenda_blocks ?? []).includes(n));
  const sched = evs.filter((e) => e.event === 'Scheduler.Scheduled').map((e) => e.data);
  const retrySet = evs.filter((e) => e.event === 'Scheduler.RetrySet').map((e) => e.data);
  const msLeg = free(a.multisig) - free(b.multisig);
  const pr = s1.pending_refund;
  const mgr = s1.manager;
  const bal = run.relay_leg_balance_events ?? [];
  const show = (e) => `${e.event} ${JSON.stringify(e.data)}`;
  const unres = bal.filter((e) => e.event === 'Balances.Unreserved' && e.data[0] === ACCOUNTS.manager);
  const fromMgr = bal.filter((e) => e.event === 'Balances.Transfer' && e.data[0] === ACCOUNTS.manager);
  const toMs = bal.filter((e) => e.event === 'Balances.Transfer' && e.data[1] === ACCOUNTS.multisig);
  const leg = { events: evs, balances: bal, before: b, after: a, dmp: run.teleport };
  const teleport = r.teleport ? teleportGates(m, leg) : r.sweep ? sweepGates(m, leg) : null;
  return [
    ['relay: UMP message processed with success', processed.length > 0 && processed.every((e) => e.data[3] === true), JSON.stringify(processed.map((e) => e.data))],
    ['relay: HRMP ingress and egress indexes of 2040 empty', a.ingress.length === 0 && a.egress.length === 0, `ingress ${b.ingress.length}->${a.ingress.length}, egress ${b.egress.length}->${a.egress.length}`],
    ['relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding', a.registrar === null && evs.some((e) => e.event === 'Registrar.Deregistered') && a.lifecycle === 'OffboardingParathread', `lifecycle ${JSON.stringify(a.lifecycle)}`],
    ...(teleport ? teleport.relay : [
      ['relay: para account 201 DOT moved', free(a.para_account) + reserved(a.para_account) === 0n && free(b.para_account) + reserved(b.para_account) === 2010000000000n,
        `before ${units(free(b.para_account), 10)} free + ${units(reserved(b.para_account), 10)} reserved, after ${units(free(a.para_account) + reserved(a.para_account), 10)}`],
      [`relay leg: Council multisig +${r.expected_multisig_relay_leg} DOT (the para account's DOT and the ${r.deposit} DOT deposit)`, msLeg === BigInt(r.expected_multisig_relay_leg_planck), `got +${units(msLeg, 10)}`],
      [`relay leg: the deposit moved once: one Balances.Unreserved of ${r.deposit} DOT on the manager, one Balances.Transfer of ${r.deposit} DOT from the manager to the multisig, two transfers to the multisig in all`,
        unres.length === 1 && BigInt(unres[0].data[1]) === deposit && fromMgr.length === 1 && fromMgr[0].data[1] === ACCOUNTS.multisig && BigInt(fromMgr[0].data[2]) === deposit && toMs.length === 2,
        [...unres, ...toMs].map(show).join('; ').slice(0, 300)],
      [`relay leg: the manager keeps its ${units(free(b.manager), 10)} DOT free and has nothing reserved`,
        !!mgr && mgr.providers >= 1 && free(mgr) === free(b.manager) && reserved(mgr) === 0n, `free ${units(free(mgr), 10)}, reserved ${units(reserved(mgr), 10)} (before: ${units(free(b.manager), 10)} free, ${units(reserved(b.manager), 10)} reserved)`],
    ]),
    [`relay leg: Registrar.PendingRefunds(2040) records the manager and ${r.deposit} DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is ${units(reserved(b.manager) - deposit, 10)} DOT, what it held reserved besides the deposit`,
      pr?.manager === ACCOUNTS.manager && BigInt(pr?.deposit ?? -1) === deposit && reserved(mgr) === reserved(b.manager) - deposit, `${JSON.stringify(pr)}; manager reserved ${units(reserved(mgr), 10)} DOT`],
    [`relay leg: one task scheduled, at relay ${when} (relay leg block + ${f.after + 1}): named ${f.task_name.slice(0, 10)}…, Root, priority ${f.priority}, no period, the clean-up call inline`,
      s1.tasks?.length === 1 && t.when === when && t.agenda_size === 1 && same(s1.lookup, [t.when, t.index]) && same(added, [when]) && same(sched, [[t.when, t.index]])
        && t.task.maybeId === f.task_name && t.task.priority === f.priority && t.task.maybePeriodic === null && same(t.task.origin, { system: { root: null } }) && t.task.call?.inline === f.call_hex,
      `tasks ${JSON.stringify((s1.tasks ?? []).map((x) => [x.when, x.index, x.agenda_size]))}, new agenda blocks ${JSON.stringify(added)}`],
    [`relay leg: retries set on the task, ${f.retries} every ${f.retry_period} blocks`,
      same(t?.retry, { totalRetries: f.retries, remaining: f.retries, period: f.retry_period }) && same(retrySet, [[[t.when, t.index], f.task_name, f.retry_period, f.retries]]), JSON.stringify(t?.retry ?? null)],
    ...(teleport ? teleport.assetHub : []),
  ];
}

// The clean-up: two session changes offboard 2040; then (negative run first: an early run that fails, moves nothing
// and queues an unnamed retry) the task removes the stale PendingRefunds entry. Its unreserve of the recorded deposit
// releases what the manager still holds reserved, up to the deposit, into the manager's own free balance: nothing in the
// normal run, the proxy deposit in the proxy run. No DOT leaves the manager.
function followUpGates(run, m, negative) {
  const leg = run.relay_leg ?? {};
  const r = m.relay;
  const f = r.follow_up;
  const s1 = leg.leg ?? {};
  const when = s1.tasks?.[0]?.when;
  const gates = [];
  const accounts = (s) => [s?.manager, s?.multisig, s?.para_account, s?.pending_refund];
  const ss = leg.sessions ?? [];
  const off = leg.offboarded ?? {};
  gates.push([`two session changes: session ${s1.session} -> ${s1.session + 2}; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved`,
    ss.length === 2 && ss[0].session_after === s1.session + 1 && ss[1].session_after === s1.session + 2 && off.lifecycle === null && same(accounts(off), accounts(s1)),
    `${ss.map((x) => `session ${x.session_before}->${x.session_after} at #${x.block} (${Math.round(x.seconds)} s)`).join(', ')}; lifecycle ${off.lifecycle === null ? 'none (2040 gone)' : JSON.stringify(off.lifecycle)}`]);
  let target = when;
  if (negative) {
    const e = leg.early ?? {};
    const d = (e.events ?? []).find((x) => x.event === 'Scheduler.Dispatched' && x.data[0][0] === when);
    const retry = e.after?.tasks ?? [];
    target = when + f.retry_period;
    gates.push([`negative: the clean-up at relay ${when}, before offboarding: Scheduler.Dispatched with an error, nothing moved`,
      e.block === when && !!d?.error && same(accounts(e.after), accounts(e.before)), d?.error ?? 'no dispatch']);
    gates.push([`negative: queued for a retry at relay ${target} (unnamed), ${f.retries - 1} of ${f.retries} retries left`,
      retry.length === 1 && retry[0].when === target && retry[0].task.maybeId === null && same(retry[0].retry, { totalRetries: f.retries, remaining: f.retries - 1, period: f.retry_period })
        && (e.events ?? []).some((x) => x.event === 'Scheduler.Scheduled' && same(x.data, [retry[0].when, retry[0].index])), JSON.stringify(retry.map((x) => [x.when, x.index, x.retry]))]);
  }
  const fin = leg.final ?? {};
  const fe = fin.events ?? [];
  const d = fe.find((x) => x.event === 'Scheduler.Dispatched' && x.data[0][0] === target);
  const bal = fe.filter((x) => x.event.startsWith('Balances.'));
  const deposit = BigInt(r.deposit_planck);
  const held = reserved(fin.before?.manager);
  const u = held < deposit ? held : deposit;   // what the clean-up's unreserve can release on the manager
  const unres = bal.filter((x) => x.event === 'Balances.Unreserved' && x.data[0] === ACCOUNTS.manager);
  const before = run.relay_before;
  const mgr = run.relay_final?.manager;
  gates.push([`clean-up: Scheduler.Dispatched Ok at relay ${target}${negative ? ' (the retry)' : ' (the named task)'}`,
    fin.block === target && !!d && !d.error && d.data[2]?.ok !== undefined && d.data[1] === (negative ? null : f.task_name), d?.error ?? (d ? '' : 'no dispatch')]);
  gates.push(['clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired',
    fin.after?.pending_refund === null && fe.some((x) => x.event === 'Registrar.Deregistered'), fin.after?.pending_refund === null ? 'none' : JSON.stringify(fin.after?.pending_refund)]);
  gates.push([`clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (${units(u, 10)} DOT here), which stays in its free balance; multisig and para account unchanged; no task left`,
    bal.length === unres.length && unres.length <= 1 && BigInt(unres[0]?.data?.[1] ?? 0) === u
      && free(fin.after?.manager) === free(fin.before?.manager) + u && reserved(fin.after?.manager) === held - u
      && same(fin.after?.multisig, fin.before?.multisig) && same(fin.after?.para_account, fin.before?.para_account) && (fin.after?.tasks ?? [null]).length === 0 && fin.after?.lookup === null,
    bal.map((x) => `${x.event} ${JSON.stringify(x.data)}`).join('; ').slice(0, 300) || 'no balance event']);
  const T = r.teleport;
  if (r.sweep) {
    const gone = (x) => !!x && Number(x.providers) === 0 && Number(x.consumers) === 0 && free(x) === 0n && reserved(x) === 0n;
    gates.push(['relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there)', same(run.relay_final?.multisig, before.multisig),
      `free ${units(free(before.multisig), 10)} -> ${units(free(run.relay_final?.multisig), 10)}`]);
    gates.push([`relay: at the end the para account has no account, and the manager keeps its own ${units(free(before.manager), 10)} DOT${u ? ` and the ${units(u, 10)} DOT the clean-up released` : ''}, with ${units(reserved(before.manager) - deposit - u, 10)} DOT reserved`,
      gone(run.relay_final?.para_account) && !!mgr && Number(mgr.providers) >= 1 && free(mgr) === free(before.manager) + u && reserved(mgr) === reserved(before.manager) - deposit - u,
      `para account ${JSON.stringify(run.relay_final?.para_account)}; manager ${units(free(mgr), 10)} free, ${units(reserved(mgr), 10)} reserved`.slice(0, 300)]);
  } else if (T) {
    const para = run.relay_final?.para_account;
    gates.push(['relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there)', same(run.relay_final?.multisig, before.multisig),
      `free ${units(free(before.multisig), 10)} -> ${units(free(run.relay_final?.multisig), 10)}`]);
    gates.push([`relay: what stays on the relay at the end: the para account ${T.para_account.keeps} DOT (the existential deposit and the margin less its fee; nobody holds its key), the manager ${T.manager.keeps} DOT (its own ${T.manager.own_free_before} DOT and ${T.left_on_relay.manager_over_its_own} DOT of the margin), nothing reserved`,
      free(para) === BigInt(T.para_account.keeps_planck) && reserved(para) === 0n && !!mgr && mgr.providers >= 1 && free(mgr) === BigInt(T.manager.keeps_planck) && reserved(mgr) === 0n,
      `para account ${units(free(para), 10)} free + ${units(reserved(para), 10)} reserved; manager ${units(free(mgr), 10)} free + ${units(reserved(mgr), 10)} reserved, providers ${mgr?.providers}`]);
  } else {
    gates.push([`relay: Council multisig +${r.expected_multisig} DOT in all, the deposit counted once`, free(run.relay_final?.multisig) - free(before.multisig) === BigInt(r.expected_multisig_planck),
      `got +${units(free(run.relay_final?.multisig) - free(before.multisig), 10)}`]);
    gates.push(['relay: the manager account is still alive with its 1 DOT and nothing reserved',
      !!mgr && mgr.providers >= 1 && free(mgr) === free(before.manager) && reserved(mgr) === 0n, `free ${units(free(mgr), 10)}, reserved ${units(reserved(mgr), 10)}, providers ${mgr?.providers}`]);
  }
  const skipped = [...(leg.early?.skipped ?? []), ...(fin.skipped ?? [])];
  const pruned = ss.map((x) => x.included_pruned ?? { sessions: [] });
  gates.push(['relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted',
    !!fin.block && skipped.length === 0 && ss.length === 2 && pruned.every((p) => p.sessions.length === 0 || p.last_pruned_after === p.sessions.at(-1)),
    `${skipped.length ? `skipped ${skipped.join(', ')}; ` : ''}Included marked deleted for sessions ${pruned.map((p) => p.sessions.join('+') || 'none').join(', ')}, LastPrunedSession after ${pruned.map((p) => p.last_pruned_after).join(', ')}`]);
  return gates;
}

function main() {
  const args = parseArgs();
  const dir = args['call-dir'];
  const mode = args.mode ?? 'whitelisted';
  const m = readJson(`${dir}/manifest.json`);
  const run = readJson(`${dir}/rehearsal-${mode}/run.json`);
  if (!run.ah_blocks) { console.log(`${mode}: run incomplete (last step ${run.steps.at(-1)?.name})`); process.exit(1); }
  const list = readList(dir);
  const step = (name) => run.steps.find((s) => s.name === name) ?? {};
  const negative = mode === 'negative';
  const spent = mode === 'spent';
  const rootTrack = mode === 'root' || spent;
  const gates = [];
  const allAh = run.ah_blocks.flatMap((b) => b.events);
  gates.push(['preimage noted by a real preimage.notePreimage', step('preimage noted').noted_event === true, `deposit ${units(BigInt(step('preimage noted').holds?.[0]?.amount ?? 0), 10)} DOT`]);
  const deferred = mode === 'deferred';
  const wlGate = (label) => {
    const w = step('whitelisted');
    gates.push([label, w.call_whitelisted && w.stored && w.dispatched?.[2]?.ok !== undefined, w.error ?? '']);
  };
  if (!rootTrack && !deferred) wlGate('whitelist.whitelistCall dispatched with the Fellowship XCM origin');
  const sub = step('submitted');
  const wr = m.wrappers[rootTrack ? 'root' : 'whitelisted'];
  gates.push([`referenda.submit on track ${wr.track} with placeDecisionDeposit`, sub.track === wr.track && !!sub.decision_deposit, `referendum ${sub.index}`]);
  const conf = step('confirmed');
  gates.push(['Referenda.Confirmed and the pallet scheduled the enactment', !!conf.enactment && conf.enactment[0] === conf.now + wr.min_enactment,
    `confirmed at relay ${conf.now}, enactment at ${conf.enactment?.[0]} (+${wr.min_enactment})${rootTrack ? '; then moved, see notes' : ''}`]);
  const enBlock = run.ah_blocks.find((b) => b.label === 'enactment');
  const enSched = enBlock.events.find((e) => e.event === 'Scheduler.Dispatched' && e.data[0][0] === run.enactment_when);
  gates.push(['enactment: Scheduler.Dispatched Ok', !!enSched && enSched.data[2].ok !== undefined, enSched?.error ?? '']);
  if (!rootTrack && !deferred) {
    const wd = enBlock.events.find((e) => e.event === 'Whitelist.WhitelistedCallDispatched');
    gates.push(['enactment: Whitelist.WhitelistedCallDispatched Ok', !!wd && wd.data[0] === m.call.hash && wd.data[1].ok !== undefined, wd?.error ?? '']);
  }
  // C runs in the enactment block, or (deferred) in the relayer's block after the Fellowship has whitelisted it.
  let dispatchBlock = enBlock;
  let at = 'enactment';
  if (deferred) {
    deferredGates(run, m, step, gates, wlGate);
    dispatchBlock = run.ah_blocks.find((b) => b.label === 'relayer dispatches the deferred call');
    at = 'relayed dispatch';
  }
  const firstDue = run.dispatch_when + m.parts[0].after + 1;
  const byC = (run.parts_chain ?? []).filter((c) => c.scheduled_by === 'C').map((c) => c.part);
  gates.push([`${at} scheduled part 1 for relay ${firstDue} and no other part; each later part is scheduled by the part before it`,
    same(byC, [1]) && run.parts_scheduled.some(([w]) => w === firstDue), `parts scheduled by C: ${JSON.stringify(byC)}; tasks scheduled: ${JSON.stringify(run.parts_scheduled)}`]);
  gates.push([`${at}: XCM to the relay sent (PolkadotXcm.Sent)`, !!dispatchBlock && dispatchBlock.events.some((e) => e.event === 'PolkadotXcm.Sent') && run.ump.length > 0, `UMP ${run.ump.map((u) => `${u.messages.length} msg ${u.messages.map((x) => x.len)} bytes`).join(', ')}`]);
  const { gates: pg, items } = partGates(run, m, list, mode);
  gates.push(...pg);
  const bad = allAh.filter((e) => BAD.test(e.event) && !(mode === 'crowded' && e.event === 'Scheduler.AgendaIncomplete'));
  gates.push([mode === 'crowded' ? 'no PermanentlyOverweight, CallUnavailable or RetryFailed (the crowded run postpones part 1 on purpose)' : 'no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task',
    bad.length === 0, bad.map((e) => e.event).join(', ')]);
  if (mode === 'crowded') {
    const c = run.crowded ?? {};
    const blk = run.ah_blocks.find((b) => b.now === c.when);
    const d = blk?.events.find((e) => e.event === 'Scheduler.Dispatched' && e.data[0][0] === c.when && e.data[0][1] === c.index);
    const p1 = (run.parts_chain ?? []).find((x) => x.part === 1);
    gates.push([`crowded: a Root task declaring ${c.share} of MaximumWeight, at priority 0 in part 1's agenda (relay ${c.when}), ran first there; part 1 (priority ${m.priority}) did not fit beside it and ran at relay ${c.when + 1}`,
      !!d && !d.error && d.data[2]?.ok !== undefined && p1?.when === c.when && p1?.dispatched_now === c.when + 1,
      `${d ? `task dispatched at relay ${c.when}` : 'task not dispatched'}; part 1 due ${p1?.when}, ran ${p1?.dispatched_now}; AgendaIncomplete ${JSON.stringify(run.agenda_incomplete ?? [])}`]);
  }

  // Negative run: exactly the two broken lines fail; their amounts reach the multisig.
  const extra = { lineAdjust: new Map(), multisigAdd: {} };
  if (negative) {
    const neg = step('negative: lines broken just before enactment');
    const payout = list.filter((l) => l.kind !== 'sweep');
    const failedIdx = items.map((it, i) => [it, i]).filter(([it]) => !it.ok);
    const failedLines = failedIdx.map(([it, i]) => ({ ...payout[i], error: it.error }));
    const want = [[neg.reaped_ded.pubkey, 'DED'], [neg.blocked_usdt.pubkey, 'USDT']];
    const match = failedLines.length === 2 && want.every(([p, s]) => failedLines.some((f) => f.pubkey === p && f.asset === s));
    gates.push(['negative: exactly the reaped DED line and the Blocked USDT line failed', match, failedLines.map((f) => `${f.asset} ${f.address} ${units(f.amount, DEC[f.asset])}: ${f.error}`).join('; ')]);
    for (const f of failedLines) {
      extra.lineAdjust.set(`${f.pubkey}|${f.asset}`, f.amount);
      extra.multisigAdd[f.asset] = (extra.multisigAdd[f.asset] ?? 0n) + f.amount;
    }
    gates.push(['negative: every other item completed', items.filter((it) => it.ok).length === items.length - 2, `${items.length} items`]);
  }
  if (m.relay.teleport) {   // the relay leg's teleports reach the same multisig on Asset Hub
    extra.multisigAdd.DOT = (extra.multisigAdd.DOT ?? 0n) + BigInt(m.relay.teleport.expected_multisig_asset_hub_planck);
    extra.teleport = m.relay.teleport.expected_multisig_asset_hub;
  }
  if (mode === 'extra') extra.multisigAdd.DOT = (extra.multisigAdd.DOT ?? 0n) - parseUnits(m.asset_hub.existential_deposit, 10);
  if (m.relay.sweep) {   // the relay leg's sweep, and C's sweep of the manager's DOT on Asset Hub, reach the same multisig
    const g = m.asset_hub_manager_sweep;
    const add = BigInt(m.relay.sweep.to_multisig) + (spent ? 0n : BigInt(g.moved_planck));
    extra.multisigAdd.DOT = (extra.multisigAdd.DOT ?? 0n) + add;
    extra.teleport = spent ? `${units(add, 10)} DOT the relay leg sweeps to it (C moves nothing from the manager's account there, which the override left at its floor)`
      : `${units(add, 10)} DOT the relay leg sweeps to it and C moves from the manager's account there`;
    gates.push(managerAhGate(run, g, dispatchBlock, spent));
  }
  if (mode === 'extra') {
    const x = run.extra ?? {};
    const last = (run.parts_chain ?? []).find((c) => c.part === m.parts.length);
    gates.push([`extra: one block before the sweep part, asset ${x.asset} created and 1 unit minted to the sibling (an asset account the call does not sweep)`,
      !!x.block && x.now === (last?.when ?? 0) - 1 && BigInt(x.sibling_asset_account?.balance ?? 0) === 1n, `AH #${x.block} at relay ${x.now}; the sweep part due ${last?.when}`]);
  }
  if (mode === 'proxy') {
    const px = step('proxy: the manager adds a proxy on the relay before the relay leg');
    const b = run.relay_before?.manager;
    const extraReserved = reserved(b) - BigInt(m.relay.deposit_planck);
    gates.push([`proxy: before the relay leg the manager's key holder added a proxy: ${units(extraReserved, 10)} DOT reserved next to the deposit, ${units(free(b), 10)} DOT left free (under 2 DOT, which made the relay call of 16f9018 revert)`,
      !!px.after && same(px.after, b) && (px.proxies?.[0] ?? []).length === 1 && extraReserved > 0n && free(b) < 20_000_000_000n,
      `free set to ${units(BigInt(px.free_set_to ?? 0), 10)} DOT, then ${JSON.stringify(px.events?.map((e) => e[0]) ?? [])}`.slice(0, 300)]);
  }
  gates.push(...deltaGates(run, m, list, extra, mode));
  gates.push(...relayLegGates(run, m), ...(mode === 'crowded' || mode === 'extra' ? [] : followUpGates(run, m, negative)));
  const weights = m.parts.map((p) => ({ part: p.part, lines: p.lines, sweeps: p.sweeps, ref_time: p.weight.refTime, proof_size: p.weight.proofSize, pct: p.pct_of_max }));
  gates.push(['weights: every part at or under 50% of MaximumWeight in both dimensions', weights.every((w) => w.pct.refTime <= 50 && w.pct.proofSize <= 50), weights.map((w) => `part ${w.part} ${w.pct.refTime}%/${w.pct.proofSize}%`).join(', ')]);

  const pass = gates.filter(([, p]) => p).length;
  const verdict = { mode, call: m.call, heads: m.heads, referendum: sub.index, gates: gates.map(([gate, p, detail]) => ({ gate, result: p ? 'PASS' : 'FAIL', detail })),
    passed: pass, total: gates.length, weights, max_weight: m.weights.scheduler_maximum, enactment_weight: wr.enactment_weight, notes: run.notes, seconds: run.seconds };
  writeOut(`${dir}/rehearsal-${mode}/verdict.json`, json(verdict));
  writeOut(`${dir}/rehearsal-${mode}-${m.heads.asset_hub.number}.md`, markdown(verdict, m, run));
  console.log(`${mode}: ${pass}/${gates.length} PASS`);
  for (const g of verdict.gates) console.log(`${g.result} ${g.gate}${g.detail ? ` | ${g.detail.slice(0, 300)}` : ''}`);
  process.exit(pass === gates.length ? 0 : 1);
}

function markdown(v, m, run) {
  const L = [`<!-- Copyright (C) 2026 The Polkadex Authors. -->`, `# Para 2040 call rehearsal: ${v.mode} (${v.passed}/${v.total} PASS)`, '',
    `Forks (chopsticks): Asset Hub #${m.heads.asset_hub.number} ${m.heads.asset_hub.hash}, relay #${m.heads.relay.number} ${m.heads.relay.hash}.`,
    `List: Polkadex #${m.heads.polkadex.number} ${m.heads.polkadex.hash} (${m.heads.polkadex.time}). Call ${m.call.hash}, ${m.call.len} bytes. Referendum ${v.referendum}.`,
    `Run time ${Math.round(v.seconds ?? 0)} s.`, '', '| Result | Gate | Detail |', '|---|---|---|',
    ...v.gates.map((g) => `| ${g.result} | ${g.gate} | ${g.detail.replace(/\|/g, '/').slice(0, 400)} |`), '',
    '## Weights (declared, against scheduler MaximumWeight)', '', `MaximumWeight: ref_time ${m.weights.scheduler_maximum.refTime}, proof_size ${m.weights.scheduler_maximum.proofSize}.`, '',
    '| Part | Lines | Sweeps | ref_time | proof_size | % ref_time | % proof_size |', '|---|---|---|---|---|---|---|',
    ...v.weights.map((w) => `| ${w.part} | ${w.lines} | ${w.sweeps} | ${w.ref_time} | ${w.proof_size} | ${w.pct.refTime} | ${w.pct.proofSize} |`),
    `| enactment task | | | ${v.enactment_weight.refTime} | ${v.enactment_weight.proofSize} | | |`, ''];
  if (v.notes?.length) L.push('## Notes', '', ...v.notes.map((n) => `- ${n}`), '');
  return L.join('\n');
}

main();
