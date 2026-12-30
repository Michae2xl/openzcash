#!/usr/bin/env python3
"""Check published Coinholder Grants results against the finalized vote-chain summaries and ZIP 1016.
Standard library only. https://openzcash.org/coinholders/verify
  python3 coinholder_verify.py [q4-2026|ROUND_ID] [--host zf|valar] [--compare URL] > tally.csv"""
import argparse, base64, csv, hashlib, json, sys, urllib.request

HOSTS = {"zf": "https://zvote.zfnd.org", "valar": "https://prod.vote-chain-primary.valargroup.org"}
Q3_2026 = "2cba66eb16c7581a1692cb0b033785da0131059f645a0d2fb4dc2a5131505e01"
Q4_2026 = ("42e8b4755c261f22c627c10aa3271c6f6553b8af8f939dbbd6d330dc22fb7b2a",
           "079e624335f7f3f79f9ca7cff80453cbd93a8a3b19286bbd6cf7963db708af0f")
QUORUM = 420_000  # ZEC voted on the question, including explicit abstentions
KEYS = ("accept", "reject", "lower", "abstain")

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "coinholder-verify"}), timeout=30) as r:
        return r.read()

def key(label):
    label = label.lower()
    for k in ("accept", "abstain"):
        if label.startswith(k): return k
    if label.startswith("reject"): return "lower" if "lower amount" in label else "reject"
    sys.exit("unknown option: " + label)

def read_ballot(host, round_id, part):
    body = get(f"{host}/shielded-vote/v1/vote-summary/{round_id}")
    summary = json.loads(body)
    if base64.b64decode(summary.get("vote_round_id") or "").hex() != round_id.lower():
        sys.exit(f"{host} answered for another round, not {round_id}")
    if summary.get("status") != 3:
        sys.exit("ballot not finalized")
    print(f"sha256 {hashlib.sha256(body).hexdigest()}  {host}  {round_id}", file=sys.stderr)
    proposals = sorted(summary["proposals"], key=lambda p: p["id"])
    expected = (23, 32)[part - 1] if part else len(proposals)
    if not proposals or [p["id"] for p in proposals] != list(range(1, expected + 1)):
        sys.exit("incomplete ballot or duplicate questions")
    for p in proposals:
        z = {}
        for option in p["options"]:
            k = key(option["label"])
            units = option.get("total_value", 0)
            if k in z or type(units) is not int or units < 0:
                sys.exit("duplicate option or invalid weight")
            z[k] = units / 8
        offered = KEYS[:2] if part == 2 and p["id"] == 32 else KEYS
        if set(z) != set(offered) or not any(z.values()):
            sys.exit("missing tally or unexpected options")
        total, against = sum(z.values()), z["reject"] + z.get("lower", 0)
        decided = z["accept"] + against
        yield dict(part=part, ballot=p["id"], title=p["title"], **z, total=total, quorum=total >= QUORUM,
                   share=z["accept"] / decided if decided else 0.0,
                   outcome="Funded" if total >= QUORUM and z["accept"] > against else "Rejected")

a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
a.add_argument("round", nargs="?", default=Q3_2026)
a.add_argument("--host", choices=HOSTS, default="zf")
a.add_argument("--compare", help="OpenZcash JSON, e.g. https://openzcash.org/api/coinholders/verify?round=q4-2026")
args = a.parse_args()
split = args.round == "q4-2026"
ids = Q4_2026 if split else [args.round]
rows = [r for i, rid in enumerate(ids, 1) for r in read_ballot(HOSTS[args.host], rid, i if split else None)]
out = csv.writer(sys.stdout)
fields = ["part", "ballot", "title"] if split else ["ballot", "title"]
out.writerow([*fields, *KEYS, "total", "quorum", "share", "outcome"])
for r in rows:
    out.writerow([*(r[k] for k in fields), *(f"{r[k]:.3f}" if k in r else "" for k in (*KEYS, "total")),
                  "yes" if r["quorum"] else "no", f"{r['share'] * 100:.2f}", r["outcome"]])

def identity(r):
    return (r["part"], r["ballot"]) if split else r["ballot"]

def same(r, o):
    return (o["published"].split(" · ")[0] == o["rule"] == r["outcome"] and o["quorumMet"] == r["quorum"]
            and all(o[k] == r.get(k) for k in (*KEYS, "total")))

if args.compare:
    exported = json.loads(get(args.compare))["rows"]
    ours = {identity(r): r for r in exported}
    if len(ours) != len(exported):
        sys.exit("duplicate question in comparison")
    diff = [identity(r) for r in rows if identity(r) not in ours or not same(r, ours[identity(r)])]
    extra = sorted(set(ours) - {identity(r) for r in rows}, key=str)
    print(f"compare: {len(rows) - len(diff)} of {len(rows)} agree with {args.compare}" + (f"; differ: {diff}" if diff else "")
          + (f"; not on the vote chain: {extra}" if extra else ""), file=sys.stderr)
    sys.exit(1 if diff or extra else 0)
