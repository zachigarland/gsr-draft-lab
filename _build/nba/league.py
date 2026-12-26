"""League-wide data: standings, games, team stats, lineups, injuries, officials, depth charts, odds, history. Writes work/nba_league.json."""
import pandas as pd, json, re, warnings, math
from collections import defaultdict, Counter
from common import *
warnings.filterwarnings('ignore')
P=lambda n: pd.read_parquet(SDV+n)
R=lambda v,n=1: None if v is None or v!=v else (round(float(v),n) if n else int(round(float(v))))
db=json.load(open(W+'/nba_db.json')); PL=db['players']; E2K={p['espn']:k for k,p in PL.items() if p.get('espn')}; N2K={p['nba']:k for k,p in PL.items() if p.get('nba')}
L={'asof':db['asof'],'through':db['statsThrough']}
# standings
st=P('nba_stats_standings__standings_2027.parquet'); ts=P('nba_stats_team_strength__team_strength_2027.parquet').set_index('team_id'); T={}
for r in st.itertuples():
    a=BY_NBA[int(r.team_id)]; s=ts.loc[r.team_id] if r.team_id in ts.index else ts.loc[int(r.team_id)]
    pf,pa=float(r.points_pg),float(r.opp_points_pg); e=pf**14/(pf**14+pa**14); g=int(r.wins)+int(r.losses)
    T[a]={'w':int(r.wins),'l':int(r.losses),'pct':float(r.win_pct),'seed':int(r.playoff_rank),'gb':float(r.conference_games_back or 0),'home':r.home,'road':r.road,'l10':r.l10,'streak':r.str_current_streak.replace(' ',''),'conf':r.conference_record.strip(),'div':r.division_record.strip(),'divrk':int(r.division_rank),'ot':r.ot,'close':r.three_pts_or_less,'blow':r.ten_pts_or_more,'o500':r.opp_over500.strip(),'ahead':r.ahead_at_third,'behind':r.behind_at_third,
      'pf':pf,'pa':pa,'diff':float(r.diff_points_pg),'xw':round(e*g,1),'net':R(s.net_rtg),'ortg':R(s.off_rtg),'drtg':R(s.def_rtg),'adj':R(s.adj_net_rtg),'adjo':R(s.adj_off_rtg),'adjd':R(s.adj_def_rtg),'sos':R(s.sos,2),'pace':R(s.pace),'adjr':int(s.adj_net_rtg_rank)}
L['teams']=T
# ESPN projections (BPI)
b=P('espn_nba_team_power_index__team_power_index_2027.parquet'); b=b[b.as_of_date==b.as_of_date.max()]; L['bpiDate']=str(b.as_of_date.max())[:10]
for r in b.itertuples():
    a=BY_ESPN[int(float(r.team_id))]; T[a]['bpi']={'bpi':R(r.bpi),'rk':int(r.bpirank),'o':R(r.bpioffense),'d':R(r.bpidefense),'pw':R(r.projectedw),'pl':R(r.projectedl),'po':R(r.probmakeplayoffs),'t6':R(r.top6seed),'pi':R(r.playinchance),'cs':R(r.probmakeconfsemi),'cf':R(r.probmakeconfchamp),'fin':R(r.probmaketitlegame),'ti':R(r.probwintitle),'p1':R(r.probno1draftpick)}
# games
gm=P('espn_nba_schedules__nba_schedule_2027.parquet'); ob=P('espn_nba_officials__officials_2027.parquet'); G=[]
for r in gm.sort_values('date').itertuples():
    if int(float(r.home_id)) not in BY_ESPN or int(float(r.away_id)) not in BY_ESPN: continue
    d=pd.Timestamp(r.date).tz_convert('America/New_York'); dn=bool(r.status_type_completed)
    G.append([str(r.id),d.strftime('%Y-%m-%d'),d.strftime('%-I:%M %p').lower() if r.time_valid else 'TBD',BY_ESPN[int(float(r.away_id))],BY_ESPN[int(float(r.home_id))],int(r.away_score) if dn else None,int(r.home_score) if dn else None,(r.notes_headline or '') if isinstance(r.notes_headline,str) else '',(r.broadcast if isinstance(r.broadcast,str) else ''),r.venue_full_name if isinstance(r.venue_full_name,str) else '',str(r.status_type_detail or '') if dn and 'OT' in str(r.status_type_detail) else ''])
L['games']=G; print('games',len(G),'done',sum(g[5] is not None for g in G))
# head to head
h2h=defaultdict(lambda:[0,0])
for g in G:
    if g[5] is None: continue
    w,l=(g[3],g[4]) if g[5]>g[6] else (g[4],g[3]); h2h[w+l][0]+=1; h2h[l+w][1]+=1
L['h2h']={k:v for k,v in h2h.items()}
# team stats
t=P('nba_stats_team_season_stats__team_season_stats_2027.parquet'); TS=defaultdict(dict)
def grab(m,cols,mode='pergame',pre=''):
    x=t[(t.measure_type==m)&(t.per_mode==mode)]
    for r in x.itertuples():
        for c,n in cols.items(): TS[BY_NBA[int(r.team_id)]][pre+(n[0])]=R(getattr(r,c),n[1])
grab('base',{'pts':('pts',1),'fgm':('fgm',1),'fga':('fga',1),'fg_pct':('fg',3),'fg3m':('tpm',1),'fg3a':('tpa',1),'fg3_pct':('tp',3),'ftm':('ftm',1),'fta':('fta',1),'ft_pct':('ft',3),'oreb':('oreb',1),'dreb':('dreb',1),'reb':('reb',1),'ast':('ast',1),'tov':('tov',1),'stl':('stl',1),'blk':('blk',1),'pf':('pf',1),'plus_minus':('pm',1)})
grab('advanced',{'off_rating':('ortg',1),'def_rating':('drtg',1),'net_rating':('net',1),'ast_pct':('astp',3),'ast_to':('ato',2),'oreb_pct':('orebp',3),'dreb_pct':('drebp',3),'tm_tov_pct':('tovp',3),'efg_pct':('efg',3),'ts_pct':('ts',3),'pace':('pace',1)})
x=t[(t.measure_type=='four-factors')&(t.per_mode=='pergame')]
for r in x.itertuples(): TS[BY_NBA[int(r.team_id)]].update({'ftr':R(r.fta_rate,3),'oefg':R(r.opp_efg_pct,3),'oftr':R(r.opp_fta_rate,3),'otov':R(r.opp_tov_pct,3),'ooreb':R(r.opp_oreb_pct,3)})
x=t[(t.measure_type=='opponent')&(t.per_mode=='pergame')]
oc=[c for c in t.columns if c.startswith('opp_') and not c.endswith('_rank')]
for r in x.itertuples(): TS[BY_NBA[int(r.team_id)]].update({'opts':R(getattr(r,'opp_pts',None)),'ofg':R(getattr(r,'opp_fg_pct',None),3),'otp':R(getattr(r,'opp_fg3_pct',None),3),'otpa':R(getattr(r,'opp_fg3a',None)),'oreb_':R(getattr(r,'opp_reb',None)),'oast':R(getattr(r,'opp_ast',None)),'otv':R(getattr(r,'opp_tov',None))})
x=t[(t.measure_type=='misc')&(t.per_mode=='pergame')]
for r in x.itertuples(): TS[BY_NBA[int(r.team_id)]].update({'paint':R(r.pts_paint),'fb':R(r.pts_fb),'ch2':R(r.pts_2nd_chance),'poto':R(r.pts_off_tov),'opaint':R(r.opp_pts_paint),'ofb':R(r.opp_pts_fb)})
L['tstats']=TS
# recent form: last 15 games net points
lg=P('nba_stats_team_game_logs__team_game_logs_2027.parquet').sort_values('game_date')
for i,x in lg.groupby('team_id'):
    a=BY_NBA[int(i)]; y=x.tail(10); T[a]['l10d']=R(y.plus_minus.mean()); T[a]['l5d']=R(x.tail(5).plus_minus.mean()); T[a]['form']=''.join(x.tail(10).wl)
# lineups
l=P('nba_stats_lineups__lineups_2027.parquet'); l=l[(l.measure_type=='advanced')&(l.per_mode=='totals')&(l['min']>=30)]
L['lineups']=[[BY_NBA.get(int(r.team_id),''),r.group_name.replace(' - ',', '),int(r.gp),int(r.w),int(r.l),R(r['min'] if False else r.min,0),R(r.off_rating),R(r.def_rating),R(r.net_rating),R(r.efg_pct,3),R(r.pace)] for r in l.sort_values('min',ascending=False).itertuples()]
print('lineups',len(L['lineups']))
# depth charts
d=P('espn_nba_depthcharts__depthcharts_2027.parquet'); d=d[d.as_of_date==d.as_of_date.max()]; L['depthDate']=str(d.as_of_date.max())[:10]; dc=defaultdict(lambda: defaultdict(list))
for r in d.sort_values('depth_rank').itertuples():
    k=E2K.get(str(r.athlete_id))
    if k and PL[k]['team']==BY_ESPN[int(r.team_id)]: dc[BY_ESPN[int(r.team_id)]][str(r.position_slot).upper()].append(k)
L['depth']=dc
# injuries now
e=P('espn_nba_injuries__injuries_2027.parquet'); e=e[e.as_of_date==e.as_of_date.max()]; L['injDate']=str(e.as_of_date.max())[:10]; inj=[]
for r in e.itertuples():
    k=E2K.get(str(r.athlete_id))
    if not k: continue
    inj.append({'k':k,'team':PL[k]['team'],'st':r.status,'part':' '.join(x for x in [r.detail_side,r.detail_type] if isinstance(x,str) and x and x!='Not Specified').strip(),'ret':str(r.detail_return_date)[:10] if isinstance(r.detail_return_date,str) else None,'since':str(r.injury_date)[:10],'note':(r.short_comment if isinstance(r.short_comment,str) else '')[:260]})
L['inj']=inj; print('injuries',len(inj),Counter(x['st'] for x in inj))
# games missed and salary lost
ir=P('nba_stats_injury_report__injury_report_2027.parquet'); ir=ir[ir.reason.astype(str).str.startswith('Injury/Illness')&ir.person_id.notna()]
ir=ir.sort_values('report_datetime').groupby(['game_id','person_id']).tail(1); ir=ir[(ir.current_status=='Out')&(ir.game_date.astype(str)<=L['through'])]
played=set(); gl=P('nba_stats_player_game_logs__player_game_logs_2027.parquet')
for r in gl.itertuples(): played.add((r.game_id,str(r.player_id)))
gm_=defaultdict(list)
for r in ir.itertuples():
    pid=str(int(r.person_id))
    if (r.game_id,pid) in played: continue
    k=N2K.get(pid)
    if k: gm_[k].append((str(r.game_date)[:10],r.reason.replace('Injury/Illness - ',''),BY_NBA.get(int(r.team_id)) if r.team_id==r.team_id else None))
lost=[]
for k,v in gm_.items():
    sal=(PL[k].get('c') or {}).get('y',[[0,0]])[0][1]; lost.append([k,PL[k]['team'],len(v),round(sal/82*len(v)),Counter(x[1].split(';')[0].strip() for x in v).most_common(1)[0][0]])
L['lost']=sorted(lost,key=lambda x:-x[3]); print('players who missed games',len(lost),lost[0] if lost else None)
# officials
of=ob.copy(); res={g[0]:g for g in G if g[5] is not None}; tb=P('espn_nba_team_boxscores__team_box_2027.parquet'); fc=[c for c in tb.columns if 'foul' in c.lower()]; print('foul cols',fc)
fl=tb.groupby(tb.game_id.astype(str))[[c for c in ['fouls','free_throws_attempted','technical_fouls','total_technical_fouls'] if c in tb]].sum()
rf=defaultdict(lambda:{'g':0,'pts':0,'hw':0,'f':0,'fta':0,'t':0,'crew':0})
for r in of.itertuples():
    g=res.get(str(r.game_id))
    if not g: continue
    q=rf[r.official_full_name]; q['g']+=1; q['pts']+=g[5]+g[6]; q['hw']+=g[6]>g[5]; q['crew']+=int(r.official_order)==1
    if str(r.game_id) in fl.index: z=fl.loc[str(r.game_id)]; q['f']+=float(z.get('fouls',0)); q['fta']+=float(z.get('free_throws_attempted',0)); q['t']+=float(z.get('total_technical_fouls',z.get('technical_fouls',0)))
L['refs']=[[n,q['g'],R(q['pts']/q['g']),R(q['f']/q['g']),R(q['fta']/q['g']),R(100*q['hw']/q['g']),q['crew'],R(q['t']/q['g'],2)] for n,q in sorted(rf.items(),key=lambda x:-x[1]['g'])]
n=len(res); L['refavg']=[R(sum(g[5]+g[6] for g in res.values())/n),R(float(fl.fouls.sum())/len(fl)) if 'fouls' in fl else None,R(float(fl.free_throws_attempted.sum())/len(fl)) if 'free_throws_attempted' in fl else None,R(100*sum(g[6]>g[5] for g in res.values())/n)]
# coaches, transactions
c=P('nba_stats_coaches__coaches_2027.parquet'); co=defaultdict(dict)
for r in c.itertuples():
    if r.coach_type in('Head Coach','Interim Head Coach'): co[BY_NBA[int(r.team_id)]]['head']=r.coach_name
    elif 'Coach' in str(r.coach_type) and 'Strength' not in r.coach_type: co[BY_NBA[int(r.team_id)]].setdefault('asst',[]).append(r.coach_name)
L['coaches']=co; print('coaches',len(co),[t for t in TEAMS if not co.get(t,{}).get('head')])
tx=P('espn_nba_transactions__transactions_2027.parquet'); tx['d']=tx.transaction_date.astype(str).str[:10]
L['tx']=[[r.d,BY_ESPN.get(int(float(r.team_id)),''),r.description.strip()] for r in tx.sort_values('d',ascending=False).itertuples()]
# 2026 playoffs
s6=P('espn_nba_schedules__nba_schedule_2026.parquet'); s6=s6[s6.season_type.isin([3,5])].sort_values('date'); ser={}; pi=[]
for r in s6.itertuples():
    a,h=BY_ESPN.get(int(float(r.away_id))),BY_ESPN.get(int(float(r.home_id)))
    if not a or not h: continue
    x,y=int(r.away_score),int(r.home_score); nt=str(r.notes_headline or ''); d=pd.Timestamp(r.date).tz_convert('America/New_York').strftime('%Y-%m-%d')
    if int(r.season_type)==5: pi.append([d,a,h,x,y,nt]); continue
    rd=re.sub(r' - Game \d.*','',nt); q=ser.setdefault(rd+'|'+'-'.join(sorted([a,h])),{'rd':rd,'g':[],'t':sorted([a,h])}); q['g'].append([d,a,h,x,y])
L['po26']={'series':list(ser.values()),'playin':pi}; print([(q['rd'],q['t'],Counter((g[1] if g[3]>g[4] else g[2]) for g in q['g'])) for q in ser.values()][-3:])
json.dump(L,open(W+'/nba_league.json','w'),ensure_ascii=False); print('ok',os.path.getsize(W+'/nba_league.json')//1024,'KB')
