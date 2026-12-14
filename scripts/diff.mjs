// Copyright (C) 2026 The Polkadex Authors.
// Compares a build with an earlier one: heads, line counts and totals per asset, and every changed line with the
// on-chain change behind it (the two Polkadex snapshots, and Asset Hub state read at both fork heads).
// Usage: node diff.mjs --old out/call-<earlier block>[,<another earlier build>] --new out/call-<block>
// Writes <new>/DIFF.md (one section per earlier build) and <new>/diff.json (the first comparison at the top level, all
// of them under comparisons); exits 2 when a change is left unexplained.
import { readFileSync } from 'node:fs';
import { ASSETS, ASSET_ID, ENDPOINTS, connect, json, parseArgs, parseUnits, readJson, ss58, units, writeOut } from './lib.mjs';

const DEC = { DOT: 10, USDT: 6, USDC: 6, DED: 10, PINK: 10 };
const FIXED = ['late_sender', 'late_withdrawal', 'old_deposit'];   // claims that do not depend on the snapshot block

function load(dir) {
  const rows = readFileSync(`${dir}/list.csv`, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','))
    .map(([address, pubkey, asset, amount, , kind]) => ({ address, pubkey, asset, amount: BigInt(amount), kind }));
  const m = readJson(`${dir}/manifest.json`);
  const s = readJson(`${dir}/pdex-snapshot.json`);
  const lines = new Map(rows.filter((r) => r.kind !== 'sweep').map((r) => [`${r.pubkey}|${r.asset}|${r.kind}`, r]));
  const holders = Object.fromEntries(ASSETS.map(([sym]) => [sym, new Map(s.holders[sym].map((x) => [x.pubkey, BigInt(x.balance)]))]));
  const excluded = new Map(m.exclusions.map((e) => [`${e.pubkey}|${e.asset}|${e.kind}`, e.reason]));
  return { dir, m, s, lines, holders, excluded };
}

// Asset Hub state of a few accounts at both fork heads (System.Account, and the asset account of each asset asked).
async function ahEvidence(O, N, pairs) {
  if (!pairs.length) return new Map();
  const api = await connect(ENDPOINTS.ah);
  const out = new Map();
  try {
    for (const [tag, hash] of [['old', O.m.heads.asset_hub.hash], ['new', N.m.heads.asset_hub.hash]]) {
      const at = await api.at(hash);
      for (const [p, sym] of pairs) {
        const a = await at.query.system.account(p);
        const e = out.get(`${p}|${sym}`) ?? {};
        e[tag] = { providers: a.providers.toNumber(), consumers: a.consumers.toNumber(), free: a.data.free.toBigInt() };
        if (sym !== 'DOT') {
          const acc = await at.query.assets.account(ASSET_ID[sym], p);
          e[tag].asset = acc.isSome ? { balance: acc.unwrap().balance.toBigInt(), status: acc.unwrap().status.type } : null;
        }
        out.set(`${p}|${sym}`, e);
      }
    }
  } finally {
    await api.disconnect();
  }
  return out;
}

const fmt = (sym, v) => units(v, DEC[sym]);
const ahText = (e) => (e ? `providers ${e.providers}, consumers ${e.consumers}, DOT ${units(e.free, 10)}${e.asset !== undefined ? `, asset account ${e.asset ? `${e.asset.status} ${e.asset.balance}` : 'none'}` : ''}` : 'not read');

// A top-up is paid when an account has a DED or PINK line, no DOT line of at least the ED, and no provider on Asset Hub
// at the fork block. Names which of the three changed between the builds.
function topupReason(pubkey, O, N, ah) {
  const has = (X, f) => [...X.lines.values()].some((l) => l.pubkey === pubkey && f(l));
  const ed = (X) => parseUnits(X.m.asset_hub.existential_deposit, 10);
  const flips = [
    ['DED/PINK line', (X) => has(X, (l) => l.asset === 'DED' || l.asset === 'PINK')],
    ['DOT line of at least the ED', (X) => has(X, (l) => l.asset === 'DOT' && l.kind !== 'topup' && l.amount >= ed(X))],
  ].filter(([, f]) => f(O) !== f(N)).map(([name, f]) => `${name} ${f(O) ? 'dropped' : 'added'}`);
  if (ah && ah.old.providers !== ah.new.providers) flips.push(`Asset Hub providers ${ah.old.providers} at #${O.m.heads.asset_hub.number} -> ${ah.new.providers} at #${N.m.heads.asset_hub.number}`);
  return flips.length ? flips.join('; ') : null;
}

// Why one line changed, from the snapshots, the exclusions and Asset Hub state; null when nothing explains it.
function explain(key, o, n, O, N, ev) {
  const [pubkey, sym, kind] = key.split('|');
  const ob = O.holders[sym]?.get(pubkey) ?? 0n;
  const nb = N.holders[sym]?.get(pubkey) ?? 0n;
  const pdex = `Polkadex balance ${units(ob, 12)} at #${O.s.block} -> ${units(nb, 12)} at #${N.s.block}`;
  const ex = n ? O.excluded.get(key) : N.excluded.get(key);   // why it was not a line before (added) or is not now (removed)
  const acct = (s) => (s.accounts[pubkey] ? `nonce ${s.accounts[pubkey].nonce}, proxies ${s.accounts[pubkey].proxies}` : 'no account entry');
  const ah = ev.get(`${pubkey}|${sym}`);
  const ahMoved = ah && JSON.stringify(ah.old, (_, x) => (typeof x === 'bigint' ? x.toString() : x)) !== JSON.stringify(ah.new, (_, x) => (typeof x === 'bigint' ? x.toString() : x));
  const ahDiff = ah && `Asset Hub at #${O.m.heads.asset_hub.number}: ${ahText(ah.old)}; at #${N.m.heads.asset_hub.number}: ${ahText(ah.new)}`;
  if (kind === 'topup') return topupReason(pubkey, O, N, ah);
  if (o && n) return kind === 'holder' && ob !== nb ? pdex : null;
  const was = n ? 'was' : 'now';
  if (ex?.startsWith('pre-check')) return ahMoved ? `${was} excluded (${ex}); ${ahDiff}` : null;
  if (FIXED.includes(kind)) return null;   // fixed claims move only through the Asset Hub pre-check
  if (n && ob === 0n) return `new holder on Polkadex: ${pdex}`;
  if (o && nb === 0n) return `no longer a holder: ${pdex}`;
  if (ex?.startsWith('likely pure proxy')) {
    return acct(O.s) !== acct(N.s) ? `${was} excluded as ${ex}; ${acct(O.s)} at #${O.s.block} -> ${acct(N.s)} at #${N.s.block}` : null;
  }
  if (ex?.startsWith('below the Asset Hub minimum')) return ob !== nb ? `${was} below the Asset Hub minimum: ${pdex}` : null;
  return null;
}

async function main() {
  const args = parseArgs();
  const N = load(args.new);
  const all = [];
  for (const dir of String(args.old).split(',')) all.push(await compare(load(dir), N));
  const md = ['<!-- Copyright (C) 2026 The Polkadex Authors. -->', '# Para 2040 call: changes from earlier builds', '',
    `New: ${N.m.call.hash}, ${N.m.call.len} bytes, ${N.m.parts.length} parts, Polkadex #${N.s.block}.`, '', ...all.map((c) => c.markdown)];
  writeOut(`${N.dir}/diff.json`, json({ ...all[0].data, comparisons: all.map((c) => c.data) }));
  writeOut(`${N.dir}/DIFF.md`, md.join('\n'));
  const unexplained = all.flatMap((c) => c.data.unexplained);
  console.log(all.map((c) => `diff against ${c.data.old_call.hash.slice(0, 10)}: ${c.data.rows.length} changed lines, ${c.data.unexplained.length} unexplained`).join('; ')
    + (unexplained.length ? `: ${unexplained.join('; ')}` : ''));
  process.exit(unexplained.length ? 2 : 0);
}

// One earlier build against the new one: changed lines with their reasons, totals per asset, and the reconciliation.
async function compare(O, N) {
  const keys = [...new Set([...O.lines.keys(), ...N.lines.keys()])].sort();
  const changed = keys.filter((k) => O.lines.get(k)?.amount !== N.lines.get(k)?.amount);
  // Asset Hub evidence for top-up changes and for lines whose pre-check result changed.
  const needAh = changed.filter((k) => k.endsWith('|topup') || [O.excluded.get(k), N.excluded.get(k)].some((r) => r?.startsWith('pre-check')))
    .map((k) => k.split('|').slice(0, 2));
  const ev = await ahEvidence(O, N, needAh);
  const rows = changed.map((k) => {
    const [pubkey, asset, kind] = k.split('|');
    const o = O.lines.get(k) ?? null;
    const n = N.lines.get(k) ?? null;
    return { address: ss58(pubkey), pubkey, asset, kind, old: o?.amount ?? null, new: n?.amount ?? null,
      delta: (n?.amount ?? 0n) - (o?.amount ?? 0n), reason: explain(k, o, n, O, N, ev) };
  });

  // Totals per asset, and the reconciliation of the multisig's receipt.
  const T = (X, sym, f) => parseUnits(X.m.totals[sym][f], DEC[sym]);
  const per = ASSETS.map(([sym]) => {
    const t = Object.fromEntries(['held', 'paid_lines', 'topups', 'multisig_receives'].map((f) => [f, { old: T(O, sym, f), new: T(N, sym, f) }]));
    const lineDelta = rows.filter((r) => r.asset === sym && r.kind !== 'topup').reduce((s, r) => s + r.delta, 0n);
    const topDelta = rows.filter((r) => r.asset === sym && r.kind === 'topup').reduce((s, r) => s + r.delta, 0n);
    const d = (f) => t[f].new - t[f].old;
    const edLeft = (X) => (sym === 'DOT' && X.m.asset_hub.sibling.keepsEd ? parseUnits(X.m.asset_hub.existential_deposit, 10) : 0n);
    const edDelta = edLeft(O) - edLeft(N);
    const supply = { old: BigInt(O.s.assets[sym].supply), new: BigInt(N.s.assets[sym].supply) };
    const count = (X) => Object.values(X.m.line_counts[sym] ?? {}).reduce((a, b) => a + b, 0);
    return { asset: sym, lines: { old: count(O), new: count(N) }, totals: t, line_delta: lineDelta, topup_delta: topDelta, ed_delta: edDelta, supply,
      holders: { old: O.s.holders[sym].length, new: N.s.holders[sym].length },
      reconciles: d('paid_lines') === lineDelta && d('topups') === topDelta && d('multisig_receives') === d('held') - lineDelta - topDelta + edDelta };
  });
  const unexplained = [...rows.filter((r) => r.reason === null).map((r) => `${r.asset} ${r.kind} ${r.address}: ${r.old ?? '-'} -> ${r.new ?? '-'}`),
    ...per.filter((p) => !p.reconciles).map((p) => `${p.asset}: totals do not reconcile`),
    ...per.filter((p) => p.supply.old !== p.supply.new).map((p) => `${p.asset}: Polkadex supply ${units(p.supply.old, 12)} -> ${units(p.supply.new, 12)} (a burn or withdrawal since #${O.s.block})`),
    ...per.filter((p) => p.totals.held.old !== p.totals.held.new).map((p) => `${p.asset}: the sibling's holding on Asset Hub moved ${fmt(p.asset, p.totals.held.new - p.totals.held.old)}`)];
  const sweepsOld = O.m.parts.at(-1).sweeps;
  const sweepsNew = N.m.parts.at(-1).sweeps;
  return { data: { old: O.m.heads, new: N.m.heads, old_call: O.m.call, new_call: N.m.call, per, rows, unexplained, sweeps: { old: sweepsOld, new: sweepsNew } },
    markdown: markdown(O, N, per, rows, unexplained, sweepsOld, sweepsNew) };
}

// The relay leg against an earlier build: what the relay call does, its hash, and what the multisig receives. Three
// designs so far: the deposit transferred in the relay leg (6 Dec), the deposit moved by a day-later follow-up (12 Dec,
// option A), and the deposit force-unreserved and moved in the relay leg with a day-later clean-up (14 Dec).
function relayChange(O, N) {
  const [o, n] = [O.m.relay, N.m.relay];
  const L = [`- Relay call: ${o.call_hash} (${o.call_hex_len} bytes) -> ${n.call_hash} (${n.call_hex_len} bytes); deposit ${o.deposit} -> ${n.deposit} DOT, HRMP ${o.num_inbound}/${o.num_outbound} -> ${n.num_inbound}/${n.num_outbound}, multisig receives ${o.expected_multisig} -> ${n.expected_multisig} DOT on the relay.`];
  const f = n.follow_up;
  const of = o.follow_up;
  if (f && !of) {
    L.push(`- Relay leg: the manager's transfer of the ${n.deposit} DOT deposit has left the relay call. Since relay spec 2007001, \`registrar.deregister\` keeps the deposit in \`Registrar.PendingRefunds\` until 2040 is offboarded, two session changes later, so on that spec the old relay call fails at that transfer (Token.FundsUnavailable) and \`batch_all\` reverts the whole relay leg. The relay call now schedules a follow-up as a named Root task (${f.task_name}, ${f.after + 1} relay blocks after the relay leg, ${f.retries} retries every ${f.retry_period} blocks): \`registrar.deregister(2040)\` again, which returns the deposit to the manager, then exactly ${n.deposit} DOT from the manager to the multisig. The multisig receives the same ${n.expected_multisig} DOT on the relay: ${n.expected_multisig_relay_leg} with the relay leg and ${n.deposit} with the follow-up.`);
  } else if (f && of && n.deposit_moves && !o.deposit_moves) {
    L.push(`- Relay leg: the ${n.deposit} DOT deposit now moves in the relay leg itself. After \`registrar.deregister(2040)\` and the para account's transfer, the relay call has \`balances.force_unreserve\` of the deposit on the manager, then \`utility.${n.dispatch_as}\` from the manager with \`balances.transfer_keep_alive\` of exactly ${n.deposit} DOT to the multisig, all in the same \`batch_all\`. The earlier build moved it with its day-later follow-up (the second \`deregister\` returned the deposit to the manager, then the manager's transfer), which left a window between offboarding and the follow-up in which the manager could release the deposit itself (after receiving DOT for the fee). The multisig now receives all ${n.expected_multisig} DOT with the relay leg (before: ${o.expected_multisig_relay_leg} with the relay leg and ${of.expected_multisig} with the follow-up), and the manager keeps its free balance with nothing reserved.`);
    L.push(`- Relay task: the follow-up (${of.task_name}, "${of.task_label}", ${of.call_hash}, ${of.call_len} bytes) is replaced by a clean-up (${f.task_name}, "${f.task_label}", ${f.call_hash}, ${f.call_len} bytes), with the same timing: ${f.after + 1} relay blocks after the relay leg, ${f.retries} retries every ${f.retry_period} blocks, priority ${f.priority}. It is \`registrar.deregister(2040)\` alone: it removes the stale \`Registrar.PendingRefunds(2040)\` entry, and its unreserve finds nothing reserved on the manager, so it moves no DOT.`);
  } else if (f && of && of.call_hash !== f.call_hash) {
    L.push(`- Relay task: ${of.call_hash} -> ${f.call_hash}.`);
  }
  if (O.m.call.hash !== N.m.call.hash) {
    const why = [...(o.call_hash !== n.call_hash ? ['the XCM to the relay carries the new relay call'] : []),
      ...(O.m.parts.map((p) => p.after).join() !== N.m.parts.map((p) => p.after).join() ? ['the parts are scheduled at other offsets'] : []),
      ...(O.m.parts.map((p) => p.call_hash).join() !== N.m.parts.map((p) => p.call_hash).join() ? ['the parts changed'] : [])];
    L.push(`- C: ${O.m.call.hash} (${O.m.call.len} bytes) -> ${N.m.call.hash} (${N.m.call.len} bytes)${why.length ? `: ${why.join('; ')}` : ''}.`);
  }
  return L;
}

// Scheduling of the parts and the Whitelisted Caller weight witness against an earlier build.
function scheduleChange(O, N) {
  const L = [];
  const offs = (X) => X.m.parts.map((p) => `+${p.after}`).join(', ');
  if (offs(O) !== offs(N)) {
    const gap = N.m.parts.length > 1 ? N.m.parts.at(-1).after - N.m.parts.at(-2).after : 0;
    L.push(`- Part offsets (relay blocks after C runs): ${offs(O)} -> ${offs(N)}. The sweep part now runs ${gap} relay blocks after the last payout part, so a payout part the scheduler postpones has that many blocks to run before the sweep.`);
  }
  const wit = (X) => X.m.wrappers.whitelisted.weight_witness ?? X.m.call.weight;
  const times = (X) => { const k = X.m.wrappers.whitelisted.weight_witness_headroom ?? 1; return k === 1 ? "C's weight" : `${k === 2 ? 'twice' : `${k} times`} C's weight`; };
  const [ow, nw] = [wit(O), wit(N)];
  if (ow.refTime !== nw.refTime || ow.proofSize !== nw.proofSize) {
    L.push(`- Whitelisted Caller weight witness: ref_time ${ow.refTime}, proof_size ${ow.proofSize} (${times(O)}) -> ref_time ${nw.refTime}, proof_size ${nw.proofSize} (${times(N)}), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The Whitelisted Caller proposal's hash changes with it.`);
  }
  return L;
}

function markdown(O, N, per, rows, unexplained, sweepsOld, sweepsNew) {
  const samePart = N.m.parts.filter((p, i) => O.m.parts[i]?.call_hash === p.call_hash).map((p) => p.part);
  const head = (k, label) => `| ${label} | #${O.m.heads[k].number} spec ${O.m.heads[k].spec} | #${N.m.heads[k].number} spec ${N.m.heads[k].spec} |`;
  const sgn = (sym, v) => `${v > 0n ? '+' : ''}${fmt(sym, v)}`;
  const L = [`## Against ${O.m.call.hash} (Polkadex #${O.s.block})`, '',
    `Old: ${O.m.call.hash}, ${O.m.call.len} bytes, ${O.m.parts.length} parts. New: ${N.m.call.hash}, ${N.m.call.len} bytes, ${N.m.parts.length} parts.`, '',
    '| Chain | Old | New |', '|---|---|---|', head('polkadex', 'Polkadex'), head('asset_hub', 'Asset Hub'), head('relay', 'Relay'), '',
    '### Lines and totals per asset', '', '| Asset | Lines | Paid by lines | Top-ups | Held by the sibling | Multisig receives |', '|---|---|---|---|---|---|',
    ...per.map((p) => `| ${p.asset} | ${p.lines.old} -> ${p.lines.new} | ${fmt(p.asset, p.totals.paid_lines.old)} -> ${fmt(p.asset, p.totals.paid_lines.new)} (${sgn(p.asset, p.totals.paid_lines.new - p.totals.paid_lines.old)}) | ${fmt(p.asset, p.totals.topups.old)} -> ${fmt(p.asset, p.totals.topups.new)} | ${fmt(p.asset, p.totals.held.old)} -> ${fmt(p.asset, p.totals.held.new)} | ${fmt(p.asset, p.totals.multisig_receives.old)} -> ${fmt(p.asset, p.totals.multisig_receives.new)} (${sgn(p.asset, p.totals.multisig_receives.new - p.totals.multisig_receives.old)}) |`), '',
    '| Asset | Line counts by kind, old -> new | Polkadex holders | Polkadex supply | Multisig change, reconciled |', '|---|---|---|---|---|',
    ...per.map((p) => {
      const kinds = [...new Set([...Object.keys(O.m.line_counts[p.asset] ?? {}), ...Object.keys(N.m.line_counts[p.asset] ?? {})])];
      const kc = kinds.map((k) => `${k} ${O.m.line_counts[p.asset]?.[k] ?? 0} -> ${N.m.line_counts[p.asset]?.[k] ?? 0}`).join(', ');
      const rec = `held ${sgn(p.asset, p.totals.held.new - p.totals.held.old)}, lines ${sgn(p.asset, -p.line_delta)}, top-ups ${sgn(p.asset, -p.topup_delta)}${p.ed_delta ? `, ED no longer kept ${sgn(p.asset, p.ed_delta)}` : ''}: ${p.reconciles ? 'yes' : 'NO'}`;
      return `| ${p.asset} | ${kc} | ${p.holders.old} -> ${p.holders.new} | ${p.supply.old === p.supply.new ? 'unchanged' : `${units(p.supply.old, 12)} -> ${units(p.supply.new, 12)}`} | ${rec} |`;
    }), '',
    `### Changed lines (${rows.length})`, '',
    ...(rows.length ? ['Each line paid differently from the old build, with the on-chain change behind it.', '',
      '| Address | Asset | Kind | Old | New | Change | Reason |', '|---|---|---|---|---|---|---|',
      ...rows.map((r) => `| ${r.address} | ${r.asset} | ${r.kind} | ${r.old === null ? '-' : fmt(r.asset, r.old)} | ${r.new === null ? '-' : fmt(r.asset, r.new)} | ${sgn(r.asset, r.delta)} | ${r.reason ?? 'UNEXPLAINED'} |`)]
      : [`None: every line pays the same account the same amount as in the old build.${samePart.length ? ` Part${samePart.length > 1 ? 's' : ''} ${samePart.length > 1 ? `${samePart.slice(0, -1).join(', ')} and ${samePart.at(-1)}` : samePart[0]} ${samePart.length > 1 ? 'have' : 'has'} the same hash as in the old build.` : ''}`]), '',
    '### Other changes', '',
    ...(sweepsOld !== sweepsNew ? [`- Sweep part: ${sweepsOld} -> ${sweepsNew} transfer_all calls. The added one, before the last DOT sweep, closes the last asset account the old build left in the sibling (the 6 Dec open point), so the sibling has no consumer left and the last DOT transfer_all reaps it. The 0.0100000000 DOT existential deposit that stayed in the sibling now reaches the multisig.`] : []),
    ...((O.m.late_withdrawal_payee?.decision ?? '') !== (N.m.late_withdrawal_payee?.decision ?? '') ? ['- Late withdrawal: the payee is unchanged (14QvqdDw…); its note now reads decided instead of provisional.'] : []),
    ...['asset_hub', 'relay'].filter((k) => O.m.heads[k].spec !== N.m.heads[k].spec).map((k) => `- ${k === 'asset_hub' ? 'Asset Hub' : 'Relay'} runtime upgraded from spec ${O.m.heads[k].spec} to ${N.m.heads[k].spec} between the heads; weights and checks are taken at the new head.`),
    `- Parts: ${O.m.parts.map((p) => `${p.lines}+${p.sweeps} (${p.pct_of_max.proofSize}%)`).join(', ')} -> ${N.m.parts.map((p) => `${p.lines}+${p.sweeps} (${p.pct_of_max.proofSize}%)`).join(', ')} (lines+sweeps, proof_size % of MaximumWeight).`,
    ...scheduleChange(O, N), ...relayChange(O, N), '',
    '### Result', '', unexplained.length ? `UNEXPLAINED (${unexplained.length}):` : 'Every change is explained by on-chain state at the two sets of heads, and every asset reconciles.',
    ...unexplained.map((u) => `- ${u}`), ''];
  return L.join('\n');
}

main().catch((e) => { console.error(e); process.exit(1); });
