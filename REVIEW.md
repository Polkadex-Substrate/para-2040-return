<!-- Copyright (C) 2026 The Polkadex Authors. -->
# Para 2040 asset return: the call for review

Built from Polkadex #13667676 (2026-12-14 06:42:12 UTC), Asset Hub #24381849 (spec 2007001) and relay #34301381 (spec 2007001).
Built twice at these heads, the second time from a separately fetched Polkadex snapshot: every output file is byte-identical.
Relay leg: decided 14 Dec, changed 15 Dec: what only Root can move on the relay, the para account's DOT and the manager's deposit, goes to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK on Asset Hub in one teleport, its fees paid out of the DOT itself, and the para account is reaped; the manager keeps its own DOT on the relay, so nothing the manager's key holder does can revert the relay leg; C also sweeps the manager's DOT on Asset Hub to the multisig (the manager's funds were raised for the project and belong to no individual). The setting is RELAY_DOT_DESTINATION (asset_hub_sweep) at the top of build.mjs.

The Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK is 3 of these 5 keys: 1MzYc5MyfvS8bD7L21ekQw1az2TvwvgwLkJYYunXPHS2mki, 12CPY3Sx3uns36CiqVCucC3QWtS5vogUrbbYRwbWRY5J1Sjq, 133RTP9HvRbACXgC6vVYajtYo2BE91Wa1Mec9ZyE2rw28PVa, 13WWvUDQEUQRGk3yPTeeXAmkjVZqZasb24fC9Sac5PaPHQmi and 14SmzqdZFnYRttwGrGYLXsgJ574LtYMA4uvTTRwv76e1PqAv. pallet-multisig derives it from the sorted keys and the threshold (createKeyMulti in @polkadot/util-crypto), so anyone can recompute it, and build.mjs checks that these keys give it.

## What the call does

The call C (0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb, 53026 bytes) runs on Asset Hub as Root: through the Whitelisted Caller track with the Fellowship's whitelist, or on the Root track. It is a `utility.force_batch` of three items, which runs each item whatever the others do: the payouts, the relay leg and the sweep of the manager's DOT on Asset Hub do not depend on one another, so none of them holds up the others. The relay leg schedules a clean-up on the relay.

1. It schedules part 1 of 3 with `scheduler.schedule_after(1)`, and each payout part schedules the next part the same way. `schedule_after(1)` puts a task in the agenda 2 relay blocks after the current one, so when no part has to wait the parts run 2, 4 and 6 relay blocks after C. Each part is `utility.dispatch_as` from the para 2040 sovereign account on Asset Hub (13cKp89VtmJboAps452NZLkp49hjFVFUS24D7J9NP6v4gdaN, "sibl" + 2040) with a `utility.force_batch` of transfers, and each payout part is a `utility.batch_all` of that `dispatch_as` and the `schedule_after` of the next part.
   - Parts 1 and 2 pay 1259 lines with `transfer_keep_alive`: DOT 475, USDT 583, USDC 2, DED 144, PINK 55. They pay the Polkadex balances at #13667676 (DOT 448, USDT 582, USDC 2, DED 144, PINK 55 lines), the DOT that 9 accounts sent to 2040 from the relay after its last block, 1 of the 22 withdrawals of these tokens that Polkadex burned after 2040's last block (the other 21 are claims of the account that is never paid, below), and deposits Polkadex approved but never credited (DOT 17, USDT 1 lines). 14 more lines give 0.0100000000 DOT to DED or PINK recipients that have no DOT on Asset Hub, so they can hold those tokens.
   - The lines are grouped so that no part needs another: part 1 pays DOT, the top-ups, USDC, DED and PINK (690 lines), part 2 pays USDT (583 lines). The top-ups run first in their part, before the DED and PINK lines they make possible.
   - Part 3 empties the sibling account with 7 `transfer_all` calls, ending with DOT: the remainders of the five assets go to the Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK, the 1 token of an asset outside the five that 15AkdzR1XwZq87tUYdPdSnBvZpZcEaDYKEhaepLmbRGpYHpa sent to the sibling goes back to that account, and the account is reaped.
   - A part exists only once the part before it has run, so the sweep never runs before a payout part. Each part declares at most half of the scheduler's MaximumWeight, so it fits in any block where the scheduler has nothing else heavy to run, and a part that does not fit waits for the next relay block (the crowded run below). A part that would not fit even in an empty block is dropped for good, and a part that cannot schedule the next one (its agenda full) is undone by its `batch_all`. Either way that part and the parts after it do not run, and their funds stay in the sibling account for a later call instead of going to the multisig.
2. It sends one XCM to the relay (UnpaidExecution, then Transact as Superuser) with a `utility.batch_all` of seven calls, run as Root:
   - `hrmp.force_clean_hrmp(2040, 8, 10)` and `registrar.deregister(2040)`;
   - `balances.force_unreserve` of the 637.5850000000 DOT registration deposit on the manager (12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ), then `utility.dispatch_as_fallible` from the manager with `balances.transfer_keep_alive` of exactly 637.5850000000 DOT to the para account (13YMK2egp37hfa6iW55HShQzog2RY5CNNNQmrLcsWNtVpmne);
   - `utility.dispatch_as_fallible` from the para account with `xcm_pallet.execute` of one XCM program (max weight 5 times the program's weight): WithdrawAsset of 838.5850000000 DOT (the para account's 201.0000000000 DOT and the deposit), then InitiateTeleport of all of it to Asset Hub (para 1000), where it buys execution and is deposited to the Council multisig. Both amounts are fixed, and only Root can move them: nobody holds the para account's key, and the deposit stays reserved until the leg releases it. The manager keeps its own 1.0000000000 DOT on the relay;
   - `scheduler.schedule_named_after` of the clean-up below, 14400 blocks after, priority 63, no period, named 0x068d9bd509d840b6e6ec0c87e6a71604988283dfc6e164e5397e5d731ecf59ea (blake2-256 of "para 2040 refund clean-up"). The scheduler runs it 14401 relay blocks after the relay leg, about a day later, as Root;
   - `scheduler.set_retry_named` on that task: 24 retries, 600 blocks apart.

   The teleport goes to Asset Hub (para 1000), to the multisig's 32 bytes there: the same Council multisig 12kWaqeei9qR6iQKPUckUSPUai5eSX6fFeFGVyRaw1HpfUmK on Asset Hub, where the other returned assets arrive. It burns the DOT on the relay and sends Asset Hub one message. The program has no PayFees and no jit_withdraw, so the relay takes its delivery fee out of the teleported DOT and nothing is held back on the relay for it: the para account ends at 0 and is reaped. Asset Hub takes the same amount out of its teleport check account (the DOT it counts as held on the relay), pays its execution fee out of it (BuyExecution offers up to 10.0000000000 DOT and the unused part is deposited with the rest) and deposits the rest to the multisig. A higher delivery fee, or an execution fee up to the 10.0000000000 DOT offered, only lowers what the multisig receives; the leg does not fail for it.

   `batch_all` and `dispatch_as_fallible` make the relay leg all or nothing: if the manager's transfer or the teleport fails, none of it stays, so the deposit is never released without being sent. The manager's key holder cannot make either fail. The transfer moves exactly the deposit and keeps the manager alive, and while the manager holds anything reserved its free balance stays at or above the existential deposit. So DOT sent to the manager, or a reserve it takes on itself (a proxy, as in the proxy path below), stays with the manager and changes nothing in the leg.
3. The clean-up, on the relay as Root, is `registrar.deregister(2040)` alone, and it moves no DOT. Since relay spec 2007001, `registrar.deregister` only schedules the offboarding of an on-demand para and records its deposit in `Registrar.PendingRefunds` until the para is offboarded, at the second session change after the call (at most about 8 hours later). The relay leg has already moved the deposit, so that entry is stale. The clean-up's `deregister` removes it; its unreserve of the recorded 637.5850000000 DOT finds nothing reserved on the manager and moves nothing. If it runs before 2040 is offboarded it fails with `CannotDeregister`, nothing changes, and the scheduler retries it, as an unnamed task, every 600 blocks up to 24 times. Only Root can cancel the task.

No path leaves the deposit claimable: it leaves the manager in the relay leg, in the same `batch_all` that deregisters 2040, and from then on the manager has its own 1.0000000000 DOT free and nothing reserved. Once 2040 is offboarded, the stale entry can also be cleared before the clean-up, by another referendum or by the manager signing `registrar.deregister(2040)` itself (the para lock does not stop it). Either way its unreserve finds nothing and nothing moves, and the clean-up then returns Ok with nothing left to do. After the relay leg the manager cannot even pay the fee for that as the account stands: its free balance is the 1.0000000000 DOT existential deposit, so it would first need DOT sent to it; the relay probe below runs both cases.

At the build head the manager has the 637.5850000000 DOT deposit reserved and nothing else: no holds, named reserves, freezes or locks (manifest.json, relay.manager_other_reserves). The build records these and does not stop on them, since the relay leg moves only the deposit. The clean-up's unreserve reaches whatever is reserved on the manager when it runs. If the manager's key holder took on a new reserve or hold on the relay before it (once DOT is sent to the manager for the fee), the clean-up would release up to 637.5850000000 DOT of it into the manager's own free balance. No DOT would leave the manager and the multisig would not be touched; only the pallet that took that reserve would find less reserved than it recorded. The proxy path below runs this case, with the proxy added before the relay leg.

What the sweep costs and what stays on the relay, from the two chains' dry-run APIs at the build heads (manifest.json, relay.sweep), and checked exactly in every path below: the relay takes 0.0398000000 DOT out of the teleported DOT as its delivery fee and Asset Hub keeps 0.0008217586 DOT as its execution fee, 0.0406217586 DOT in all. The Transact that carries the relay call from Asset Hub is unpaid. Of the 838.5850000000 DOT swept, the multisig receives 838.5443782414 DOT on Asset Hub. On the relay the para account is reaped and the manager keeps its own 1.0000000000 DOT. DOT anyone sends to the manager before the leg stays with the manager. DOT anyone sends to the para account is not swept: 1 DOT or more stays on the para account, which nobody holds the key for, so only Root can move it; less than the relay's 1 DOT existential deposit is lost as dust when the para account is reaped.

C's third item sweeps the manager's DOT on Asset Hub: `utility.dispatch_as` from the manager (12jYuVktdKEC6C4g4d5fuW9MLgUDbxvJRhMBkhEGyqarUzbQ) with `balances.transfer_all` (keep_alive false) to the multisig. At the build head it moves 0.2284645348 of the manager's 0.2384645348 DOT there, and the manager keeps 0.0100000000 DOT: pallet-balances keeps the existential deposit while the account has consumer references (2): its other asset accounts, listed in other_accounts. `dispatch_as` returns Ok whatever the transfer does and `force_batch` runs every item, so a failure there reverts neither the payouts nor anything else.

Checked once on a fork of the relay at the build head, outside the six paths below (probe13.mjs; its log is run-logs/probe13.log), after two session changes, with the relay leg of an earlier build that moved the DOT on the relay (C 0x460046fc, commit 2c22bda of this repository): the deregister, the force_unreserve, the manager's transfer_keep_alive of exactly the deposit and the clean-up are the same in this build, and there too the manager kept its own DOT. The manager's own signed `registrar.deregister(2040)` is refused as the account stands, with only its own 1.0000000000 DOT, the existential deposit, as after the relay leg of this build (1010 invalid payment: it cannot pay the fee). After a 1 DOT top-up it goes through: PendingRefunds(2040) is cleared, its unreserve releases 0.0000000000 DOT, and the manager pays only the fee. The clean-up then returns Ok with nothing left to do and moves no DOT. In a second branch the manager tries to take on a new reserve before the clean-up (`proxy.add_proxy` after a 30 DOT top-up): it takes a proxy deposit of 20.0410000000 DOT. The clean-up then returns Ok, and its unreserve releases 20.0410000000 DOT of that deposit into the manager's free balance (manager reserved 20.0410000000 -> 0.0000000000 DOT); the multisig is unchanged.

Every part declares at most 50% of the scheduler's MaximumWeight (ref_time 1600000000000, proof_size 8388608) in both dimensions.

## Exclusions, and what can still change

One account is never paid: esrSTmnMFsSBktr9Fn1UkXHh6vDC8DtMDZZkkCNbNpV8e9n5j on Polkadex, 16g4yr8tY4yrLXaDCVZq9rbi3WtKu1g2fdA7EPcf147Q8f2B on Asset Hub and the relay (the same key). Its DOT was blocked in August 2026 after Council motion 133, so none of its claims is paid. Each claim of it is an exclusion with that reason (manifest.json, never_pay and exclusions), so what it would take stays in the sibling and reaches the multisig with the sweep. At this build its claims are 21 withdrawals of 1.0000000000 DOT each, 21.0000000000 DOT in all, that Polkadex burned after 2040's last block, addressed to its own key on Asset Hub. It holds none of the five tokens on Polkadex at #13667676. A balance it held at the snapshot block would be excluded the same way.

Polkadex has 7 AssetConversion pools. No key signs for a pool account on Asset Hub, so each pool account, in both derivations (blake2-256 of the pool id, and of "py/ascon" and the pool id), is an exclusion with its own reason, and the build checks that no line pays one (manifest.json, swap_pools). At #13667676, two pool accounts hold some of the five tokens: the PDEX/USDT pool account 0.000000000044 USDT and the PDEX/DOT pool account 0.000000000019 DOT. Like every exclusion, that reaches the multisig with the sweep.

An asset that reaches the sibling after the build head is not in the call: the sweep part does not take it, so the sibling stays open with it and the 0.0100000000 DOT existential deposit, and the multisig receives that much less DOT. A later call can move both. The extra run below shows this.

USDT, USDC, DED and PINK each have a freezer (manifest.json, asset_hub.assets, roles). If the sibling's account of one of them were frozen before enactment, that asset's lines and its sweep would fail and its tokens would stay in the sibling. Nothing would be lost, but a later call would be needed to pay them.

## Totals on Asset Hub

| Asset | Lines | Paid by lines | Top-ups | To the multisig |
|---|---|---|---|---|
| DOT | 475 | 6627.3758729226 | 0.1400000000 | 982.4367540915 |
| USDT | 583 | 26393.653930 | 0.000000 | 21608.329364 |
| USDC | 2 | 1.520000 | 0.000000 | 0.100002 |
| DED | 144 | 12463322.2242199769 | 0.0000000000 | 8456.4571696131 |
| PINK | 55 | 1289842.9938654137 | 0.0000000000 | 98368.1969905763 |

On Asset Hub the multisig also receives 838.5443782414 DOT from the relay leg's sweep and 0.2284645348 DOT from the manager's sweep in C, on top of the sweep in the table, and nothing on the relay. The clean-up moves nothing. The payout list, one row per line, is list.csv; exclusions with their reasons are in manifest.json.

## Hashes and sizes

| Item | blake2-256 | Bytes |
|---|---|---|
| C, the preimage to note (call.hex) | 0x69a38621437593f187901aaed81df63d829f55037d61dcbed47ef1a4d88a13fb | 53026 |
| Part 1 (part-1.hex), 36.43% proof_size, 9.02% ref_time; the scheduler stores it as a preimage when C runs; its bytes hold part 2 | 0x62e5d518e515903b2d24f2ffa965dd390a8556dcded5ce0174db66a6b6f8a6ec | 52569 |
| Part 2 (part-2.hex), 43.76% proof_size, 12.61% ref_time; the scheduler stores it as a preimage when part 1 runs; its bytes hold part 3 | 0x01a2fb5271f6e39f4740e4487d39283248efb60cb72c56899e9befd96eda4f89 | 24210 |
| Part 3 (part-3.hex), 0.46% proof_size, 0.24% ref_time; the scheduler stores it as a preimage when part 2 runs | 0x0069a0d44b3f194a8e885e8178f6cdc08aea4149a3d0103d8acb67ca382d4302 | 301 |
| Relay call inside the XCM (relay-call.hex) | 0xc42c616b9bff1086fd71b032b92766538c7eda177248d63f8c03d91809fa5f76 | 359 |
| Clean-up call, scheduled inline by the relay call (relay-follow-up.hex) | 0x9e65158b96a64c33b59a709f09bf0691534c1fc0821a11ef93ca199e2ae096b3 | 6 |
| Whitelisted Caller proposal: whitelist.dispatch_whitelisted_call(C, 53026, weight witness) | 0xa01701cf311151aa756e43e937f583f0c02ec1a10363edaa600a8333a8432618 | 47 |
| Fellowship: whitelist.whitelist_call(C) | 0xe0d2d4229eb9ca89e5238f91af955d9ae424d676ff29f2b2f5409941b360fb78 | 34 |
| Fellowship, on the Collectives chain: polkadot_xcm.send to Asset Hub of whitelist.whitelist_call(C) (collectives-whitelist.json) | 0x0c313080e8a68809760dff86f9ec69624968d4158090b596c5ee77863886814d | 51 |
| Root track fallback: referenda.submit with C as a Lookup | 0x8e3b4e5a33c6b8b358c824886bbbda56d8616aae6f2cd9857ee777758e04bdc7 | 46 |

C declares ref_time 592709643 and proof_size 58817. The Whitelisted Caller proposal passes twice that as its weight witness (ref_time 1185419286, proof_size 117634), so a runtime upgrade that raises C's weight before enactment does not fail the dispatch with InvalidCallWeightWitness. The proposal's declared weight grows by the same amount (the enactment needs it free in the scheduler: 2.08% of MaximumWeight in proof_size); the weight C actually uses is what is charged. Deposits: preimage 0.9309000000 DOT (measured on the fork), submission 10.0000000000 DOT, decision 10000.0000000000 DOT (Whitelisted Caller) or 100000.0000000000 DOT (Root).

## Fork rehearsal

Chopsticks forks of Asset Hub #24381849 and the relay #34301381, one fresh pair per path and per run.

| Path | Gates |
|---|---|
| Whitelisted Caller, whitelisted before submission | 55/55 |
| Whitelisted Caller, whitelisted only after enactment (deferred dispatch, then a signed account with no role dispatches) | 60/60 |
| Root track | 53/53 |
| Whitelisted Caller with two lines broken just before enactment (one recipient reaped, one USDT account Blocked) | 56/56 |
| Root track, with the manager's DOT on Asset Hub set to its floor (the existential deposit) just before enactment, as if its key holder had spent all it can there (sweep builds) | 53/53 |
| Whitelisted Caller, with the manager's key holder adding a proxy on the relay before the relay leg (21.941 DOT sent to the manager, then proxy.add_proxy signed by it) | 56/56 |

Two more runs, outside the paths, check the parts under load and an asset sent late:

| Run | Gates |
|---|---|
| Whitelisted Caller, with a Root task of three quarters of MaximumWeight at priority 0 due in the same relay block as part 1 | 49/49 |
| Whitelisted Caller, with 1 unit of an asset outside the five sent to the sibling one block before the sweep part | 49/49 |

Before the six paths, the relay leg ran alone on a fresh pair of forks, as a smoke test of the sweep (variant_b.mjs; variant-b/report.md): 19/19 checks. Two more smokes ran it after the manager's key holder added a proxy on the relay (21.941 DOT sent to the manager, then `proxy.add_proxy` signed by it). With the relay call of the previous build (0xa92b9586772d998423c05b26901bc2498672451597d6c470659c707eea73246d), whose manager sent all it held, the whole leg reverts: 5/5 checks (variant-b-proxy-old/report.md). With this build's relay call the leg runs: 20/20 checks (variant-b-proxy/report.md).

The build also ran on a doctored copy of the snapshot (doctored.mjs; doctored/result.json) in which the never-paid account holds 0.000000000001 DOT and the PDEX/DOT pool account 1.000000000000 DOT on Polkadex: it runs through, both are exclusions with their reasons, and no line pays either.

The Fellowship's call on the Collectives chain (whitelist.mjs; collectives-whitelist.json) is `polkadot_xcm.send` to Asset Hub of an XCM with UnpaidExecution and a Transact of `whitelist.whitelist_call(C)`. Dry-run on Collectives #10341666 as the Fellows origin, it sends one message to Asset Hub, and that message, dry-run on Asset Hub #24381849 as coming from Collectives, whitelists C (Whitelist.CallWhitelisted with its hash).

In every path the preimage is noted by a signed account, the referendum is submitted with its decision deposit, and the enactment, the parts, the relay leg and the clean-up run through the pallets. These are set on the fork instead:
- the tally and confirmation (in storage), and the Fellowship origin of whitelist_call (an agenda entry with that XCM origin);
- on the Root track, the 14,400-block enactment wait (the enactment task is moved forward in the agenda);
- in the spent path, the manager's DOT on Asset Hub, set to its floor (the existential deposit its other asset accounts keep) just before enactment, as if its key holder had spent all it can there; the relay is left as it is;
- in the proxy path, on the relay before the relay leg, the manager's free DOT, set to 21.941 DOT as a transfer to it would; the manager then signs `proxy.add_proxy` (with a mock signature, like every signed call on the forks);
- in the crowded run, a Root task (`utility.with_weight` of a remark, declaring three quarters of MaximumWeight) put at priority 0 in the agenda of part 1's relay block;
- in the extra run, an asset outside the five, created by a signed account, and 1 unit of it minted to the sibling one block before the sweep part;
- on the relay, the time to the two session changes: Timestamp.Now is moved to the slot before the next BABE epoch (chopsticks takes each block's slot from it), so the next block opens the epoch, pallet_session rotates and the paras pallet runs its session change; in the second one it offboards 2040;
- on the relay, just before each session change, the ParasDisputes.Included entries of the session that leaves the dispute window are marked deleted on the fork. That session change prunes exactly those entries (one per parachain candidate included in that session); chopsticks would fetch them from the public node one request per key, which takes hours. The pruning itself still runs and moves LastPrunedSession;
- the relay's downward messages to Asset Hub: the forks do not carry them by themselves, so each path reads the message the relay queued for Asset Hub in the relay leg's block and hands it to the next Asset Hub block, a relay block before the first part. Asset Hub processes it through its message queue;
- on the relay, the 14400-block wait for the clean-up: one block is built at the block before the clean-up's with chopsticks' unsafeBlockHeight, with Scheduler.IncompleteSince set to it so the scheduler does not walk the empty agendas in between; the clean-up's own block is an ordinary block. The relay agenda held no other task in the skipped range.

If the Fellowship whitelists C only after enactment, the enactment stores a deferral that stays open 403200 relay blocks (28 days); once C is whitelisted, any signed account can dispatch it as Root and pays no fee. The deferred path rehearses exactly this, including a refused attempt before the whitelist.

The gates check, among others: every line's balance change equals its amount; each part was scheduled by the one before it (part 1 by C) and ran after it; the sibling account is reaped and holds no asset account; the multisig's changes on Asset Hub equal the expected sweep, and for DOT the sweep plus the 838.5443782414 DOT of the relay leg and the manager's 0.2284645348 DOT. C's third item dispatches once as the manager and moves exactly 0.2284645348 DOT to the multisig, leaving the manager 0.0100000000 DOT. On the relay: the HRMP channels are gone, 2040 is deregistered and offboarding; the deposit is released once (one Unreserved of 637.5850000000 DOT on the manager), and the leg's one transfer is exactly the deposit, from the manager to the para account; the para account's XCM program completes; it withdraws exactly the dry run's amount, the relay keeps the dry run's delivery fee out of it and sends one message to Asset Hub, and nothing is trapped; the para account is reaped, and the manager keeps its own free DOT while its reserved balance falls by exactly the deposit; nothing reaches the multisig on the relay; PendingRefunds holds the stale entry; exactly one clean-up task with its retries is in the agenda. On Asset Hub: the message is the dry run's byte for byte, the 32-byte topic at its end aside; it is processed with success; it takes the swept DOT from the check account, keeps the dry run's execution fee and deposits the rest; the multisig receives exactly 838.5443782414 DOT from it; and the two fees account exactly for the DOT that left the relay and did not reach the multisig. After two session changes 2040 is gone; the clean-up removes PendingRefunds(2040), moves no DOT (its only balance event is at most one Unreserved on the manager) and leaves no task behind; the multisig on the relay is unchanged to the end, and the para account stays reaped. The negative path also runs the clean-up before the session changes: it fails, moves nothing and is queued for a retry, and the retry then succeeds. It checks too that exactly the two broken lines fail and that their amounts reach the multisig. The spent path checks the same as the root path, except that C's transfer_all on Asset Hub, run with the manager at its floor, moves nothing and leaves it at the existential deposit. The proxy path checks the same as the whitelisted path, except that the manager also holds the proxy deposit before the leg and keeps it through the leg, and the clean-up's unreserve then releases it into the manager's free balance. The crowded run checks that part 1 waits one relay block behind the heavier task, that the later parts follow it, and that no line fails. The extra run checks that the sibling keeps the late asset and the existential deposit, and that the multisig receives that much less DOT.

## How to reproduce

Tools: Python 3.12 with the packages pinned in scripts/requirements.txt (`pip install -r requirements.txt`) for the Polkadex side, and Node 22 with the packages pinned in package-lock.json (`npm ci`; @polkadot/api 16.5.6, @acala-network/chopsticks 1.5.2) for the rest. The Python scripts read wss://so.polkadex.ee unless PDEX_ENDPOINT names another Polkadex node.

1. Polkadex snapshot: `python snapshot_pdex.py --block-hash 0xa30a34298c65360d477a859f8c86c19afabd8f54f300770c38d6c4590908f296`. It reads two inputs in scripts/out/ and records their sha256: late-withdrawals.json, which `python late_withdrawals.py` derives from Polkadex, and late-deposits.json, which `node late_deposits.mjs --relay-block 0xed7b1cf068bd9597706b1fbf6644548a9e16ad2d16cc7e101e5f9c95aef1d69a` checks against the relay's queue of messages for 2040.
2. Build: `node build.mjs --snapshot out/call-13667676/pdex-snapshot.json --ah-block 0xb46b497fa8822caa7be7fdc1597cce29bcc71fed4bb25bc1be935c438fa63ae1 --relay-block 0xed7b1cf068bd9597706b1fbf6644548a9e16ad2d16cc7e101e5f9c95aef1d69a --out out/call-13667676` (with RELAY_DOT_DESTINATION asset_hub_sweep at the top of build.mjs, as in scripts/), then compare call.hex with C above.
3. The relay leg alone first: `node variant_b.mjs --call-dir out/call-13667676`, and with the manager adding a proxy first: `node variant_b.mjs --call-dir out/call-13667676 --manager-proxy --out variant-b-proxy` and for the previous build's leg `node variant_b.mjs --call-dir out/call-13667676 --manager-proxy --relay-call <its relay-call.hex> --expect-revert --out variant-b-proxy-old`.
4. Rehearse each path on fresh forks, then judge it: `node rehearse.mjs --call-dir out/call-13667676 --mode whitelisted` and `node verdict.mjs --call-dir out/call-13667676 --mode whitelisted`; the same for deferred, root, negative, spent, proxy, crowded and extra.
5. The doctored snapshot and the Fellowship's call: `node doctored.mjs --call-dir out/call-13667676` and `node whitelist.mjs --call-dir out/call-13667676`.

Rebuilding at another Polkadex block gives another list and another hash; the heads above pin this build. build.mjs reads Asset Hub and the relay at these heads and stops unless each runs its chain's latest runtime, so step 2 can be rerun at these heads only until the next runtime upgrade of either chain.

The scripts that built and rehearsed this call are in scripts/:

| Script | sha256 |
|---|---|
| late_withdrawals.py | fbdfef4e000348d2dfc6d4dc049f55258d391595508c8417f196f17c8db4ebba |
| snapshot_pdex.py | d7723b622af8ebd1acf9efb1d1efb9e9ac7ba43f6810ba332c61e9c474295edf |
| requirements.txt | 10fd65feb915180488c115c183ad004a5a45fbc0f5cc7fbe01169e23b75712cb |
| late_deposits.mjs | e13ff7e849f4089c56eab862c8ef4e6b0d326f1e700226610c34dcc6b910c8f6 |
| build.mjs | c697b4ae5f0551172b3e938b75441507d779158c6387615d5229170b6ab0d493 |
| relayleg.mjs | dff15884b40c1843b2402d2b1a9b699310e3f76c75919dc83b58410a2f3c8273 |
| rehearse.mjs | 21c0398c21eb7ab17887ab35e286ff57c47097cc75bdac492be6bc88f3868df5 |
| verdict.mjs | 26255078e67d148200c6b44fb6831a3e269c55055e55a89309f092d06c76657e |
| forks.mjs | 5f19c5a6de6b85ecfc478071ad1a394583160c4643827903639587d556794b8b |
| lib.mjs | 8f361db58a2a917cf811ac55b02ac9547a11bef67eb7eaa9308b85af3ce00ac5 |
| report.mjs | af8df5579cf32ad770d8b8a6362e4dd308cb75a9e615b78dba2a33babf9399dd |
| determinism.mjs | de3b027a39896a91b137e00275b6cd84f98e0e200ca89539e896eb6bbe73c470 |
| diff.mjs | ea62083791e9b0667f35decc8168a6123df322217fae0a56ba1cbef555fd5199 |
| review.mjs | 6d0b79795395e1412c74c87c8ca82ad0bf46c5a244ccefc0be3762f81162e242 |
| probe13.mjs | 4a51eee8be4a69d6d3b558ec0fcb0f07c974482c5642d90700046fb38c511097 |
| variant_b.mjs | 425e5b4c27c960049f12e33b4b08014813b2ab0518ee76999bc1288f35078ab9 |
| whitelist.mjs | bb78f012563595ba255b8ac0da354dee0f7423a9a1583fbf24b781596400d13d |
| doctored.mjs | 1432d006189b58f2f7008e2b71c15289bb3124f0e4e613a4cb577bfcf16e2c37 |
| package.json | ff1362d497aa8358e393a7f8272f7b640b822f03b22b82a054071651ce665ab6 |
| package-lock.json | 4be689330bf5469391530cc3e523185f5f32756475c60b57590b028b381bb39e |
