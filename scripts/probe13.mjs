// Copyright (C) 2026 The Polkadex Authors.
// Probe on a local relay fork at a relay head: node probe13.mjs <relay block hash>
// The relay leg with the deposit moved in the leg arrives by UMP; the clean-up runs early (must fail and be queued for
// a retry); two session changes offboard 2040; the retry runs. Then two branches from the block after the second
// session change, each followed by the clean-up's retry:
//   A. the manager signs registrar.deregister(2040) itself (mock signature): once as the account stands, once after a
//      1 DOT top-up by storage;
//   B. the manager takes on a new reserve after a 30 DOT top-up (proxy.add_proxy), to see what the clean-up's
//      unreserve does with it. Storage set on that block by branch A (its 1 DOT top-up) stays in branch B.
// Nothing leaves the fork.
import { BuildBlockMode, setupWithServer } from '@acala-network/chopsticks';
import { Driver } from './forks.mjs';
import { ACCOUNTS, ENDPOINTS, PARA, connect } from './lib.mjs';
import { followUpCall, followUpPhase, jumpTo, legState, relayLegCall } from './relayleg.mjs';

const head = process.argv[2];
const DEV_ALICE = '0xd43593c715fdd31c61141abd04a99fd6822c8558854ccde39a5684e7a56da27d';   // the well-known dev key, as a delegate on the fork
const t0 = Date.now();
const show = (label, x) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, label, JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
const ctx = await setupWithServer({ host: '127.0.0.1', 'mock-signature-host': true, 'build-block-mode': BuildBlockMode.Manual,
  'runtime-log-level': 0, 'allow-unresolved-imports': true, 'rpc-timeout': 180_000, endpoint: ENDPOINTS.relay,
  db: 'cache/relay.sqlite', block: head, port: 8812 });
const api = await connect('ws://127.0.0.1:8812');
const at = await api.at(head);
const deposit = (await at.query.registrar.paras(PARA)).unwrap().deposit.toBigInt();
const legs = { inbound: (await at.query.hrmp.hrmpIngressChannelsIndex(PARA)).length, outbound: (await at.query.hrmp.hrmpEgressChannelsIndex(PARA)).length, deposit };
const fuHex = followUpCall(api).method.toHex();
show('head', { head, deposit, legs, manager: (await at.query.system.account(ACCOUNTS.manager)).toJSON(), multisig: (await at.query.system.account(ACCOUNTS.multisig)).data.free.toString() });
const xcm = api.createType('XcmVersionedXcm', { V5: [{ UnpaidExecution: { weightLimit: 'Unlimited', checkOrigin: null } },
  { Transact: { originKind: 'Superuser', fallbackMaxWeight: null, call: { encoded: relayLegCall(api, legs).method.toHex() } } }] });
ctx.chain.submitUpwardMessages(1000, [xcm.toHex()]);
const drv = new Driver('relay', api, ctx.chain, null);
const rb = await drv.block('relay: UMP from Asset Hub');
const pick = (evs) => evs.filter((e) => /^(Scheduler|Registrar|Balances|Utility|Proxy)\./.test(e.event)).map((e) => [e.event, e.data, e.error ?? null]);
const state = (hash) => legState(api, hash, fuHex);
const leg = await state(rb.hash);
show('ump block', { number: rb.number, events: pick(rb.events), processed: rb.events.filter((e) => e.event === 'MessageQueue.Processed').map((e) => e.data) });
show('after the leg', { pending: leg.pending_refund, manager: leg.manager, multisig: leg.multisig.data.free, para_account: leg.para_account.data, tasks: leg.tasks.map((t) => [t.when, t.retry]) });
const out = {};
await followUpPhase(drv, rb.hash, fuHex, true, show, out);
show('early events', pick(out.early.events));
show('sessions', out.sessions.map((s) => ({ block: s.block, sessions: [s.session_before, s.session_after], seconds: s.seconds })));
show('clean-up events', pick(out.final.events));
show('clean-up after', { pending: out.final.after.pending_refund, tasks: out.final.after.tasks, lookup: out.final.after.lookup, manager: out.final.after.manager,
  multisig: [out.final.before.multisig.data.free, out.final.after.multisig.data.free], skipped: out.final.skipped });

// Mock-signed extrinsics from the manager, consecutive nonces.
const sig = new Uint8Array(64).fill(0xcd);
sig.set([0xde, 0xad, 0xbe, 0xef]);
const managerSigns = async (txs) => {
  const nonce = (await api.query.system.account(ACCOUNTS.manager)).nonce.toNumber();
  const res = [];
  for (const [k, tx] of txs.entries()) {
    tx.signFake(ACCOUNTS.manager, { nonce: nonce + k, genesisHash: api.genesisHash, runtimeVersion: api.runtimeVersion, blockHash: api.genesisHash });
    tx.signature.set(sig);
    try { res.push({ submitted: (await api.rpc.author.submitExtrinsic(tx)).toHex() }); } catch (e) { res.push({ rejected: e.message }); }
  }
  return res;
};
const topUp = async (planck) => {
  const acct = (await api.query.system.account(ACCOUNTS.manager)).toJSON();
  await drv.set([[api.query.system.account, [ACCOUNTS.manager], { ...acct, data: { ...acct.data, free: BigInt(acct.data.free) + planck } }]]);
};
const signedEvents = (b) => b.events.filter((e) => /^(Registrar|Balances|Proxy|System\.Extrinsic|TransactionPayment)/.test(e.event)).map((e) => [e.event, e.data, e.error ?? null]);

// Branch A: the manager clears the stale entry itself, then the clean-up runs.
await ctx.chain.setHead(await ctx.chain.getBlock(out.sessions[1].hash));
show('A: manager signs as the account stands', { account: (await api.query.system.account(ACCOUNTS.manager)).toJSON(), result: await managerSigns([api.tx.registrar.deregister(PARA)]) });
await topUp(10_000_000_000n);
const ra = await managerSigns([api.tx.registrar.deregister(PARA)]);
const ma = await drv.block('relay: manager deregisters');
const sa = await state(ma.hash);
show('A: manager signs after a 1 DOT top-up', { result: ra, block: ma.number, events: signedEvents(ma), pending: sa.pending_refund, manager: sa.manager.data, multisig: sa.multisig.data.free, tasks: sa.tasks.map((t) => t.when) });
const fa = await jumpTo(drv, sa.tasks[0].when, 'relay: clean-up after the manager', state);
show('A: clean-up after the manager', { events: pick(fa.events), pending: fa.after.pending_refund, tasks: fa.after.tasks, manager: fa.after.manager.data,
  multisig: [fa.before.multisig.data.free, fa.after.multisig.data.free], skipped: fa.skipped });

// Branch B: the manager takes on a new reserve before the clean-up runs.
await ctx.chain.setHead(await ctx.chain.getBlock(out.sessions[1].hash));
await topUp(300_000_000_000n);
const rbx = await managerSigns([api.tx.proxy.addProxy({ Id: DEV_ALICE }, 'Any', 0)]);
const mb = await drv.block('relay: manager adds a proxy');
const sb = await state(mb.hash);
show('B: manager adds a proxy after a 30 DOT top-up', { result: rbx, block: mb.number, events: signedEvents(mb), manager: sb.manager.data,
  proxies: (await api.query.proxy.proxies(ACCOUNTS.manager)).toJSON(), tasks: sb.tasks.map((t) => t.when) });
const fb = await jumpTo(drv, sb.tasks[0].when, 'relay: clean-up with a new reserve', state);
show('B: clean-up with a new reserve', { events: pick(fb.events), pending: fb.after.pending_refund, manager: [fb.before.manager.data, fb.after.manager.data],
  multisig: [fb.before.multisig.data.free, fb.after.multisig.data.free], proxies: (await api.query.proxy.proxies(ACCOUNTS.manager)).toJSON() });
await api.disconnect();
await ctx.close();
process.exit(0);
