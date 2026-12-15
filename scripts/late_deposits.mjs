// Copyright (C) 2026 The Polkadex Authors.
// Checks out/late-deposits.json, an input of snapshot_pdex.py, against the relay. Read-only.
// Usage: node late_deposits.mjs --relay-block 0x.. [--file out/late-deposits.json]
// The DOT that accounts sent to para 2040 from the relay after its last block never reached 2040: each transfer is still
// a message in the relay's queue of downward messages for 2040. This reads that queue at the relay block given (the
// build head), decodes every message, and matches each transfer (its relay block, the DOT, the beneficiary's 32 bytes)
// with exactly one row of the file, and each row with exactly one transfer. For each transfer it also reads, at the
// relay block it was sent in, the block's time and the account whose DOT went to 2040's account there (Balances.Transfer
// to the para account of that amount), and checks them against the row's utc and from. The file's identities are not
// checked. Exits 2 when anything differs.
import { encodeAddress } from '@polkadot/util-crypto';
import { ACCOUNTS, ENDPOINTS, PARA, connect, parseArgs, readJson, units } from './lib.mjs';

// Every value under a key, anywhere in a decoded message.
function walk(o, key, out = []) {
  if (Array.isArray(o)) o.forEach((v) => walk(v, key, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === key) out.push(v); walk(v, key, out); }
  return out;
}

async function queue(at) {
  if (at.query.dmp.downwardMessageQueuePages) {
    const pages = await at.query.dmp.downwardMessageQueuePages.entries(PARA);
    return pages.sort((a, b) => a[0].args[1].toNumber() - b[0].args[1].toNumber()).flatMap(([, v]) => {
      const x = v.unwrapOr ? v.unwrapOr(null) : v;
      return x === null ? [] : x.sentAt !== undefined ? [x] : [...x];   // one message per page on spec 2007001
    });
  }
  return [...(await at.query.dmp.downwardMessageQueues(PARA))];
}

async function main() {
  const args = parseArgs();
  const file = args.file ?? 'out/late-deposits.json';
  const rows = readJson(file).rows;
  const api = await connect(ENDPOINTS.relay);
  const problems = [];
  try {
    const at = await api.at(args['relay-block']);
    const msgs = await queue(at);
    const transfers = [];
    for (const m of msgs) {
      const xcm = api.createType('XcmVersionedXcm', m.msg.toU8a(true)).toJSON();
      const ver = Object.keys(xcm)[0];
      const names = (Array.isArray(xcm[ver]) ? xcm[ver] : []).map((x) => Object.keys(x)[0]);
      if (!names.includes('reserveAssetDeposited') && !names.includes('receiveTeleportedAsset')) continue;
      const amount = BigInt(walk(xcm, 'fungible')[0]);
      const ids = walk(xcm, 'id').filter((x) => typeof x === 'string' && x.length === 66);
      if (ids.length !== 1) problems.push(`a transfer sent at relay #${m.sentAt} names ${ids.length} accounts`);
      transfers.push({ relay_block: m.sentAt.toNumber(), dot: units(amount, 10), beneficiary: encodeAddress(ids[0], 0), amount });
    }
    console.log(`relay queue for ${PARA} at ${args['relay-block']}: ${msgs.length} messages, ${transfers.length} transfers; file rows: ${rows.length}`);
    const used = new Set();
    for (const r of rows) {
      const k = transfers.findIndex((t, i) => !used.has(i) && t.relay_block === r.relay_block && t.beneficiary === r.beneficiary && t.dot === r.dot);
      if (k < 0) { problems.push(`row without a queued transfer: ${JSON.stringify(r)}`); continue; }
      used.add(k);
      // The sending block: its time, and the account whose transfer to 2040's account carried the DOT.
      const hash = await api.rpc.chain.getBlockHash(r.relay_block);
      const blockAt = await api.at(hash);
      const utc = new Date((await blockAt.query.timestamp.now()).toNumber()).toISOString().replace('T', ' ').slice(0, 19);
      const from = (await blockAt.query.system.events())
        .filter(({ event: e }) => e.section === 'balances' && e.method === 'Transfer' && e.data[1].toString() === ACCOUNTS.paraAccount
          && e.data[2].toBigInt() === transfers[k].amount)
        .map(({ event: e }) => e.data[0].toString());
      const ok = utc === r.utc && from.length === 1 && from[0] === r.from;
      console.log(`  ${ok ? 'ok' : 'DIFFERS'}: relay #${r.relay_block} ${r.utc} ${r.dot} DOT to ${r.beneficiary} from ${r.from}${ok ? '' : ` (chain: ${utc}, from ${from.join('/') || 'none'})`}`);
      if (!ok) problems.push(`row of relay #${r.relay_block}: utc or from differ`);
    }
    transfers.forEach((t, i) => { if (!used.has(i)) problems.push(`queued transfer not in the file: relay #${t.relay_block} ${t.dot} DOT to ${t.beneficiary}`); });
    const total = units(transfers.reduce((s, t) => s + t.amount, 0n), 10);
    console.log(problems.length ? `late deposits: ${problems.length} PROBLEMS\n  ${problems.join('\n  ')}`
      : `late deposits: every row matches one queued transfer and every queued transfer one row (${rows.length}, ${total} DOT)`);
  } finally {
    await api.disconnect();
  }
  process.exit(problems.length ? 2 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
