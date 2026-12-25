"""Build cbb-gm/data.js from ESPN pulls.

Inputs (in this folder's data/):
  cbb_data.json      ESPN teams, rosters, coaches, 2026-27 player stats (pulled Dec 23, 2026 in Chrome)
  recruits_2027.txt  ESPN SC Next 100, class of 2027 (Dec 23, 2026): rank|name|pos|state|ht|school C/S

Everything not in those files is set here and labeled as an estimate in the game:
NIL budgets (CBS Sports tiers, Oct 2026, plus conference estimates), prestige, facilities,
national titles (hand entered), conference strength.
Run: python3 build_data.py  ->  ../../cbb-gm/data.js
"""
import json, math, os, re, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, "data", "cbb_data.json")))

# ---- conference display names and strength (points per game vs an average D1 team, rough) ----
CONF = {
 "sec": ("SEC", 11), "big12": ("Big 12", 10.5), "big10": ("Big Ten", 10), "acc": ("ACC", 8), "bige": ("Big East", 8.5),
 "pac12": ("Pac-12", 5), "mwest": ("Mountain West", 3.5), "wcc": ("WCC", 2.5), "atl10": ("Atlantic 10", 3.5),
 "American": ("American", 3), "mvc": ("Missouri Valley", 1.5), "col": ("CAA", -1), "usa": ("Conference USA", 0),
 "belt": ("Sun Belt", 0), "midam": ("MAC", 0), "hor": ("Horizon", -1.5), "bigw": ("Big West", -1), "ivy": ("Ivy", -1),
 "south": ("SoCon", -1.5), "summ": ("Summit", -2), "bsky": ("Big Sky", -3), "Metro": ("MAAC", -4), "ASUN": ("ASUN", -2.5),
 "UAC": ("United Athletic", -3), "ovc": ("OVC", -5), "bsou": ("Big South", -4), "pat": ("Patriot", -4.5),
 "land": ("Southland", -5), "aeast": ("America East", -5), "neast": ("NEC", -8), "meac": ("MEAC", -9), "swac": ("SWAC", -9),
}

# ---- NIL / roster budgets, $M. CBS Sports (Norlander, Trotter), Oct 2026, tier midpoints ----
TIERS = {
 1: (22.0, "Duke, Florida, Kentucky, Illinois, Louisville, Michigan, North Carolina, St John's, Tennessee, Texas, Texas Tech"),
 2: (19.0, "Arkansas, UConn, Indiana, Kansas"),
 3: (16.3, "Arizona, Auburn, Cincinnati, Gonzaga, Houston, Miami, Michigan St, LSU, Missouri, Oklahoma, Oklahoma St, Ole Miss, South Carolina, Texas A&M, USC, Vanderbilt"),
 4: (13.5, "Alabama, Baylor, BYU, Creighton, Georgetown, Marquette, Maryland, Mississippi St, Ohio State, Oregon, Pitt, Providence, SMU, UCLA, Villanova, Virginia, West Virginia, Xavier"),
 5: (11.0, "Clemson, Georgia, Iowa State, Minnesota, NC State, Nebraska, Syracuse, TCU, Wisconsin"),
 6: (8.5, "Arizona St, Butler, California, DePaul, Florida St, Iowa, Northwestern, Penn State, Purdue, Rutgers, Seton Hall, UCF, Utah, Virginia Tech"),
 7: (6.0, "Boston College, Colorado, Georgia Tech, Kansas St, Notre Dame, Stanford, Wake Forest, Washington"),
}
TIER_OF = {}
for k, (m, names) in TIERS.items():
    for n in names.split(", "): TIER_OF[n] = k
# conference estimates for schools CBS did not tier ($M, low, high)
CONF_NIL = {"pac12": (2.5, 6), "mwest": (1.5, 4), "atl10": (1.5, 4), "wcc": (0.8, 3), "American": (1.2, 3.5), "mvc": (0.8, 2),
            "usa": (0.6, 1.5), "belt": (0.6, 1.5), "col": (0.6, 1.5), "midam": (0.5, 1.2), "hor": (0.4, 1), "bigw": (0.4, 1.2),
            "ivy": (0.3, 1), "south": (0.4, 1), "summ": (0.3, 0.8)}
SPECIAL_NIL = {"Saint Mary's": 4.5, "San Diego St": 6.5, "Utah State": 5.5, "VCU": 4, "Dayton": 4.5, "Memphis": 7, "UNLV": 4,
               "New Mexico": 4.5, "Boise St": 4, "Wichita St": 3.5, "Saint Louis": 4, "Grand Canyon": 4, "Nevada": 3}

# ---- national titles (hand entered, through Michigan 2026) ----
TITLES = {"UCLA": 11, "Kentucky": 8, "North Carolina": 6, "UConn": 6, "Duke": 5, "Indiana": 5, "Kansas": 4, "Villanova": 3,
 "Florida": 3, "Louisville": 2, "Cincinnati": 2, "Michigan St": 2, "NC State": 2, "Oklahoma St": 2, "San Francisco": 2,
 "Michigan": 2, "Baylor": 1, "Virginia": 1, "Arizona": 1, "Arkansas": 1, "Georgetown": 1, "Syracuse": 1, "Maryland": 1,
 "UNLV": 1, "Ohio State": 1, "Marquette": 1, "UTEP": 1, "Loyola Chicago": 1, "California": 1, "Holy Cross": 1, "Oregon": 1,
 "Stanford": 1, "Utah": 1, "Wyoming": 1, "La Salle": 1, "Wisconsin": 1}
BLUE = {"Kansas", "Kentucky", "North Carolina", "Duke", "UCLA", "Indiana"}
PROGRAM = {"Gonzaga": 24, "Michigan St": 10, "Villanova": 8, "Arizona": 8, "UConn": 10, "Louisville": 6, "Syracuse": 5,
 "Houston": 9, "Purdue": 8, "Florida": 6, "Baylor": 5, "Tennessee": 6, "Auburn": 6, "Alabama": 5, "Texas Tech": 5,
 "Creighton": 5, "Marquette": 4, "Iowa State": 5, "Saint Mary's": 12, "San Diego St": 10, "Memphis": 7, "Xavier": 4,
 "Wisconsin": 4, "Ohio State": 3, "Maryland": 3, "Virginia": 5, "Illinois": 4, "Arkansas": 5, "Michigan": 5, "St John's": 4,
 "Dayton": 7, "VCU": 7, "Butler": 3, "Wichita St": 3, "Cincinnati": 3, "Oregon": 3, "Georgetown": 3, "Texas": 3, "LSU": 2}

def clamp(x, a, b): return max(a, min(b, x))

def hcm(h):
    return h or 76

def num(x):
    return float(x) if x not in (None, "", "-") else 0.0

# ---------------- teams ----------------
teams = []
for t in D["teams"]:
    stand = {s[2]: s[1] for s in t["stand"]}
    w, l = int(num(stand.get("wins"))), int(num(stand.get("losses")))
    pf, pa = num(stand.get("avgpointsfor")), num(stand.get("avgpointsagainst"))
    teams.append(dict(id=t["id"], conf=t["conf"], loc=t["loc"], nick=t["name"], ab=t["abbr"], sh=t["short"],
                      c1="#" + (t.get("color") or "333333"), c2="#" + (t.get("alt") or "ffffff"),
                      w=w, l=l, mov=round(pf - pa, 1), coach=" ".join(filter(None, [t["coach"][0]["f"], t["coach"][0]["l"]])) if t["coach"] else "",
                      raw=t))

# team strength: conference prior plus a share of this season's margin
for T in teams:
    cl = CONF[T["conf"]][1]
    g = T["w"] + T["l"]
    T["str"] = round(cl * 0.6 + T["mov"] * (0.33 * g / (g + 8)), 2)

# ---------------- team extras: NIL, prestige, facilities ----------------
missing_tier = []
for T in teams:
    sh = T["sh"]; c = T["conf"]
    tier = TIER_OF.get(sh)
    if tier:
        nil, src = TIERS[tier][0], "CBS tier %d" % tier
    elif sh in SPECIAL_NIL:
        nil, src = SPECIAL_NIL[sh], "est."
    elif c in ("acc", "sec", "big10", "big12", "bige"):
        nil, src = 6.5, "est."; missing_tier.append(sh)
    elif c in CONF_NIL:
        lo, hi = CONF_NIL[c]
        f = clamp((T["str"] - CONF[c][1] + 6) / 12, 0, 1)
        nil, src = round(lo + (hi - lo) * f, 1), "est."
    else:
        f = clamp((T["str"] + 12) / 14, 0, 1)
        nil, src = round(0.2 + 0.6 * f, 1), "est."
    T["nil"], T["nilsrc"], T["tier"] = nil, src, tier or 0
    titles = TITLES.get(sh, 0)
    pr = 18 + CONF[c][1] * 2.4 + min(titles, 6) * 2.5 + (12 if sh in BLUE else 0) + PROGRAM.get(sh, 0) + nil * 0.9 + T["str"] * 0.6
    T["pres"] = clamp(round(pr), 5, 99)
    T["fac"] = clamp(round(22 + nil * 2 + CONF[c][1] * 1.5 + (6 if sh in BLUE else 0) + PROGRAM.get(sh, 0) * 0.6), 10, 97)
    T["titles"] = titles
    T["str"] = round(T["str"] + min(nil, 22) * 0.38, 2)
    T["cs"] = clamp(round(55 + T["pres"] * 0.3 + T["str"] * 0.6), 40, 95)  # coach rating, est.

# ---------------- players ----------------
def gs40(s):
    if not s or not s.get("gp") or not s.get("min"): return None
    dreb = (s["reb"] or 0) - (s["oreb"] or 0)
    g = (s["pts"] + 0.4 * s["fgm"] - 0.7 * s["fga"] - 0.4 * (s["fta"] - s["ftm"]) + 0.7 * s["oreb"] + 0.3 * dreb
         + s["stl"] + 0.7 * s["ast"] + 0.7 * s["blk"] - 0.4 * s["pf"] - s["tov"])
    return g * 40 / max(s["min"], 1)

CLS_AGE = {"FR": 19, "SO": 20, "JR": 21, "SR": 22, "GR": 23}
allp = []
for T in teams:
    for p in T["raw"]["players"]:
        s = p.get("s") or {}
        mins = (s.get("min") or 0) * (s.get("gp") or 0)
        g = gs40(s)
        # shrink toward a low prior by minutes played
        prior = 4.0
        sh = (g * mins + prior * 120) / (mins + 120) if g is not None else prior
        mpg = s.get("min") or 0
        raw = sh + T["str"] * 0.55 + min(mpg, 34) * 0.12
        allp.append((raw, T, p, s))
raws = [a[0] for a in allp]
mu, sd = st.mean(raws), st.pstdev(raws)



# attribute order (same in game.js): Close, Mid, Three, FT, Pass, Handle, PerD, IntD, Steal, Block, OReb, DReb, Speed, Strength, Stamina
TMPL = {  # typical D1 player at each position (overall about 58)
 "PG": [52, 56, 60, 70, 66, 68, 60, 34, 58, 28, 30, 40, 76, 45, 70],
 "SG": [54, 57, 62, 71, 54, 60, 59, 36, 55, 30, 34, 44, 72, 48, 68],
 "SF": [57, 55, 57, 67, 48, 52, 58, 46, 52, 40, 44, 52, 66, 56, 67],
 "PF": [62, 50, 47, 62, 42, 42, 50, 58, 45, 54, 58, 62, 58, 66, 65],
 "C":  [66, 44, 35, 58, 38, 34, 42, 66, 40, 64, 66, 68, 50, 72, 63],
}

def fine_pos(p, s, h):
    pos = p.get("pos") or "F"
    mp = max((s.get("min") or 0), 1)
    a40 = (s.get("ast") or 0) * 40 / mp if s.get("gp") else 0
    r40 = (s.get("reb") or 0) * 40 / mp if s.get("gp") else 0
    if pos == "G":
        return "PG" if (a40 >= 4.3 or (h <= 75 and a40 >= 3.0) or (h <= 73)) else "SG"
    if pos == "F":
        return "PF" if (h >= 81 or r40 >= 10 and h >= 79) else "SF"
    if pos == "C":
        return "C"
    return "SF"

players = []
for raw, T, p, s in allp:
    z = (raw - mu) / sd
    ovr = clamp(round(58 + 9.5 * z), 35, 94)
    h = hcm(p.get("h"))
    wt = p.get("w") or (180 + (h - 74) * 7)
    gp = s.get("gp") or 0
    mp = max(s.get("min") or 1, 1)
    mins = gp * (s.get("min") or 0)
    pos = fine_pos(p, s, h)
    fga = s.get("fga") or 0; tpa = s.get("tpa") or 0; fta = s.get("fta") or 0
    per = lambda k: (s.get(k) or 0) * 40 / mp if gp else 0
    tp = ((s.get("tpm") or 0) + 1.3) / (tpa + 4) if gp else 0.32
    ft = ((s.get("ftm") or 0) + 2.9) / (fta + 4) if gp else 0.69
    two = (((s.get("fgm") or 0) - (s.get("tpm") or 0)) + 2) / ((fga - tpa) + 4) if gp else 0.49
    def att(v, lo, hi):
        return 30 + 65 * (v - lo) / (hi - lo)
    vol3 = min(1.0, (tpa * 40 / mp) / 5) if gp else 0
    stat = [
        att(two, 0.40, 0.64) + (h - 78) * 0.8,                          # Close
        (att(ft, 0.55, 0.88) + att(two, 0.40, 0.60)) / 2,                # Mid
        att(tp, 0.25, 0.42) * (0.45 + 0.55 * vol3) + 22 * (1 - vol3),    # Three
        att(ft, 0.55, 0.90),                                             # FT
        att(per("ast"), 0.5, 7.5),                                       # Pass
        att(per("ast") - 0.4 * per("tov") + (1 if pos == "PG" else 0) + per("fga") / 14, 0, 7.5),  # Handle
        att(per("stl"), 0.4, 2.8) * 0.6 + (62 if pos in ("PG", "SG", "SF") else 45) * 0.4,       # PerD
        att(per("blk"), 0.1, 3.5) * 0.6 + (40 + (h - 76) * 3) * 0.4,                             # IntD
        att(per("stl"), 0.3, 3.0),                                       # Steal
        att(per("blk"), 0.0, 4.0),                                       # Block
        att(per("oreb"), 0.3, 5.0),                                      # OReb
        att(per("reb") - per("oreb"), 1.5, 10.0),                        # DReb
        None, None,
        att(s.get("min") or 0, 8, 36),                                   # Stamina
    ]
    w = mins / (mins + 250)
    base = TMPL[pos]
    a = []
    for i in range(15):
        prior = base[i] + (ovr - 58) * 0.6
        if i == 12:   # Speed: height and steals
            v = 96 - (h - 72) * 3.2 + (per("stl") - 1.2) * 4 + (ovr - 58) * 0.3
        elif i == 13: # Strength: weight
            v = att(wt, 170, 265) + (ovr - 58) * 0.2
        elif stat[i] is None:
            v = prior
        else:
            v = w * stat[i] + (1 - w) * prior
            v = v * 0.85 + (ovr - 58) * 0.25 + base[i] * 0.15
        a.append(int(clamp(round(v), 25, 99)))
    cls = p.get("cls") or "FR"
    grow = {"FR": 11, "SO": 7, "JR": 4, "SR": 2, "GR": 1}.get(cls, 2)
    pid = int(p["id"]) if str(p["id"]).isdigit() else len(players)
    # dev trait: Normal / Impact / Star / Elite, more likely for young, productive players
    roll = ((pid * 2654435761) % 1000) / 1000
    dv = 0.55 * max(0, (ovr - 60) / 30) + {"FR": 0.12, "SO": 0.06}.get(cls, 0)
    dev = 3 if roll < 0.012 + dv * 0.12 else 2 if roll < 0.10 + dv * 0.35 else 1 if roll < 0.35 + dv * 0.3 else 0
    players.append(dict(id=p["id"], t=T["id"], n=p["n"], pos=pos, j=p.get("j") or "", h=h, w=wt, cls=cls,
                        home=p.get("hometown") or "", ovr=ovr, pot=clamp(ovr + grow + pid % 5, ovr, 97), dev=dev, a=a,
                        s=[gp, s.get("min") or 0, s.get("pts") or 0, s.get("reb") or 0, s.get("ast") or 0, s.get("stl") or 0,
                           s.get("blk") or 0, s.get("tov") or 0, s.get("fgm") or 0, s.get("fga") or 0, s.get("tpm") or 0,
                           s.get("tpa") or 0, s.get("ftm") or 0, s.get("fta") or 0] if gp else None))

# ---------------- recruits ----------------
alias = {"N CAROLINA": "North Carolina", "MICHIGAN ST": "Michigan St", "MISS. ST": "Mississippi St", "ARIZONA ST": "Arizona St",
         "W VIRGINIA": "West Virginia", "NRTHWESTRN": "Northwestern", "S FLORIDA": "South Florida", "S CAROLINA": "South Carolina",
         "ST. JOHN'S": "St John's", "ST MARY'S": "Saint Mary's", "SAN DIEGO ST": "San Diego St", "UC SANTA BARBARA": "Santa Barbara",
         "IOWA STATE": "Iowa State", "UTAH STATE": "Utah State", "OHIO STATE": "Ohio State", "KENT STATE": "Kent State",
         "GEORGIA TECH": "Georgia Tech", "VIRGINIA TECH": "Virginia Tech", "TEXAS A&M": "Texas A&M", "TEXAS TECH": "Texas Tech",
         "SAINT LOUIS": "Saint Louis", "GEORGE MASON": "George Mason", "WAKE FOREST": "Wake Forest", "AUSTIN PEAY": "Austin Peay"}
by_short = {T["sh"].upper(): T for T in teams}
recruits = []
unmapped = []
for line in open(os.path.join(HERE, "data", "recruits_2027.txt")):
    rk, n, pos, stt, ht, sch = line.strip().split("|")
    tid, status = None, "open"
    if sch != "-":
        name, flag = sch.rsplit(" ", 1)
        T = by_short.get(alias.get(name, name).upper()) or by_short.get(name.title().upper())
        if T: tid = T["id"]
        else: unmapped.append(name)
        status = "signed" if flag == "S" else "committed"
    ft, inch = ht.split("-")
    rk = int(rk)
    ovr = clamp(round(88 - 8 * math.log10(rk)), 72, 88)   # GFO rating from rank order, not ESPN's grade (No. 1 about 88, No. 10 about 80, No. 100 about 72)
    recruits.append(dict(n=n, pos=pos, st=stt, h=int(ft) * 12 + int(inch), rk=rk, ovr=ovr, pot=clamp(ovr + 14 - rk // 25, 78, 97), t=tid, stat=status))

future = {}
fj = json.load(open(os.path.join(HERE, "data", "cbb_recruits_future.json")))
for yr, key in ((2028, "c2028"), (2029, "c2029")):
    L = []
    for line in fj[key]:
        rk, n, pos, stt, ht, sch = line.split("|")
        ft_, inch = (ht.split("-") + ["0"])[:2]
        rk = int(rk)
        ovr = clamp(round(88 - 8 * math.log10(rk)), 72, 88)
        L.append(dict(n=n, pos=pos if pos in ("PG", "SG", "SF", "PF", "C") else "SF", st=stt, h=int(ft_) * 12 + int(inch or 0), rk=rk, ovr=ovr, pot=clamp(ovr + 14 - rk // 25, 78, 97), t=None, stat="open"))
    future[yr] = L
# ---- real program history (Sports Reference school index, Dec 23, 2026) and school state ----
STATE_AB = {"Alabama":"AL","Alaska":"AK","Arizona":"AZ","Arkansas":"AR","California":"CA","Colorado":"CO","Connecticut":"CT","Delaware":"DE","District of Columbia":"DC","Florida":"FL","Georgia":"GA","Hawaii":"HI","Idaho":"ID","Illinois":"IL","Indiana":"IN","Iowa":"IA","Kansas":"KS","Kentucky":"KY","Louisiana":"LA","Maine":"ME","Maryland":"MD","Massachusetts":"MA","Michigan":"MI","Minnesota":"MN","Mississippi":"MS","Missouri":"MO","Montana":"MT","Nebraska":"NE","Nevada":"NV","New Hampshire":"NH","New Jersey":"NJ","New Mexico":"NM","New York":"NY","North Carolina":"NC","North Dakota":"ND","Ohio":"OH","Oklahoma":"OK","Oregon":"OR","Pennsylvania":"PA","Rhode Island":"RI","South Carolina":"SC","South Dakota":"SD","Tennessee":"TN","Texas":"TX","Utah":"UT","Vermont":"VT","Virginia":"VA","Washington":"WA","West Virginia":"WV","Wisconsin":"WI","Wyoming":"WY"}
import difflib, re as _re
H = json.load(open(os.path.join(HERE, "data", "cbb_history.json")))
def norm(x): return _re.sub(r"[^a-z0-9 ]", "", x.lower().replace("&", "and").replace("saint", "st").replace("state", "st").replace("university", ""))
hist_by = {norm(h[0]): h for h in H}
SR_ALIAS = {"UMBC": "Maryland-Baltimore County", "UMass Lowell": "Massachusetts-Lowell", "VCU": "Virginia Commonwealth Rams", "SMU": "Southern Methodist Mustangs",
 "West Florida": "West Florida", "TCU": "Texas Christian Horned Frogs", "BYU": "Brigham Young Cougars", "UConn": "Connecticut Huskies", "USC": "Southern California Trojans",
 "Charleston": "College of Charleston Cougars", "Florida International": "Florida International", "Delaware": "Delaware Fightin' Blue Hens", "IU Indianapolis": "IUPUI",
 "UIC": "Illinois-Chicago", "UNLV": "Nevada–Las Vegas Rebels", "Fairleigh Dickinson": "Fairleigh Dickinson", "Le Moyne": "Le Moyne", "Mercyhurst": "Mercyhurst",
 "New Haven": "New Haven", "UT Martin": "Tennessee-Martin", "Long Island University": "Long Island University", "SIU Edwardsville": "Southern Illinois-Edwardsville",
 "LSU": "Louisiana State Fighting Tigers", "Ole Miss": "Mississippi Rebels", "VMI": "Virginia Military Institute", "SE Louisiana": "Southeastern Louisiana Lions",
 "UL Monroe": "Louisiana–Monroe Warhawks", "West Georgia": "West Georgia"}
hist_map = {}; unmatched = []
for T in teams:
    key = norm(T["loc"] + " " + T["nick"])
    h = hist_by.get(key)
    if not h and T["loc"] in SR_ALIAS:
        al = norm(SR_ALIAS[T["loc"]])
        h = hist_by.get(al) or next((v for k, v in hist_by.items() if k.startswith(al)), None)
    if not h:
        m = difflib.get_close_matches(key, list(hist_by), n=1, cutoff=0.82)
        h = hist_by.get(m[0]) if m else None
    if h:
        hist_map[T["id"]] = h
    else:
        unmatched.append(T["loc"] + " " + T["nick"])
print("history unmatched:", len(unmatched), unmatched)
for T in teams:
    h = hist_map.get(T["id"])
    if h:
        st_ = h[2].split(", ")[-1]
        T["state"] = STATE_AB.get(st_, "")
        T["city"] = h[2]
        T["hist"] = [int(h[3] or 0), int(h[5] or 0), int(h[6] or 0), int(h[7] or 0), int(h[8] or 0), int(h[9] or 0), int(h[10] or 0), int(h[11] or 0), int(h[12] or 0)]  # first yr, W, L, AP final top-25 yrs, reg conf titles, conf tourney titles, NCAA apps, Final Fours, titles
        T["titles"] = int(h[12] or 0)
    T.setdefault("proReal", 0)
    if not h:
        T["state"] = {"Florida International": "FL", "IU Indianapolis": "IN", "Fairleigh Dickinson": "NJ"}.get(T["loc"], ""); T["city"] = ""; T["hist"] = None

# ---- real 2026-27 schedules (ESPN team schedules, Dec 23, 2026): D1 vs D1 games only ----
SC = json.load(open(os.path.join(HERE, "data", "cbb_schedules.json")))
idset = {T["id"] for T in teams}; confof = {T["id"]: T["conf"] for T in teams}
games = sorted([g for g in SC.values() if g[1] in idset and g[2] in idset], key=lambda g: g[0])
dates = sorted(set(g[0][:10] for g in games))
sched = [[dates.index(g[0][:10]), g[1], g[2], g[3], 1 if confof[g[1]] == confof[g[2]] else 0] for g in games]
print("schedule games", len(sched), "dates", len(dates))

# ---- NBA alumni (Basketball Reference college pages, Dec 23, 2026), ranked by a simple career value ----
alumni = {}
ap = os.path.join(HERE, "data", "cbb_nba_alumni.json")
if os.path.exists(ap):
    AL = json.load(open(ap))                                   # {bref slug: [rows]}
    BMAP = json.load(open(os.path.join(HERE, "data", "bref_map.json")))   # {espn team id: bref slug}, checked by hand
    val = lambda r: r[6] + 1.1 * r[7] + 1.6 * r[8] + 2 * (r[9] + r[10]) + r[5] * 2
    for T in teams:
        rows = AL.get(BMAP.get(T["id"], ""), [])
        rows = sorted(rows, key=lambda r: -val(r))
        if rows:
            alumni[T["id"]] = [[r[0].replace(" *", ""), r[3], r[4], r[5], round(r[6] / r[5], 1) if r[5] else 0, r[1], r[2]] for r in rows]   # name, first, last NBA season, games, ppg, draft yr, pick
        T["proReal"] = round(sum(min(1, r[5] / 400) for r in rows if r[4] >= 2012), 2)
    print("alumni: teams with NBA players", len(alumni))

# ---- Gar's Scouting Report 2027 big board, used for the NBA Draft order ----
board = []
bj = os.path.join(HERE, "..", "..", "data", "board.js")
if os.path.exists(bj):
    txt = open(bj).read(); txt = txt[txt.index("{"):txt.rindex("}") + 1]
    for b in json.loads(txt)["BOARD"]:
        board.append([b["rank"], b["name"], b.get("team", ""), b.get("tier", ""), b.get("age") or 0, b.get("pos", "")])
print("board prospects", len(board))

out = dict(pulled="2026-12-23", tmpl=TMPL, future=future, confs={k: v[0] for k, v in CONF.items()}, cstr={k: v[1] for k, v in CONF.items()},
           teams=[{k: T[k] for k in ("id", "conf", "loc", "nick", "ab", "sh", "c1", "c2", "w", "l", "mov", "coach", "str", "nil", "nilsrc", "tier", "pres", "fac", "titles", "cs", "state", "city", "hist", "proReal")} for T in teams], sched=sched, dates=dates, alumni=alumni, board=board,
           players=players, recruits=recruits)
dst = os.path.join(HERE, "..", "..", "cbb-gm", "data.js")
os.makedirs(os.path.dirname(dst), exist_ok=True)
js = "window.CBBDATA=" + json.dumps(out, separators=(",", ":")) + ";"
open(dst, "w").write(js)
print("teams", len(teams), "players", len(players), "recruits", len(recruits), "bytes", len(js))
print("high-major not tiered:", missing_tier)
print("unmapped recruit schools:", unmapped)
top = sorted(players, key=lambda p: -p["ovr"])[:12]
print([(p["n"], p["ovr"], next(T["sh"] for T in teams if T["id"] == p["t"])) for p in top])
print("ovr dist", [sum(1 for p in players if a <= p["ovr"] < a + 10) for a in range(30, 100, 10)])
ts = sorted(teams, key=lambda T: -T["str"])[:15]
print([(T["sh"], T["str"], T["pres"]) for T in ts]); print([(T["sh"],T["str"],T["pres"],T["fac"]) for T in teams if T["sh"] in ("Duke","Gonzaga","Michigan St","UConn","Arkansas","Kansas","Kentucky","Saint Mary's","Ohio State")])
