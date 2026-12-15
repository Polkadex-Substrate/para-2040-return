<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 asset return: the call for review

Built from Polkadex #13667676 (2026-12-14 06:42:12 UTC), Asset Hub #24381849 (spec 2007001) and relay #34301381 (spec 2007001).
Built twice at these heads, the second time from a separately fetched Polkadex snapshot: every output file is byte-identical.
Relay leg: decided 14 Dec: everything the para account and the manager hold on the relay, the manager's own DOT included, goes to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK on Asset Hub in one teleport, its fees paid out of the DOT itself, and both accounts are reaped; C also sweeps the manager's DOT on Asset Hub to the multisig (the manager's funds were raised for the project and belong to no individual). The setting is RELAY_DOT_DESTINATION (asset_hub_sweep) at the top of build.mjs.

## What the call does

The call C (0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c, 53017 bytes) runs on Asset Hub as Root: through the Whitelisted Caller track with the Fellowship's whitelist, or on the Root track. It does two things, and the second schedules a clean-up on the relay.

1. It schedules 3 parts, to run 1, 2 and 12 relay blocks after C. Each part is `utility.dispatch_as` from the para 2040 sovereign account on Asset Hub (13cKp89VtmJboAps452NZLkp49hjFVFUS24D7J9NP6v4gdaN, "sibl" + 2040) with a `utility.force_batch` of transfers.
   - Parts 1 and 2 pay 1259 lines with `transfer_keep_alive`: DOT 475, USDT 583, USDC 2, DED 144, PINK 55. They pay the Polkadex balances at #13667676 (DOT 448, USDT 582, USDC 2, DED 144, PINK 55 lines), the DOT that 9 accounts sent to 2040 from the relay after its last block, 1 withdrawal burned on Polkadex after 2040's last block, and deposits Polkadex approved but never credited (DOT 17, USDT 1 lines). 14 more lines give 0.0100000000 DOT to DED or PINK recipients that have no DOT on Asset Hub, so they can hold those tokens.
   - Part 3 empties the sibling account with 7 `transfer_all` calls, ending with DOT: the remainders of the five assets go to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK, and the account is reaped.
   - Part 3 is scheduled 10 relay blocks after part 2, so that it runs after the payouts. This is a margin, not a guarantee: the Asset Hub scheduler postpones a task that does not fit in the weight left in a block and goes on to later tasks that are due, so the sweep would run first only if a payout part were postponed 10 relay blocks in a row. Each payout part declares at most half of the scheduler's MaximumWeight, so it fits in any block where the scheduler has nothing else heavy to run. Should it happen anyway, the payout lines left would fail for want of funds and their amounts would be with the multisig instead.
2. It sends one XCM to the relay (UnpaidExecution, then Transact as Superuser) with a `utility.batch_all` of seven calls, run as Root:
   - `hrmp.force_clean_hrmp(2040, 8, 10)` and `registrar.deregister(2040)`;
   - `balances.force_unreserve` of the 637.5850000000 DOT registration deposit on the manager (12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ), then `utility.dispatch_as_fallible` from the manager with `balances.transfer_all` (keep_alive false) to the para account (13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne): all the manager holds, the deposit and its own 1.0000000000 DOT, so the manager is emptied and reaped;
   - `utility.dispatch_as_fallible` from the para account with `xcm_pallet.execute` of one XCM program (max weight 5 times the program's weight): WithdrawAsset of 839.5850000000 DOT (the para account's 201.0000000000 DOT, the deposit and the manager's 1.0000000000 DOT), then InitiateTeleport of all of it to Asset Hub (para 1000), where it buys execution and is deposited to the Council multisig. The amount is fixed: the para account and the deposit only Root can move, and the manager's own DOT is the relay's existential deposit, which the manager cannot move while the deposit is reserved (the reserve holds a consumer reference, so its reducible balance is 0 and it cannot even pay a fee; the build checks it holds exactly that);
   - `scheduler.schedule_named_after` of the clean-up below, 14400 blocks after, priority 63, no period, named 0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea (blake2-256 of "para 2040 refund clean-up"). The scheduler runs it 14401 relay blocks after the relay leg, about a day later, as Root;
   - `scheduler.set_retry_named` on that task: 24 retries, 600 blocks apart.

   The teleport goes to Asset Hub (para 1000), to the multisig's 32 bytes there: the same Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK as on the relay, on the chain where its signers act (none of them holds DOT on the relay). It burns the DOT on the relay and sends Asset Hub one message. The program has no PayFees and no jit_withdraw, so the relay takes its delivery fee out of the teleported DOT and nothing is held back on the relay for it: the para account and the manager both end at 0 and are reaped. Asset Hub takes the same amount out of its teleport check account (the DOT it counts as held on the relay), pays its execution fee out of it (BuyExecution offers up to 10.0000000000 DOT and the unused part is deposited with the rest) and deposits the rest to the multisig. A higher delivery fee, or an execution fee up to the 10.0000000000 DOT offered, only lowers what the multisig receives; the leg does not fail for it.

   `batch_all` and `dispatch_as_fallible` make the relay leg all or nothing: if the manager's transfer or the teleport fails, none of it stays, so the deposit is never released without being sent.
3. The clean-up, on the relay as Root, is `registrar.deregister(2040)` alone, and it moves no DOT. Since relay spec 2007001, `registrar.deregister` only schedules the offboarding of an on-demand para and records its deposit in `Registrar.PendingRefunds` until the para is offboarded, at the second session change after the call (at most about 8 hours later). The relay leg has already moved the deposit, so that entry is stale. The clean-up's `deregister` removes it; its unreserve of the recorded 637.5850000000 DOT finds nothing reserved on the manager and moves nothing. If it runs before 2040 is offboarded it fails with `CannotDeregister`, nothing changes, and the scheduler retries it, as an unnamed task, every 600 blocks up to 24 times. Only Root can cancel the task.

No path leaves the deposit claimable: it leaves the manager in the relay leg, in the same `batch_all` that deregisters 2040, and from then on the manager has no account on the relay (0 DOT, reaped). Once 2040 is offboarded, the stale entry can also be cleared before the clean-up, by another referendum or by the manager signing `registrar.deregister(2040)` itself (the para lock does not stop it). Either way its unreserve finds nothing and nothing moves, and the clean-up then returns Ok with nothing left to do. After the relay leg the manager holds nothing, so it would first need DOT sent to it to pay the fee for that.

At the build head the manager has exactly the 637.5850000000 DOT deposit reserved, and no holds, named reserves, freezes or locks; the build checks this and stops otherwise. The clean-up's unreserve reaches whatever is reserved on the manager when it runs. If the manager key holder took on a new reserve or hold on the relay during that day (it would first need DOT sent to it), the clean-up would release up to 637.5850000000 DOT of it into the manager's own free balance. No DOT would leave the manager and the multisig would not be touched; only the pallet that took that reserve would find less reserved than it recorded.

What the sweep costs and what stays on the relay, from the two chains' dry-run APIs at the build heads (manifest.json, relay.sweep), and checked exactly in every path below: the relay takes 0.0398000000 DOT out of the teleported DOT as its delivery fee and Asset Hub keeps 0.0008217586 DOT as its execution fee, 0.0406217586 DOT in all. The Transact that carries the relay call from Asset Hub is unpaid. Of the 839.5850000000 DOT swept, the multisig receives 839.5443782414 DOT on Asset Hub. Nothing stays on the relay: the para account and the manager are both reaped. Should anyone send DOT to the manager or the para account before the leg, that DOT is not swept: 1 DOT or more stays on the para account, which nobody holds the key for, so only Root can move it; less than the relay's 1 DOT existential deposit is lost as dust when the para account is reaped.

C's third item sweeps the manager's DOT on Asset Hub: `utility.dispatch_as` from the manager (12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ) with `balances.transfer_all` (keep_alive false) to the multisig. At the build head it moves 0.2284645348 of the manager's 0.2384645348 DOT there, and the manager keeps 0.0100000000 DOT: pallet-balances keeps the existential deposit while the account has consumer references (2): its other asset accounts, listed in other_accounts. `dispatch_as` returns Ok whatever the transfer does and `force_batch` runs every item, so a failure there reverts neither the payouts nor anything else.

Checked once on a fork of the relay at the build head, outside the five paths below (probe13.mjs; its log is run-logs/probe13.log), after two session changes, with the relay leg of the earlier build that moved the DOT on the relay (C 0x460046fc, commit 2c22bda of this repository): the deregister, the force_unreserve and the clean-up are the same in this build. The manager's own signed `registrar.deregister(2040)` is refused as the account stands (1010 invalid payment: it cannot pay the fee) (there the manager had only its own 1.0000000000 DOT; in this build the relay leg empties and reaps the manager, so it would first need DOT sent to it, as in the next case). After a 1 DOT top-up it goes through: PendingRefunds(2040) is cleared, its unreserve releases 0.0000000000 DOT, and the manager pays only the fee. The clean-up then returns Ok with nothing left to do and moves no DOT. In a second branch the manager tries to take on a new reserve before the clean-up (`proxy.add_proxy` after a 30 DOT top-up): it takes a proxy deposit of 20.0410000000 DOT. The clean-up then returns Ok, and its unreserve releases 20.0410000000 DOT of that deposit into the manager's free balance (manager reserved 20.0410000000 -> 0.0000000000 DOT); the multisig is unchanged.

Every part declares at most 50% of the scheduler's MaximumWeight (ref_time 1600000000000, proof_size 8388608) in both dimensions.

## Totals on Asset Hub

| Asset | Lines | Paid by lines | Top-ups | To the multisig |
|---|---|---|---|---|
| DOT | 475 | 6627.3758729226 | 0.1400000000 | 982.4367540915 |
| USDT | 583 | 26393.653930 | 0.000000 | 21608.329364 |
| USDC | 2 | 1.520000 | 0.000000 | 0.100002 |
| DED | 144 | 12463322.2242199769 | 0.0000000000 | 8456.4571696131 |
| PINK | 55 | 1289842.9938654137 | 0.0000000000 | 98368.1969905763 |

On Asset Hub the multisig also receives 839.5443782414 DOT from the relay leg's sweep and 0.2284645348 DOT from the manager's sweep in C, on top of the sweep in the table, and nothing on the relay. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.

## Hashes and sizes

| Item | blake2-256 | Bytes |
|---|---|---|
| C, the preimage to note (call.hex) | 0x5c8577e3439e2e128590d22200e9ffeaf17bef3fcc66a7af405ce88d8f25913c | 53017 |
| Part 1 (part-1.hex), 49.95% proof_size, 13.13% ref_time; the scheduler stores it as a preimage when C runs | 0x45ea548bf9e4b06a0feddd4810810834c84d8c073ef06fb39726a8584ba473fb | 35781 |
| Part 2 (part-2.hex), 29.01% proof_size, 8.47% ref_time; the scheduler stores it as a preimage when C runs | 0x8a281a1907e122a6c3027af8e679a264a33c35ac86e1584d2fd39c758904facb | 16465 |
| Part 3 (part-3.hex), 0.45% proof_size, 0.24% ref_time; the scheduler stores it as a preimage when C runs | 0x0069a0d44b3f194a8e885e8178f6cdc08aea4149a3d0103d8acb67ca382d4302 | 301 |
| Relay call inside the XCM (relay-call.hex) | 0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d | 353 |
| Clean-up call, scheduled inline by the relay call (relay-follow-up.hex) | 0x9e65158b96a64c33b59a709f09bf0691534c1fc0821a11ef93ca199e2ae096b3 | 6 |
| Whitelisted Caller proposal: whitelist.dispatch_whitelisted_call(C, 53017, weight witness) | 0x98828414d6566b57892ea0a3e71c51c822d53c2f097514e9e0c0059513d92ba1 | 47 |
| Fellowship: whitelist.whitelist_call(C) | 0x3d833f62918905763470097f7ff2b0e028977fa749b927338f5ece97dc9098e1 | 34 |
| Root track fallback: referenda.submit with C as a Lookup | 0xb112f042df0a1b6bc385f6a33c2861cbd3014e061c52c731fea13384739390be | 46 |

C declares ref_time 869170035 and proof_size 161373. The Whitelisted Caller proposal passes twice that as its weight witness (ref_time 1738340070, proof_size 322746), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The proposal's declared weight grows by the same amount (the enactment needs it free in the scheduler: 4.52% of MaximumWeight in proof_size); the weight C actually uses is what is charged. Deposits: preimage 0.9308100000 DOT (measured on the fork), submission 10.0000000000 DOT, decision 10000.0000000000 DOT (Whitelisted Caller) or 100000.0000000000 DOT (Root).

## Fork rehearsal

Chopsticks forks of Asset Hub #24381849 and the relay #34301381, one fresh pair per path.

| Path | Gates |
|---|---|
| Whitelisted Caller, whitelisted before submission | 49/49 |
| Whitelisted Caller, whitelisted only after enactment (deferred dispatch, then a signed account with no role dispatches) | 54/54 |
| Root track | 47/47 |
| Whitelisted Caller with two lines broken just before enactment (one recipient reaped, one USDT account Blocked) | 50/50 |
| Root track, with the manager's DOT on Asset Hub set to its floor (the existential deposit) just before enactment, as if its key holder had spent all it can there (sweep builds) | 47/47 |

Before the five paths, the relay leg ran alone on a fresh pair of forks, as a smoke test of the sweep (variant_b.mjs; variant-b/report.md): 18/18 checks.

In every path the preimage is noted by a signed account, the referendum is submitted with its decision deposit, and the enactment, the parts, the relay leg and the clean-up run through the pallets. These are set on the fork instead:
- the tally and confirmation (in storage), and the Fellowship origin of whitelist_call (an agenda entry with that XCM origin);
- on the Root track, the 14,400-block enactment wait (the enactment task is moved forward in the agenda);
- in the spent path, the manager's DOT on Asset Hub, set to its floor (the existential deposit its other asset accounts keep) just before enactment, as if its key holder had spent all it can there; the relay is left as it is, since there the manager cannot move its last DOT;
- on the relay, the time to the two session changes: Timestamp.Now is moved to the slot before the next BABE epoch (chopsticks takes each block's slot from it), so the next block opens the epoch, pallet_session rotates and the paras pallet runs its session change; in the second one it offboards 2040;
- on the relay, just before each session change, the ParasDisputes.Included entries of the session that leaves the dispute window are marked deleted on the fork. That session change prunes exactly those entries (one per parachain candidate included in that session); chopsticks would fetch them from the public node one request per key, which takes hours. The pruning itself still runs and moves LastPrunedSession;
- the relay's downward messages to Asset Hub: the forks do not carry them by themselves, so each path reads the message the relay queued for Asset Hub in the relay leg's block and hands it to the next Asset Hub block, a relay block before the first part. Asset Hub processes it through its message queue;
- on the relay, the 14400-block wait for the clean-up: one block is built at the block before the clean-up's with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it so the scheduler does not walk the empty agendas in between; the clean-up's own block is an ordinary block. The relay agenda held no other task in the skipped range.

If the Fellowship whitelists C only after enactment, the enactment stores a deferral that stays open 403200 relay blocks (28 days); once C is whitelisted, any signed account can dispatch it as Root and pays no fee. The deferred path rehearses exactly this, including a refused attempt before the whitelist.

The gates check, among others: every line's balance change equals its amount; the sweep part ran after every payout part; the sibling account is reaped and holds no asset account; the multisig's changes on Asset Hub equal the expected sweep, and for DOT the sweep plus the 839.5443782414 DOT of the relay leg and the manager's 0.2284645348 DOT. C's third item dispatches once as the manager and moves exactly 0.2284645348 DOT to the multisig, leaving the manager 0.0100000000 DOT. On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding; the deposit is released once (one Unreserved of 637.5850000000 DOT on the manager), and the leg's one transfer is all the manager held, to the para account; the para account's XCM program completes; it withdraws exactly the dry run's amount, the relay keeps the dry run's delivery fee out of it and sends one message to Asset Hub, and nothing is trapped; the para account and the manager are both reaped; nothing reaches the multisig on the relay; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. On Asset Hub: the message is the dry run's byte for byte, the 32-byte topic at its end aside; it is processed with success; it takes the swept DOT from the check account, keeps the dry run's execution fee and deposits the rest; the multisig receives exactly 839.5443782414 DOT from it; and the two fees account exactly for the DOT that left the relay and did not reach the multisig. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (the manager has no account left, so its unreserve finds nothing) and leaves no task behind; the multisig on the relay is unchanged to the end, and the para account and the manager stay reaped. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig. The spent path checks the same as the root path, except that C's transfer_all on Asset Hub, run with the manager at its floor, moves nothing and leaves it at the existential deposit.

## How to reproduce

Tools: Python 3 with substrate-interface for the snapshot; Node 22 with @polkadot/api 16.5.6 and @acala-network/chopsticks 1.5.2 for the rest.

1. Polkadex snapshot: `python snapshot_pdex.py --block-hash 0xa30a34298c65360d477a859f8c86c19afabd8f54f300770c38d6c4590908f296`
2. Build: `node build.mjs --snapshot out/call-13667676/pdex-snapshot.json --ah-block 0xb46b497fa8822caa7be7fdc1597cce29bcc71fed4bb25bc1be935c438fa63ae1 --relay-block 0xed7b1cf068bd9597706b1fbf6644548a9e16ad2d16cc7e101e5f9c95aef1d69a --out out/call-13667676` (with RELAY_DOT_DESTINATION asset_hub_sweep at the top of build.mjs, as in scripts/), then compare call.hex with C above.
3. The relay leg alone first: `node variant_b.mjs --call-dir out/call-13667676`.
4. Rehearse each path on fresh forks, then judge it: `node rehearse.mjs --call-dir out/call-13667676 --mode whitelisted` and `node verdict.mjs --call-dir out/call-13667676 --mode whitelisted`; the same for deferred, root, negative and spent.

Rebuilding at another Polkadex block gives another list and another hash; the heads above pin this build.

The scripts that built and rehearsed this call are in scripts/:

| Script | sha256 |
|---|---|
| snapshot_pdex.py | 05f8d701053dc344eb823f80b41127d5df7d922b99f29328acbc863366ea4bf9 |
| build.mjs | 632d4ccf90bfd3a118b2542ced2607f807f38bc42154028ec139b09e493879b3 |
| relayleg.mjs | 3779aa6065522127a9beb055829ef573b7896fddae04141e9158e6a184d553a3 |
| rehearse.mjs | c46a587113962608abd1601fe242cf3910a8fe3b5d9cf9766e4d71cddb52e87a |
| verdict.mjs | bc189ce6bcde271886de779040ae56cacdbe30546a902cb1023235103236a1bf |
| forks.mjs | 3bfc6d2c1a994d8ad2d6cbfedd84469dac263f762e7fabef0088f154c45e8117 |
| lib.mjs | de6d68a62425f06d5830f57ea5dce4fd845e12a5c62266bc5763cd118be89d65 |
| report.mjs | 1daf48ed6899b114ff77b10bd02dab6d5995989bf229ef3dea76ee033c4c9988 |
| determinism.mjs | de3b027a39896a91b137e00275b6cd84f98e0e200ca89539e896eb6bbe73c470 |
| diff.mjs | 2ae3ec688675e798f772fd9c3af5f0329d9a6f9e8d5fe19857ccd38e20bcad97 |
| review.mjs | 766676aef80642113bbe55951f4d20092cca924215e38714515161c970f63eb8 |
| probe13.mjs | 4a51eee8be4a69d6d3b558ec0fcb0f07c974482c5642d90700046fb38c511097 |
| variant_b.mjs | 88d1a7cd7a2d6d61736c0a4b8834f039783483114926e47ef82372d4bc2506ee |
| package.json | ff1362d497aa8358e393a7f8272f7b640b822f03b22b82a054071651ce665ab6 |
| package-lock.json | 4be689330bf5469391530cc3e523185f5f32756475c60b57590b028b381bb39e |
