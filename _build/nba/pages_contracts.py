"""Contracts, salaries, extensions, options, value and earnings."""
from site_ import *
import pandas as pd
from collections import defaultdict,Counter
SRC='Basketball Reference, ESPN, Hoops Rumors and Spotrac contract data'
STD=lambda: [p for p in PL.values() if p.get('c')]
POS=lambda p: p.get('npos') or p.get('pos') or '-'
def endlab(p):
    c=p['c']; y,t=c['fa']; o=[z for z in c['y'] if z[2]]
    return f"{y} {t}"
def optspan(z): return f'<span class="{z[2]}" title="{OPTN.get(z[2],"")}">{money(z[1])}</span>' if z[2] else money(z[1])
LEG='<div class="lgd"><span><b class="P" style="color:#1F6FB2">Blue</b> player option</span><span><b style="color:#0F7B4A">Green</b> team option</span><span><b style="color:#8A5A00">Gold</b> mutual option</span></div>'
def hist_tables():
    ms=pd.read_csv(BBD+'g_nba_salaries_master.csv'); H=defaultdict(list)
    for r in ms.itertuples(): H[int(r.year)].append([r.player,r.team,int(r.salary),str(int(r.nba_id)) if r.nba_id==r.nba_id else None])
    esp=json.load(open(W+'/raw/espn_contracts.json')); past=json.load(open(W+'/raw/espn_contracts_past.json')); E={p['espn']:p for p in PL.values() if p.get('espn')}
    core={}
    for y in(2025,2026):
        d=pd.read_parquet(SDV+f'espn_nba_player_core__player_core_{y}.parquet')
        for r in d.itertuples(): core[str(r.athlete_id)]=getattr(r,'full_name',None) or getattr(r,'display_name',None)
    for i,rows in esp.items():
        n=E[i]['name'] if i in E else core.get(i)
        for r in rows:
            if r[0] in(2025,2026) and r[2] and n: H[r[0]].append([n,BY_ESPN.get(int(r[1]),''),int(r[2]),None])
    for i,rows in past.items():
        n=core.get(i)
        for r in rows:
            if r[0] in(2025,2026) and r[2] and n and i not in esp: H[r[0]].append([n,BY_ESPN.get(int(r[1]),''),int(r[2]),None])
    return H
def build():
    # all contracts
    begin('contracts'); rows=[]
    for p in sorted(STD(),key=lambda p:-(deal(p)['tot'] or 0)):
        d=deal(p); rows.append([pl(p['k']),tl(p['team']),POS(p),p.get('age'),d['type'],sea(d['s']),d['n'],d['tot'],d['aav'],sal(p),d['rem'],endlab(p)])
    body=tiles([('Contracts',len(rows)),('Money left on them',mm(sum(deal(p)['rem'] for p in STD()))),('Biggest by total',mm(deal(max(STD(),key=lambda p:deal(p)['tot'] or 0))['tot']),max(STD(),key=lambda p:deal(p)['tot'] or 0)['name']),('Expire in 2027',sum(p['c']['fa'][0]==2027 for p in STD()))])
    body+=table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('Type','t'),('Starts','t'),('Years','n'),('Total','m'),('Per year','m'),('2026-27','m'),('Left to pay','m','This season and later, options and signed extensions included'),('Free agent','t')],rows,'ct',rank=True,search='Find a player',filters=[(1,'Any team'),(2,'Any position',['G','F','C','G-F','F-G','F-C','C-F']),(4,'Any type'),(11,'Any free agency')],limit=100,note='Total and yearly numbers cover the contract in force this season, with option years. When a player has already signed an extension, the money is in the “left to pay” column.')
    write('contracts',"NBA Contracts 2026-27: Every Player's Deal | Gar's Front Office","Every active NBA contract with total value, average per year, this season's salary, money left and free agency year.",body,h1='NBA contracts',kicker='2026-27 season',intro='Every standard contract in the league: length, total, yearly average, what is left, and when it ends.',src=SRC,pr=.9,wide=True)
    # salaries by season
    H=hist_tables(); Y=sorted(H)
    def ytabs(y): return tabs([(sea(q),CUR.nba('contracts/salaries/' if q==2027 else f'contracts/salaries/{sea(q)}/')) for q in range(2027,2033)]+[('Past seasons',CUR.nba('contracts/salaries/past/'))],sea(y) if y>=2027 else 'Past seasons')
    for y in range(2027,2033):
        path='contracts/salaries' if y==2027 else f'contracts/salaries/{sea(y)}'; begin(path); ps=sorted([p for p in STD() if sal(p,y)],key=lambda p:-sal(p,y)); rows=[]
        for p in ps:
            z=[z for z in p['c']['y'] if z[0]==y][0]; mxs={2027:(41240250,49488300,57736350)}.get(y,())
            rows.append([pl(p['k']),tl(p['team']),POS(p),(f'<span class="{z[2]}">{money(z[1])}</span>' if z[2] else money(z[1]),z[1]),(f"{100*z[1]/CAPS[y]['cap']:.1f}%",z[1]),OPTN.get(z[2],'') or ('Maximum' if any(abs(z[1]-m)<2000 for m in mxs) else '')])
        md=sorted(sal(p,y) for p in ps)[len(ps)//2]
        body=ytabs(y)+tiles([('Players',len(ps)),('Highest',mm(sal(ps[0],y)),ps[0]['name']),('Median',mm(md)),('$50M or more',sum(sal(p,y)>=5e7 for p in ps)),('$30M or more',sum(sal(p,y)>=3e7 for p in ps))])
        body+=table([('Player','h'),('Team','h'),('Pos','t'),('Salary','n'),('Share of cap','n'),('Note','t')],rows,'sl',rank=True,search='Find a player',filters=[(1,'Any team'),(2,'Any position',['G','F','C','G-F','F-G','F-C','C-F'])],limit=100,note=LEG if y>2027 else 'Cap charges for standard contracts. Two-way players earn $678,882 and do not count.')
        write(path,(f"NBA Salaries 2026-27: Highest-Paid Players" if y==2027 else f"Highest NBA Salaries in {sea(y)}")+" | Gar's Front Office",f"NBA player salaries for {sea(y)}, ranked, with each player's share of the salary cap.",body,h1=('Highest-paid players' if y==2027 else f'{sea(y)} salaries'),kicker='Salary rankings',intro=f'Every {sea(y)} salary, ranked.',src=SRC,pr=.8 if y==2027 else .5)
    begin('contracts/salaries/past'); rows=[]
    for y in sorted(H,reverse=True):
        r=sorted(H[y],key=lambda r:-r[2]); c=CAPS.get(y,{}).get('cap'); rows.append([f'<a class="tn" href="{CUR.nba(f"contracts/salaries/{sea(y)}/")}">{sea(y)}</a>',len(r),pl(K(r[0][0]),r[0][0]),r[0][1],r[0][2],(f"{100*r[0][2]/c:.0f}%",r[0][2]/c) if c else '-',sorted(x[2] for x in r)[len(r)//2],c])
    write('contracts/salaries/past',"NBA Salaries by Season Since 1990-91 | Gar's Front Office","The highest-paid NBA player and full salary lists for every season since 1990-91.",ytabs(0)+table([('Season','h'),('Players','n'),('Highest-paid','h'),('Team','t'),('Salary','m'),('Share of cap','n'),('Median','m'),('Salary cap','m')],rows,'ps'),h1='Salaries by season',kicker='Salary rankings',intro='Pick a season for the full list.',src='public salary records back to 1990-91 and ESPN',pr=.4)
    for y in H:
        begin(f'contracts/salaries/{sea(y)}'); r=sorted(H[y],key=lambda r:-r[2]); c=CAPS.get(y,{}).get('cap')
        body=ytabs(0)+table([('Player','h'),('Team','t'),('Salary','m'),('Share of cap','n')],[[pl(K(a),a),b,s,(f"{100*s/c:.1f}%",s) if c else '-'] for a,b,s,_ in r],'ps',rank=True,search='Find a player',filters=[(1,'Any team')],limit=100)
        write(f'contracts/salaries/{sea(y)}',f"NBA Salaries {sea(y)} | Gar's Front Office",f"Every NBA salary on record for {sea(y)}, ranked.",body,h1=f'{sea(y)} salaries',kicker='Salary rankings',intro=(f'The cap was {money(c)}.' if c else ''),src='public salary records'+(' and ESPN' if y>2024 else ''),pr=.2)
    # extensions
    begin('contracts/extensions'); rows=[]
    for x in facts('extensions'):
        nt=', '.join(z for z in [('Maximum' if x['max'] else ''),{'player':'player option','team':'team option','mutual':'mutual option','early':'early termination option'}.get(x['option'],x['option'] and str(x['option'])+' option' or ''),(x['kicker']+' trade kicker' if x['kicker'] else ''),(mm(x['incentives'])+' in incentives' if x['incentives'] else '')] if z)
        rows.append([pl(K(x['player']),x['player']),tl(x['team']),x['kind'],sea(x['signed']),x['years'],x['total'],x['total']/x['years'] if x['total'] and x['years'] else None,sea(x['starts'] or x['signed']+1),nt])
    rows.sort(key=lambda r:(-int(r[3][:4]),-(r[5] or 0)))
    cur=[r for r in rows if r[3]=='2026-27']
    body=tiles([('Signed in 2026-27',len(cur)),('Worth',mm(sum(r[5] or 0 for r in cur))),('Biggest this season',mm(max(r[5] or 0 for r in cur)))])+table([('Player','h'),('Team','h'),('Kind','t'),('Signed in','t'),('Years','n'),('Total','m'),('Per year','m'),('Starts','t'),('Details','t')],rows,'ex',search='Find a player',filters=[(3,'Any season',['2026-27','2025-26','2024-25','2023-24','2022-23']),(2,'Any kind'),(1,'Any team')],limit=80,note='Seasons run July through June, so a deal signed in October 2026 is listed under 2026-27. Karl-Anthony Towns has agreed to a four-year, $220 million extension that is not signed yet.')
    write('contracts/extensions',"NBA Contract Extension Tracker | Gar's Front Office","Every NBA rookie scale and veteran contract extension signed since 2022-23, with years, dollars and options.",body,h1='Extension tracker',kicker='Contracts',intro='Rookie scale and veteran extensions signed since 2022-23.',src='Hoops Rumors',pr=.7)
    # extension candidates
    begin('contracts/extension-candidates'); rows=[]; EST=15163000
    for x in facts('vet_ext_eligible'):
        p=PL.get(K(x['player'])); 
        if not p or not p.get('c'): continue
        last=p['c']['y'][-1]; yos=(p.get('exp') or 0)+1; mxp=.25 if yos<7 else .30 if yos<10 else .35; nxt=CAPS.get(last[0]+1,CAPS[2032])['cap']; st=min(max(1.4*last[1],1.4*EST),mxp*nxt); tot=st*4.48
        rows.append([pl(p['k']),tl(p['team']),POS(p),p['age'],sal(p),(sea(last[0]),last[0]),st,tot,p['prj']['price'],(x['limited_until'] and 'Terms limited until '+x['limited_until']) if x.get('limited_until') else ''])
    rows.sort(key=lambda r:-r[8])
    r2=[]
    for p in STD():
        d=p.get('draft')
        if d and d[0]==2024 and d[1]==1 and len([z for z in p['c']['y'] if z[0]==2028]) and not p['c'].get('declined'): r2.append([pl(p['k']),tl(p['team']),POS(p),p['age'],d[2],sal(p,2028),p['prj']['price'],.25*CAPS[2029]['cap']])
    r2.sort(key=lambda r:-r[6])
    body='<p class="nnote">Veterans who can sign an extension right now. The most a team can offer is a starting salary of 140 percent of the last year of the current deal, or 140 percent of the league average ($15.163 million) if that is more, with 8 percent raises and up to four new years.</p>'
    body+=table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('2026-27','m'),('Deal ends','n'),('Most he can start at','m'),('Biggest four-year deal','m'),('Model price','m','What the free agent model says he is worth per year'),('Note','t')],rows,'ec',rank=True,search='Find a player',filters=[(1,'Any team')])
    body+='<div class="nsec"><h2>Rookie extensions in 2027</h2></div><p class="nnote">First-round picks from 2024 who can sign a rookie scale extension between July 1 and the start of next season.</p>'+table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('Pick','n'),('2027-28 salary','m'),('Model price','m'),('Projected max start','m')],r2,'er',rank=True)
    write('contracts/extension-candidates',"NBA Extension Candidates: Who Can Sign Now | Gar's Front Office","Every NBA player eligible for a veteran extension during 2026-27, the most each can sign for, and the 2024 first-rounders eligible next summer.",body,h1='Extension candidates',kicker='Contracts',intro='Who can sign an extension, and the most each player can get.',src='Hoops Rumors for eligibility. Offer math is ours',pr=.6)
    # options
    begin('contracts/options'); rows=[]
    for p in STD():
        for z in p['c']['y']:
            if z[2]:
                pr=p['prj']['price']; g=''
                if z[0]==2028: g=('Opts in' if z[1]>=pr*1.02 else 'Opts out') if z[2]=='P' else ('Picked up' if pr>=z[1]*.9 else 'Declined') if z[2]=='T' else '-'
                rows.append([pl(p['k']),tl(p['team']),POS(p),p.get('age'),(sea(z[0]),z[0]),OPTN[z[2]],z[1],pr,g])
    rows.sort(key=lambda r:(r[4][1],-r[6])); n=[r for r in rows if r[4][1]==2028]
    body=tiles([('Options for 2027-28',len(n)),('Player options',sum(r[5]=='Player option' for r in n)),('Team options',sum(r[5]=='Team option' for r in n)),('Money riding on them',mm(sum(r[6] for r in n)))])
    body+=table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('Season','n'),('Option','t'),('Amount','m'),('Model price','m','What the free agent model says he is worth per year in 2027'),('Model says','t')],rows,'op',search='Find a player',filters=[(4,'Any season'),(5,'Any option'),(1,'Any team')],limit=130,note='Team options on first-round rookie deals for 2028-29 are due by October 31, 2027. Most other options for 2027-28 are due by June 29, 2027. The model compares the option with what the player would get on the open market.')
    d_=[x for x in facts('rookie_options')]; body+='<div class="nsec"><h2>Rookie scale options decided this fall</h2></div>'+table([('Player','h'),('Team','h'),('Year of deal','t'),('2027-28 salary','m'),('Decision','t')],[[pl(K(x['player']),x['player']),tl(x['team']),{3:'Third',4:'Fourth'}.get(x['year'],''),x['amount'],x['status'][0].upper()+x['status'][1:]] for x in sorted(d_,key=lambda x:(x['status'].startswith('ex'),-x['amount']))],'ro',filters=[(4,'Any decision'),(1,'Any team')])
    write('contracts/options',"NBA Player and Team Options for 2027-28 and Beyond | Gar's Front Office","Every NBA player option, team option and mutual option by season and team, with a model call on each 2027-28 decision.",body,h1='Contract options',kicker='Contracts',intro='Every option on the books, plus a model call on the ones due in 2027.',src=SRC,pr=.6)
    # two-way
    begin('contracts/two-way'); rows=[]
    for p in sorted([p for p in PL.values() if p.get('two')],key=lambda p:(TNAME(p['team']),p['name'])):
        t=p.get('st') or {}; rows.append([pl(p['k']),tl(p['team'])+' '+tn(p['team'],1),POS(p),p.get('age'),p.get('school') or '-',p.get('acq') or '-',t.get('gp') or 0,num(t.get('min')),num(t.get('pts')),max(0,50-(t.get('gp') or 0))])
    body=tiles([('Two-way players',len(rows)),('Salary','$678,882','Half the rookie minimum'),('Spots per team','3'),('Games allowed','50','Active list limit'),('Deadline to sign','Mar 4, 2027')])+table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('From','t'),('How acquired','t'),('G','n'),('Min','n'),('Pts','n'),('Games left','n','At most. Time on the active list without playing also counts')],rows,'tw',search='Find a player',note='Two-way salaries do not count against the cap, tax or aprons. Players with four or more years in the league cannot sign one, and they are not eligible for the playoffs unless the team converts them to a standard deal.')
    write('contracts/two-way',"NBA Two-Way Contract Tracker 2026-27 | Gar's Front Office","All 90 NBA two-way players by team with games played, games left and how each was acquired.",body,h1='Two-way contracts',kicker='Contracts',intro='All 90 two-way players and how many NBA games each has left.',src='Hoops Rumors and NBA.com',pr=.5)
    # ten-day
    begin('contracts/ten-day'); r26=[]
    for d,t,x in LG['tx']:
        if '10-day' in x: r26.append([(dfmt(d),d),tl(t),x])
    s25=[r for r in r26 if r[0][1]<'2026-07-01']; s26=[r for r in r26 if r[0][1]>='2026-07-01']
    dly=lambda s: s/174*10
    body='<div class="ntext"><p>Teams can sign players to 10-day contracts starting January 5, 2027. A deal runs 10 days or three games, whichever is longer. A player can sign two with the same team in a season. After that the team has to sign him for the rest of the year or let him go.</p></div>'
    body+=tiles([('First day','Jan 5, 2027'),('Rookie pay',money(dly(MINSCALE[0])),'For 10 days'),('Veteran cap charge',money(dly(MINSCALE[2])),'Two or more years in the league'),('Limit per team','2 per player')])
    body+='<div class="nsec"><h2>This season</h2></div>'+(table([('Date','n'),('Team','h'),('Move','t')],s26,'td1') if s26 else '<p class="empty">No 10-day deals yet. The window opens January 5. Hardship signings before that will show here.</p>')
    body+='<div class="nsec"><h2>Signed in early 2026</h2></div>'+table([('Date','n'),('Team','h'),('Move','t')],s25,'td2',limit=40)
    write('contracts/ten-day',"NBA 10-Day Contract Tracker | Gar's Front Office","NBA 10-day contract rules, pay, dates and signings by team.",body.replace('<td>Signed','<td class="w">Signed').replace('<td>Re-signed','<td class="w">Re-signed'),h1='10-day contracts',kicker='Contracts',intro='The window opens January 5. Here is what they pay, how they work and who signed one.',src='ESPN transactions and Hoops Rumors',pr=.4)
    # non-guaranteed
    begin('contracts/non-guaranteed'); rows=[]
    for x in facts('non_guaranteed'):
        p=PL.get(K(x['player'])); s=sal(p) if p else None
        rows.append([pl(K(x['player']),x['player']),tl(x['team'])+' '+tn(x['team'],1),POS(p) if p else '-',p.get('age') if p else None,s,(s/174 if s else None),num((p.get('st') or {}).get('min')) if p else '-',num((p.get('st') or {}).get('pts')) if p else '-'])
    rows.sort(key=lambda r:-(r[4] or 0))
    body=tiles([('Players',len(rows)),('Salary at stake',mm(sum(r[4] or 0 for r in rows))),('Waive by','Jan 7, 2027','To clear waivers in time'),('Everything guaranteed','Jan 10, 2027')])+table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('Full salary','m'),('Cost per day','m'),('Min','n'),('Pts','n')],rows,'ng',rank=True,note='A team that waives one of these players by 5 p.m. Eastern on January 7 only pays him for the days he was on the roster. After January 10 the whole salary is owed.')
    write('contracts/non-guaranteed',"NBA Non-Guaranteed Contracts 2026-27 | Gar's Front Office","NBA players whose 2026-27 salaries are not fully guaranteed until January 10, by team.",body,h1='Non-guaranteed contracts',kicker='Contracts',intro='Players who can still be cut without the team owing the full year.',src='Hoops Rumors',pr=.5)
    # kickers
    begin('contracts/trade-kickers'); rows=[]
    for x in facts('trade_kickers'):
        k=K(x['player']); p=PL.get(k); s=sal(p) if p and p.get('c') else None; pct=float(re.sub(r'[^\d.]','',str(x['pct'])) or 0) if x['pct'] else 0
        rem=sum(z[1] for z in p['c']['y'] if z[2] not in('P','T')) if p and p.get('c') else None; mx=[41240250,49488300,57736350][0 if (p.get('exp') or 0)<7 else 1 if (p.get('exp') or 0)<10 else 2] if p else None
        room=max(0,mx-s) if s and mx else None
        rows.append([pl(k,x['player']),tl(x['team']),x['pct'],s,rem,('$0 (already at his max)' if room is not None and room<1e5 else money(rem*pct/100)) if rem and pct and x['status']=='active' else '-',{'active':'Active','triggered':'Used in his last trade','voided':'Void','future':'Starts with his next deal'}[x['status']]])
    rows.sort(key=lambda r:-(r[3] or 0))
    body=table([('Player','h'),('Team','h'),('Kicker','n'),('2026-27','m'),('Guaranteed money left','m'),('Most it can pay','n'),('Status','t')],rows,'tk',rank=True,note='A trade kicker, or trade bonus, pays the player a share of the money left on his deal when he is traded, up to 15 percent. It is spread over the guaranteed years and cannot push his salary past his maximum, so it shrinks as the season goes on. Players can waive it to help a trade work.')
    write('contracts/trade-kickers',"NBA Trade Kickers 2026-27 | Gar's Front Office","Every NBA player with a trade bonus, the percentage and the most it could pay.",body,h1='Trade kickers',kicker='Contracts',intro='Players who get a bonus if they are traded.',src='Hoops Rumors',pr=.5)
    # no-trade
    begin('contracts/no-trade'); rows=[[pl(K(x['player']),x['player']),tl(x['team'])+' '+tn(x['team'],1),sal(PL.get(K(x['player']),{})),x['why']] for x in facts('vetoes') if K(x['player']) in PL]
    rows.sort(key=lambda r:(r[3]!='No-trade clause',-(r[2] or 0)))
    body=table([('Player','h'),('Team','h'),('2026-27','m'),('Why he can say no','t')],rows,'nt',filters=[(3,'Any reason')],note='A real no-trade clause needs eight years in the league and four with the team. Most of this list got the right a different way: a one-year deal to return with Bird rights attached, or a matched offer sheet, which gives the player a veto for one year.')
    write('contracts/no-trade',"NBA Players Who Can Block a Trade in 2026-27 | Gar's Front Office","NBA players with no-trade clauses or other veto rights this season, and why each one has it.",body,h1='Players who can block a trade',kicker='Contracts',intro='No-trade clauses, matched offer sheets and one-year Bird deals.',src='Hoops Rumors',pr=.5)
    # value
    begin('contracts/value'); G=[p for p in STD() if p.get('gfo') and 'sur' in p['gfo'] and p['gfo']['min']>=200]
    f=lambda p:[pl(p['k']),tl(p['team']),POS(p),p['age'],p['gfo']['r'],p['gfo']['war'],p['gfo']['worth'],sal(p),(f'<span class="{"pos" if p["gfo"]["sur"]>=0 else "neg"}">{mm(p["gfo"]["sur"])}</span>',p['gfo']['sur'])]
    cols=[('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('GFO rating','n','50 is average'),('Wins added','n','82-game pace'),('Worth','m'),('Salary','m'),('Surplus','n')]
    vets=[p for p in G if p['c']['type'] not in('Rookie scale',)]
    body='<p class="nnote">Worth is what a team would pay for this much production at the going rate, about '+mm(VAL['ppw'])+' per win added above a minimum-salary player. Surplus is worth minus salary. It is based on this season only, at a full 82-game pace, so hot starts and injuries move it a lot. <a href="'+CUR.nba('rankings/')+'">How the GFO rating works</a>.</p>'
    body+='<div class="grid2"><section><div class="nsec"><h2>Best bargains</h2></div>'+table([cols[0],cols[1],cols[7],cols[8]],[[r[0],r[1],r[7],r[8]] for r in map(f,sorted(vets,key=lambda p:-p['gfo']['sur'])[:15])],'bv',csv=False)+'<p class="nnote">Rookie scale deals left out.</p></section><section><div class="nsec"><h2>Biggest overpays</h2></div>'+table([cols[0],cols[1],cols[7],cols[8]],[[r[0],r[1],r[7],r[8]] for r in map(f,sorted(G,key=lambda p:p['gfo']['sur'])[:15])],'wv',csv=False)+'<p class="nnote">At least 200 minutes played.</p></section></div>'
    tv=[]
    for a in TEAMS:
        q=[p for p in G if p['team']==a]; tv.append([tl(a)+' '+tn(a,1),(mm(sum(p['gfo']['sur'] for p in q)),sum(p['gfo']['sur'] for p in q)),pl(max(q,key=lambda p:p['gfo']['sur'])['k']),pl(min(q,key=lambda p:p['gfo']['sur'])['k'])])
    tv.sort(key=lambda r:-r[1][1])
    body+='<div class="nsec"><h2>Every contract</h2></div>'+table(cols+[('Type','t')],[f(p)+[p['c']['type']] for p in sorted(G,key=lambda p:-p['gfo']['sur'])],'av',rank=True,search='Find a player',filters=[(1,'Any team'),(9,'Any type')],limit=60)+'<div class="nsec"><h2>Surplus by team</h2></div>'+table([('Team','h'),('Total surplus','n'),('Best value','h'),('Worst value','h')],tv,'tv',rank=True)
    write('contracts/value',"Best and Worst NBA Contracts 2026-27 | Gar's Front Office","NBA contracts ranked by surplus value: what each player's production is worth against what he is paid.",body,h1='Best and worst contracts',kicker='Contracts',intro='What each player’s production is worth next to what he is paid.',src=SRC+' and sportsdataverse impact data. The model is ours',pr=.8,stats=True)
    # earnings
    begin('contracts/earnings'); rows=[]
    for p in PL.values():
        s=p.get('sal') or []; e=sum(r[2] for r in s if r[0]<=2026); now=sal(p) or (678882 if p.get('two') else 0)
        if e or now: rows.append([pl(p['k']),tl(p['team']),p.get('age'),p.get('exp'),e or None,now,e+now,sum(z[1] for z in p['c']['y'][1:]) if p.get('c') else None,p['k']])
    rows.sort(key=lambda r:-r[6]); T3=tabs([('Active players',CUR.nba('contracts/earnings/')),('All-time',CUR.nba('contracts/earnings/all-time/')),('By franchise',CUR.nba('contracts/earnings/teams/'))],'Active players')
    write('contracts/earnings',"NBA Career Earnings: Active Players Ranked | Gar's Front Office","Career salary earnings for every active NBA player, through 2025-26 and with this season included.",T3+table([('Player','h'),('Team','h'),('Age','n'),('Years','n','Seasons before this one'),('Through 2025-26','m'),('2026-27','m'),('With this season','m'),('Still to come','m','Signed for later seasons, options included')],[r[:8] for r in rows],'ce',rank=True,search='Find a player',filters=[(1,'Any team')],limit=100,note='Salary only, before taxes, escrow and agent fees. Buyouts and mid-season deals can make a career total differ from other lists by a small amount.'),h1='Career earnings',kicker='Contracts',intro='What every active player has made in NBA salary.',src='public salary records back to 1990-91, ESPN and Basketball Reference',pr=.6)
    # all-time
    tot=defaultdict(int); ys=defaultdict(set); nm={}; tm=defaultdict(lambda: defaultdict(int)); act={r[8]:r for r in rows}
    byid={p['nba']:k for k,p in PL.items() if p.get('nba')}
    for y in H:
        for n,t,s,i in H[y]:
            k=byid.get(i) if i else (K(n) if K(n) in PL else None); k=k or ('x'+K(n))
            if k in PL: continue
            tot[k]+=s; ys[k].add(y); nm.setdefault(k,n); tm[t][n]+=s
    al=[[nm[k],tot[k],min(ys[k]),max(ys[k]),0] for k in tot]
    for k,r in act.items(): p=PL[k]; q=[z[0] for z in p.get('sal',[])]; al.append([p['name'],r[6],min(q) if q else 2027,2027,1])
    al.sort(key=lambda r:-r[1])
    begin('contracts/earnings/all-time')
    write('contracts/earnings/all-time',"All-Time NBA Career Earnings Leaders | Gar's Front Office","The highest-earning players in NBA history by career salary, 1990-91 to now.",tabs([('Active players',CUR.nba('contracts/earnings/')),('All-time',CUR.nba('contracts/earnings/all-time/')),('By franchise',CUR.nba('contracts/earnings/teams/'))],'All-time')+table([('Player','h'),('Career salary','m'),('First season','n'),('Last season','n'),('Active','t')],[[pl(K(r[0]),r[0]) if r[4] else esc(r[0]),r[1],(sea(r[2]),r[2]),(sea(r[3]),r[3]),'Yes' if r[4] else ''] for r in al[:750]],'at',rank=True,search='Find a player',limit=100,note='Active players include this season’s full salary. Records start in 1990-91, so money earned before then is missing.'),h1='All-time earnings',kicker='Contracts',intro='The 750 highest career salary totals since 1990-91.',src='public salary records back to 1990-91 and ESPN',pr=.5)
    # franchise earnings
    ALT={'BRK':'BKN','CHO':'CHA','PHO':'PHX','NJN':'BKN','NJ':'BKN','SEA':'OKC','VAN':'MEM','NOH':'NOP','NOK':'NOP','CHH':'CHA','WSB':'WAS','NO':'NOP','NY':'NYK','GS':'GSW','SA':'SAS','UTAH':'UTA','WSH':'WAS'}
    ft=defaultdict(lambda: defaultdict(int))
    for y in H:
        for n,t,s,i in H[y]:
            for a in str(t).split('/')[:1]: ft[ALT.get(a,a)][n]+=s
    for p in STD(): ft[p['team']][p['name']]+=sal(p)
    begin('contracts/earnings/teams'); body=tabs([('Active players',CUR.nba('contracts/earnings/')),('All-time',CUR.nba('contracts/earnings/all-time/')),('By franchise',CUR.nba('contracts/earnings/teams/'))],'By franchise')+'<div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">'
    for a in sorted(TEAMS,key=TNAME): body+=f'<section class="cd"><b>{tl(a)} {tn(a,1)}</b>'+table([('Player','h'),('Earned','m')],[[pl(K(n),n),s] for n,s in sorted(ft[a].items(),key=lambda x:-x[1])[:10]],'f'+a,rank=True,csv=False,cls='nosort')+'</section>'
    write('contracts/earnings/teams',"Highest Career Earnings by NBA Franchise | Gar's Front Office","The ten players each NBA franchise has paid the most since 1990-91.",body+'</div><p class="nnote">Includes this season’s salary. Relocated teams count with their current city.</p>',h1='Earnings by franchise',kicker='Contracts',intro='The ten players each franchise has paid the most since 1990-91.',src='public salary records back to 1990-91, ESPN and Basketball Reference',pr=.4)
