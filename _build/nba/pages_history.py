"""Awards, All-NBA teams, All-Stars, champions, G League, history hub."""
from site_ import *
import pandas as pd
from collections import defaultdict,Counter
import pages_league as PLG, pages_teams as PT
def build():
    sh=pd.read_csv(BBD+'Player_Award_Shares.csv'); eo=pd.read_csv(BBD+'End_of_Season_Teams.csv'); ast=pd.read_csv(BBD+'All-Star_Selections.csv').drop_duplicates(['player_id','season']); bb={p['bb']:p['k'] for p in PL.values() if p.get('bb')}
    ps=pd.read_csv(BBD+'Player_Season_Info.csv',low_memory=False); tm=defaultdict(list)
    for r in ps.itertuples():
        if not re.match(r'\dTM|TOT',str(r.team)): tm[(r.player_id,int(r.season))].append(str(r.team))
    nm=lambda i,n: pl(bb[i]) if i in bb else esc(n)
    tmof=lambda i,y: '/'.join(tm.get((i,y),[])[-1:]) or '-'
    A26=facts('awards_2026'); V=A26['voting']; id26={}
    AW=[('mvp','Most Valuable Player','MVP','nba mvp'),('dpoy','Defensive Player of the Year','Defensive Player of the Year','nba dpoy'),('roy','Rookie of the Year','Rookie of the Year','nba roy'),('sixth-man','Sixth Man of the Year','Sixth Man of the Year','nba smoy'),('most-improved','Most Improved Player','Most Improved Player','nba mip'),('clutch','Clutch Player of the Year','Clutch Player of the Year','nba clutch_poy')]
    TT=lambda cur: tabs([('Overview',CUR.nba('awards/')),('Award races',CUR.nba('awards/race/'))]+[(s if len(s)<20 else l,CUR.nba(f'awards/{u}/')) for u,l,s,_ in AW for s in [{'mvp':'MVP','dpoy':'Defensive','roy':'Rookie','sixth-man':'Sixth man','most-improved':'Most improved','clutch':'Clutch'}[u]]]+[('Finals MVP',CUR.nba('awards/finals-mvp/')),('All-NBA',CUR.nba('awards/all-nba/')),('All-Defense',CUR.nba('awards/all-defense/')),('All-Rookie',CUR.nba('awards/all-rookie/')),('All-Stars',CUR.nba('awards/all-stars/'))],cur)
    win=defaultdict(dict)
    for u,l,s,c in AW:
        q=sh[sh.award==c] if u!='roy' else sh[sh.award.isin(['nba roy','baa roy'])]; path=f'awards/{u}'; begin(path); rows=[]; cnt=Counter()
        v=V[s]; w26=v[0]; k=K(w26); rows.append([(sea(2026),2026),pl(k,w26),'-','-',', '.join(pl(K(x),x) for x in v[1:])]); win[2026][u]=(PL[k].get('bb') if k in PL else None,w26); cnt[(PL[k].get('bb') if k in PL else w26,w26)]+=1
        for y,g in sorted(q.groupby('season'),reverse=True):
            g=g.sort_values('share',ascending=False); w=g[g.winner==True]; w=w if len(w) else g.head(1); y=int(y); r=w.iloc[0]; win[y][u]=(r.player_id,r.player)
            for z in w.itertuples(): cnt[(z.player_id,z.player)]+=1
            rows.append([(sea(y),y),', '.join(nm(z.player_id,z.player) for z in w.itertuples()),tmof(r.player_id,y),(f'{100*r.share:.0f}%',r.share),', '.join(nm(z.player_id,z.player) for z in g[g.winner!=True].head(4).itertuples())])
        c2=Counter(); names={}
        for (i,n),x in cnt.items(): c2[i]+=x; names.setdefault(i,n)
        multi=[(i,x) for i,x in c2.most_common() if x>1][:20]
        body=TT({'mvp':'MVP','dpoy':'Defensive','roy':'Rookie','sixth-man':'Sixth man','most-improved':'Most improved','clutch':'Clutch'}[u])
        t=re.sub(r'<td>((?:<a class="pn"[^>]*>[^<]*</a>|[^<,]+)(?:, )(?:<a|[^<]))',r'<td class="w">\1',table([('Season','n'),('Winner','h'),('Team','t'),('Vote share','n','Share of the most points a player could get'),('Next in the voting','h')],rows,'aw',search='Find a player'))
        body+=('<div class="gridm"><section>'+t+'</section><section><div class="nsec"><h2>Won it more than once</h2></div>'+table([('Player','h'),('Times','n')],[[nm(i,names[i]),x] for i,x in multi],'mw',rank=True,csv=False,cls='nosort')+'</section></div>') if multi else body*0+t
        write(path,f"NBA {l} Winners by Year | Gar's Front Office",f"Every NBA {l} winner with voting share and the players who finished behind him.",body,h1=l,kicker='Awards',src='Basketball Reference data and NBA.com',pr=.4)
    # Finals MVP
    begin('awards/finals-mvp'); F=facts('finals_mvp'); C={c['year']:c for c in facts('champions')}; rows=[[(str(y),y),pl(K(n),n),C[y]['champion'],C[y]['runnerup'],C[y]['result']] for y,n in reversed(F)]; c=Counter(n for _,n in F)
    write('awards/finals-mvp',"NBA Finals MVP Winners by Year | Gar's Front Office","Every NBA Finals MVP since 1969.",TT('Finals MVP')+'<div class="gridm"><section>'+table([('Year','n'),('Player','h'),('Champion','t'),('Beat','t'),('Series','t')],rows,'fm',search='Find a player')+'</section><section><div class="nsec"><h2>Won it more than once</h2></div>'+table([('Player','h'),('Times','n')],[[pl(K(n),n),x] for n,x in c.most_common() if x>1],'mw',rank=True,csv=False,cls='nosort')+'</section></div>',h1='Finals MVP',kicker='Awards',src='NBA.com and Wikipedia',pr=.3)
    # end of season teams
    for u,ty,l,n in(('all-nba',['All-NBA','All-BAA'],'All-NBA teams',3),('all-defense',['All-Defense'],'All-Defensive teams',2),('all-rookie',['All-Rookie'],'All-Rookie teams',2)):
        begin('awards/'+u); q=eo[eo.type.isin(ty)]; D=defaultdict(lambda: defaultdict(list)); cn=Counter(); names={}
        for r in q.itertuples(): D[int(r.season)][r.number_tm].append((r.player_id,r.player)); cn[r.player_id]+=1; names[r.player_id]=r.player
        for x in A26['players']:
            m=re.match(r'(All-NBA|All-Defense|All-Rookie) (\d\w\w) Team',x[0])
            if m and m[1] in ty: k=K(x[1]); i=PL[k].get('bb') if k in PL else x[1]; D[2026][m[2]].append((i,x[1])); cn[i]+=1; names[i]=x[1]
        rows=[[(sea(y),y)]+[', '.join(nm(i,nn) for i,nn in D[y].get(t,[])) or '-' for t in ['1st','2nd','3rd'][:n]] for y in sorted(D,reverse=True)]
        t=table([('Season','n')]+[(x+' team','h') for x in ['First','Second','Third'][:n]],rows,'en',search='Find a player'); t=re.sub(r'<td>(?=[^<]*(?:<a class="pn"[^>]*>[^<]*</a>)?[^<]*,)',r'<td class="w">',t)
        write('awards/'+u,f"{l} by Year | Gar's Front Office",f"Every {l[:-1]} in history and the players with the most selections.",TT({'all-nba':'All-NBA','all-defense':'All-Defense','all-rookie':'All-Rookie'}[u])+t+('<div class="nsec"><h2>Most selections</h2></div>'+table([('Player','h'),('Selections','n')],[[nm(i,names[i]),x] for i,x in cn.most_common(30)],'mw',rank=True,csv=False) if u!='all-rookie' else ''),h1=l,kicker='Awards',src='Basketball Reference data and NBA.com',pr=.4,wide=True)
    # All-Stars
    begin('awards/all-stars'); g=ast.groupby('player_id').agg(n=('season','size'),f=('season','min'),l=('season','max'),p=('player','last')).reset_index().sort_values('n',ascending=False); r26=ast[ast.season==2026]
    by=defaultdict(list)
    for r in ast.itertuples(): by[int(r.season)].append((r.player_id,r.player))
    body=TT('All-Stars')+'<div class="nsec"><h2>Most All-Star selections</h2></div>'+table([('Player','h'),('Selections','n'),('First','n'),('Last','n'),('Active','t')],[[nm(r.player_id,r.p),int(r.n),int(r.f),int(r.l),'Yes' if r.player_id in bb else ''] for r in g.itertuples()],'as',rank=True,search='Find a player',filters=[(4,'Anyone',['Yes'])],limit=60)
    body+='<div class="nsec"><h2>All-Stars by year</h2></div>'+re.sub(r'<td>(<a class="pn"|[^<]{40,}|[^<]+<a)',r'<td class="w">\1',table([('Year','n'),('Players','h')],[[str(y),', '.join(nm(i,n) for i,n in by[y])] for y in sorted(by,reverse=True)],'ay',search='Find a player',limit=20))
    write('awards/all-stars',"NBA All-Stars: Every Selection Since 1951 | Gar's Front Office","Every NBA All-Star since 1951 by player and by year.",body,h1='NBA All-Stars',kicker='Awards',intro='Every selection since the first game in 1951. This season’s game is February 21 in Phoenix.',src='Basketball Reference data',pr=.4)
    # overview
    begin('awards'); E=[('MVP','mvp'),('Defensive Player of the Year','dpoy'),('Rookie of the Year','roy'),('Sixth Man of the Year','sixth-man'),('Most Improved Player','most-improved'),('Clutch Player of the Year','clutch')]
    rows=[[f'<a class="tn" href="{CUR.nba("awards/"+u+"/")}">{s}</a>',pl(K(V[s][0]),V[s][0]),pl(K(V[s][1]),V[s][1]),pl(K(V[s][2]),V[s][2])] for s,u in E]+[['Coach of the Year',*map(esc,V['Coach of the Year'])],['Executive of the Year','Brad Stevens','-','-'],[f'<a class="tn" href="{CUR.nba("awards/finals-mvp/")}">Finals MVP</a>',pl('jalenbrunson'),'-','-']]
    body=TT('Overview')+'<div class="nsec"><h2>2025-26 awards</h2></div>'+table([('Award','h'),('Winner','h'),('Second','h'),('Third','h')],rows,'cw',csv=False,cls='nosort')
    raw=facts('awards_2027_raw'); wk=[];sec=None
    for l in raw:
        if l.startswith('## '): sec=l[3:]; continue
        c=l.split('|')
        if len(c)>=3 and c[0] not in('Week','Month') and sec and ('of the Week' in sec or 'of the Month' in sec): wk.append((sec,c[0],re.sub(r' \(\d/\d\)','',c[1]),re.sub(r' \(\d/\d\)','',c[2])))
    cl=lambda s:(lambda m: (pl(K(m[1])) if K(m[1]) in PL else esc(m[1]))+f' <span style="color:var(--muted)">({next((a for a in TEAMS if TNAME(a)==m[2]),m[2])})</span>' if m else esc(s))(re.match(r'(.+?) \((.+)\)$',s))
    body+='<div class="nsec"><h2>Player of the Week</h2></div>'+table([('Week','t'),('East','h'),('West','h')],[[w[1].replace('–',' to '),cl(w[2]),cl(w[3])] for w in reversed(wk) if 'Week' in w[0]],'pw',csv=False,cls='nosort')
    body+='<div class="nsec"><h2>Monthly awards</h2></div>'+table([('Award','t'),('Month','t'),('East','h'),('West','h')],[[w[0].replace('Players','Player').replace('Rookies','Rookie').replace('Coaches','Coach'),w[1],cl(w[2]),cl(w[3])] for w in wk if 'Month' in w[0]],'pm',csv=False,cls='nosort')
    hist=[[(sea(y),y)]+[nm(*win[y][u]) if u in win[y] and win[y][u][0] else (pl(K(win[y][u][1]),win[y][u][1]) if u in win[y] else '-') for u in('mvp','dpoy','roy','sixth-man','most-improved')] for y in sorted(win,reverse=True)]
    body+='<div class="nsec"><h2>Winners by season</h2></div>'+table([('Season','n'),('MVP','h'),('Defensive','h'),('Rookie','h'),('Sixth man','h'),('Most improved','h')],hist,'hw',search='Find a player',limit=40)
    write('awards',"NBA Awards: Winners, Voting and History | Gar's Front Office","NBA award winners for 2025-26, this season's players of the week and month, and every past winner.",body,h1='NBA awards',kicker='History',src='NBA.com, Wikipedia and Basketball Reference data',pr=.6)
    race(TT)
    # champions
    begin('champions'); CH=list(reversed(facts('champions'))); fmv={y:n for y,n in facts('finals_mvp')}; t=Counter(); lst={}
    for a,ys in PT.CH.items():
        if ys: t[a]=len(ys); lst[a]=ys
    body='<div class="gridm"><section>'+table([('Year','n'),('Champion','h'),('Runner-up','h'),('Series','t'),('Finals MVP','h')],[[str(c['year']),f'<b>{esc(c["champion"])}</b>',esc(c['runnerup']),c['result'],pl(K(fmv[c['year']]),fmv[c['year']]) if c['year'] in fmv else '-'] for c in CH],'ch',search='Find a team or player')+'</section><section><div class="nsec"><h2>Titles by franchise</h2></div>'+table([('Team','h'),('Titles','n'),('Last','n')],[[tl(a)+' '+tn(a,1),n,max(lst[a])] for a,n in t.most_common()],'tf',rank=True,csv=False)+'</section></div>'
    write('champions',"NBA Champions by Year Since 1947 | Gar's Front Office","Every NBA champion, Finals opponent, series result and Finals MVP, plus titles by franchise.",body,h1='NBA champions',kicker='History',intro='The Knicks won the 2026 title, their first since 1973.',src='Wikipedia',pr=.5)
    # g league
    begin('g-league'); rows=[[esc(x['team']),tl(x['nba'])+' '+tn(x['nba'],1) if x['nba'] else 'Independent',x['city'],x['arena'],(f"{x['cap']:,}",x['cap']),int(x['founded']) if str(x['founded']).isdigit() else x['founded'],x['coach']] for x in facts('gleague')]
    asg=[p for p in PL.values() if p.get('two')]
    write('g-league',"NBA G League Teams and Affiliates 2026-27 | Gar's Front Office","All 31 G League teams with NBA affiliate, city, arena and head coach.",table([('Team','h'),('Affiliate','h'),('City','t'),('Arena','t'),('Seats','n'),('Founded','n'),('Coach','t')],rows,'gl',search='Find a team')+'<p class="nnote">Two-way players spend much of the season here. <a href="'+CUR.nba('contracts/two-way/')+'">See all 90</a>.</p>',h1='G League teams',kicker='Teams',intro='Every NBA team has its own affiliate. The Mexico City Capitanes are independent.',src='Wikipedia',pr=.3,wide=True)
    # hub
    begin('history'); cards=[('Champions','champions/','Every Finals since 1947'),('Awards','awards/','Every winner, with voting'),('All-NBA teams','awards/all-nba/','Every team by season'),('All-Stars','awards/all-stars/','Every selection since 1951'),('All-time leaders','stats/all-time/','Career points, rebounds, assists and more'),('Draft history','draft/history/','80 drafts with career stats'),('All-time earnings','contracts/earnings/all-time/','Who has made the most'),('Salaries by season','contracts/salaries/past/','Full lists since 1990-91'),('Cap history','cba/cap-history/','The cap since 1984-85'),('2026 playoffs','playoffs/','Every series and score'),('NBA Cup','nba-cup/','Champions and all-time records'),('Expansion','expansion/','Las Vegas, Seattle and past teams')]
    body='<div class="cards">'+''.join(f'<a class="cd" href="{CUR.nba(h)}"><b>{t}</b><p>{d}</p></a>' for t,h,d in cards)+'</div><div class="nsec"><h2>Franchise histories</h2></div><ul class="lks" style="columns:3">'+''.join(f'<li>{tl(a)} <a href="{CUR.nba("teams/"+a.lower()+"/history/")}">{TNAME(a)}</a></li>' for a in sorted(TEAMS,key=TNAME))+'</ul>'
    write('history',"NBA History: Champions, Awards, Records and Drafts | Gar's Front Office","NBA history pages: champions, awards, All-NBA teams, All-Stars, all-time leaders, drafts and salaries.",body,h1='NBA history',kicker='History',src='Basketball Reference data and Wikipedia',pr=.5)
def race(TT):
    begin('awards/race'); b=pd.read_parquet(SDV+'espn_nba_player_boxscores__player_box_2027.parquet'); st=b[b.starter==True].groupby('athlete_id').size().to_dict(); act=[p for p in PL.values() if p.get('gfo') and p.get('st')]
    G=lambda p:TM[p['team']]['w']+TM[p['team']]['l']; ok=lambda p,x=.55:p['st']['gp']>=x*G(p)
    f=lambda p:[pl(p['k']),tl(p['team']),(f"{TM[p['team']]['w']}-{TM[p['team']]['l']}",TM[p['team']]['pct']),num(p['st']['pts']),num(p['st']['reb']),num(p['st']['ast']),p['gfo']['r'],num(p['gfo']['war'])]
    col=[('Player','h'),('Team','h'),('Record','n'),('Pts','n'),('Reb','n'),('Ast','n'),('GFO','n'),('Wins added','n')]
    mvp=lambda p:p['gfo']['war']*1.0+(TM[p['team']]['pct']-.5)*14+max(0,p['st']['pts']-18)*.32+(p['st']['ast']+p['st']['reb'])*.08
    dp=lambda p:p['gfo']['d']*2.2+p['st']['blk']*1.6+p['st']['stl']*1.3+p['st']['dreb']*.18+(114-TM[p['team']]['drtg'])*.25
    ro=lambda p:p['tot']['pts']*.004+p['st']['pts']*.45+(p['st']['reb']+p['st']['ast']*1.4)*.25+p['gfo']['war']*.45
    si=lambda p:p['st']['pts']*.55+(p['st']['reb']+p['st']['ast']*1.3)*.2+p['gfo']['war']*.55
    def blk(t,ps,k,n=10): return f'<div class="nsec"><h2>{t}</h2></div>'+table(col,[f(p) for p in sorted(ps,key=lambda p:-k(p))[:n]],slug(t),rank=True,csv=False,cls='nosort')
    six=[p for p in act if ok(p) and st.get(int(p['espn']) if p.get('espn') else 0,0)<p['st']['gp']*.5]
    d=[p for p in act if ok(p) and p['st']['min']>=22]
    dcol=[('Player','h'),('Team','h'),('Team defense','n','Rank'),('Blk','n'),('Stl','n'),('Def reb','n'),('Defense per 100','n')]
    body=TT('Award races')+'<p class="nnote">These lists come from formulas, not votes. They weigh impact, production and team success the way past voting has. A player needs 65 games to win most awards, so anyone who has missed a lot is already in trouble.</p>'
    body+='<div class="grid2"><section>'+blk('MVP',[p for p in act if ok(p,.6)],mvp)+'</section><section>'+blk('Rookie of the Year',[p for p in act if p.get('exp')==0 and ok(p,.4)],ro)+'</section></div><div class="grid2"><section><div class="nsec"><h2>Defensive Player of the Year</h2></div>'+table(dcol,[[pl(p['k']),tl(p['team']),PLG.RD[p['team']],num(p['st']['blk']),num(p['st']['stl']),num(p['st']['dreb']),sgn(p['gfo']['d'])] for p in sorted(d,key=lambda p:-dp(p))[:10]],'dpoy',rank=True,csv=False,cls='nosort')+'</section><section>'+blk('Sixth Man of the Year',six,si)+'</section></div>'
    inel=sorted([p for p in act if G(p)-p['st']['gp']>=12 and (p['gfo']['war']>3 or (sal(p) or 0)>4e7)],key=lambda p:-(G(p)-p['st']['gp']))
    body+='<div class="nsec"><h2>65-game watch</h2></div>'+table([('Player','h'),('Team','h'),('Played','n'),('Missed','n'),('Can still miss','n')],[[pl(p['k']),tl(p['team']),p['st']['gp'],G(p)-p['st']['gp'],max(0,17-(G(p)-p['st']['gp'])) or (f'<span class="neg">Out of the running</span>',-1)] for p in inel[:20]],'gw',csv=False,note='Stars who have missed 12 or more games. Players need at least 65 for MVP, All-NBA, All-Defense and most other awards.')
    write('awards/race',"NBA Award Races 2026-27: MVP, ROY, DPOY, Sixth Man | Gar's Front Office","Formula-based NBA award races for MVP, Rookie of the Year, Defensive Player of the Year and Sixth Man, plus the 65-game rule tracker.",body,h1='Award races',kicker='2026-27 season',intro='Where the major awards stand by the numbers.',src='sportsdataverse and NBA.com data. The formulas are ours',pr=.6,stats=True,wide=True)
