"""Find past college seasons most like each prospect's current season.
Pool: every D1 season 2006-2026 with 400+ minutes (players who made the NBA and players who did not).
Hard filters: same class year (1st, 2nd, 3rd, 4th+ D1 season in the data) and height within 2 inches.
Similarity: per-40 pts, reb, ast, stl, blk, tov, TS%, 3PA rate, FTA rate, FT% and 3P% (both regressed),
each z-scored within its own season so eras compare fairly.
Usage: python3 similar_seasons.py [first_rank] [last_rank]   -> prints a table, writes similar_seasons.json
"""
import json, re, sys, unicodedata
import numpy as np, pandas as pd

D = '/home/claude/work/statcomps/'
W = '/home/claude/work/'
CUR = 2027
lo, hi = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1, 10)

m = pd.read_parquet(D + 'mbb_seasons.parquet')
core = pd.read_parquet(D + 'core_all.parquet').drop_duplicates('athlete_id').set_index('athlete_id')
nba = pd.read_parquet(D + 'nba_seasons.parquet')

def norm(s):
    s = unicodedata.normalize('NFD', str(s)); s = re.sub(r'[\u0300-\u036f]', '', s).lower()
    s = re.sub(r'[^a-z ]', '', s); return re.sub(r'\b(jr|sr|ii|iii|iv)\b', '', s).strip()

x = m[m.minutes > 0].copy()
x = x.sort_values(['athlete_id', 'season'])
x['yr'] = x.groupby('athlete_id').cumcount() + 1          # nth D1 season in the data
x['yr'] = x.yr.clip(upper=4)
per40 = lambda c: x[c] / x.minutes * 40
x['pts40'] = per40('points'); x['reb40'] = per40('rebounds'); x['ast40'] = per40('assists')
x['stl40'] = per40('steals'); x['blk40'] = per40('blocks'); x['tov40'] = per40('turnovers')
fga = x.field_goals_attempted.replace(0, np.nan)
x['ts'] = x.points / (2 * (x.field_goals_attempted + 0.44 * x.free_throws_attempted)).replace(0, np.nan)
x['tpr'] = x.three_point_field_goals_attempted / fga
x['ftr'] = x.free_throws_attempted / fga
x['ftp'] = (x.free_throws_made + 7) / (x.free_throws_attempted + 10)
x['tpp'] = (x.three_point_field_goals_made + 5) / (x.three_point_field_goals_attempted + 15)
F = ['pts40', 'reb40', 'ast40', 'stl40', 'blk40', 'tov40', 'ts', 'tpr', 'ftr', 'ftp', 'tpp']
WT = dict(pts40=1.0, reb40=1.2, ast40=1.2, stl40=1.4, blk40=1.3, tov40=.5, ts=1.0, tpr=.9, ftr=.6, ftp=.7, tpp=1.4)
for s, g in x.groupby('season'):
    ref = g[g.minutes >= (150 if s == CUR else 400)]
    for c in F:
        x.loc[g.index, c + '_z'] = (g[c] - ref[c].mean()) / ref[c].std()
x = x.join(core[['height', 'date_of_birth']], on='athlete_id')
_c = pd.read_parquet(D + 'core_all.parquet').dropna(subset=['draft_selection']).drop_duplicates('athlete_id').set_index('athlete_id')
x = x.join(_c[['draft_year', 'draft_selection']], on='athlete_id')
DR = {}
for d in json.load(open(D + 'drafts_2022_2026.json')): DR.setdefault(norm(d['name']), []).append((d['year'], d['pick']))
STILL = set(x[x.season == CUR].athlete_id)
def draft(c):
    if pd.notna(c.draft_selection) and pd.notna(c.draft_year) and c.draft_year >= c.season: return int(c.draft_year), int(c.draft_selection)
    for y, p in DR.get(norm(c['name']), []):
        if y >= c.season: return y, p
    return None
dob = pd.to_datetime(x.date_of_birth, errors='coerce', utc=True)
x['age'] = (pd.to_datetime(x.season.astype(str) + '-06-25', utc=True) - dob).dt.days / 365.25
ts = pd.read_parquet(D + 'team_strength.parquet')
x = x.merge(ts[['season', 'team', 'sos', 'sos_pct', 'rating_pct']], on=['season', 'team'], how='left')
# prospects: December schedules are mostly non-conference, so use the team's full 2025-26 schedule strength
last = ts[ts.season == CUR - 1].set_index('team')
cm = x.season == CUR
x.loc[cm, 'sos'] = x.loc[cm, 'team'].map(last.sos).fillna(x.loc[cm, 'sos'])
x.loc[cm, 'sos_pct'] = x.loc[cm, 'team'].map(last.sos_pct).fillna(x.loc[cm, 'sos_pct'])
x.loc[cm, 'rating_pct'] = x.loc[cm, 'team'].map(last.rating_pct).fillna(x.loc[cm, 'rating_pct'])
for se, g in x.groupby('season'):
    ref = ts[ts.season == (CUR - 1 if se == CUR else se)]
    x.loc[g.index, 'sos_z'] = (g.sos - ref.sos.mean()) / ref.sos.std()

# NBA outcome per athlete
# NBA careers keyed by normalized name (college and NBA ids differ for older players)
nba['k'] = nba.name.map(norm)
nc = nba.groupby('k').agg(g=('gp', 'sum'), mins=('minutes', 'sum'), pts=('points', 'sum'), first=('season', 'min'),
    reb=('rebounds', 'sum'), ast=('assists', 'sum'), stl=('steals', 'sum'), blk=('blocks', 'sum'),
    fgm=('field_goals_made', 'sum'), fga=('field_goals_attempted', 'sum'), tpm=('three_point_field_goals_made', 'sum'),
    tpa=('three_point_field_goals_attempted', 'sum'), ftm=('free_throws_made', 'sum'), fta=('free_throws_attempted', 'sum'))
best = nba.assign(ppg=nba.points / nba.gp).query('gp>=40').groupby('k').ppg.max()
nc['ppg'] = nc.pts / nc.g; nc['mpg'] = nc.mins / nc.g; nc['best'] = best
LASTCOL = None
def career(name, season, aid=None):
    k = norm(name)
    if k not in nc.index: return None
    r = nc.loc[k]
    if r['first'] < season: return None          # same name, different (older) player
    if aid is not None and LASTCOL is not None and aid in LASTCOL.index and r['first'] > LASTCOL[aid] + 2: return None  # same name, NBA career starts too late to be him
    return r
def outcome(name, season):
    r = career(name, season)
    if r is None: return 'no NBA games'
    b = r.best if pd.notna(r.best) else r.ppg
    return f"NBA {int(r.g)} g, {r.ppg:.1f} ppg, {r.mpg:.0f} mpg (best {b:.1f})"

LASTCOL = x.groupby('athlete_id').season.max()
pool = x[(x.season >= 2007) & (x.season < CUR) & (x.minutes >= 400) & x.height.notna() & x.sos_pct.notna()].copy()
# 2006-07 to 2008-09: class year rests on 2004-05 and 2005-06 data, which miss some games, so drop
# "freshmen" and "sophomores" whose known draft-night age is too old for that class
old = (pool.season <= 2009) & pool.age.notna() & (((pool.yr == 1) & (pool.age > 20.5)) | ((pool.yr == 2) & (pool.age > 21.5)))
pool = pool[~old]
cur = x[(x.season == CUR) & (x.minutes >= 100)].copy(); cur['k'] = cur.name.map(norm)

CLS = {'Fr': 1, 'So': 2, 'Jr': 3, 'Sr': 4, 'Gr': 4}
def inches(h):
    mm = re.match(r"(\d)'(\d+)", h or ''); return int(mm[1]) * 12 + int(mm[2]) if mm else None
def line(r):
    gp = r.gp; f = lambda c: r[c] / gp
    fg = r.field_goals_made / r.field_goals_attempted * 100 if r.field_goals_attempted else 0
    tp = r.three_point_field_goals_made / r.three_point_field_goals_attempted * 100 if r.three_point_field_goals_attempted else 0
    ft = r.free_throws_made / r.free_throws_attempted * 100 if r.free_throws_attempted else 0
    return (f"{f('points'):.1f}p {f('rebounds'):.1f}r {f('assists'):.1f}a {f('steals'):.1f}s {f('blocks'):.1f}b, "
            f"{fg:.0f}/{tp:.0f}/{ft:.0f}, {f('three_point_field_goals_attempted'):.1f} 3PA, TS {r.ts*100:.0f}")

board = json.load(open(W + 'board_current.json'))
out = {}
for p in board:
    if not lo <= p['rank'] <= hi: continue
    k = norm(p['name']); row = cur[(cur.k == k) & cur.team.str.contains(p['team'].split()[0], case=False, na=False)]
    if row.empty: row = cur[cur.k == k]
    if row.empty:
        out[p['name']] = dict(rank=p['rank'], team=p['team'], cls=p['cls'], ht=p['ht'], pos=p['pos'], none=True); continue
    r = row.sort_values('minutes').iloc[-1]
    ht = inches(p.get('ht')); yr = CLS.get(p.get('cls'), int(r.yr))
    same = pool[pool.yr.clip(upper=4) == min(yr, 4)]
    cand = same[(same.height - ht).abs() <= 1] if ht else same
    if ht and len(cand) < 150: cand = same[(same.height - ht).abs() <= 2]
    zc = [c + '_z' for c in F]
    if pd.notna(r.sos_pct):
        for band in (15, 25, 40):
            near = cand[(cand.sos_pct - r.sos_pct).abs() <= band]
            if len(near) >= 25: break
        cand = near
    d = sum(WT[c] * (cand[c + '_z'] - r[c + '_z']) ** 2 for c in F)
    if pd.notna(r.sos_z): d = d + 1.5 * (cand.sos_z - r.sos_z) ** 2
    if ht: d = d + 1.0 * (cand.height - ht) ** 2
    cand = cand.assign(dist=np.sqrt(d / (sum(WT.values()) + 2.5))).dropna(subset=['dist']).sort_values('dist')
    cand['nba'] = [career(n, se, a) is not None for n, se, a in zip(cand['name'], cand.season, cand.athlete_id)]
    top25 = cand.head(25); hit = int(top25.nba.sum())

    res = []
    for _, c in cand.head(20).iterrows():
        h = int(c.height); hs = f"{h//12}'{h%12}\""
        sim = max(0, round(100 - c.dist * 40))
        gp = c.gp; pg = lambda k: round(c[k] / gp, 1)
        pct = lambda m_, a_: round(c[m_] / c[a_] * 100, 1) if c[a_] else None
        cr = career(c['name'], c.season, c.athlete_id)
        res.append(dict(name=c['name'], team=c.team, season=f"{c.season-1}-{str(c.season)[2:]}", yr=int(c.yr), ht=hs, gp=int(gp),
            mpg=round(c.minutes / gp, 1), pts=pg('points'), reb=pg('rebounds'), ast=pg('assists'), stl=pg('steals'), blk=pg('blocks'), tov=pg('turnovers'),
            fg=pct('field_goals_made', 'field_goals_attempted'), tp=pct('three_point_field_goals_made', 'three_point_field_goals_attempted'),
            tpa=round(c.three_point_field_goals_attempted / gp, 1), ft=pct('free_throws_made', 'free_throws_attempted'), ts=round(c.ts * 100, 1),
            nba=bool(cr is not None), nba_g=int(cr.g) if cr is not None else 0, nba_ppg=round(cr.ppg, 1) if cr is not None else None,
            nba_mpg=round(cr.mpg, 1) if cr is not None else None, nba_best=round(cr.best, 1) if cr is not None and pd.notna(cr.best) else None, sim=sim,
            sos_pct=int(c.sos_pct) if pd.notna(c.sos_pct) else None, team_pct=int(c.rating_pct) if pd.notna(c.rating_pct) else None,
            age=round(c.age, 1) if pd.notna(c.age) else None,
            draft=(lambda dr: f"{dr[0]} #{dr[1]}" if dr else ('Still in college' if c.athlete_id in STILL else 'Undrafted'))(draft(c)),
            draft_pick=(draft(c) or (None, None))[1],
            **({} if cr is None else dict(nba_rpg=round(cr.reb / cr.g, 1), nba_apg=round(cr.ast / cr.g, 1), nba_spg=round(cr.stl / cr.g, 1),
                nba_bpg=round(cr.blk / cr.g, 1), nba_fg=round(cr.fgm / cr.fga * 100, 1) if cr.fga else None,
                nba_tp=round(cr.tpm / cr.tpa * 100, 1) if cr.tpa else None, nba_ft=round(cr.ftm / cr.fta * 100, 1) if cr.fta else None))))
    pr = r; gp = pr.gp
    me = dict(pts=round(pr.points/gp,1), reb=round(pr.rebounds/gp,1), ast=round(pr.assists/gp,1), stl=round(pr.steals/gp,1), blk=round(pr.blocks/gp,1),
              tov=round(pr.turnovers/gp,1), fg=round(pr.field_goals_made/max(pr.field_goals_attempted,1)*100,1),
              tp=round(pr.three_point_field_goals_made/max(pr.three_point_field_goals_attempted,1)*100,1), tpa=round(pr.three_point_field_goals_attempted/gp,1),
              ft=round(pr.free_throws_made/max(pr.free_throws_attempted,1)*100,1), ts=round(pr.ts*100,1), gp=int(gp), mpg=round(pr.minutes/gp,1), sos_pct=int(pr.sos_pct) if pd.notna(pr.sos_pct) else None, team_pct=int(pr.rating_pct) if pd.notna(pr.rating_pct) else None)
    pool_nba = []
    for _, c in cand[cand.nba & (cand.season <= 2024)].iterrows():
        dr = draft(c)
        if dr and dr[0] >= 2024: continue
        cr = career(c['name'], c.season, c.athlete_id)
        if cr is None or any(x['name'] == c['name'] for x in pool_nba): continue
        pool_nba.append(dict(name=c['name'], season=f"{c.season-1}-{str(c.season)[2:]}", sim=max(0, round(100 - c.dist * 40)),
            nba_g=int(cr.g), nba_ppg=round(cr.ppg, 1), nba_mpg=round(cr.mpg, 1), nba_best=round(cr.best, 1) if pd.notna(cr.best) else None,
            nba_tp=round(cr.tpm / cr.tpa * 100, 1) if cr.tpa else None, nba_tpa=round(cr.tpa / cr.g, 1), nba_spg=round(cr.stl / cr.g, 2),
            nba_bpg=round(cr.blk / cr.g, 2), nba_rpg=round(cr.reb / cr.g, 1), nba_apg=round(cr.ast / cr.g, 1)))
        if len(pool_nba) == 40: break
    out[p['name']] = dict(rank=p['rank'], team=p['team'], cls=p['cls'], ht=p['ht'], pos=p['pos'], me=me, hit25=hit, comps=res, nba_pool=pool_nba)
json.dump(out, open(D + 'similar_seasons.json', 'w'), indent=1)
