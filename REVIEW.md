<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 asset return: the call for review

Built from Polkadex #13667676 (2026-12-14 06:42:12 UTC), Asset Hub #24381849 (spec 2007001) and relay #34301381 (spec 2007001).
Built twice at these heads, the second time from a separately fetched Polkadex snapshot: every output file is byte-identical.

## What the call does

The call C (0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420, 52901 bytes) runs on Asset Hub as Root: through the Whitelisted Caller track with the Fellowship's whitelist, or on the Root track. It does two things, and the second schedules a clean-up on the relay.

1. It schedules 3 parts, to run 1, 2 and 12 relay blocks after C. Each part is `utility.dispatch_as` from the para 2040 sovereign account on Asset Hub (13cKp89VtmJboAps452NZLkp49hjFVFUS24D7J9NP6v4gdaN, "sibl" + 2040) with a `utility.force_batch` of transfers.
   - Parts 1 and 2 pay 1259 lines with `transfer_keep_alive`: DOT 475, USDT 583, USDC 2, DED 144, PINK 55. They pay the Polkadex balances at #13667676 (DOT 448, USDT 582, USDC 2, DED 144, PINK 55 lines), the DOT that 9 accounts sent to 2040 from the relay after its last block, 1 withdrawal burned on Polkadex after 2040's last block, and deposits Polkadex approved but never credited (DOT 17, USDT 1 lines). 14 more lines give 0.0100000000 DOT to DED or PINK recipients that have no DOT on Asset Hub, so they can hold those tokens.
   - Part 3 empties the sibling account with 7 `transfer_all` calls, ending with DOT: the remainders of the five assets go to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK, and the account is reaped.
   - Part 3 is scheduled 10 relay blocks after part 2, so that it runs after the payouts. This is a margin, not a guarantee: the Asset Hub scheduler postpones a task that does not fit in the weight left in a block and goes on to later tasks that are due, so the sweep would run first only if a payout part were postponed 10 relay blocks in a row. Each payout part declares at most half of the scheduler's MaximumWeight, so it fits in any block where the scheduler has nothing else heavy to run. Should it happen anyway, the payout lines left would fail for want of funds and their amounts would be with the multisig instead.
2. It sends one XCM to the relay (UnpaidExecution, then Transact as Superuser) with a `utility.batch_all` of seven calls, run as Root:
   - `hrmp.force_clean_hrmp(2040, 8, 10)` and `registrar.deregister(2040)`;
   - `utility.dispatch_as_fallible` from the para account (13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne) with `balances.transfer_all` to the multisig (201.0000000000 DOT);
   - `balances.force_unreserve` of the 637.5850000000 DOT registration deposit on the manager (12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ), then `utility.dispatch_as_fallible` from the manager with `balances.transfer_keep_alive` of exactly 637.5850000000 DOT to the multisig, so the manager keeps its 1.0000000000 DOT;
   - `scheduler.schedule_named_after` of the clean-up below, 14400 blocks after, priority 63, no period, named 0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea (blake2-256 of "para 2040 refund clean-up"). The scheduler runs it 14401 relay blocks after the relay leg, about a day later, as Root;
   - `scheduler.set_retry_named` on that task: 24 retries, 600 blocks apart.

   `batch_all` and `dispatch_as_fallible` make the relay leg all or nothing: if either transfer fails, none of it stays, so the deposit is never released without being moved.
3. The clean-up, on the relay as Root, is `registrar.deregister(2040)` alone, and it moves no DOT. Since relay spec 2007001, `registrar.deregister` only schedules the offboarding of an on-demand para and records its deposit in `Registrar.PendingRefunds` until the para is offboarded, at the second session change after the call (at most about 8 hours later). The relay leg has already moved the deposit, so that entry is stale. The clean-up's `deregister` removes it; its unreserve of the recorded 637.5850000000 DOT finds nothing reserved on the manager and moves nothing. If it runs before 2040 is offboarded it fails with `CannotDeregister`, nothing changes, and the scheduler retries it, as an unnamed task, every 600 blocks up to 24 times. Only Root can cancel the task.

No path leaves the deposit claimable: it leaves the manager in the relay leg, in the same `batch_all` that deregisters 2040, and from then on the manager has 1.0000000000 DOT free and nothing reserved. Once 2040 is offboarded, the stale entry can also be cleared before the clean-up, by another referendum or by the manager signing `registrar.deregister(2040)` itself (the para lock does not stop it). Either way its unreserve finds nothing and nothing moves, and the clean-up then returns Ok with nothing left to do. As the account stands the manager cannot even pay the fee for that: its free balance is the existential deposit, and the node refuses its signed call as unable to pay.

At the build head the manager has exactly the 637.5850000000 DOT deposit reserved, and no holds, named reserves, freezes or locks; the build checks this and stops otherwise. The clean-up's unreserve reaches whatever is reserved on the manager when it runs. If the manager key holder took on a new reserve or hold on the relay during that day (it would first need DOT for the fee), the clean-up would release up to 637.5850000000 DOT of it into the manager's own free balance. No DOT would leave the manager and the multisig would not be touched; only the pallet that took that reserve would find less reserved than it recorded.

Checked once on a fork of the relay at the build head, outside the four paths below (probe13.mjs; its log is run-logs/probe13.log), after the relay leg and two session changes. The manager's own signed `registrar.deregister(2040)` is refused as the account stands (1010 invalid payment: it cannot pay the fee). After a 1 DOT top-up it goes through: PendingRefunds(2040) is cleared, its unreserve releases 0.0000000000 DOT, and the manager pays only the fee. The clean-up then returns Ok with nothing left to do and moves no DOT. In a second branch the manager tries to take on a new reserve before the clean-up (`proxy.add_proxy` after a 30 DOT top-up): it takes a proxy deposit of 20.0410000000 DOT. The clean-up then returns Ok, and its unreserve releases 20.0410000000 DOT of that deposit into the manager's free balance (manager reserved 20.0410000000 -> 0.0000000000 DOT); the multisig is unchanged.

Every part declares at most 50% of the scheduler's MaximumWeight (ref_time 1600000000000, proof_size 8388608) in both dimensions.

## Totals on Asset Hub

| Asset | Lines | Paid by lines | Top-ups | To the multisig |
|---|---|---|---|---|
| DOT | 475 | 6627.3758729226 | 0.1400000000 | 982.4367540915 |
| USDT | 583 | 26393.653930 | 0.000000 | 21608.329364 |
| USDC | 2 | 1.520000 | 0.000000 | 0.100002 |
| DED | 144 | 12463322.2242199769 | 0.0000000000 | 8456.4571696131 |
| PINK | 55 | 1289842.9938654137 | 0.0000000000 | 98368.1969905763 |

On the relay the multisig receives 838.5850000000 DOT, all of it in the relay leg: the para account's 201.0000000000 DOT and the manager's 637.5850000000 DOT deposit. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.

## Hashes and sizes

| Item | blake2-256 | Bytes |
|---|---|---|
| C, the preimage to note (call.hex) | 0x460046fc6db3a09ace3d4b3116dc061a5d93123c8d1af2a0cf55688eed280420 | 52901 |
| Part 1 (part-1.hex), 49.95% proof_size, 13.13% ref_time; the scheduler stores it as a preimage when C runs | 0x45ea548bf9e4b06a0feddd4810810834c84d8c073ef06fb39726a8584ba473fb | 35781 |
| Part 2 (part-2.hex), 29.01% proof_size, 8.47% ref_time; the scheduler stores it as a preimage when C runs | 0x8a281a1907e122a6c3027af8e679a264a33c35ac86e1584d2fd39c758904facb | 16465 |
| Part 3 (part-3.hex), 0.45% proof_size, 0.24% ref_time; the scheduler stores it as a preimage when C runs | 0x0069a0d44b3f194a8e885e8178f6cdc08aea4149a3d0103d8acb67ca382d4302 | 301 |
| Relay call inside the XCM (relay-call.hex) | 0x21539afa1cfd43726b2e1fc0bc957a09c88539a46aba85bcff8bf56a3ef1091b | 309 |
| Clean-up call, scheduled inline by the relay call (relay-follow-up.hex) | 0x9e65158b96a64c33b59a709f09bf0691534c1fc0821a11ef93ca199e2ae096b3 | 6 |
| Whitelisted Caller proposal: whitelist.dispatch_whitelisted_call(C, 52901, weight witness) | 0x4e9f7a90c4380e7fb40cf5968ef576e176ccac0e64d90bfa3036c4e7f50f845b | 47 |
| Fellowship: whitelist.whitelist_call(C) | 0xa4253af1c0285a8b418981ef02a2958908da4fcdde4b1eaf6b7b094f9de45c1d | 34 |
| Root track fallback: referenda.submit with C as a Lookup | 0x9d8c301f5eb19af52eea90a33b704cbf50eee2da149933a092ad79969db9c8b9 | 46 |

C declares ref_time 574689432 and proof_size 157625. The Whitelisted Caller proposal passes twice that as its weight witness (ref_time 1149378864, proof_size 315250), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The proposal's declared weight grows by the same amount (the enactment needs it free in the scheduler: 4.43% of MaximumWeight in proof_size); the weight C actually uses is what is charged. Deposits: preimage 0.9296500000 DOT (measured on the fork), submission 10.0000000000 DOT, decision 10000.0000000000 DOT (Whitelisted Caller) or 100000.0000000000 DOT (Root).

## Fork rehearsal

Chopsticks forks of Asset Hub #24381849 and the relay #34301381, one fresh pair per path.

| Path | Gates |
|---|---|
| Whitelisted Caller, whitelisted before submission | 41/41 |
| Whitelisted Caller, whitelisted only after enactment (deferred dispatch, then a signed account with no role dispatches) | 46/46 |
| Root track | 39/39 |
| Whitelisted Caller with two lines broken just before enactment (one recipient reaped, one USDT account Blocked) | 42/42 |

In every path the preimage is noted by a signed account, the referendum is submitted with its decision deposit, and the enactment, the parts, the relay leg and the clean-up run through the pallets. These are set on the fork instead:
- the tally and confirmation (in storage), and the Fellowship origin of whitelist_call (an agenda entry with that XCM origin);
- on the Root track, the 14,400-block enactment wait (the enactment task is moved forward in the agenda);
- on the relay, the time to the two session changes: Timestamp.Now is moved to the slot before the next BABE epoch (chopsticks takes each block's slot from it), so the next block opens the epoch, pallet_session rotates and the paras pallet runs its session change; in the second one it offboards 2040;
- on the relay, just before each session change, the ParasDisputes.Included entries of the session that leaves the dispute window are marked deleted on the fork. That session change prunes exactly those entries (one per parachain candidate included in that session); chopsticks would fetch them from the public node one request per key, which takes hours. The pruning itself still runs and moves LastPrunedSession;
- on the relay, the 14400-block wait for the clean-up: one block is built at the block before the clean-up's with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it so the scheduler does not walk the empty agendas in between; the clean-up's own block is an ordinary block. The relay agenda held no other task in the skipped range.

If the Fellowship whitelists C only after enactment, the enactment stores a deferral that stays open 403200 relay blocks (28 days); once C is whitelisted, any signed account can dispatch it as Root and pays no fee. The deferred path rehearses exactly this, including a refused attempt before the whitelist.

The gates check, among others: every line's balance change equals its amount; the sweep part ran after every payout part; the sibling account is reaped and holds no asset account; the multisig's changes equal the expected sweep. On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding, and the multisig gains 838.5850000000 DOT in the relay leg (the para account's 201.0000000000 DOT and the 637.5850000000 DOT deposit); the deposit moves exactly once (one Unreserved of 637.5850000000 DOT on the manager, one transfer of 637.5850000000 DOT from the manager to the multisig, two transfers to the multisig in all); the manager keeps 1.0000000000 DOT free with nothing reserved; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (no balance event but an Unreserved of 0 on the manager), leaves no task behind, and the multisig ends 838.5850000000 DOT up in all, the deposit counted once. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig.

## How to reproduce

Tools: Python 3 with substrate-interface for the snapshot; Node 22 with @polkadot/api 16.5.6 and @acala-network/chopsticks 1.5.2 for the rest.

1. Polkadex snapshot: `python snapshot_pdex.py --block-hash 0xa30a34298c65360d477a859f8c86c19afabd8f54f300770c38d6c4590908f296`
2. Build: `node build.mjs --snapshot out/call-13667676/pdex-snapshot.json --ah-block 0xb46b497fa8822caa7be7fdc1597cce29bcc71fed4bb25bc1be935c438fa63ae1 --relay-block 0xed7b1cf068bd9597706b1fbf6644548a9e16ad2d16cc7e101e5f9c95aef1d69a`, then compare call.hex with C above.
3. Rehearse each path on fresh forks, then judge it: `node rehearse.mjs --call-dir out/call-13667676 --mode whitelisted` and `node verdict.mjs --call-dir out/call-13667676 --mode whitelisted`; the same for deferred, root and negative.

Rebuilding at another Polkadex block gives another list and another hash; the heads above pin this build.

The scripts that built and rehearsed this call are in scripts/:

| Script | sha256 |
|---|---|
| snapshot_pdex.py | 05f8d701053dc344eb823f80b41127d5df7d922b99f29328acbc863366ea4bf9 |
| build.mjs | edfdee7491a9a2e1c094976a410a5fecff39801f3d7fac8c9be94420ebb4de32 |
| relayleg.mjs | 7d4251d7f541cf2f450b22fe19a21d3b329d06cc00e3a9765ed45fcc25111939 |
| rehearse.mjs | 83219cb6f442e0f6141e6c3b539b7bf91dfa4d36b4a5f98d3730b4f925bc6859 |
| verdict.mjs | 498e1fc853a61680fe43ca48a57b0abdd060453ba9dae6d2fa3142c0979e8a46 |
| forks.mjs | 3bfc6d2c1a994d8ad2d6cbfedd84469dac263f762e7fabef0088f154c45e8117 |
| lib.mjs | de6d68a62425f06d5830f57ea5dce4fd845e12a5c62266bc5763cd118be89d65 |
| report.mjs | f5e6273c82edd56635b27b24f2b8ee59d7b2a2bf987a36257f0640f2f5f71260 |
| determinism.mjs | de3b027a39896a91b137e00275b6cd84f98e0e200ca89539e896eb6bbe73c470 |
| diff.mjs | a6f890719c9e9504e95f52badd124af32c176843f3425bebb46824c233235575 |
| review.mjs | a236162c914c1eecfa177b2091a3cd9e9fa9f24119f0a5dcaa7c03159850e5b7 |
| probe13.mjs | 4a51eee8be4a69d6d3b558ec0fcb0f07c974482c5642d90700046fb38c511097 |
| package.json | ff1362d497aa8358e393a7f8272f7b640b822f03b22b82a054071651ce665ab6 |
| package-lock.json | 4be689330bf5469391530cc3e523185f5f32756475c60b57590b028b381bb39e |
