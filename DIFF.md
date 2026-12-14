<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 call: changes from earlier builds

New: 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420, 52901 bytes, 3 parts, Polkadex #13667676.

## Against 0x03c037b6ee1c7804833d8eae06dc7b7b38b1a40d09876c37f02f23746e24ce11 (Polkadex #13653721)

Old: 0x03c037b6ee1c7804833d8eae06dc7b7b38b1a40d09876c37f02f23746e24ce11, 52853 bytes, 3 parts. New: 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420, 52901 bytes, 3 parts.

| Chain | Old | New |
|---|---|---|
| Polkadex | #13653721 spec 394 | #13667676 spec 394 |
| Asset Hub | #24300216 spec 2007001 | #24381849 spec 2007001 |
| Relay | #34273401 spec 2007001 | #34301381 spec 2007001 |

### Lines and totals per asset

| Asset | Lines | Paid by lines | Top-ups | Held by the sibling | Multisig receives |
|---|---|---|---|---|---|
| DOT | 489 -> 489 | 6627.3758729226 -> 6627.3758729226 (0.0000000000) | 0.1400000000 -> 0.1400000000 | 7609.9526270141 -> 7609.9526270141 | 982.4367540915 -> 982.4367540915 (0.0000000000) |
| USDT | 583 -> 583 | 26393.653930 -> 26393.653930 (0.000000) | 0.000000 -> 0.000000 | 48001.983294 -> 48001.983294 | 21608.329364 -> 21608.329364 (0.000000) |
| USDC | 2 -> 2 | 1.520000 -> 1.520000 (0.000000) | 0.000000 -> 0.000000 | 1.620002 -> 1.620002 | 0.100002 -> 0.100002 (0.000000) |
| DED | 144 -> 144 | 12463322.2242199769 -> 12463322.2242199769 (0.0000000000) | 0.0000000000 -> 0.0000000000 | 12471778.6813895900 -> 12471778.6813895900 | 8456.4571696131 -> 8456.4571696131 (0.0000000000) |
| PINK | 55 -> 55 | 1289842.9938654137 -> 1289842.9938654137 (0.0000000000) | 0.0000000000 -> 0.0000000000 | 1388211.1908559900 -> 1388211.1908559900 | 98368.1969905763 -> 98368.1969905763 (0.0000000000) |

| Asset | Line counts by kind, old -> new | Polkadex holders | Polkadex supply | Multisig change, reconciled |
|---|---|---|---|---|
| DOT | holder 448 -> 448, late_sender 9 -> 9, late_withdrawal 1 -> 1, old_deposit 17 -> 17, topup 14 -> 14 | 657 -> 657 | unchanged | held 0.0000000000, lines 0.0000000000, top-ups 0.0000000000: yes |
| USDT | holder 582 -> 582, old_deposit 1 -> 1 | 710 -> 710 | unchanged | held 0.000000, lines 0.000000, top-ups 0.000000: yes |
| USDC | holder 2 -> 2 | 4 -> 4 | unchanged | held 0.000000, lines 0.000000, top-ups 0.000000: yes |
| DED | holder 144 -> 144 | 145 -> 145 | unchanged | held 0.0000000000, lines 0.0000000000, top-ups 0.0000000000: yes |
| PINK | holder 55 -> 55 | 57 -> 57 | unchanged | held 0.0000000000, lines 0.0000000000, top-ups 0.0000000000: yes |

### Changed lines (0)

None: every line pays the same account the same amount as in the old build. Parts 1, 2 and 3 have the same hash as in the old build.

### Other changes

- Parts: 881+0 (49.95%), 392+0 (29.01%), 0+7 (0.45%) -> 881+0 (49.95%), 392+0 (29.01%), 0+7 (0.45%) (lines+sweeps, proof_size % of MaximumWeight).
- Part offsets (relay blocks after C runs): +1, +2, +3 -> +1, +2, +12. The sweep part now runs 10 relay blocks after the last payout part, so a payout part the scheduler postpones has that many blocks to run before the sweep.
- Whitelisted Caller weight witness: ref_time 574689432, proof_size 157625 (C's weight) -> ref_time 1149378864, proof_size 315250 (twice C's weight), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The Whitelisted Caller proposal's hash changes with it.
- Relay call: 0x1f3487fc781daa27dd61cdd26a3555ba900508a1fe1504d80d990d93129533a6 (261 bytes) -> 0x21539afa1cfd43726b2e1fc0bc957a09c88539a46aba85bcff8bf56a3ef1091b (309 bytes); deposit 637.5850000000 -> 637.5850000000 DOT, HRMP 8/10 -> 8/10, multisig receives 838.5850000000 -> 838.5850000000 DOT on the relay.
- Relay leg: the 637.5850000000 DOT deposit now moves in the relay leg itself. After `registrar.deregister(2040)` and the para account's transfer, the relay call has `balances.force_unreserve` of the deposit on the manager, then `utility.dispatch_as_fallible` from the manager with `balances.transfer_keep_alive` of exactly 637.5850000000 DOT to the multisig, all in the same `batch_all`. The earlier build moved it with its day-later follow-up (the second `deregister` returned the deposit to the manager, then the manager's transfer), which left a window between offboarding and the follow-up in which the manager could release the deposit itself (after receiving DOT for the fee). The multisig now receives all 838.5850000000 DOT with the relay leg (before: 201.0000000000 with the relay leg and 637.5850000000 with the follow-up), and the manager keeps its free balance with nothing reserved.
- Relay task: the follow-up (0x725aa431641169bfc7824e5c1545a5ebbf404579e779b24aeea607bf24a7dd79, "para 2040 deposit refund", 0x83a48304db731ae5930e4e5a51fff14b6510c16b836c366eed933b7de579ac41, 87 bytes) is replaced by a clean-up (0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea, "para 2040 refund clean-up", 0x9e65158b96a64c33b59a709f09bf0691534c1fc0821a11ef93ca199e2ae096b3, 6 bytes), with the same timing: 14401 relay blocks after the relay leg, 24 retries every 600 blocks, priority 63. It is `registrar.deregister(2040)` alone: it removes the stale `Registrar.PendingRefunds(2040)` entry, and its unreserve finds nothing reserved on the manager, so it moves no DOT.
- C: 0x03c037b6ee1c7804833d8eae06dc7b7b38b1a40d09876c37f02f23746e24ce11 (52853 bytes) -> 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420 (52901 bytes): the XCM to the relay carries the new relay call; the parts are scheduled at other offsets.

### Result

Every change is explained by on-chain state at the two sets of heads, and every asset reconciles.
