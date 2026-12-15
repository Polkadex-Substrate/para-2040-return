<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 call rehearsal: deferred (60/60 PASS)

Forks (chopsticks): Asset Hub #24381849 0xb46b497fa8822caa7be7fdc1597cce29bcc71fed4bb25bc1be935c438fa63ae1, relay #34301381 0xed7b1cf068bd9597706b1fbf6644548a9e16ad2d16cc7e101e5f9c95aef1d69a.
List: Polkadex #13667676 0xa30a34298c65360d477a859f8c86c19afabd8f54f300770c38d6c4590908f296 (2026-12-14 06:42:12 UTC). Call 0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb, 53026 bytes. Referendum 1981.
Run time 582 s.

| Result | Gate | Detail |
|---|---|---|
| PASS | preimage noted by a real preimage.notePreimage | deposit 0.9309000000 DOT |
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
| PASS | relayed dispatch scheduled part 1 for relay 34301487 and no other part; each later part is scheduled by the part before it | parts scheduled by C: [1]; tasks scheduled: [[34301487,0]] |
| PASS | relayed dispatch: XCM to the relay sent (PolkadotXcm.Sent) | UMP 1 msg 402 bytes |
| PASS | part 1: scheduled by C for relay 34301487 (2 after the relay number C ran at), Root, priority 63, as part-1.hex (Lookup 0x62e5d518…, 52569 bytes) | scheduled in AH #24381957 at relay 34301484 by C, for relay 34301487 |
| PASS | part 1: Scheduler.Dispatched Ok at relay 34301487 (AH #24381960), the relay number it was due |  |
| PASS | part 1: Utility.DispatchedAs Ok |  |
| PASS | part 1: BatchCompleted, 690/690 items, 0 ItemFailed |  |
| PASS | part 1: its batch_all completed and scheduled part 2 (Scheduler.Scheduled for relay 34301489) | [34301489,0] |
| PASS | part 2: scheduled by part 1 for relay 34301489 (2 after the relay number part 1 ran at), Root, priority 63, as part-2.hex (Lookup 0x01a2fb52…, 24210 bytes) | scheduled in AH #24381960 at relay 34301487 by part 1, for relay 34301489 |
| PASS | part 2: Scheduler.Dispatched Ok at relay 34301489 (AH #24381962), the relay number it was due |  |
| PASS | part 2: Utility.DispatchedAs Ok |  |
| PASS | part 2: BatchCompleted, 583/583 items, 0 ItemFailed |  |
| PASS | part 2: its batch_all completed and scheduled part 3 (Scheduler.Scheduled for relay 34301491) | [34301491,0] |
| PASS | part 3: scheduled by part 2 for relay 34301491 (2 after the relay number part 2 ran at), Root, priority 63, as part-3.hex (Lookup 0x0069a0d4…, 301 bytes) | scheduled in AH #24381962 at relay 34301489 by part 2, for relay 34301491 |
| PASS | part 3: Scheduler.Dispatched Ok at relay 34301491 (AH #24381964), the relay number it was due |  |
| PASS | part 3: Utility.DispatchedAs Ok |  |
| PASS | part 3: BatchCompleted, 7/7 items, 0 ItemFailed |  |
| PASS | part 3 (the sweep) ran after every payout part, each part after the one that scheduled it | part 1 relay 34301487 AH #24381960, part 2 relay 34301489 AH #24381962, part 3 relay 34301491 AH #24381964 |
| PASS | no PermanentlyOverweight, CallUnavailable, RetryFailed or postponed task |  |
| PASS | Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) | [{"ok":null}]; manager free 0.2384645348 -> 0.0100000000 |
| PASS | every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included) |  |
| PASS | sibling account empty in all five assets (DOT 0 or reaped) |  |
| PASS | sibling account reaped: no System.Account and no asset account left (764 asset ids checked) |  |
| PASS | multisig deltas equal the expected sweep, DOT with the 838.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1821.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763) |  |
| PASS | relay: UMP message processed with success | [["0xf015f446364ec1fdaf4ee0c12554d23a2fafddbf6b8228dc11a8c70eba9e3341",{"ump":{"para":1000}},{"refTime":9989041715,"proofSize":182880},true]] |
| PASS | relay: HRMP ingress and egress indexes of 2040 empty | ingress 8->0, egress 10->0 |
| PASS | relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding | lifecycle "OffboardingParathread" |
| PASS | relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then exactly that amount sent to the para account (transfer_keep_alive, the leg's one Balances.Transfer) | Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6375850000000] |
| PASS | relay leg: the para account's one XCM program completed (XcmPallet.Attempted) | XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}] |
| PASS | relay leg: the program withdrew 838.5850000000 DOT from the para account, sent 838.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped | Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8385850000000]; Balances.BurnedDebt [8385452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000] |
| PASS | relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) | [["0x70617261f8070000000000000000000000000000000000000000000000000000","0x31e84fda5d886a784e14c65626cee94a82455bcbe36f12221b87079725f0c659"]] |
| PASS | relay leg: the para account holds nothing and is reaped (no account left on the relay) | para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}} |
| PASS | relay leg: the manager keeps its own 1.0000000000 DOT free, and its reserved balance falls by exactly the deposit, to 0.0000000000 DOT | free 1.0000000000 -> 1.0000000000, reserved 637.5850000000 -> 0.0000000000 |
| PASS | relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) | free 0.0000000000 -> 0.0000000000 |
| PASS | relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with none of the deposit reserved behind it (stale until the clean-up): the manager's reserved balance is 0.0000000000 DOT, what it held reserved besides the deposit | {"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true}; manager reserved 0.0000000000 DOT |
| PASS | relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline | tasks [[34315783,0,1]], new agenda blocks [34315783] |
| PASS | relay leg: retries set on the task, 24 every 600 blocks | {"totalRetries":24,"remaining":24,"period":600} |
| PASS | Asset Hub: the relay's one message delivered in Asset Hub block #24381958: byte for byte the build's dry-run message, but for the topic id at its end | 1 new for Asset Hub (0 queued earlier); topic the same as in the dry run |
| PASS | Asset Hub: the message processed with success (MessageQueue.Processed) | in #24381958: true |
| PASS | Asset Hub: it took 838.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 838.5443782414 DOT to the multisig, as in the build's dry run | check account -838.5452000000, multisig +838.5443782414, fee 0.0008217586 |
| PASS | Asset Hub: the Council multisig received exactly 838.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) | multisig 0.2284645348 -> 838.7728427762 at #24381958 |
| PASS | relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the para account and the manager less DOT into the multisig on Asset Hub is exactly that | out of the relay accounts 838.5850000000, into the multisig 838.5443782414, fees 0.0398000000 + 0.0008217586 |
| PASS | two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved | session 14355->14356 at #34301384 (248 s), session 14356->14357 at #34301385 (3 s); lifecycle none (2040 gone) |
| PASS | clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task) |  |
| PASS | clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired | none |
| PASS | clean-up: no DOT leaves the manager: the only balance event is at most one Balances.Unreserved on it, of what it still held reserved up to the deposit (0.0000000000 DOT here), which stays in its free balance; multisig and para account unchanged; no task left | Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",0] |
| PASS | relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) | free 0.0000000000 -> 0.0000000000 |
| PASS | relay: at the end the para account has no account, and the manager keeps its own 1.0000000000 DOT, with 0.0000000000 DOT reserved | para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager 1.0000000000 free, 0.0000000000 reserved |
| PASS | relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted | Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350 |
| PASS | weights: every part at or under 50% of MaximumWeight in both dimensions | part 1 9.02%/36.43%, part 2 12.61%/43.76%, part 3 0.24%/0.46% |

## Weights (declared, against scheduler MaximumWeight)

MaximumWeight: ref_time 1600000000000, proof_size 8388608.

| Part | Lines | Sweeps | ref_time | proof_size | % ref_time | % proof_size |
|---|---|---|---|---|---|---|
| 1 | 690 | 0 | 144270120800 | 3056063 | 9.02 | 36.43 |
| 2 | 583 | 0 | 201715606279 | 3670542 | 12.61 | 43.76 |
| 3 | 0 | 7 | 3874185781 | 38536 | 0.24 | 0.46 |
| enactment task | | | 1512087328 | 174507 | | |
