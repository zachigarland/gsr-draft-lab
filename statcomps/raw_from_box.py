"""Build espn_raw.txt season totals from the sportsdataverse ESPN box scores (fallback when the ESPN tab is unreachable)."""
import pandas as pd, json, urllib.request, os, sys
sys.path.insert(0,'/home/claude/work/statcomps')
W='/home/claude/work/'
URL='https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_mens_college_basketball_player_boxscores/player_box_2027.parquet'
import unicodedata, re
def norm(s):
    s=unicodedata.normalize('NFD',str(s)); s=re.sub(r'[̀-ͯ]','',s).lower()
    s=re.sub(r'[^a-z ]','',s); return ' '.join(re.sub(r'\b(jr|sr|ii|iii|iv)\b','',s).split())
ALIAS={'babatunde oladotun':['baba oladotun'],'neoklis avdalas':['neo avdalas']}
tmp=W+'statcomps/_pb2.parquet'; urllib.request.urlretrieve(URL,tmp); d=pd.read_parquet(tmp); os.remove(tmp)
d=d[(d.did_not_play!=True)&(d.minutes.fillna(0)>0)].copy(); d['key']=d.athlete_display_name.map(norm)
print('through',d.game_date.max())
b=json.load(open(W+'board_current.json')); out=[]
for p in b:
    if p.get('cls')=='Intl': continue
    k=norm(p['name']); r=d[d.key.isin([k]+ALIAS.get(k,[]))]
    if r.athlete_id.nunique()>1:
        t=p['team'].lower(); r2=r[r.team_location.str.lower().eq(t)|r.team_short_display_name.str.lower().eq(t)|r.team_display_name.str.lower().str.startswith(t)]
        if r2.athlete_id.nunique()==1: r=r2
    if r.empty or r.athlete_id.nunique()!=1: continue
    r=r.drop_duplicates('game_id'); s=lambda c:int(r[c].fillna(0).sum())
    v=[len(r),int(round(r.minutes.sum())),s('field_goals_made'),s('field_goals_attempted'),s('free_throws_made'),s('free_throws_attempted'),
       s('three_point_field_goals_made'),s('three_point_field_goals_attempted'),s('points'),s('offensive_rebounds'),s('defensive_rebounds'),
       s('rebounds'),s('assists'),s('turnovers'),s('steals'),s('blocks')]
    out.append(p['name']+' : '+' '.join(map(str,v)))
open(sys.argv[1],'w').write('\n'.join(out)+'\n'); print(len(out),'players')
