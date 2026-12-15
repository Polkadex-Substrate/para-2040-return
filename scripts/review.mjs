// Copyright (C) 2026 The Polkadex Authors.
// The review summary of one build and its rehearsals (REVIEW.md, for reviewers), and a short status summary.
// Usage: node review.mjs --call-dir out/call-<block> [--handback <file>] [--probe-log out/probe13.log], or node review.mjs --list-scripts
// Reads manifest.json, hashes.json, determinism.json, diff.json and each rehearsal's verdict.json.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { ACCOUNTS, parseArgs, readJson, units, writeOut } from './lib.mjs';

// The scripts that built and rehearsed the call; the review package carries them in scripts/ (--list-scripts prints them).
const SCRIPTS = ['snapshot_pdex.py', 'build.mjs', 'relayleg.mjs', 'rehearse.mjs', 'verdict.mjs', 'forks.mjs', 'lib.mjs', 'report.mjs', 'determinism.mjs',
  'diff.mjs', 'review.mjs', 'probe13.mjs', 'variant_b.mjs', 'package.json', 'package-lock.json'];
const PATH_LABELS = [['whitelisted', 'Whitelisted Caller, whitelisted before submission'],
  ['deferred', 'Whitelisted Caller, whitelisted only after enactment (deferred dispatch, then a signed account with no role dispatches)'],
  ['root', 'Root track'], ['negative', 'Whitelisted Caller with two lines broken just before enactment (one recipient reaped, one USDT account Blocked)'],
  ['spent', 'Root track, with the manager\'s DOT on Asset Hub set to its floor (the existential deposit) just before enactment, as if its key holder had spent all it can there (sweep builds)']];

const args = parseArgs();
if (args['list-scripts']) { console.log(SCRIPTS.join('\n')); process.exit(0); }
const dir = args['call-dir'];
const m = readJson(`${dir}/manifest.json`);
const PATHS = PATH_LABELS.filter(([mode]) => mode !== 'spent' || m.relay.sweep);
const nPaths = ['no', 'one', 'two', 'three', 'four', 'five'][PATHS.length];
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
const T = r.teleport;   // set when the relay leg teleports the DOT to the multisig on Asset Hub (RELAY_DOT_DESTINATION)
const S = r.sweep;      // set when the relay leg sweeps all the DOT to the multisig on Asset Hub (asset_hub_sweep)
const G = m.asset_hub_manager_sweep;   // C's sweep of the manager's DOT on Asset Hub (sweep builds)
const toAh = T ?? S;
const cd = toAh ? dir : `out/call-${h.polkadex.number}`;   // the build directory in the reproduce steps (a teleport or sweep build has its own)
const smoke = toAh ? opt('variant-b/run.json') : null;
const smokeChecks = smoke && `${smoke.checks.filter((c) => c.result === 'PASS').length}/${smoke.checks.length}`;
// The relay probe (probe13.mjs, run once on a relay fork at the build head, outside the paths): its labelled JSON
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
  const text = (toAh
    ? `Checked once on a fork of the relay at the build head, outside the ${nPaths} paths below (probe13.mjs; its log is run-logs/probe13.log), after two session changes, with the relay leg of the build that moves the DOT on the relay (call-13667676): the deregister, the force_unreserve and the clean-up are the same in this build. `
    : `Checked once on a fork of the relay at the build head, outside the ${nPaths} paths below (probe13.mjs; its log is run-logs/probe13.log), after the relay leg and two session changes. `)
    + `The manager's own signed \`registrar.deregister(2040)\` is ${refused ? `refused as the account stands (${reason})` : 'ACCEPTED AS THE ACCOUNT STANDS'}${T ? ` (there the manager had only its ${T.manager.own_free_before} DOT; in this build it keeps ${T.left_on_relay.manager_over_its_own} DOT more, so the next case is the one that applies)` : S ? ` (there the manager had only its own ${S.manager_own_free_dot} DOT; in this build the relay leg empties and reaps the manager, so it would first need DOT sent to it, as in the next case)` : ''}. `
    + `After a 1 DOT top-up it ${a1ok ? 'goes through' : 'DOES NOT GO THROUGH'}: PendingRefunds(2040) ${a1.pending === null ? 'is cleared' : 'IS STILL SET'}, its unreserve releases ${dot(a1rel)} DOT${a1tr.length ? `, AND ${a1tr.length} TRANSFER(S)` : ''}, and the manager pays only the fee. `
    + `The clean-up then ${a2ok ? 'returns Ok with nothing left to do' : 'DOES NOT RETURN OK'} and ${a2mv.length ? `MOVES DOT: ${JSON.stringify(a2mv)}` : 'moves no DOT'}${a2.multisig?.[0] === a2.multisig?.[1] ? '' : '; THE MULTISIG CHANGED'}. `
    + `In a second branch the manager tries to take on a new reserve before the clean-up (\`proxy.add_proxy\` after a 30 DOT top-up): ${x > 0n ? `it takes a proxy deposit of ${dot(x)} DOT` : `no reserve is taken (${JSON.stringify(bFail).slice(0, 120)})`}. `
    + `The clean-up then ${okDispatch(b2.events) ? 'returns Ok' : 'DOES NOT RETURN OK'}, and its unreserve releases ${dot(y)} DOT${x > 0n ? ' of that deposit into the manager\'s free balance' : ''} (manager reserved ${dot(mb?.reserved ?? 0)} -> ${dot(ma?.reserved ?? 0)} DOT); the multisig ${b2ms ? 'is unchanged' : 'CHANGED'}.`;
  return { ok: good, text };
}
const probe = args['probe-log'] ? probeNote(args['probe-log']) : null;

const L = ['<!-- Copyright (C) 2026 The Polkadex Authors. -->', '# Para 2040 asset return: the call for review', '',
  `Built from Polkadex #${h.polkadex.number} (${h.polkadex.time}), Asset Hub #${h.asset_hub.number} (spec ${h.asset_hub.spec}) and relay #${h.relay.number} (spec ${h.relay.spec}).`,
  det ? `Built twice at these heads, the second time from a separately fetched Polkadex snapshot: ${det.same ? 'every output file is byte-identical' : 'THE OUTPUTS DIFFER'}.` : '',
  ...(toAh ? [`Relay leg: ${m.relay_dot_destination.decision}. The setting is RELAY_DOT_DESTINATION (${m.relay_dot_destination.setting}) at the top of build.mjs.`] : []), '',
  '## What the call does', '',
  `The call C (${m.call.hash}, ${m.call.len} bytes) runs on Asset Hub as Root: through the Whitelisted Caller track with the Fellowship's whitelist, or on the Root track. It does two things, and the second schedules a clean-up on the relay.`, '',
  `1. It schedules ${m.parts.length} parts, to run ${and(m.parts.map((p) => p.after))} relay blocks after C. Each part is \`utility.dispatch_as\` from the para 2040 sovereign account on Asset Hub (${ACCOUNTS.sibling}, "sibl" + 2040) with a \`utility.force_batch\` of transfers.`,
  `   - ${payParts.length === 1 ? 'Part 1 pays' : `Parts 1 ${payParts.length === 2 ? 'and' : 'to'} ${payParts.length} pay`} ${payParts.reduce((s, p) => s + p.lines, 0) - n('DOT', 'topup')} lines with \`transfer_keep_alive\`: DOT ${lines('DOT')}, USDT ${lines('USDT')}, USDC ${lines('USDC')}, DED ${lines('DED')}, PINK ${lines('PINK')}. They pay the Polkadex balances at #${h.polkadex.number} (DOT ${n('DOT', 'holder')}, USDT ${n('USDT', 'holder')}, USDC ${n('USDC', 'holder')}, DED ${n('DED', 'holder')}, PINK ${n('PINK', 'holder')} lines), the DOT that ${n('DOT', 'late_sender')} accounts sent to 2040 from the relay after its last block, ${n('DOT', 'late_withdrawal')} withdrawal burned on Polkadex after 2040's last block, and deposits Polkadex approved but never credited (DOT ${n('DOT', 'old_deposit')}, USDT ${n('USDT', 'old_deposit')} lines). ${n('DOT', 'topup')} more lines give ${m.asset_hub.existential_deposit} DOT to DED or PINK recipients that have no DOT on Asset Hub, so they can hold those tokens.`,
  `   - Part ${sweep.part} empties the sibling account with ${sweep.sweeps} \`transfer_all\` calls, ending with DOT: the remainders of the five assets go to the Council multisig ${ACCOUNTS.multisig}, and the account is reaped.`,
  ...(gap > 1 ? [`   - Part ${sweep.part} is scheduled ${gap} relay blocks after part ${sweep.part - 1}, so that it runs after the payouts. This is a margin, not a guarantee: the Asset Hub scheduler postpones a task that does not fit in the weight left in a block and goes on to later tasks that are due, so the sweep would run first only if a payout part were postponed ${gap} relay blocks in a row. Each payout part declares at most half of the scheduler's MaximumWeight, so it fits in any block where the scheduler has nothing else heavy to run. Should it happen anyway, the payout lines left would fail for want of funds and their amounts would be with the multisig instead.`] : []),
  `2. It sends one XCM to the relay (UnpaidExecution, then Transact as Superuser) with a \`utility.batch_all\` of seven calls, run as Root:`,
  `   - \`hrmp.force_clean_hrmp(2040, ${r.num_inbound}, ${r.num_outbound})\` and \`registrar.deregister(2040)\`;`,
  ...(S ? [
    `   - \`balances.force_unreserve\` of the ${r.deposit} DOT registration deposit on the manager (${ACCOUNTS.manager}), then \`utility.${r.dispatch_as}\` from the manager with \`balances.transfer_all\` (keep_alive false) to the para account (${ACCOUNTS.paraAccount}): all the manager holds, the deposit and its own ${S.manager_own_free_dot} DOT, so the manager is emptied and reaped;`,
    `   - \`utility.${r.dispatch_as}\` from the para account with \`xcm_pallet.execute\` of one XCM program (max weight ${S.max_weight_headroom}): WithdrawAsset of ${S.amount_dot} DOT (the para account's ${S.para_account_before} DOT, the deposit and the manager's ${S.manager_own_free_dot} DOT), then InitiateTeleport of all of it to Asset Hub (para 1000), where it buys execution and is deposited to the Council multisig. The amount is fixed: the para account and the deposit only Root can move, and the manager's own DOT is the relay's existential deposit, which the manager cannot move while the deposit is reserved (the reserve holds a consumer reference, so its reducible balance is 0 and it cannot even pay a fee; the build checks it holds exactly that);`,
  ] : T ? [
    `   - \`utility.${r.dispatch_as}\` from the para account (${ACCOUNTS.paraAccount}) with \`xcm_pallet.limited_teleport_assets\` of ${T.para_account.teleported} DOT to the Council multisig on Asset Hub;`,
    `   - \`balances.force_unreserve\` of the ${r.deposit} DOT registration deposit on the manager (${ACCOUNTS.manager}), then \`utility.${r.dispatch_as}\` from the manager with \`xcm_pallet.limited_teleport_assets\` of ${T.manager.teleported} DOT, the deposit less ${T.margin} DOT, to the multisig on Asset Hub;`,
  ] : [
    `   - \`utility.${r.dispatch_as}\` from the para account (${ACCOUNTS.paraAccount}) with \`balances.transfer_all\` to the multisig (${paraDot} DOT);`,
    `   - \`balances.force_unreserve\` of the ${r.deposit} DOT registration deposit on the manager (${ACCOUNTS.manager}), then \`utility.${r.dispatch_as}\` from the manager with \`balances.transfer_keep_alive\` of exactly ${r.deposit} DOT to the multisig, so the manager keeps its ${mgrFree} DOT;`,
  ]),
  `   - \`scheduler.schedule_named_after\` of the clean-up below, ${f.after} blocks after, priority ${f.priority}, no period, named ${f.task_name} (blake2-256 of "${f.task_label}"). The scheduler runs it ${f.after + 1} relay blocks after the relay leg, ${days(f.after)} later, as Root;`,
  `   - \`scheduler.set_retry_named\` on that task: ${f.retries} retries, ${f.retry_period} blocks apart.`, '',
  ...(S ? [
    `   The teleport goes to Asset Hub (para 1000), to the multisig's 32 bytes there: the same Council multisig ${ACCOUNTS.multisig} as on the relay, on the chain where its signers act (none of them holds DOT on the relay). It burns the DOT on the relay and sends Asset Hub one message. The program has no PayFees and no jit_withdraw, so the relay takes its delivery fee out of the teleported DOT and nothing is held back on the relay for it: the para account and the manager both end at 0 and are reaped. Asset Hub takes the same amount out of its teleport check account (the DOT it counts as held on the relay), pays its execution fee out of it (BuyExecution offers up to ${S.asset_hub_fees_offered} DOT and the unused part is deposited with the rest) and deposits the rest to the multisig. A higher delivery fee, or an execution fee up to the ${S.asset_hub_fees_offered} DOT offered, only lowers what the multisig receives; the leg does not fail for it.`, '',
    `   \`batch_all\` and \`${r.dispatch_as}\` make the relay leg all or nothing: if the manager's transfer or the teleport fails, none of it stays, so the deposit is never released without being sent.`,
  ] : T ? [
    `   Both teleports go to Asset Hub (para 1000), to the multisig's 32 bytes there: the same Council multisig ${ACCOUNTS.multisig} as on the relay, on the chain where its signers act (none of them holds DOT on the relay). A teleport burns the DOT on the relay and sends Asset Hub one message for it. Asset Hub takes the same amount out of its teleport check account (the DOT it counts as held on the relay), keeps its execution fee and deposits the rest to the multisig. The relay charges a delivery fee for each message and takes it from the sender after the teleported DOT, so each sender keeps ${T.margin} DOT for it; the para account also keeps the relay's ${T.relay_ed} DOT existential deposit, which keeps it open until the fee is taken.`, '',
    `   \`batch_all\` and \`${r.dispatch_as}\` make the relay leg all or nothing: if either teleport fails, none of it stays, so the deposit is never released without being sent.`,
  ] : [`   \`batch_all\` and \`${r.dispatch_as}\` make the relay leg all or nothing: if either transfer fails, none of it stays, so the deposit is never released without being moved.`]),
  `3. The clean-up, on the relay as Root, is \`registrar.deregister(2040)\` alone, and it moves no DOT. Since relay spec 2007001, \`registrar.deregister\` only schedules the offboarding of an on-demand para and records its deposit in \`Registrar.PendingRefunds\` until the para is offboarded, at the second session change after the call (at most about 8 hours later). The relay leg has already moved the deposit, so that entry is stale. The clean-up's \`deregister\` removes it; its unreserve of the recorded ${r.deposit} DOT finds nothing reserved on the manager and moves nothing. If it runs before 2040 is offboarded it fails with \`CannotDeregister\`, nothing changes, and the scheduler retries it, as an unnamed task, every ${f.retry_period} blocks up to ${f.retries} times. Only Root can cancel the task.`, '',
  `No path leaves the deposit claimable: it leaves the manager in the relay leg, in the same \`batch_all\` that deregisters 2040, and from then on the manager ${S ? 'has no account on the relay (0 DOT, reaped)' : `has ${mgrFree} DOT free and nothing reserved`}. Once 2040 is offboarded, the stale entry can also be cleared before the clean-up, by another referendum or by the manager signing \`registrar.deregister(2040)\` itself (the para lock does not stop it). Either way its unreserve finds nothing and nothing moves, and the clean-up then returns Ok with nothing left to do. ${S
    ? 'After the relay leg the manager holds nothing, so it would first need DOT sent to it to pay the fee for that.'
    : T ? `In this build the manager keeps ${T.left_on_relay.manager_over_its_own} DOT above the existential deposit after its teleport, which pays the fee for that call; the relay probe below shows the outcome.`
    : 'As the account stands the manager cannot even pay the fee for that: its free balance is the existential deposit, and the node refuses its signed call as unable to pay.'}`, '',
  `At the build head the manager has exactly the ${r.deposit} DOT deposit reserved, and ${other && Object.values(other).every((x) => x.length === 0) ? 'no holds, named reserves, freezes or locks' : `ALSO ${JSON.stringify(other)}`}; the build checks this and stops otherwise. The clean-up's unreserve reaches whatever is reserved on the manager when it runs. If the manager key holder took on a new reserve or hold on the relay during that day (it would first need DOT ${S ? 'sent to it' : T ? 'to reserve' : 'for the fee'}), the clean-up would release up to ${r.deposit} DOT of it into the manager's own free balance. No DOT would leave the manager and the multisig would not be touched; only the pallet that took that reserve would find less reserved than it recorded.`, '',
  ...(S ? [`What the sweep costs and what stays on the relay, from the two chains' dry-run APIs at the build heads (manifest.json, relay.sweep), and checked exactly in every path below: the relay takes ${S.relay_delivery_fee_dot} DOT out of the teleported DOT as its delivery fee and Asset Hub keeps ${S.asset_hub_fee_dot} DOT as its execution fee, ${S.fees_total_dot} DOT in all. The Transact that carries the relay call from Asset Hub is unpaid. Of the ${S.withdrawn_dot} DOT swept, the multisig receives ${S.to_multisig_dot} DOT on Asset Hub. Nothing stays on the relay: the para account and the manager are both reaped. Should anyone send DOT to the manager or the para account before the leg, that DOT is not swept: 1 DOT or more stays on the para account, which nobody holds the key for, so only Root can move it; less than the relay's 1 DOT existential deposit is lost as dust when the para account is reaped.`, '',
    ...(G ? [`C's third item sweeps the manager's DOT on Asset Hub: \`utility.dispatch_as\` from the manager (${ACCOUNTS.manager}) with \`balances.transfer_all\` (keep_alive false) to the multisig. At the build head it moves ${G.moved} of the manager's ${G.free_at_head} DOT there, and the manager keeps ${G.keeps} DOT: ${G.keeps_why}. \`dispatch_as\` returns Ok whatever the transfer does and \`force_batch\` runs every item, so a failure there reverts neither the payouts nor anything else.`, ''] : [])]
    : T ? [`What the teleport costs and what stays on the relay, from the two chains' dry-run APIs at the build heads (manifest.json, relay.teleport), and checked exactly in every path below: the relay takes ${T.fees.relay_delivery[0]} DOT from the para account and ${T.fees.relay_delivery[1]} DOT from the manager in delivery fees; Asset Hub keeps ${T.fees.asset_hub_execution[0]} and ${T.fees.asset_hub_execution[1]} DOT as execution fees; ${T.fees_total} DOT in all. The Transact that carries the relay call from Asset Hub is unpaid. Of the ${T.teleported_total} DOT teleported, the multisig receives ${T.expected_multisig_asset_hub} DOT on Asset Hub. The para account keeps ${T.para_account.keeps} DOT on the relay: the existential deposit and what its fee leaves of the margin. Nobody holds its key, so only Root can move it. The manager keeps ${T.manager.keeps} DOT: its own ${T.manager.own_free_before} DOT and ${T.left_on_relay.manager_over_its_own} DOT of the margin. Moving the DOT on the relay instead (RELAY_DOT_DESTINATION relay_multisig) would empty and close the para account and leave the manager its own ${T.manager.own_free_before} DOT, but the DOT would then sit with the multisig on the relay, where none of its signers holds DOT to act.`, ''] : []),
  ...(probe ? [probe.text, ''] : []),
  `Every part declares at most 50% of the scheduler's MaximumWeight (ref_time ${m.weights.scheduler_maximum.refTime}, proof_size ${m.weights.scheduler_maximum.proofSize}) in both dimensions.`, '',
  '## Totals on Asset Hub', '', '| Asset | Lines | Paid by lines | Top-ups | To the multisig |', '|---|---|---|---|---|',
  ...Object.entries(t).map(([s, x]) => `| ${s} | ${lines(s)} | ${x.paid_lines} | ${x.topups} | ${x.multisig_receives} |`), '',
  S ? `On Asset Hub the multisig also receives ${S.to_multisig_dot} DOT from the relay leg's sweep${G ? ` and ${G.moved} DOT from the manager's sweep in C` : ''}, on top of the sweep in the table, and nothing on the relay. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.`
    : T ? `On Asset Hub the multisig also receives ${T.expected_multisig_asset_hub} DOT from the relay leg's teleports, on top of the sweep in the table, and nothing on the relay. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.`
    : `On the relay the multisig receives ${r.expected_multisig} DOT, all of it in the relay leg: the para account's ${paraDot} DOT and the manager's ${r.deposit} DOT deposit. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.`, '',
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
  ...(toAh ? [`Before the ${nPaths} paths, the relay leg ran alone on a fresh pair of forks, as a smoke test of the ${S ? 'sweep' : 'teleport'} (variant_b.mjs; variant-b/report.md): ${smokeChecks ? `${smokeChecks} checks` : 'NOT RUN'}.`, ''] : []),
  'In every path the preimage is noted by a signed account, the referendum is submitted with its decision deposit, and the enactment, the parts, the relay leg and the clean-up run through the pallets. These are set on the fork instead:',
  '- the tally and confirmation (in storage), and the Fellowship origin of whitelist_call (an agenda entry with that XCM origin);',
  '- on the Root track, the 14,400-block enactment wait (the enactment task is moved forward in the agenda);',
  ...(S ? ['- in the spent path, the manager\'s DOT on Asset Hub, set to its floor (the existential deposit its other asset accounts keep) just before enactment, as if its key holder had spent all it can there; the relay is left as it is, since there the manager cannot move its last DOT;'] : []),
  '- on the relay, the time to the two session changes: Timestamp.Now is moved to the slot before the next BABE epoch (chopsticks takes each block\'s slot from it), so the next block opens the epoch, pallet_session rotates and the paras pallet runs its session change; in the second one it offboards 2040;',
  '- on the relay, just before each session change, the ParasDisputes.Included entries of the session that leaves the dispute window are marked deleted on the fork. That session change prunes exactly those entries (one per parachain candidate included in that session); chopsticks would fetch them from the public node one request per key, which takes hours. The pruning itself still runs and moves LastPrunedSession;',
  ...(toAh ? [`- the relay's downward messages to Asset Hub: the forks do not carry them by themselves, so each path reads the ${S ? 'message' : 'two messages'} the relay queued for Asset Hub in the relay leg's block and hands ${S ? 'it' : 'them'} to the next Asset Hub block, a relay block before the first part. Asset Hub processes ${S ? 'it' : 'them'} through its message queue;`] : []),
  `- on the relay, the ${f.after}-block wait for the clean-up: one block is built at the block before the clean-up's with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it so the scheduler does not walk the empty agendas in between; the clean-up's own block is an ordinary block. The relay agenda held no other task in the skipped range.`,
  '',
  ...(() => {
    const g = runs.deferred?.gates.find((x) => x.gate.startsWith('deferral stored'));
    const w = g?.gate.match(/\((\d+) relay blocks after enactment, ([\d.]+) days\)/);
    return w ? [`If the Fellowship whitelists C only after enactment, the enactment stores a deferral that stays open ${w[1]} relay blocks (${w[2]} days); once C is whitelisted, any signed account can dispatch it as Root and pays no fee. The deferred path rehearses exactly this, including a refused attempt before the whitelist.`, ''] : [];
  })(),
  S ? `The gates check, among others: every line's balance change equals its amount; the sweep part ran after every payout part; the sibling account is reaped and holds no asset account; the multisig's changes on Asset Hub equal the expected sweep, and for DOT the sweep plus the ${S.to_multisig_dot} DOT of the relay leg${G ? ` and the manager's ${G.moved} DOT` : ''}.${G ? ` C's third item dispatches once as the manager and moves exactly ${G.moved} DOT to the multisig, leaving the manager ${G.keeps} DOT.` : ''} On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding; the deposit is released once (one Unreserved of ${r.deposit} DOT on the manager), and the leg's one transfer is all the manager held, to the para account; the para account's XCM program completes; it withdraws exactly the dry run's amount, the relay keeps the dry run's delivery fee out of it and sends one message to Asset Hub, and nothing is trapped; the para account and the manager are both reaped; nothing reaches the multisig on the relay; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. On Asset Hub: the message is the dry run's byte for byte, the 32-byte topic at its end aside; it is processed with success; it takes the swept DOT from the check account, keeps the dry run's execution fee and deposits the rest; the multisig receives exactly ${S.to_multisig_dot} DOT from it; and the two fees account exactly for the DOT that left the relay and did not reach the multisig. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (the manager has no account left, so its unreserve finds nothing) and leaves no task behind; the multisig on the relay is unchanged to the end, and the para account and the manager stay reaped. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig. The spent path checks the same as the root path, except that C's transfer_all on Asset Hub, run with the manager at its floor, moves nothing and leaves it at the existential deposit.`
    : T ? `The gates check, among others: every line's balance change equals its amount; the sweep part ran after every payout part; the sibling account is reaped and holds no asset account; the multisig's changes on Asset Hub equal the expected sweep, and for DOT the sweep plus the ${T.expected_multisig_asset_hub} DOT of the teleports. On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding; the deposit is released once (one Unreserved of ${r.deposit} DOT on the manager) and no DOT is transferred on the relay; the para account teleports ${T.para_account.teleported} DOT and the manager ${T.manager.teleported} DOT, both to the multisig on Asset Hub, each paying the delivery fee of the dry run; nothing reaches the multisig on the relay; the para account keeps ${T.para_account.keeps} DOT and the manager ${T.manager.keeps} DOT, with nothing reserved; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. On Asset Hub: the two messages are the dry run's byte for byte, but for the message id the relay draws in its block; both are processed with success; each takes its teleported DOT from the check account, keeps the dry run's execution fee and deposits the rest; the multisig receives exactly ${T.expected_multisig_asset_hub} DOT; and the four fees account exactly for the DOT that left the two relay accounts and did not reach the multisig. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (no balance event but an Unreserved of 0 on the manager) and leaves no task behind; the multisig on the relay is unchanged to the end, and the para account and the manager end with the amounts above. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig.`
    : `The gates check, among others: every line's balance change equals its amount; the sweep part ran after every payout part; the sibling account is reaped and holds no asset account; the multisig's changes equal the expected sweep. On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding, and the multisig gains ${r.expected_multisig} DOT in the relay leg (the para account's ${paraDot} DOT and the ${r.deposit} DOT deposit); the deposit moves exactly once (one Unreserved of ${r.deposit} DOT on the manager, one transfer of ${r.deposit} DOT from the manager to the multisig, two transfers to the multisig in all); the manager keeps ${mgrFree} DOT free with nothing reserved; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (no balance event but an Unreserved of 0 on the manager), leaves no task behind, and the multisig ends ${r.expected_multisig} DOT up in all, the deposit counted once. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig.`, '',
  '## How to reproduce', '',
  'Tools: Python 3 with substrate-interface for the snapshot; Node 22 with @polkadot/api 16.5.6 and @acala-network/chopsticks 1.5.2 for the rest.', '',
  `1. Polkadex snapshot: \`python snapshot_pdex.py --block-hash ${h.polkadex.hash}\``,
  `2. Build: \`node build.mjs --snapshot ${cd}/pdex-snapshot.json --ah-block ${h.asset_hub.hash} --relay-block ${h.relay.hash}${toAh ? ` --out ${cd}` : ''}\`${toAh ? ` (with RELAY_DOT_DESTINATION ${m.relay_dot_destination.setting} at the top of build.mjs, as in scripts/)` : ''}, then compare call.hex with C above.`,
  ...(toAh ? [`3. The relay leg alone first: \`node variant_b.mjs --call-dir ${cd}\`.`] : []),
  `${toAh ? 4 : 3}. Rehearse each path on fresh forks, then judge it: \`node rehearse.mjs --call-dir ${cd} --mode whitelisted\` and \`node verdict.mjs --call-dir ${cd} --mode whitelisted\`; the same for ${and(PATHS.slice(1).map(([mode]) => mode))}.`, '',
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
    S ? `Relay leg: sweeps ${S.withdrawn_dot} DOT to the multisig on Asset Hub: +${S.to_multisig_dot} there, +0 on the relay; fees ${S.fees_total_dot} (relay ${S.relay_delivery_fee_dot}, Asset Hub ${S.asset_hub_fee_dot}); para account and manager reaped; clean-up moves 0.${G ? ` C sweeps the manager's ${G.moved} DOT on Asset Hub, which keeps ${G.keeps}.` : ''} Smoke: ${smokeChecks ?? 'not run'}.`
      : T ? `Relay leg: teleports ${T.teleported_total} DOT (para account ${T.para_account.teleported}, manager ${T.manager.teleported}) to the multisig on Asset Hub: +${T.expected_multisig_asset_hub} there, +0 on the relay; fees ${T.fees_total} (relay ${T.fees.relay_delivery.join(' + ')}, Asset Hub ${T.fees.asset_hub_execution.join(' + ')}); para account keeps ${T.para_account.keeps}, manager ${mgrFree} free / 0 reserved; clean-up moves 0. Smoke: ${smokeChecks ?? 'not run'}.`
      : `Relay leg: multisig +${r.expected_multisig_relay_leg} DOT, manager left ${mgrFree} free / 0 reserved; clean-up moves 0.`,
    `Gates: ${gates}.${failed.length ? ` FAILED: ${failed.join('; ')}` : ''}`,
    `Determinism: ${det ? (det.same ? `byte-identical (${det.files.length} files incl. snapshot)` : 'DIFFERENT') : 'not checked'}.`,
    `Against ${diff ? `#${diff.old.polkadex.number}` : 'the earlier build'}: ${tot}.`,
    `Diff: ${diff ? (diff.comparisons ?? [diff]).map((c) => `against ${short(c.old_call.hash)} ${c.rows.length} changed lines, ${c.unexplained.length ? `UNEXPLAINED ${c.unexplained.length}` : 'all explained'}`).join('; ') : 'not run'}.`];
  writeOut(args.handback, H.join('\n') + '\n');
}
console.log(`REVIEW.md written${args.handback ? `, ${args.handback}` : ''}${probe ? `; relay probe ${probe.ok ? 'as expected' : 'NOT AS EXPECTED'}` : ''}`);
if (probe && !probe.ok) process.exitCode = 2;
