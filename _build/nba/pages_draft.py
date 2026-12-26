"""Draft: 2026 class, future picks, rookie scale, every draft since 1947, by team, pick value."""
from site_ import *
import html
import pandas as pd
from collections import defaultdict,Counter
import pages_teams as PT, pages_league as PLG
PK=PT.PK
def scale():
    t=open(W+'/raw/hr/rookie-scale-salaries-for-2026-nba-first-round-picks.txt',encoding='utf8').read(); v=re.findall(r'(\d+) \|\s*\$([\d,]+) \|\s*\$([\d,]+) \|\s*\$([\d,]+) \|\s*\$([\d,]+) \|\s*\$([\d,]+)',t.replace('\n',' ')); return [[int(a)]+[int(x.replace(',','')) for x in r] for a,*r in v]
def build():
    SC=scale(); assert len(SC)==30,len(SC); json.dump(SC,open(W+'/rookie_scale.json','w'))
    TB=[('2026 class','draft/'),('Future picks','draft/future-picks/'),('Rookie scale','draft/rookie-scale/'),('History','draft/history/'),('By team','draft/teams/'),('Pick value','draft/pick-value/')]
    d=pd.read_parquet(SDV+'nba_stats_draft__draft_2027.parquet').sort_values('overall_pick'); sg={K(x['player']):x for x in facts('draft_signings')}
    begin('draft'); rows=[]
    for r in d.itertuples():
        k=K(r.player_name); p=PL.get(k); s=(p or {}).get('st') or {}; c=(p or {}).get('c'); x=sg.get(k,{}); t=BY_NBA.get(int(r.team_id),r.team_abbreviation)
        rows.append([int(r.overall_pick),pl(k,r.player_name),tl(t),tl(p['team']) if p else '-',r.organization or '-',(deal(p)['tot'] if c else None) if p else None,('Standard' if c else 'Two-way' if p else {'Signed':'Unsigned'}.get(x.get('status'),x.get('status') or 'Not on a roster')),s.get('gp') or None,num(s.get('min')),num(s.get('pts')),num(s.get('reb')),num(s.get('ast')),pc(s.get('ts')),((p or {}).get('gfo') or {}).get('r')])
    body='<div class="box" style="margin:0 0 14px"><h3>Looking for the 2027 draft?</h3><p style="margin:0 0 10px;color:var(--muted)">That is Gar’s Scouting Report: my big board, scouting reports and mock.</p><a class="nbtn p" style="color:#fff" href="'+CUR.up+'">2027 big board</a> <a class="nbtn" href="'+CUR.up+'mock/">Mock draft</a> <a class="nbtn" href="'+CUR.up+'lottery/">Lottery sim</a> <a class="nbtn" href="'+CUR.up+'draft-picks/">2027 pick order</a></div>'
    body+=table([('Pick','n'),('Player','h'),('Drafted by','h'),('Now with','h'),('From','t'),('Contract total','m'),('Deal','t'),('G','n'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n'),('TS%','n'),('GFO','n')],rows,'dr',search='Find a player',note='“Drafted by” is the team that made the pick or got it in a draft-night trade. Contract totals include team options.')
    write('draft',"2026 NBA Draft Results, Contracts and Rookie Stats | Gar's Front Office","All 60 picks in the 2026 NBA Draft with contracts, current team and rookie season stats.",body,h1='2026 NBA Draft class',kicker='Draft',intro='All 60 picks, what they signed for and how they are doing.',src='NBA.com, Hoops Rumors and Basketball Reference',pr=.7,stats=True,wide=True)
    # future picks
    begin('draft/future-picks'); ys=range(2027,2034); n1={a:[sum(p['owner']==a for p in PK[str(y)]['r1']) for y in ys] for a in TEAMS}; n2={a:[sum(p['owner']==a for p in PK[str(y)]['r2']) for y in ys] for a in TEAMS}
    rows=[[f'<a class="nba" style="background:{TEAMS[a][2]}" href="{CUR.nba("teams/"+a.lower()+"/picks/")}">{a}</a> <a class="tn" href="{CUR.nba("teams/"+a.lower()+"/picks/")}">{TEAMS[a][1]}</a>']+[(f'<b>{x}</b>' if x!=1 else '1',x) for x in n1[a]]+[sum(n1[a]),sum(n2[a])] for a in sorted(TEAMS,key=lambda a:(-sum(n1[a]),-sum(n2[a])))]
    body=tiles([('Most firsts',TEAMS[max(TEAMS,key=lambda a:sum(n1[a]))][1],f'{max(sum(v) for v in n1.values())} through 2033'),('Fewest firsts',TEAMS[min(TEAMS,key=lambda a:sum(n1[a]))][1],f'{min(sum(v) for v in n1.values())} through 2033'),('Forfeited firsts',sum(1 for y in ys for p in PK[str(y)]['r1'] if p['owner'] is None),'Clippers and Bucks'),('Frozen picks','4','Celtics, Suns and Wolves 2032, Cavs 2033')])
    body+=table([('Team','h')]+[(str(y),'n') for y in ys]+[('Firsts','n'),('Seconds','n')],rows,'fp',rank=True,note='First-round picks each team holds, by draft. Swaps count as one pick. 2027 uses today’s standings to settle protections and swaps. Click a team for the terms.')
    body+='<div class="nsec"><h2>2027 first round if the season ended today</h2><a href="'+CUR.up+'draft-picks/">Full tracker</a></div>'+re.sub(r'<td>([^<]{50,})</td>',r'<td class="w">\1</td>',table([('Pick','n'),('Holder','h'),('From','h'),('Terms','t')],[[p['pick'],tl(p['owner']),'Own' if p['owner']==p['orig'] else tl(p['orig']),p['note']] for p in PK['2027']['r1']],'f27',note='Lottery teams are listed in reverse order of record. Every one of the 16 lottery picks is drawn.'))
    allr=[[str(y),'First' if r=='r1' else 'Second',tl(p['orig']),tl(p['owner']) if p['owner'] else 'Forfeited',p['note']] for y in ys for r in('r1','r2') for p in PK[str(y)][r] if p['note'] or p['owner']!=p['orig']]
    body+='<div class="nsec"><h2>Every traded pick, swap and protection</h2></div>'+re.sub(r'<td>([^<]{50,})</td>',r'<td class="w">\1</td>',table([('Draft','t'),('Round','t'),('Pick from','h'),('Goes to','h'),('Terms','t')],allr,'ap',search='Search picks',filters=[(0,'Any year'),(1,'Any round'),(2,'Pick from'),(3,'Goes to')],limit=60))
    write('draft/future-picks',"Future NBA Draft Picks by Team, 2027 to 2033 | Gar's Front Office","Who owns every future NBA draft pick through 2033, with protections, swaps, forfeited and frozen picks.",body,h1='Future draft picks',kicker='Draft',intro='Who owns what through 2033.',src='RealGM and Hoops Rumors pick details, resolved with this site’s pick rules',pr=.7)
    # rookie scale
    begin('draft/rookie-scale'); by={int(r.overall_pick):(r.player_name,BY_NBA.get(int(r.team_id))) for r in d.itertuples()}
    body=table([('Pick','n'),('2026 pick','h'),('2026-27','m'),('2027-28','m'),('2028-29','m'),('2029-30','m'),('Four-year total','m')],[[r[0],pl(K(by[r[0]][0]),by[r[0]][0]),r[1],r[2],f'<span class="T">{money(r[3])}</span>',f'<span class="T">{money(r[4])}</span>',r[5]] for r in SC],'rs',csv=True,note='These are 120 percent of the league’s scale, which is what nearly every first-round pick signs for. Green years are team options.')
    body+='<div class="ntext"><h2>How rookie deals work</h2><ul><li>Every first-round pick signs for four years. The first two are guaranteed. The team has an option on the third and fourth, due by October 31 of the season before.</li><li>After the third season he can sign an extension of up to five years.</li><li>After the fourth season he is a restricted free agent if the team makes a qualifying offer, so it can match any deal he gets.</li></ul><h2>Second-round picks</h2><p>Teams can sign second-rounders with a separate exception that does not touch cap room.</p></div>'
    body+=table([('Second-round exception, 2026-27','t'),('Year 1','m'),('Year 2','m'),('Year 3','m'),('Year 4','m'),('Total','m')],[['Three years, team option on the third',2185116,2294370,2694363,None,7173849],['Four years, team option on the fourth',2449421,2571895,2694363,2918152,10633831]],'s2',csv=False)
    write('draft/rookie-scale',"NBA Rookie Scale 2026-27: Salary by Draft Pick | Gar's Front Office","What every 2026 first-round pick earns over four years, plus the second-round pick exception.",body,h1='Rookie scale',kicker='Draft',intro='What each first-round slot pays over four years.',src='Hoops Rumors',pr=.6)
    history()
def history():
    h=pd.read_csv(BBD+'Draft_Pick_History.csv'); h=h[h.lg.isin(['NBA','BAA'])]; tot=pd.read_csv(BBD+'Player_Totals.csv',low_memory=False); tot=tot[tot.season<2027]; tot=tot[~tot.team.astype(str).str.match(r'\dTM|TOT')]
    adv=pd.read_csv(BBD+'Advanced.csv',low_memory=False); adv=adv[(adv.season<2027)&~adv.team.astype(str).str.match(r'\dTM|TOT')]; ws=adv.groupby('player_id').ws.sum()
    g=tot.groupby('player_id').agg(n=('season','nunique'),l=('season','max'),g=('g','sum'),pts=('pts','sum'),trb=('trb','sum'),ast=('ast','sum')); G={i:r for i,r in g.iterrows()}
    ast=pd.read_csv(BBD+'All-Star_Selections.csv'); AS=ast.drop_duplicates(['player_id','season']).groupby('player_id').size().to_dict(); eo=pd.read_csv(BBD+'End_of_Season_Teams.csv'); AN=eo[eo.type=='All-NBA'].groupby('player_id').size().to_dict(); bb={p['bb']:p['k'] for p in PL.values() if p.get('bb')}
    for x in facts('awards_2026')['players']:
        if x[0].startswith('All-NBA') and K(x[1]) in PL and PL[K(x[1])].get('bb'): i=PL[K(x[1])]['bb']; AN[i]=AN.get(i,0)+1
    ys=sorted(h.season.unique(),reverse=True); bt=defaultdict(list); val=defaultdict(list); idx=[]
    F2A=PT.F2A
    for y in ys:
        y=int(y); q=h[h.season==y].sort_values('overall_pick'); rows=[]
        for r in q.itertuples():
            i=r.player_id if isinstance(r.player_id,str) else None; s=G.get(i); w=ws.get(i,None) if i else None; k=bb.get(i); a=F2A.get(r.tm); nm=pl(k) if k else esc(r.player)
            if r.tm=='CHA' and y>=2005: a='CHA'
            row=[int(r.overall_pick) if r.overall_pick==r.overall_pick else None,int(r.round) if r.round==r.round else None,nm,tl(a) if a else esc(r.tm),r.college if isinstance(r.college,str) else '-',int(s.n) if s is not None else None,int(s.g) if s is not None else None,num(s.pts/s.g) if s is not None and s.g else '-',num(s.trb/s.g) if s is not None and s.g else '-',num(s.ast/s.g) if s is not None and s.g else '-',num(w) if s is not None and w is not None else '-',AS.get(i) if i else None,AN.get(i) if i else None]
            rows.append(row); 
            if a: bt[a].append([y]+row)
            if row[0] and row[0]<=60 and 1980<=y<=2018: val[row[0]].append((float(w) if s is not None and w is not None and w==w else 0,int(s.g) if s is not None else 0,1 if AS.get(i) else 0,i))
        best=max((r for r in q.itertuples() if isinstance(r.player_id,str) and r.player_id in ws.index),key=lambda r:ws[r.player_id],default=None); one=q.iloc[0]
        idx.append([(f'<a class="tn" href="@H@{y}/">{y}</a>',y),(pl(bb[one.player_id]) if isinstance(one.player_id,str) and one.player_id in bb else esc(one.player)),tl(F2A.get(one.tm)) if F2A.get(one.tm) else esc(one.tm),(pl(bb[best.player_id]) if best is not None and best.player_id in bb else esc(best.player) if best is not None else '-'),int(best.overall_pick) if best is not None and best.overall_pick==best.overall_pick else None,num(ws[best.player_id]) if best is not None else '-',sum(1 for i in q.player_id if isinstance(i,str) and AS.get(i)),len(q)])
        path=f'draft/history/{y}'; begin(path); rows=[]  # links depend on the page depth, so rebuild rows here
        for r in q.itertuples():
            i=r.player_id if isinstance(r.player_id,str) else None; s=G.get(i); w=ws.get(i,None) if i else None; k=bb.get(i); a='CHA' if r.tm=='CHA' and y>=2005 else F2A.get(r.tm)
            rows.append([int(r.overall_pick) if r.overall_pick==r.overall_pick else None,int(r.round) if r.round==r.round else None,pl(k) if k else esc(r.player),tl(a) if a else esc(r.tm),r.college if isinstance(r.college,str) else '-',int(s.n) if s is not None else None,int(s.g) if s is not None else None,num(s.pts/s.g) if s is not None and s.g else '-',num(s.trb/s.g) if s is not None and s.g else '-',num(s.ast/s.g) if s is not None and s.g else '-',num(w) if s is not None and w is not None and w==w else '-',AS.get(i) if i else None,AN.get(i) if i else None])
        nav=f'<p class="lk">'+(f'<a href="../{y-1}/">{y-1} draft</a> ' if y>1947 else '')+(f'<a href="../{y+1}/">{y+1} draft</a>' if y<2026 else '')+'</p>'
        write(path,f"{y} NBA Draft: Every Pick and Career Stats | Gar's Front Office",f"Every pick in the {y} NBA Draft with career games, points, rebounds, assists, win shares and All-Star picks.",nav+table([('Pick','n'),('Round','n'),('Player','h'),('Team','h'),('College','t'),('Seasons','n'),('G','n'),('Pts','n'),('Reb','n'),('Ast','n'),('Win shares','n'),('All-Star','n'),('All-NBA','n')],rows,'dh',search='Find a player',limit=120 if len(rows)>130 else None,note='Career numbers through 2025-26.'),h1=f'{y} NBA Draft',kicker='Draft history',src='Basketball Reference data',pr=.2)
    begin('draft/history'); idx=[[ (r[0][0].replace('@H@',CUR.nba('draft/history/')),r[0][1]),*r[1:]] for r in idx]; idx=[[c.replace('../../../','../../') if isinstance(c,str) else c for c in r] for r in idx]
    write('draft/history',"NBA Draft History: Every Draft Since 1947 | Gar's Front Office","Every NBA Draft since 1947 with the top pick, the best career and links to full results.",table([('Draft','n'),('No. 1 pick','h'),('Team','h'),('Most win shares','h'),('His pick','n'),('Win shares','n'),('All-Stars','n'),('Picks','n')],idx,'di',search='Find a player',note='Win shares are career totals through 2025-26.'),h1='NBA Draft history',kicker='Draft',intro='Pick a year for every selection and how the careers turned out.',src='Basketball Reference data',pr=.5)
    # by team
    begin('draft/teams'); rows=[]
    for a in sorted(TEAMS,key=TNAME):
        q=bt[a]; w=[float(r[11]) if r[11]!='-' else 0 for r in q]; b=q[w.index(max(w))]; rows.append([f'<a class="nba" style="background:{TEAMS[a][2]}" href="{CUR.nba("draft/teams/"+a.lower()+"/")}">{a}</a> <a class="tn" href="{CUR.nba("draft/teams/"+a.lower()+"/")}">{TEAMS[a][1]}</a>',len(q),sum(1 for r in q if r[2]==1),sum(1 for r in q if r[1] and r[1]<=5),sum(1 for r in q if r[12]),html.unescape(re.sub('<[^>]+>','',b[3])),b[0],num(max(w))])
    write('draft/teams',"NBA Draft Picks by Team, All Time | Gar's Front Office","Every player each NBA franchise has drafted, with All-Stars and best picks.",table([('Team','h'),('Picks','n'),('First-rounders','n'),('Top fives','n'),('All-Stars','n'),('Best career','t'),('Year','n'),('Win shares','n')],rows,'dt',note='Uses the team that made the pick, even if he was traded that night.'),h1='Draft picks by team',kicker='Draft',intro='Everyone each franchise has drafted.',src='Basketball Reference data',pr=.4)
    for a in TEAMS:
        path='draft/teams/'+a.lower(); begin(path); q=sorted(bt[a],key=lambda r:(-r[0],r[1] or 999))
        def fx(s): return re.sub(r'href="(?:\.\./)+(players/)',f'href="{CUR.nba("")}\\1',s)
        R=[[(str(r[0]),r[0]),r[1],r[2],fx(r[3]),r[5],r[6],r[7],r[8],r[9],r[10],r[11],r[12]] for r in q]
        top=sorted(q,key=lambda r:-(float(r[11]) if r[11]!='-' else 0))[:10]
        body='<div class="nsec"><h2>Best picks</h2></div>'+table([('Player','h'),('Year','n'),('Pick','n'),('Win shares','n'),('All-Star','n')],[[fx(r[3]),r[0],r[1],r[11],r[12]] for r in top],'bp',rank=True,csv=False)+'<div class="nsec"><h2>Every pick</h2></div>'+table([('Draft','n'),('Pick','n'),('Round','n'),('Player','h'),('College','t'),('Seasons','n'),('G','n'),('Pts','n'),('Reb','n'),('Ast','n'),('Win shares','n'),('All-Star','n')],R,'dh',search='Find a player',limit=80)
        write(path,f"{TNAME(a)} Draft History: Every Pick | Gar's Front Office",f"Every player drafted by the {TNAME(a)} franchise with career stats.",body,h1=f'{TEAMS[a][1]} draft history',kicker='Draft history',src='Basketball Reference data',pr=.2)
    # value by pick
    ms=pd.read_csv(BBD+'g_nba_salaries_master.csv'); er=defaultdict(int)
    for r in ms.itertuples(): er[K(r.player)]+=int(r.salary)
    hh=h[(h.season>=1995)&(h.season<=2012)&(h.overall_pick<=60)]; ep=defaultdict(list)
    for r in hh.itertuples(): ep[int(r.overall_pick)].append(er.get(K(r.player),0))
    import statistics as st
    begin('draft/pick-value'); rows=[]; A=[]
    for n in range(1,61):
        v=val.get(n); 
        if not v: continue
        w=[x[0] for x in v]; av=sum(w)/len(w); A.append(av); rows.append([n,num(av),num(st.median(w)),num(sum(x[1] for x in v)/len(v),0),(f"{100*sum(x[2] for x in v)/len(v):.0f}%",sum(x[2] for x in v)/len(v)),(f"{100*sum(x[1]>=400 for x in v)/len(v):.0f}%",sum(x[1]>=400 for x in v)/len(v)),(f"{100*sum(x[1]==0 for x in v)/len(v):.0f}%",sum(x[1]==0 for x in v)/len(v)),(mm(sum(ep[n])/len(ep[n])),sum(ep[n])/len(ep[n])) if ep.get(n) else '-'])
    body=linechart([('Average career win shares',A,'var(--brand-red)')],[str(i+1) for i in range(len(A))],fmt=lambda v:f'{v:.0f}',ymin=0,title='Average career win shares by draft pick')+table([('Pick','n'),('Average win shares','n'),('Median','n'),('Average games','n'),('Made an All-Star team','n'),('Played 400 games','n'),('Never played','n'),('Average career pay','n','Drafts from 1995 to 2012, salaries through 2023-24')],rows,'pv',note='Drafts from 1980 to 2018, careers through 2025-26.')
    write('draft/pick-value',"What Is an NBA Draft Pick Worth? Value by Slot | Gar's Front Office","Average career win shares, All-Star odds, games and earnings for every NBA draft slot from 1 to 60.",body,h1='What each pick turns into',kicker='Draft',intro='Four decades of drafts, averaged by slot.',src='Basketball Reference data and public salary records',pr=.5)
