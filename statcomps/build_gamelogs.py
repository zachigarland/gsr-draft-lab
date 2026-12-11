"""2026-27 game logs for every college player on the board, from ESPN box scores
(sportsdataverse espn_mens_college_basketball_player_boxscores release).
Writes /home/claude/work/gamelogs.json: {name: {"team":..., "games":[...]}}."""
import pandas as pd, json, unicodedata, re, urllib.request, os, sys
W = '/home/claude/work/'
CUR = 2027
URL = f'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_mens_college_basketball_player_boxscores/player_box_{CUR}.parquet'
def norm(s):
    s = unicodedata.normalize('NFD', str(s)); s = re.sub(r'[̀-ͯ]', '', s).lower()
    s = re.sub(r'[^a-z ]', '', s); return re.sub(r'\b(jr|sr|ii|iii|iv)\b', '', s).split() 
ALIAS = {'babatunde oladotun': ['baba oladotun'], 'najai hines': ['najai hines'], 'neoklis avdalas': ['neo avdalas']}
TEAMFIX = {'UConn': 'UConn', 'Miami': 'Miami', 'NC State': 'NC State', 'Pittsburgh': 'Pittsburgh', 'South Florida': 'South Florida',
           "Saint Mary's": "Saint Mary's", "St. John's": "St. John's", 'Texas A&M': 'Texas A&M'}
tmp = W + 'statcomps/_pb.parquet'
urllib.request.urlretrieve(URL, tmp)
d = pd.read_parquet(tmp); os.remove(tmp)
d = d[(d.did_not_play != True) & (d.minutes.fillna(0) > 0)].copy()
d['key'] = d.athlete_display_name.map(lambda s: ' '.join(norm(s)))
b = json.load(open(W + 'board_current.json'))
out, miss = {}, []
for p in b:
    if p.get('cls') == 'Intl': continue
    keys = [' '.join(norm(p['name']))] + ALIAS.get(' '.join(norm(p['name'])), [])
    r = d[d.key.isin(keys)]
    if r.athlete_id.nunique() > 1:
        t = p['team'].lower()
        r2 = r[r.team_location.str.lower().eq(t) | r.team_short_display_name.str.lower().eq(t) | r.team_display_name.str.lower().str.startswith(t)]
        if r2.athlete_id.nunique() == 1: r = r2
    if r.empty or r.athlete_id.nunique() != 1: miss.append(p['name']); continue
    r = r.sort_values('game_date')
    g = []
    for x in r.itertuples():
        gs = (x.points + 0.4*x.field_goals_made - 0.7*x.field_goals_attempted - 0.4*(x.free_throws_attempted - x.free_throws_made)
              + 0.7*x.offensive_rebounds + 0.3*x.defensive_rebounds + x.steals + 0.7*x.assists + 0.7*x.blocks - 0.4*x.fouls - x.turnovers)
        g.append(dict(d=x.game_date.strftime('%b %-d'), o=x.opponent_team_location, ha='vs' if x.home_away == 'home' else '@',
                      res=('W' if x.team_winner else 'L') + f' {int(x.team_score)}-{int(x.opponent_team_score)}', gs=bool(x.starter),
                      mn=int(round(x.minutes)), fg=f'{int(x.field_goals_made)}-{int(x.field_goals_attempted)}',
                      tp=f'{int(x.three_point_field_goals_made)}-{int(x.three_point_field_goals_attempted)}',
                      ft=f'{int(x.free_throws_made)}-{int(x.free_throws_attempted)}', reb=int(x.rebounds), ast=int(x.assists),
                      stl=int(x.steals), blk=int(x.blocks), to=int(x.turnovers), pf=int(x.fouls), pts=int(x.points), sc=round(gs, 1)))
    out[p['name']] = dict(team=r.iloc[-1].team_location, thru=d.game_date.max().strftime('%b %-d'), games=g)
json.dump(out, open(W + 'gamelogs.json', 'w'), separators=(',', ':'))
print('game logs:', len(out), 'players, through', d.game_date.max(), '| no match:', ', '.join(miss) or 'none')
