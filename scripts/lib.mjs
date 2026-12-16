// Copyright (C) 2026 The Polkadex Authors.
// Shared constants and helpers for the para 2040 referendum build and its fork rehearsals.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ApiPromise, WsProvider } from '@polkadot/api';
import { bnToU8a, stringToU8a, stringUpperFirst, u8aConcat, u8aToHex } from '@polkadot/util';
import { decodeAddress, encodeAddress } from '@polkadot/util-crypto';

export const ENDPOINTS = {
  ah: ['wss://polkadot-asset-hub-rpc.polkadot.io', 'wss://asset-hub-polkadot-rpc.dwellir.com',
    'wss://sys.ibp.network/asset-hub-polkadot', 'wss://asset-hub-polkadot.dotters.network'],
  relay: ['wss://rpc.polkadot.io', 'wss://polkadot-rpc.dwellir.com', 'wss://rpc.ibp.network/polkadot',
    'wss://polkadot.dotters.network'],
  collectives: ['wss://polkadot-collectives-rpc.polkadot.io', 'wss://collectives-polkadot-rpc.dwellir.com',
    'wss://sys.ibp.network/collectives-polkadot', 'wss://collectives-polkadot.dotters.network'],
};
export const PARA = 2040;
export const ACCOUNTS = {
  sibling: '13cKp89VtmJboAps452NZLkp49hjFVFUS24D7J9NP6v4gdaN',
  paraAccount: '13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne',
  manager: '12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ',
  multisig: '12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK',
  multisigPolkadex: 'esnWuNms23X3Kf2yMxzXfqsUsTQPSmPmr9aquTxQJkSK4gnko',
  neverPay: 'esrSTmnMFsSBktr9Fn1UkXHh6vDC8DtMDZZkkCNbNpV8e9n5j',
};
// The Council multisig is 3 of these five keys (pallet-multisig, createKeyMulti of the sorted keys); build.mjs checks
// that they give ACCOUNTS.multisig.
export const COUNCIL = { threshold: 3, signers: ['1MzYc5MyfvS8bD7L21ekQw1az2TvwvgwLkJYYunXPHS2mki',
  '12CPY3Sx3uns36CiqVCucC3QWtS5vogUrbbYRwbWRY5J1Sjq', '133RTP9HvRbACXgC6vVYajtYo2BE91Wa1Mec9ZyE2rw28PVa',
  '13WWvUDQEUQRGk3yPTeeXAmkjVZqZasb24fC9Sac5PaPHQmi', '14SmzqdZFnYRttwGrGYLXsgJ574LtYMA4uvTTRwv76e1PqAv'] };
// Why no claim of ACCOUNTS.neverPay is paid: the exclusion reason in the manifest and the texts.
export const NEVER_PAY_REASON = 'never paid: its DOT was blocked in August 2026 after Council motion 133';
// Payout order on Asset Hub: [symbol, asset id] with null for native DOT.
export const ASSETS = [['DOT', null], ['USDT', 1984], ['USDC', 1337], ['DED', 30], ['PINK', 23]];
export const ASSET_ID = Object.fromEntries(ASSETS);
// The Fellowship's voice on Collectives, as Asset Hub's WhitelistOrigin (IsFellowshipVoice) expects it.
export const FELLOWSHIP_ORIGIN = { PolkadotXcm: { Xcm: { parents: 1, interior: { X2: [{ Parachain: 1001 }, { Plurality: { id: 'Technical', part: 'Voice' } }] } } } };

export const hex = (address) => u8aToHex(decodeAddress(address));
export const ss58 = (pubkey, prefix = 0) => encodeAddress(pubkey, prefix);
// "sibl"/"para" + para id (u32 little endian), zero padded to 32 bytes.
export const sovereign = (tag, para = PARA) =>
  u8aToHex(u8aConcat(stringToU8a(tag), bnToU8a(para, { bitLength: 32, isLe: true }), new Uint8Array(24)));

export function assert(ok, message) {
  if (!ok) throw new Error(`assertion failed: ${message}`);
}

// --key value, --key=value and bare --flag arguments; anything else is positional (_).
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const m = argv[i].match(/^--([^=]+)(?:=(.*))?$/);
    if (!m) out._.push(argv[i]);
    else out[m[1]] = m[2] ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : true);
  }
  return out;
}

export async function connect(endpoints, timeout = 600_000) {
  const provider = new WsProvider(endpoints, 2500, {}, timeout);
  return ApiPromise.create({ provider, noInitWarn: true });
}

// JSON with bigints as decimal strings.
export const json = (v) => JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x), 1) + '\n';
export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

export function writeOut(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// Integer units <-> decimal strings, exact.
export function units(amount, dec) {
  const neg = amount < 0n;
  const s = (neg ? -amount : amount).toString().padStart(dec + 1, '0');
  return (neg ? '-' : '') + (dec ? `${s.slice(0, -dec)}.${s.slice(-dec)}` : s);
}
export function parseUnits(text, dec) {
  const [i, f = ''] = text.split('.');
  assert(f.length <= dec || /^0*$/.test(f.slice(dec)), `${text} has more than ${dec} decimals`);
  return BigInt(i + f.padEnd(dec, '0').slice(0, dec));
}

// Declared weight of a call (TransactionPaymentCallApi_query_call_info) at the API's block.
export async function callWeight(apiAt, tx) {
  const call = tx.method ?? tx;
  const info = await apiAt.call.transactionPaymentCallApi.queryCallInfo(call, call.encodedLength);
  return { refTime: info.weight.refTime.toBigInt(), proofSize: info.weight.proofSize.toBigInt() };
}
// a as a percentage of b, rounded half up to two decimals.
export const pct = (a, b) => Number((BigInt(a) * 20000n + BigInt(b)) / (2n * BigInt(b))) / 100;
export const weightPct = (w, max) => ({ refTime: pct(w.refTime, max.refTime), proofSize: pct(w.proofSize, max.proofSize) });

// Asset Hub Root -> relay: the relay call runs as Superuser, unpaid (XCM v5, which both chains accept).
export function xcmToRelay(api, relayCallHex) {
  return api.tx.polkadotXcm.send({ V5: { parents: 1, interior: 'Here' } }, {
    V5: [{ UnpaidExecution: { weightLimit: 'Unlimited', checkOrigin: null } },
      { Transact: { originKind: 'Superuser', fallbackMaxWeight: null, call: { encoded: relayCallHex } } }],
  });
}

// Queries a storage map for many keys, in chunks, at the API's block; results keep the key order.
export async function multi(entry, keys, size = 200) {
  const out = [];
  for (let i = 0; i < keys.length; i += size) out.push(...(await entry.multi(keys.slice(i, i + size))));
  return out;
}

// Raw [key, value] pair for dev_setStorage, SCALE-encoded with the storage item's own value type.
export function storageEntry(api, item, keyArgs, value) {
  const { type } = item.creator.meta;
  const valueType = api.registry.createLookupType(type.isPlain ? type.asPlain : type.asMap.value);
  return [item.key(...keyArgs), value === null ? null : u8aToHex(api.createType(valueType, value).toU8a())];
}

// Names a DispatchError, or the error inside a DispatchResult, as Pallet.Error, Token.Frozen, BadOrigin and so on.
export function errorName(api, value) {
  const e = value?.isErr ? value.asErr : value;
  if (typeof e?.isModule !== 'boolean') return null;
  if (e.isModule) {
    const m = api.registry.findMetaError(e.asModule);
    return `${stringUpperFirst(m.section)}.${m.name}`;
  }
  return e.value?.type ? `${e.type}.${e.value.type}` : e.type;
}

// Every event of one block as plain JSON; a failed result inside an event is named in its `error` field.
export async function blockEvents(api, hash, number) {
  const records = await (await api.at(hash)).query.system.events();
  return records.map(({ phase, event }) => {
    const errors = event.data.map((v) => errorName(api, v)).filter(Boolean);
    const out = { block: number, phase: phase.toJSON(), event: `${stringUpperFirst(event.section)}.${event.method}`, data: event.data.toJSON() };
    return errors.length ? { ...out, error: errors.join('; ') } : out;
  });
}

// chopsticks mock-signature-host: a signature of 0xdeadbeef then 0xcd passes every signature check.
export const MOCK_SIGNATURE = Uint8Array.from({ length: 64 }, (_, i) => [0xde, 0xad, 0xbe, 0xef][i] ?? 0xcd);
