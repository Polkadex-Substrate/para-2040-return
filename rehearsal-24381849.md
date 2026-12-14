<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 referendum call: build and fork rehearsal

List at Polkadex #13667676 (2026-12-14 06:42:12 UTC, spec 394). Forks: Asset Hub #24381849 (spec 2007001), relay #34301381 (spec 2007001).
Call C: 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420, 52901 bytes, declared weight ref_time 574689432 proof_size 157625.

## Runs

| Run | Gates | Referendum | Seconds |
|---|---|---|---|
| whitelisted | 41/41 | 1981 | 1528 |
| root | 39/39 | 1981 | 337 |
| negative | 42/42 | 1981 | 623 |
| deferred | 46/46 | 1981 | 650 |

### whitelisted

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9296500000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301484, 34301485, 34301495 ([[34301484,0],[34301485,0],[34301495,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 352 bytes)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301484 (AH #24381957)
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 881/881 items, 0 ItemFailed
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301485 (AH #24381958)
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 392/392 items, 0 ItemFailed
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301495 (AH #24381968)
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, scheduled 10 relay blocks after part 2 (part 1 relay 34301484 AH #24381957, part 2 relay 34301485 AH #24381958, part 3 relay 34301495 AH #24381968)
- PASS: no PermanentlyOverweight, CallUnavailable or postponed task
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep (DOT 982.4367540915, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0xfa5a8a2484153b2843f4c531b2f26bed14c23a6bc3602c83b51c3aa1d32065e2",{"ump":{"para":1000}},{"refTime":7219053715,"proofSize":149163},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay: para account 201 DOT moved (before 41.0000000000 free + 160.0000000000 reserved, after 0.0000000000)
- PASS: relay leg: Council multisig +838.5850000000 DOT (the para account's DOT and the 637.5850000000 DOT deposit) (got +838.5850000000)
- PASS: relay leg: the deposit moved once: one Balances.Unreserved of 637.5850000000 DOT on the manager, one Balances.Transfer of 637.5850000000 DOT from the manager to the multisig, two transfers to the multisig in all (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne","12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK",2010000000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","12kW)
- PASS: relay leg: the manager keeps its 1.0000000000 DOT free and has nothing reserved (free 1.0000000000, reserved 0.0000000000 (before: 1.0000000000 free, 637.5850000000 reserved))
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (229 s), session 14356->14357 at #34301385 (4 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (the only balance event is an Unreserved of 0 on the manager); manager, multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: Council multisig +838.5850000000 DOT in all, the deposit counted once (got +838.5850000000)
- PASS: relay: the manager account is still alive with its 1 DOT and nothing reserved (free 1.0000000000, reserved 0.0000000000, providers 1)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

### root

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9296500000 DOT)
- PASS: referenda.submit on track 0 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301380, enactment at 34315780 (+14400); then moved, see notes)
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301384, 34301385, 34301395 ([[34301384,0],[34301385,0],[34301395,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 352 bytes)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301384 (AH #24381857)
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 881/881 items, 0 ItemFailed
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301385 (AH #24381858)
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 392/392 items, 0 ItemFailed
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301395 (AH #24381868)
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, scheduled 10 relay blocks after part 2 (part 1 relay 34301384 AH #24381857, part 2 relay 34301385 AH #24381858, part 3 relay 34301395 AH #24381868)
- PASS: no PermanentlyOverweight, CallUnavailable or postponed task
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep (DOT 982.4367540915, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0xbe4e41f16d03e2c790694ad5e6e70dc3194308f482ae4398897b980b6f8378bc",{"ump":{"para":1000}},{"refTime":7219053715,"proofSize":149163},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay: para account 201 DOT moved (before 41.0000000000 free + 160.0000000000 reserved, after 0.0000000000)
- PASS: relay leg: Council multisig +838.5850000000 DOT (the para account's DOT and the 637.5850000000 DOT deposit) (got +838.5850000000)
- PASS: relay leg: the deposit moved once: one Balances.Unreserved of 637.5850000000 DOT on the manager, one Balances.Transfer of 637.5850000000 DOT from the manager to the multisig, two transfers to the multisig in all (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne","12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK",2010000000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","12kW)
- PASS: relay leg: the manager keeps its 1.0000000000 DOT free and has nothing reserved (free 1.0000000000, reserved 0.0000000000 (before: 1.0000000000 free, 637.5850000000 reserved))
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (233 s), session 14356->14357 at #34301385 (4 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (the only balance event is an Unreserved of 0 on the manager); manager, multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: Council multisig +838.5850000000 DOT in all, the deposit counted once (got +838.5850000000)
- PASS: relay: the manager account is still alive with its 1 DOT and nothing reserved (free 1.0000000000, reserved 0.0000000000, providers 1)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

- Note: Root track: the enactment task was moved from relay block 34315780 to 34301382 in the agenda (the 14,400-block wait was skipped); the scheduler dispatched it.

### negative

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9296500000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301484, 34301485, 34301495 ([[34301484,0],[34301485,0],[34301495,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 352 bytes)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301484 (AH #24381957)
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301485 (AH #24381958)
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301495 (AH #24381968)
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3 (the sweep) ran after every payout part, scheduled 10 relay blocks after part 2 (part 1 relay 34301484 AH #24381957, part 2 relay 34301485 AH #24381958, part 3 relay 34301495 AH #24381968)
- PASS: no PermanentlyOverweight, CallUnavailable or postponed task
- PASS: negative: exactly the reaped DED line and the Blocked USDT line failed (USDT 11sCTDgrGYdDwHCvgfJiL7p5WKGVpFxuLqEnsqzozPLbNZL 0.100000: Token.Blocked; DED 15MWjSgh6R3u91c48Ff8h8DeWiUM8tsU5FZLEbqgzDe22o9z 10000.0000000000: Token.CannotCreate)
- PASS: negative: every other item completed (1280 items)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep (DOT 982.4367540915, USDT 21608.429364, USDC 0.100002, DED 18456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0xfa5a8a2484153b2843f4c531b2f26bed14c23a6bc3602c83b51c3aa1d32065e2",{"ump":{"para":1000}},{"refTime":7219053715,"proofSize":149163},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay: para account 201 DOT moved (before 41.0000000000 free + 160.0000000000 reserved, after 0.0000000000)
- PASS: relay leg: Council multisig +838.5850000000 DOT (the para account's DOT and the 637.5850000000 DOT deposit) (got +838.5850000000)
- PASS: relay leg: the deposit moved once: one Balances.Unreserved of 637.5850000000 DOT on the manager, one Balances.Transfer of 637.5850000000 DOT from the manager to the multisig, two transfers to the multisig in all (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne","12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK",2010000000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","12kW)
- PASS: relay leg: the manager keeps its 1.0000000000 DOT free and has nothing reserved (free 1.0000000000, reserved 0.0000000000 (before: 1.0000000000 free, 637.5850000000 reserved))
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34315784 (220 s), session 14356->14357 at #34315785 (3 s); lifecycle "?")
- PASS: negative: the clean-up at relay 34315783, before offboarding: Scheduler.Dispatched with an error, nothing moved (Registrar.CannotDeregister)
- PASS: negative: queued for a retry at relay 34316383 (unnamed), 23 of 24 retries left ([[34316383,0,{"totalRetries":24,"remaining":23,"period":600}]])
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34316383 (the retry)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (the only balance event is an Unreserved of 0 on the manager); manager, multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: Council multisig +838.5850000000 DOT in all, the deposit counted once (got +838.5850000000)
- PASS: relay: the manager account is still alive with its 1 DOT and nothing reserved (free 1.0000000000, reserved 0.0000000000, providers 1)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

### deferred

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9296500000 DOT)
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301380, enactment at 34301480 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.DispatchDeferred (C not whitelisted yet); no part scheduled, no XCM sent, sibling unchanged (sibling DOT 7609.9526270141 -> 7609.9526270141)
- PASS: deferral stored until relay 34704680 (403200 relay blocks after enactment, 28 days) (relayed at relay 34301485)
- PASS: relayer before the Fellowship whitelists: refused with Whitelist.CallIsNotWhitelisted, deferral kept, nothing moved (Whitelist.CallIsNotWhitelisted)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin, after enactment
- PASS: relayer (a signed account with no role) dispatches: Whitelist.WhitelistedCallDispatched Ok and DeferredDispatchExecuted (relay 34301485)
- PASS: relayer paid no fee (fee 0.0000000000 DOT)
- PASS: deferral and whitelist entries cleared by the dispatch
- PASS: relayed dispatch scheduled 3 parts at relay 34301487, 34301488, 34301498 ([[34301487,0],[34301488,0],[34301498,0]])
- PASS: relayed dispatch: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 352 bytes)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301487 (AH #24381960)
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 881/881 items, 0 ItemFailed
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301488 (AH #24381961)
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 392/392 items, 0 ItemFailed
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301498 (AH #24381971)
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, scheduled 10 relay blocks after part 2 (part 1 relay 34301487 AH #24381960, part 2 relay 34301488 AH #24381961, part 3 relay 34301498 AH #24381971)
- PASS: no PermanentlyOverweight, CallUnavailable or postponed task
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep (DOT 982.4367540915, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0xcdf726dd2e311d38aa537546d4ded65d74ee72041e687ce582bc4ac6044a7dc8",{"ump":{"para":1000}},{"refTime":7219053715,"proofSize":149163},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay: para account 201 DOT moved (before 41.0000000000 free + 160.0000000000 reserved, after 0.0000000000)
- PASS: relay leg: Council multisig +838.5850000000 DOT (the para account's DOT and the 637.5850000000 DOT deposit) (got +838.5850000000)
- PASS: relay leg: the deposit moved once: one Balances.Unreserved of 637.5850000000 DOT on the manager, one Balances.Transfer of 637.5850000000 DOT from the manager to the multisig, two transfers to the multisig in all (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne","12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK",2010000000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","12kW)
- PASS: relay leg: the manager keeps its 1.0000000000 DOT free and has nothing reserved (free 1.0000000000, reserved 0.0000000000 (before: 1.0000000000 free, 637.5850000000 reserved))
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (206 s), session 14356->14357 at #34301385 (4 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (the only balance event is an Unreserved of 0 on the manager); manager, multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: Council multisig +838.5850000000 DOT in all, the deposit counted once (got +838.5850000000)
- PASS: relay: the manager account is still alive with its 1 DOT and nothing reserved (free 1.0000000000, reserved 0.0000000000, providers 1)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

## Determinism

Built twice at the same heads, the second time from a separately fetched Polkadex snapshot: every file byte-identical.

| File | sha256 | Same |
|---|---|---|
| call.hex | c69db74bea0ef779f61ef0fea33e2e02997242e6247cdc5526a1609dbf356a80 | yes |
| hashes.json | c83f73bd84974e1500701dad45575009cb893d3aed010227837e8569499189b6 | yes |
| list.csv | a7b8fed133c2e40eb3ed3d0e8ed64cc09f25ff1e78a637845d2585b41b06acf1 | yes |
| manifest.json | e0c799f068ed70fef290ed2306a384cfa20a1312e8cbd3534a0b20e8fb00626d | yes |
| part-1.hex | c2816e391b030738b33afad93ee22942a9b5b48484a28e8853a43b295a9fa80c | yes |
| part-2.hex | d25a8ae1377b5efc30b495a7b4346dea235a8b98dc74d9ae0248f8afe1373941 | yes |
| part-3.hex | 29c469cb8fbac25dfd9ddf0de8b5cbae2fa482c4b748e7da234aa80584bbc59e | yes |
| relay-call.hex | 7510c0d8a118a108ac8d2c459a9f7796077b034a2669e3d7ff31fc7876fa59fc | yes |
| relay-follow-up.hex | 9100b27a94ca9f74f9e08e8b5dc0b702cffdf3c4250455959dfb801778654858 | yes |
| wrappers.json | c510cad519d7b2554713a509f05e762678fcae1ce868637a1d06e346ccc51bf7 | yes |
| pdex-snapshot.json | 28ac7d3b0c91703a1330d044f3d5ce1cfca7b246f58c15757f16740f07c5aca7 | yes |

## Totals (Asset Hub units)

| Asset | Held | Lines | Top-ups | Multisig |
|---|---|---|---|---|
| DOT | 7609.9526270141 | 6627.3758729226 | 0.1400000000 | 982.4367540915 |
| USDT | 48001.983294 | 26393.653930 | 0.000000 | 21608.329364 |
| USDC | 1.620002 | 1.520000 | 0.000000 | 0.100002 |
| DED | 12471778.6813895900 | 12463322.2242199769 | 0.0000000000 | 8456.4571696131 |
| PINK | 1388211.1908559900 | 1289842.9938654137 | 0.0000000000 | 98368.1969905763 |

On the relay the multisig receives 838.5850000000 DOT, all in the relay leg: the para account's DOT and the 637.5850000000 DOT registration deposit, which the leg force-unreserves on the manager and moves with the manager's transfer_keep_alive. The clean-up (task 0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea, 14401 relay blocks after the relay leg, 24 retries every 600 blocks) removes the stale Registrar.PendingRefunds(2040) entry and moves no DOT.

DOT receipt of the multisig on Asset Hub, broken down (12 decimals): multisig_holder_share 1008.646125298171, shortfall -26.197516025188, topups -0.140000000000, dust 0.000000018462, excluded_shares 0.128144800055, ed_left_in_sibling 0.000000000000.

## Parts and weights

Scheduler MaximumWeight ref_time 1600000000000, proof_size 8388608; part limit is half of each.
One payout call would declare ref_time 349544753400 (21.84%) and proof_size 6662585 (79.42%), so it is split.

| Part | Relay blocks after C | Lines | Sweeps | Assets | Bytes | Hash | ref_time | proof_size | % ref | % proof |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 881 | 0 | DOT USDT | 35781 | 0x45ea548bf9e4b06a0feddd4810810834c84d8c073ef06fb39726a8584ba473fb | 210161402803 | 4190513 | 13.13 | 49.95 |
| 2 | 2 | 392 | 0 | USDT USDC DED PINK | 16465 | 0x8a281a1907e122a6c3027af8e679a264a33c35ac86e1584d2fd39c758904facb | 135539707936 | 2433536 | 8.47 | 29.01 |
| 3 | 12 | 0 | 7 | sweeps | 301 | 0x0069a0d44b3f194a8e885e8178f6cdc08aea4149a3d0103d8acb67ca382d4302 | 3874185781 | 38536 | 0.24 | 0.45 |

## Exclusions (left in the sibling, so they reach the multisig in the sweeps)

- below the Asset Hub minimum: DOT 209, USDT 125, USDC 2
- multisig: receives the sweep: DOT 1, USDT 1, DED 1, PINK 1
- pallet or sovereign account (modl): USDT 1
- likely pure proxy (Polkadex proxies set, nonce 0): USDT 1, PINK 1
- 13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB: USDT 106.891523 (pallet or sovereign account (modl))
- 15Ra8s9uXCgdqFmJxgLSuuqa6QLxNLKsrmuF4Fdozd7Rzpro: USDT 4.776441 (likely pure proxy (Polkadex proxies set, nonce 0))
- 15Ra8s9uXCgdqFmJxgLSuuqa6QLxNLKsrmuF4Fdozd7Rzpro: PINK 4995.8510670520 (likely pure proxy (Polkadex proxies set, nonce 0))

## Notes

- Late withdrawal: decided 6 Dec: the relay destination 14QvqdDw5j2AbkBtcBFEoxED6kSzyBrrB9MfCQrgmJuCfbw.
- MaxConsumers 64 is taken from the Asset Hub runtime source (not in metadata). Pre-check failures at the fork block: 0.
- Deposits: submission 10.0000000000 DOT; decision deposit 10000.0000000000 DOT (Whitelisted Caller) or 100000.0000000000 DOT (Root); preimage deposit 0.9296500000 DOT.
- Whitelisting, both orders: the whitelisted and negative runs whitelist C before submission; the deferred run has the Fellowship whitelist only after enactment, when the enactment has stored a deferral (open 403200 relay blocks, 28 days), and a signed account with no role then dispatches C.
- Root track: the 14,400-block enactment wait was skipped on the fork by moving the task in the agenda; everything else ran through the pallets.
- Weight witness of the Whitelisted Caller proposal: 2 times C's weight (ref_time 1149378864, proof_size 315250).
- Relay clean-up: the two session changes are real session changes, reached by moving Timestamp.Now to the slot before the next BABE epoch (chopsticks takes each block's slot from it); before each, the ParasDisputes.Included entries that its pruning deletes are marked deleted on the fork, since chopsticks would fetch them one request per key (about 87,000 per session). The wait for the clean-up is skipped by building one block at the block before it with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it; the clean-up's own block is an ordinary block.
- The referendum is passed on the fork by setting its tally and confirmation in storage; the Fellowship origin is given to whitelist_call through an agenda entry. Preimage, submission, decision deposit, enactment, parts, the relay leg and its clean-up run through the pallets.
