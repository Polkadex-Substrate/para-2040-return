// Copyright (C) 2026 The Polkadex Authors.
// The review summary of one build and its rehearsals (REVIEW.md, for reviewers), and a short status summary.
// Usage: node review.mjs --call-dir out/call-<block> [--handback <file>] [--probe-log out/probe13.log], or node review.mjs --list-scripts
// Reads manifest.json, hashes.json, determinism.json, diff.json and each rehearsal's verdict.json.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { ACCOUNTS, parseArgs, readJson, units, writeOut } from './lib.mjs';

// The scripts that built and rehearsed the call; the review package carries them in scripts/ (--list-scripts prints them).
const SCRIPTS = ['snapshot_pdex.py', 'build.mjs', 'relayleg.mjs', 'rehearse.mjs', 'verdict.mjs', 'forks.mjs', 'lib.mjs', 'report.mjs', 'determinism.mjs',
  'diff.mjs', 'review.mjs', 'probe13.mjs', 'package.json', 'package-lock.json'];
const PATHS = [['whitelisted', 'Whitelisted Caller, whitelisted before submission'],
  ['deferred', 'Whitelisted Caller, whitelisted only after enactment (deferred dispatch, then a signed account with no role dispatches)'],
  ['root', 'Root track'], ['negative', 'Whitelisted Caller with two lines broken just before enactment (one recipient reaped, one USDT account Blocked)']];

const args = parseArgs();
if (args['list-scripts']) { console.log(SCRIPTS.join('\n')); process.exit(0); }
const dir = args['call-dir'];
const m = readJson(`${dir}/manifest.json`);
const hs = readJson(`${dir}/hashes.json`);
const opt = (f) => (existsSync(`${dir}/${f}`) ? readJson(`${dir}/${f}`) : null);
const det = opt('determinism.json');
const diff = opt('diff.json');
const runs = Object.fromEntries(PATHS.map(([mode]) => [mode, opt(`rehearsal-${mode}/verdict.json`)]));
const h = m.heads;
const short = (a) => `${a.slice(0, 8)}…`;
const sha = (f) => (existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex') : 'not found');
const t = m.totals;
const lc = m.line_counts;
const n = (sym, kind) => lc[sym]?.[kind] ?? 0;
const lines = (sym) => Object.values(lc[sym] ?? {}).reduce((a, b) => a + b, 0) - n(sym, 'topup');
const payParts = m.parts.filter((p) => p.lines > 0);
const sweep = m.parts.at(-1);
const r = m.relay;
const f = r.follow_up;
const days = (b) => (b / 14_400 === 1 ? 'about a day' : `about ${(b / 14_400).toFixed(1)} days`);
const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const paraDot = units(BigInt(r.expected_multisig_relay_leg_planck) - BigInt(r.deposit_planck), 10);
const mgrFree = units(BigInt(r.manager_after_leg.free), 10);
const gap = m.parts.length > 1 ? m.parts.at(-1).after - m.parts.at(-2).after : 0;
const wit = m.wrappers.whitelisted.weight_witness;
const wlPct = (Number(BigInt(m.wrappers.whitelisted.enactment_weight.proofSize) * 10_000n / BigInt(m.weights.scheduler_maximum.proofSize)) / 100).toFixed(2);
const other = r.manager_other_reserves;
// The relay probe (probe13.mjs, run once on a relay fork at the build head, outside the four paths): its labelled JSON
// lines, and the paragraph they give. Anything other than the expected outcome is written in capitals and makes the
// review exit 2.
function probeFacts(file) {
  const out = {};
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    const mm = l.match(/^\[\d+s\] (.+?) ([{[].*)$/);
    if (mm) { try { out[mm[1]] = JSON.parse(mm[2]); } catch { /* a line the log cut */ } }
  }
  return out;
}
function probeNote(file) {
  const K = ['A: manager signs as the account stands', 'A: manager signs after a 1 DOT top-up', 'A: clean-up after the manager',
    'B: manager adds a proxy after a 30 DOT top-up', 'B: clean-up with a new reserve'];
  const P = existsSync(file) ? probeFacts(file) : {};
  if (K.some((k) => !P[k])) return { ok: false, text: 'THE RELAY PROBE (probe13.mjs) DID NOT COMPLETE; see run-logs/probe13.log.' };
  const [a0, a1, a2, b1, b2] = K.map((k) => P[k]);
  const M = ACCOUNTS.manager;
  const ev = (list, name, who) => (list ?? []).filter(([e, d]) => e === name && (who === undefined || d[0] === who));
  const sum = (xs) => xs.reduce((t, [, d]) => t + BigInt(d[1]), 0n);
  const dot = (x) => units(BigInt(x), 10);
  const okDispatch = (list) => { const d = ev(list, 'Scheduler.Dispatched')[0]; return !!d && !d[2] && d[1][2]?.ok !== undefined; };
  const moves = (list) => (list ?? []).filter(([e, d]) => e.startsWith('Balances.') && !(e === 'Balances.Unreserved' && BigInt(d[1]) === 0n));
  const refused = !!a0.result?.[0]?.rejected;
  const raw = String(a0.result?.[0]?.rejected ?? '');
  const reason = /payment/.test(raw) ? `${raw.slice(0, 4)} invalid payment: it cannot pay the fee` : raw.slice(0, 80);
  const a1ok = !!a1.result?.[0]?.submitted && ev(a1.events, 'Registrar.Deregistered').length === 1 && ev(a1.events, 'System.ExtrinsicFailed').length === 0;
  const a1rel = sum(ev(a1.events, 'Balances.Unreserved', M));
  const a1tr = ev(a1.events, 'Balances.Transfer');
  const a2ok = okDispatch(a2.events) && a2.pending === null && a2.tasks?.length === 0;
  const a2mv = moves(a2.events);
  const x = sum(ev(b1.events, 'Balances.Reserved', M));
  const y = sum(ev(b2.events, 'Balances.Unreserved', M));
  const [mb, ma] = b2.manager ?? [];
  const b2ms = b2.multisig?.[0] === b2.multisig?.[1];
  const bFail = ev(b1.events, 'System.ExtrinsicFailed')[0]?.[1]?.[0] ?? b1.result?.[0]?.rejected ?? null;
  const good = refused && a1ok && a1rel === 0n && a1tr.length === 0 && a1.pending === null && a2ok && a2mv.length === 0
    && a2.multisig?.[0] === a2.multisig?.[1] && okDispatch(b2.events) && b2ms && y === x;
  const text = 'Checked once on a fork of the relay at the build head, outside the four paths below (probe13.mjs; its log is run-logs/probe13.log), after the relay leg and two session changes. '
    + `The manager's own signed \`registrar.deregister(2040)\` is ${refused ? `refused as the account stands (${reason})` : 'ACCEPTED AS THE ACCOUNT STANDS'}. `
    + `After a 1 DOT top-up it ${a1ok ? 'goes through' : 'DOES NOT GO THROUGH'}: PendingRefunds(2040) ${a1.pending === null ? 'is cleared' : 'IS STILL SET'}, its unreserve releases ${dot(a1rel)} DOT${a1tr.length ? `, AND ${a1tr.length} TRANSFER(S)` : ''}, and the manager pays only the fee. `
    + `The clean-up then ${a2ok ? 'returns Ok with nothing left to do' : 'DOES NOT RETURN OK'} and ${a2mv.length ? `MOVES DOT: ${JSON.stringify(a2mv)}` : 'moves no DOT'}${a2.multisig?.[0] === a2.multisig?.[1] ? '' : '; THE MULTISIG CHANGED'}. `
    + `In a second branch the manager tries to take on a new reserve before the clean-up (\`proxy.add_proxy\` after a 30 DOT top-up): ${x > 0n ? `it takes a proxy deposit of ${dot(x)} DOT` : `no reserve is taken (${JSON.stringify(bFail).slice(0, 120)})`}. `
    + `The clean-up then ${okDispatch(b2.events) ? 'returns Ok' : 'DOES NOT RETURN OK'}, and its unreserve releases ${dot(y)} DOT${x > 0n ? ' of that deposit into the manager\'s free balance' : ''} (manager reserved ${dot(mb?.reserved ?? 0)} -> ${dot(ma?.reserved ?? 0)} DOT); the multisig ${b2ms ? 'is unchanged' : 'CHANGED'}.`;
  return { ok: good, text };
}
const probe = args['probe-log'] ? probeNote(args['probe-log']) : null;

const L = ['<!-- Copyright (C) 2026 The Polkadex Authors. -->', '# Para 2040 asset return: the call for review', '',
  `Built from Polkadex #${h.polkadex.number} (${h.polkadex.time}), Asset Hub #${h.asset_hub.number} (spec ${h.asset_hub.spec}) and relay #${h.relay.number} (spec ${h.relay.spec}).`,
  det ? `Built twice at these heads, the second time from a separately fetched Polkadex snapshot: ${det.same ? 'every output file is byte-identical' : 'THE OUTPUTS DIFFER'}.` : '', '',
  '## What the call does', '',
  `The call C (${m.call.hash}, ${m.call.len} bytes) runs on Asset Hub as Root: through the Whitelisted Caller track with the Fellowship's whitelist, or on the Root track. It does two things, and the second schedules a clean-up on the relay.`, '',
  `1. It schedules ${m.parts.length} parts, to run ${and(m.parts.map((p) => p.after))} relay blocks after C. Each part is \`utility.dispatch_as\` from the para 2040 sovereign account on Asset Hub (${ACCOUNTS.sibling}, "sibl" + 2040) with a \`utility.force_batch\` of transfers.`,
  `   - ${payParts.length === 1 ? 'Part 1 pays' : `Parts 1 ${payParts.length === 2 ? 'and' : 'to'} ${payParts.length} pay`} ${payParts.reduce((s, p) => s + p.lines, 0) - n('DOT', 'topup')} lines with \`transfer_keep_alive\`: DOT ${lines('DOT')}, USDT ${lines('USDT')}, USDC ${lines('USDC')}, DED ${lines('DED')}, PINK ${lines('PINK')}. They pay the Polkadex balances at #${h.polkadex.number} (DOT ${n('DOT', 'holder')}, USDT ${n('USDT', 'holder')}, USDC ${n('USDC', 'holder')}, DED ${n('DED', 'holder')}, PINK ${n('PINK', 'holder')} lines), the DOT that ${n('DOT', 'late_sender')} accounts sent to 2040 from the relay after its last block, ${n('DOT', 'late_withdrawal')} withdrawal burned on Polkadex after 2040's last block, and deposits Polkadex approved but never credited (DOT ${n('DOT', 'old_deposit')}, USDT ${n('USDT', 'old_deposit')} lines). ${n('DOT', 'topup')} more lines give ${m.asset_hub.existential_deposit} DOT to DED or PINK recipients that have no DOT on Asset Hub, so they can hold those tokens.`,
  `   - Part ${sweep.part} empties the sibling account with ${sweep.sweeps} \`transfer_all\` calls, ending with DOT: the remainders of the five assets go to the Council multisig ${ACCOUNTS.multisig}, and the account is reaped.`,
  ...(gap > 1 ? [`   - Part ${sweep.part} is scheduled ${gap} relay blocks after part ${sweep.part - 1}, so that it runs after the payouts. This is a margin, not a guarantee: the Asset Hub scheduler postpones a task that does not fit in the weight left in a block and goes on to later tasks that are due, so the sweep would run first only if a payout part were postponed ${gap} relay blocks in a row. Each payout part declares at most half of the scheduler's MaximumWeight, so it fits in any block where the scheduler has nothing else heavy to run. Should it happen anyway, the payout lines left would fail for want of funds and their amounts would be with the multisig instead.`] : []),
  `2. It sends one XCM to the relay (UnpaidExecution, then Transact as Superuser) with a \`utility.batch_all\` of seven calls, run as Root:`,
  `   - \`hrmp.force_clean_hrmp(2040, ${r.num_inbound}, ${r.num_outbound})\` and \`registrar.deregister(2040)\`;`,
  `   - \`utility.${r.dispatch_as}\` from the para account (${ACCOUNTS.paraAccount}) with \`balances.transfer_all\` to the multisig (${paraDot} DOT);`,
  `   - \`balances.force_unreserve\` of the ${r.deposit} DOT registration deposit on the manager (${ACCOUNTS.manager}), then \`utility.${r.dispatch_as}\` from the manager with \`balances.transfer_keep_alive\` of exactly ${r.deposit} DOT to the multisig, so the manager keeps its ${mgrFree} DOT;`,
  `   - \`scheduler.schedule_named_after\` of the clean-up below, ${f.after} blocks after, priority ${f.priority}, no period, named ${f.task_name} (blake2-256 of "${f.task_label}"). The scheduler runs it ${f.after + 1} relay blocks after the relay leg, ${days(f.after)} later, as Root;`,
  `   - \`scheduler.set_retry_named\` on that task: ${f.retries} retries, ${f.retry_period} blocks apart.`, '',
  `   \`batch_all\` and \`${r.dispatch_as}\` make the relay leg all or nothing: if either transfer fails, none of it stays, so the deposit is never released without being moved.`,
  `3. The clean-up, on the relay as Root, is \`registrar.deregister(2040)\` alone, and it moves no DOT. Since relay spec 2007001, \`registrar.deregister\` only schedules the offboarding of an on-demand para and records its deposit in \`Registrar.PendingRefunds\` until the para is offboarded, at the second session change after the call (at most about 8 hours later). The relay leg has already moved the deposit, so that entry is stale. The clean-up's \`deregister\` removes it; its unreserve of the recorded ${r.deposit} DOT finds nothing reserved on the manager and moves nothing. If it runs before 2040 is offboarded it fails with \`CannotDeregister\`, nothing changes, and the scheduler retries it, as an unnamed task, every ${f.retry_period} blocks up to ${f.retries} times. Only Root can cancel the task.`, '',
  `No path leaves the deposit claimable: it leaves the manager in the relay leg, in the same \`batch_all\` that deregisters 2040, and from then on the manager has ${mgrFree} DOT free and nothing reserved. Once 2040 is offboarded, the stale entry can also be cleared before the clean-up, by another referendum or by the manager signing \`registrar.deregister(2040)\` itself (the para lock does not stop it). Either way its unreserve finds nothing and nothing moves, and the clean-up then returns Ok with nothing left to do. As the account stands the manager cannot even pay the fee for that: its free balance is the existential deposit, and the node refuses its signed call as unable to pay.`, '',
  `At the build head the manager has exactly the ${r.deposit} DOT deposit reserved, and ${other && Object.values(other).every((x) => x.length === 0) ? 'no holds, named reserves, freezes or locks' : `ALSO ${JSON.stringify(other)}`}; the build checks this and stops otherwise. The clean-up's unreserve reaches whatever is reserved on the manager when it runs. If the manager key holder took on a new reserve or hold on the relay during that day (it would first need DOT for the fee), the clean-up would release up to ${r.deposit} DOT of it into the manager's own free balance. No DOT would leave the manager and the multisig would not be touched; only the pallet that took that reserve would find less reserved than it recorded.`, '',
  ...(probe ? [probe.text, ''] : []),
  `Every part declares at most 50% of the scheduler's MaximumWeight (ref_time ${m.weights.scheduler_maximum.refTime}, proof_size ${m.weights.scheduler_maximum.proofSize}) in both dimensions.`, '',
  '## Totals on Asset Hub', '', '| Asset | Lines | Paid by lines | Top-ups | To the multisig |', '|---|---|---|---|---|',
  ...Object.entries(t).map(([s, x]) => `| ${s} | ${lines(s)} | ${x.paid_lines} | ${x.topups} | ${x.multisig_receives} |`), '',
  `On the relay the multisig receives ${r.expected_multisig} DOT, all of it in the relay leg: the para account's ${paraDot} DOT and the manager's ${r.deposit} DOT deposit. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.`, '',
  '## Hashes and sizes', '', '| Item | blake2-256 | Bytes |', '|---|---|---|',
  `| C, the preimage to note (call.hex) | ${hs.preimage_C.hash} | ${hs.preimage_C.len} |`,
  ...hs.parts.map((p) => `| Part ${p.part} (part-${p.part}.hex), ${p.pct_of_max.proofSize}% proof_size, ${p.pct_of_max.refTime}% ref_time; the scheduler stores it as a preimage when C runs | ${p.hash} | ${p.len} |`),
  `| Relay call inside the XCM (relay-call.hex) | ${hs.relay_call.hash} | ${hs.relay_call.len} |`,
  `| Clean-up call, scheduled inline by the relay call (relay-follow-up.hex) | ${hs.relay_follow_up.hash} | ${hs.relay_follow_up.len} |`,
  `| Whitelisted Caller proposal: whitelist.dispatch_whitelisted_call(C, ${m.call.len}, weight witness) | ${hs.whitelisted_caller.dispatch_whitelisted_call.hash} | ${hs.whitelisted_caller.dispatch_whitelisted_call.len} |`,
  `| Fellowship: whitelist.whitelist_call(C) | ${hs.whitelisted_caller.fellowship_whitelist_call.hash} | ${hs.whitelisted_caller.fellowship_whitelist_call.len} |`,
  `| Root track fallback: referenda.submit with C as a Lookup | ${hs.root.submit.hash} | ${hs.root.submit.len} |`, '',
  `C declares ref_time ${m.call.weight.refTime} and proof_size ${m.call.weight.proofSize}. The Whitelisted Caller proposal passes ${m.wrappers.whitelisted.weight_witness_headroom === 2 ? 'twice' : `${m.wrappers.whitelisted.weight_witness_headroom} times`} that as its weight witness (ref_time ${wit.refTime}, proof_size ${wit.proofSize}), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The proposal's declared weight grows by the same amount (the enactment needs it free in the scheduler: ${wlPct}% of MaximumWeight in proof_size); the weight C actually uses is what is charged. Deposits: ${runs.whitelisted ? `preimage ${runs.whitelisted.gates[0].detail.replace('deposit ', '')} (measured on the fork), ` : ''}submission ${units(BigInt(m.wrappers.submission_deposit), 10)} DOT, decision ${units(BigInt(m.wrappers.whitelisted.decision_deposit), 10)} DOT (Whitelisted Caller) or ${units(BigInt(m.wrappers.root.decision_deposit), 10)} DOT (Root).`, '',
  '## Fork rehearsal', '', `Chopsticks forks of Asset Hub #${h.asset_hub.number} and the relay #${h.relay.number}, one fresh pair per path.`, '',
  '| Path | Gates |', '|---|---|', ...PATHS.map(([mode, label]) => `| ${label} | ${runs[mode] ? `${runs[mode].passed}/${runs[mode].total}` : 'not run'} |`), '',
  'In every path the preimage is noted by a signed account, the referendum is submitted with its decision deposit, and the enactment, the parts, the relay leg and the clean-up run through the pallets. These are set on the fork instead:',
  '- the tally and confirmation (in storage), and the Fellowship origin of whitelist_call (an agenda entry with that XCM origin);',
  '- on the Root track, the 14,400-block enactment wait (the enactment task is moved forward in the agenda);',
  '- on the relay, the time to the two session changes: Timestamp.Now is moved to the slot before the next BABE epoch (chopsticks takes each block\'s slot from it), so the next block opens the epoch, pallet_session rotates and the paras pallet runs its session change; in the second one it offboards 2040;',
  '- on the relay, just before each session change, the ParasDisputes.Included entries of the session that leaves the dispute window are marked deleted on the fork. That session change prunes exactly those entries (one per parachain candidate included in that session); chopsticks would fetch them from the public node one request per key, which takes hours. The pruning itself still runs and moves LastPrunedSession;',
  `- on the relay, the ${f.after}-block wait for the clean-up: one block is built at the block before the clean-up's with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it so the scheduler does not walk the empty agendas in between; the clean-up's own block is an ordinary block. The relay agenda held no other task in the skipped range.`,
  '',
  ...(() => {
    const g = runs.deferred?.gates.find((x) => x.gate.startsWith('deferral stored'));
    const w = g?.gate.match(/\((\d+) relay blocks after enactment, ([\d.]+) days\)/);
    return w ? [`If the Fellowship whitelists C only after enactment, the enactment stores a deferral that stays open ${w[1]} relay blocks (${w[2]} days); once C is whitelisted, any signed account can dispatch it as Root and pays no fee. The deferred path rehearses exactly this, including a refused attempt before the whitelist.`, ''] : [];
  })(),
  `The gates check, among others: every line's balance change equals its amount; the sweep part ran after every payout part; the sibling account is reaped and holds no asset account; the multisig's changes equal the expected sweep. On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding, and the multisig gains ${r.expected_multisig} DOT in the relay leg (the para account's ${paraDot} DOT and the ${r.deposit} DOT deposit); the deposit moves exactly once (one Unreserved of ${r.deposit} DOT on the manager, one transfer of ${r.deposit} DOT from the manager to the multisig, two transfers to the multisig in all); the manager keeps ${mgrFree} DOT free with nothing reserved; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (no balance event but an Unreserved of 0 on the manager), leaves no task behind, and the multisig ends ${r.expected_multisig} DOT up in all, the deposit counted once. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig.`, '',
  '## How to reproduce', '',
  'Tools: Python 3 with substrate-interface for the snapshot; Node 22 with @polkadot/api 16.5.6 and @acala-network/chopsticks 1.5.2 for the rest.', '',
  `1. Polkadex snapshot: \`python snapshot_pdex.py --block-hash ${h.polkadex.hash}\``,
  `2. Build: \`node build.mjs --snapshot out/call-${h.polkadex.number}/pdex-snapshot.json --ah-block ${h.asset_hub.hash} --relay-block ${h.relay.hash}\`, then compare call.hex with C above.`,
  `3. Rehearse each path on fresh forks, then judge it: \`node rehearse.mjs --call-dir out/call-${h.polkadex.number} --mode whitelisted\` and \`node verdict.mjs --call-dir out/call-${h.polkadex.number} --mode whitelisted\`; the same for deferred, root and negative.`, '',
  'Rebuilding at another Polkadex block gives another list and another hash; the heads above pin this build.', '',
  'The scripts that built and rehearsed this call are in scripts/:', '', '| Script | sha256 |', '|---|---|', ...SCRIPTS.map((f) => `| ${f} | ${sha(f)} |`), ''];
writeOut(`${dir}/REVIEW.md`, L.filter((x, i) => !(x === '' && L[i - 1] === '')).join('\n'));

// Short status for the desk: heads, hashes, parts, gates, totals against the earlier build.
if (args.handback) {
  const gates = PATHS.map(([mode]) => `${mode} ${runs[mode] ? `${runs[mode].passed}/${runs[mode].total}` : 'not run'}`).join(', ');
  const failed = PATHS.flatMap(([mode]) => (runs[mode]?.gates ?? []).filter((g) => g.result === 'FAIL').map((g) => `${mode}: ${g.gate}`));
  const dec = (sym) => (sym === 'USDT' || sym === 'USDC' ? 6 : 10);
  const chg = (sym, x) => { const d = BigInt(x.new) - BigInt(x.old); return `${d >= 0n ? '+' : ''}${units(d, dec(sym))}`; };
  const tot = diff ? diff.per.map((p) => `${p.asset} ${p.lines.old}->${p.lines.new} lines, paid ${chg(p.asset, p.totals.paid_lines)}, multisig ${chg(p.asset, p.totals.multisig_receives)}`).join('; ') : 'no diff';
  const sz = (x) => `${x.hash} (${x.len} bytes)`;
  const H = [`Heads: Polkadex #${h.polkadex.number} (${h.polkadex.time}), Asset Hub #${h.asset_hub.number} spec ${h.asset_hub.spec}, relay #${h.relay.number} spec ${h.relay.spec}.`,
    `C ${sz(hs.preimage_C)}; relay call ${sz(hs.relay_call)}; clean-up ${sz(hs.relay_follow_up)}, task ${short(f.task_name)} at +${f.after + 1}, ${f.retries} retries every ${f.retry_period}.`,
    `Whitelisted Caller proposal ${sz(hs.whitelisted_caller.dispatch_whitelisted_call)}, witness ${m.wrappers.whitelisted.weight_witness_headroom}x C; whitelist_call ${sz(hs.whitelisted_caller.fellowship_whitelist_call)}; Root submit ${sz(hs.root.submit)}.`,
    `Parts: ${hs.parts.map((p, k) => `${p.part} at +${m.parts[k].after}: ${p.len} bytes ${short(p.hash)} proof ${p.pct_of_max.proofSize}%`).join('; ')}.`,
    `Relay leg: multisig +${r.expected_multisig_relay_leg} DOT, manager left ${mgrFree} free / 0 reserved; clean-up moves 0.`,
    `Gates: ${gates}.${failed.length ? ` FAILED: ${failed.join('; ')}` : ''}`,
    `Determinism: ${det ? (det.same ? `byte-identical (${det.files.length} files incl. snapshot)` : 'DIFFERENT') : 'not checked'}.`,
    `Against ${diff ? `#${diff.old.polkadex.number}` : 'the earlier build'}: ${tot}.`,
    `Diff: ${diff ? (diff.comparisons ?? [diff]).map((c) => `against ${short(c.old_call.hash)} ${c.rows.length} changed lines, ${c.unexplained.length ? `UNEXPLAINED ${c.unexplained.length}` : 'all explained'}`).join('; ') : 'not run'}.`];
  writeOut(args.handback, H.join('\n') + '\n');
}
console.log(`REVIEW.md written${args.handback ? `, ${args.handback}` : ''}${probe ? `; relay probe ${probe.ok ? 'as expected' : 'NOT AS EXPECTED'}` : ''}`);
if (probe && !probe.ok) process.exitCode = 2;
