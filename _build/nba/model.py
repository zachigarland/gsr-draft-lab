"""Merges every source into work/nba_db.json. Run after fetch.py (or with the saved work folder)."""
import pandas as pd, json, re, sys, warnings
from collections import defaultdict
from common import *
warnings.filterwarnings('ignore')
P=lambda n: pd.read_parquet(SDV+n)
nn=lambda v: None if v is None or (isinstance(v,float) and v!=v) or v is pd.NaT else v
def ht(s):
    m=re.match(r"(\d)[' -]+(\d+)",str(s)); return f"{m[1]}-{m[2]}" if m else None
# ---------- players on rosters ----------
er=P('espn_nba_rosters__rosters_2027.parquet'); nr=P('nba_stats_rosters__rosters_2027.parquet'); core=P('espn_nba_player_core__player_core_2027.parquet'); xw=P('nba_crosswalk__nba_player_crosswalk_2027.parquet')
bb=pd.read_csv(BBD+'Player_Totals.csv',low_memory=False); bb27=bb[bb.season==2027]
corei={str(r.athlete_id):r for r in core.itertuples()}
e2n={str(r.espn_athlete_id).split('.')[0]:str(r.nba_player_id).split('.')[0] for r in xw.itertuples() if nn(r.espn_athlete_id) and nn(r.nba_player_id)}
bio=pd.read_csv(BBD+'Player_Career_Info.csv',low_memory=False)
players={}
two={K(x['player']):x for x in facts('two_way')}
nrk={}
for r in nr.itertuples(): nrk[K(r.player)]=r
for r in er.itertuples():
    k=K(r.display_name); eid=str(r.athlete_id); n=nrk.get(k); c=corei.get(eid)
    team=BY_ESPN[int(r.team_id)]
    p={'k':k,'name':r.display_name,'espn':eid,'nba':e2n.get(eid) or (str(int(n.player_id)) if n is not None else None),'team':team,'pos':nn(r.position_abbreviation),'ht':ht(r.height),'wt':int(re.sub(r'\D','',str(r.weight))) if re.search(r'\d',str(r.weight)) else None,
       'dob':str(r.date_of_birth)[:10] if nn(r.date_of_birth) else None,'num':nn(r.jersey) and str(r.jersey),'born':', '.join(x for x in [nn(r.birth_place_city),nn(r.birth_place_state)] if x) or None,'country':nn(r.birth_place_country)}
    if n is not None:
        p['exp']=0 if str(n.exp)=='R' else int(n.exp) if str(n.exp).isdigit() else None; p['school']=nn(n.school); p['acq']=nn(n.how_acquired); p['npos']=nn(n.position); p['nteam']=BY_NBA.get(int(n.team_id))
        if not p['ht']: p['ht']=nn(n.height)
        if not p['num'] and nn(n.num): p['num']=str(n.num)
    if c is not None:
        if nn(c.draft_year): p['draft']=[int(c.draft_year),int(c.draft_round),int(c.draft_selection)]
        if p.get('exp') is None and nn(c.experience_years) is not None: p['exp']=max(0,int(c.experience_years)-1)
    if k in two: p['two']=1
    players[k]=p
have={p['nba'] for p in players.values()}
for k,n in nrk.items():
    if k in players or str(int(n.player_id)) in have: continue
    t=BY_NBA[int(n.team_id)]
    players[k]={'k':k,'name':n.player,'espn':None,'nba':str(int(n.player_id)),'team':t,'pos':nn(n.position),'ht':nn(n.height),'wt':int(n.weight) if nn(n.weight) else None,'dob':pd.to_datetime(n.birth_date).date().isoformat() if nn(n.birth_date) else None,'num':nn(n.num) and str(n.num),'exp':0 if str(n.exp)=='R' else int(n.exp),'school':nn(n.school),'acq':nn(n.how_acquired),'npos':nn(n.position),'nteam':t,**({'two':1} if k in two else {})}
diff=[(p['name'],p['team'],p['nteam']) for p in players.values() if p.get('nteam') and p['nteam']!=p['team']]
print('players',len(players),'ESPN vs NBA team mismatch',diff)
print('two-way list not on rosters',[x['player']+' '+x['team'] for k,x in two.items() if k not in players],'two-way team mismatch',[(x['player'],x['team'],players[k]['team']) for k,x in two.items() if k in players and players[k]['team']!=x['team']])
# ---------- contracts ----------
rows=[l.split('|') for l in open(W+'/raw/bbref_contracts.txt',encoding='utf8').read().split('\n') if l.count('|')>=9]
bbc=defaultdict(list)
for r in rows:
    y=[]
    for v in r[3:9]:
        m=re.match(r'(\d+)([PTE]?)$',v); y.append((int(m[1]),m[2]) if m else None)
    while y and y[-1] is None: y.pop()
    bbc[K(r[1])].append({'bb':r[0],'name':r[1],'team':BY_BB[r[2]],'y':y,'gtd':int(r[9]) if r[9] else 0})

# ---------- roster corrections the feeds have not caught up with (checked against Hoops Rumors roster counts, Dec 24 2026) ----------
for nm in ['AK Okereke','Kevin McCullar Jr.','Drake Allen','Lawson Lovering','Drew Peterson','Gary Harris','Kobe Bufkin']: players.pop(K(nm),None)
players[K('Gary Trent Jr.')]['team']='POR'
players[K('Chucky Hepburn')]={'k':K('Chucky Hepburn'),'name':'Chucky Hepburn','espn':'4712876','nba':'1642977','team':'UTA','pos':'G','ht':'6-0','wt':190,'dob':None,'num':None,'exp':1,'school':'Louisville','acq':'Signed on 12/25/26','two':1}
players[K('Quenton Jackson')].setdefault('exp',3)
# Anthony Davis trade, official Dec 31, 2026: Davis to GSW for Green, Porzingis, Moody and GSW's 2032 first. WAS waived Gill and Vukcevic to finish it.
for nm in ['Anthony Gill','Tristan Vukcevic']: players.pop(K(nm),None)
TRADED={'anthonydavis':('WAS','GSW'),'draymondgreen':('GSW','WAS'),'kristapsporzingis':('GSW','WAS'),'mosesmoody':('GSW','WAS')}
for p_ in players.values(): p_['pos']={'PG':'G','SG':'G','SF':'F','PF':'F'}.get(p_.get('pos'),p_.get('pos'))
for k,(a,b) in TRADED.items():
    if k in players: players[k]['team']=b
    for c in bbc.get(k,[]):
        if c['team']==a: c['team']=b
# ---------- contracts ----------
SPLIT={('damianlillard','POR'):[(13398800,''),(14104000,'P')],('damianlillard','MIL'):[(22516603,'')]*4,('bradleybeal','LAC'):[(6424800,''),(6746040,'P')],('bradleybeal','PHX'):[(19383010,'')]*4,
('kentaviouscaldwellpope','MEM'):[(17744971,'')],('kentaviouscaldwellpope','PHI'):[(2449421,'')],('klaythompson','DAL'):[(7660317,'')],('klaythompson','MIA'):[(5600000,''),(5880000,'P')],
('kevinporter','MIL'):[(5390700,'')],('kevinporter','ORL'):[(2431769,''),(3450720,'T')],('oliviermaxenceprosper','MEM'):[(2497812,'')],('oliviermaxenceprosper','DAL'):[(1002360,'')]*2}
ADD={('quentonjackson','IND'):[(2584539,''),(2934742,'')],('dylancardwell','SAC'):[(2150917,''),(2525901,''),(2735698,'T')]}
DEADONLY={('jonathanisaac','ORL'):(2449421,8000000)}
contracts={}; dead=[]
seen=set()
for k,v in bbc.items():
    for c in v:
        key=(k,c['team'])
        if key in seen: continue
        seen.add(key); y=[list(z) if z else None for z in c['y']]
        if key in SPLIT: y=[list(z) for z in SPLIT[key]]
        if key in DEADONLY: y=[[DEADONLY[key][0],'']]; dead.append({'player':c['name'],'team':c['team'],'y':[[2027,DEADONLY[key][1]]]})
        y=[[SEASON+i,z[0],z[1]] for i,z in enumerate(y) if z]
        if k in players and players[k]['team']==c['team'] and not players[k].get('two'): contracts[k]={'y':y,'gtd':c['gtd']}
        elif k=='nicolasbatum': continue # retired, option declined
        elif y: dead.append({'player':c['name'],'team':c['team'],'y':[z[:2] for z in y]})
for (k,t),y in ADD.items(): contracts[k]={'y':[[SEASON+i,a,o] for i,(a,o) in enumerate(y)],'gtd':0}
# dead money BBRef does not list
have={(K(d['player']),d['team']) for d in dead}
import csv
for r in csv.reader(open(BBD+'g_nba_dead_money.csv')):
    if r[0]=='Player' or not r[6]: continue
    nm=re.sub(r'\.? WAIVED$','',r[0]); t=r[11]; ys=[int(float(x)) for x in r[6:11]]
    if (K(nm),t) in have:
        d=[d for d in dead if K(d['player'])==K(nm) and d['team']==t][0]
        if K(nm)=='nassirlittle': d['y']=[[SEASON+i,a] for i,a in enumerate(ys) if a]
        continue
    dead.append({'player':nm,'team':t,'y':[[SEASON+i,a] for i,a in enumerate(ys) if a]})
for d in dead: # stretched money has no options
    if d['player']=='Gary Trent Jr.': d['y']=[[2027,15200000],[2028,16400000],[2029,16400000],[2030,16000000]]; d['why']='League ruled the 2026 deal broke cap rules. Milwaukee still carries it.'
WHY={'damianlillard':'Waived and stretched, July 2025','bradleybeal':'Bought out and stretched, July 2025','nassirlittle':'Waived and stretched, 2024','demarderozan':'Waived July 2026, partial guarantee stretched','jonasvalanciunas':'Waived July 2026, partial guarantee stretched','camwhitmore':'Waived and stretched','javalemcgee':'Waived and stretched, 2023','johnkonchar':'Waived and stretched','didilouzada':'Waived and stretched, 2022','vasilijemicic':'Bought out and stretched','coleanthony':'Bought out and stretched','oliviermaxenceprosper':'Waived and stretched','mamadidiakite':'Waived and stretched','ejliddell':'Waived and stretched','rickyrubio':'Bought out and stretched','klaythompson':'Bought out in 2026','kentaviouscaldwellpope':'Bought out in 2026','jonathanisaac':'Waived with $8M guaranteed, then re-signed'}
for d in dead:
    if K(d['player'])=='anthonygill' and d['team']=='WAS': d['y']=[[2027,1339235]]; d['why']='Waived Dec 31, 2026 to complete the Anthony Davis trade. His minimum deal was not guaranteed, so Washington carries only what he earned.'
    if K(d['player'])=='tristanvukcevic' and d['team']=='WAS': d['y']=[[2027,3000000]]; d['why']='Waived Dec 31, 2026 to complete the Anthony Davis trade. Owed $3 million this season; his 2027-28 team option is voided.'
for d in dead: d.setdefault('why',WHY.get(K(d['player']),'Waived')); d['k']=K(d['player'])
# Trent: rest-of-season minimum with Portland (3+ years, so the cap charge is the prorated two-year minimum)
days=174; left=(dt.date(2027,4,11)-dt.date(2026,12,25)).days+1
contracts[K('Gary Trent Jr.')]={'y':[[2027,round(MINSCALE[2]*left/days),'']],'gtd':0,'est':1,'note':'Terms not announced. Shown as a rest-of-season minimum.'}
# Reaves: final terms came in at four years, $180M
c=contracts[K('Austin Reaves')]; b=c['y'][0][1]; r=round(b*.08); inc=[0,round(b*.0417),round(b*.0417)+r,round(b*.0417)+2*r]
c['y']=[[2027+i,b+x,'P' if i==3 else ''] for i,x in enumerate(inc)]; c['note']='ESPN reported final terms of four years, $180 million. Later-year numbers are estimates built to that total.'
# Towns: extension agreed Dec 24, 2026 (four years, $220M, player option in 2030-31). He gives up the 2027-28 player option.
c=contracts[K('Karl-Anthony Towns')]; b=220000000/4.48
c['y']=[[2027,c['y'][0][1],'']]+[[2028+i,round(b*(1+.08*i)),'P' if i==3 else ''] for i in range(4)]; c['note']='Agreed to a four-year, $220 million extension on December 24 that starts in 2027-28. It is not signed yet. The yearly numbers assume 8 percent raises, which matches the $49.1 million starting salary that has been reported.'
for nm,t in {'Damian Lillard':'Portland pays him $13.4 million this season. Milwaukee still carries $22.5 million a year for waiving him in 2025.','Bradley Beal':'Phoenix still carries $19.4 million a year from his 2025 buyout.','DeMar DeRozan':'Away from the Nuggets since December 24 while the two sides talk about splitting up. Sacramento still carries $3.3 million a year from waiving him in July.','Klay Thompson':'Dallas still carries $7.7 million from his buyout.','Kentavious Caldwell-Pope':'Memphis still carries $17.7 million from his buyout.','Jonathan Isaac':'Waived by Orlando with $8 million guaranteed, then brought back on a minimum deal.','Kevin Porter Jr.':'Milwaukee still carries $5.4 million after waiving him in October.'}.items():
    if K(nm) in contracts: contracts[K(nm)]['note']=t
# options and declines
T={'Player option':'P','Team option':'T','Mutual option':'M'}
fa27={K(x['player']):x for x in facts('free_agents_2027')}; fa28={K(x['player']):x for x in facts('free_agents_2028')}
decl=set()
for x in facts('rookie_options'):
    k=K(x['player'])
    if x['status'].startswith('declined') and k in contracts:
        cut=[z for z in contracts[k]['y'] if z[0]<2028]; decl.add(k)
        if len(cut)<len(contracts[k]['y']): contracts[k]['y']=cut
        contracts[k]['declined']=1
    elif k in contracts:
        for z in contracts[k]['y']:
            if z[0]==2028 and z[2]=='T': z[2]=''   # exercised
for src,yr in ((fa27,2028),(fa28,2029)):
    for k,x in src.items():
        if k in contracts and x['type'] in T and k!='karlanthonytowns':
            for z in contracts[k]['y']:
                if z[0]==yr: z[2]=T[x['type']]
for c in contracts.values():
    if c['y'][0][0]==2027: c['y'][0][2]=''
# free agency year and type
for k,c in contracts.items():
    p=players[k]; last=c['y'][-1][0]; 
    x=fa27.get(k) if last==2027 else fa28.get(k) if last==2028 else None
    if x and x['type'] in('UFA','RFA'): ty=x['type']
    else:
        yos=(p.get('exp') or 0)+(last-SEASON)+1; ty='RFA' if yos<=3 or (p.get('draft') and p['draft'][1]==1 and yos==4 and p['draft'][0]==last-4 and not c.get('declined')) else 'UFA'
    c['fa']=[last,ty]
# deals: how the contract was signed
sig={}
for x in facts('signings'):
    if not x['camp'] and x['years']: sig.setdefault(K(x['player']),[]).append(x)
ext={}
for x in facts('extensions'): ext.setdefault(K(x['player']),[]).append(x)
MAXS={2024:(34005250,40806300,47607350),2025:(35147000,42176400,49205800),2026:(38661750,46394100,54126450),2027:(41240250,49488300,57736350)}
for k,c in contracts.items():
    p=players[k]; o=[]
    for x in ext.get(k,[]):
        if not x['starts']: x['starts']=x['signed']+1
        if x['starts']<=c['y'][-1][0] and x['starts']+x['years']-1>=2027: o.append({'t':x['kind']+' extension','s':x['starts'],'n':x['years'],'tot':x['total'],'signed':x['signed'],'team':x['team'],'max':x['max'],'inc':x['incentives']})
    for x in sig.get(k,[]):
        if x['year']+x['years']>=2027 and x['year']<=2026: o.append({'t':'Re-signed' if x['type']=='R' else 'Free agent','s':x['year']+1,'n':x['years'],'tot':x['total'],'signed':x['year']+1,'team':x['team']})
    if p.get('draft') and p['draft'][0]+4>=2027 and not any(x['s']<=2027 for x in o): o.append({'t':'Rookie scale' if p['draft'][1]==1 else 'Second-round pick','s':p['draft'][0]+1,'n':4 if p['draft'][1]==1 else None,'tot':None,'signed':p['draft'][0]+1,'team':None})
    o.sort(key=lambda x:(x['s'],x['signed'])); past=[x for x in o if x['s']<=2027]; o=past[-1:]+[x for x in o if x['s']>2027]; c['deals']=o
    cur=[x for x in o if x['s']<=2027]; c['type']=(cur[-1]['t'] if cur else 'Minimum' if c['y'][0][1]<=MINSCALE[2] else 'Standard')
    if c['type'] in('Free agent','Re-signed') and c['y'][0][1] in MINSCALE.values(): c['type']='Minimum'
    m=[a for a in MAXS[2027] if abs(c['y'][0][1]-a)<2000]
    if m: c['max']=1
for f,key,val in (('trade_kickers','kick',lambda x:x['pct']),('vetoes','veto',lambda x:x['why'])):
    for x in facts(f):
        k=K(x['player'])
        if f=='trade_kickers' and x['status']!='active':
            if x['status']=='future' and k in contracts: contracts[k]['kick2']=x['pct']
            continue
        if k in contracts: contracts[k][key]=val(x); 
        else: print(f,'not under contract:',x['player'],x['team'])
for x in facts('trade_restrictions'):
    k=K(x['player'])
    if k in contracts: contracts[k]['restr']=[x['until'],x['why'],bool(x.get('aggregateOnly'))]
for x in facts('non_guaranteed'):
    k=K(x['player'])
    if k in contracts: contracts[k]['ng']=1
    else: print('non-guaranteed not found',x)
# ---------- payroll check ----------
pay=defaultdict(lambda: defaultdict(int)); dm=defaultdict(lambda: defaultdict(int))
for k,c in contracts.items():
    for y,a,o in c['y']: pay[players[k]['team']][y]+=a
for d in dead:
    for y,a in d['y']: dm[d['team']][y]+=a
nocon=[p['name']+' '+p['team'] for k,p in players.items() if not p.get('two') and k not in contracts]
print('no contract:',nocon)
BT=dict(ORL=220.557,NYK=220.398,GSW=219.764,OKC=218.062,MIN=215.327,PHX=210.310,CLE=208.970,DEN=208.177,MIA=206.936,PHI=206.643,IND=205.320,LAL=201.333,TOR=201.189,HOU=200.412,LAC=199.912,BOS=198.722,ATL=198.504,SAS=196.131,NOP=195.286,DET=193.324,POR=192.062,WAS=191.463,MIL=191.359,SAC=191.149,DAL=189.066,UTA=184.039,CHA=170.576,CHI=166.064,BKN=164.844,MEM=161.204)
for t in TEAMS:
    a=pay[t][2027]+dm[t][2027]; df=a/1e6-BT[t]
    if abs(df)>.0015: print('  payroll differs from BBRef',t,round(a/1e6,3),BT[t],round(df,3))

print('contracts',len(contracts),'dead',len(dead)); from collections import Counter; print(Counter(c['type'] for c in contracts.values())); print(Counter(c['fa'][0] for c in contracts.values()),Counter(z[2] for c in contracts.values() for z in c['y']))

# ---------- ids for history ----------
bio['k']=bio.player.map(K); bio['dob']=bio.birth_date.astype(str).str[:10]
bb_by={}
for r in bio.itertuples(): bb_by.setdefault(r.k,[]).append((r.player_id,r.dob,int(r.to) if r.to==r.to else 0,r.colleges if isinstance(r.colleges,str) else None,r.birth_date,r.debut))
bbid={c['bb'] for v in bbc.values() for c in v}
nobb=[]
for k,p in players.items():
    c=[x for x in bb_by.get(k,[]) if x[2]>=2020]
    m=[x for x in c if p.get('dob') and x[1]==p['dob']] or [x for x in c if x[0] in bbid] or c
    if m: p['bb']=m[0][0]; p['dob']=p.get('dob') or m[0][1]; p['colleges']=m[0][3]
    else: nobb.append(p['name'])
print('no history id',len(nobb),nobb[:40])
bb2k={p['bb']:k for k,p in players.items() if p.get('bb')}
# ---------- career lines ----------
pg=pd.read_csv(BBD+'Player_Per_Game.csv',low_memory=False); adv=pd.read_csv(BBD+'Advanced.csv',low_memory=False)
pg=pg[pg.player_id.isin(bb2k)&(pg.season<2027)]; adv=adv[adv.player_id.isin(bb2k)&(adv.season<2027)]
ad={(r.player_id,r.season,r.team):r for r in adv.itertuples()}
F1=lambda v,n=1: None if v!=v or v is None else round(float(v),n)
car=defaultdict(list); teamsof=defaultdict(lambda: defaultdict(list))
for r in pg.itertuples():
    if re.match(r'\dTM|TOT',str(r.team)): continue
    teamsof[r.player_id][r.season].append(r.team)
for (pid,ss),g in pg.groupby(['player_id','season']):
    r=g[g.team.astype(str).str.match(r'\dTM|TOT')]; r=(r if len(r) else g).iloc[0]; a=ad.get((pid,ss,r.team))
    car[bb2k[pid]].append([int(ss),'/'.join(BY_BB.get(t,t) for t in teamsof[pid][ss]),int(r.g),F1(r.mp_per_game),F1(r.pts_per_game),F1(r.trb_per_game),F1(r.ast_per_game),F1(r.stl_per_game),F1(r.blk_per_game),F1(r.fg_percent,3),F1(r.x3p_percent,3),F1(r.ft_percent,3),F1(a.ts_percent,3) if a is not None else None,F1(a.ws) if a is not None else None,F1(a.bpm) if a is not None else None,F1(a.vorp) if a is not None else None])
# ---------- honours ----------
aw=defaultdict(list)
sh=pd.read_csv(BBD+'Player_Award_Shares.csv'); NM={'nba mvp':'MVP','nba dpoy':'Defensive Player of the Year','nba roy':'Rookie of the Year','nba smoy':'Sixth Man of the Year','nba mip':'Most Improved Player','nba clutch_poy':'Clutch Player of the Year'}
for r in sh[(sh.winner==True)&sh.player_id.isin(bb2k)&sh.award.isin(NM)].itertuples(): aw[bb2k[r.player_id]].append([NM[r.award],int(r.season)])
eo=pd.read_csv(BBD+'End_of_Season_Teams.csv')
for r in eo[eo.player_id.isin(bb2k)].itertuples(): aw[bb2k[r.player_id]].append([f'{r.type} {r.number_tm} Team',int(r.season)])
asx=pd.read_csv(BBD+'All-Star_Selections.csv')
for r in asx[asx.player_id.isin(bb2k)].itertuples(): aw[bb2k[r.player_id]].append(['All-Star',int(r.season)])
a26=facts('awards_2026')
for x in a26['players']:
    if K(x[1]) in players: aw[K(x[1])].append([x[0],2026])
fm=facts('finals_mvp')
for y,n in fm:
    if K(n) in players: aw[K(n)].append(['Finals MVP',y])
# ---------- salary history ----------
esp=json.load(open(W+'/raw/espn_contracts.json')); ms=pd.read_csv(BBD+'g_nba_salaries_master.csv')
hist={}
n2k={p['nba']:k for k,p in players.items() if p.get('nba')}
for r in ms.itertuples():
    k=n2k.get(str(int(r.nba_id)) if r.nba_id==r.nba_id else None)
    if k: hist.setdefault(k,{}).setdefault(int(r.year),[]).append([r.team,int(r.salary)])
for k,p in players.items():
    for row in esp.get(p.get('espn') or '',[]):
        y,t,sal=row[0],row[1],row[2]
        if y in(2025,2026) and sal: hist.setdefault(k,{})[y]=[[BY_ESPN.get(int(t),''),int(sal)]]
OV={('gordonhayward',0):0}
for k,h in hist.items():
    players[k]['sal']=[[y,'/'.join(dict.fromkeys(a for a,b in v)),sum(b for a,b in v)] for y,v in sorted(h.items())]
# ---------- this season ----------
ps=P('nba_stats_player_season_stats__player_season_stats_2027.parquet'); ps['player_id']=ps.player_id.astype(str)
g=lambda m,mode: ps[(ps.measure_type==m)&(ps.per_mode==mode)].set_index('player_id')
b1,tt,av,mi,sc,us,df_=g('base','pergame'),g('base','totals'),g('advanced','pergame'),g('misc','pergame'),g('scoring','pergame'),g('usage','pergame'),g('defense','pergame')
im=P('nba_player_impact__nba_player_impact_2027.parquet'); im['player_id']=im.player_id.astype(str); im=im.set_index('player_id')
tv=P('nba_tracking_value__nba_tracking_value_2027.parquet'); tv['player_id']=tv.player_id.astype(str); tv=tv.set_index('player_id')
sv=P('nba_shot_value__nba_shot_value_2027.parquet'); sv['player_id']=sv.player_id.astype(str); sv=sv.set_index('player_id')
cu=P('nba_current_impact__nba_current_impact_2027.parquet'); cu['player_id']=cu.player_id.astype(str); cu=cu.sort_values('as_of').groupby('player_id').tail(1).set_index('player_id')
R=lambda v,n=1: None if v is None or v!=v else (round(float(v),n) if n else int(round(float(v))))
miss=[]
for k,p in players.items():
    i=p.get('nba')
    if not i or i not in b1.index: miss.append(p['name']); continue
    b,t,a=b1.loc[i],tt.loc[i],av.loc[i]
    p['st']={'gp':int(b.gp),'w':int(b.w),'l':int(b.l),'min':R(b['min']),'pts':R(b.pts),'reb':R(b.reb),'oreb':R(b.oreb),'dreb':R(b.dreb),'ast':R(b.ast),'stl':R(b.stl),'blk':R(b.blk),'tov':R(b.tov),'pf':R(b.pf),'fgm':R(b.fgm),'fga':R(b.fga),'fg':R(b.fg_pct,3),'tpm':R(b.fg3m),'tpa':R(b.fg3a),'tp':R(b.fg3_pct,3),'ftm':R(b.ftm),'fta':R(b.fta),'ft':R(b.ft_pct,3),'pm':R(b.plus_minus),'dd':int(b.dd2),'td':int(b.td3),
      'ts':R(a.ts_pct,3),'efg':R(a.efg_pct,3),'usg':R(a.usg_pct,3),'ortg':R(a.off_rating),'drtg':R(a.def_rating),'net':R(a.net_rating),'astp':R(a.ast_pct,3),'rebp':R(a.reb_pct,3),'tovp':R(a.tm_tov_pct,1),'pie':R(a.pie,3),'pace':R(a.pace)}
    p['tot']={'min':R(t['min'],0),'pts':R(t.pts,0),'reb':R(t.reb,0),'ast':R(t.ast,0),'stl':R(t.stl,0),'blk':R(t.blk,0),'tov':R(t.tov,0),'fgm':R(t.fgm,0),'fga':R(t.fga,0),'tpm':R(t.fg3m,0),'tpa':R(t.fg3a,0),'ftm':R(t.ftm,0),'fta':R(t.fta,0),'pm':R(t.plus_minus,0),'pf':R(t.pf,0)}
    if i in mi.index: q=mi.loc[i]; p['mi']={'paint':R(q.pts_paint),'fb':R(q.pts_fb),'ch2':R(q.pts_2nd_chance),'otov':R(q.pts_off_tov),'pfd':R(q.pfd)}
    if i in sc.index: q=sc.loc[i]; p['sc']={'p3':R(q.pct_pts_3pt,3),'pmr':R(q.pct_pts_2pt_mr,3),'pp':R(q.pct_pts_paint,3),'pft':R(q.pct_pts_ft,3),'uast':R(q.pct_uast_fgm,3)}
    if i in im.index: q=im.loc[i]; p['imp']={'rapm':R(q.adj_rapm,2),'orapm':R(q.o_adj_rapm,2),'drapm':R(q.d_adj_rapm,2),'bpm':R(q.bpm,1),'obpm':R(q.obpm,1),'dbpm':R(q.dbpm,1),'spm':R(q.spm,2),'war':R(q.war,2)}
    if i in cu.index: q=cu.loc[i]; p.setdefault('imp',{}).update({'cur':R(q.current_impact,2),'ocur':R(q.o_current_impact,2),'dcur':R(q.d_current_impact,2)})
    if i in tv.index: q=tv.loc[i]; p['trk']={'drives':R(q.drives/q.gp),'touches':R(q.touches/q.gp),'top':R(q.time_of_poss/q.gp),'passes':R(q.passes/q.gp),'rim':R(q.rim_protect_pts_saved,1),'potast':R(q.ast_pts_created/q.gp),'cs3':R(q.cs_pts/q.gp),'pu':R(q.pu_pts/q.gp),'dfga':R(q.d_fga/q.gp),'dfg':R(q.d_fg_pct,3)}
    if i in sv.index: q=sv.loc[i]; p['shot']={'pae':R(q.points_above_expected,1),'att':int(q.n_att),'tal':R(q.talent_pct,3),'q':R(q.selection_quality,3)}
print('no stats this season',len(miss),miss[:60])
# ---------- game logs ----------
gl=P('nba_stats_player_game_logs__player_game_logs_2027.parquet'); gl['player_id']=gl.player_id.astype(str); logs={}
for i,x in gl.sort_values('game_date').groupby('player_id'):
    k=n2k.get(i)
    if not k: continue
    logs[k]=[[str(r.game_date)[:10],r.matchup.split(' ')[1].replace('vs.','v'),r.matchup.split(' ')[2],r.wl,int(r.min or 0),int(r.pts),int(r.reb),int(r.ast),int(r.stl),int(r.blk),int(r.tov),int(r.fgm),int(r.fga),int(r.fg3m),int(r.fg3a),int(r.ftm),int(r.fta),int(r.plus_minus) if r.plus_minus==r.plus_minus else 0,r.game_id] for r in x.itertuples()]
# ---------- positions, slugs, ratings ----------
rat={}
rt=open(ROOT+'/_build/nba-gm/data/ratings_2627.txt',encoding='utf8').read()
for l in rt.split('\n'):
    m=re.match(r'^([^|]+)\|',l)
    if m: q=l.split('|'); rat[K(q[0])]=q
seen={}
contracts[K('Gary Trent Jr.')]['deals']=[]
for k,c in contracts.items():
    p=players[k]; h={r[0]:(r[2],r[1]) for r in p.get('sal',[])}; cur=[x for x in c['deals'] if x['s']<=2027]
    if not cur and c['type'] in('Standard','Minimum'):
        s0,v=2027,c['y'][0][1]
        while c['type']=='Standard' and h.get(s0-1) and h[s0-1][0] and .9<=v/h[s0-1][0]<=1.085 and h[s0-1][0]>3.6e6: s0-=1; v=h[s0][0]
        if c['type']=='Standard': c['deals'].insert(0,{'t':'Veteran contract','s':s0,'n':None,'tot':None,'signed':s0,'team':None})
        c['type']='Minimum' if c['type']=='Minimum' else 'Veteran contract'
    elif cur and cur[-1]['t'] in('Free agent','Re-signed'):
        x=cur[-1]; pre=h.get(x['s']-1,(0,''))[1].split('/')[-1]; r=x['t']=='Re-signed'
        x['t']='Restricted free agent' if r else 'Re-signed' if pre==x['team'] else 'Free agent signing'
        if c['type']!='Minimum': c['type']=x['t']
        elif len(c['y'])>1 or (x['n'] or 1)>1: pass
for k,p in sorted(players.items(),key=lambda x:-(x[1].get('tot',{}).get('min') or 0)):
    s0=slug(p['name']); 
    if s0 in seen: s0+='-2'; print('slug clash',p['name'])
    seen[s0]=k; p['slug']=s0
    if p.get('dob'): y,m_,d_=map(int,p['dob'].split('-')); td=dt.date(2026,12,26); p['age']=td.year-y-((td.month,td.day)<(m_,d_))
    if k=='garytrent': contracts[k].update(type='Free agent signing',deals=[{'t':'Free agent signing','s':2027,'n':1,'tot':None,'signed':2027,'team':'POR'}])
    if k in aw: p['aw']=sorted(aw[k],key=lambda x:-x[1])
    if k in car: p['car']=car[k]
    if k in logs: p['log']=logs[k]
    if k in contracts: p['c']=contracts[k]
# the outside guarantee total can predate a new extension (Towns)
for c in contracts.values():
    if any(x['s']>2027 for x in c['deals']) and (c.get('gtd') or 0)<=c['y'][0][1]<sum(z[1] for z in c['y'] if not z[2]): c['gtd']=sum(z[1] for z in c['y'] if not z[2])
# an option season that sits before a signed extension is already picked up
for k,c in contracts.items():
    nx=[x['s'] for x in c['deals'] if x['s']>2027]
    if nx:
        for z in c['y']:
            if z[2] and z[0]<min(nx): z[2]=''
import datetime as _dt
db={'asof':_dt.date.today().isoformat(),'statsThrough':str(gl.game_date.max())[:10],'players':players,'dead':dead}
json.dump(db,open(W+'/nba_db.json','w'),ensure_ascii=False)
print('db',len(players),'size',os.path.getsize(W+'/nba_db.json')//1024,'KB; ratings lines',len(rat),'stats through',db['statsThrough'])
print('rating sample',list(rat.items())[:2])
