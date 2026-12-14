// Copyright (C) 2026 The Polkadex Authors.
// Compares two builds of the call file by file (sha256), and the two Polkadex snapshots they were built from.
// Usage: node determinism.mjs --a out/call-<block> --b out/call-<block>-rebuild [--snapshot-b <second snapshot>]
// Writes <a>/determinism.json; exits 0 only when every file is byte-identical.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { json, parseArgs, writeOut } from './lib.mjs';

const BUILD = /^(call\.hex|part-\d+\.hex|relay-call\.hex|relay-follow-up\.hex|list\.csv|manifest\.json|wrappers\.json|hashes\.json)$/;
const args = parseArgs();
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const files = readdirSync(args.a).filter((f) => BUILD.test(f)).sort();
const rows = files.map((f) => ({ file: f, a: sha(`${args.a}/${f}`), b: existsSync(`${args.b}/${f}`) ? sha(`${args.b}/${f}`) : null }));
if (args['snapshot-b']) rows.push({ file: 'pdex-snapshot.json', a: sha(`${args.a}/pdex-snapshot.json`), b: sha(args['snapshot-b']) });
const onlyInB = readdirSync(args.b).filter((f) => BUILD.test(f) && !files.includes(f));
const same = rows.length > 0 && rows.every((r) => r.a === r.b) && onlyInB.length === 0;
writeOut(`${args.a}/determinism.json`, json({ a: args.a, b: args.b, snapshot_b: args['snapshot-b'] ?? null, same,
  files: rows.map((r) => ({ ...r, same: r.a === r.b })), only_in_b: onlyInB }));
console.log(`determinism: ${same ? 'byte-identical' : 'DIFFERENT'}; ${rows.map((r) => `${r.file} ${r.a === r.b ? 'same' : 'DIFFERENT'}`).join(', ')}`);
process.exit(same ? 0 : 1);
