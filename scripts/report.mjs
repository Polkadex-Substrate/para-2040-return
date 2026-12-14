// Copyright (C) 2026 The Polkadex Authors.
// Combined rehearsal report for one build: heads, list totals, weights and every run's gates.
// Usage: node report.mjs --call-dir out/call-<block>
// Reads determinism.json (determinism.mjs) when present. Writes <call-dir>/rehearsal-<asset hub block>.md and summary.json.
import { existsSync, readFileSync } from 'node:fs';
import { json, parseArgs, readJson, units, writeOut } from './lib.mjs';

const MODES = ['whitelisted', 'root', 'negative', 'deferred'];
const args = parseArgs();
const dir = args['call-dir'];
const m = readJson(`${dir}/manifest.json`);
const runs = MODES.filter((r) => existsSync(`${dir}/rehearsal-${r}/verdict.json`)).map((r) => readJson(`${dir}/rehearsal-${r}/verdict.json`));
const det = existsSync(`${dir}/determinism.json`) ? readJson(`${dir}/determinism.json`) : null;
const h = m.heads;
const L = ['<!-- Copyright (C) 2026 The Polkadex Authors. -->', `# Para 2040 referendum call: build and fork rehearsal`, '',
  `List at Polkadex #${h.polkadex.number} (${h.polkadex.time}, spec ${h.polkadex.spec}). Forks: Asset Hub #${h.asset_hub.number} (spec ${h.asset_hub.spec}), relay #${h.relay.number} (spec ${h.relay.spec}).`,
  `Call C: ${m.call.hash}, ${m.call.len} bytes, declared weight ref_time ${m.call.weight.refTime} proof_size ${m.call.weight.proofSize}.`, '',
  '## Runs', '', '| Run | Gates | Referendum | Seconds |', '|---|---|---|---|',
  ...runs.map((v) => `| ${v.mode} | ${v.passed}/${v.total} | ${v.referendum} | ${Math.round(v.seconds ?? 0)} |`), ''];
for (const v of runs) {
  L.push(`### ${v.mode}`, '', ...v.gates.map((g) => `- ${g.result}: ${g.gate}${g.detail ? ` (${g.detail.slice(0, 300)})` : ''}`), '');
  if (v.notes?.length) L.push(...v.notes.map((n) => `- Note: ${n}`), '');
}
if (det) {
  L.push('## Determinism', '', `Built twice at the same heads, the second time from a separately fetched Polkadex snapshot: ${det.same ? 'every file byte-identical' : 'FILES DIFFER'}.`, '',
    '| File | sha256 | Same |', '|---|---|---|', ...det.files.map((f) => `| ${f.file} | ${f.a} | ${f.same ? 'yes' : `no (${f.b})`} |`), '');
}
L.push('## Totals (Asset Hub units)', '', '| Asset | Held | Lines | Top-ups | Multisig |', '|---|---|---|---|---|',
  ...Object.entries(m.totals).map(([s, t]) => `| ${s} | ${t.held} | ${t.paid_lines} | ${t.topups} | ${t.multisig_receives} |`), '',
  `On the relay the multisig receives ${m.relay.expected_multisig} DOT, all in the relay leg: the para account's DOT and the ${m.relay.deposit} DOT registration deposit, which the leg force-unreserves on the manager and moves with the manager's transfer_keep_alive. The clean-up (task ${m.relay.follow_up.task_name}, ${m.relay.follow_up.after + 1} relay blocks after the relay leg, ${m.relay.follow_up.retries} retries every ${m.relay.follow_up.retry_period} blocks) removes the stale Registrar.PendingRefunds(2040) entry and moves no DOT.`, '',
  'DOT receipt of the multisig on Asset Hub, broken down (12 decimals): ' + Object.entries(m.dot_breakdown_12dec).map(([k, x]) => `${k} ${x}`).join(', ') + '.', '',
  '## Parts and weights', '', `Scheduler MaximumWeight ref_time ${m.weights.scheduler_maximum.refTime}, proof_size ${m.weights.scheduler_maximum.proofSize}; part limit is half of each.`,
  `One payout call would declare ref_time ${m.weights.single_payout_call.refTime} (${m.weights.single_pct.refTime}%) and proof_size ${m.weights.single_payout_call.proofSize} (${m.weights.single_pct.proofSize}%), so it is split.`, '',
  '| Part | Relay blocks after C | Lines | Sweeps | Assets | Bytes | Hash | ref_time | proof_size | % ref | % proof |', '|---|---|---|---|---|---|---|---|---|---|---|',
  ...m.parts.map((p) => `| ${p.part} | ${p.after ?? '-'} | ${p.lines} | ${p.sweeps} | ${p.assets.join(' ')} | ${p.call_len} | ${p.call_hash} | ${p.weight.refTime} | ${p.weight.proofSize} | ${p.pct_of_max.refTime} | ${p.pct_of_max.proofSize} |`), '');
// Exclusions by reason, with every one that is not dust or the multisig's own holding named.
const byReason = {};
for (const e of m.exclusions) (byReason[e.reason] ??= {})[e.asset] = (byReason[e.reason][e.asset] ?? 0) + 1;
L.push('## Exclusions (left in the sibling, so they reach the multisig in the sweeps)', '',
  ...Object.entries(byReason).map(([r, a]) => `- ${r}: ${Object.entries(a).map(([sym, n]) => `${sym} ${n}`).join(', ')}`),
  ...m.exclusions.filter((e) => !/minimum|multisig/.test(e.reason)).map((e) => `- ${e.address}: ${e.asset} ${e.amount} (${e.reason})`), '');
// Notes: settings, deposits and what the fork could not run exactly as on chain.
const w = m.wrappers;
const dot = (x) => units(BigInt(x), 10);
const deferred = runs.find((v) => v.mode === 'deferred');
const window = deferred?.gates.find((g) => g.gate.startsWith('deferral stored'))?.gate.match(/\((\d+) relay blocks after enactment, ([\d.]+) days\)/);
L.push('## Notes', '',
  `- Late withdrawal: ${m.late_withdrawal_payee.decision}.`,
  `- MaxConsumers ${m.asset_hub.max_consumers_assumed} is taken from the Asset Hub runtime source (not in metadata). Pre-check failures at the fork block: ${m.exclusions.filter((e) => e.reason.startsWith('pre-check')).length}.`,
  `- Deposits: submission ${dot(w.submission_deposit)} DOT; decision deposit ${dot(w.whitelisted.decision_deposit)} DOT (Whitelisted Caller) or ${dot(w.root.decision_deposit)} DOT (Root); preimage ${runs[0] ? runs[0].gates[0].detail : 'not measured'}.`,
  deferred ? `- Whitelisting, both orders: the whitelisted and negative runs whitelist C before submission; the deferred run has the Fellowship whitelist only after enactment, when the enactment has stored a deferral${window ? ` (open ${window[1]} relay blocks, ${window[2]} days)` : ''}, and a signed account with no role then dispatches C.` : '- Whitelisting: the deferred run (whitelist after enactment) has no verdict.',
  '- Root track: the 14,400-block enactment wait was skipped on the fork by moving the task in the agenda; everything else ran through the pallets.',
  `- Weight witness of the Whitelisted Caller proposal: ${w.whitelisted.weight_witness_headroom ?? 1} times C's weight (ref_time ${w.whitelisted.weight_witness?.refTime ?? m.call.weight.refTime}, proof_size ${w.whitelisted.weight_witness?.proofSize ?? m.call.weight.proofSize}).`,
  '- Relay clean-up: the two session changes are real session changes, reached by moving Timestamp.Now to the slot before the next BABE epoch (chopsticks takes each block\'s slot from it); before each, the ParasDisputes.Included entries that its pruning deletes are marked deleted on the fork, since chopsticks would fetch them one request per key (about 87,000 per session). The wait for the clean-up is skipped by building one block at the block before it with chopsticks\' unsafeBlockHeight, with Scheduler.IncompleteSince set to it; the clean-up\'s own block is an ordinary block.',
  '- The referendum is passed on the fork by setting its tally and confirmation in storage; the Fellowship origin is given to whitelist_call through an agenda entry. Preimage, submission, decision deposit, enactment, parts, the relay leg and its clean-up run through the pallets.', '');
writeOut(`${dir}/rehearsal-${h.asset_hub.number}.md`, L.join('\n'));
writeOut(`${dir}/summary.json`, json({ call: m.call, heads: h, runs: runs.map((v) => ({ mode: v.mode, passed: v.passed, total: v.total,
  failed: v.gates.filter((g) => g.result === 'FAIL').map((g) => `${g.gate}: ${g.detail}`) })), determinism: det && { same: det.same, files: det.files.length } }));
console.log(L.slice(0, 14).join('\n'));
