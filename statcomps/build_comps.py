"""Stat comps: match each board prospect's current college season to college seasons
(2006-present) of players who reached the NBA. Data: sportsdataverse ESPN box scores."""
import pandas as pd, numpy as np, json, unicodedata, re, sys
D='/home/claude/work/statcomps/'
CUR=2027
import urllib.request, os
S=['minutes','field_goals_made','field_goals_attempted','three_point_field_goals_made','three_point_field_goals_attempted','free_throws_made','free_throws_attempted','offensive_rebounds','defensive_rebounds','rebounds','assists','steals','blocks','turnovers','fouls','points']
def refresh_current():
    url=f'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_mens_college_basketball_player_boxscores/player_box_{CUR}.parquet'
    tmp=D+'_cur.parquet'; urllib.request.urlretrieve(url,tmp)
    d=pd.read_parquet(tmp,columns=['season','athlete_id','athlete_display_name','team_location','athlete_position_abbreviation','did_not_play']+S); os.remove(tmp)
    d=d[(d.did_not_play!=True)&(d.minutes.fillna(0)>0)]
    g=d.groupby(['season','athlete_id']).agg(name=('athlete_display_name','last'),team=('team_location','last'),pos=('athlete_position_abbreviation','last'),gp=('minutes','size'),**{c:(c,'sum') for c in S}).reset_index()
    old=pd.read_parquet(D+'mbb_seasons.parquet'); old=old[old.season!=CUR]
    pd.concat([old,g]).to_parquet(D+'mbb_seasons.parquet',index=False)
    print('current season refreshed:',len(g),'players,',int(d.shape[0]),'box rows')
if '--no-refresh' not in sys.argv:
    try: refresh_current()
    except Exception as ex: print('refresh failed, using cached season:',ex)
m=pd.read_parquet(D+'mbb_seasons.parquet'); n=pd.read_parquet(D+'nba_seasons.parquet'); core=pd.read_parquet(D+'core_all.parquet')
m=m[m.season<=CUR].reset_index(drop=True)
def norm(s): s=unicodedata.normalize('NFD',str(s)); s=re.sub(r'[̀-ͯ]','',s).lower(); s=re.sub(r'[^a-z ]','',s); return re.sub(r'\b(jr|sr|ii|iii|iv)\b','',s).strip()
# per-season features
x=m.copy()
x['mpg']=x.minutes/x.gp
f40=lambda c: x[c]/x.minutes*40
for c,k in [('points','pts'),('offensive_rebounds','orb'),('defensive_rebounds','drb'),('assists','ast'),('steals','stl'),('blocks','blk'),('turnovers','tov'),('field_goals_attempted','fga')]: x[k+'40']=f40(c)
x['ts']=x.points/(2*(x.field_goals_attempted+0.44*x.free_throws_attempted)).replace(0,np.nan)
x['tpr']=x.three_point_field_goals_attempted/x.field_goals_attempted.replace(0,np.nan)
x['ftr']=x.free_throws_attempted/x.field_goals_attempted.replace(0,np.nan)
x['ftp']=(x.free_throws_made+7)/(x.free_throws_attempted+10)   # regressed to 70%
x['tpp']=(x.three_point_field_goals_made+10)/(x.three_point_field_goals_attempted+30)  # regressed to 33%
F=['pts40','orb40','drb40','ast40','stl40','blk40','tov40','ts','tpr','ftr','ftp','tpp']
W=dict(pts40=1.0,orb40=.8,drb40=.8,ast40=1.2,stl40=.7,blk40=.9,tov40=.5,ts=.9,tpr=.9,ftr=.6,ftp=.6,tpp=.4,ht=1.6,age=1.2)
# z-score within season among real rotation players
for s,g in x.groupby('season'):
    ref=g[(g.minutes>=(150 if s==CUR else 400))]
    for c in F: x.loc[g.index,c+'_z']=(g[c]-ref[c].mean())/ref[c].std()
core=core.set_index('athlete_id')
x=x.join(core[['height','date_of_birth','draft_year','draft_selection']],on='athlete_id')
x['dob']=pd.to_datetime(x.date_of_birth,errors='coerce',utc=True)
x['age']=((pd.to_datetime(x.season.astype(str)+'-06-25',utc=True)-x.dob).dt.days/365.25)
# NBA careers
nc=n.groupby('athlete_id').agg(nba_name=('name','last'),g=('gp','sum'),mins=('minutes','sum'),pts=('points','sum'),reb=('rebounds','sum'),ast=('assists','sum'),seasons=('season','nunique'),first=('season','min'),last=('season','max'))
best=n.assign(ppg=n.points/n.gp).query('gp>=40').groupby('athlete_id').ppg.max().rename('best_ppg')
nc=nc.join(best)
def tier(r):
    if r['first']>=CUR-2: return 'Early career'
    mpg=r.mins/max(r.g,1); b=r.best_ppg if pd.notna(r.best_ppg) else 0
    if b>=22: return 'Star'
    if b>=15 or (r.g>=300 and mpg>=28): return 'Starter'
    if r.g>=200 and mpg>=18: return 'Rotation'
    if r.g>=60: return 'Bench'
    return 'Fringe'
nc['tier']=nc.apply(tier,axis=1)
pool=x[x.athlete_id.isin(nc[nc['first']<CUR-1].index)&(x.minutes>=400)&(x.season<CUR)&x.height.notna()&x.age.notna()].copy()
# prospects
b=json.load(open('/home/claude/work/board_current.json'))
cur=x[(x.season==CUR)&(x.minutes>=30)].copy()
prev=x[(x.season==CUR-1)&(x.minutes>=300)].copy(); prev['k']=prev.name.map(norm); prev['last']=prev.k.str.split().str[-1]; cur['k']=cur.name.map(norm)
ALIAS={'babatunde oladotun':'baba oladotun','neoklis avdalas':'neo avdalas','najai hines':'najai hines'}
cur['last']=cur.k.str.split().str[-1]
def ht_in(h):
    mm=re.match(r"(\d+)'(\d+(?:\.\d+)?)",h or ''); return int(mm[1])*12+float(mm[2]) if mm else np.nan
def fmt_line(r):
    return f"{r.points/r.gp:.1f} pts, {r.rebounds/r.gp:.1f} reb, {r.assists/r.gp:.1f} ast, {100*r.ts:.0f} TS%"
def feet(h): return f"{int(h//12)}'{int(round(h%12))}\""
res={}
for p in b:
    k0=norm(p['name']); c=cur[cur.k.isin([k0,ALIAS.get(k0,k0)])]
    if c.empty: c=cur[(cur['last']==k0.split()[-1])&cur.team.str.contains(p['team'].split(' (')[0],case=False,regex=False)]
    if len(c)>1: c=c[c.team.str.contains(p['team'].split(' (')[0],case=False,regex=False)] if c.team.str.contains(p['team'],case=False,regex=False).any() else c.sort_values('minutes').tail(1)
    used=CUR
    if c.empty:
        c=prev[prev.k.isin([k0,ALIAS.get(k0,k0)])]; used=CUR-1
    if c.empty: res[p['name']]={'status':'no college stats'}; continue
    r=c.iloc[0]; h=ht_in(p.get('ht')); a=p.get('age') or np.nan
    d=np.zeros(len(pool))
    for f in F: d+=W[f]*(pool[f+'_z'].values-r[f+'_z'])**2
    d+=W['ht']*((pool.height.values-h)/2.0)**2      # 2 inches = 1 unit
    d+=W['age']*((pool.age.values-a)/0.8)**2         # 0.8 years = 1 unit
    pool['_d']=np.sqrt(d/sum(W.values()))
    top=pool.sort_values('_d').drop_duplicates('athlete_id').head(5)
    out=[]
    for _,t in top.iterrows():
        k=nc.loc[t.athlete_id]
        out.append(dict(name=k.nba_name,college=t.team,season=int(t.season),ht=feet(t.height),age=round(t.age,1),line=fmt_line(t),
            pick=(int(t.draft_selection) if pd.notna(t.draft_selection) else None),nba_g=int(k.g),nba_ppg=round(k.pts/k.g,1),nba_mpg=round(k.mins/k.g,1),best_ppg=(round(k.best_ppg,1) if pd.notna(k.best_ppg) else None),tier=k.tier,
            sim=round(max(0,100-35*t._d),0)))
    res[p['name']]=dict(status='ok',season=f'{used-1}-{str(used)[2:]}',season_line=fmt_line(r),games=int(r.gp),mpg=round(r.mpg,1),comps=out)
json.dump(res,open(D+'stat_comps.json','w'),indent=1)
print('matched',sum(v['status']=='ok' for v in res.values()),'of',len(b),'| pool',len(pool),'seasons from',pool.athlete_id.nunique(),'NBA players')
