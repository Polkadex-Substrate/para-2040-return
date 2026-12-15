// Copyright (C) 2026 The Polkadex Authors.
// Combined rehearsal report for one build: heads, list totals, weights and every run's gates.
// Usage: node report.mjs --call-dir out/call-<block>
// Reads determinism.json (determinism.mjs) and, for a teleport or sweep build, the relay-leg smokes (variant_b.mjs:
// variant-b, variant-b-proxy-old, variant-b-proxy) when present. Writes <call-dir>/rehearsal-<asset hub block>.md and
// summary.json.
import { existsSync, readFileSync } from 'node:fs';
import { json, parseArgs, readJson, units, writeOut } from './lib.mjs';

const MODES = ['whitelisted', 'root', 'negative', 'deferred', 'spent', 'proxy', 'crowded', 'extra'];
const SMOKES = ['variant-b', 'variant-b-proxy-old', 'variant-b-proxy'];
const args = parseArgs();
const dir = args['call-dir'];
const m = readJson(`${dir}/manifest.json`);
const runs = MODES.filter((r) => existsSync(`${dir}/rehearsal-${r}/verdict.json`)).map((r) => readJson(`${dir}/rehearsal-${r}/verdict.json`));
const det = existsSync(`${dir}/determinism.json`) ? readJson(`${dir}/determinism.json`) : null;
const toAh = m.relay.teleport ?? m.relay.sweep;   // the relay leg sends the DOT to the multisig on Asset Hub
const smokes = toAh ? SMOKES.filter((s) => existsSync(`${dir}/${s}/run.json`)).map((s) => ({ name: s, ...readJson(`${dir}/${s}/run.json`) })) : [];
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
  ...(() => {
    const T = m.relay.teleport;
    const cleanUp = `The clean-up (task ${m.relay.follow_up.task_name}, ${m.relay.follow_up.after + 1} relay blocks after the relay leg, ${m.relay.follow_up.retries} retries every ${m.relay.follow_up.retry_period} blocks) removes the stale Registrar.PendingRefunds(2040) entry; no DOT leaves the manager.`;
    const S = m.relay.sweep;
    const g = m.asset_hub_manager_sweep;
    if (S) {
      return [`The relay leg sweeps what only Root can move to the multisig on Asset Hub in one teleport (${m.relay_dot_destination.decision}). The leg force-unreserves the ${m.relay.deposit} DOT deposit, the manager sends exactly that amount to the para account (transfer_keep_alive), and the para account's one XCM program withdraws ${S.withdrawn_dot} DOT (its own ${S.para_account_before} DOT and the deposit) and teleports all of it. The relay takes its delivery fee out of the swept DOT, so nothing is kept back and the para account is reaped. The manager keeps its own ${S.manager_keeps_dot} DOT on the relay. The multisig receives ${S.to_multisig_dot} DOT on Asset Hub and nothing on the relay. Fees: relay delivery ${S.relay_delivery_fee_dot}, Asset Hub execution ${S.asset_hub_fee_dot}, ${S.fees_total_dot} DOT in all (dry runs at the heads).${g ? ` C also sweeps the manager's DOT on Asset Hub to the multisig: ${g.moved} DOT, while ${g.keeps} DOT stays as the manager's existential deposit there (its other asset accounts keep the account open).` : ''} ${cleanUp}`, ''];
    }
    if (!T) return [`On the relay the multisig receives ${m.relay.expected_multisig} DOT, all in the relay leg: the para account's DOT and the ${m.relay.deposit} DOT registration deposit, which the leg force-unreserves on the manager and moves with the manager's transfer_keep_alive. ${cleanUp}`, ''];
    return [`The relay leg teleports ${T.teleported_total} DOT to the multisig on Asset Hub (${m.relay_dot_destination.decision}): the para account's ${T.para_account.teleported} DOT, and ${T.manager.teleported} DOT of the ${m.relay.deposit} DOT registration deposit, which the leg force-unreserves on the manager. The multisig receives ${T.expected_multisig_asset_hub} DOT on Asset Hub from it and nothing on the relay. Fees: relay delivery ${T.fees.relay_delivery.join(' + ')}, Asset Hub execution ${T.fees.asset_hub_execution.join(' + ')}, ${T.fees_total} DOT in all (dry runs at the heads). Left on the relay: the para account ${T.para_account.keeps} DOT, the manager ${T.manager.keeps} DOT (its own ${T.manager.own_free_before} DOT and ${T.left_on_relay.manager_over_its_own} DOT of the margin). ${cleanUp}`, ''];
  })(),
  `DOT receipt of the multisig on Asset Hub${toAh ? ' from the sibling\'s sweep' : ''}, broken down (12 decimals): ` + Object.entries(m.dot_breakdown_12dec).map(([k, x]) => `${k} ${x}`).join(', ') + '.', '',
  '## Parts and weights', '', `Scheduler MaximumWeight ref_time ${m.weights.scheduler_maximum.refTime}, proof_size ${m.weights.scheduler_maximum.proofSize}; part limit is half of each.`,
  `One payout call would declare ref_time ${m.weights.single_payout_call.refTime} (${m.weights.single_pct.refTime}%) and proof_size ${m.weights.single_payout_call.proofSize} (${m.weights.single_pct.proofSize}%), so it is split.`,
  `The parts are chained: ${m.parts_chain}.`, '',
  '| Part | Scheduled by | Runs | Lines | Sweeps | Assets | Bytes | Hash | ref_time | proof_size | % ref | % proof |', '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...m.parts.map((p) => `| ${p.part} | ${p.scheduled_by} | ${p.after + 1} relay blocks after it | ${p.lines} | ${p.sweeps} | ${p.assets.join(' ')} | ${p.call_len} | ${p.call_hash} | ${p.weight.refTime} | ${p.weight.proofSize} | ${p.pct_of_max.refTime} | ${p.pct_of_max.proofSize} |`), '');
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
  '- The referendum is passed on the fork by setting its tally and confirmation in storage; the Fellowship origin is given to whitelist_call through an agenda entry. Preimage, submission, decision deposit, enactment, parts, the relay leg and its clean-up run through the pallets.',
  ...(toAh ? ['- Teleport: these forks do not carry the relay\'s downward messages to Asset Hub by themselves, so each run reads the messages the relay queued for Asset Hub in the relay leg\'s block and hands them to the next Asset Hub block, as Asset Hub takes them from the relay; Asset Hub then processes them through its message queue.'] : []),
  ...(runs.some((v) => v.mode === 'spent') ? ['- Spent run: the Root track, with the manager\'s DOT on Asset Hub set to its floor, the existential deposit its other asset accounts keep, just before enactment, as if the holder of its key had spent all it can there. C\'s transfer_all then moves nothing, and everything else is as in the root run. The relay is left as it is.'] : []),
  ...(runs.some((v) => v.mode === 'proxy') ? ['- Proxy run: the whitelisted path, with the manager\'s key holder acting on the relay before the relay leg: the manager\'s free DOT set to 21.941 DOT, as a transfer to it would, then proxy.add_proxy signed by the manager, which reserves the proxy deposit next to the 2040 deposit. The relay leg moves only the deposit and the para account\'s DOT, so it runs; the clean-up\'s unreserve later releases the proxy deposit into the manager\'s own free balance.'] : []),
  ...(runs.some((v) => v.mode === 'crowded') ? ['- Crowded run: the whitelisted path, with a Root task that declares three quarters of MaximumWeight put at priority 0 in part 1\'s agenda. The scheduler runs it first and postpones part 1 to the next relay number; the parts that follow are scheduled by part 1 and the parts after it, so none can run before it. The relay clean-up is not run.'] : []),
  ...(runs.some((v) => v.mode === 'extra') ? ['- Extra run: the whitelisted path, with an asset outside the five created on the fork and 1 unit of it minted to the sibling one block before the sweep part. The sweep does not take it, so the sibling keeps it and the existential deposit, and the multisig receives that much less DOT. The relay clean-up is not run.'] : []),
  ...smokes.map((sm) => `- Relay-leg smoke ${sm.name} (variant_b.mjs, the relay leg alone on fresh forks${sm.manager_proxy ? ', the manager adding a proxy first' : ''}${sm.relay_call !== m.relay.call_hash ? `, relay call ${sm.relay_call} of an earlier build` : ''}${sm.expect_revert ? ', expected to revert' : ''}): ${sm.checks.filter((c) => c.result === 'PASS').length}/${sm.checks.length} checks, ${sm.name}/report.md.`), '');
writeOut(`${dir}/rehearsal-${h.asset_hub.number}.md`, L.join('\n'));
writeOut(`${dir}/summary.json`, json({ call: m.call, heads: h, runs: runs.map((v) => ({ mode: v.mode, passed: v.passed, total: v.total,
  failed: v.gates.filter((g) => g.result === 'FAIL').map((g) => `${g.gate}: ${g.detail}`) })), determinism: det && { same: det.same, files: det.files.length } }));
console.log(L.slice(0, 14).join('\n'));
