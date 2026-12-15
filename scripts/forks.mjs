// Copyright (C) 2026 The Polkadex Authors.
// Chopsticks forks of Asset Hub and the relay for the para 2040 rehearsals, and a block driver for each chain.
import { BuildBlockMode, compactHex, setStorage, setupWithServer } from '@acala-network/chopsticks';
import { hexToU8a, u8aToHex } from '@polkadot/util';
import { blake2AsHex } from '@polkadot/util-crypto';
import { ACCOUNTS, ENDPOINTS, MOCK_SIGNATURE, PARA, assert, blockEvents, connect, storageEntry } from './lib.mjs';

const PORTS = { relay: 8810, ah: 8811 };
export const KEEP = /^(Scheduler|Whitelist|Referenda|Utility|Preimage|PolkadotXcm|XcmPallet|ParachainSystem|MessageQueue|XcmpQueue|Registrar|Hrmp|System\.ExtrinsicFailed)/;
export const log = (...m) => console.log(new Date().toISOString(), ...m);

// In-process forks at the given heads (Manual block building, mock signatures), with Asset Hub's upward messages wired
// to the relay. Returns the chopsticks contexts, an API client for each fork and the list of upward messages seen.
export async function startForks(heads) {
  const common = { host: '127.0.0.1', 'mock-signature-host': true, 'build-block-mode': BuildBlockMode.Manual,
    'runtime-log-level': 0, 'allow-unresolved-imports': true, 'rpc-timeout': 180_000 };
  const ah = await setupWithServer({ ...common, endpoint: ENDPOINTS.ah, block: heads.asset_hub.hash, db: 'cache/ah.sqlite', port: PORTS.ah });
  const relay = await setupWithServer({ ...common, endpoint: ENDPOINTS.relay, block: heads.relay.hash, db: 'cache/relay.sqlite', port: PORTS.relay });
  const ump = await connectUp(ah.chain, relay.chain);
  const [ahApi, relayApi] = await Promise.all([connect(`ws://127.0.0.1:${PORTS.ah}`), connect(`ws://127.0.0.1:${PORTS.relay}`)]);
  const [ahHead, relayHead] = await Promise.all([ahApi.rpc.chain.getHeader(), relayApi.rpc.chain.getHeader()]);
  assert(ahHead.hash.toHex() === heads.asset_hub.hash && relayHead.hash.toHex() === heads.relay.hash, 'forks at the manifest heads');
  return { ah, relay, ahApi, relayApi, ump };
}

export async function stopForks(forks) {
  await Promise.allSettled([forks.ahApi.disconnect(), forks.relayApi.disconnect()]);
  await Promise.allSettled([forks.ah.close(), forks.relay.close()]);
}

// Upward messages only (chopsticks' own xcm wiring reads the relay's old unpaged DMP storage and fails):
// each new Asset Hub head's XCM upward messages go to the relay's pool for its next block.
async function connectUp(ahChain, relayChain, paraId = 1000) {
  const seen = [];
  const key = compactHex((await ahChain.head.meta).query.parachainSystem.upwardMessages());
  await ahChain.headState.subscribeStorage([key], async (head, pairs) => {
    if (!pairs[0][1]) return;
    const msgs = (await relayChain.head.meta).registry.createType('Vec<Bytes>', hexToU8a(pairs[0][1])).toArray();
    const sep = msgs.findIndex((x) => x.length === 0);
    const xcm = (sep === -1 ? msgs : msgs.slice(0, sep)).map((x) => x.toHex());
    if (!xcm.length) return;
    seen.push({ ah_block: head.number, messages: xcm.map((x) => ({ len: (x.length - 2) / 2, hex: x })) });
    relayChain.submitUpwardMessages(paraId, xcm);
  });
  return seen;
}

// Builds blocks one at a time. On Asset Hub each block gets the next relay parent number, so the scheduler (which runs
// on relay block numbers) services one relay number per block. The live chain now makes about three blocks per relay
// number and services each number's agenda in the first block that sees it: the order in which tasks run is the same,
// only the number of blocks between them differs.
export class Driver {
  constructor(name, api, chain, now) { Object.assign(this, { name, api, chain, now, blocks: [] }); }
  async block(label, params = {}) {
    const now = this.now;
    const b = await this.chain.newBlock(this.now === null ? params : { ...params, relayParentNumber: now + 1 });
    if (this.now !== null) this.now = now + 1;
    const events = await blockEvents(this.api, b.hash, b.number);
    this.blocks.push({ label, number: b.number, hash: b.hash, now, counts: tally(events), events: events.filter((e) => KEEP.test(e.event)) });
    return { number: b.number, hash: b.hash, now, events };
  }
  async set(entries) {
    await setStorage(this.chain, entries.map(([item, keys, value]) => storageEntry(this.api, item, keys, value)));
  }
  // Appends calls with their origins to the agenda of relay block `when`. A call over the scheduler's 128-byte Inline
  // bound goes in as a Lookup, with its preimage put in storage as requested.
  async schedule(when, calls) {
    const { api } = this;
    const agenda = (await api.query.scheduler.agenda(when)).toJSON();
    const preimages = [];
    const add = calls.map(({ origin, call }) => {
      const bytes = call.method.toU8a();
      if (bytes.length <= 128) return { maybeId: null, priority: 0, call: { Inline: u8aToHex(bytes) }, maybePeriodic: null, origin };
      const hash = blake2AsHex(bytes, 256);
      preimages.push([api.query.preimage.preimageFor, [[hash, bytes.length]], u8aToHex(bytes)],
        [api.query.preimage.requestStatusFor, [hash], { Requested: { maybeTicket: null, count: 1, maybeLen: bytes.length } }]);
      return { maybeId: null, priority: 0, call: { Lookup: { hash, len: bytes.length } }, maybePeriodic: null, origin };
    });
    await this.set([...preimages, [api.query.scheduler.agenda, [when], [...agenda, ...add]]]);
    return agenda.length;
  }
  // Runs calls through the scheduler in the next serviced relay number; returns that block.
  async run(label, calls) {
    const when = this.now + 1;
    const first = await this.schedule(when, calls);
    await this.block(`${label} (wait)`);
    const b = await this.block(label);
    assert(b.now === when, `${label}: serviced ${b.now}, expected ${when}`);
    return { ...b, first };
  }
}

// Mock-signs each [signer, tx] into the pool, builds one block, and returns each extrinsic's outcome.
// Every extrinsic must succeed unless allowFail is set.
export async function signed(drv, label, txs, allowFail = false) {
  const { api } = drv;
  const nonces = {};
  for (const [who, tx] of txs) {
    nonces[who] ??= (await api.query.system.account(who)).nonce.toNumber();
    tx.signFake(who, { nonce: nonces[who]++, genesisHash: api.genesisHash, blockHash: api.genesisHash, runtimeVersion: api.runtimeVersion });
    tx.signature.set(MOCK_SIGNATURE);
    await api.rpc.author.submitExtrinsic(tx);
  }
  const b = await drv.block(label);
  const { block } = await api.rpc.chain.getBlock(b.hash);
  const results = block.extrinsics.map((x, i) => [x, i]).filter(([x]) => x.isSigned).map(([x, i]) => {
    const evs = b.events.filter((e) => e.phase?.applyExtrinsic === i);
    const done = evs.find((e) => /^System\.Extrinsic(Success|Failed)$/.test(e.event));
    return { call: `${x.method.section}.${x.method.method}`, ok: done?.event === 'System.ExtrinsicSuccess', error: done?.error ?? null, events: evs };
  });
  assert(results.length === txs.length && (allowFail || results.every((r) => r.ok)), `${label}: ${JSON.stringify(results.map((r) => [r.call, r.ok, r.error]))}`);
  return { ...b, results };
}

function tally(events) {
  const out = {};
  for (const e of events) out[e.event] = (out[e.event] ?? 0) + 1;
  return out;
}

// What the relay leg changes: 2040's HRMP indexes, registration and lifecycle, and the three relay accounts.
export async function relayState(api, hash) {
  const at = await api.at(hash);
  const acct = async (a) => (await at.query.system.account(a)).toJSON();
  return {
    ingress: (await at.query.hrmp.hrmpIngressChannelsIndex(PARA)).toJSON(), egress: (await at.query.hrmp.hrmpEgressChannelsIndex(PARA)).toJSON(),
    registrar: (await at.query.registrar.paras(PARA)).toJSON(), lifecycle: (await at.query.paras.paraLifecycles(PARA)).toJSON(),
    para_account: await acct(ACCOUNTS.paraAccount), manager: await acct(ACCOUNTS.manager), multisig: await acct(ACCOUNTS.multisig),
  };
}
