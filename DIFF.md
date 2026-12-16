<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 call: changes from earlier builds

New: 0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb, 53026 bytes, 3 parts, Polkadex #13667676.

## Against 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c (Polkadex #13667676)

Old: 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c, 53017 bytes, 3 parts. New: 0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb, 53026 bytes, 3 parts.

| Chain | Old | New |
|---|---|---|
| Polkadex | #13667676 spec 394 | #13667676 spec 394 |
| Asset Hub | #24381849 spec 2007001 | #24381849 spec 2007001 |
| Relay | #34301381 spec 2007001 | #34301381 spec 2007001 |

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

None: every line pays the same account the same amount as in the old build. Part 3 has the same hash as in the old build.

### Other changes

- Files: changed list.csv, part-1.hex, part-2.hex, relay-call.hex, call.hex, wrappers.json, hashes.json; byte-identical part-3.hex, relay-follow-up.hex. list.csv has the same rows as before, in a new order: the order of the parts.
- Polkadex snapshot (the same block, #13667676): fields added: late_withdrawals, never_pay, swap_pools; dropped: endpoint, sweep_account; the same: accounts, assets, block, block_time_utc, chain, decimals, hash, holders, late_deposits, late_withdrawal, multisig, old_deposits, spec.
- Exclusions, by reason (old -> new; 343 -> 364 in all): "below the Asset Hub minimum" 336 -> 334; "never paid: its DOT was blocked in August 2026 after Council motion 133" 0 -> 21; "swap pool account (Polkadex AssetConversion pool PDEX/DOT, lp token 256002): no key signs for it on Asset Hub" 0 -> 1; "swap pool account (Polkadex AssetConversion pool PDEX/USDT, lp token 256001): no key signs for it on Asset Hub" 0 -> 1.
- Parts: 881+0 (49.95%), 392+0 (29.01%), 0+7 (0.45%) -> 690+0 (36.43%), 583+0 (43.76%), 0+7 (0.46%) (lines+sweeps, proof_size % of MaximumWeight).
- Parts chained (15 Dec, after review). Before, C scheduled all 3 parts at once, with `schedule_after` 1, 2, 12, so they ran 2, 3, 13 relay blocks after C, and their order was a margin: a postponed payout part could run after the next one, or after the sweep. Now C schedules part 1, and each payout part is a `utility.batch_all` of its `dispatch_as` and the `schedule_after(1)` of the next part, so a part exists only once the part before it has run. The lines are regrouped so no part needs another: part 1 pays DOT, the top-ups, USDC, DED, PINK (690 lines), part 2 pays USDT (583 lines). Before: part 1 881 lines (DOT, USDT), part 2 392 lines (USDT, USDC, DED, PINK).
- Whitelisted Caller weight witness: ref_time 1738340070, proof_size 322746 (twice C's weight) -> ref_time 1185419286, proof_size 117634 (twice C's weight), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The Whitelisted Caller proposal's hash changes with it.
- Relay call: 0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d (353 bytes) -> 0xc42c616b9bff1086fd71b032b92766538c7eda177248d63f8c03d91809fa5f76 (359 bytes); deposit 637.5850000000 -> 637.5850000000 DOT, HRMP 8/10 -> 8/10, multisig receives 0.0000000000 DOT on the relay and 839.5443782414 DOT on Asset Hub -> 0.0000000000 DOT on the relay and 838.5443782414 DOT on Asset Hub.
- Relay leg, the manager's step (changed 15 Dec, after review): `balances.transfer_all` (keep_alive false) of all the manager held to the para account becomes `balances.transfer_keep_alive` of exactly the 637.5850000000 DOT deposit, and the program withdraws 838.5850000000 DOT instead of 839.5850000000 (the para account's 201.0000000000 DOT and the deposit). The manager keeps its own 1.0000000000 DOT on the relay instead of being emptied and reaped. Before, a reserve the manager's key holder took on before the leg (a proxy, after DOT was sent to the manager) kept its last DOT out of the transfer, so the fixed withdrawal failed and `batch_all` reverted the whole leg. Now the leg moves only amounts that Root controls, so nothing the manager does can revert it; the variant-b-proxy-old and variant-b-proxy smokes and the proxy path run that case.
- What the multisig receives from the relay leg: 839.5443782414 -> 838.5443782414 DOT on Asset Hub, the manager's own 1.0000000000 DOT less; fees 0.0406217586 -> 0.0406217586 DOT.
- C: 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c (53017 bytes) -> 0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb (53026 bytes): the XCM to the relay carries the new relay call; the parts are chained, so C schedules only part 1; the parts changed.

### Result

Every change is explained by on-chain state at the two sets of heads, and every asset reconciles.
