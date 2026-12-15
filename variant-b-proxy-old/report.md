<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Variant B (relay DOT swept to the multisig on Asset Hub): relay leg smoke, the manager adding a proxy first, expected to revert

Forks: Asset Hub #24381849, relay #34301381. On the relay the manager's free DOT was set to 21.941 DOT, as a transfer to it would, and the manager then added a proxy, which reserved the proxy deposit next to the 2040 deposit. A Root task on Asset Hub sent the relay call 0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d (353 bytes, not this build's) in the referendum call's XCM envelope; the relay ran it.

Checks: 5/5.

- PASS: relay: the manager added a proxy before the leg: 200410000000 planck reserved next to the deposit, 18841730969 planck free ([[{"delegate":"1pR4z4ovoXbwY4jhhe5bbNdN6kKjJrvHPZtnVhWp4PaMwi8","proxyType":"Any","delay":0}],200410000000])
- PASS: Asset Hub: Root task dispatched Ok and PolkadotXcm.Sent
- PASS: relay: upward message processed with success ([["0x3fa768b6f51ccd88d28004caf0325809a0305c3f72c765abee47653fe06e74bd",{"ump":{"para":1000}},{"refTime":9587453011,"proofSize":98024},true]])
- PASS: relay: the relay leg reverted whole: no Registrar.Deregistered, XcmPallet.Sent or Attempted, Scheduler.Scheduled or Balances event of the leg
- PASS: relay: 2040 still registered with its HRMP channels, its lifecycle unchanged; para account and manager unchanged; no clean-up task (ingress 8->8, egress 10->10, lifecycle "Parathread", manager free 18841730969, reserved 6576260000000)

From the build's dry runs: the manager sends the 637.5850000000 DOT deposit to the para account, which sweeps 838.5850000000 DOT in one teleport; fees 0.0406217586 DOT (relay delivery 0.0398000000, taken out of the swept DOT, and Asset Hub execution 0.0008217586); the multisig receives 838.5443782414 DOT on Asset Hub, the para account is reaped and the manager keeps its own DOT.
The relay leg reverted, so no downward message went to Asset Hub.
