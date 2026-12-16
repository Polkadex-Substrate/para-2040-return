<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 referendum call: build and fork rehearsal

List at Polkadex #13667676 (2026-12-14 06:42:12 UTC, spec 394). Forks: Asset Hub #24381849 (spec 2007001), relay #34301381 (spec 2007001).
Call C: 0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb, 53026 bytes, declared weight ref_time 592709643 proof_size 58817.

## Runs

| Run | Gates | Referendum | Seconds |
|---|---|---|---|
| whitelisted | 55/55 | 1981 | 612 |
| root | 53/53 | 1981 | 251 |
| negative | 56/56 | 1981 | 557 |
| deferred | 60/60 | 1981 | 582 |
| spent | 53/53 | 1981 | 287 |
| proxy | 56/56 | 1981 | 574 |
| crowded | 49/49 | 1981 | 317 |
| extra | 49/49 | 1981 | 316 |

### whitelisted

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled part 1 for relay 34301484 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301484,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301484 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381955 at relay 34301482 by C, for relay 34301484)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301484 (AH #24381957), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301486) ([34301486,0])
- PASS: part 2: scheduled by part 1 for relay 34301486 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381957 at relay 34301484 by part 1, for relay 34301486)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301486 (AH #24381959), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301488) ([34301488,0])
- PASS: part 3: scheduled by part 2 for relay 34301488 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381959 at relay 34301486 by part 2, for relay 34301488)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301488 (AH #24381961), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301484 AH #24381957, part 2 relay 34301486 AH #24381959, part 3 relay 34301488 AH #24381961)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x8fa6de5e749b0ba563a485ab5a96d2a7c884f26232da49b0ce5d356528bd1d96",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (291 s), session 14356->14357 at #34301385 (6 s); lifecycle none (2040 gone))
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired (none)
- PASS: clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (0.0000000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: at the end the para account has no account, and the manager keeps its own 1.0000000000 DOT, with 0.0000000000 DOT reserved (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 1.0000000000 free, 0.0000000000 reserved)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

### root

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: referenda.submit on track 0 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301380, enactment at 34315780 (+14400); then moved, see notes)
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment scheduled part 1 for relay 34301384 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301384,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301384 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381855 at relay 34301382 by C, for relay 34301384)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301384 (AH #24381857), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301386) ([34301386,0])
- PASS: part 2: scheduled by part 1 for relay 34301386 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381857 at relay 34301384 by part 1, for relay 34301386)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301386 (AH #24381859), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301388) ([34301388,0])
- PASS: part 3: scheduled by part 2 for relay 34301388 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381859 at relay 34301386 by part 2, for relay 34301388)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301388 (AH #24381861), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301384 AH #24381857, part 2 relay 34301386 AH #24381859, part 3 relay 34301388 AH #24381861)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x822de0fecc8d501b8b8e99cb95103425e132fd119d91de1346528cc91340001f",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381856: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381856: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381856)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (184 s), session 14356->14357 at #34301385 (3 s); lifecycle none (2040 gone))
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired (none)
- PASS: clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (0.0000000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: at the end the para account has no account, and the manager keeps its own 1.0000000000 DOT, with 0.0000000000 DOT reserved (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 1.0000000000 free, 0.0000000000 reserved)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

- Note: Root track: the enactment task was moved from relay block 34315780 to 34301382 in the agenda (the 14,400-block wait was skipped); the scheduler dispatched it.

### negative

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled part 1 for relay 34301484 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301484,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301484 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381955 at relay 34301482 by C, for relay 34301484)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301484 (AH #24381957), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301486) ([34301486,0])
- PASS: part 2: scheduled by part 1 for relay 34301486 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381957 at relay 34301484 by part 1, for relay 34301486)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301486 (AH #24381959), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301488) ([34301488,0])
- PASS: part 3: scheduled by part 2 for relay 34301488 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381959 at relay 34301486 by part 2, for relay 34301488)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301488 (AH #24381961), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301484 AH #24381957, part 2 relay 34301486 AH #24381959, part 3 relay 34301488 AH #24381961)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: negative: exactly the reaped DED line and the Blocked USDT line failed (DED 15MWjSgh6R3u91c48Ff8h8DeWiUM8tsU5FZLEbqgzDe22o9z 10000.0000000000: Token.CannotCreate; USDT 11sCTDgrGYdDwHCvgfJiL7p5WKGVpFxuLqEnsqzozPLbNZL 0.100000: Token.Blocked)
- PASS: negative: every other item completed (1280 items)
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.429364, USDC 0.100002, DED 18456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x8fa6de5e749b0ba563a485ab5a96d2a7c884f26232da49b0ce5d356528bd1d96",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34315784 (226 s), session 14356->14357 at #34315785 (4 s); lifecycle none (2040 gone))
- PASS: negative: the clean-up at relay 34315783, before offboarding: Scheduler.Dispatched with an error, nothing moved (Registrar.CannotDeregister)
- PASS: negative: queued for a retry at relay 34316383 (unnamed), 23 of 24 retries left ([[34316383,0,{"totalRetries":24,"remaining":23,"period":600}]])
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34316383 (the retry)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired (none)
- PASS: clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (0.0000000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: at the end the para account has no account, and the manager keeps its own 1.0000000000 DOT, with 0.0000000000 DOT reserved (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 1.0000000000 free, 0.0000000000 reserved)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

### deferred

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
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
- PASS: relayed dispatch scheduled part 1 for relay 34301487 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301487,0]])
- PASS: relayed dispatch: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301487 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381957 at relay 34301484 by C, for relay 34301487)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301487 (AH #24381960), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301489) ([34301489,0])
- PASS: part 2: scheduled by part 1 for relay 34301489 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381960 at relay 34301487 by part 1, for relay 34301489)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301489 (AH #24381962), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301491) ([34301491,0])
- PASS: part 3: scheduled by part 2 for relay 34301491 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381962 at relay 34301489 by part 2, for relay 34301491)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301491 (AH #24381964), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301487 AH #24381960, part 2 relay 34301489 AH #24381962, part 3 relay 34301491 AH #24381964)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0xf015f446364ec1fdaf4ee0c12554d23a2fafddbf6b8228dc11a8c70eba9e3341",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381958: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381958: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381958)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (248 s), session 14356->14357 at #34301385 (3 s); lifecycle none (2040 gone))
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired (none)
- PASS: clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (0.0000000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: at the end the para account has no account, and the manager keeps its own 1.0000000000 DOT, with 0.0000000000 DOT reserved (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 1.0000000000 free, 0.0000000000 reserved)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

### spent

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: referenda.submit on track 0 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301380, enactment at 34315780 (+14400); then moved, see notes)
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment scheduled part 1 for relay 34301384 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301384,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301384 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381855 at relay 34301382 by C, for relay 34301384)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301384 (AH #24381857), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301386) ([34301386,0])
- PASS: part 2: scheduled by part 1 for relay 34301386 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381857 at relay 34301384 by part 1, for relay 34301386)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301386 (AH #24381859), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301388) ([34301388,0])
- PASS: part 3: scheduled by part 2 for relay 34301388 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381859 at relay 34301386 by part 2, for relay 34301388)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301388 (AH #24381861), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301384 AH #24381857, part 2 relay 34301386 AH #24381859, part 3 relay 34301388 AH #24381861)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.0000000000 DOT to the multisig, the manager being at its floor after the override; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.0100000000 -> 0.0100000000 (override 0.2384645348 -> 0.0100000000 before enactment))
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.5443782414 DOT the relay leg sweeps to it (C moves nothing from the manager's account there, which the override left at its floor) (DOT 1820.9811323329, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x822de0fecc8d501b8b8e99cb95103425e132fd119d91de1346528cc91340001f",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381856: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381856: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.0000000000 -> 838.5443782414 at #24381856)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (220 s), session 14356->14357 at #34301385 (3 s); lifecycle none (2040 gone))
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired (none)
- PASS: clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (0.0000000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0])
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: at the end the para account has no account, and the manager keeps its own 1.0000000000 DOT, with 0.0000000000 DOT reserved (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 1.0000000000 free, 0.0000000000 reserved)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

- Note: Root track: the enactment task was moved from relay block 34315780 to 34301382 in the agenda (the 14,400-block wait was skipped); the scheduler dispatched it.

### proxy

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled part 1 for relay 34301484 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301484,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301484 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381955 at relay 34301482 by C, for relay 34301484)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301484 (AH #24381957), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301486) ([34301486,0])
- PASS: part 2: scheduled by part 1 for relay 34301486 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381957 at relay 34301484 by part 1, for relay 34301486)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301486 (AH #24381959), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301488) ([34301488,0])
- PASS: part 3: scheduled by part 2 for relay 34301488 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381959 at relay 34301486 by part 2, for relay 34301488)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301488 (AH #24381961), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301484 AH #24381957, part 2 relay 34301486 AH #24381959, part 3 relay 34301488 AH #24381961)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: proxy: before the relay leg the manager's key holder added a proxy: 20.0410000000 DOT reserved next to the deposit, 1.8841730969 DOT left free (under 2 DOT, which made the relay call of 16f9018 revert) (free set to 21.9410000000 DOT, then ["Balances.Withdraw","Balances.Reserved","Proxy.ProxyAdded","Balances.Deposit","Balances.BurnedDebt","TransactionPayment.TransactionFeePaid","System.ExtrinsicSuccess"])
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x8fa6de5e749b0ba563a485ab5a96d2a7c884f26232da49b0ce5d356528bd1d96",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.8841730969 DOT free, and its reserved balance falls by exactly the deposit, to 20.0410000000 DOT (free 1.8841730969 -> 1.8841730969, reserved 657.6260000000 -> 20.0410000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 20.0410000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 20.0410000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315784 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315784,0,1]], new agenda blocks [34315784])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301385 (241 s), session 14356->14357 at #34301386 (3 s); lifecycle none (2040 gone))
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315784 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired (none)
- PASS: clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (20.0410000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",200410000000])
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: at the end the para account has no account, and the manager keeps its own 1.8841730969 DOT and the 20.0410000000 DOT the clean-up released, with 0.0000000000 DOT reserved (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 21.9251730969 free, 0.0000000000 reserved)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

### crowded

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled part 1 for relay 34301484 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301484,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301484 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381955 at relay 34301482 by C, for relay 34301484)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301485 (AH #24381958), one relay number after it was due (postponed behind the crowded task) (ran 1 relay number(s) after it was due)
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301487) ([34301487,0])
- PASS: part 2: scheduled by part 1 for relay 34301487 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381958 at relay 34301485 by part 1, for relay 34301487)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301487 (AH #24381960), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301489) ([34301489,0])
- PASS: part 3: scheduled by part 2 for relay 34301489 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381960 at relay 34301487 by part 2, for relay 34301489)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301489 (AH #24381962), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301485 AH #24381958, part 2 relay 34301487 AH #24381960, part 3 relay 34301489 AH #24381962)
- PASS: no PermanentlyOverweight, CallUnavailable or RetryFailed (the crowded run postpones part 1 on purpose)
- PASS: crowded: a Root task declaring 3/4 of MaximumWeight, at priority 0 in part 1's agenda (relay 34301484), ran first there; part 1 (priority 63) did not fit beside it and ran at relay 34301485 (task dispatched at relay 34301484; part 1 due 34301484, ran 34301485; AgendaIncomplete [{"block":24381957,"now":34301484,"when":34301484}])
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x8fa6de5e749b0ba563a485ab5a96d2a7c884f26232da49b0ce5d356528bd1d96",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

- Note: crowded: the relay's clean-up was not run (the six paths run it); the relay leg's state after its block is recorded.

### extra

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9309000000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled part 1 for relay 34301484 and no other part; each later part is scheduled by the part before it (parts scheduled by C: [1]; tasks scheduled: [[34301484,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 402 bytes)
- PASS: part 1: scheduled by C for relay 34301484 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) (scheduled in AH #24381955 at relay 34301482 by C, for relay 34301484)
- PASS: part 1: Scheduler.Dispatched Ok at relay 34301484 (AH #24381957), the relay number it was due
- PASS: part 1: Utility.DispatchedAs Ok
- PASS: part 1: BatchCompleted, 690/690 items, 0 ItemFailed
- PASS: part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301486) ([34301486,0])
- PASS: part 2: scheduled by part 1 for relay 34301486 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) (scheduled in AH #24381957 at relay 34301484 by part 1, for relay 34301486)
- PASS: part 2: Scheduler.Dispatched Ok at relay 34301486 (AH #24381959), the relay number it was due
- PASS: part 2: Utility.DispatchedAs Ok
- PASS: part 2: BatchCompleted, 583/583 items, 0 ItemFailed
- PASS: part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301488) ([34301488,0])
- PASS: part 3: scheduled by part 2 for relay 34301488 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) (scheduled in AH #24381959 at relay 34301486 by part 2, for relay 34301488)
- PASS: part 3: Scheduler.Dispatched Ok at relay 34301488 (AH #24381961), the relay number it was due
- PASS: part 3: Utility.DispatchedAs Ok
- PASS: part 3: BatchCompleted, 7/7 items, 0 ItemFailed
- PASS: part 3 (the sweep) ran after every payout part, each part after the one that scheduled it (part 1 relay 34301484 AH #24381957, part 2 relay 34301486 AH #24381959, part 3 relay 34301488 AH #24381961)
- PASS: no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: extra: one block before the sweep part, asset 50000551 created and 1 unit minted to the sibling (an asset account the call does not sweep) (AH #24381960 at relay 34301487; the sweep part due 34301488)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in the four tokens, DOT down to the 0.0100000000 DOT existential deposit
- PASS: extra: the sibling is not reaped: it keeps 0.0100000000 DOT and the 1 unit of asset 50000551, and no other asset account (765 asset ids checked) (System.Account {"nonce":0,"consumers":1,"providers":1,"sufficients":0,"data":{"free":100000000,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}} asset accounts left: [{"id":50000551,"balance":1,"status":"Liquid","reason":{"consumer":null},"extra":null}])
- PASS: multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.1995968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x8fa6de5e749b0ba563a485ab5a96d2a7c884f26232da49b0ce5d356528bd1d96",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]])
- PASS: relay leg: the para account holds nothing and is reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}})
- PASS: relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT (free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT)
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run (check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 838.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46%)

- Note: extra: the relay's clean-up was not run (the six paths run it); the relay leg's state after its block is recorded.

## Determinism

Built twice at the same heads, the second time from a separately fetched Polkadex snapshot: every file byte-identical.

| File | sha256 | Same |
|---|---|---|
| call.hex | 7aeccb737c833be3479e9895a8fa38e72c7e71d63b6013b1b09c63c28e99381f | yes |
| hashes.json | fff7a642ecafec065c0975365fcee532bee6d692f7caaba599cdc3d4eec8e6cb | yes |
| list.csv | ce20af9a2f64246668ee65afd5025034b4f3ce27743422d8f91d2876ce907bb4 | yes |
| manifest.json | 787a8cee0cbea53fcc48ae48150ec3b405989c1f9dc5a37b1f02f5153d4d9b37 | yes |
| part-1.hex | 86f056fb9b521a8053116e7e515594c89ab20908dca74ebae8d7c2539e76feef | yes |
| part-2.hex | 4232bce0c64842fd49dbe18da34d233fca6b168d6f15b2645b1fd8395b814d7c | yes |
| part-3.hex | 29c469cb8fbac25dfd9ddf0de8b5cbae2fa482c4b748e7da234aa80584bbc59e | yes |
| relay-call.hex | fbe820f5216d137463b049ab5c21458a14e808af4bdd7eac16e0f0fadbc9585a | yes |
| relay-follow-up.hex | 9100b27a94ca9f74f9e08e8b5dc0b702cffdf3c4250455959dfb801778654858 | yes |
| wrappers.json | 4c2c04cc46e84c4e09b663a1961b9552a28943d22a13fbd1c392b0e969abcfa6 | yes |
| pdex-snapshot.json | 2554c8a3ce355ead9792804d48cf68499367710ebcbd6a6f81cba4ac306d220f | yes |

## Totals (Asset Hub units)

| Asset | Held | Lines | Top-ups | Multisig |
|---|---|---|---|---|
| DOT | 7609.9526270141 | 6627.3758729226 | 0.1400000000 | 982.4367540915 |
| USDT | 48001.983294 | 26393.653930 | 0.000000 | 21608.329364 |
| USDC | 1.620002 | 1.520000 | 0.000000 | 0.100002 |
| DED | 12471778.6813895900 | 12463322.2242199769 | 0.0000000000 | 8456.4571696131 |
| PINK | 1388211.1908559900 | 1289842.9938654137 | 0.0000000000 | 98368.1969905763 |

The relay leg sweeps what only Root can move to the multisig on Asset Hub in one teleport (decided 14 Dec, changed 15 Dec: what only Root can move on the relay, the para account's DOT and the manager's deposit, goes to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK on Asset Hub in one teleport, its fees paid out of the DOT itself, and the para account is reaped; the manager keeps its own DOT on the relay, so nothing the manager's key holder does can revert the relay leg; C also sweeps the manager's DOT on Asset Hub to the multisig (the manager's funds were raised for the project and belong to no individual)). The leg force-unreserves the 637.5850000000 DOT deposit, the manager sends exactly that amount to the para account (transfer_keep_alive), and the para account's one XCM program withdraws 838.5850000000 DOT (its own 201.0000000000 DOT and the deposit) and teleports all of it. The relay takes its delivery fee out of the swept DOT, so nothing is kept back and the para account is reaped. The manager keeps its own 1.0000000000 DOT on the relay. The multisig receives 838.5443782414 DOT on Asset Hub and nothing on the relay. Fees: relay delivery 0.0398000000, Asset Hub execution 0.0008217586, 0.0406217586 DOT in all (dry runs at the heads). C also sweeps the manager's DOT on Asset Hub to the multisig: 0.2284645348 DOT, while 0.0100000000 DOT stays as the manager's existential deposit there (its other asset accounts keep the account open). The clean-up (task 0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea, 14401 relay blocks after the relay leg, 24 retries every 600 blocks) removes the stale Registrar.PendingRefunds(2040) entry; no DOT leaves the manager.

DOT receipt of the multisig on Asset Hub from the sibling's sweep, broken down (12 decimals): multisig_holder_share 1008.646125298171, shortfall -26.197516025188, topups -0.140000000000, dust 0.000000018462, excluded_shares 0.128144800055, ed_left_in_sibling 0.000000000000.

## Parts and weights

Scheduler MaximumWeight ref_time 1600000000000, proof_size 8388608; part limit is half of each.
One payout call would declare ref_time 349544753400 (21.85%) and proof_size 6662585 (79.42%), so it is split.
The parts are chained: C schedules part 1 with schedule_after(1); each payout part is a batch_all of its dispatch_as and the schedule_after(1) of the next part; the last part sweeps. A part exists only once the part before it has run, so the sweep runs after every payout part, and a part the scheduler drops leaves what it and the later parts would move in the sibling.

| Part | Scheduled by | Runs | Lines | Sweeps | Assets | Bytes | Hash | ref_time | proof_size | % ref | % proof |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | C | 2 relay blocks after it | 690 | 0 | DOT DOT top-up USDC DED PINK | 52569 | 0x62e5d518e515903b2d24f2ffa965dd390a8556dcded5ce0174db66a6b6f8a6ec | 144270120800 | 3056063 | 9.02 | 36.43 |
| 2 | part 1 | 2 relay blocks after it | 583 | 0 | USDT | 24210 | 0x01a2fb5271f6e39f4740e4487d39283248efb60cb72c56899e9befd96eda4f89 | 201715606279 | 3670542 | 12.61 | 43.76 |
| 3 | part 2 | 2 relay blocks after it | 0 | 7 | sweeps | 301 | 0x0069a0d44b3f194a8e885e8178f6cdc08aea4149a3d0103d8acb67ca382d4302 | 3874185781 | 38536 | 0.24 | 0.46 |

## Exclusions (left in the sibling, so they reach the multisig in the sweeps)

- below the Asset Hub minimum: DOT 208, USDT 124, USDC 2
- multisig: receives the sweep: DOT 1, USDT 1, DED 1, PINK 1
- swap pool account (Polkadex AssetConversion pool PDEX/DOT, lp token 256002): no key signs for it on Asset Hub: DOT 1
- pallet or sovereign account (modl): USDT 1
- swap pool account (Polkadex AssetConversion pool PDEX/USDT, lp token 256001): no key signs for it on Asset Hub: USDT 1
- likely pure proxy (Polkadex proxies set, nonce 0): USDT 1, PINK 1
- never paid: its DOT was blocked in August 2026 after Council motion 133: DOT 21
- 15bSj1YnE7szq19YYEK1YvjqTTSc1yfcxFXERRY4Anuehueh: DOT 0.0000000000 (swap pool account (Polkadex AssetConversion pool PDEX/DOT, lp token 256002): no key signs for it on Asset Hub)
- 13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB: USDT 106.891523 (pallet or sovereign account (modl))
- 13UWpvAQ3vwU5Zqog9xjruGHSnJfh3Br9vTHLSzGoajTWqKC: USDT 0.000000 (swap pool account (Polkadex AssetConversion pool PDEX/USDT, lp token 256001): no key signs for it on Asset Hub)
- 15Ra8s9uXCgdqFmJxgLSuuqa6QLxNLKsrmuF4Fdozd7Rzpro: USDT 4.776441 (likely pure proxy (Polkadex proxies set, nonce 0))
- 15Ra8s9uXCgdqFmJxgLSuuqa6QLxNLKsrmuF4Fdozd7Rzpro: PINK 4995.8510670520 (likely pure proxy (Polkadex proxies set, nonce 0))
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)
- 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B: DOT 1.0000000000 (never paid: its DOT was blocked in August 2026 after Council motion 133)

## Notes

- Late withdrawal: decided 6 Dec: the relay destination 14QvqdDw5j2AbkBtcBFEoxED6kSzyBrrB9MfCQrgmJuCfbw.
- MaxConsumers 64 is taken from the Asset Hub runtime source (not in metadata). Pre-check failures at the fork block: 0.
- Deposits: submission 10.0000000000 DOT; decision deposit 10000.0000000000 DOT (Whitelisted Caller) or 100000.0000000000 DOT (Root); preimage deposit 0.9309000000 DOT.
- Whitelisting, both orders: the whitelisted and negative runs whitelist C before submission; the deferred run has the Fellowship whitelist only after enactment, when the enactment has stored a deferral (open 403200 relay blocks, 28 days), and a signed account with no role then dispatches C.
- Root track: the 14,400-block enactment wait was skipped on the fork by moving the task in the agenda; everything else ran through the pallets.
- Weight witness of the Whitelisted Caller proposal: 2 times C's weight (ref_time 1185419286, proof_size 117634).
- Relay clean-up: the two session changes are real session changes, reached by moving Timestamp.Now to the slot before the next BABE epoch (chopsticks takes each block's slot from it); before each, the ParasDisputes.Included entries that its pruning deletes are marked deleted on the fork, since chopsticks would fetch them one request per key (about 87,000 per session). The wait for the clean-up is skipped by building one block at the block before it with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it; the clean-up's own block is an ordinary block.
- The referendum is passed on the fork by setting its tally and confirmation in storage; the Fellowship origin is given to whitelist_call through an agenda entry. Preimage, submission, decision deposit, enactment, parts, the relay leg and its clean-up run through the pallets.
- Teleport: these forks do not carry the relay's downward messages to Asset Hub by themselves, so each run reads the messages the relay queued for Asset Hub in the relay leg's block and hands them to the next Asset Hub block, as Asset Hub takes them from the relay; Asset Hub then processes them through its message queue.
- Spent run: the Root track, with the manager's DOT on Asset Hub set to its floor, the existential deposit its other asset accounts keep, just before enactment, as if the holder of its key had spent all it can there. C's transfer_all then moves nothing, and everything else is as in the root run. The relay is left as it is.
- Proxy run: the whitelisted path, with the manager's key holder acting on the relay before the relay leg: the manager's free DOT set to 21.941 DOT, as a transfer to it would, then proxy.add_proxy signed by the manager, which reserves the proxy deposit next to the 2040 deposit. The relay leg moves only the deposit and the para account's DOT, so it runs; the clean-up's unreserve later releases the proxy deposit into the manager's own free balance.
- Crowded run: the whitelisted path, with a Root task that declares three quarters of MaximumWeight put at priority 0 in part 1's agenda. The scheduler runs it first and postpones part 1 to the next relay number; the parts that follow are scheduled by part 1 and the parts after it, so none can run before it. The relay clean-up is not run.
- Extra run: the whitelisted path, with an asset outside the five created on the fork and 1 unit of it minted to the sibling one block before the sweep part. The sweep does not take it, so the sibling keeps it and the existential deposit, and the multisig receives that much less DOT. The relay clean-up is not run.
- Relay-leg smoke variant-b (variant_b.mjs, the relay leg alone on fresh forks): 19/19 checks, variant-b/report.md.
- Relay-leg smoke variant-b-proxy-old (variant_b.mjs, the relay leg alone on fresh forks, the manager adding a proxy first, relay call 0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d of an earlier build, expected to revert): 5/5 checks, variant-b-proxy-old/report.md.
- Relay-leg smoke variant-b-proxy (variant_b.mjs, the relay leg alone on fresh forks, the manager adding a proxy first): 20/20 checks, variant-b-proxy/report.md.
