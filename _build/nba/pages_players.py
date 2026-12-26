"""A page for every player, the player index, rankings, GM ratings, bios, colleges, countries, jersey numbers, compare tool data."""
from site_ import *
from collections import defaultdict,Counter
import pages_league as PLG, pages_fa as PFA
POS=lambda p: p.get('npos') or p.get('pos') or '-'
PN={'G':'Guard','F':'Forward','C':'Center','G-F':'Guard-forward','F-G':'Forward-guard','F-C':'Forward-center','C-F':'Center-forward'}
# displayed ratings read out of the NBA GM game itself (facts/gm_ovr.json, refreshed with gm_ovr.py)
RAT={K(n):v for n,v in facts('gm_ovr').items()}
CN={'UNC':'North Carolina','North Carolina State':'NC State','Louisiana State':'LSU','Southern California':'USC','Connecticut':'UConn','Brigham Young':'BYU','Southern Methodist':'SMU','Virginia Commonwealth':'VCU','Mississippi':'Ole Miss','Pitt':'Pittsburgh','Illinois-Urbana-Champaign':'Illinois','Arkansas-Little Rock':'Little Rock','California-Santa Barbara':'UC Santa Barbara','Miami (FL)':'Miami','Loyola-Maryland':'Loyola Maryland','Loyola (MD)':'Loyola Maryland','St. Joseph\'s (PA)':"Saint Joseph's",'St. Louis':'Saint Louis',"St. Mary's":"Saint Mary's",'Central Florida':'UCF','Lewis (IL)':'Lewis','University of the Pacific':'Pacific','Iona College':'Iona','Siena College':'Siena','Wagner College':'Wagner','Texas A&amp;M':'Texas A&M','University of California Riverside':'UC Riverside','Colorado-Colorado Springs':'UCCS'}
def cn(x):
    x=x.strip(); x=CN.get(x,x); x=re.sub(r'^University of ','',x); x=re.sub(r' University$','',x); return CN.get(x,x)
HIST={K(n):v for n,v in facts('college_history').items()}
def schools(p):
    """Every college a player suited up for, oldest first."""
    if p.get('colleges'): l=p['colleges'].replace('University of California, Riverside','University of California Riverside').split(', ')
    elif p['k'] in HIST: l=HIST[p['k']]
    else: l=[p['school']] if p.get('school') and cn(p['school']) in REAL else []
    return list(dict.fromkeys(cn(x) for x in l if x.strip()))
REAL=set()
REAL={c for p in PL.values() if p.get('colleges') or p['k'] in HIST for c in schools(p)}|{'Eastern Kentucky','George Washington','South Florida','Pittsburgh','Kentucky','Miami'}
def college(p):
    l=schools(p)
    if l: return l[-1]
    s=re.sub(r' \(.*\)$','',(p.get('school') or '').strip()); s={'Tarik Biberovic':'Fenerbahce','Karim Lopez':'New Zealand Breakers'}.get(p['name'],s); s={'Spain':'Real Madrid','Valencia, Spain':'Valencia','Serbia':'Mega Basket','Washington Wizards':'Perth Wildcats','NBA G League Ignite':'G League Ignite'}.get(s,s)
    return s if s and s!='None' else None
def country(p):
    c=p.get('country') or ''; return {'United States':'USA'}.get(c,c)
def build():
    std=[p for p in PL.values() if p.get('c')]; srank={p['k']:i+1 for i,p in enumerate(sorted(std,key=lambda p:-sal(p)))}
    prank={}
    for g in 'GFC':
        for i,p in enumerate(sorted([p for p in std if p['pos']==g],key=lambda p:-sal(p))): prank[p['k']]=i+1
    lost={r[0]:r for r in LG['lost']}; inj={i['k']:i for i in LG['inj']}
    for p in PL.values(): player(p,srank,prank,lost,inj)
    # index
    begin('players'); rows=[]
    for p in sorted(PL.values(),key=lambda p:p['name'].split()[-1] if p['name'].split()[-1] not in('Jr.','III','II','IV','Sr.') else p['name'].split()[-2]):
        d=p.get('draft'); rows.append([pl(p['k']),tl(p['team']),p.get('num') or '-',POS(p),p.get('age'),(p.get('ht') or '-',int(p['ht'].split('-')[0])*12+int(p['ht'].split('-')[1]) if p.get('ht') else 0),p.get('wt'),p.get('exp') if p.get('exp') else 'R',college(p) or country(p) or '-',(f"{d[0]}, No. {d[2]}",d[0]*100+100-d[2]) if d else ('Undrafted',0),sal(p) or 678882,(p.get('gfo') or {}).get('r')])
    write('players',"NBA Players 2026-27: Every Player's Contract and Stats | Gar's Front Office","Every NBA player in 2026-27 with team, position, age, height, college, draft pick, salary and rating.",table([('Player','h'),('Team','h'),('No.','n'),('Pos','t'),('Age','n'),('Ht','n'),('Wt','n'),('Exp','n'),('From','t'),('Drafted','n'),('2026-27','m'),('GFO','n','GFO rating, 50 is average')],rows,'pl',search='Find a player',filters=[(1,'Any team'),(3,'Any position',['G','F','C','G-F','F-G','F-C','C-F'])],limit=150),h1='NBA players',kicker='2026-27 season',intro=f'All {len(PL)} players on a roster today. Each name opens a page with contract, earnings, stats and game log.',src='NBA.com, ESPN and Basketball Reference data',pr=.8,stats=True,wide=True)
    # rankings
    begin('rankings'); r=sorted([p for p in PL.values() if p.get('gfo',{}).get('rk')],key=lambda p:p['gfo']['rk']); rows=[[pl(p['k']),tl(p['team']),POS(p),p['age'],p['gfo']['r'],sgn(p['gfo']['rate']),sgn(p['gfo']['o']),sgn(p['gfo']['d']),p['gfo']['war'],num(p['st']['pts']),num(p['st']['reb']),num(p['st']['ast']),pc(p['st']['ts']),f"{p['tot']['min']:,}"] for p in r]
    body=table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('GFO rating','n','50 is an average player'),('Per 100','n','Points added per 100 possessions'),('Offense','n'),('Defense','n'),('Wins added','n','82-game pace, over a replacement player'),('Pts','n'),('Reb','n'),('Ast','n'),('TS%','n'),('Min','n')],rows,'rk',rank=True,search='Find a player',filters=[(2,'Any position',['G','F','C','G-F','F-G','F-C','C-F']),(1,'Any team')],limit=100,note='At least 350 minutes.')
    body+='<div class="grid3">'+''.join(f'<section><h3>Top {n.lower()}</h3>'+table([('Player','h'),('Team','h'),('GFO','n')],[[pl(p['k']),tl(p['team']),p['gfo']['r']] for p in [p for p in r if p['pos']==g][:10]],'t'+g,rank=True,csv=False,cls='nosort')+'</section>' for g,n in(('G','Guards'),('F','Forwards'),('C','Centers')))+'</div>'
    body+='<div class="ntext"><h2>How it works</h2><p>The GFO rating measures how much a player helps his team per possession this season. It blends two public kinds of numbers.</p><ul><li><b>Adjusted plus-minus (55 percent).</b> What happens to the score when he is on the floor, after accounting for the other nine players. This part leans on prior seasons when the sample is small.</li><li><b>Box plus-minus (45 percent).</b> What his box score says about his impact.</li></ul><p>Players with fewer minutes are pulled toward a below-average starting point until they prove otherwise. The result is scaled so 50 is an average player and every point of rating is worth a fifth of a point per 100 possessions. Wins added multiplies the rate by playing time.</p><p>It is a measure of this season, not a list of who I would build a team around. Role players on good teams do well here. Stars on bad teams or coming back from injury do worse.</p></div>'
    write('rankings',"NBA Player Rankings 2026-27: GFO Rating | Gar's Front Office","NBA players ranked by GFO rating, a blend of adjusted plus-minus and box plus-minus, with offense, defense and wins added.",body,h1='NBA player rankings',kicker='GFO rating',intro='Who has helped his team the most this season, by the numbers.',src='sportsdataverse impact data. The blend is ours',pr=.8,stats=True,wide=True)
    # GM ratings
    begin('gm-ratings'); q=sorted([(RAT[k],p) for k,p in PL.items() if k in RAT],key=lambda x:(-x[0],-(sal(x[1]) or 0))); rows=[[pl(p['k']),tl(p['team']),POS(p),p.get('age'),v,(p.get('gfo') or {}).get('r'),sal(p) or 678882] for v,p in q]
    tm=[[tl(a)+' '+tn(a,1),num(sum(sorted([RAT[k] for k,p in PL.items() if p['team']==a and k in RAT],reverse=True)[:8])/8),pl(max((k for k,p in PL.items() if p['team']==a and k in RAT),key=lambda k:RAT[k])),max(RAT[k] for k,p in PL.items() if p['team']==a and k in RAT)] for a in TEAMS]; tm.sort(key=lambda r:-float(r[1]))
    body='<p class="nnote">These are the overall ratings my <a href="'+CUR.up+'nba-gm/">NBA GM</a> game uses for every real player. They blend past seasons with 2026-27 production and top out at 99.</p>'+table([('Player','h'),('Team','h'),('Pos','t'),('Age','n'),('Overall','n'),('GFO rating','n'),('2026-27','m')],rows,'gm',rank=True,search='Find a player',filters=[(1,'Any team'),(2,'Any position',['G','F','C','G-F','F-G','F-C','C-F'])],limit=100)+'<div class="nsec"><h2>Teams, best eight players</h2></div>'+table([('Team','h'),('Average','n'),('Best player','h'),('Overall','n')],tm,'gt',rank=True)
    write('gm-ratings',"NBA GM Player Ratings 2026-27 | Gar's Front Office","Overall ratings for every NBA player in the NBA GM game, by player and team.",body,h1='NBA GM ratings',kicker='Player ratings',intro='Overall ratings for every player in my NBA GM game.',src='NBA GM ratings file, blended with ESPN production',pr=.5)
    # bios
    begin('bios'); ht=lambda p:int(p['ht'].split('-')[0])*12+int(p['ht'].split('-')[1]) if p.get('ht') else None; H=[p for p in PL.values() if ht(p)]; A=[p for p in PL.values() if p.get('dob')]
    L=lambda t,ps,f: f'<section><h3>{t}</h3>'+table([('Player','h'),('Team','h'),('','n')],[[pl(p['k']),tl(p['team']),f(p)] for p in ps],slug(t),rank=True,csv=False,cls='nosort')+'</section>'
    body='<div class="grid3">'+L('Oldest',sorted(A,key=lambda p:p['dob'])[:15],lambda p:(f"{p['age']}",p['age']))+L('Youngest',sorted(A,key=lambda p:p['dob'],reverse=True)[:15],lambda p:(f"{p['age']}",p['age']))+L('Tallest',sorted(H,key=lambda p:-ht(p))[:15],lambda p:(p['ht'],ht(p)))+L('Shortest',sorted(H,key=ht)[:15],lambda p:(p['ht'],ht(p)))+L('Heaviest',sorted([p for p in H if p.get('wt')],key=lambda p:-p['wt'])[:15],lambda p:p['wt'])+L('Most experience',sorted(PL.values(),key=lambda p:-(p.get('exp') or 0))[:15],lambda p:p.get('exp'))+'</div>'
    rows=[]
    for a in TEAMS:
        q=[p for p in H if p['team']==a and p.get('tot')]; mn=sum(p['tot']['min'] for p in q); w=lambda f: sum(f(p)*p['tot']['min'] for p in q if f(p) is not None)/mn; h=w(ht); rows.append([tl(a)+' '+tn(a,1),(f"{w(lambda p:p.get('age') or 26):.1f}",w(lambda p:p.get('age') or 26)),(f"{int(h//12)}-{h%12:.1f}",h),num(w(lambda p:p.get('wt') or 215),0),(f"{w(lambda p:p.get('exp') or 0):.1f}",w(lambda p:p.get('exp') or 0)),sum(1 for p in PL.values() if p['team']==a and not p.get('exp'))])
    rows.sort(key=lambda r:r[1][1]); body+='<div class="nsec"><h2>Teams by age and size</h2></div>'+table([('Team','h'),('Average age','n'),('Average height','n'),('Average weight','n'),('Average experience','n'),('Rookies','n')],rows,'tb',rank=True,note='Weighted by minutes played, youngest first.')
    write('bios',"Oldest, Youngest, Tallest and Shortest NBA Players 2026-27 | Gar's Front Office","The oldest, youngest, tallest, shortest and heaviest NBA players, plus every team's average age and height.",body,h1='Ages, heights and weights',kicker='Players',src='NBA.com and ESPN',pr=.4,stats=True)
    # colleges, countries
    for path,f,h1,col,t,ds in (('colleges',college,'NBA players by college','College',"NBA Players by College 2026-27 | Gar's Front Office","Which colleges have the most NBA players in 2026-27, with salaries and names."),('countries',country,'NBA players by country','Country',"NBA Players by Country 2026-27 | Gar's Front Office","Every country with an NBA player in 2026-27, with names and salaries.")):
        begin(path); g=defaultdict(list)
        for p in PL.values():
            for v in (schools(p) if path=='colleges' else [f(p)]):
                if v: g[v].append(p)
        rows=[[esc(c),len(v),', '.join(pl(p['k']) for p in sorted(v,key=lambda p:-(sal(p) or 0))),sum(sal(p) or 678882 for p in v),(f"{sum((p.get('gfo') or {}).get('war') or 0 for p in v):.1f}",sum((p.get('gfo') or {}).get('war') or 0 for p in v))] for c,v in sorted(g.items(),key=lambda x:(-len(x[1]),-sum(sal(p) or 0 for p in x[1])))]
        body=tiles([(('Colleges' if path=='colleges' else 'Countries')+' represented',len(rows)),('Most players',rows[0][0],f'{rows[0][1]} players'),('Highest payroll',max(rows,key=lambda r:r[3])[0],mm(max(r[3] for r in rows)))])+re.sub(r'<td>(<a class="pn")',r'<td class="w">\1',table([(col,'h'),('Players','n'),('Who','h'),('2026-27 pay','m'),('Wins added','n','82-game pace')],rows,'cl',rank=True,search='Find a '+col.lower()+' or player'))
        if path=='colleges':
            n=[[pl(p['k']),tl(p['team']),esc(college(p) or '-'),esc(country(p) or '-'),sal(p) or 678882] for p in sorted((p for p in PL.values() if not schools(p)),key=lambda p:-(sal(p) or 0))]
            body+=f'<div class="nsec"><h2>No college</h2></div><p class="nnote">{len(n)} players came straight from a pro club, the G League Ignite, Overtime Elite or high school.</p>'+table([('Player','h'),('Team','h'),('Came from','t'),('Country','t'),('2026-27','m')],n,'nc',search='Find a player or club')
        write(path,t,ds,body,h1=h1,kicker='Players',intro=('Every player counts for every college he played for, so transfers show up more than once.' if path=='colleges' else 'Where today’s NBA players were born.'),src='NBA.com and ESPN',pr=.4,stats=True)
    begin('jerseys'); g=defaultdict(list)
    for p in PL.values():
        if p.get('num'): g[p['num']].append(p)
    rows=[[(n,int(n)+(-.5 if n=='00' else 0)),len(v),', '.join(pl(p['k'])+f' ({p["team"]})' for p in sorted(v,key=lambda p:-(sal(p) or 0)))] for n,v in sorted(g.items(),key=lambda x:(-len(x[1]),int(x[0])))]
    write('jerseys',"NBA Jersey Numbers 2026-27: Who Wears What | Gar's Front Office","Every NBA jersey number in use and who wears it.",re.sub(r'<td>(<a class="pn")',r'<td class="w">\1',table([('Number','n'),('Players','n'),('Who','h')],rows,'jn',search='Find a player')),h1='Jersey numbers',kicker='Players',intro='Most popular numbers first.',src='NBA.com and ESPN',pr=.3)
    data()
def player(p,srank,prank,lost,inj):
    path='players/'+p['slug']; begin(path); a=p['team']; c=p.get('c'); d=deal(p) if c else {}; st=p.get('st'); s=p.get('sal') or []; e=sum(r[2] for r in s if r[0]<=2026); now=sal(p) or 678882; g=p.get('gfo')
    pos=PN.get(POS(p),POS(p)); ds=[pos,p.get('ht') and p['ht'].replace('-','\'')+'"' or '',f"{p['wt']} lbs" if p.get('wt') else '',f"Age {p['age']}" if p.get('age') else '']
    o=f'<header class="thd" style="--tc:{TEAMS[a][2]}"><a class="ab" style="color:#fff" href="{CUR.nba("teams/"+a.lower()+"/")}">{a}</a><h1>{esc(p["name"])}</h1><p>{", ".join(x for x in ds if x)}. {tn(a)}{", No. "+p["num"] if p.get("num") else ""}.</p></header>'
    ti=[('2026-27 salary',mm(now),(f'{PLG.ordn(srank[p["k"]])} in the league, {PLG.ordn(prank[p["k"]])} among {({"G":"guards","F":"forwards","C":"centers"})[p["pos"]]}' if c else 'Two-way contract'))]
    if c: ti+=[('Contract',f"{d['n']} yr, {mm(d['tot'])}" if d.get('tot') else f"{d['n']} yr",d['type']),('Free agent',f"{c['fa'][0]}",{'UFA':'Unrestricted','RFA':'Restricted'}[c['fa'][1]]+(', '+OPTN[d['opt'][0][1]].lower()+' in '+sea(d['opt'][0][0]) if d.get('opt') else ''))]
    ti+=[('Career earnings',mm(e+now),'With this season')]
    if g: ti+=[('GFO rating',g['r'],(f"{PLG.ordn(g['rk'])} of {VAL['n']}" if g.get('rk') else 'Small sample'))]
    if st: ti+=[('Per game',f"{num(st['pts'])} / {num(st['reb'])} / {num(st['ast'])}",'Points, rebounds, assists')]
    o+=tiles(ti)
    if p['k'] in inj:
        i=inj[p['k']]; o+=f'<p class="bad"><b>{i["st"]}</b> {esc(i["part"])}{". Expected back around "+dfmt(i["ret"],False) if i["ret"] else ""}.</p>'
    # contract
    o+='<div class="gridm"><section><div class="nsec"><h2>Contract</h2><a href="'+CUR.nba("teams/"+a.lower()+"/cap/")+'">Team cap sheet</a></div>'
    if c:
        o+='<div class="ntw"><table class="nt nosort"><thead><tr><th>Season</th><th class="n">Age</th><th class="n">Salary</th><th class="n">Share of cap</th><th>Status</th></tr></thead><tbody>'
        h={r[0]:r for r in s}
        if d['s']<2027:
            for y in range(d['s'],2027):
                if y in h: o+=f'<tr class="sub"><td>{sea(y)}</td><td class="n">{p["age"]-(2027-y) if p.get("age") else "-"}</td><td class="n">{money(h[y][2])}</td><td class="n">{100*h[y][2]/CAPS[y]["cap"]:.1f}%</td><td>Paid by {h[y][1] or a}</td></tr>'
        for z in c['y']: o+=f'<tr><td>{sea(z[0])}</td><td class="n">{p["age"]+(z[0]-2027) if p.get("age") else "-"}</td><td class="n"><span class="{z[2]}">{money(z[1])}</span></td><td class="n">{100*z[1]/CAPS[z[0]]["cap"]:.1f}%</td><td>{OPTN.get(z[2],"This season" if z[0]==2027 else "Under contract")}</td></tr>'
        o+=f'<tr class="tot"><td>{c["fa"][0]}</td><td></td><td class="n"></td><td></td><td>{ {"UFA":"Unrestricted","RFA":"Restricted"}[c["fa"][1]]} free agent</td></tr></tbody></table></div>'
        nt=[]
        x=d['next']
        if x: nt.append(f"{x['t']} starts in {sea(x['s'])}"+(f": {x['n']} years, {mm(x['tot'])}" if x.get('tot') else ''))
        if c.get('gtd'): nt.append(f"{money(c['gtd'])} still guaranteed")
        if c.get('kick'): nt.append(f"{c['kick']} trade kicker")
        if c.get('kick2'): nt.append(f"trade kicker of {c['kick2']} once his next deal starts")
        if c.get('veto'): nt.append('can block a trade ('+c['veto'][0].lower()+c['veto'][1:]+')')
        if c.get('ng'): nt.append('salary not fully guaranteed until January 10')
        if c.get('restr') and c['restr'][0]>DB['asof']: nt.append(('cannot be traded before '+dfmt(c['restr'][0]) if c['restr'][0]!='season' else 'cannot be traded this season') if not c['restr'][2] else 'cannot be combined with other players in a trade yet')
        if c.get('note'): nt.append(c['note'].rstrip('.'))
        if nt: o+='<p class="nnote">'+'. '.join(n[0].upper()+n[1:] for n in nt)+'.</p>'
    else: o+='<p>On a two-way contract worth $678,882. He can be active for up to 50 NBA games and does not count against the cap.</p>'
    dd=[x for x in DEAD if x['k']==p['k']]
    if dd: o+='<p class="nnote">'+' '.join(f'{TNAME(x["team"])} still carries {money(x["y"][0][1])} for him this season.' for x in dd)+'</p>'
    if c: o+=f'<p class="nnote">Model price on the open market in 2027: <b>{mm(p["prj"]["price"])}</b> a year.{(" His production this season is worth "+mm(g["worth"])+" at the going rate, "+mm(abs(g["sur"]))+(" more" if g["sur"]>=0 else " less")+" than he is paid.") if g and "worth" in g and g["min"]>=200 else ""} <a href="{CUR.nba("contracts/value/")}">How values work</a>.</p>'
    o+='</section><section><div class="nsec"><h2>Profile</h2></div><dl class="dl">'
    dr=p.get('draft'); fx=[('Team',tn(a)),('Position',pos),('Born',(dfmt(p['dob']) if p.get('dob') else '')+(f"<br>{esc(p['born'])}{', '+esc(country(p)) if country(p) and country(p)!='USA' else ''}" if p.get('born') else '')),('College' if len(schools(p))<2 else 'Colleges',esc(', '.join(schools(p)))),('Before the NBA','' if schools(p) else esc(college(p) or '')),('Drafted',(f'<a href="{CUR.nba("draft/" if dr[0]==2026 else f"draft/history/{dr[0]}/")}">{dr[0]}</a>, round {dr[1]}, No. {dr[2]}' if dr else 'Undrafted')),('Experience',('Rookie' if not p.get('exp') else f"{p['exp']} years")),('Joined team',esc(p.get('acq') or '')),('NBA GM overall',RAT.get(p['k'],'')),('Injury absences',f"{lost[p['k']][2]} game{'s' if lost[p['k']][2]!=1 else ''} this season" if p['k'] in lost else '')]
    o+=''.join(f'<dt>{k}</dt><dd>{v}</dd>' for k,v in fx if v not in('',None))+'</dl>'
    if p.get('aw'):
        w=Counter(x[0] for x in p['aw']); o+='<h3>Honors</h3><p style="font-size:14.5px;margin:0">'+'<br>'.join(f"{n}x {k}" if n>1 else f"{k} ({[x[1] for x in p['aw'] if x[0]==k][0]})" for k,n in sorted(w.items(),key=lambda x:({'MVP':0,'Finals MVP':1,'All-NBA 1st Team':2,'All-NBA 2nd Team':3,'All-NBA 3rd Team':4,'All-Star':5}.get(x[0],9),-x[1])))+'</p>'
    o+=f'<p style="margin-top:14px"><a class="nbtn" href="{CUR.nba("compare/?p="+p["slug"])}">Compare</a> <a class="nbtn" href="{CUR.nba("trade-machine/?p="+p["slug"])}">Trade him</a></p></section></div>'
    # season
    if st:
        i=p.get('imp') or {}; o+='<div class="nsec"><h2>2026-27 stats</h2><a href="'+CUR.nba('stats/')+'">All players</a></div>'+table([('G','n'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n'),('Stl','n'),('Blk','n'),('TO','n'),('FG%','n'),('3P%','n'),('FT%','n'),('TS%','n'),('Usage','n'),('Net','n'),('BPM','n'),('RAPM','n'),('Wins added','n')],[[st['gp'],num(st['min']),num(st['pts']),num(st['reb']),num(st['ast']),num(st['stl']),num(st['blk']),num(st['tov']),pc(st['fg']),pc(st['tp']),pc(st['ft']),pc(st['ts']),pc(st['usg']),sgn(st['net']),sgn(i.get('bpm')),sgn(i.get('rapm')),num(g['war']) if g else '-']],'ts',csv=False,cls='nosort')
    # career
    if p.get('car') or st:
        rows=[[(sea(r[0]),r[0]),esc(r[1]),r[2],num(r[3]),num(r[4]),num(r[5]),num(r[6]),num(r[7]),num(r[8]),pc(r[9]),pc(r[10]),pc(r[11]),pc(r[12]),num(r[13]),sgn(r[14]),num(r[15])] for r in p.get('car',[])]
        if st: rows.append([(sea(2027),2027),a,st['gp'],num(st['min']),num(st['pts']),num(st['reb']),num(st['ast']),num(st['stl']),num(st['blk']),pc(st['fg']),pc(st['tp']),pc(st['ft']),pc(st['ts']),'-',sgn((p.get('imp') or {}).get('bpm')),'-'])
        if len(rows)>1 or not st: o+='<div class="nsec"><h2>Career</h2></div>'+table([('Season','n'),('Team','t'),('G','n'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n'),('Stl','n'),('Blk','n'),('FG%','n'),('3P%','n'),('FT%','n'),('TS%','n'),('WS','n','Win shares'),('BPM','n'),('VORP','n')],rows,'cr')
    # game log
    if p.get('log'):
        rows=[[(dfmt(r[0],False),r[0]),f'{"at" if r[1]=="@" else "vs."} {r[2]}',r[3],r[4],r[5],r[6],r[7],r[8],r[9],r[10],f'{r[11]}-{r[12]}',f'{r[13]}-{r[14]}',f'{r[15]}-{r[16]}',f'{r[17]:+d}'] for r in reversed(p['log'])]
        o+='<div class="nsec"><h2>Game log</h2></div>'+table([('Date','n'),('Opponent','t'),('','t'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n'),('Stl','n'),('Blk','n'),('TO','n'),('FG','t'),('3P','t'),('FT','t'),('+/-','n')],rows,'gl',limit=10,csv=False)
    # earnings
    if len(s)>1 or c:
        m=[(r[0],r[2],r[1],0) for r in s if r[0]<=2026]+([(z[0],z[1],a,1) for z in c['y']] if c else []); mx=max(x[1] for x in m) or 1; w=max(420,len(m)*46); 
        o+=f'<div class="nsec"><h2>Earnings by season</h2><a href="{CUR.nba("contracts/earnings/")}">Career leaders</a></div><figure class="cht" style="max-width:{min(1180,w*1.5):.0f}px"><svg viewBox="0 0 {w} 170" role="img" aria-label="Salary by season">'+''.join(f'<rect x="{i*w/len(m)+4:.1f}" y="{150-125*x[1]/mx:.1f}" width="{w/len(m)-8:.1f}" height="{125*x[1]/mx:.1f}" fill="{"var(--brand-grey)" if x[0]<2027 else "var(--brand-red)" if x[0]==2027 else "var(--fg)"}"{" opacity=.55" if x[0]>2027 else ""}/><text x="{(i+.5)*w/len(m):.1f}" y="{145-125*x[1]/mx:.1f}" text-anchor="middle" style="font-size:9.5px">{mm(x[1])}</text><text x="{(i+.5)*w/len(m):.1f}" y="164" text-anchor="middle" style="font-size:9.5px">{sea(x[0])[2:]}</text>' for i,x in enumerate(m))+f'</svg></figure><p class="nnote">{money(e)} through 2025-26'+(f', {money(now)} this season' )+(f', {money(sum(z[1] for z in c["y"][1:]))} still to come' if c and len(c['y'])>1 else '')+'.</p>'
    o+=rumorbox(k=p['k'],n=5)
    if p.get('espn'): o+=f'<section><div class="nsec"><h2>News</h2></div><ul class="feed" data-live="pnews" data-id="{p["espn"]}"><li class="empty">Loading.</li></ul></section>'
    ct=f"{d['n']}-year, {mm(d['tot'])} contract" if d.get('tot') else 'contract' if c else 'two-way contract'
    write(path,f"{p['name']} Contract, Salary, Stats and Career Earnings | Gar's Front Office",f"{p['name']} ({TNAME(a)}): {ct}, 2026-27 salary, free agency year, career earnings, stats and game log.",o,src='Basketball Reference, ESPN, NBA.com and Hoops Rumors data',pr=.5,stats=True,idx=p['name'])
def data():
    os.makedirs(OUT+'data',exist_ok=True); o=[]
    for p in sorted(PL.values(),key=lambda p:-(sal(p) or 0)):
        s=p.get('st') or {}; g=p.get('gfo') or {}; c=p.get('c'); d=deal(p) if c else {}
        o.append({'s':p['slug'],'n':p['name'],'t':p['team'],'p':POS(p),'a':p.get('age'),'h':p.get('ht'),'x':p.get('exp'),'sal':sal(p) or 678882,'ct':f"{d['n']} yr, {mm(d['tot'])}" if d.get('tot') else ('Two-way' if not c else f"{d['n']} yr"),'fa':f"{c['fa'][0]} {c['fa'][1]}" if c else '-','pr':p['prj']['price'],'g':g.get('r'),'w':g.get('war'),'o':g.get('o'),'d':g.get('d'),'st':[s.get(k) for k in('gp','min','pts','reb','ast','stl','blk','tov','fg','tpm','tp','ft','ts','usg','net')] if s else None,'e':sum(r[2] for r in (p.get('sal') or []) if r[0]<=2026)+(sal(p) or 678882)})
    json.dump(o,open(OUT+'data/players.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    # compare page
    begin('compare'); body='''<div class="frow" id="cmp-pick"></div><div id="cmp"><p class="empty">Pick two to four players.</p></div>
<script>
document.addEventListener("nba-ready",async()=>{const{esc,chip,BASE}=NBA;const D=await fetch(BASE+"data/players.json?v=1").then(r=>r.json()),by=Object.fromEntries(D.map(p=>[p.s,p]));
const box=document.getElementById("cmp-pick"),out=document.getElementById("cmp");let sel=(new URLSearchParams(location.search).get("p")||"").split(",").filter(s=>by[s]).slice(0,4);
const dl=document.createElement("datalist");dl.id="pls";dl.innerHTML=D.map(p=>`<option value="${esc(p.n)}">${p.t}</option>`).join("");document.body.appendChild(dl);
const M=v=>v==null?"-":v>=1e6?"$"+(v/1e6).toFixed(1)+"M":"$"+Math.round(v/1e3)+"K",N=(v,n=1)=>v==null?"-":(+v).toFixed(n),P=v=>v==null?"-":(100*v).toFixed(1),S=v=>v==null?"-":(v>0?"+":"")+(+v).toFixed(1);
const R=[["Team",p=>chip(p.t)],["Position",p=>p.p],["Age",p=>p.a,-1],["Height",p=>p.h||"-"],["Experience",p=>p.x||"Rookie"],["#","Contract"],["2026-27 salary",p=>M(p.sal),0,p=>p.sal],["Contract",p=>p.ct],["Free agent",p=>p.fa],["Career earnings",p=>M(p.e),0,p=>p.e],["Model price",p=>M(p.pr),1,p=>p.pr],["#","Impact"],["GFO rating",p=>p.g??"-",1,p=>p.g],["Wins added",p=>N(p.w),1,p=>p.w],["Offense per 100",p=>S(p.o),1,p=>p.o],["Defense per 100",p=>S(p.d),1,p=>p.d],["Net rating on court",p=>S(p.st&&p.st[14]),1,p=>p.st&&p.st[14]],["#","Per game"],...[["Games",0,0],["Minutes",1,1],["Points",2,1],["Rebounds",3,1],["Assists",4,1],["Steals",5,1],["Blocks",6,1],["Turnovers",7,1,-1]].map(([n,i,d,s])=>[n,p=>N(p.st&&p.st[i],d),s||1,p=>p.st&&p.st[i]]),["#","Shooting"],...[["FG%",8],["3PM",9,1],["3P%",10],["FT%",11],["True shooting",12],["Usage",13]].map(([n,i,r])=>[n,p=>r?N(p.st&&p.st[i]):P(p.st&&p.st[i]),n==="Usage"?0:1,p=>p.st&&p.st[i]])];
const draw=()=>{history.replaceState(null,"",sel.length?"?p="+sel.join(","):location.pathname);
box.innerHTML=[0,1,2,3].map(i=>`<label class="fld">Player ${i+1}<input list="pls" data-i="${i}" value="${sel[i]?esc(by[sel[i]].n):""}" placeholder="Type a name"></label>`).join("");
box.querySelectorAll("input").forEach(x=>x.onchange=()=>{const i=+x.dataset.i,p=D.find(p=>p.n.toLowerCase()===x.value.trim().toLowerCase());if(p)sel[i]=p.s;else if(!x.value.trim())sel.splice(i,1);sel=[...new Set(sel.filter(Boolean))];draw()});
const Q=sel.map(s=>by[s]);if(!Q.length){out.innerHTML='<p class="empty">Pick two to four players.</p>';return}
out.innerHTML=`<div class="ntw"><table class="nt nosort"><thead><tr><th></th>${Q.map(p=>`<th class="n"><a class="pn" href="${BASE}players/${p.s}/" style="font-size:15px">${esc(p.n)}</a></th>`).join("")}</tr></thead><tbody>`+R.map(r=>{if(r[0]==="#")return`<tr class="sep"><td colspan="${Q.length+1}">${r[1]}</td></tr>`;let b=null;if(r[3]&&r[2]&&Q.length>1){const v=Q.map(r[3]).map(x=>x==null?-Infinity*r[2]:x);b=r[2]>0?Math.max(...v):Math.min(...v)}return`<tr><td>${r[0]}</td>${Q.map(p=>`<td class="n">${b!=null&&r[3](p)===b?`<b class="pos">${r[1](p)}</b>`:r[1](p)}</td>`).join("")}</tr>`}).join("")+"</tbody></table></div>"};draw()});
</script>'''
    write('compare',"Compare NBA Players: Stats, Contracts and Impact | Gar's Front Office","Compare up to four NBA players side by side: salary, contract, stats, shooting and impact.",body,h1='Compare players',kicker='Tools',intro='Put up to four players side by side. The link updates so you can share it.',src='NBA.com, ESPN and Basketball Reference data',pr=.6,stats=True)
