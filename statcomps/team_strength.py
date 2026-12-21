"""Team strength and schedule strength for every D1 season, from game scores.
Rating: least-squares margin model, margin = rating(team) - rating(opponent) + home edge,
with margins capped at +/-25 and a small ridge so teams with few games stay near 0.
Schedule strength (sos) = average rating of the opponents a team played.
Writes team_strength.parquet: season, team (location name, as in mbb_seasons), rating, sos, sos_pct (0-100 within season).
"""
import os, urllib.request
import numpy as np, pandas as pd
from scipy.sparse import lil_matrix
from scipy.sparse.linalg import lsqr

D = '/home/claude/work/statcomps/'
URL = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_mens_college_basketball_player_boxscores/player_box_{}.parquet'
COLS = ['game_id', 'season', 'team_id', 'team_location', 'home_away', 'team_score', 'opponent_team_id', 'opponent_team_score']
rows = []
for yr in range(2006, 2028):
    f = f'/tmp/pb{yr}.parquet'
    if not os.path.exists(f) or yr == 2027:
        urllib.request.urlretrieve(URL.format(yr), f)
    g = pd.read_parquet(f, columns=COLS).drop_duplicates(['game_id', 'team_id'])
    g = g.dropna(subset=['team_score', 'opponent_team_score'])
    g = g[(g.team_score > 0) & (g.opponent_team_score > 0)]
    teams = pd.Index(pd.unique(pd.concat([g.team_id, g.opponent_team_id])))
    # one equation per game, seen from the home side (or the first listed side at neutral sites)
    one = g.sort_values('home_away').drop_duplicates('game_id')
    n = len(one); A = lil_matrix((n, len(teams) + 1)); y = np.zeros(n)
    ti = teams.get_indexer(one.team_id); oi = teams.get_indexer(one.opponent_team_id)
    for k in range(n):
        A[k, ti[k]] = 1; A[k, oi[k]] = -1
        A[k, len(teams)] = 1 if one.home_away.iloc[k] == 'home' else -1
        y[k] = np.clip(one.team_score.iloc[k] - one.opponent_team_score.iloc[k], -25, 25)
    sol = lsqr(A.tocsr(), y, damp=0.3)[0]
    rating = pd.Series(sol[:len(teams)], index=teams)
    rating -= rating.mean()
    g['opp_rating'] = g.opponent_team_id.map(rating)
    t = g.groupby('team_id').agg(team=('team_location', 'last'), games=('game_id', 'size'), sos=('opp_rating', 'mean'))
    t['rating'] = t.index.map(rating)
    t = t[t.games >= 10]                      # D1 teams; drops non-D1 opponents with a game or two
    t['sos_pct'] = (t.sos.rank(pct=True) * 100).round()
    t['rating_pct'] = (t.rating.rank(pct=True) * 100).round()
    t['season'] = yr
    rows.append(t.reset_index()[['season', 'team_id', 'team', 'games', 'rating', 'rating_pct', 'sos', 'sos_pct']])
    print(yr, len(t), 'teams; home edge', round(sol[-1], 1))
out = pd.concat(rows)
out.to_parquet(D + 'team_strength.parquet', index=False)
top = out[out.season == 2026].nlargest(8, 'sos')[['team', 'sos', 'rating']]
print(top.round(1).to_string(index=False))
