# Para 2040 asset return

This repository holds the call that returns the assets of para 2040 on Asset Hub to their holders, built for review before the referendum. It is discussed on the Polkadot forum:
https://forum.polkadot.network/t/returning-the-para-2040-assets-on-asset-hub-to-their-holders/19729

Start with [REVIEW.md](REVIEW.md). It says what the call does, gives the totals, hashes and sizes, and explains how each governance path was rehearsed on forks.

This build is pinned to Polkadex #13667676, Asset Hub #24381849 and relay #34301381. The call is built again at the snapshot block announced on the forum, so its hash changes then.

## Files

| File | What it is |
|---|---|
| call.hex | The call C, the preimage to note |
| part-1.hex, part-2.hex, part-3.hex | The three parts on Asset Hub: C schedules part 1, and each payout part schedules the next |
| relay-call.hex, relay-follow-up.hex | The relay leg sent by XCM, and the clean-up it schedules |
| hashes.json, wrappers.json | Hashes, sizes and weights, and the governance wrappers |
| list.csv | The payout list, one row per line |
| manifest.json | How the list was built, with the exclusions and their reasons |
| pdex-snapshot.json | The Polkadex balances at #13667676 |
| DIFF.md, diff.json | Changes from earlier builds |
| determinism.json | The second build from a separately fetched snapshot, compared file by file |
| collectives-whitelist.json | The Fellowship's call on the Collectives chain that whitelists C, with a dry run on Collectives and on Asset Hub |
| doctored/ | The build on a doctored copy of the snapshot, to check two exclusion rules |
| summary.json | The build in short: the call, the heads, the rehearsal runs |
| rehearsal-*.md, rehearsal-*/ | The fork rehearsal of each path, with its run and verdict |
| variant-b/, variant-b-proxy/, variant-b-proxy-old/ | The relay leg run alone on fresh forks before the rehearsals, as smoke tests: as it is, and after the manager adds a proxy, with this build's relay call and with the previous build's |
| run-logs/ | The logs of the build and rehearsal runs |
| scripts/ | The scripts that built and rehearsed the call |

## Check the files

```
sha256sum -c SHA256SUMS
```

SHA256SUMS covers every file of the repository, README.md and LICENSE included.

## Rebuild and rehearse

You need Python 3.12 and Node 22. In scripts/, run `pip install -r requirements.txt` and `npm ci`, then the steps under "How to reproduce" in REVIEW.md from that folder. The scripts write to scripts/out/call-13667676/, so compare that folder with the files here.

snapshot_pdex.py reads two inputs in scripts/out/ and records the sha256 of each in pdex-snapshot.json: late-withdrawals.json, which late_withdrawals.py writes from Polkadex state, and late-deposits.json, which late_deposits.mjs checks row by row against the relay's queue of messages for 2040. The Python scripts read wss://so.polkadex.ee unless the environment variable PDEX_ENDPOINT names another Polkadex node.

build.mjs stops unless Asset Hub and the relay each run their latest runtime at the pinned heads. The build can be repeated at these heads only until the next runtime upgrade of either chain; after that, rebuild at new heads and compare with DIFF.md.

Copyright (C) 2026 The Polkadex Authors.

Licensed under the Apache License, Version 2.0. See LICENSE.
