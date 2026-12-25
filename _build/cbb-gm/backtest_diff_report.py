"""Summarize backtest_diff.js output: each school on Easy / Medium / Hard next to how the computer does with it.
python3 backtest_diff_report.py results.jsonl"""
import sys, json, collections
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip().startswith("{")]
user = collections.defaultdict(list)   # (team, diff) -> season records
base = collections.defaultdict(list)   # team -> computer-run season records
fired = collections.defaultdict(list)
for r in rows:
    if r["user"]["school"] == r["team"]:
        user[(r["team"], r["diff"])].append(r["user"])
    fired[(r["team"], r["diff"])].append(r["user"]["fired"])
    for t, v in r["panel"].items():
        base[t].append(v)

def summ(L):
    if not L: return None
    n = len(L)
    wp = sum(x["w"] / max(1, x["w"] + x["l"]) for x in L) / n
    ncaa = sum(1 for x in L if x["round"] >= 1) / n   # made the field
    tw = sum(max(0, x["round"] - 2) for x in L) / n                                       # NCAA wins past the first game
    s16 = sum(1 for x in L if x["round"] >= 4) / n
    rk = sum(x["rk"] for x in L) / n
    cr = sum(x["cr"] for x in L) / n
    return dict(n=n, wp=wp, ncaa=ncaa, tw=tw, s16=s16, rk=rk, cr=cr)

teams = sorted({k[0] for k in user} | set(base))
import statistics
allg=collections.defaultdict(list); kinds=collections.defaultdict(list)
for r in rows:
    u=r["user"]
    if "goals" in u and u.get("gn"):
        allg[r["diff"]].append(u["goals"]/u["gn"])
        for item in (u.get("glist") or "").split(","):
            if ":" in item: k,v=item.split(":"); kinds[(r["diff"],k)].append(int(v))
for d in ("easy","medium","hard"):
    if allg[d]: print(f"goals met on {d}: {statistics.mean(allg[d])*100:.0f}% of goals over {len(allg[d])} seasons | by kind: " + ", ".join(f"{k} {statistics.mean(v)*100:.0f}%" for (dd,k),v in sorted(kinds.items()) if dd==d))
print()
print(f"{'school':16} {'mode':9} {'seasons':>7} {'win%':>6} {'NCAA':>5} {'S16':>5} {'NCAA W':>6} {'talent rk':>9} {'class rk':>8} {'fired':>6}")
for t in teams:
    b = summ(base.get(t, []))
    if b: print(f"{t:16} {'computer':9} {b['n']:7} {b['wp']*100:6.1f} {b['ncaa']*100:5.0f} {b['s16']*100:5.0f} {b['tw']:6.2f} {b['rk']:9.0f} {b['cr']:8.0f} {'':>6}")
    for d in ("easy", "medium", "hard"):
        u = summ(user.get((t, d), []))
        if u:
            f = fired[(t, d)]
            print(f"{'':16} {d:9} {u['n']:7} {u['wp']*100:6.1f} {u['ncaa']*100:5.0f} {u['s16']*100:5.0f} {u['tw']:6.2f} {u['rk']:9.0f} {u['cr']:8.0f} {sum(f)/max(1,len(f))*100:5.0f}%")
