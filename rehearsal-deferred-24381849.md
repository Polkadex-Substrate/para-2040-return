<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 call rehearsal: deferred (46/46 PASS)

Forks (chopsticks): Asset Hub #24381849 0xb46b497fa8822caa7be7fdc1597cce29bcc71fed4bb25bc1be935c438fa63ae1, relay #34301381 0xed7b1cf068bd9597706b1fbf6644548a9e16ad2d16cc7e101e5f9c95aef1d69a.
List: Polkadex #13667676 0xa30a34298c65360d477a859f8c86c19afabd8f54f300770c38d6c4590908f296 (2026-12-14 06:42:12 UTC). Call 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420, 52901 bytes. Referendum 1981.
Run time 650 s.

| Result | Gate | Detail |
|---|---|---|
| PASS | preimage noted by a real preimage.notePreimage | deposit 0.9296500000 DOT |
| PASS | referenda.submit on track 1 with placeDecisionDeposit | referendum 1981 |
| PASS | Referenda.Confirmed and the pallet scheduled the enactment | confirmed at relay 34301380, enactment at 34301480 (+100) |
| PASS | enactment: Scheduler.Dispatched Ok |  |
| PASS | enactment: Whitelist.DispatchDeferred (C not whitelisted yet); no part scheduled, no XCM sent, sibling unchanged | sibling DOT 7609.9526270141 -> 7609.9526270141 |
| PASS | deferral stored until relay 34704680 (403200 relay blocks after enactment, 28 days) | relayed at relay 34301485 |
| PASS | relayer before the Fellowship whitelists: refused with Whitelist.CallIsNotWhitelisted, deferral kept, nothing moved | Whitelist.CallIsNotWhitelisted |
| PASS | whitelist.whitelistCall dispatched with the Fellowship XCM origin, after enactment |  |
| PASS | relayer (a signed account with no role) dispatches: Whitelist.WhitelistedCallDispatched Ok and DeferredDispatchExecuted | relay 34301485 |
| PASS | relayer paid no fee | fee 0.0000000000 DOT |
| PASS | deferral and whitelist entries cleared by the dispatch |  |
| PASS | relayed dispatch scheduled 3 parts at relay 34301487, 34301488, 34301498 | [[34301487,0],[34301488,0],[34301498,0]] |
| PASS | relayed dispatch: XCM to the relay sent (PolkadotXcm.Sent) | UMP 1 msg 352 bytes |
| PASS | part 1: Scheduler.Dispatched Ok at relay 34301487 (AH #24381960) |  |
| PASS | part 1: Utility.DispatchedAs Ok |  |
| PASS | part 1: BatchCompleted, 881/881 items, 0 ItemFailed |  |
| PASS | part 2: Scheduler.Dispatched Ok at relay 34301488 (AH #24381961) |  |
| PASS | part 2: Utility.DispatchedAs Ok |  |
| PASS | part 2: BatchCompleted, 392/392 items, 0 ItemFailed |  |
| PASS | part 3: Scheduler.Dispatched Ok at relay 34301498 (AH #24381971) |  |
| PASS | part 3: Utility.DispatchedAs Ok |  |
| PASS | part 3: BatchCompleted, 7/7 items, 0 ItemFailed |  |
| PASS | part 3 (the sweep) ran after every payout part, scheduled 10 relay blocks after part 2 | part 1 relay 34301487 AH #24381960, part 2 relay 34301488 AH #24381961, part 3 relay 34301498 AH #24381971 |
| PASS | no PermanentlyOverweight, CallUnavailable or postponed task |  |
| PASS | every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included) |  |
| PASS | sibling account empty in all five assets (DOT 0 or reaped) |  |
| PASS | sibling account reaped: no System.Account and no asset account left (764 asset ids checked) |  |
| PASS | multisig deltas equal the expected sweep (DOT 982.4367540915, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763) |  |
| PASS | relay: UMP message processed with success | [["0xcdf726dd2e311d38aa537546d4ded65d74ee72041e687ce582bc4ac6044a7dc8",{"ump":{"para":1000}},{"refTime":7219053715,"proofSize":149163},true]] |
| PASS | relay: HRMP ingress and egress indexes of 2040 empty | ingress 8->0, egress 10->0 |
| PASS | relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding | lifecycle "OffboardingParathread" |
| PASS | relay: para account 201 DOT moved | before 41.0000000000 free + 160.0000000000 reserved, after 0.0000000000 |
| PASS | relay leg: Council multisig +838.5850000000 DOT (the para account's DOT and the 637.5850000000 DOT deposit) | got +838.5850000000 |
| PASS | relay leg: the deposit moved once: one Balances.Unreserved of 637.5850000000 DOT on the manager, one Balances.Transfer of 637.5850000000 DOT from the manager to the multisig, two transfers to the multisig in all | Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne","12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK",2010000000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","12kW |
| PASS | relay leg: the manager keeps its 1.0000000000 DOT free and has nothing reserved | free 1.0000000000, reserved 0.0000000000 (before: 1.0000000000 free, 637.5850000000 reserved) |
| PASS | relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) | {"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true} |
| PASS | relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline | tasks [[34315783,0,1]], new agenda blocks [34315783] |
| PASS | relay leg: retries set on the task, 24 every 600 blocks | {"totalRetries":24,"remaining":24,"period":600} |
| PASS | two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved | session 14355->14356 at #34301384 (206 s), session 14356->14357 at #34301385 (4 s); lifecycle "?" |
| PASS | clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task) |  |
| PASS | clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired | "?" |
| PASS | clean-up: no DOT moved (the only balance event is an Unreserved of 0 on the manager); manager, multisig and para account unchanged; no task left | Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0] |
| PASS | relay: Council multisig +838.5850000000 DOT in all, the deposit counted once | got +838.5850000000 |
| PASS | relay: the manager account is still alive with its 1 DOT and nothing reserved | free 1.0000000000, reserved 0.0000000000, providers 1 |
| PASS | relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted | Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350 |
| PASS | weights: every part at or under 50% of MaximumWeight in both dimensions | part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45% |

## Weights (declared, against scheduler MaximumWeight)

MaximumWeight: ref_time 1600000000000, proof_size 8388608.

| Part | Lines | Sweeps | ref_time | proof_size | % ref_time | % proof_size |
|---|---|---|---|---|---|---|
| 1 | 881 | 0 | 210161402803 | 4190513 | 13.13 | 49.95 |
| 2 | 392 | 0 | 135539707936 | 2433536 | 8.47 | 29.01 |
| 3 | 0 | 7 | 3874185781 | 38536 | 0.24 | 0.45 |
| enactment task | | | 1475907281 | 371998 | | |
