"""python3 calib_goals_report.py calA.json [calB.json ...] : how often computer-run schools would meet each AD goal
formula, by talent rank, with a grid of offsets for the formula goals."""
import sys, json
rows = [r for f in sys.argv[1:] for r in json.load(open(f))]
print(f"{len(rows)} team-seasons")
RO = ["Missed", "Opening Round", "Round of 64", "Round of 32", "Sweet 16", "Elite Eight", "Final Four", "Runner-up", "Champion"]
pct = lambda xs: 100 * sum(xs) / max(1, len(xs))
print("\nround reached by talent rank (share reaching at least each round)")
print(f"{'rank':8}{'n':>5}" + "".join(f"{n[:9]:>10}" for n in RO[1:7]))
for lo, hi in [(1, 3), (4, 6), (7, 10), (11, 16), (17, 22), (23, 28), (29, 40), (41, 60)]:
    b = [r for r in rows if lo <= r["tr"] <= hi]
    print(f"{lo:>3}-{hi:<4}{len(b):>5}" + "".join(f"{pct([r['rd'] >= i for r in b]):>10.0f}" for i in range(1, 7)))
rnd = lambda x: int(x + 0.5) if x >= 0 else -int(-x + 0.5)
def grid(name, sub, test, cs):
    print(f"\n{name} (n={len(sub)}): " + "  ".join(f"{c:+.1f}: {pct([test(r, c) for r in sub]):.0f}%" for c in cs))
wins = [r for r in rows if r["tr"] > 28]
grid("wins, rank 29+, win round(E.w+c)+", wins, lambda r, c: r["w"] >= max(5, rnd(r["ew"] + c)), [0, 0.5, 0.8, 1, 1.5, 2])
ppg = [r for r in rows if r["kind"] == "ppg"]
grid("ppg identity, score round(E.ppg+c)+", ppg, lambda r, c: r["ppg"] >= rnd(r["eppg"] + c), [-1.5, -1, -0.5, 0, 0.5, 1])
opp = [r for r in rows if r["kind"] == "opp"]
grid("opp identity, allow round(E.opp+c) or fewer", opp, lambda r, c: r["opp"] <= rnd(r["eopp"] + c), [0, 0.5, 0.8, 1, 1.2, 1.5])
home = [r for r in rows if r["kind"] == "home"]
grid("home identity, win round(E.homeW+c)+ home games", home, lambda r, c: r["home"] >= max(3, rnd(r["ehome"] + c)), [-1, -0.5, -0.2, 0, 0.2, 0.5])
print(f"\nconf finish <= expected position: {pct([r['pos'] <= r['ctg'] for r in rows]):.0f}%")
print(f"class rank <= presRank*0.9+12: {pct([r['cr'] <= r['cg'] for r in rows]):.0f}%")
for k, sub in [("ppg", ppg), ("opp", opp), ("home", home)]:
    print(f"{k}: mean actual minus expected " + (f"{sum(r['ppg'] - r['eppg'] for r in sub) / len(sub):+.2f}" if k == "ppg" else f"{sum(r['opp'] - r['eopp'] for r in sub) / len(sub):+.2f}" if k == "opp" else f"{sum(r['home'] - r['ehome'] for r in sub) / len(sub):+.2f}"))
