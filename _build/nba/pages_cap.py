"""Salary cap pages."""
from site_ import *
SRC='Basketball Reference, ESPN, Hoops Rumors and Spotrac contract data, checked team by team'
def space(v): return (f'<span class="{"pos" if v>=0 else "neg"}">{mm(v)}</span>',v)
def capchart():
    ts=sorted(TEAMS,key=lambda a:-PAY[a]); w=1000; rh=21; top=30; h=top+rh*30+6; L_=52; mx=max(PAY.values())*1.03; X=lambda v:L_+(w-L_-70)*v/mx
    o=f'<figure class="cht"><svg viewBox="0 0 {w} {h}" role="img" aria-label="Team payrolls against the cap, tax and aprons">'
    for v,l,an in((CAP,'Cap','end'),(TAX,'Tax','end'),(AP1,'Apron 1','middle'),(AP2,'Apron 2','start')): o+=f'<line x1="{X(v):.0f}" x2="{X(v):.0f}" y1="22" y2="{h-4}" stroke="var(--fg)" stroke-width="1" stroke-dasharray="3 3"/><text x="{X(v)+(3 if an=="start" else 0):.0f}" y="16" text-anchor="{an}" style="font-weight:600;fill:var(--fg)">{l}</text>'
    for i,a in enumerate(ts):
        y=top+i*rh; act=payroll(a); d=deadm(a); c='#D71920' if PAY[a]>AP1 else 'var(--fg)' if PAY[a]>TAX else 'var(--brand-grey)'
        o+=f'<a href="{CUR.nba("teams/"+a.lower()+"/cap/")}"><text x="{L_-8}" y="{y+13}" text-anchor="end" style="font-weight:600;fill:var(--fg)">{a}</text><rect x="{L_}" y="{y+2}" width="{X(act)-L_:.1f}" height="{rh-6}" fill="{c}"/><rect x="{X(act):.1f}" y="{y+2}" width="{max(0,X(act+d)-X(act)):.1f}" height="{rh-6}" fill="{c}" opacity=".38"/><text x="{X(act+d)+5:.0f}" y="{y+13}" style="fill:var(--fg)">{mm(PAY[a])}</text></a>'
    return o+'</svg><div class="lg"><span><i style="background:#D71920"></i>Over the first apron</span><span><i style="background:var(--fg)"></i>Over the tax</span><span><i style="background:var(--brand-grey)"></i>Under the tax</span><span>Lighter end of each bar is dead money</span></div></figure>'
def build():
    ytabs=[(sea(y),CUR_('cap/' if y==2027 else f'cap/{sea(y)}/')) for y in SEASONS]
    # tracker
    for y in SEASONS:
        path='cap' if y==2027 else f'cap/{sea(y)}'; begin(path); T=[(sea(z),CUR.nba('cap/' if z==2027 else f'cap/{sea(z)}/')) for z in SEASONS]
        c=CAPS[y]; rows=[]
        for a in sorted(TEAMS,key=lambda a:-total(a,y)):
            n=sum(1 for p in PL.values() if p['team']==a and sal(p,y) is not None and not p.get('two')); act,d=payroll(a,y),deadm(a,y); t=act+d
            if y==2027:
                s=STAT(t); rows.append([tl(a)+' '+tn(a,1),n,act,d,t,space(c['cap']-t),space(c['tax']-t),space(c['apron1']-t),space(c['apron2']-t),tag(*s)])
            else:
                po=sum(z[1] for p in PL.values() if p['team']==a and p.get('c') for z in p['c']['y'] if z[0]==y and z[2]=='P'); to=sum(z[1] for p in PL.values() if p['team']==a and p.get('c') for z in p['c']['y'] if z[0]==y and z[2] in('T','M'))
                rows.append([tl(a)+' '+tn(a,1),n,act-po-to,po,to,d,t,space(c['cap']-t),space(c['tax']-t)])
        if y==2027:
            cols=[('Team','h'),('Players','n','Standard contracts'),('Active salaries','m'),('Dead money','m'),('Payroll','m'),('Cap space','n'),('Tax space','n'),('First apron','n','Room under the first apron'),('Second apron','n','Room under the second apron'),('Status','h')]
            tp=sum(PAY.values()); body=tabs(T,sea(y))+tiles([('Salary cap',mm(CAP,3)),('Luxury tax line',mm(TAX,3)),('First apron',mm(AP1,3)),('Second apron',mm(AP2,3)),('League payroll',mm(tp)),('Teams over the tax',sum(v>TAX for v in PAY.values()),f'{sum(v>AP1 for v in PAY.values())} over the first apron')])
            body+=table(cols,rows,'cap',rank=True,csv=True,note='Payroll counts every standard contract plus dead money from waived players. Two-way deals do not count. One-year minimum deals for veterans count at the two-year minimum of $2,449,421, which is how the league charges them.')
            body+='<div class="nsec"><h2>Payroll against the lines</h2><a href="'+CUR.nba('cap/apron/')+'">Apron detail</a></div>'+capchart()
            write(path,"NBA Salary Cap Tracker 2026-27: Every Team's Payroll | Gar's Front Office","Payroll, cap space, luxury tax space and apron room for all 30 NBA teams in 2026-27, with dead money and roster counts.",body,h1='NBA salary cap tracker',kicker='2026-27 season',intro='Every team’s payroll, dead money and room under the cap, the tax and both aprons.',src=SRC,pr=.9)
        else:
            cols=[('Team','h'),('Players','n'),('Committed','m','Salaries with no option attached'),('Player options','m'),('Team options','m'),('Dead money','m'),('Total','m'),('Cap space','n','Projected cap minus total'),('Tax space','n')]
            body=tabs(T,sea(y))+tiles([('Projected cap',mm(c['cap'],0)),('Projected tax line',mm(c['tax'],0)),('League total committed',mm(sum(total(a,y) for a in TEAMS))),('Players under contract',sum(1 for p in PL.values() if sal(p,y) is not None))])
            body+=table(cols,rows,'cap',rank=True,note=('The $176 million cap for 2027-28 is the league’s current projection. ' if y==2028 else 'Caps past 2027-28 assume 5 percent growth a year. ')+'Totals include options and leave out cap holds, draft picks and empty roster charges. The <a href="'+CUR.nba('offseason/')+'">offseason outlook</a> covers those for 2027.')
            write(path,f"{sea(y)} NBA Salary Commitments by Team | Gar's Front Office",f"What every NBA team already owes for {sea(y)}: committed salary, options, dead money and projected cap space.",body,h1=f'{sea(y)} commitments',kicker='Salary cap tracker',intro=f'What each team already owes for {sea(y)}.',src=SRC,pr=.6)
    # multi-year
    begin('cap/multi-year'); rows=[]
    for a in sorted(TEAMS,key=lambda a:-sum(total(a,y) for y in SEASONS)):
        r=[tl(a)+' '+tn(a,1)]
        for y in SEASONS: r+=[total(a,y) or None]
        r+=[sum(total(a,y) for y in SEASONS),sum(1 for p in PL.values() if p['team']==a and sal(p,2028) is not None)]
        rows.append(r)
    ft=['League']+[sum(total(a,y) for a in TEAMS) for y in SEASONS]+[sum(total(a,y) for a in TEAMS for y in SEASONS),None]
    body=table([('Team','h')]+[(sea(y),'m') for y in SEASONS]+[('Six-year total','m'),('Signed for 2027-28','n','Players with a salary listed for 2027-28, options included')],rows,'my',rank=True,foot=ft,note='Options and dead money are included. Extensions that start later are in the season they start.')
    write('cap/multi-year',"NBA Multi-Year Payroll Table, 2026-27 to 2031-32 | Gar's Front Office","Six seasons of salary commitments for all 30 NBA teams in one table.",body,h1='Multi-year payroll',kicker='Salary cap',intro='Six seasons of commitments for every team in one table.',src=SRC,pr=.7)
    # aprons
    begin('cap/apron'); hc=facts('hard_caps'); rows=[]
    for a in sorted(TEAMS,key=lambda a:-PAY[a]):
        h=hc[a]; lv=h.get('level'); line={1:AP1,2:AP2}.get(lv)
        rows.append([tl(a)+' '+tn(a,1),PAY[a],space(AP1-PAY[a]),space(AP2-PAY[a]),(('First apron' if lv==1 else 'Second apron') if lv else 'None'),space(line-PAY[a]) if line else ('-',-1e12),' '.join(h.get('why',[])) or 'No move has triggered one'])
    n1=sum(1 for h in hc.values() if h.get('level')==1); n2=sum(1 for h in hc.values() if h.get('level')==2)
    body=tiles([('First apron',mm(AP1,3)),('Second apron',mm(AP2,3)),('Over the first apron',sum(v>AP1 for v in PAY.values())),('Over the second apron',sum(v>AP2 for v in PAY.values())),('Hard-capped at apron 1',n1),('Hard-capped at apron 2',n2)])
    t=table([('Team','h'),('Payroll','m'),('Room to apron 1','n'),('Room to apron 2','n'),('Hard cap','t'),('Room under hard cap','n'),('What triggered it','t')],rows,'ap',rank=True,note='A hard cap means the team cannot go past that line for any reason until June 30, 2027. Unlikely bonuses also count against the aprons and are not in these numbers, so a team can have a little less room than shown.')
    body+=t.replace('<td>Used','<td class="w">Used').replace('<td>Acquired','<td class="w">Acquired').replace('<td>Aggregated','<td class="w">Aggregated').replace('<td>Sent','<td class="w">Sent')
    body+='''<div class="ntext"><h2>What the aprons take away</h2><h3>Over the first apron</h3><ul><li>Trades have to bring back no more salary than goes out.</li><li>No full mid-level exception and no bi-annual exception. Only the taxpayer mid-level is left.</li><li>No signing a player who was bought out if he made more than the full mid-level.</li><li>No receiving a player in a sign-and-trade.</li><li>No using a trade exception from a prior season.</li></ul><h3>Over the second apron</h3><ul><li>Everything above, plus no taxpayer mid-level.</li><li>No stacking two or more salaries together to match one bigger one.</li><li>No sending cash in a trade.</li><li>The first-round pick seven years out is frozen. Finish over the line in two of the next four seasons and it moves to the end of the round.</li></ul><p><a href="'''+CUR.nba('cba/tax/')+'''">Full guide to the tax and aprons</a></p></div>'''
    write('cap/apron',"NBA Apron Tracker 2026-27: First and Second Apron Room, Hard Caps | Gar's Front Office","Which NBA teams are over the first and second aprons, who is hard-capped, why, and how much room each team has left.",body,h1='Apron tracker',kicker='Salary cap',intro='Room under both aprons, which teams are hard-capped, and the move that did it.',src=SRC,pr=.8)
    # tax
    begin('cap/tax'); tb=facts('tax_bills'); rows=[]; tot=0
    for a in sorted(TEAMS,key=lambda a:-taxbill(PAY[a],a in REPEAT)):
        b=taxbill(PAY[a],a in REPEAT); tot+=b
        if PAY[a]>TAX: rows.append([tl(a)+' '+tn(a,1),PAY[a],PAY[a]-TAX,'Repeater' if a in REPEAT else 'Standard',b,PAY[a]+b])
    np=30-len(rows)
    body=tiles([('Tax line',mm(TAX,3)),('Teams over it',len(rows)),('Projected bills',mm(tot)),('Share for each team under the tax',mm(tot/2/np) if np else '-','Half of the pool is split evenly')])
    body+=table([('Team','h'),('Payroll','m'),('Over the line','m'),('Rate','t'),('Projected bill','m'),('Payroll plus tax','m')],rows,'tx',rank=True,foot=['Total',None,None,None,tot,None],note='Bills are worked out from payroll on the last day of the regular season, so trades and buyouts before then can change them. Repeater rates apply to teams that paid in at least three of the last four seasons: '+', '.join(TEAMS[a][1] for a in sorted(REPEAT))+'.')
    under=[a for a in TEAMS if 0<=TAX-PAY[a]<6e6]
    body+='<h3>Close to the line</h3><p class="nnote">'+', '.join(f'{TNAME(a)} ({mm(TAX-PAY[a])} under)' for a in sorted(under,key=lambda a:TAX-PAY[a]))+'.</p>'
    ys=['2023','2024','2025','2026']; tt={x['team']:x for x in facts('tax_totals_2023')}; rr=[]
    for a in TEAMS:
        r=[tb[y].get(a) for y in ys]; at=(tt.get(a,{}).get('total') or 0)+sum(tb[y].get(a,0) for y in ys[1:]); sn=(tt.get(a,{}).get('seasons') or 0)+sum(a in tb[y] for y in ys[1:])
        rr.append([tl(a)+' '+tn(a,1)]+r+[at or None,sn])
    rr.sort(key=lambda r:-(r[5] or 0))
    body+='<div class="nsec"><h2>Tax bills by season</h2></div>'+table([('Team','h')]+[(sea(int(y)),'m') for y in ys]+[('All-time','m','Since the tax began in 2002-03'),('Seasons paid','n')],rr,'txh',rank=True,note='Season bills are SalarySwish estimates and can differ a little from the league’s final numbers. All-time totals add those to HoopsHype’s list through 2022-23.')
    write('cap/tax',"NBA Luxury Tax Tracker 2026-27 and Tax History | Gar's Front Office","Projected 2026-27 NBA luxury tax bills, repeater teams, and every team's tax payments by season and all time.",body,h1='Luxury tax tracker',kicker='Salary cap',intro='Projected bills for this season, plus what every team has paid over the years.',src=SRC+', SalarySwish and HoopsHype for past bills',pr=.8)
    # cash
    begin('cap/cash'); rows=[]
    def paid(p,y):
        s=sal(p,y); 
        if s is None: return 0
        if y==2027 and s==MINSCALE[2] and (p.get('exp') or 0)>=3 and len(p['c']['y'])==1: return MINSCALE[min(10,p['exp'])]
        return s
    for a in TEAMS:
        c=sum(paid(p,2027) for p in PL.values() if p['team']==a); d=deadm(a); rows.append([tl(a)+' '+tn(a,1),PAY[a],c+d,c+d-PAY[a],(c+d)/len(roster(a,True)),total(a,2028) or None,total(a,2029) or None,c+d+total(a,2028)+total(a,2029)])
    rows.sort(key=lambda r:-r[2])
    body=table([('Team','h'),('Cap charge','m'),('Cash to players','m'),('Difference','m','Minimum-salary pay that does not count on the cap'),('Cash per roster spot','m'),('2027-28','m'),('2028-29','m'),('Three-year cash','m')],[[r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[7]] for r in rows],'cash',rank=True,note='Cash is what players are owed this season. It runs higher than the cap charge for teams with veterans on one-year minimum deals, because the league pays part of those salaries and only counts the two-year minimum against the cap.')
    write('cap/cash',"NBA Cash Spending by Team, 2026-27 and Beyond | Gar's Front Office","Cash owed to players by every NBA team this season and over the next three years, next to the cap charge.",body,h1='Cash tracker',kicker='Salary cap',intro='What each team pays its players this season and over the next three years.',src=SRC,pr=.5)
    # AAV
    begin('cap/aav'); rows=[]
    for a in TEAMS:
        ds=[deal(p) for p in roster(a,True) if p.get('c')]; s=sum(d['aav'] for d in ds if d['aav']); big=max((p for p in roster(a,True) if p.get('c')),key=lambda p:deal(p)['aav'] or 0)
        rows.append([tl(a)+' '+tn(a,1),len(ds),s,s/len(ds),sum(d['tot'] or 0 for d in ds),pl(big['k']),deal(big)['aav']])
    rows.sort(key=lambda r:-r[2])
    body=table([('Team','h'),('Contracts','n'),('Combined AAV','m'),('Average AAV','m'),('Total contract value','m'),('Biggest AAV','h'),('His AAV','m')],rows,'aav',rank=True,note='AAV is average annual value: the full contract divided by its years. It smooths out raises and shows how much a team pays per year over the life of its deals.')
    write('cap/aav',"Combined AAV by NBA Team | Gar's Front Office","The combined average annual value of every contract on all 30 NBA rosters.",body,h1='Combined AAV',kicker='Salary cap',intro='The average yearly value of every contract on each roster, added up.',src=SRC,pr=.4)
    # exceptions
    begin('cap/exceptions'); ml=facts('mle'); ba=facts('bae'); AMT={'mle':('Full mid-level',15044000),'taxpayer':('Taxpayer mid-level',6064000),'room':('Room exception',9366000)}; rows=[]
    BS={'available':'Available','used':'Used','under cap':'Not available (used cap room)','over first apron':'Not available (over the first apron)','used last year':'Not available (used last season)'}
    for a in sorted(TEAMS,key=TNAME):
        m=ml[a]; n,amt=AMT[m['type']]; u=m.get('used',[]); us=sum(x['amount'] for x in u); lim=None
        b=ba[a]; hc_=hc[a].get('level')
        rows.append([tl(a)+' '+tn(a,1),n,amt,us or None,max(0,amt-us),(', '.join(f"{pl(K(x['player']),x['player'])} ({mm(x['amount'])})" for x in u) or 'Nobody'),BS[b['status']]+(f" on {b['player']}" if b.get('player') else '')])
    body=tiles([('Full mid-level','$15.044M'),('Taxpayer mid-level','$6.064M'),('Room exception','$9.366M'),('Bi-annual','$5.477M'),('Teams with $5M or more left',sum(1 for r in rows if r[4]>=5e6))])
    body+=table([('Team','h'),('Exception','t'),('Size','m'),('Used','m'),('Left','m'),('Used on','h'),('Bi-annual exception','t')],rows,'exc',note='Exceptions began shrinking by 1/174th a day on January 10 in past seasons and will do the same this year, so what is left loses value after that. A hard cap can stop a team from using money that shows as left.')
    write('cap/exceptions',"NBA Mid-Level and Bi-Annual Exception Tracker 2026-27 | Gar's Front Office","How much of the mid-level, taxpayer mid-level, room and bi-annual exceptions every NBA team has used in 2026-27, and on whom.",body,h1='Exception tracker',kicker='Salary cap',intro='What each team has left to spend on free agents, and who got the rest.',src='Hoops Rumors',pr=.6)
    # TPE
    begin('cap/trade-exceptions'); tx=sorted(facts('trade_exceptions'),key=lambda x:-x['amount']); rows=[[tl(x['team'])+' '+tn(x['team'],1),x['amount'],pl(K(x['player']),x['player']),tl(x['to']) if x.get('to') in TEAMS else esc(x.get('to') or '-'),(dfmt(x['expires']),x['expires'])] for x in tx]
    by={}
    for x in tx: by.setdefault(x['team'],[]).append(x)
    body=tiles([('Open exceptions',len(tx)),('Biggest',mm(tx[0]['amount']),TNAME(tx[0]['team'])),('Next to expire',dfmt(min(x['expires'] for x in tx),False)),('Expire before the deadline',sum(1 for x in tx if x['expires']<'2027-02-11'))])
    body+=table([('Team','h'),('Amount','m'),('From trading','h'),('Sent to','h'),('Expires','n')],rows,'tpe',rank=True,note='A trade exception lets a team over the cap take back a player who makes up to that amount plus $250,000 without sending salary out. Exceptions last one year and cannot be added together. Teams over the first apron cannot use one from a prior season.')
    write('cap/trade-exceptions',"NBA Trade Exceptions: Every Open TPE and When It Expires | Gar's Front Office","All open NBA traded player exceptions by team, amount, source trade and expiration date.",body,h1='Trade exceptions',kicker='Salary cap',intro='Every open traded player exception, how it was made and when it runs out.',src='Hoops Rumors',pr=.6)
    # dead money
    begin('cap/dead-money'); rows=[]
    for d in sorted(DEAD,key=lambda d:-sum(z[1] for z in d['y'])):
        m={z[0]:z[1] for z in d['y']}; rows.append([pl(d['k'],d['player']),tl(d['team']),*[m.get(y) for y in SEASONS[:5]],sum(m.values()),d['why']])
    tr=[[tl(a)+' '+tn(a,1),*[deadm(a,y) or None for y in SEASONS[:5]],sum(deadm(a,y) for y in SEASONS)] for a in sorted(TEAMS,key=lambda a:-sum(deadm(a,y) for y in SEASONS)) if any(deadm(a,y) for y in SEASONS)]
    body=tiles([('Dead money this season',mm(sum(deadm(a) for a in TEAMS))),('Players',len(DEAD)),('Most',mm(max(deadm(a) for a in TEAMS)),TNAME(max(TEAMS,key=deadm)))])+table([('Player','h'),('Team','h')]+[(sea(y),'m') for y in SEASONS[:5]]+[('Total left','m'),('Why','t')],rows,'dm',rank=True)
    body+='<div class="nsec"><h2>By team</h2></div>'+table([('Team','h')]+[(sea(y),'m') for y in SEASONS[:5]]+[('Total','m')],tr,'dmt',rank=True,note='Dead money is salary still on the books for players who were waived or bought out. The stretch rule spreads it over twice the years left on the deal plus one.')
    write('cap/dead-money',"NBA Dead Money by Team and Player | Gar's Front Office","Every waived, bought out or stretched NBA contract that still counts on a team's cap, by season.",body,h1='Dead money',kicker='Salary cap',intro='Waived, bought out and stretched players who still count on somebody’s cap.',src=SRC,pr=.5)
    # positions
    begin('cap/positions'); rows=[]
    for a in TEAMS:
        q={'G':[0,0],'F':[0,0],'C':[0,0]}
        for p in roster(a,True):
            if p.get('c'): q[p['pos']][0]+=1; q[p['pos']][1]+=sal(p) or 0
        s=sum(x[1] for x in q.values()); rows.append([tl(a)+' '+tn(a,1)]+[v for g in 'GFC' for v in (q[g][0],q[g][1],(f"{100*q[g][1]/s:.0f}%",q[g][1]/s))])
    rows.sort(key=lambda r:-r[2])
    body=table([('Team','h'),('Guards','n'),('Guard salary','m'),('Share','n'),('Forwards','n'),('Forward salary','m'),('Share','n'),('Centers','n'),('Center salary','m'),('Share','n')],rows,'ps',rank=True,note='Active standard contracts only. Positions are ESPN’s guard, forward and center labels.')
    write('cap/positions',"NBA Positional Spending by Team | Gar's Front Office","How much every NBA team spends on guards, forwards and centers in 2026-27.",body,h1='Positional spending',kicker='Salary cap',intro='How much each team spends on guards, forwards and centers.',src=SRC,pr=.4)
