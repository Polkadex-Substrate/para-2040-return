# Copyright (C) 2026 The Polkadex Authors.
"""Read-only: the withdrawals of the five para 2040 tokens that Polkadex burned after 2040's last block and never
delivered. Writes out/late-withdrawals.json, an input of snapshot_pdex.py.

STOP is the last Polkadex block at or before 2040's last block (2025-01-09 17:14 UTC), checked by its timestamp and its
successor's. The bridge pallets were removed by a later runtime upgrade; LAST, the last block before it, is checked by
its metadata (TheaExecutor present) and the runtime version of its successor. At LAST this reads every withdrawal batch for network 1 (para 2040) made after STOP
(TheaExecutor.ReadyWithdrawals) and the withdrawals never batched (TheaExecutor.PendingWithdrawals), keeps those of the
five tokens, and names each one's claimant: the AccountId32 of its destination (a V3 location on the relay or on Asset
Hub). The set is checked against the supplies: for each token, the Polkadex supply at STOP less the supply at LAST is
the sum of its late withdrawals. Reads PDEX_ENDPOINT (default wss://so.polkadex.ee).
"""
import json, os, time
from substrateinterface import SubstrateInterface
from scalecodec.utils.ss58 import ss58_encode

ENDPOINT = os.environ.get("PDEX_ENDPOINT", "wss://so.polkadex.ee")
TOKENS = {"USDT": 3496813586714279103986568049643838918, "USDC": 304494718746685751324769169435167367843,
          "DOT": 95930534000017180603917534864279132680, "DED": 119367686984583275840673742485354142551,
          "PINK": 339306133874233608313826294843504252047}
STOP, STOP_TIME = 8631166, 1736442840          # 2025-01-09 17:14:00 UTC, 2040's last block
LAST = 13342583                                # last Polkadex block before the upgrade that removed TheaExecutor
NETWORK = 1                                    # Thea network id of para 2040
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", "late-withdrawals.json")


def connect():
    for a in range(10):
        try:
            return SubstrateInterface(url=ENDPOINT, ws_options={"timeout": 120})
        except Exception:
            time.sleep(2 + a)
    raise SystemExit("cannot connect to %s" % ENDPOINT)


def location(raw):
    """(chain, account) of a V3 location: X1(AccountId32) on the relay, X2(Parachain(1000), AccountId32) on Asset Hub."""
    b = bytes.fromhex(raw[2:])
    assert b[0] == 3 and b[1] == 1, ("V3 location with parents 1", raw)
    if b[2] == 1 and b[3:5] == b"\x01\x00" and len(b) == 37:
        return "relay", "0x" + b[5:37].hex()
    if b[2] == 2 and b[3:6] == b"\x00\xa1\x0f" and b[6:8] == b"\x01\x00" and len(b) == 40:
        return "asset_hub", "0x" + b[8:40].hex()
    raise SystemExit("unknown destination %s" % raw)


def main():
    s = connect()
    bh = lambda n: s.rpc_request("chain_getBlockHash", [n])["result"]
    now = lambda n: int(s.query("Timestamp", "Now", block_hash=bh(n)).value) // 1000
    assert now(STOP) <= STOP_TIME < now(STOP + 1), "STOP is the last block at or before 2040's last block"
    spec = lambda n: s.rpc_request("state_getRuntimeVersion", [bh(n)])["result"]["specVersion"]
    assert any(str(p.name) == "TheaExecutor" for p in s.get_metadata(block_hash=bh(LAST)).pallets) and spec(LAST + 1) != spec(LAST), \
        "LAST is the last block before the runtime upgrade that removed TheaExecutor"
    at = bh(LAST)
    s.init_runtime(block_hash=at)
    names = {v: k for k, v in TOKENS.items()}
    entries = [(k[0].value, w) for k, v in s.query_map("TheaExecutor", "ReadyWithdrawals", block_hash=at, page_size=200)
               if k[1].value == NETWORK and k[0].value > STOP for w in v.value]
    entries += [(None, w) for w in (s.query("TheaExecutor", "PendingWithdrawals", [NETWORK], block_hash=at).value or [])]
    rows, other = [], {}
    for batch, w in entries:
        aid = w["asset_id"]["Asset"] if isinstance(w["asset_id"], dict) else None
        if aid not in names:
            other[str(aid or w["asset_id"])] = other.get(str(aid or w["asset_id"]), 0) + 1
            continue
        chain, account = location(w["destination"])
        dec = s.query("TheaExecutor", "Metadata", [{"Asset": aid}], block_hash=at).value["decimal"]
        rows.append({"batch": batch, "id": w["id"], "symbol": names[aid], "asset": str(aid), "amount_foreign": str(w["amount"]),
                     "foreign_decimals": dec, "chain": chain, "account": account, "address": ss58_encode(account, 0),
                     "destination": w["destination"]})
    rows.sort(key=lambda r: (r["batch"] is None, r["batch"] or 0, r["id"]))
    supply = lambda sym, n: s.query("Assets", "Asset", [TOKENS[sym]], block_hash=bh(n)).value["supply"]
    checks = {}
    for sym in sorted({r["symbol"] for r in rows}):
        drop = supply(sym, STOP) - supply(sym, LAST)
        late = sum(int(r["amount_foreign"]) * 10 ** (12 - r["foreign_decimals"]) for r in rows if r["symbol"] == sym)
        assert drop == late, (sym, drop, late)
        checks[sym] = {"supply_drop_12dec": str(drop), "late_withdrawals_12dec": str(late)}
    out = {"source": "Polkadex TheaExecutor.ReadyWithdrawals (batches after STOP) and PendingWithdrawals at LAST, network %d" % NETWORK,
           "stop_block": STOP, "stop_time_utc": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime(STOP_TIME)), "last_block": LAST,
           "last_hash": at, "supply_checks": checks, "other_assets": dict(sorted(other.items())), "rows": rows}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, "w").write(json.dumps(out, indent=1, sort_keys=True) + "\n")
    print("late withdrawals of the five tokens: %d, other assets: %d -> %s" % (len(rows), sum(other.values()), OUT))
    for r in rows: print("  batch %s %s %s %s to %s %s" % (r["batch"], r["symbol"], r["amount_foreign"], r["id"], r["chain"], r["address"]))


if __name__ == "__main__":
    main()
