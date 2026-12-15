<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 referendum call: build and fork rehearsal

List at Polkadex #13667676 (2026-12-14 06:42:12 UTC, spec 394). Forks: Asset Hub #24381849 (spec 2007001), relay #34301381 (spec 2007001).
Call C: 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c, 53017 bytes, declared weight ref_time 869170035 proof_size 161373.

## Runs

| Run | Gates | Referendum | Seconds |
|---|---|---|---|
| whitelisted | 49/49 | 1981 | 701 |
| root | 47/47 | 1981 | 317 |
| negative | 50/50 | 1981 | 661 |
| deferred | 54/54 | 1981 | 706 |
| spent | 47/47 | 1981 | 313 |

### whitelisted

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9308100000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301484, 34301485, 34301495 ([[34301484,0],[34301485,0],[34301495,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 396 bytes)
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
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 839.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1822.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x05d4e6623eafb12568805809735c62fccfd4c844c83388c5426bcc082be5305d",{"ump":{"para":1000}},{"refTime":9998911715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then all it held, 638.5850000000 DOT, sent to the para account by transfer_all (the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6385850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 839.5850000000 DOT from the para account, sent 839.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8395850000000]; Balances.BurnedDebt [8395452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x48197d49181af96ebaae9eb11a429825c248a78c1594090860cc05c4592924c2"]])
- PASS: relay leg: the para account and the manager hold nothing and are reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 839.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 839.5443782414 DOT to the multisig, as in the build's dry run (check account -839.5452000000, multisig +839.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 839.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 839.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 839.5850000000, into the multisig 839.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (269 s), session 14356->14357 at #34301385 (4 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (no balance event but at most an Unreserved of 0 on the manager, which has no account left); manager, multisig and para account unchanged; no task left
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: nothing stays on the relay at the end: the para account and the manager hold no DOT and have no account (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

### root

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9308100000 DOT)
- PASS: referenda.submit on track 0 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301380, enactment at 34315780 (+14400); then moved, see notes)
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301384, 34301385, 34301395 ([[34301384,0],[34301385,0],[34301395,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 396 bytes)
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
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 839.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1822.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x26aa49cce376360fe626918ab96b5302c7c86c6b9c871ff463fae38f8be29777",{"ump":{"para":1000}},{"refTime":9998911715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then all it held, 638.5850000000 DOT, sent to the para account by transfer_all (the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6385850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 839.5850000000 DOT from the para account, sent 839.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8395850000000]; Balances.BurnedDebt [8395452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x48197d49181af96ebaae9eb11a429825c248a78c1594090860cc05c4592924c2"]])
- PASS: relay leg: the para account and the manager hold nothing and are reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381856: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381856: true)
- PASS: Asset Hub: it took 839.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 839.5443782414 DOT to the multisig, as in the build's dry run (check account -839.5452000000, multisig +839.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 839.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 839.7728427762 at #24381856)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 839.5850000000, into the multisig 839.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (217 s), session 14356->14357 at #34301385 (4 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (no balance event but at most an Unreserved of 0 on the manager, which has no account left); manager, multisig and para account unchanged; no task left
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: nothing stays on the relay at the end: the para account and the manager hold no DOT and have no account (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

- Note: Root track: the enactment task was moved from relay block 34315780 to 34301382 in the agenda (the 14,400-block wait was skipped); the scheduler dispatched it.

### negative

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9308100000 DOT)
- PASS: whitelist.whitelistCall dispatched with the Fellowship XCM origin
- PASS: referenda.submit on track 1 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301382, enactment at 34301482 (+100))
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment: Whitelist.WhitelistedCallDispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301484, 34301485, 34301495 ([[34301484,0],[34301485,0],[34301495,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 396 bytes)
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
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 839.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1822.2095968677, USDT 21608.429364, USDC 0.100002, DED 18456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x05d4e6623eafb12568805809735c62fccfd4c844c83388c5426bcc082be5305d",{"ump":{"para":1000}},{"refTime":9998911715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then all it held, 638.5850000000 DOT, sent to the para account by transfer_all (the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6385850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 839.5850000000 DOT from the para account, sent 839.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8395850000000]; Balances.BurnedDebt [8395452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x48197d49181af96ebaae9eb11a429825c248a78c1594090860cc05c4592924c2"]])
- PASS: relay leg: the para account and the manager hold nothing and are reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381956: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381956: true)
- PASS: Asset Hub: it took 839.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 839.5443782414 DOT to the multisig, as in the build's dry run (check account -839.5452000000, multisig +839.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 839.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 839.7728427762 at #24381956)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 839.5850000000, into the multisig 839.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34315784 (237 s), session 14356->14357 at #34315785 (4 s); lifecycle "?")
- PASS: negative: the clean-up at relay 34315783, before offboarding: Scheduler.Dispatched with an error, nothing moved (Registrar.CannotDeregister)
- PASS: negative: queued for a retry at relay 34316383 (unnamed), 23 of 24 retries left ([[34316383,0,{"totalRetries":24,"remaining":23,"period":600}]])
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34316383 (the retry)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (no balance event but at most an Unreserved of 0 on the manager, which has no account left); manager, multisig and para account unchanged; no task left
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: nothing stays on the relay at the end: the para account and the manager hold no DOT and have no account (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

### deferred

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9308100000 DOT)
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
- PASS: relayed dispatch: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 396 bytes)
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
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.2284645348 DOT to the multisig; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.2384645348 -> 0.0100000000)
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 839.7728427762 DOT the relay leg sweeps to it and C moves from the manager's account there (DOT 1822.2095968677, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x9d588fad4d3c22c583bbb2e2e61e5515db0d716b5fb486610d9acb194e9c7888",{"ump":{"para":1000}},{"refTime":9998911715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then all it held, 638.5850000000 DOT, sent to the para account by transfer_all (the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6385850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 839.5850000000 DOT from the para account, sent 839.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8395850000000]; Balances.BurnedDebt [8395452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x48197d49181af96ebaae9eb11a429825c248a78c1594090860cc05c4592924c2"]])
- PASS: relay leg: the para account and the manager hold nothing and are reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381958: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381958: true)
- PASS: Asset Hub: it took 839.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 839.5443782414 DOT to the multisig, as in the build's dry run (check account -839.5452000000, multisig +839.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 839.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.2284645348 -> 839.7728427762 at #24381958)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 839.5850000000, into the multisig 839.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (247 s), session 14356->14357 at #34301385 (6 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (no balance event but at most an Unreserved of 0 on the manager, which has no account left); manager, multisig and para account unchanged; no task left
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: nothing stays on the relay at the end: the para account and the manager hold no DOT and have no account (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

### spent

- PASS: preimage noted by a real preimage.notePreimage (deposit 0.9308100000 DOT)
- PASS: referenda.submit on track 0 with placeDecisionDeposit (referendum 1981)
- PASS: Referenda.Confirmed and the pallet scheduled the enactment (confirmed at relay 34301380, enactment at 34315780 (+14400); then moved, see notes)
- PASS: enactment: Scheduler.Dispatched Ok
- PASS: enactment scheduled 3 parts at relay 34301384, 34301385, 34301395 ([[34301384,0],[34301385,0],[34301395,0]])
- PASS: enactment: XCM to the relay sent (PolkadotXcm.Sent) (UMP 1 msg 396 bytes)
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
- PASS: Asset Hub: C's utility.dispatch_as(manager, balances.transfer_all(multisig)) ran (Utility.DispatchedAs) and moved 0.0000000000 DOT to the multisig, the manager being at its floor after the override; the manager keeps 0.0100000000 DOT (the existential deposit: its other asset accounts keep the account open) ([{"ok":null}]; manager free 0.0100000000 -> 0.0100000000 (override 0.2384645348 -> 0.0100000000 before enactment))
- PASS: every line's Asset Hub delta equals its amount (1268 account-asset pairs, top-ups included)
- PASS: sibling account empty in all five assets (DOT 0 or reaped)
- PASS: sibling account reaped: no System.Account and no asset account left (764 asset ids checked)
- PASS: multisig deltas equal the expected sweep, DOT with the 839.5443782414 DOT the relay leg sweeps to it (C moves nothing from the manager's account there, which the override left at its floor) (DOT 1821.9811323329, USDT 21608.329364, USDC 0.100002, DED 8456.4571696131, PINK 98368.1969905763)
- PASS: relay: UMP message processed with success ([["0x26aa49cce376360fe626918ab96b5302c7c86c6b9c871ff463fae38f8be29777",{"ump":{"para":1000}},{"refTime":9998911715,"proofSize":182880},true]])
- PASS: relay: HRMP ingress and egress indexes of 2040 empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding (lifecycle "OffboardingParathread")
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then all it held, 638.5850000000 DOT, sent to the para account by transfer_all (the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6385850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 839.5850000000 DOT from the para account, sent 839.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8395850000000]; Balances.BurnedDebt [8395452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x48197d49181af96ebaae9eb11a429825c248a78c1594090860cc05c4592924c2"]])
- PASS: relay leg: the para account and the manager hold nothing and are reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: relay leg: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT, with nothing reserved behind it (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay leg: one task scheduled, at relay 34315783 (relay leg block + 14401): named 0x068d9bd5…, Root, priority 63, no period, the clean-up call inline (tasks [[34315783,0,1]], new agenda blocks [34315783])
- PASS: relay leg: retries set on the task, 24 every 600 blocks ({"totalRetries":24,"remaining":24,"period":600})
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381856: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381856: true)
- PASS: Asset Hub: it took 839.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 839.5443782414 DOT to the multisig, as in the build's dry run (check account -839.5452000000, multisig +839.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 839.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.0000000000 -> 839.5443782414 at #24381856)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 839.5850000000, into the multisig 839.5443782414, fees 0.0398000000 + 0.0008217586)
- PASS: two session changes: session 14355 -> 14357; 2040 gone from Paras.ParaLifecycles; refund entry still there, nothing moved (session 14355->14356 at #34301384 (210 s), session 14356->14357 at #34301385 (4 s); lifecycle "?")
- PASS: clean-up: Scheduler.Dispatched Ok at relay 34315783 (the named task)
- PASS: clean-up: Registrar.PendingRefunds(2040) cleared, Registrar.Deregistered fired ("?")
- PASS: clean-up: no DOT moved (no balance event but at most an Unreserved of 0 on the manager, which has no account left); manager, multisig and para account unchanged; no task left
- PASS: relay: the Council multisig on the relay unchanged from the head to the end (it receives nothing there) (free 0.0000000000 -> 0.0000000000)
- PASS: relay: nothing stays on the relay at the end: the para account and the manager hold no DOT and have no account (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay fork shortcuts: the block jumps passed over no other relay agenda task; each session change pruned the sessions whose Included entries were marked deleted (Included marked deleted for sessions 14349, 14350, LastPrunedSession after 14349, 14350)
- PASS: weights: every part at or under 50% of MaximumWeight in both dimensions (part 1 13.13%/49.95%, part 2 8.47%/29.01%, part 3 0.24%/0.45%)

- Note: Root track: the enactment task was moved from relay block 34315780 to 34301382 in the agenda (the 14,400-block wait was skipped); the scheduler dispatched it.

## Determinism

Built twice at the same heads, the second time from a separately fetched Polkadex snapshot: every file byte-identical.

| File | sha256 | Same |
|---|---|---|
| call.hex | 3591d9385d97fbf3743558b9a7443d4e37538e50182c29a6172c1377217000a2 | yes |
| hashes.json | 633ffb88b1d93b4a9e474fa0605e54ce734df6f5e618698fe02d7531e59ec017 | yes |
| list.csv | a7b8fed133c2e40eb3ed3d0e8ed64cc09f25ff1e78a637845d2585b41b06acf1 | yes |
| manifest.json | c78a7d8cc5b0fbaf5aeb9d67a624bd71d18990bb95bca48ed426425d3dac98f8 | yes |
| part-1.hex | c2816e391b030738b33afad93ee22942a9b5b48484a28e8853a43b295a9fa80c | yes |
| part-2.hex | d25a8ae1377b5efc30b495a7b4346dea235a8b98dc74d9ae0248f8afe1373941 | yes |
| part-3.hex | 29c469cb8fbac25dfd9ddf0de8b5cbae2fa482c4b748e7da234aa80584bbc59e | yes |
| relay-call.hex | 896a93d536227b793cfedbdc369bc6ba11dea1d4600eb037523b463f158c0bf3 | yes |
| relay-follow-up.hex | 9100b27a94ca9f74f9e08e8b5dc0b702cffdf3c4250455959dfb801778654858 | yes |
| wrappers.json | 68695110be3230424e284d00de24c08e90846a176afa1e023113a29a0d74bc3f | yes |
| pdex-snapshot.json | 28ac7d3b0c91703a1330d044f3d5ce1cfca7b246f58c15757f16740f07c5aca7 | yes |

## Totals (Asset Hub units)

| Asset | Held | Lines | Top-ups | Multisig |
|---|---|---|---|---|
| DOT | 7609.9526270141 | 6627.3758729226 | 0.1400000000 | 982.4367540915 |
| USDT | 48001.983294 | 26393.653930 | 0.000000 | 21608.329364 |
| USDC | 1.620002 | 1.520000 | 0.000000 | 0.100002 |
| DED | 12471778.6813895900 | 12463322.2242199769 | 0.0000000000 | 8456.4571696131 |
| PINK | 1388211.1908559900 | 1289842.9938654137 | 0.0000000000 | 98368.1969905763 |

The relay leg sweeps everything the para account and the manager hold to the multisig on Asset Hub in one teleport (decided 14 Dec: everything the para account and the manager hold on the relay, the manager's own DOT included, goes to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK on Asset Hub in one teleport, its fees paid out of the DOT itself, and both accounts are reaped; C also sweeps the manager's DOT on Asset Hub to the multisig (the manager's funds were raised for the project and belong to no individual)). The leg force-unreserves the 637.5850000000 DOT deposit, the manager sends all it holds to the para account (transfer_all), and the para account's one XCM program withdraws 839.5850000000 DOT (the para account's 201.0000000000 DOT, the deposit and the manager's own 1.0000000000 DOT, the relay existential deposit, which the manager cannot move while the deposit is reserved) and teleports all of it. The relay takes its delivery fee out of the swept DOT, so nothing is kept back: both accounts are reaped. The multisig receives 839.5443782414 DOT on Asset Hub and nothing on the relay. Fees: relay delivery 0.0398000000, Asset Hub execution 0.0008217586, 0.0406217586 DOT in all (dry runs at the heads). C also sweeps the manager's DOT on Asset Hub to the multisig: 0.2284645348 DOT, while 0.0100000000 DOT stays as the manager's existential deposit there (its other asset accounts keep the account open). The clean-up (task 0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea, 14401 relay blocks after the relay leg, 24 retries every 600 blocks) removes the stale Registrar.PendingRefunds(2040) entry and moves no DOT.

DOT receipt of the multisig on Asset Hub from the sibling's sweep, broken down (12 decimals): multisig_holder_share 1008.646125298171, shortfall -26.197516025188, topups -0.140000000000, dust 0.000000018462, excluded_shares 0.128144800055, ed_left_in_sibling 0.000000000000.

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
- Deposits: submission 10.0000000000 DOT; decision deposit 10000.0000000000 DOT (Whitelisted Caller) or 100000.0000000000 DOT (Root); preimage deposit 0.9308100000 DOT.
- Whitelisting, both orders: the whitelisted and negative runs whitelist C before submission; the deferred run has the Fellowship whitelist only after enactment, when the enactment has stored a deferral (open 403200 relay blocks, 28 days), and a signed account with no role then dispatches C.
- Root track: the 14,400-block enactment wait was skipped on the fork by moving the task in the agenda; everything else ran through the pallets.
- Weight witness of the Whitelisted Caller proposal: 2 times C's weight (ref_time 1738340070, proof_size 322746).
- Relay clean-up: the two session changes are real session changes, reached by moving Timestamp.Now to the slot before the next BABE epoch (chopsticks takes each block's slot from it); before each, the ParasDisputes.Included entries that its pruning deletes are marked deleted on the fork, since chopsticks would fetch them one request per key (about 87,000 per session). The wait for the clean-up is skipped by building one block at the block before it with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it; the clean-up's own block is an ordinary block.
- The referendum is passed on the fork by setting its tally and confirmation in storage; the Fellowship origin is given to whitelist_call through an agenda entry. Preimage, submission, decision deposit, enactment, parts, the relay leg and its clean-up run through the pallets.
- Teleport: these forks do not carry the relay's downward messages to Asset Hub by themselves, so each run reads the messages the relay queued for Asset Hub in the relay leg's block and hands them to the next Asset Hub block, as Asset Hub takes them from the relay; Asset Hub then processes them through its message queue.
- Spent run: the Root track, with the manager's DOT on Asset Hub set to its floor, the existential deposit its other asset accounts keep, just before enactment, as if the holder of its key had spent all it can there. C's transfer_all then moves nothing, and everything else is as in the root run. The relay is left as it is: there the manager cannot move its last DOT while the deposit is reserved.
- Relay-leg sweep smoke (variant_b.mjs, the relay leg alone on fresh forks before the rehearsal runs): 18/18 checks, variant-b/report.md.
