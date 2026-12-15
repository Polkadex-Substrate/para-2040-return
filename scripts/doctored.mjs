// Copyright (C) 2026 The Polkadex Authors.
// The build on a doctored copy of a build's Polkadex snapshot, to check two exclusion rules on holdings the real
// snapshot does not have: the never-paid account given 1 unit of DOT (10^-12 DOT) and a swap pool account given 1 DOT
// on Polkadex. The build must run through, both must be exclusions with their reasons, no line may pay either, and the
// payout list, the parts and C must stay byte-identical to the real build's. snapshot_pdex.py records such holdings
// without stopping (the never_pay and swap_pools fields), so the doctored copy is what it would write.
// Usage: node doctored.mjs --call-dir out/call-<block>
// Builds into <call-dir>-doctored (outside the package) and writes <call-dir>/doctored/result.json and its snapshot;
// exits 2 when a check fails.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACCOUNTS, NEVER_PAY_REASON, hex, json, parseArgs, readJson, ss58, units, writeOut } from './lib.mjs';

const NEVER_PAY_UNITS = 1n;          // 10^-12 DOT on Polkadex
const POOL_UNITS = 10n ** 12n;       // 1 DOT on Polkadex
const POOL_PAIR = 'PDEX/DOT';

// One holder's DOT set to a balance in the snapshot, the supply and the recorded holdings kept consistent.
function setDot(snap, pubkey, balance) {
  const rows = snap.holders.DOT.filter((r) => r.pubkey !== pubkey);
  const before = BigInt(snap.holders.DOT.find((r) => r.pubkey === pubkey)?.balance ?? 0);
  rows.push({ pubkey, balance: String(balance), status: 'Liquid' });
  rows.sort((a, b) => (a.pubkey < b.pubkey ? -1 : a.pubkey > b.pubkey ? 1 : 0));
  snap.holders.DOT = rows;
  snap.assets.DOT.supply = String(BigInt(snap.assets.DOT.supply) + balance - before);
}

async function main() {
  const args = parseArgs();
  const dir = args['call-dir'];
  const here = dirname(fileURLToPath(import.meta.url));
  const m = readJson(`${dir}/manifest.json`);
  const snap = readJson(`${dir}/pdex-snapshot.json`);
  const np = hex(ACCOUNTS.neverPay);
  const pool = snap.swap_pools.pools.find((p) => p.pair === POOL_PAIR);
  const result = { purpose: 'R5: the never-paid account and a swap pool account given DOT on a doctored copy of the snapshot', checks: [] };
  const check = (name, ok, detail = '') => result.checks.push({ name, result: ok ? 'PASS' : 'FAIL', detail: String(detail).slice(0, 600) });
  try {
    if (!pool) throw new Error(`no ${POOL_PAIR} pool in the snapshot`);
    const poolAccount = pool.accounts[0];
    setDot(snap, np, NEVER_PAY_UNITS);
    setDot(snap, poolAccount, POOL_UNITS);
    snap.never_pay.holds.DOT = String(NEVER_PAY_UNITS);
    pool.holds = [...pool.holds.filter((x) => !(x.account === poolAccount && x.symbol === 'DOT')),
      { account: poolAccount, balance: String(POOL_UNITS), symbol: 'DOT' }];
    Object.assign(result, { never_pay: ss58(np), never_pay_dot: units(NEVER_PAY_UNITS, 12), pool_pair: POOL_PAIR,
      pool_account: ss58(poolAccount), pool_dot: units(POOL_UNITS, 12) });
    const doctored = `${dir}/doctored/pdex-snapshot.json`;
    writeOut(doctored, JSON.stringify(snap, null, 1) + '\n');
    const out = `${dir}-doctored`;
    let log;
    try {
      log = execFileSync(process.execPath, [`${here}/build.mjs`, '--snapshot', doctored, '--ah-block', m.heads.asset_hub.hash,
        '--relay-block', m.heads.relay.hash, '--out', out], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
      check('the build runs through on the doctored snapshot', true, log.trim().split('\n').at(-1));
    } catch (e) {
      check('the build runs through on the doctored snapshot', false, `${e.stdout ?? ''}${e.stderr ?? ''}`.trim().split('\n').slice(-3).join(' | '));
      return;
    }
    const dm = readJson(`${out}/manifest.json`);
    const ex = (pubkey) => dm.exclusions.filter((e) => e.pubkey === pubkey && e.asset === 'DOT' && e.kind === 'holder');
    const [npEx, poolEx] = [ex(np), ex(poolAccount)];
    check(`the never-paid account's 1 unit of DOT is an exclusion with its reason (${NEVER_PAY_REASON})`,
      npEx.length === 1 && npEx[0].reason === NEVER_PAY_REASON, JSON.stringify(npEx));
    check(`the ${POOL_PAIR} pool account's 1 DOT is an exclusion with the swap pool reason`,
      poolEx.length === 1 && poolEx[0].reason.startsWith('swap pool account'), JSON.stringify(poolEx));
    result.exclusions = [...npEx, ...poolEx];
    const lines = readFileSync(`${out}/list.csv`, 'utf8').split('\n').filter((l) => l.includes(np) || l.includes(poolAccount));
    check('no line of list.csv pays either account', lines.length === 0, lines.join(' | '));
    const sha = (p) => (existsSync(p) ? createHash('sha256').update(readFileSync(p)).digest('hex') : null);
    const same = ['list.csv', 'call.hex', ...m.parts.map((p) => `part-${p.part}.hex`), 'relay-call.hex'].map((f) => [f, sha(`${dir}/${f}`) === sha(`${out}/${f}`)]);
    check('list.csv, the parts, the relay call and C are byte-identical to the real build\'s', same.every(([, s]) => s),
      same.map(([f, s]) => `${f} ${s ? 'same' : 'DIFFERENT'}`).join(', '));
  } catch (e) {
    check('the run completed', false, e.stack ?? e);
  } finally {
    const failed = result.checks.filter((c) => c.result === 'FAIL');
    result.ok = result.checks.length > 0 && failed.length === 0;
    result.detail = failed.map((c) => `${c.name}: ${c.detail}`).join('; ');
    writeOut(`${dir}/doctored/result.json`, json(result));
    console.log(`doctored snapshot: ${result.checks.filter((c) => c.result === 'PASS').length}/${result.checks.length} checks${result.ok ? '' : `, FAILED: ${result.detail}`}`);
    process.exit(result.ok ? 0 : 2);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
