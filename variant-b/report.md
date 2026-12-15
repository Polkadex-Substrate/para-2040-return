<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Variant B (relay DOT swept to the multisig on Asset Hub): relay leg smoke

Forks: Asset Hub #24381849, relay #34301381. A Root task on Asset Hub sent the build's relay call (relay-call.hex, 0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d, 353 bytes) in the referendum call's XCM envelope; the relay ran it, and the downward messages it queued for Asset Hub went into the next Asset Hub block.

Checks: 18/18.

- PASS: the XCM sent is the one inside C (hashes.json xcm_send) (0xe172b24b76fe8240a0030a362ca75899189aad6c5f0f481f4fa4aa331fcf4aa0)
- PASS: Asset Hub: Root task dispatched Ok and PolkadotXcm.Sent
- PASS: relay: upward message processed with success ([["0x3fa768b6f51ccd88d28004caf0325809a0305c3f72c765abee47653fe06e74bd",{"ump":{"para":1000}},{"refTime":9998911715,"proofSize":182880},true]])
- PASS: relay: 2040 HRMP indexes empty (ingress 8->0, egress 10->0)
- PASS: relay: Registrar.Paras(2040) gone and Registrar.Deregistered fired; 2040 offboarding ("OffboardingParathread")
- PASS: relay: Registrar.PendingRefunds(2040) records the manager and 637.5850000000 DOT (stale until the clean-up) ({"manager":"12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","deposit":6375850000000,"locked":true})
- PASS: relay: one clean-up task, named 0x068d9bd5…, at relay 34315783, 24 retries every 600 blocks ([[34315783,{"totalRetries":24,"remaining":24,"period":600}]])
- PASS: relay leg: the manager's 637.5850000000 DOT deposit released once (Balances.Unreserved), then all it held, 638.5850000000 DOT, sent to the para account by transfer_all (the leg's one Balances.Transfer) (Balances.Unreserved ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ",6375850000000]; Balances.Transfer ["12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ","13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",6385850000000])
- PASS: relay leg: the para account's one XCM program completed (XcmPallet.Attempted) (XcmPallet.Attempted [{"complete":{"used":{"refTime":579194000,"proofSize":7165}}}])
- PASS: relay leg: the program withdrew 839.5850000000 DOT from the para account, sent 839.5452000000 DOT to Asset Hub (Balances.BurnedDebt) and paid the 0.0398000000 DOT delivery fee out of it to the relay treasury, as in the build's dry run; nothing trapped (Balances.Withdraw ["13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne",8395850000000]; Balances.BurnedDebt [8395452000000]; Balances.Deposit ["13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",398000000])
- PASS: relay leg: one message to Asset Hub (para 1000), from the para account (XcmPallet.Sent) ([["0x70617261f8070000000000000000000000000000000000000000000000000000","0x48197d49181af96ebaae9eb11a429825c248a78c1594090860cc05c4592924c2"]])
- PASS: relay leg: the para account and the manager hold nothing and are reaped (no account left on the relay) (para account {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x80000000000000000000000000000000"}}; manager {"nonce":0,"consumers":0,"providers":0,"sufficients":0,"data":{"free":0,"reserved":0,"frozen":0,"flags":"0x8000000000000000000000000000)
- PASS: relay leg: the Council multisig on the relay receives nothing (its relay account unchanged, no Balances event names it) (free 0.0000000000 -> 0.0000000000)
- PASS: Asset Hub: the relay's one message delivered in Asset Hub block #24381852: byte for byte the build's dry-run message, but for the topic id at its end (1 new for Asset Hub (0 queued earlier); topic the same as in the dry run)
- PASS: Asset Hub: the message processed with success (MessageQueue.Processed) (in #24381852: true)
- PASS: Asset Hub: it took 839.5452000000 DOT from the teleport check account, kept 0.0008217586 DOT as its execution fee and deposited 839.5443782414 DOT to the multisig, as in the build's dry run (check account -839.5452000000, multisig +839.5443782414, fee 0.0008217586)
- PASS: Asset Hub: the Council multisig received exactly 839.5443782414 DOT from the relay (its Asset Hub DOT before and after the message) (multisig 0.0000000000 -> 839.5443782414 at #24381852)
- PASS: relay leg fees, all of them: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586, 0.0406217586 DOT in all; DOT out of the two relay accounts less DOT into the multisig on Asset Hub is exactly that (out of the relay accounts 839.5850000000, into the multisig 839.5443782414, fees 0.0398000000 + 0.0008217586)

From the build's dry runs: the manager's DOT joins the para account, which sweeps 839.5850000000 DOT in one teleport; fees 0.0406217586 DOT (relay delivery 0.0398000000, taken out of the swept DOT, and Asset Hub execution 0.0008217586); the multisig receives 839.5443782414 DOT on Asset Hub and both relay accounts are reaped.
On the forks the multisig's Asset Hub DOT went from 0 to 8395443782414 planck (Asset Hub #24381852).
