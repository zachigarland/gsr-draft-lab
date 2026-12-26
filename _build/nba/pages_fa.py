"""Free agents, signings, offseason, trades, transactions, restrictions, deadlines, fines, trade buzz."""
from site_ import *
import pandas as pd
from collections import defaultdict,Counter
SRC='Hoops Rumors, Basketball Reference and ESPN'
POS=lambda p: p.get('npos') or p.get('pos') or '-'
EST=15163000
def bird(p):
    c=p.get('c'); 
    if not c: return 'Two-way'
    d=deal(p); t=d['type']; h=p.get('sal',[]); team=p['team']
    if t in('Rookie scale','Rookie scale extension','Veteran extension','Re-signed','Restricted free agent','Second-round pick','Veteran contract'):
        yrs=max(3,2027-d['s']+1) if t!='Second-round pick' else 2027-d['s']+1
    else:
        yrs=1
        for r in reversed(h):
            if r[0]==2028-1-yrs and r[1].split('/')[-1]==team: yrs+=1
            else: break
        if t=='Free agent signing': yrs=max(yrs,2027-d['s']+1)
    return 'Bird' if yrs>=3 else 'Early Bird' if yrs==2 else 'Non-Bird'
def hold(p):
    s=sal(p); mx=p['prj']['max']
    if not s: return p['prj']['min']
    r=bird(p); d=p.get('draft')
    if s in MINSCALE.values() or s<=MINSCALE[2]: return max(2613333,p['prj']['min'] if (p.get('exp') or 0)<2 else 2613333)
    if p['c']['type']=='Rookie scale' and d and d[0]==2023: return min(mx,round(s*(2.5 if s>=EST else 3.0)))
    return min(mx,round(s*({'Bird':1.5 if s>=EST else 1.9,'Early Bird':1.3,'Non-Bird':1.2}[r])))
def fyear(y):
    """players who can be free agents in the summer of y"""
    o=[]
    for p in PL.values():
        c=p.get('c')
        if not c: continue
        for z in c['y']:
            if z[0]==y+1 and z[2]: o.append((p,OPTN[z[2]],z[1]))
        if c['y'][-1][0]==y: o.append((p,c['fa'][1],None))
    return o
def build():
    T=lambda cur: tabs([('2027',CUR.nba('free-agents/')),('2028',CUR.nba('free-agents/2028/')),('2029',CUR.nba('free-agents/2029/')),('2030',CUR.nba('free-agents/2030/')),('By team',CUR.nba('free-agents/teams/')),('Available now',CUR.nba('free-agents/available/')),('Predict 2027',CUR.nba('free-agents/predict/'))],cur)
    TY={'UFA':'Unrestricted','RFA':'Restricted'}
    F27=fyear(2027); rows=[]
    begin('free-agents')
    for p,t,a in sorted(F27,key=lambda x:-x[0]['prj']['price']):
        st=p.get('st') or {}; rows.append([pl(p['k']),tl(p['team']),POS(p),p.get('age'),TY.get(t,t),num(st.get('pts')),num(st.get('reb')),num(st.get('ast')),sal(p),a,p['prj']['price'],bird(p),hold(p)])
    n=Counter(r[4] for r in rows); tw=[p for p in PL.values() if p.get('two')]
    body=T('2027')+tiles([('Unrestricted',n['Unrestricted']),('Restricted',n['Restricted']),('Player options',n['Player option']),('Team options',n['Team option']),('Two-way deals ending',sum(1 for x in facts('free_agents_2027') if x['type']=='Two-way'))])
    body+=table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('Status','t'),('Pts','n'),('Reb','n'),('Ast','n'),('2026-27','m'),('Option','m','Salary if the option is used'),('Model price','m','Projected yearly pay on a new deal'),('Rights','t','Bird rights held by his team, estimated'),('Cap hold','m','Estimated')],rows,'fa',rank=True,search='Find a player',filters=[(4,'Any status'),(2,'Any position',['G','F','C','G-F','F-G','F-C','C-F']),(1,'Any team'),(11,'Any rights')],limit=100,note=f'Model price is a projection of yearly pay in 2027-28 dollars. It is fit on {VAL["mn"]} deals signed since 2021 and uses scoring, minutes, rebounds, assists, impact, durability and age. Its typical miss on past deals is {mm(float(VAL["med"]))} a year. Cap holds and Bird rights are estimates from contract history.')
    write('free-agents',"2027 NBA Free Agents: Full List With Projected Salaries | Gar's Front Office","Every 2027 NBA free agent: unrestricted, restricted, player options and team options, with projected salary, Bird rights and cap holds.",body,h1='2027 NBA free agents',kicker='Free agency',intro='Everyone who can hit the market next summer, ranked by projected price.',src=SRC+'. Projections are ours',pr=.9,stats=True)
    for y in(2028,2029,2030):
        begin(f'free-agents/{y}'); rows=[]
        for p,t,a in sorted(fyear(y),key=lambda x:-(x[0]['gfo']['r'] if x[0].get('gfo') else 0)-(sal(x[0]) or 0)/1e7):
            rows.append([pl(p['k']),tl(p['team']),POS(p),(p.get('age') or 0)+(y-2027)+1 if p.get('age') else None,TY.get(t,t),sal(p,y),a])
        rows.sort(key=lambda r:-(r[5] or 0)); n=Counter(r[4] for r in rows)
        body=T(str(y))+tiles([('Players',len(rows)),('Unrestricted',n['Unrestricted']),('Restricted',n['Restricted']),('Player options',n['Player option']),('Team options',n['Team option'])])+table([('Player','h'),('Team','h'),('Pos','t'),('Age then','n'),('Status','t'),(f'{sea(y)} salary','m'),('Option','m')],rows,'fa',rank=True,search='Find a player',filters=[(4,'Any status'),(1,'Any team')],limit=100,note='Extensions, trades and new deals will change this list before then.')
        write(f'free-agents/{y}',f"{y} NBA Free Agents | Gar's Front Office",f"NBA players who can become free agents in {y}, with option type and salary.",body,h1=f'{y} NBA free agents',kicker='Free agency',intro=f'Who can hit the market in the summer of {y}.',src=SRC,pr=.5)
    # teams
    begin('free-agents/teams'); rows=[]; body=T('By team')
    for a in sorted(TEAMS,key=TNAME):
        q=[(p,t,o) for p,t,o in F27 if p['team']==a]; n=Counter(t for _,t,_ in q)
        rows.append([tl(a)+' '+tn(a,1),len(q),n['UFA'],n['RFA'],n['Player option'],n['Team option']+n['Mutual option'],sum(sal(p) or 0 for p,_,_ in q),sum(p['prj']['price'] for p,_,_ in q)])
    body+=table([('Team','h'),('Total','n'),('Unrestricted','n'),('Restricted','n'),('Player options','n'),('Team or mutual','n'),('Their 2026-27 pay','m'),('Model price to keep all','m')],rows,'ft')
    dep=Counter()
    for p,t,o in F27: dep[(p['pos'],TY.get(t,t))]+=1
    body+='<div class="nsec"><h2>By position</h2></div>'+table([('Position','t'),('Unrestricted','n'),('Restricted','n'),('Player options','n'),('Team options','n'),('Total','n')],[[{'G':'Guards','F':'Forwards','C':'Centers'}[g]]+[dep[(g,t)] for t in('Unrestricted','Restricted','Player option','Team option')]+[sum(v for k,v in dep.items() if k[0]==g)] for g in 'GFC'],'fp',csv=False)
    body+='<div class="cards">'
    for a in sorted(TEAMS,key=TNAME):
        q=sorted([(p,t,o) for p,t,o in F27 if p['team']==a],key=lambda x:-x[0]['prj']['price']); body+=f'<section class="cd"><b>{tl(a)} {tn(a,1)}</b><p>'+'<br>'.join(f'{pl(p["k"])} <span style="white-space:nowrap">({TY.get(t,t).lower()}{", "+mm(o) if o else ""})</span>' for p,t,o in q)+'</p></section>'
    write('free-agents/teams',"2027 NBA Free Agents by Team and Position | Gar's Front Office","2027 NBA free agents and contract options grouped by team and by position.",body+'</div>',h1='2027 free agents by team',kicker='Free agency',intro='Who each team could lose or bring back next summer.',src=SRC,pr=.5)
    # available now
    begin('free-agents/available'); pg=pd.read_csv(BBD+'Player_Per_Game.csv',low_memory=False); pg=pg[pg.season>=2022]; pg['k']=pg.player.map(K); la={}
    for r in pg.sort_values('season').itertuples():
        if not re.match(r'\dTM|TOT',str(r.team)): la[r.k]=r
    rows=[]
    for x in facts('free_agents_now')+[{'player':'Kobe Bufkin','pos':'SG','age':23,'type':'UFA'}]:
        k=K(x['player'])
        if k in PL: continue
        r=la.get(k); rows.append([esc(x['player']),x['pos'],x['age'],(sea(int(r.season)),int(r.season)) if r is not None else '-',tl(BY_BB.get(r.team,r.team)) if r is not None and BY_BB.get(r.team) else '-',int(r.g) if r is not None else None,num(r.mp_per_game) if r is not None else '-',num(r.pts_per_game) if r is not None else '-',num(r.trb_per_game) if r is not None else '-',num(r.ast_per_game) if r is not None else '-'])
    rows.sort(key=lambda r:(-(r[3][1] if isinstance(r[3],tuple) else 0),-(float(r[7]) if r[7]!='-' else 0)))
    write('free-agents/available',"NBA Free Agents Available Now | Gar's Front Office","NBA free agents still unsigned during the 2026-27 season, with last team and last season's numbers.",T('Available now')+table([('Player','h'),('Pos','t'),('Age','n'),('Last NBA season','n'),('Team','h'),('G','n'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n')],rows,'av',search='Find a player',note='Players on G League or overseas deals can still be on this list.'),h1='Free agents available now',kicker='Free agency',intro='Unsigned players a team could add today.',src='Hoops Rumors and Basketball Reference',pr=.6)
    # signings
    S=defaultdict(list)
    for x in facts('signings'): S[x['year']].append(x)
    ytab=lambda cur: tabs([(str(y),CUR.nba('free-agents/signings/' if y==2026 else f'free-agents/history/{y}/')) for y in sorted(S,reverse=True)],cur)
    for y in S:
        path='free-agents/signings' if y==2026 else f'free-agents/history/{y}'; begin(path); R=S[y]; std=[x for x in R if not x['camp']]
        rows=[[pl(K(x['player']),x['player']),x['pos'],tl(x['team']) if x['team'] in TEAMS else esc(x['team'] or '-'),{'U':'Unrestricted','R':'Restricted'}.get(x['type'],x['type']),x['years'],x['total'],x['total']/x['years'] if x['total'] and x['years'] else None,'Camp deal' if x['camp'] else ''] for x in sorted(R,key=lambda x:-(x['total'] or 0))]
        by=defaultdict(lambda:[0,0,None])
        for x in std:
            if x['team'] in TEAMS: q=by[x['team']]; q[0]+=1; q[1]+=x['total'] or 0; q[2]=max([q[2],x],key=lambda z:(z or {}).get('total') or 0) if q[2] else x
        body=ytab(str(y))+tiles([('Deals',len(std),f'{len(R)-len(std)} camp deals'),('Total value',mm(sum(x['total'] or 0 for x in std))),('Biggest',mm(max(x['total'] or 0 for x in std)),max(std,key=lambda x:x['total'] or 0)['player']),('$100M or more',sum((x['total'] or 0)>=1e8 for x in std))])
        body+=table([('Player','h'),('Pos','t'),('Team','h'),('Free agent type','t'),('Years','n'),('Total','m'),('Per year','m'),('Note','t')],rows,'sg',rank=True,search='Find a player',filters=[(2,'Any team'),(3,'Any type')],limit=100,note='Totals are as reported when each deal was signed and can include options and incentives.')
        body+='<div class="nsec"><h2>Spending by team</h2></div>'+table([('Team','h'),('Deals','n'),('Total value','m'),('Biggest deal','h'),('Value','m')],[[tl(a)+' '+tn(a,1),q[0],q[1],pl(K(q[2]['player']),q[2]['player']),q[2]['total']] for a,q in sorted(by.items(),key=lambda x:-x[1][1])],'sb',rank=True)
        write(path,f"{y} NBA Free Agent Signings Tracker | Gar's Front Office",f"Every NBA free agent signing from {y}: player, team, years, total value and spending by team.",body,h1=f'{y} free agent signings',kicker='Free agency',intro=f'Every deal signed in the {y} offseason and the season after it.' if y<2026 else 'Every deal signed since free agency opened in 2026.',src='Hoops Rumors',pr=.6 if y==2026 else .3)
    redirect('free-agents/history','../signings/')
    # offseason outlook
    begin('offseason'); rows=[]; C=CAPS[2028]['cap']; TX28=CAPS[2028]['tax']; rk=1448623
    own=ownership27()
    for a in TEAMS:
        std=[p for p in PL.values() if p['team']==a and p.get('c')]; com=0; po=0; to=0; n=0
        for p in std:
            for z in p['c']['y']:
                if z[0]==2028:
                    if z[2]=='P': po+=z[1]; n+=1
                    elif z[2] in('T','M'): to+=z[1]
                    else: com+=z[1]; n+=1
        d=deadm(a,2028); t=com+po+d; ros=max(0,12-n)*rk; f=[p for p,ty,o in F27 if p['team']==a]
        rows.append([tl(a)+' '+tn(a,1),n,com,po,to,d,space(C-t-to*0-ros),space(TX28-t-to-ros),own.get(a,'-'),', '.join(pl(p['k']) for p in sorted(f,key=lambda p:-p['prj']['price'])[:3])])
    rows.sort(key=lambda r:-r[6][1])
    # plus minus
    PM=offseason_pm(); r2=[[tl(a)+' '+tn(a,1),', '.join(pl(k) for k in x['in'][:7]) or 'Nobody',', '.join(pl(k) if k in PL else esc(nm) for k,nm in x['out'][:7]) or 'Nobody',(f'<span class="{"pos" if x["net"]>=0 else "neg"}">{x["net"]:+.1f}</span>',x['net'])] for a,x in sorted(PM.items(),key=lambda z:-z[1]['net'])]
    body='<div class="ntabs"><a href="#outlook" aria-current="page">2027 outlook</a><a href="#pm">2026 offseason, plus and minus</a><a href="'+CUR.nba('free-agents/signings/')+'">2026 signings</a></div><div id="outlook"></div>'
    body+=tiles([('Projected cap',mm(C,0)),('Projected tax line',mm(TX28,0)),('Teams with $20M or more in room',sum(r[6][1]>=2e7 for r in rows)),('Free agency opens','June 30, 2027')])
    body+=table([('Team','h'),('Players','n','Under contract, player options included'),('Guaranteed and partial','m'),('Player options','m'),('Team options','m'),('Dead money','m'),('Cap room','n','Before cap holds, with player options in and team options out'),('Room under the tax','n','With every option in'),('2027 firsts','n'),('Top free agents','h')],rows,'of',rank=True,note='Cap room assumes every player option is picked up, every team option is declined, every free agent is renounced and empty roster spots up to 12 carry a minimum charge. It is the most room a team could make without a trade.')
    body+='<div id="pm" class="nsec"><h2>2026 offseason: who came and went</h2></div><p class="nnote">Every player who finished 2025-26 on one team and is on another now, plus rookies and new signings. Net wins compares what the arrivals and departures added last season.</p>'+table([('Team','h'),('Arrived','h'),('Left','h'),('Net wins','n')],r2,'pmt',rank=True).replace('<td><a class="pn"','<td class="w"><a class="pn"')
    write('offseason',"2027 NBA Offseason Outlook: Cap Space by Team | Gar's Front Office","Projected 2027 NBA cap space for all 30 teams, guaranteed money, options, top free agents, and each team's 2026 offseason plus-minus.",body,h1='Offseason outlook',kicker='Free agency',intro='Projected 2027 cap room for every team, and how the 2026 summer changed each roster.',src=SRC,pr=.7,wide=True)
    moves()
def space(v): return (f'<span class="{"pos" if v>=0 else "neg"}">{mm(v)}</span>',v)
def ownership27():
    """count of 2027 first-round picks each team holds, from the site's own pick file"""
    try: d=json.load(open(W+'/picks27.json')); return d
    except Exception: return {}
def offseason_pm():
    b=pd.read_parquet(SDV+'espn_nba_player_boxscores__player_box_2026.parquet'); b=b[b.season_type==2].sort_values('game_date').groupby('athlete_id').tail(1)
    im=pd.read_parquet(SDV+'nba_player_impact__nba_player_impact_2026.parquet'); wr={K(r.player_name):float(r.war) for r in im.sort_values('min').itertuples() if r.war==r.war}
    last={K(r.athlete_display_name):(BY_ESPN.get(int(float(r.team_id))),r.athlete_display_name) for r in b.itertuples() if r.team_id==r.team_id and int(float(r.team_id)) in BY_ESPN}
    o={a:{'in':[],'out':[],'net':0} for a in TEAMS}
    for k,p in PL.items():
        if p.get('two'): continue
        t=last.get(k,(None,))[0]
        if t!=p['team']: o[p['team']]['in'].append(k); o[p['team']]['net']+=wr.get(k,0)
    for k,(t,n) in last.items():
        if k in PL and PL[k]['team']==t: continue
        if k in PL and PL[k].get('two') and wr.get(k,0)<.3: continue
        if wr.get(k,0)>.15 or k in PL: o[t]['out'].append((k,n)); o[t]['net']-=wr.get(k,0)
    for x in o.values(): x['in'].sort(key=lambda k:-(sal(PL[k]) or 0)); x['out'].sort(key=lambda z:-wr.get(z[0],0)); x['net']=round(x['net'],1)
    return o
def linknames(s):
    """link player names inside a trade description"""
    def r(m):
        k=K(m[0]); return pl(k,m[0]) if k in PL else m[0]
    return re.sub(r"[A-Z][\w.'’\-éčćšžģņūöüêëïñíáóāīŠŽČ]+(?: (?:[A-Z][\w.'’\-éčćšžģņūöüêëïñíáóāī]+|de|van|von))+(?: (?:Jr\.|Sr\.|II|III|IV))?",r,s)
def moves():
    # trades
    tr=facts('trades'); seas=sorted({t['season'] for t in tr},reverse=True); begin('trades'); 
    def block(t):
        o=f'<article class="cd" style="margin-bottom:10px" data-teams="{" ".join(s["team"] for s in t["sides"])}" data-s="{t["season"]}"><b>{dfmt(t["date"])}</b><div class="grid{3 if len(t["sides"])>2 else 2}" style="gap:14px">'
        for s in t['sides']: o+=f'<div>{tl(s["team"])} <span style="color:var(--muted);font-size:13px">get</span><p style="color:var(--fg);margin-top:5px">{linknames(esc(s["gets"]))}</p></div>'
        return o+'</div>'+(''.join(f'<p style="margin-top:6px;font-size:13px">{esc(n)}</p>' for n in t['notes']))+'</article>'
    cnt=Counter(s['team'] for t in tr if t['season']=='2026-27' for s in t['sides'])
    body=tiles([('Trades in 2026-27',sum(t['season']=='2026-27' for t in tr)),('Trades in 2025-26',sum(t['season']=='2025-26' for t in tr)),('Most active this season',', '.join(a for a,c in cnt.most_common(1)),f'{cnt.most_common(1)[0][1]} trades'),('Trade deadline','Feb 11, 2027','3 p.m. Eastern')])
    body+='<div class="nt-bar"><select id="tr-t" aria-label="Team"><option value="">Any team</option>'+''.join(f'<option value="{a}">{TNAME(a)}</option>' for a in sorted(TEAMS,key=TNAME))+'</select><select id="tr-s" aria-label="Season"><option value="">Both seasons</option>'+''.join(f'<option>{s}</option>' for s in seas)+f'</select><input type="search" id="tr-q" placeholder="Find a player" aria-label="Find a player"><span class="nt-n" id="tr-n"></span><a class="nbtn" href="{CUR.nba("trade-machine/")}">Open the trade machine</a></div><div id="trs">'+''.join(block(t) for t in tr)+'</div>'
    body+='<script>addEventListener("DOMContentLoaded",()=>{const t=document.getElementById("tr-t"),s=document.getElementById("tr-s"),q=document.getElementById("tr-q"),n=document.getElementById("tr-n"),c=[...document.querySelectorAll("#trs article")];const f=()=>{let k=0;const v=q.value.trim().toLowerCase();c.forEach(a=>{const h=(!t.value||a.dataset.teams.split(" ").includes(t.value))&&(!s.value||a.dataset.s===s.value)&&(!v||a.textContent.toLowerCase().includes(v));a.hidden=!h;k+=h});n.textContent=k+" trades"};[t,s].forEach(x=>x.onchange=f);q.oninput=f;const u=new URLSearchParams(location.search).get("team");if(u)t.value=u;f()})</script>'
    write('trades',"NBA Trade Tracker 2026-27: Every Trade | Gar's Front Office","Every NBA trade since July 2025 with what each team got, searchable by team and player.",body,h1='NBA trade tracker',kicker='Trades',intro='Every trade since the start of the 2025-26 league year and what each side got.',src='Hoops Rumors and Wikipedia',pr=.8)
    # transactions
    begin('transactions'); rows=[[(dfmt(d),d),tl(t),linknames(esc(x))] for d,t,x in LG['tx']]
    body='<p class="nnote">Newer moves load from ESPN when you open the page.</p>'+table([('Date','n'),('Team','h'),('Move','h')],rows,'txn',search='Search moves',filters=[(1,'Any team')],limit=120).replace('<td>Signed','<td class="w">Signed').replace('<td>Waived','<td class="w">Waived').replace('<td>Acquired','<td class="w">Acquired').replace('<td>Re-signed','<td class="w">Re-signed').replace('<td>Converted','<td class="w">Converted').replace('<td>Claimed','<td class="w">Claimed').replace('id="txn"','id="txn" data-live="tx" data-since="'+max(d for d,_,_ in LG['tx'])+'"')
    write('transactions',"NBA Transactions 2026 | Gar's Front Office","Every NBA signing, waiver and trade since January 2026 by team, updated live.",body,h1='Transactions',kicker='Trades',intro='Every signing, waiver, extension and trade since January 2026.',src='ESPN',pr=.7)
    # restrictions
    begin('trade-restrictions'); rows=[]; NOW=DB['asof']
    for x in facts('trade_restrictions'):
        k=K(x['player']); u=x['until']; rows.append([pl(k,x['player']),tl(x['team']),sal(PL.get(k,{})),(dfmt(u),u) if u!='season' else ('Not this season','2027-06-30'),'Cannot be combined with other players' if x.get('aggregateOnly') else 'Cannot be traded',x['why']])
    rows.append([pl('garytrent'),tl('POR'),sal(PL['garytrent']),('Mar 25, 2027','2027-03-25'),'Cannot be traded','Signed with Portland on December 25']) if not any('Gary Trent' in r[0] and 'POR' in r[1] for r in rows) else None
    rows=[r for r in rows if not('Gary Trent' in r[0] and 'MIL' in r[1])]; rows.sort(key=lambda r:(r[3][1] if isinstance(r[3],tuple) else '9',-(r[2] or 0)))
    j15=sum(1 for r in rows if isinstance(r[3],tuple) and r[3][1]=='2027-01-15'); 
    body=tiles([('Players restricted',len(rows)),('Free up January 15',j15),('Out until after the deadline',sum(1 for r in rows if isinstance(r[3],tuple) and r[3][1]>'2027-02-11'))])+table([('Player','h'),('Team','h'),('2026-27','m'),('Until','n'),('Limit','t'),('Why','t')],rows,'rs',search='Find a player',filters=[(3,'Any date'),(1,'Any team')])
    body+='<div class="ntext"><h2>How it works</h2><ul><li>A free agent signed in the summer cannot be traded for three months or until December 15, whichever is later.</li><li>If his team was over the cap and used Bird rights to give him a raise above 20 percent, the date moves to January 15.</li><li>Anyone signed after November 11 is stuck past the February 11 deadline.</li><li>A player who signs a big extension cannot be traded for six months.</li><li>A player acquired with an exception cannot be combined with others in a new trade for two months.</li></ul></div>'
    write('trade-restrictions',"NBA Trade Restrictions: Who Can't Be Traded Yet | Gar's Front Office","NBA players who cannot be traded right now, the date each restriction ends and the reason.",body,h1='Trade restrictions',kicker='Trades',intro='Who cannot be moved yet, and the day each player frees up.',src='Hoops Rumors',pr=.6)
    # deadlines
    D=[('2027-01-05','10-day contracts','First day teams can sign players to 10-day deals.'),('2027-01-07','Last day to waive at a discount','Players must be waived by 5 p.m. Eastern to clear before January 10.'),('2027-01-10','Contracts become guaranteed','Every standard contract still on the books is owed in full.'),('2027-01-15','Trade restrictions lift','Players re-signed with Bird rights and a raise above 20 percent can be traded. Also the deadline to apply for a disabled player exception.'),('2027-02-11','Trade deadline','3 p.m. Eastern.'),('2027-02-19','All-Star Weekend','February 19 to 21 in Phoenix.'),('2027-03-01','Playoff eligibility waiver date','A player waived after this date cannot play in the playoffs for a new team.'),('2027-03-04','Two-way deadline','Last day to sign a player to a two-way contract.'),('2027-04-11','Regular season ends','Also the last day to sign players and to convert two-way deals for the playoffs.'),('2027-04-13','Play-in tournament','April 13 to 16.'),('2027-04-17','Playoffs begin','First round starts.'),('2027-06-29','Option decisions','Most player and team options for 2027-28 are due.'),('2027-06-30','Free agency opens','Teams can talk to other teams’ free agents at 6 p.m. Eastern. Their own can start the day after the Finals.'),('2027-07-01','New league year','The 2027-28 cap takes effect and extensions open for the 2024 draft class.'),('2027-07-06','Moratorium ends','Most deals agreed to since June 30 can be signed.')]
    begin('deadlines'); now=dt.date(2026,12,26)
    rows=[[(dfmt(d),d),(f'<span class="dleft" data-d="{d}">{(dt.date.fromisoformat(d)-now).days}</span>',(dt.date.fromisoformat(d)-now).days),a,b] for d,a,b in D]
    body=table([('Date','n'),('Days away','n'),('What','t'),('Details','t')],rows,'dd',csv=False).replace('<td>'+'','<td>')+'<script>document.querySelectorAll(".dleft").forEach(e=>{const n=Math.ceil((new Date(e.dataset.d+"T12:00:00")-new Date())/864e5);e.textContent=n<0?"Passed":n})</script>'
    body=re.sub(r'<td>([^<]{60,})</td>',r'<td class="w">\1</td>',body)
    write('deadlines',"NBA Dates and Deadlines 2026-27: Trade Deadline, Guarantees, Options | Gar's Front Office","The NBA trade deadline, contract guarantee date, 10-day window, option deadlines and free agency dates for 2026-27.",body,h1='Dates and deadlines',kicker='Trades',intro='The dates that matter for front offices the rest of this season.',src='NBA and Hoops Rumors',pr=.6)
    # fines
    begin('fines'); F=facts('fines'); S26=[x for x in F if x['date']>='2026-07-01']; rows=[]
    for x in F:
        k=K(x['who']); g=x['games']; rows.append([(dfmt(x['date']),x['date']),pl(k,x['who']) if k in PL else esc(x['who']),tl(x['team']),x['amount'],(f'{g} game'+('s' if g!=1 else '')) if isinstance(g,int) else (g or '-'),f'{esc(x["why"])}. <a href="{esc(x["url"])}" rel="noopener">Source</a>',sea(int(x['date'][:4])+(1 if x['date'][5:7]>='07' else 0))])
    by=Counter(); 
    for x in F:
        if x['amount'] and not x['who'].split(' (')[0] in [TNAME(a) for a in TEAMS]+['LA Clippers']: by[x['who']]+=x['amount']
    body=tiles([('Fines this season',mm(sum(x['amount'] or 0 for x in S26))),('Without the cap cases',mm(sum(x['amount'] or 0 for x in S26 if (x['amount'] or 0)<5e5))),('Suspensions this season',sum(1 for x in S26 if x['games'])),('Most fined since Feb 2025',by.most_common(1)[0][0],mm(by.most_common(1)[0][1]))])
    body+=table([('Date','n'),('Who','h'),('Team','h'),('Fine','m'),('Suspension','n'),('Reason','h'),('Season','t')],rows,'fn',search='Find a name',filters=[(6,'Any season'),(2,'Any team')]).replace('<td>Cap circ','<td class="w">Cap circ')
    body=re.sub(r'<td>((?:[^<]){45,}\. <a href)',r'<td class="w">\1',body)
    write('fines',"NBA Fines and Suspensions Tracker | Gar's Front Office","NBA fines and suspensions with date, amount, games and reason, including the Clippers and Bucks salary cap cases.",body,h1='Fines and suspensions',kicker='Trades',intro='League discipline since February 2025. Technical foul fines are automatic and are not listed.',src='NBA announcements and Hoops Rumors',pr=.6)
