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
    # Dec 25, 2026: players waived and signed elsewhere show their old contract under both teams on the
    # league contracts page, so the rule above treated them as traded. Their new deals come from the
    # Basketball Reference team pages (LAC, POR, PHI); the rest are worked out from BBRef team totals.
    # Dec 25, 2026: players waived and signed elsewhere show their old contract under both teams on the
    # league contracts page, so the rule above treated them as traded. Their new deals and the old teams'
    # dead money come from the Basketball Reference team contract pages (Dec 25).
    FIXES = {"Bradley Beal": ("LAC", 6424800, 1, "", None), "Damian Lillard": ("POR", 13398800, 2, "1p", None),
             "Kentavious Caldwell-Pope": ("PHI", 2449421, 1, "", None), "Klay Thompson": ("MIA", 5600000, 2, "", 5880000),
             "Kevin Porter Jr.": ("ORL", 2431769, 2, "", 3450720), "Olivier-Maxence Prosper": ("MEM", 2497812, 1, "", None)}
    for name, (team, sal, yrs, opt, nxt) in FIXES.items():
        p = by.get(nz(name))
        if p and p.get("team") == team:
            p["salary"] = sal; p["years_remaining"] = yrs; p["options"] = parse_opts(opt); report.setdefault("fixed", []).append(name)
            p.pop("ladderR", None); p.pop("ladderSal", None)
            if nxt: p["ladderR"] = [round(nxt/sal, 4)]; p["ladderSal"] = sal
    dead += [{"team": t, "name": n, "sal": a, "yrs": y} for t, n, a, y in [
        ("PHO", "Bradley Beal", 19383010, 4), ("MIL", "Damian Lillard", 22516603, 4), ("MEM", "Kentavious Caldwell-Pope", 17744971, 1),
        ("DAL", "Klay Thompson", 7660317, 1), ("MIL", "Kevin Porter Jr.", 5390700, 1), ("DAL", "Olivier-Maxence Prosper", 1002360, 2)]]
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


def apply_ratings(players):
    """Blend in 2026-27 production: data/ratings_2627.txt holds each re-rated player's new engine
    overall. Skill ratings move by the same amount so box scores follow the new rating."""
    new = {}
    for l in open(HERE / "data/ratings_2627.txt", encoding="utf-8"):
        if l.startswith("#") or "|" not in l: continue
        n, v = l.rstrip("\n").rsplit("|", 1); new[n] = int(v)
    hit = 0
    for p in players:
        if p["name"] not in new: continue
        d = new[p["name"]] - p["ovr"]
        p["ovr"] = new[p["name"]]
        for s in SKILLS[:9]:  # skills, not physical tools (speed, strength, vertical, stamina)
            p[s] = int(max(25, min(99, p[s] + (round(d*0.7) if d > 0 else d))))  # rises lean on the overall more than raw skills
        hit += 1
    return hit, len(new)


def apply_tendencies(players):
    """Per-player shot volume (usg), assist rate (astR) and rebound rate (rebR), fit so each
    player's sim per-36 matches his real 2026-27 per-36 (data/espn_per36_2627.txt). Weight on
    the real numbers grows with minutes played. Players with no 2026-27 sample get the league
    default, so ratings alone set their line."""
    import re, unicodedata
    def nz(s):
        s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
        for suf in (" jr.", " jr", " iii", " ii"): s = s.replace(suf, "")
        return re.sub(r"[^a-z]", "", s)
    alias = {"ronaldholland": "ronholland"}
    real = {}
    for l in open(HERE / "data/espn_per36_2627.txt", encoding="utf-8"):
        if l.startswith("#") or "|" not in l: continue
        n, pt, a, r, mi = l.strip().split("|")
        k = nz(n); real[alias.get(k, k)] = (float(pt), float(a), float(r), int(mi))
    cl = lambda x, a, b: max(a, min(b, x))
    G_PTS, G_AST, G_REB = 0.71, 0.55, 1.0  # league-wide sim to real ratios (median, 400+ min)
    def base(p):
        off = (p["three"] + p["finish"] + p["pass_"] + p["handle"]) / 4
        fga = 7 + off / 99 * 15; tr = cl(.08 + p["three"] / 99 * .58, .05, .75)
        tp = .26 + p["three"] / 99 * .23; wp = .42 + p["finish"] / 99 * .23
        fta = 1.5 + p["ft"] / 99 * 4 + p["finish"] / 99 * 3.5; fp = .52 + p["ft"] / 99 * .4
        return fga * (tr * tp * 3 + (1 - tr) * wp * 2) + fta * fp, p["pass_"] / 9, (p["reb_off"] * .4 + p["reb_def"] * .6) / 10
    hit = 0
    for p in players:
        bp, ba, br = base(p)
        r = real.get(nz(p["name"]))
        if not r:
            p["usg"], p["astR"], p["rebR"] = G_PTS, G_AST, G_REB
            continue
        w = cl(r[3] / 500, 0, 1) * 0.9
        p["usg"] = round(cl((w * r[0] + (1 - w) * bp * G_PTS) / bp, 0.35, 1.5), 3)
        p["astR"] = round(cl((w * r[1] + (1 - w) * ba * G_AST) / ba, 0.2, 1.4), 3)
        p["rebR"] = round(cl((w * r[2] + (1 - w) * br * G_REB) / br, 0.4, 2.2), 3)
        p["real2627"] = {"pts36": r[0], "ast36": r[1], "reb36": r[2], "min": r[3]}
        hit += 1
    return hit, len(real)


def apply_real_minutes(players):
    """Real 2026-27 minutes per game (data/espn_mpg_2627.raw, ESPN Dec 19) as p['rmpg'], used to
    set the opening depth chart so the sim's rotations look like this season's."""
    import re, unicodedata
    def nz(s):
        s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
        for suf in (" jr.", " jr", " iii", " ii"): s = s.replace(suf, "")
        return re.sub(r"[^a-z]", "", s)
    alias = {"ronaldholland": "ronholland"}
    mp = {}
    for item in open(HERE / "data/espn_mpg_2627.raw", encoding="utf-8").read().strip().split(";"):
        n, gp, m = item.split("|"); k = nz(n); mp[alias.get(k, k)] = (float(m), int(gp))
    hit = 0
    for p in players:
        m = mp.get(nz(p["name"]))
        if m is not None:
            p["rmpg"] = m[0]; hit += 1
            if p.get("real2627"): p["real2627"].update({"mpg": m[0], "gp": m[1]})
    return hit, len(mp)


def apply_ladders(players):
    """Exact future salaries (data/bbref_ladders.raw, Basketball Reference Dec 19): stored as
    ratios to this season's salary, so they stay right even where the game's figure differs a bit."""
    import re, unicodedata
    def nz(s):
        s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
        for suf in (" jr.", " jr", " iii", " ii"): s = s.replace(suf, "")
        return re.sub(r"[^a-z]", "", s)
    L = {}
    for item in open(HERE / "data/bbref_ladders.raw", encoding="utf-8").read().strip().split(";"):
        n, v = item.split("|"); L.setdefault(nz(n), [int(x) for x in v.split(",")])
    hit = 0
    for p in players:
        lad = L.get(nz(p["name"]))
        if not lad or len(lad) < 2 or not p.get("salary") or p.get("two_way"): continue
        if abs(lad[0]*1000 - p["salary"]) > 0.25*p["salary"]: continue  # different contract than the game has
        p["ladderR"] = [round(x/lad[0], 4) for x in lad[1:]]
        p["ladderSal"] = p["salary"]; hit += 1
    return hit, len(L)


def team_adjustments(players):
    """How much better or worse each team is playing in 2026-27 than its players' ratings say
    (ESPN point differential, Dec 19), in points per game, shrunk toward zero. Used only in the
    2026-27 season and only for the share of that rotation still together. Also tags each
    player's opening team (t0) so the sim can tell."""
    import statistics as st
    real = {}
    for l in open(HERE / "data/espn_standings_1219.txt"):
        if l.startswith("#") or "|" not in l: continue
        k, w, lo, d = l.strip().split("|"); real[k] = (int(w), int(lo), float(d))
    for p in players: p["t0"] = p.get("team")
    mix = {}
    for t in real:
        ro = sorted([p for p in players if p.get("team") == t], key=lambda p: -(p.get("rmpg") or 0))[:10]
        w = [p.get("rmpg") or 0 for p in ro]
        if not sum(w): continue
        wavg = sum(p["ovr"] * x for p, x in zip(ro, w)) / sum(w)
        top3 = sum(sorted([p["ovr"] for p in players if p.get("team") == t], reverse=True)[:3]) / 3
        mix[t] = 0.7 * wavg + 0.3 * top3
    ts = list(mix); xs = [mix[t] for t in ts]; ys = [real[t][2] for t in ts]
    mx, my = st.mean(xs), st.mean(ys)
    b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    adj = {t: round(0.6 * (real[t][2] - (my + b * (mix[t] - mx))), 2) for t in ts}
    return adj, round(b, 2)


def future_classes():
    """Real names for the 2028-2030 draft classes: 2028 from the site's own 2028 board (/2028/),
    2029 and 2030 from NBA Draft Room's running mocks (Dec 19, 2026). Later classes are generated."""
    import json, re
    out = {}
    from pathlib import Path
    cands = [HERE.parents[1] / "2028/index.html", Path("/home/claude/gsr-draft-lab/2028/index.html")]
    s = next(c for c in cands if c.exists()).read_text(encoding="utf-8")
    i = s.index("const D=") + len("const D=")
    D, _ = json.JSONDecoder().raw_decode(s[i:])
    out["2028"] = [{"name": r["n"], "pos": r.get("pos") or "SF", "age": 19, "real": True,
                    "college": r.get("t"), "note": (r.get("note") or "")[:200]} for r in D["rows"][:60]]
    for yr in ("2029", "2030"):
        rows = []
        for item in open(HERE / f"data/ndr_{yr}.raw", encoding="utf-8").read().strip().split(";"):
            n, pos, orig, ht = item.split("|")
            rows.append({"name": n, "pos": pos.split("/")[0], "age": 19, "real": True, "college": orig,
                         "note": f"{ht}, {orig}. NBA Draft Room {yr} mock, Dec 2026."})
        out[yr] = rows
    return out
