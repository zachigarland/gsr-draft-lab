"""Writes tools/rosters.json for the mock draft: every NBA player who has played this season,
on the team he last played for (so trades are covered), with per-game numbers. Source: ESPN NBA box
scores via sportsdataverse (GitHub release files, updated daily)."""
import pandas as pd, json, urllib.request, os, sys, datetime
SEASON = 2027
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/gsr-draft-lab/tools/rosters.json'
B = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/'
tmp = '/tmp/_nba_box.parquet', '/tmp/_nba_core.parquet'
urllib.request.urlretrieve(B + f'espn_nba_player_boxscores/player_box_{SEASON}.parquet', tmp[0])
urllib.request.urlretrieve(B + f'espn_nba_player_core/player_core_{SEASON}.parquet', tmp[1])
d = pd.read_parquet(tmp[0]); c = pd.read_parquet(tmp[1]).drop_duplicates('athlete_id').set_index('athlete_id')
for t in tmp: os.remove(t)
AB = {'GS': 'GSW', 'NO': 'NOP', 'NY': 'NYK', 'SA': 'SAS', 'UTAH': 'UTA', 'WSH': 'WAS'}
d['team'] = d.team_abbreviation.map(lambda t: AB.get(t, t))
played = d[(d.did_not_play != True) & (d.minutes.fillna(0) > 0)]
last_team = d.sort_values('game_date').groupby('athlete_id').team.last()
asof = d.game_date.max()
g = played.groupby('athlete_id').agg(gp=('minutes', 'size'), mins=('minutes', 'sum'), pts=('points', 'sum'),
        reb=('rebounds', 'sum'), ast=('assists', 'sum'), name=('athlete_display_name', 'last'), pos=('athlete_position_abbreviation', 'last'))
g['team'] = last_team.reindex(g.index)
today = pd.Timestamp(asof)
def age(i):
    try: return round((today - pd.Timestamp(c.loc[i, 'date_of_birth']).tz_localize(None)).days / 365.25, 1)
    except Exception: return None
def ht(i):
    try:
        h = float(c.loc[i, 'height']); return f"{int(h // 12)}'{int(h % 12)}\""
    except Exception: return ''
R = {}
for i, r in g.iterrows():
    R.setdefault(r.team, []).append(dict(n=r['name'], p=r.pos or '', a=age(i), h=ht(i), g=int(r.gp), m=round(r.mins / r.gp, 1),
        pts=round(r.pts / r.gp, 1), reb=round(r.reb / r.gp, 1), ast=round(r.ast / r.gp, 1)))
for t in R: R[t].sort(key=lambda x: -x['m'] * min(1, x['g'] / 5))
# Trades newer than the box score data: move players to their new team (name -> new team)
MOVES = {'Michael Porter Jr.': 'NOP', 'Terance Mann': 'NOP', 'Trey Murphy III': 'BKN', 'Jordan Poole': 'BKN'}  # Dec 10, 2026 Nets-Pelicans
for _n, _t in MOVES.items():
    for _k in list(R):
        hit = [x for x in R[_k] if x['n'] == _n]
        if hit and _k != _t:
            R[_k] = [x for x in R[_k] if x['n'] != _n]; R.setdefault(_t, []).extend(hit)
for _k in R: R[_k].sort(key=lambda x: -x.get('m', 0))
json.dump({'asof': str(asof), 'teams': R}, open(OUT, 'w'), separators=(',', ':'))
print('rosters:', len(R), 'teams,', sum(map(len, R.values())), 'players, games through', asof)
