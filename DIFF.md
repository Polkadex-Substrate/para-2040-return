<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 call: changes from earlier builds

New: 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c, 53017 bytes, 3 parts, Polkadex #13667676.

## Against 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420 (Polkadex #13667676)

Old: 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420, 52901 bytes, 3 parts. New: 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c, 53017 bytes, 3 parts.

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

None: every line pays the same account the same amount as in the old build. Parts 1, 2 and 3 have the same hash as in the old build.

### Other changes

- Files (same heads, same Polkadex snapshot): changed relay-call.hex, call.hex, wrappers.json, hashes.json; byte-identical list.csv, part-1.hex, part-2.hex, part-3.hex, relay-follow-up.hex.
- Parts: 881+0 (49.95%), 392+0 (29.01%), 0+7 (0.45%) -> 881+0 (49.95%), 392+0 (29.01%), 0+7 (0.45%) (lines+sweeps, proof_size % of MaximumWeight).
- Whitelisted Caller weight witness: ref_time 1149378864, proof_size 315250 (twice C's weight) -> ref_time 1738340070, proof_size 322746 (twice C's weight), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The Whitelisted Caller proposal's hash changes with it.
- Relay call: 0x21539afa1cfd43726b2e1fc0bc957a09c88539a46aba85bcff8bf56a3ef1091b (309 bytes) -> 0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d (353 bytes); deposit 637.5850000000 -> 637.5850000000 DOT, HRMP 8/10 -> 8/10, multisig receives 838.5850000000 DOT on the relay -> 0.0000000000 DOT on the relay and 839.5443782414 DOT on Asset Hub.
- Relay leg: everything the para account and the manager hold on the relay now goes to the Council multisig on Asset Hub in one teleport, and both accounts are reaped (decided 14 Dec; the setting is RELAY_DOT_DESTINATION, asset_hub_sweep, at the top of build.mjs). The para account's `balances.transfer_all` to the multisig and the manager's `balances.transfer_keep_alive` of the deposit are replaced by two steps after `balances.force_unreserve` of the 637.5850000000 DOT deposit: `utility.dispatch_as_fallible` from the manager with `balances.transfer_all` (keep_alive false) of all it holds to the para account, then `utility.dispatch_as_fallible` from the para account with `xcm_pallet.execute` of one XCM program (WithdrawAsset, then InitiateTeleport to Asset Hub with BuyExecution and DepositAsset to the multisig; no PayFees, so the fees come out of the DOT itself). The program sweeps 839.5850000000 DOT: the para account's 201.0000000000 DOT and the deposit, which only Root can move, and the manager's own 1.0000000000 DOT, the relay existential deposit, which the manager cannot move while the deposit is reserved. The `batch_all` still has seven calls; the deregister, the HRMP clean-up and the scheduled clean-up with its retries are unchanged.
- What the multisig receives from the relay leg: 839.5443782414 DOT on Asset Hub and nothing on the relay, against 838.5850000000 DOT on the relay before. Fees: relay delivery 0.0398000000 and Asset Hub execution 0.0008217586 DOT, 0.0406217586 DOT in all. Nothing stays on the relay, where the manager kept its own 1.0000000000 DOT before.
- C gains a third item, the one added step on Asset Hub: after the scheduling of the parts and the XCM to the relay, `utility.dispatch_as` from the manager (12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ) with `balances.transfer_all` (keep_alive false) to the multisig. At the build head it moves 0.2284645348 of the manager's 0.2384645348 DOT to the multisig, and the manager keeps 0.0100000000 DOT: pallet-balances keeps the existential deposit while the account has consumer references (2): its other asset accounts, listed in other_accounts. `dispatch_as` returns Ok whatever the transfer does, and `force_batch` runs every item, so a failure there reverts neither the payouts nor anything else. The parts are byte-identical to the old build's, so no payout changes.
- C: 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420 (52901 bytes) -> 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c (53017 bytes): the XCM to the relay carries the new relay call; C gains a third item, the manager's sweep on Asset Hub.

### Result

Every change is explained by on-chain state at the two sets of heads, and every asset reconciles.
