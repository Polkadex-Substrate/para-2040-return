// Copyright (C) 2026 The Polkadex Authors.
// Variant B, the relay DOT teleported (or swept) to the multisig on Asset Hub: the relay leg alone, on fresh forks at a
// teleport or sweep build's heads, as a quick smoke before the rehearsals. A Root task on Asset Hub sends the build's relay call
// (relay-call.hex) in the same XCM envelope the referendum call uses, the relay runs it, and the relay's new downward
// messages to Asset Hub go into the next Asset Hub block. Checked: the relay leg's own steps (HRMP, deregistration, the
// stale refund entry, the clean-up task), then the teleports, their fees, what stays on the relay and what the multisig
// receives on Asset Hub, against the build's dry-run figures (relayleg.mjs teleportGates, or sweepGates for a sweep
// build). The 6 Dec version built its own relay call; this one runs the build's.
// Usage: node variant_b.mjs --call-dir out/call-<block>
// Writes <call-dir>/variant-b/run.json and report.md; exits 2 when a check fails.
import { readFileSync } from 'node:fs';
import { blake2AsHex } from '@polkadot/util-crypto';
import { ACCOUNTS, assert, json, parseArgs, readJson, writeOut, xcmToRelay } from './lib.mjs';
import { Driver, relayState, startForks, stopForks } from './forks.mjs';
import { deliverDownward, legState, sweepGates, teleportGates, trackDownward } from './relayleg.mjs';

async function main() {
  const dir = parseArgs()['call-dir'];
  const m = readJson(`${dir}/manifest.json`);
  const T = m.relay.teleport;
  const S = m.relay.sweep;
  assert(T || S, `${dir} is neither a teleport nor a sweep build (no relay.teleport or relay.sweep in its manifest)`);
  const f = m.relay.follow_up;
  const run = { variant: 'B', heads: m.heads, relay_call: m.relay.call_hash, started: new Date().toISOString(), checks: [] };
  const check = (name, ok, detail = '') => run.checks.push({ name, result: ok ? 'PASS' : 'FAIL', detail });
  const t0 = Date.now();
  const forks = await startForks(m.heads);
  const { ahApi: api, relayApi } = forks;
  try {
    const ah = new Driver('asset_hub', api, forks.ah.chain, (await api.query.parachainSystem.lastRelayChainBlockNumber()).toNumber());
    const relay = new Driver('relay', relayApi, forks.relay.chain, null);
    const send = xcmToRelay(api, readFileSync(`${dir}/relay-call.hex`, 'utf8').trim());
    const xcmHash = readJson(`${dir}/hashes.json`).xcm_send.hash;
    check('the XCM sent is the one inside C (hashes.json xcm_send)', blake2AsHex(send.method.toU8a(), 256) === xcmHash, xcmHash);
    const before = await relayState(relayApi, m.heads.relay.hash);
    const sent = await ah.run('Root sends the relay call', [{ origin: { system: 'Root' }, call: send }]);
    const disp = sent.events.find((e) => e.event === 'Scheduler.Dispatched');
    check('Asset Hub: Root task dispatched Ok and PolkadotXcm.Sent', !!disp && !disp.error && sent.events.some((e) => e.event === 'PolkadotXcm.Sent'), disp?.error ?? '');
    await new Promise((r) => setTimeout(r, 3000));   // the UMP subscription hands the message to the relay pool
    const rb = await relay.block('relay: UMP from Asset Hub');
    const after = await relayState(relayApi, rb.hash);
    const leg = await legState(relayApi, rb.hash, f.call_hex);
    const processed = rb.events.filter((e) => e.event === 'MessageQueue.Processed');
    const task = leg.tasks[0];
    check('relay: upward message processed with success', processed.length > 0 && processed.every((e) => e.data[3] === true), JSON.stringify(processed.map((e) => e.data)));
    check('relay: 2040 HRMP indexes empty', after.ingress.length === 0 && after.egress.length === 0, `ingress ${before.ingress.length}->${after.ingress.length}, egress ${before.egress.length}->${after.egress.length}`);
    check('relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding',
      after.registrar === null && rb.events.some((e) => e.event === 'Registrar.Deregistered') && after.lifecycle === 'OffboardingParathread', JSON.stringify(after.lifecycle));
    check(`relay: Registrar.PendingRefunds(2040) records the manager and ${m.relay.deposit} DOT (stale until the clean-up)`,
      leg.pending_refund?.manager === ACCOUNTS.manager && BigInt(leg.pending_refund?.deposit ?? -1) === BigInt(m.relay.deposit_planck), JSON.stringify(leg.pending_refund));
    check(`relay: one clean-up task, named ${f.task_name.slice(0, 10)}…, at relay ${rb.number + f.after + 1}, ${f.retries} retries every ${f.retry_period} blocks`,
      leg.tasks.length === 1 && task.when === rb.number + f.after + 1 && task.task.maybeId === f.task_name && task.retry?.totalRetries === f.retries && task.retry?.period === f.retry_period,
      JSON.stringify(leg.tasks.map((t) => [t.when, t.retry])));
    const dmp = await deliverDownward(ah, relayApi, rb);
    for (let k = 0; k < 2 && !dmp.multisig_after; k++) await trackDownward(api, dmp, await ah.block('follow-up'));
    const legIn = { events: rb.events, balances: rb.events.filter((e) => e.event.startsWith('Balances.')), before, after, dmp };
    const g = T ? teleportGates(m, legIn) : sweepGates(m, legIn);
    for (const [name, ok, detail] of [...g.relay, ...g.assetHub]) check(name, ok, detail);
    Object.assign(run, { relay_before: before, relay_after: after, relay_leg: leg, teleport: dmp, events: { asset_hub_send: sent.events, relay: rb.events },
      ah_blocks: ah.blocks, relay_blocks: relay.blocks, ump: forks.ump, seconds: (Date.now() - t0) / 1000 });
  } catch (e) {
    check('relay-leg smoke completed', false, String(e?.stack ?? e).slice(0, 600));
  } finally {
    run.finished = new Date().toISOString();
    await stopForks(forks);
    const passed = run.checks.filter((c) => c.result === 'PASS').length;
    const d = run.teleport;
    const P = S;
    const lines = ['<!-- Copyright (C) 2026 The Polkadex Authors. -->', `# Variant B (relay DOT ${T ? 'teleported' : 'swept'} to the multisig on Asset Hub): relay leg smoke`, '',
      `Forks: Asset Hub #${m.heads.asset_hub.number}, relay #${m.heads.relay.number}. A Root task on Asset Hub sent the build's relay call (relay-call.hex, ${m.relay.call_hash}, ${m.relay.call_hex_len} bytes) in the referendum call's XCM envelope; the relay ran it, and the downward messages it queued for Asset Hub went into the next Asset Hub block.`, '',
      `Checks: ${passed}/${run.checks.length}.`, '', ...run.checks.map((c) => `- ${c.result}: ${c.name}${c.detail ? ` (${c.detail.slice(0, 400)})` : ''}`), '',
      T ? `From the build's dry runs: the para account teleports ${T.para_account.teleported} DOT and keeps ${T.para_account.keeps} DOT; the manager teleports ${T.manager.teleported} DOT and keeps ${T.manager.keeps} DOT; fees ${T.fees_total} DOT (relay delivery ${T.fees.relay_delivery.join(' + ')}, Asset Hub execution ${T.fees.asset_hub_execution.join(' + ')}); the multisig receives ${T.expected_multisig_asset_hub} DOT on Asset Hub.`
        : `From the build's dry runs: the manager's DOT joins the para account, which sweeps ${P.withdrawn_dot} DOT in one teleport; fees ${P.fees_total_dot} DOT (relay delivery ${P.relay_delivery_fee_dot}, taken out of the swept DOT, and Asset Hub execution ${P.asset_hub_fee_dot}); the multisig receives ${P.to_multisig_dot} DOT on Asset Hub and both relay accounts are reaped.`,
      d?.multisig_after ? `On the forks the multisig's Asset Hub DOT went from ${BigInt(d.multisig_before)} to ${BigInt(d.multisig_after.free)} planck (Asset Hub #${d.multisig_after.block}).` : 'On the forks the messages were not all processed.', ''];
    writeOut(`${dir}/variant-b/run.json`, json(run));
    writeOut(`${dir}/variant-b/report.md`, lines.join('\n'));
    console.log(`variant B: ${passed}/${run.checks.length} checks`);
    process.exitCode = passed === run.checks.length ? 0 : 2;
  }
}

main().then(() => process.exit(process.exitCode ?? 0)).catch((e) => { console.error(e); process.exit(1); });
