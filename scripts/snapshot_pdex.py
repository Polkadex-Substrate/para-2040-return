# Copyright (C) 2026 The Polkadex Authors.
"""Read-only Polkadex snapshot for the para 2040 payout list (provisional).

At one pinned Polkadex block (the finalized head unless --block-hash is given) this records:
- every holder of the five para 2040 tokens (USDT, USDC, DOT, DED, PINK; 12 decimals on Polkadex), checked
  against each asset's supply;
- for each holder: System.Account nonce and whether Proxy.Proxies is non-empty (pure-proxy test);
- the old-layout TheaExecutor.ApprovedDeposits entries, decoded by hand (amounts in foreign decimals);
- every AssetConversion pool with its account in both derivations, blake2_256 of the pool id and blake2_256 of
  "py/ascon" and the pool id, and what each holds of the five tokens;
- the 9 late relay senders (out/late-deposits.json, late_deposits.mjs), the withdrawals of the five tokens burned after
  2040's last block (out/late-withdrawals.json, late_withdrawals.py) and the one of 17 Jan 2025, re-checked as a supply
  drop;
- what the never-pay account and the multisig hold of the five tokens.
Reads PDEX_ENDPOINT (default wss://so.polkadex.ee): any Polkadex archive node gives the same file.
Writes out/call-<block>/pdex-snapshot.json. Same block hash in, same file out.
"""
import argparse, hashlib, json, os, sys, time
from decimal import Decimal
from substrateinterface import SubstrateInterface
from substrateinterface.utils.hasher import xxh128, blake2_128, blake2_128_concat, two_x64_concat
from scalecodec.utils.ss58 import ss58_decode, ss58_encode

ENDPOINT = os.environ.get("PDEX_ENDPOINT", "wss://so.polkadex.ee")
TOKENS = {"USDT": 3496813586714279103986568049643838918, "USDC": 304494718746685751324769169435167367843,
          "DOT": 95930534000017180603917534864279132680, "DED": 119367686984583275840673742485354142551,
          "PINK": 339306133874233608313826294843504252047}
THEA_DECIMALS = {"DOT": 10, "USDT": 6}          # TheaExecutor.Metadata, verified 2 Dec (verify_pdex.py)
NEVER_PAY = "esrSTmnMFsSBktr9Fn1UkXHh6vDC8DtMDZZkkCNbNpV8e9n5j"
MULTISIG = "esnWuNms23X3Kf2yMxzXfqsUsTQPSmPmr9aquTxQJkSK4gnko"
LATE_WITHDRAWAL = {"block": 8689935, "polkadex_account": "esmaiDTZP95afYawRt2kJ3Pknr5xuGNHkCgXQq9qjWiNMvukx",
                   "relay_destination": "14QvqdDw5j2AbkBtcBFEoxED6kSzyBrrB9MfCQrgmJuCfbw", "dot_12": 16983999990000}
HERE = os.path.dirname(os.path.abspath(__file__))

pk = lambda a, b: "0x" + xxh128(a).hex() + xxh128(b).hex()
b2c = lambda x: blake2_128(x).hex() + x.hex()
hexkey = lambda ss58: "0x" + ss58_decode(ss58)


def compact(b, i):
    m = b[i] & 3
    if m == 0: return b[i] >> 2, i + 1
    if m == 1: return int.from_bytes(b[i:i + 2], "little") >> 2, i + 2
    if m == 2: return int.from_bytes(b[i:i + 4], "little") >> 2, i + 4
    n = (b[i] >> 2) + 4
    return int.from_bytes(b[i + 1:i + 1 + n], "little"), i + 1 + n


def u128(b, i):
    return int.from_bytes(b[i:i + 16], "little"), i + 16


def old_deposit(b, i):
    """Old ApprovedDeposits layout: id Vec<u8>, recipient [u8; 32], asset u128, amount u128, extra Vec<u8>."""
    n, i = compact(b, i); i += n
    who = b[i:i + 32]; i += 32
    aid, i = u128(b, i); amt, i = u128(b, i)
    n, i = compact(b, i); i += n
    return {"who": "0x" + who.hex(), "asset": aid, "amount": amt, "layout": "old"}, i


def new_deposit(b, i):
    i += 20; who = b[i:i + 32]; i += 32
    if b[i] == 0: aid, i = u128(b, i + 1)
    else: aid, i = "PDEX", i + 1
    amt, i = u128(b, i); i += 1
    return {"who": "0x" + who.hex(), "asset": aid, "amount": amt, "layout": "new"}, i


def asset_ids(b):
    """The AssetId values of a pool id: 0x00 and a u128 for Asset(id), 0x01 for Polkadex."""
    out, i = [], 0
    while i < len(b):
        if b[i] == 0: out.append(int.from_bytes(b[i + 1:i + 17], "little")); i += 17
        elif b[i] == 1: out.append("PDEX"); i += 1
        else: raise SystemExit("unknown AssetId variant in pool id %s" % b.hex())
    return out


def swap_pools(c, at, holders):
    """Every AssetConversion pool at the block: its id, pair, lp token, the account in both derivations and what the
    accounts hold of the five tokens (snapshot holders)."""
    prefix = pk(b"AssetConversion", b"Pools")
    keys = c.keys(prefix, at)
    names = {v: k for k, v in TOKENS.items()}
    held = {(h["pubkey"], s): h["balance"] for s, rows in holders.items() for h in rows}
    pools = []
    for k, v in zip(keys, c.values(keys, at)):
        pid = bytes.fromhex(k[len(prefix) + 32:])
        assert k[len(prefix):len(prefix) + 32] == blake2_128(pid).hex(), k
        ids = asset_ids(pid)
        raw = bytes.fromhex(v[2:])
        assert len(raw) == 16, ("PoolInfo is one u128 lp token", v)
        accts = ["0x" + hashlib.blake2b(x, digest_size=32).hexdigest() for x in (pid, b"py/ascon" + pid)]
        pools.append({"pool_id": "0x" + pid.hex(), "pair": "/".join(names.get(x, str(x)) for x in ids), "assets": [str(x) for x in ids],
                      "lp_token": int.from_bytes(raw, "little"), "accounts": accts,
                      "holds": [{"account": a, "symbol": s, "balance": held[(a, s)]} for a in accts for s in TOKENS if (a, s) in held]})
    pools.sort(key=lambda p: p["lp_token"])
    return {"source": "AssetConversion.Pools; accounts blake2_256(pool id) and blake2_256(\"py/ascon\" ++ pool id)", "pools": pools}


def map_key(c, at, pallet, item, sample):
    """Key function for a single-key map, after checking which hasher its metadata uses."""
    ref = c.s.create_storage_key(pallet, item, [sample]).to_hex()
    base = pk(pallet.encode(), item.encode())
    for f in (blake2_128_concat, two_x64_concat):
        if base + f(bytes.fromhex(sample[2:])).hex() == ref:
            return lambda a: base + f(bytes.fromhex(a[2:])).hex()
    raise SystemExit("unknown hasher for %s.%s" % (pallet, item))


class Chain:
    def __init__(self, url):
        self.url, self.s = url, None
        self.connect()

    def connect(self):
        for a in range(10):
            try:
                self.s = SubstrateInterface(url=self.url, ws_options={"timeout": 90})
                return
            except Exception:
                time.sleep(2 + a)
        raise SystemExit("cannot connect to %s" % self.url)

    def rpc(self, method, params):
        for a in range(6):
            try:
                return self.s.rpc_request(method, params)["result"]
            except Exception:
                time.sleep(2 + a); self.connect()
        raise SystemExit("rpc failed: %s" % method)

    def keys(self, prefix, at):
        out, start = [], None
        while True:
            page = self.rpc("state_getKeysPaged", [prefix, 1000, start, at])
            out += page
            if len(page) < 1000: return out
            start = page[-1]

    def values(self, keys, at):
        """Raw values for many keys, in batches of 500 (state_queryStorageAt)."""
        got = {}
        for i in range(0, len(keys), 500):
            for change in self.rpc("state_queryStorageAt", [keys[i:i + 500], at])[0]["changes"]:
                got[change[0]] = change[1]
        return [got.get(k) for k in keys]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--block-hash")
    ap.add_argument("--out-root", default=os.path.join(HERE, "out"))
    args = ap.parse_args()
    c = Chain(ENDPOINT)
    at = args.block_hash or c.rpc("chain_getFinalizedHead", [])
    header = c.rpc("chain_getHeader", [at])
    number = int(header["number"], 16)
    c.s.init_runtime(block_hash=at)
    ts = int.from_bytes(bytes.fromhex(c.rpc("state_getStorage", [pk(b"Timestamp", b"Now"), at])[2:]), "little")
    snap = {"chain": "polkadex", "block": number, "hash": at,
            "spec": c.s.runtime_version, "block_time_utc": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime(ts / 1000)),
            "decimals": 12, "assets": {}, "holders": {}, "accounts": {}}
    print("Polkadex #%d %s spec %s" % (number, at, c.s.runtime_version), flush=True)

    # Holders of each token, checked against the asset's supply.
    for sym, aid in TOKENS.items():
        a16 = aid.to_bytes(16, "little")
        details = c.s.query("Assets", "Asset", [aid], block_hash=at).value
        meta = c.s.query("Assets", "Metadata", [aid], block_hash=at).value
        assert meta["decimals"] == 12, (sym, meta["decimals"])
        prefix = pk(b"Assets", b"Account") + b2c(a16)
        keys = c.keys(prefix, at)
        rows = []
        for k, v in zip(keys, c.values(keys, at)):
            acct = k[len(prefix) + 32:]
            assert len(acct) == 64, k
            raw = bytes.fromhex(v[2:])
            bal, j = u128(raw, 0)
            rows.append({"pubkey": "0x" + acct, "balance": bal, "status": raw[j]})
        rows.sort(key=lambda r: r["pubkey"])
        total = sum(r["balance"] for r in rows)
        assert total == details["supply"], (sym, total, details["supply"])
        assert len(rows) == details["accounts"], (sym, len(rows), details["accounts"])
        snap["assets"][sym] = {"polkadex_id": str(aid), "supply": str(details["supply"]), "accounts": details["accounts"],
                               "status": details["status"], "symbol": meta["symbol"]}
        snap["holders"][sym] = [{"pubkey": r["pubkey"], "balance": str(r["balance"]), "status": r["status"]}
                                for r in rows if r["balance"] > 0]
        print("%-4s supply %s holders %d (non-zero %d)" % (sym, Decimal(total).scaleb(-12), len(rows), len(snap["holders"][sym])), flush=True)

    # Old-layout TheaExecutor.ApprovedDeposits (amounts in foreign decimals).
    prefix = pk(b"TheaExecutor", b"ApprovedDeposits")
    keys = c.keys(prefix, at)
    deposits = []
    for k, v in zip(keys, c.values(keys, at)):
        key_acct = "0x" + k[len(prefix) + 32:]
        b = bytes.fromhex(v[2:])
        n, i = compact(b, 0)
        for _ in range(n):
            try:
                e, j = old_deposit(b, i); assert j <= len(b)
            except Exception:
                e, j = new_deposit(b, i)
            i = j
            assert e["who"] == key_acct, (e["who"], key_acct)
            sym = next((s for s, x in TOKENS.items() if x == e["asset"]), None)
            deposits.append({"pubkey": e["who"], "ss58": ss58_encode(e["who"], 88), "asset": str(e["asset"]), "symbol": sym,
                             "amount_foreign": str(e["amount"]), "foreign_decimals": THEA_DECIMALS.get(sym), "layout": e["layout"]})
        assert i == len(b), ("leftover bytes", k)
    deposits.sort(key=lambda d: (d["pubkey"], d["asset"], int(d["amount_foreign"])))
    snap["old_deposits"] = deposits
    for sym in ("DOT", "USDT"):
        rows = [d for d in deposits if d["symbol"] == sym and d["layout"] == "old"]
        print("old deposits %s: %d entries, %d accounts, %s" % (sym, len(rows), len({d["pubkey"] for d in rows}),
              Decimal(sum(int(d["amount_foreign"]) for d in rows)).scaleb(-THEA_DECIMALS[sym])), flush=True)

    # Nonce and proxies of every holder and old-deposit account (pure proxy test: proxies non-empty and nonce 0).
    accts = sorted({h["pubkey"] for rows in snap["holders"].values() for h in rows}
                   | {d["pubkey"] for d in deposits if d["symbol"] in ("DOT", "USDT")})
    # Keys use each map's own hasher, matched once against a metadata-built key.
    sys_key, prx_key = map_key(c, at, "System", "Account", accts[0]), map_key(c, at, "Proxy", "Proxies", accts[0])
    sys_keys, prx_keys = [sys_key(a) for a in accts], [prx_key(a) for a in accts]
    for a, sv, pv in zip(accts, c.values(sys_keys, at), c.values(prx_keys, at)):
        nonce = int.from_bytes(bytes.fromhex(sv[2:])[:4], "little") if sv else 0
        nprox = compact(bytes.fromhex(pv[2:]), 0)[0] if pv else 0
        snap["accounts"][a] = {"ss58": ss58_encode(a, 88), "nonce": nonce, "proxies": nprox}
    print("accounts", len(accts), "with proxies", sum(1 for v in snap["accounts"].values() if v["proxies"]), flush=True)

    # Swap pools: each pool account in both derivations, with what it holds of the five tokens.
    snap["swap_pools"] = swap_pools(c, at, snap["holders"])
    for p in snap["swap_pools"]["pools"]:
        print("pool %s lp %s holds %s" % (p["pair"], p["lp_token"], p["holds"] or "none of the five"), flush=True)

    # Late relay senders (late_deposits.mjs) and late withdrawals (late_withdrawals.py), with the hash of each input.
    for tag, name, source in (("late_deposits", "late-deposits.json", "relay XcmPallet reserve transfers to para 2040, 11-19 Jan 2025"),
                              ("late_withdrawals", "late-withdrawals.json", "withdrawals of the five tokens burned on Polkadex after 2040's last block")):
        raw = open(os.path.join(HERE, "out", name), "rb").read()
        snap[tag] = {"source": "out/%s (%s)" % (name, source), "sha256": hashlib.sha256(raw).hexdigest(), "rows": json.loads(raw)["rows"]}
    def supply_at(n):
        h = c.rpc("chain_getBlockHash", [n])
        raw = c.rpc("state_getStorage", [pk(b"Assets", b"Asset") + b2c(TOKENS["DOT"].to_bytes(16, "little")), h])
        return int.from_bytes(bytes.fromhex(raw[2:])[128:144], "little")
    drop = supply_at(LATE_WITHDRAWAL["block"] - 1) - supply_at(LATE_WITHDRAWAL["block"])
    assert drop == LATE_WITHDRAWAL["dot_12"], drop
    snap["late_withdrawal"] = dict(LATE_WITHDRAWAL, polkadex_pubkey=hexkey(LATE_WITHDRAWAL["polkadex_account"]),
                                   relay_pubkey=hexkey(LATE_WITHDRAWAL["relay_destination"]), supply_drop_checked=drop)

    # What the never-pay account and the multisig hold of the five tokens (build.mjs excludes every claim of the first).
    for who, tag in ((NEVER_PAY, "never_pay"), (MULTISIG, "multisig")):
        hk = hexkey(who)
        snap[tag] = {"ss58": who, "pubkey": hk, "holds": {s: next((h["balance"] for h in snap["holders"][s] if h["pubkey"] == hk), "0") for s in TOKENS}}

    out_dir = os.path.join(args.out_root, "call-%d" % number)
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, "pdex-snapshot.json")
    text = json.dumps(snap, indent=1, sort_keys=True)
    open(path, "w").write(text + "\n")
    print("wrote", path, "sha256", hashlib.sha256((text + "\n").encode()).hexdigest(), flush=True)


if __name__ == "__main__":
    main()
