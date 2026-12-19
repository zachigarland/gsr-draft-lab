"""Roster, contract and 2K-scale data for NBA GM. Called by build_gm.py.
Sources (saved in data/): Basketball Reference 2026-27 player contracts and ESPN 2026-27 rosters,
both read Dec 18-19, 2026."""
import json, random, re, statistics
from pathlib import Path
from rosters import nz, load_bbref, load_espn

HERE = Path(__file__).parent
MIN_SCALE = {0:1357763,1:2185116,2:2449421,3:2537526,4:2625627,5:2845883,6:3066143,7:3286399,8:3506659,9:3524115,10:3876529}
TWO_WAY = 678882
SKILLS = ["three","ft","finish","pass_","handle","reb_off","reb_def","perim_d","int_d","speed","strength","vertical","stamina"]


def parse_opts(s):
    return [{"y": int(m[0]), "t": m[1]} for m in re.findall(r"(\d)([pte])", s or "") if int(m[0]) >= 1]


def update_players(players):
    B = load_bbref(HERE / "data/bbref_contracts.txt")
    E = load_espn(HERE / "data/espn_adjust.txt")
    active = {}
    dead = []  # rows for players who are now somewhere else (or nowhere): dead money on that team
    for r in B:
        active.setdefault(nz(r["name"]), []).append(r)
    espn_only = {nz(x["name"]): x for x in E["new"] + E["fringe"]}
    by = {nz(p["name"]): p for p in players}
    report = {"moved": [], "released": [], "signed": [], "added": [], "contracts": 0}

    for k, p in by.items():
        rows = active.get(k, [])
        live = [r for r in rows if r["sal"] >= 1200000]
        espn_team = E["team"].get(k)
        before = p["team"]
        if live:
            if espn_team:
                row = next((r for r in live if r["team"] == espn_team), None)
                same = len({(r["sal"], r["yrs"]) for r in live}) == 1 and len(live) > 1  # one contract listed under two teams
                for r in live:
                    if r is not row and not (same and row): dead.append(r)
                if row:
                    p["team"] = row["team"]; p["salary"] = row["sal"]; p["years_remaining"] = max(1, row["yrs"]); p["options"] = parse_opts(row["opt"])
                else:  # waived by the listed team, now on a new (minimum) deal
                    p["team"] = espn_team; p["salary"] = MIN_SCALE[min(p.get("yos", 0), 10)]; p["years_remaining"] = 1; p["options"] = []
            else:
                row = live[-1]
                if len({(r["sal"], r["yrs"]) for r in live}) > 1:
                    for r in live[:-1]: dead.append(r)
                p["team"] = row["team"]; p["salary"] = row["sal"]; p["years_remaining"] = max(1, row["yrs"]); p["options"] = parse_opts(row["opt"])
            p["salary_est"] = False; p["two_way"] = False
            report["contracts"] += 1
        elif k in espn_only:
            x = espn_only[k]
            p["team"] = x["team"]; p["two_way"] = True; p["salary"] = TWO_WAY; p["years_remaining"] = max(1, p.get("years_remaining", 1)); p["options"] = []
            for r in rows: dead.append(r)
        else:
            for r in rows: dead.append(r)
            young_twoway = p.get("yos", 0) <= 2 and p.get("salary", 0) <= 2600000 and p.get("age", 30) <= 26
            if p["team"] and young_twoway:
                p["two_way"] = True; p["salary"] = TWO_WAY; p["_guess"] = True  # likely still on a two-way deal that hasn't played yet
            elif p["team"]:
                p["team"] = None; p["salary"] = MIN_SCALE[min(p.get("yos", 0), 10)]; p["years_remaining"] = 1
                report["released"].append(p["name"])
        if before != p["team"] and p["team"] and before: report["moved"].append(f'{p["name"]} {before}>{p["team"]}')
        if not before and p["team"]: report["signed"].append(f'{p["name"]} >{p["team"]}')

    # players with no entry in the game yet
    fit = lambda mpg: 38.8 + 1.03 * mpg
    pool = [p for p in players if p.get("games", 0) >= 10]
    next_id = max(p["id"] for p in players) + 1
    new_people = []
    for k, rows in active.items():
        if k in by: continue
        live = [r for r in rows if r["sal"] >= 1200000]
        if not live: continue
        r = live[-1]
        new_people.append(dict(name=r["name"], team=r["team"], mpg=12.0, age=30, pos="F", sal=r["sal"], yrs=r["yrs"], opt=r["opt"], two_way=False))
    for k, x in espn_only.items():
        if k in by: continue
        new_people.append(dict(name=x["name"], team=x["team"], mpg=x.get("mpg", 4.0), age=x["age"], pos=x["pos"], sal=TWO_WAY, yrs=1, opt="", two_way=True))
    rng = random.Random(2027)
    for n in new_people:
        pos = {"G": "SG", "F": "SF", "C": "C"}.get(n["pos"], n["pos"] if n["pos"] in ("PG","SG","SF","PF","C") else "SF")
        ovr = round(max(30, min(62, fit(n["mpg"]))))
        like = [p for p in pool if p["pos"] == pos and abs(p["ovr"] - ovr) <= 5] or [p for p in pool if abs(p["ovr"] - ovr) <= 5]
        q = {"id": next_id, "name": n["name"], "pos": pos, "age": n["age"], "team": n["team"], "ovr": ovr}
        for s in SKILLS:
            q[s] = int(round(statistics.mean(p[s] for p in like) + rng.uniform(-4, 4)))
        q.update(salary=n["sal"], salary_est=False, yos=max(0, n["age"] - 22), rookie_scale=False, bird="none",
                 years_remaining=max(1, n["yrs"]), games=0, mpg=n["mpg"], two_way=n["two_way"], options=parse_opts(n["opt"]))
        players.append(q); next_id += 1
        report["added"].append(f'{n["name"]} ({n["team"]})')

    for k, rows in active.items():  # leftover rows for players no longer in the league
        if k in by: continue
        if not [r for r in rows if r["sal"] >= 1200000]: dead.extend(rows)
    # 15 standard plus 3 two-way at most: the guessed two-ways go first
    for t in {p["team"] for p in players if p["team"]}:
        roster = [p for p in players if p["team"] == t]
        extra = len(roster) - 18
        for p in sorted([p for p in roster if p.get("_guess")], key=lambda p: p["ovr"]):
            if extra <= 0: break
            p["team"] = None; p["two_way"] = False; p["salary"] = MIN_SCALE[min(p.get("yos", 0), 10)]; extra -= 1
            report["released"].append(p["name"] + " (two-way spot)")
    for p in players: p.pop("_guess", None)
    dead_money = [{"team": r["team"], "name": r["name"], "amount": r["sal"], "years": max(1, r["yrs"])}
                  for r in dead if r["sal"] > 0]
    return players, dead_money, report


def knots(values, curve):
    """Engine value -> 2K value knots from the league distribution. curve: [(pct_from_top, 2K)]."""
    v = sorted(values, reverse=True); n = len(v)
    pts = []
    for pct, k2 in curve:
        idx = min(n - 1, max(0, int(round(pct * (n - 1)))))
        pts.append((v[idx], k2))
    pts.sort()
    out = []
    for e, k in pts:
        if out and e <= out[-1][0]:
            out[-1] = (out[-1][0], max(out[-1][1], k)); continue
        out.append((e, k))
    return [[e, k] for e, k in out]


OVR_CURVE = [(0, 98), (0.005, 96), (0.01, 94), (0.02, 92), (0.05, 88), (0.10, 85), (0.20, 81), (0.35, 78), (0.50, 75), (0.65, 73), (0.80, 70), (0.90, 67), (1.0, 60)]
ATTR_CURVE = [(0, 99), (0.01, 96), (0.03, 92), (0.10, 86), (0.25, 78), (0.50, 68), (0.75, 56), (0.90, 45), (1.0, 28)]


def r2k_table(players):
    rostered = [p for p in players if p["team"] and not p.get("two_way")]
    t = {"ovr": knots([p["ovr"] for p in rostered], OVR_CURVE)}
    for s in SKILLS:
        t[s] = knots([p[s] for p in rostered], ATTR_CURVE)
    return t
