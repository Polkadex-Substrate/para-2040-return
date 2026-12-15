# Para 2040 asset return

This repository holds the call that returns the assets of para 2040 on Asset Hub to their holders, built for review before the referendum. It is discussed on the Polkadot forum:
https://forum.polkadot.network/t/returning-the-para-2040-assets-on-asset-hub-to-their-holders/19729

Start with [REVIEW.md](REVIEW.md). It says what the call does, gives the totals, hashes and sizes, and explains how each governance path was rehearsed on forks.

This build is pinned to Polkadex #13667676, Asset Hub #24381849 and relay #34301381. The call is built again at the snapshot block announced on the forum, so its hash changes then.

## Files

| File | What it is |
|---|---|
| call.hex | The call C, the preimage to note |
| part-1.hex, part-2.hex, part-3.hex | The three parts that C schedules on Asset Hub |
| relay-call.hex, relay-follow-up.hex | The relay leg sent by XCM, and the clean-up it schedules |
| hashes.json, wrappers.json | Hashes, sizes and weights, and the governance wrappers |
| list.csv | The payout list, one row per line |
| manifest.json | How the list was built, with the exclusions and their reasons |
| pdex-snapshot.json | The Polkadex balances at #13667676 |
| DIFF.md, diff.json | Changes from earlier builds |
| determinism.json | The second build from a separately fetched snapshot, compared file by file |
| summary.json | The build in short: the call, the heads, the rehearsal runs |
| rehearsal-*.md, rehearsal-*/ | The fork rehearsal of each path, with its run and verdict |
| variant-b/ | The relay leg run alone on fresh forks before the rehearsals, as a smoke test |
| run-logs/ | The logs of the build and rehearsal runs |
| scripts/ | The scripts that built and rehearsed the call |

## Check the files

```
sha256sum -c SHA256SUMS
```

## Rebuild and rehearse

You need Python 3 with substrate-interface, and Node 22. In scripts/, run `npm ci`, then the four steps under "How to reproduce" in REVIEW.md from that folder. The scripts write to scripts/out/call-13667676/, so compare that folder with the files here. snapshot_pdex.py also reads scripts/out/late-deposits.json, whose sha256 is recorded in pdex-snapshot.json.

Copyright (C) 2026 The Polkadex Authors.

Licensed under the Apache License, Version 2.0. See LICENSE.
