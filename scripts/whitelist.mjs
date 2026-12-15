// Copyright (C) 2026 The Polkadex Authors.
// The Fellowship's step on the Collectives chain, and two dry runs of it. Nothing is signed or submitted.
// Usage: node whitelist.mjs --call-dir out/call-<block> [--collectives-block 0x..]
// The call is polkadot_xcm.send to Asset Hub (para 1000) of an XCM with UnpaidExecution and a Transact (origin kind Xcm)
// of whitelist.whitelist_call(C's hash), the call a Fellowship referendum on Collectives dispatches. Dry-run on
// Collectives as the Fellows origin (DryRunApi.dry_run_call), it must send exactly one message, to Asset Hub. That
// message, dry-run on Asset Hub at the build head as coming from Collectives (DryRunApi.dry_run_xcm), must whitelist C.
// Writes <call-dir>/collectives-whitelist.json; exits 2 when a check fails.
import { blake2AsHex } from '@polkadot/util-crypto';
import { ENDPOINTS, connect, json, parseArgs, readJson, writeOut } from './lib.mjs';

const AH_PARA = 1000;
const COLLECTIVES_PARA = 1001;
const ahDest = { V5: { parents: 1, interior: { X1: [{ Parachain: AH_PARA }] } } };
const fromCollectives = { V5: { parents: 1, interior: { X1: [{ Parachain: COLLECTIVES_PARA }] } } };

// The runtime's OriginCaller variant that carries the Fellowship's Fellows origin on Collectives
// (pallet_fellowship_origins), typed as DryRunApi.dry_run_call takes it.
function fellowsOrigin(api) {
  const type = api.call.dryRunApi.dryRunCall.meta.params[0].type.toString();
  for (const k of api.registry.createType(type).defKeys.filter((x) => !x.startsWith('__Unused'))) {
    try {
      const o = api.registry.createType(type, { [k]: 'Fellows' });
      if (/"fellows"/i.test(JSON.stringify(o.toJSON()))) return { type, variant: k, value: { [k]: 'Fellows' }, hex: o.toHex() };
    } catch { /* not this variant */ }
  }
  throw new Error(`no ${type} variant with a Fellows origin on Collectives`);
}

const names = (events) => events.map((e) => `${e.section}.${e.method}`);

async function main() {
  const args = parseArgs();
  const dir = args['call-dir'];
  const m = readJson(`${dir}/manifest.json`);
  const hs = readJson(`${dir}/hashes.json`);
  const wrap = readJson(`${dir}/wrappers.json`);
  const out = { purpose: 'the Fellowship\'s call on Collectives that whitelists C on Asset Hub, with a dry run on each chain; nothing signed or submitted', checks: [] };
  const check = (name, ok, detail = '') => out.checks.push({ name, result: ok ? 'PASS' : 'FAIL', detail: String(detail).slice(0, 600) });
  const col = await connect(ENDPOINTS.collectives);
  const ah = await connect(ENDPOINTS.ah);
  try {
    // whitelist.whitelist_call(C) exactly as the build encoded it for Asset Hub (wrappers.json, hashes.json).
    const wl = wrap.whitelisted.fellowship_whitelist_call;
    check('whitelist.whitelist_call(C) is the one in hashes.json', blake2AsHex(wl.hex, 256) === hs.whitelisted_caller.fellowship_whitelist_call.hash
      && wl.hash === hs.whitelisted_caller.fellowship_whitelist_call.hash, wl.hash);
    const decoded = ah.registry.createType('Call', wl.hex);
    check('it decodes on Asset Hub as whitelist.whitelist_call of C\'s hash', `${decoded.section}.${decoded.method}` === 'whitelist.whitelistCall'
      && decoded.args[0].toHex() === m.call.hash, `${decoded.section}.${decoded.method}(${decoded.args[0].toHex()})`);

    // The Collectives call, built with Collectives' metadata at the head read.
    const colHash = args['collectives-block'] ?? (await col.rpc.chain.getFinalizedHead()).toHex();
    const colAt = await col.at(colHash);
    const colNumber = (await col.rpc.chain.getHeader(colHash)).number.toNumber();
    out.collectives = { number: colNumber, hash: colHash, spec: colAt.runtimeVersion.specVersion.toNumber() };
    const message = { V5: [{ UnpaidExecution: { weightLimit: 'Unlimited', checkOrigin: null } },
      { Transact: { originKind: 'Xcm', fallbackMaxWeight: null, call: { encoded: wl.hex } } }] };
    const send = col.tx.polkadotXcm.send(ahDest, message);
    out.call = { call: 'polkadot_xcm.send(Asset Hub, [UnpaidExecution, Transact(origin kind Xcm, whitelist.whitelist_call(C))])',
      hex: send.method.toHex(), hash: blake2AsHex(send.method.toU8a(), 256), len: send.method.encodedLength };
    const origin = fellowsOrigin(col);
    out.origin = origin;
    const dry = col.call.dryRunApi.dryRunCall.meta.params.length > 2
      ? await colAt.call.dryRunApi.dryRunCall(origin.value, send, 5) : await colAt.call.dryRunApi.dryRunCall(origin.value, send);
    check('Collectives: the dry run answers', dry.isOk, dry.toString());
    if (!dry.isOk) return;
    const effects = dry.asOk;
    check('Collectives: the call executes as the Fellows origin', effects.executionResult.isOk, effects.executionResult.toString());
    const sent = effects.forwardedXcms.toArray().map(([dest, msgs]) => ({ dest: dest.toJSON(), messages: msgs.toArray().map((x) => x.toHex()) }));
    out.collectives_dry_run = { events: names(effects.emittedEvents), forwarded: sent };
    const toAh = sent.filter((x) => JSON.stringify(x.dest).includes(`"parachain":${AH_PARA}`));
    check('Collectives: exactly one message, to Asset Hub', sent.length === 1 && toAh.length === 1 && toAh[0].messages.length === 1, JSON.stringify(sent.map((x) => x.dest)));
    if (toAh.length !== 1 || toAh[0].messages.length !== 1) return;

    // That message on Asset Hub at the build head, as coming from Collectives.
    const ahAt = await ah.at(m.heads.asset_hub.hash);
    out.asset_hub = { number: m.heads.asset_hub.number, hash: m.heads.asset_hub.hash };
    const xcm = ah.registry.createType('XcmVersionedXcm', toAh[0].messages[0]);
    out.asset_hub_message = { hex: xcm.toHex(), json: xcm.toJSON() };
    const r = await ahAt.call.dryRunApi.dryRunXcm(fromCollectives, xcm);
    check('Asset Hub: the dry run answers', r.isOk, r.toString());
    if (!r.isOk) return;
    const ev = r.asOk.emittedEvents;
    out.asset_hub_dry_run = { outcome: r.asOk.executionResult.toJSON(), events: names(ev) };
    check('Asset Hub: the message executes completely', r.asOk.executionResult.isComplete, r.asOk.executionResult.toString());
    const listed = ev.filter((e) => e.section === 'whitelist' && e.method === 'CallWhitelisted').map((e) => e.data[0].toHex());
    check('Asset Hub: Whitelist.CallWhitelisted with C\'s hash', listed.length === 1 && listed[0] === m.call.hash, listed.join(' ') || 'no CallWhitelisted');
  } catch (e) {
    check('the run completed', false, e.stack ?? e);
  } finally {
    const failed = out.checks.filter((c) => c.result === 'FAIL');
    out.ok = out.checks.length > 0 && failed.length === 0;
    out.detail = failed.map((c) => `${c.name}: ${c.detail}`).join('; ');
    writeOut(`${dir}/collectives-whitelist.json`, json(out));
    console.log(`collectives whitelist: ${out.call ? `${out.call.hash} (${out.call.len} bytes)` : 'no call'}; ${out.checks.filter((c) => c.result === 'PASS').length}/${out.checks.length} checks${out.ok ? '' : `, FAILED: ${out.detail}`}`);
    await Promise.all([col.disconnect(), ah.disconnect()]);
    process.exit(out.ok ? 0 : 2);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
