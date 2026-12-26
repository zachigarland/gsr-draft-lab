"""Team hubs (six pages each), team index, depth charts, front offices, coaches, owners, arenas, expansion."""
from site_ import *
import pandas as pd
from collections import defaultdict,Counter
import pages_league as PLG, pages_fa as PFA
SS='NBA.com, ESPN, Basketball Reference and Hoops Rumors data'
POS=lambda p: p.get('npos') or p.get('pos') or '-'
FR={'ATL':['ATL','STL','MLH','TRI'],'BOS':['BOS'],'BKN':['BRK','NJN','NYN'],'CHA':['CHO','CHA','CHH'],'CHI':['CHI'],'CLE':['CLE'],'DAL':['DAL'],'DEN':['DEN'],'DET':['DET','FTW'],'GSW':['GSW','SFW','PHW'],'HOU':['HOU','SDR'],'IND':['IND'],'LAC':['LAC','SDC','BUF'],'LAL':['LAL','MNL'],'MEM':['MEM','VAN'],'MIA':['MIA'],'MIL':['MIL'],'MIN':['MIN'],'NOP':['NOP','NOH','NOK'],'NYK':['NYK'],'OKC':['OKC','SEA'],'ORL':['ORL'],'PHI':['PHI','SYR'],'PHX':['PHO'],'POR':['POR'],'SAC':['SAC','KCK','KCO','CIN','ROC'],'SAS':['SAS'],'TOR':['TOR'],'UTA':['UTA','NOJ'],'WAS':['WAS','WSB','CAP','BAL','CHZ','CHP']}
F2A={c:a for a,v in FR.items() for c in v}
PK=json.load(open(W+'/picks.json')); FO=facts('front_office'); CO={x['team']:x for x in facts('coaches')}; OW={x['team']:x for x in facts('owners')}; AR={x['team']:x for x in facts('arenas')}; GLG={x['nba']:x for x in facts('gleague') if x['nba']}
CH=defaultdict(list)
NOWNAME={'Philadelphia Warriors':'GSW','San Francisco Warriors':'GSW','Minneapolis Lakers':'LAL','Syracuse Nationals':'PHI','Rochester Royals':'SAC','St. Louis Hawks':'ATL','Seattle SuperSonics':'OKC','Washington Bullets':'WAS'}
for c in facts('champions'):
    a=NOWNAME.get(c['champion']) or next((k for k in TEAMS if TNAME(k)==c['champion']),None)
    if a: CH[a].append(c['year'])
def picks_for(a):
    o=[]
    for y in range(2027,2034):
        for r,n in(('r1','1st'),('r2','2nd')):
            for p in PK[str(y)][r]:
                if p['owner']==a: o.append((y,n,p['orig'],p.get('pick'),p['note'],p.get('swap')))
    return o
def owed(a):
    return [(y,n,p['owner'],p['note']) for y in range(2027,2034) for r,n in(('r1','1st'),('r2','2nd')) for p in PK[str(y)][r] if p['orig']==a and p['owner']!=a]
def T(a,cur):
    b='teams/'+a.lower()+'/'; return tabs([('Overview',CUR.nba(b)),('Salaries',CUR.nba(b+'cap/')),('Stats',CUR.nba(b+'stats/')),('Schedule',CUR.nba(b+'schedule/')),('Draft picks',CUR.nba(b+'picks/')),('History',CUR.nba(b+'history/')),('Draft needs',CUR.up+'teams/'+a.lower()+'/')],cur)
def head(a,sub):
    t=TM[a]; return f'<header class="thd" style="--tc:{TEAMS[a][2]}"><span class="ab">{a}</span><h1>{TNAME(a)}{" "+sub if sub else ""}</h1><p>{t["w"]}-{t["l"]}, {PLG.ordn(t["seed"])} in the {TEAMS[a][3]}. Coach {CO[a]["name"]}. {"Run by "+FO[a]["head"]+"." if FO[a]["head"]!="Vacant" else "Head of basketball operations: vacant."}</p></header>'
def loc(a,h): return 'vs. ' if h else 'at '
def build():
    TS=pd.read_csv(BBD+'Team_Summaries.csv'); H=defaultdict(list)
    for r in TS[TS.season<2027].itertuples():
        a=F2A.get(r.abbreviation)
        if r.abbreviation=='CHA' and r.season<2005: a='CHA'
        if a and r.lg in('NBA','BAA','ABA') and r.w==r.w: H[a].append(r)
    tot=pd.read_csv(BBD+'Player_Totals.csv',low_memory=False); tot=tot[(tot.season<2027)&tot.lg.isin(['NBA','BAA'])&~tot.team.astype(str).str.match(r'\dTM|TOT')]; tot['f']=tot.team.map(F2A); fl=tot.groupby(['f','player_id']).agg(n=('player','last'),pts=('pts','sum'),trb=('trb','sum'),ast=('ast','sum'),g=('g','sum')).reset_index(); bb={p['bb']:p for p in PL.values() if p.get('bb')}
    champ27=max(TEAMS,key=lambda a:PLG.SIM[a]['ti'])
    # index
    begin('teams'); rows=[]
    for a in sorted(TEAMS,key=TNAME):
        t=TM[a]; q=roster(a); ages=[p['age']*p['tot']['min'] for p in q if p.get('age') and p.get('tot')]; mn=sum(p['tot']['min'] for p in q if p.get('age') and p.get('tot'))
        rows.append([tl(a)+' '+tn(a),(f"{t['w']}-{t['l']}",t['pct']),TEAMS[a][3],sgn(t['net']),PAY[a],tag(*STAT(PAY[a])),num(sum(ages)/mn),FO[a]['head'],CO[a]['name'],(f"{100*PLG.SIM[a]['ti']:.0f}%" if PLG.SIM[a]['ti']>=.005 else '<1%',PLG.SIM[a]['ti'])])
    write('teams',"NBA Teams: Rosters, Salaries, Stats and Picks | Gar's Front Office","All 30 NBA teams with record, payroll, average age, front office and links to rosters, salaries, stats, schedules, draft picks and history.",table([('Team','h'),('Record','n'),('Conf','t'),('Net rating','n'),('Payroll','m'),('Status','h'),('Average age','n','Weighted by minutes'),('Runs basketball operations','t'),('Coach','t'),('Title odds','n')],rows,'tm',filters=[(2,'Both conferences')]),h1='NBA teams',kicker='2026-27 season',intro='Pick a team for its roster, cap sheet, stats, schedule, picks and history.',src=SS,pr=.8,stats=True,wide=True)
    for a in TEAMS: team(a,H[a],fl,bb)
    # depth charts
    begin('depth-charts'); body='<p class="nnote">Injured players stay on the chart. Depth is ESPN’s, last checked '+dfmt(LG['depthDate'])+'.</p>'
    for a in sorted(TEAMS,key=TNAME): body+=f'<div class="nsec" id="{a}"><h2>{tl(a)} {TNAME(a)}</h2><a href="{CUR.nba("teams/"+a.lower()+"/")}">Team page</a></div>'+depth(a)
    write('depth-charts',"NBA Depth Charts 2026-27: All 30 Teams | Gar's Front Office","Starters and backups at every position for all 30 NBA teams.",body,h1='NBA depth charts',kicker='2026-27 season',intro='Starters and backups at all five spots for every team.',src='ESPN',pr=.7)
    # front offices, coaches
    begin('front-offices'); rows=[[tl(a)+' '+tn(a,1),FO[a]['head'],FO[a]['since'],FO[a]['gm'],FO[a]['gmsince'],FO[a]['note'] or '-'] for a in sorted(TEAMS,key=TNAME)]
    write('front-offices',"NBA General Managers and Front Offices 2026-27 | Gar's Front Office","Who runs all 30 NBA front offices: head of basketball operations, general manager and when each was hired.",re.sub(r'<td>([^<]{45,})</td>',r'<td class="w">\1</td>',table([('Team','h'),('Head of basketball operations','t'),('Since','n'),('General manager','t'),('Since','n'),('Note','t')],rows,'fo',search='Find a name')),h1='Front offices',kicker='Teams',intro='Who makes the calls for each team.',src='team announcements, Wikipedia and Hoops Rumors',pr=.5)
    begin('coaches'); rows=[]
    for a in sorted(TEAMS,key=lambda a:-CO[a]['years']):
        c=CO[a]; t=TM[a]; y=int(c['since'][:4]); hh=[r for r in H[a] if r.season>y+1 or (r.season==y+1)]; asst=LG['coaches'].get(a,{}).get('asst',[])
        rows.append([esc(c['name']),tl(a)+' '+tn(a,1),(c['since'][:5]+c['since'][7:],y),c['years'],(f"{t['w']}-{t['l']}",t['pct']),', '.join(asst[:6])])
    nw=[r for r in rows if r[3]==1]
    write('coaches',"NBA Head Coaches 2026-27 by Tenure | Gar's Front Office","All 30 NBA head coaches ranked by time with their team, this season's record and assistants.",tiles([('Longest with one team','Erik Spoelstra','19th season in Miami'),('First year with their team',len(nw)),('Reigning Coach of the Year','Joe Mazzulla')])+re.sub(r'<td>([^<]{70,})</td>',r'<td class="w">\1</td>',table([('Coach','h'),('Team','h'),('First season','n'),('Season number','n'),('Record this season','n'),('Assistants','t')],rows,'co',rank=True,search='Find a coach')),h1='NBA head coaches',kicker='Teams',intro='Every head coach, longest tenure first.',src='NBA.com and Wikipedia',pr=.5,stats=True)
    # owners
    begin('ownership'); rows=[]
    for a in TEAMS:
        o=OW[a]; ow=re.sub(r'\s+',' ',o['owner']); rows.append([tl(a)+' '+tn(a,1),ow if len(ow)<110 else ow[:108].rsplit(',',1)[0],o['governor'],int(o['since']) if str(o['since']).isdigit() else o['since'],(f"${o['value']:.2f}B".replace('0B','B') if o['value'] else '-',o['value'])])
    rows.sort(key=lambda r:-(r[4][1] or 0)); s=sum(r[4][1] or 0 for r in rows)
    write('ownership',"NBA Team Owners and Franchise Values 2026 | Gar's Front Office","Who owns every NBA team, when they bought it and what Forbes says it is worth.",tiles([('Most valuable','Warriors',mm(11e9)),('Average value',mm(s/30*1e9)),('Newest owner','Tom Dundon','Trail Blazers, 2026'),('Expansion fee','$10.5B','Las Vegas, 2029-30')])+re.sub(r'<td>([^<]{45,})</td>',r'<td class="w">\1</td>',table([('Team','h'),('Owners','t'),('Governor','t'),('Since','n'),('Forbes value','n')],rows,'ow',rank=True,note='Steve Ballmer is suspended from Clippers business until September 2027. John Gibson is the interim governor.')),h1='Owners and team values',kicker='Teams',intro='Who owns each team and what it is worth.',src='Forbes values through Wikipedia, CBS News and ESPN',pr=.5)
    # arenas
    begin('arenas'); rows=[[tl(a)+' '+tn(a,1),AR[a]['arena'],AR[a]['city'],AR[a]['capacity'] and (f"{AR[a]['capacity']:,}",AR[a]['capacity']),int(re.sub(r'\D','',str(AR[a]['opened']))[:4])] for a in sorted(TEAMS,key=lambda a:-(AR[a]['capacity'] or 0))]
    fut=[r for r in facts('arenas_future')[1:] if len(r)>4]; body=table([('Team','h'),('Arena','t'),('City','t'),('Capacity','n'),('Opened','n')],rows,'ar',rank=True)
    if fut: body+='<div class="nsec"><h2>On the way</h2></div>'+table([('Arena','t'),('Team','t'),('Where','t'),('Capacity','t'),('Opening','t')],[[r[0],r[1],r[2],r[3] or '-',r[4] or '-'] for r in fut],'af',csv=False)
    write('arenas',"NBA Arenas by Capacity and Age | Gar's Front Office","All 30 NBA arenas with city, seating capacity and opening year, plus planned new buildings.",body,h1='NBA arenas',kicker='Teams',src='Wikipedia',pr=.3)
    # expansion
    begin('expansion'); body=tiles([('Las Vegas','Approved','December 22, 2026'),('Fee','$10.5B','Plus about $2.5B for an arena'),('First season','2029-30'),('Seattle','Next in line','Vote expected in early 2027')])
    body+='<div class="ntext"><h2>Where it stands</h2><p>The Board of Governors voted unanimously on December 22 to add a team in Las Vegas. It goes to a group led by Nancy and Bill Laurie, who used to own the St. Louis Blues. The team starts play in 2029-30 in a new arena.</p><p>Seattle is not done yet. Commissioner Adam Silver has said he is confident it will follow on the same schedule. The group led by Kraken owner Samantha Holloway has been bidding below the $8 billion the league wants.</p><h2>What it means for the other 30 teams</h2><ul><li>Each owner’s cut of the Las Vegas fee is about $350 million.</li><li>With two new teams in the West, one current West team has to move East. Memphis, Minnesota and New Orleans are the usual candidates.</li><li>An expansion draft would come in the summer of 2029. In 2004, when Charlotte joined, teams could protect eight players and lose no more than one.</li><li>More teams means more roster spots: 15 standard deals and three two-ways for each new club.</li></ul><p><a class="nbtn p" style="color:#fff" href="'+CUR.nba('expansion-draft/')+'">Run the expansion draft</a></p><h2>How the last ones went</h2></div>'
    EX=[['2004','Charlotte Bobcats','$300M','18-64','Emeka Okafor (draft), Gerald Wallace'],['1995','Toronto Raptors','$125M','21-61','Damon Stoudamire (draft), B.J. Armstrong'],['1995','Vancouver Grizzlies','$125M','15-67','Bryant Reeves (draft), Greg Anthony'],['1989','Orlando Magic','$32.5M','18-64','Nick Anderson (draft), Reggie Theus'],['1989','Minnesota Timberwolves','$32.5M','22-60','Pooh Richardson (draft), Tyrone Corbin'],['1988','Miami Heat','$32.5M','15-67','Rony Seikaly (draft), Billy Thompson'],['1988','Charlotte Hornets','$32.5M','20-62','Rex Chapman (draft), Dell Curry']]
    body+=table([('Year','t'),('Team','t'),('Fee','t'),('First season','t'),('First names','t')],EX,'ex',csv=False,cls='nosort')
    write('expansion',"NBA Expansion: Las Vegas Approved, Seattle Next | Gar's Front Office","NBA expansion tracker: Las Vegas joins in 2029-30, Seattle vote expected in 2027, fees, owners and what it means.",body,h1='NBA expansion',kicker='Teams',intro='Las Vegas is in. Seattle is next.',src='NBA and Hoops Rumors',pr=.5)
def depth(a):
    d=LG['depth'].get(a,{}); out={i['k'] for i in LG['inj'] if i['team']==a and i['st']=='Out'}
    return '<div class="depth">'+''.join(f'<div><b>{l}</b>'+(''.join(f'{pl(k)}' .replace('</a>',' <span class="tg r">Out</span></a>' if k in out else '</a>') for k in d.get(s,[])[:4]) or '-')+'</div>' for s,l in(('PG','Point guard'),('SG','Shooting guard'),('SF','Small forward'),('PF','Power forward'),('C','Center')))+'</div>'
def team(a,H,fl,bb):
    b='teams/'+a.lower(); t=TM[a]; R=roster(a); S=PLG.SIM[a]; nm=TNAME(a); nk=TEAMS[a][1]; col=TEAMS[a][2]
    gs=[g for g in LG['games'] if a in(g[3],g[4])]; done=[g for g in gs if g[5] is not None]; nxt=[g for g in gs if g[5] is None]
    # overview
    begin(b); st=STAT(PAY[a]); hc=facts('hard_caps')[a].get('level')
    def gl(g):
        home=g[4]==a; op=g[3] if home else g[4]
        if g[5] is None: r=g[2]+' Eastern'
        else: us,th=(g[6],g[5]) if home else (g[5],g[6]); r=f'<b class="{"pos" if us>th else "neg"}">{"W" if us>th else "L"}</b> {us}-{th}{" OT" if g[10] else ""}'
        return f'<a class="gm" href="{CUR.nba("game/?id="+g[0])}"><span class="s"><span>{dfmt(g[1],False)}</span><span>{esc(g[8].split(",")[0])}</span></span><span class="r w"><span>{"vs." if home else "at"} {op}</span></span><span class="r"><span>{r}</span></span></a>'
    body=head(a,'')+T(a,'Overview')+tiles([('Record',f"{t['w']}-{t['l']}",f"Last 10: {t['l10']}"),('Net rating',sgn(t['net']),f"Offense {PLG.ordn(PLG.RO[a])}, defense {PLG.ordn(PLG.RD[a])}"),('Projected wins',f"{S['w']:.0f}",f"Playoffs {100*S['po']:.0f}%, title {100*S['ti']:.0f}%"),('Payroll',mm(PAY[a]),st[0]),('Room to the tax' if PAY[a]<TAX else 'Over the tax',mm(abs(TAX-PAY[a]))),('Hard cap',{1:'First apron',2:'Second apron'}.get(hc,'None'))])
    body+='<div class="strip">'+''.join(gl(g) for g in done[-4:]+nxt[:6])+'</div>'
    rows=[[p.get('num') or '-',pl(p['k'])+(' '+tag('Two-way') if p.get('two') else ''),POS(p),p.get('age'),p.get('ht') or '-',p.get('wt'),p.get('exp') if p.get('exp') else 'R',sal(p) if p.get('c') else 678882,(p['c']['fa'][0] if p.get('c') else None),(p.get('st') or {}).get('gp') or 0,num((p.get('st') or {}).get('min')),num((p.get('st') or {}).get('pts')),num((p.get('st') or {}).get('reb')),num((p.get('st') or {}).get('ast')),(p.get('gfo') or {}).get('r')] for p in sorted(R,key=lambda p:(bool(p.get('two')),-(sal(p) or 0)))]
    body+='<div class="nsec"><h2>Roster</h2><a href="'+CUR.nba(b+'/cap/')+'">Cap sheet</a></div>'+table([('No.','n'),('Player','h'),('Pos','t'),('Age','n'),('Ht','n'),('Wt','n'),('Exp','n'),('2026-27','m'),('Free agent','n'),('G','n'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n'),('GFO','n','GFO rating, 50 is average')],rows,'ro',csv=False)
    body+='<div class="nsec"><h2>Depth chart</h2><a href="'+CUR.nba('depth-charts/#'+a)+'">All teams</a></div>'+depth(a)
    I=[i for i in LG['inj'] if i['team']==a]; tx=[x for x in LG['tx'] if x[1]==a][:8]
    body+='<div class="grid2"><section><div class="nsec"><h2>Injuries</h2><a href="'+CUR.nba('injuries/')+'">League list</a></div>'+(table([('Player','h'),('Status','t'),('Injury','t'),('Back','n')],[[pl(i['k']),i['st'],i['part'] or '-',(dfmt(i['ret'],False) if i['ret'] else '-',i['ret'] or '')] for i in I],'ij',csv=False) if I else '<p class="empty">Nobody on ESPN’s list.</p>')+'</section><section><div class="nsec"><h2>Headlines</h2></div><ul class="feed" data-live="news" data-n="6" data-team="'+str(TEAMS[a][5])+'"><li class="empty">Loading.</li></ul></section></div>'
    body+=rumorbox(team=a)
    body+='<div class="grid2"><section><div class="nsec"><h2>Recent moves</h2><a href="'+CUR.nba('transactions/')+'">All moves</a></div><ul class="feed">'+''.join(f'<li>{PFA.linknames(esc(x[2]))}<span class="m">{dfmt(x[0])}</span></li>' for x in tx)+'</ul></section><section><div class="nsec"><h2>Team facts</h2></div><dl class="dl">'+''.join(f'<dt>{k}</dt><dd>{v}</dd>' for k,v in [('Coach',esc(CO[a]['name'])+f" (season {CO[a]['years']})"),('Basketball operations',esc(FO[a]['head'])),('General manager',esc(FO[a]['gm'])),('Governor',esc(OW[a]['governor'])),('Forbes value',f"${OW[a]['value']:g} billion"),('Arena',esc(AR[a]['arena'])+(f" ({AR[a]['capacity']:,})" if AR[a]['capacity'] else '')),('G League team',esc(GLG[a]['team']) if a in GLG else '-'),('Championships',f"{len(CH[a])}"+(f" (last in {max(CH[a])})" if CH[a] else '')),('2027 first-round picks',str(sum(p['owner']==a for p in PK['2027']['r1'])))])+'</dl></section></div>'
    write(b,f"{nm} Roster, Salaries, Stats and Depth Chart 2026-27 | Gar's Front Office",f"{nm} roster with salaries, depth chart, injuries, results, payroll and cap status for 2026-27.",body,src=SS,pr=.8,stats=True,wide=True,idx=nm)
    # cap sheet
    begin(b+'/cap'); rows=[]; yrs=SEASONS
    def cell(z): return f'<span class="{z[2]}" title="{OPTN.get(z[2],"")}">{money(z[1])}</span>' if z and z[2] else (money(z[1]) if z else '')
    h=''.join(f'<th class="n">{sea(y)}</th>' for y in yrs); o=f'<div class="ntw"><table class="nt nosort" id="cs"><thead><tr><th>Player</th><th>Pos</th><th class="n">Age</th>{h}<th class="n">Guaranteed left</th><th>Notes</th></tr></thead><tbody>'
    for p in [p for p in R if p.get('c')]:
        m={z[0]:z for z in p['c']['y']}; e=p['c']['fa']; n=[]
        if p['c'].get('kick'): n.append(p['c']['kick']+' trade kicker')
        if p['c'].get('veto'): n.append('Can veto a trade')
        if p['c'].get('ng'): n.append('Not fully guaranteed')
        if p['c'].get('restr') and p['c']['restr'][0]>DB['asof']: n.append('No trade before '+dfmt(p['c']['restr'][0],False) if p['c']['restr'][0]!='season' else 'No trade this season')
        if p['c'].get('est'): n.append('Estimated')
        o+=f'<tr><td>{pl(p["k"])}</td><td>{POS(p)}</td><td class="n">{p.get("age") or "-"}</td>'+''.join(f'<td class="n" data-v="{m[y][1] if y in m else 0}">'+(cell(m[y]) if y in m else (f'<span class="tg{" r" if e[1]=="RFA" else ""}">{e[1]}</span>' if y==e[0]+1 else ''))+'</td>' for y in yrs)+f'<td class="n">{money(p["c"]["gtd"]) if p["c"].get("gtd") else "-"}</td><td>{esc(", ".join(n))}</td></tr>'
    D=[d for d in DEAD if d['team']==a]
    o+=f'<tr class="tot"><td>Active total</td><td></td><td></td>'+''.join(f'<td class="n">{money(payroll(a,y)) if payroll(a,y) else "-"}</td>' for y in yrs)+'<td></td><td></td></tr>'
    if D:
        o+='<tr class="sep"><td colspan="11">Dead money</td></tr>'
        for d in D: m=dict(map(tuple,d['y'])); o+=f'<tr class="sub"><td>{pl(d["k"],d["player"])}</td><td></td><td></td>'+''.join(f'<td class="n">{money(m[y]) if y in m else ""}</td>' for y in yrs)+f'<td></td><td>{esc(d["why"] if len(d["why"])<60 else "Counts despite his release")}</td></tr>'
    o+=f'<tr class="tot"><td>Payroll</td><td></td><td></td>'+''.join(f'<td class="n">{money(total(a,y)) if total(a,y) else "-"}</td>' for y in yrs)+'<td></td><td></td></tr>'
    for k,l in(('cap','Cap space'),('tax','Room to the tax'),('apron1','Room to apron 1'),('apron2','Room to apron 2')): o+=f'<tr class="sub"><td>{l}</td><td></td><td></td>'+''.join(f'<td class="n">{mm(CAPS[y][k]-total(a,y))}</td>' for y in yrs)+'<td></td><td></td></tr>'
    o+='</tbody></table></div>'
    tw=[p for p in R if p.get('two')]; TX=[x for x in facts('trade_exceptions') if x['team']==a]; M=facts('mle')[a]; B=facts('bae')[a]; AMT={'mle':('Full mid-level',15044000),'taxpayer':('Taxpayer mid-level',6064000),'room':('Room exception',9366000)}[M['type']]; us=sum(x['amount'] for x in M.get('used',[])); bill=taxbill(PAY[a],a in REPEAT); HC=facts('hard_caps')[a]
    BS={'available':'$5.477M available','used':'Used','under cap':'Not available','over first apron':'Not available','used last year':'Not available (used last season)'}
    body=head(a,'cap sheet')+T(a,'Salaries')+tiles([('Payroll',mm(PAY[a],3)),('Status',st[0]),('Room to apron 1',mm(AP1-PAY[a])),('Projected tax bill',mm(bill) if bill else 'None','Repeater rates' if bill and a in REPEAT else ''),('Dead money',mm(deadm(a)) if deadm(a) else 'None'),('Roster',f"{len([p for p in R if p.get('c')])} + {len(tw)}",'Standard and two-way')])
    body+='<div class="lgd"><span><b class="P">Blue</b> player option</span><span><b class="T">Green</b> team option</span><span><b class="M">Gold</b> mutual option</span><span><a class="nbtn" href="'+CUR.nba('roster-manager/?team='+a)+'">Manage this roster</a></span></div>'+o
    notes=[p for p in R if p.get('c',{}) and p['c'].get('note')]
    if notes: body+='<p class="nnote">'+' '.join(f'<b>{esc(p["name"])}:</b> {esc(p["c"]["note"])}' for p in notes)+'</p>'
    body+='<p class="nnote">Caps for 2027-28 use the league’s $176 million projection. Later years assume 5 percent growth.'+(' Two-way players: '+', '.join(pl(p['k']) for p in tw)+'.' if tw else '')+'</p>'
    body+='<div class="grid2"><section><div class="nsec"><h2>Ways to add players</h2></div><dl class="dl"><dt>'+AMT[0]+f'</dt><dd>{mm(max(0,AMT[1]-us))} left of {mm(AMT[1])}</dd><dt>Used on</dt><dd>'+(', '.join(f'{pl(K(x["player"]),x["player"])} ({mm(x["amount"])})' for x in M.get('used',[])) or 'Nobody')+f'</dd><dt>Bi-annual</dt><dd>{BS[B["status"]]}{" on "+esc(B["player"]) if B.get("player") else ""}</dd><dt>Hard cap</dt><dd>{ {1:"First apron",2:"Second apron"}.get(HC.get("level"),"None")}{". "+esc(" ".join(HC.get("why",[]))) if HC.get("why") else ""}</dd></dl></section><section><div class="nsec"><h2>Trade exceptions</h2></div>'+(table([('From','h'),('Amount','m'),('Expires','n')],[[pl(K(x['player']),x['player']),x['amount'],(dfmt(x['expires']),x['expires'])] for x in sorted(TX,key=lambda x:-x['amount'])],'tpe',csv=False) if TX else '<p class="empty">None open.</p>')+'</section></div>'
    F=[(p,ty,x) for p,ty,x in PFA.fyear(2027) if p['team']==a]
    body+='<div class="nsec"><h2>2027 free agents and options</h2></div>'+table([('Player','h'),('Pos','t'),('Age','n'),('Status','t'),('2026-27','m'),('Option','m'),('Model price','m')],[[pl(p['k']),POS(p),p.get('age'),{'UFA':'Unrestricted','RFA':'Restricted'}.get(ty,ty),sal(p),x,p['prj']['price']] for p,ty,x in sorted(F,key=lambda x:-x[0]['prj']['price'])],'fa',csv=False)
    write(b+'/cap',f"{nm} Salary Cap: Payroll, Contracts and Cap Space | Gar's Front Office",f"{nm} salaries through 2031-32: every contract, options, dead money, trade exceptions, tax bill and apron room.",body,src='Basketball Reference, ESPN, Hoops Rumors and Spotrac contract data',pr=.7,wide=True,idx=nm+' salary cap')
    # stats
    begin(b+'/stats'); X=LG['tstats'][a]; P_=[p for p in R if p.get('st')]
    rk=lambda k,rev=True: PLG.ordn(1+sum((LG['tstats'][z][k]>X[k]) if rev else (LG['tstats'][z][k]<X[k]) for z in TEAMS))
    body=head(a,'stats')+T(a,'Stats')+tiles([('Points',num(X['pts']),rk('pts')),('Offensive rating',num(X['ortg']),rk('ortg')),('Defensive rating',num(X['drtg']),rk('drtg',False)),('Pace',num(X['pace']),rk('pace')),('Three-point %',pc(X['tp']),rk('tp')),('Rebound rate',pc((X['orebp']+X['drebp'])/2),'')])
    body+='<div class="nsec"><h2>Per game</h2></div>'+table([('Player','h'),('Pos','t'),('G','n'),('Min','n'),('Pts','n'),('Reb','n'),('Ast','n'),('Stl','n'),('Blk','n'),('TO','n'),('FG%','n'),('3PM','n'),('3P%','n'),('FT%','n'),('+/-','n')],[[pl(p['k']),POS(p),s['gp'],num(s['min']),num(s['pts']),num(s['reb']),num(s['ast']),num(s['stl']),num(s['blk']),num(s['tov']),pc(s['fg']),num(s['tpm']),pc(s['tp']),pc(s['ft']),sgn(s['pm'])] for p in sorted(P_,key=lambda p:-p['st']['pts']) for s in [p['st']]],'pg')
    body+='<div class="nsec"><h2>Advanced</h2></div>'+table([('Player','h'),('Min','n'),('TS%','n'),('Usage','n'),('Ast%','n'),('Reb%','n'),('Off','n'),('Def','n'),('Net','n'),('BPM','n'),('RAPM','n'),('GFO','n')],[[pl(p['k']),f"{p['tot']['min']:,}",pc(s['ts']),pc(s['usg']),pc(s['astp']),pc(s['rebp']),num(s['ortg']),num(s['drtg']),sgn(s['net']),sgn((p.get('imp') or {}).get('bpm')),sgn((p.get('imp') or {}).get('rapm')),(p.get('gfo') or {}).get('r')] for p in sorted(P_,key=lambda p:-p['tot']['min']) for s in [p['st']]],'ad')
    L=[l for l in LG['lineups'] if l[0]==a][:12]
    if L: body+='<div class="nsec"><h2>Most-used lineups</h2></div>'+table([('Lineup','t'),('G','n'),('Min','n'),('Off','n'),('Def','n'),('Net','n')],[[l[1],l[2],l[5],num(l[6]),num(l[7]),(sgn(l[8]),l[8])] for l in L],'lu',csv=False)
    write(b+'/stats',f"{nm} Stats 2026-27 | Gar's Front Office",f"{nm} player stats, advanced numbers, team ranks and lineups for 2026-27.",body,src='NBA.com data through sportsdataverse',pr=.5,stats=True,wide=True,idx=nm+' stats')
    # schedule
    begin(b+'/schedule'); o=''; w=l=0
    for g in gs:
        home=g[4]==a; op=g[3] if home else g[4]; r=''
        if g[5] is not None:
            us,th=(g[6],g[5]) if home else (g[5],g[6]); w+=us>th; l+=us<th; r=f'<a href="{CUR.nba("game/?id="+g[0])}"><b class="{"pos" if us>th else "neg"}">{"W" if us>th else "L"}</b> {us}-{th}{" OT" if g[10] else ""}</a>'
        o+=f'<tr data-g="{g[0]}"><td class="n" data-v="{g[1]}">{dfmt(g[1])}</td><td>{"vs." if home else "at"} {tl(op)} {tn(op,1)}</td><td>{g[2] if g[5] is None else "Final"}</td><td data-res>{r}</td><td class="n">{f"{w}-{l}" if g[5] is not None else ""}</td><td>{esc(g[8])}</td><td>{esc(g[7].replace("NBA Cup - ","Cup: "))}</td></tr>'
    body=head(a,'schedule')+T(a,'Schedule')+tiles([('Home',t['home']),('Road',t['road']),('Conference',t['conf']),('Games left',len(nxt)),('Rest of season',f"{sum(TM[g[3] if g[4]==a else g[4]]['pct'] for g in nxt)/len(nxt):.3f}".lstrip('0'),'Opponents’ win rate')])+f'<div class="ntw"><table class="nt nosort" id="sc" data-live="sched" data-id="{TEAMS[a][5]}"><thead><tr><th class="n">Date</th><th>Opponent</th><th>Eastern</th><th>Result</th><th class="n">Record</th><th>TV</th><th>Note</th></tr></thead><tbody>{o}</tbody></table></div>'
    write(b+'/schedule',f"{nm} Schedule and Results 2026-27 | Gar's Front Office",f"{nm} full 2026-27 schedule with results, times, TV and record.",body,src='ESPN',pr=.5,idx=nm+' schedule')
    # picks
    begin(b+'/picks'); pk=picks_for(a); ow_=owed(a); ys=range(2027,2034)
    m=[[str(y),', '.join((('Own' if p[2]==a else tl(p[2]))+(f' <span class="tg">now No. {p[3]}</span>' if p[3] else '')+(' <span class="tg">swap</span>' if p[5] else '')) for p in pk if p[0]==y and p[1]=='1st') or '-',', '.join((('Own' if p[2]==a else tl(p[2]))+(f' <span class="tg">now No. {p[3]}</span>' if p[3] else '')) for p in pk if p[0]==y and p[1]=='2nd') or '-'] for y in ys]
    dt_=[[str(y),n,'Own' if og==a else tl(og),nt] for y,n,og,_,nt,_ in pk if nt]
    body=head(a,'draft picks')+T(a,'Draft picks')+tiles([('Firsts through 2033',sum(p[1]=='1st' for p in pk)),('Seconds through 2033',sum(p[1]=='2nd' for p in pk)),('First-rounders sent out',sum(o_[1]=='1st' for o_ in ow_))])+'<div class="nsec"><h2>What they hold</h2></div>'+table([('Draft','t'),('First round','h'),('Second round','h')],m,'pk',csv=False,cls='nosort')
    if dt_: body+='<div class="nsec"><h2>Conditions</h2></div>'+re.sub(r'<td>([^<]{50,})</td>',r'<td class="w">\1</td>',table([('Draft','t'),('Round','t'),('From','h'),('Terms','t')],dt_,'pc',csv=False))
    if ow_: body+='<div class="nsec"><h2>What they owe</h2></div>'+re.sub(r'<td>([^<]{50,})</td>',r'<td class="w">\1</td>',table([('Draft','t'),('Round','t'),('Goes to','h'),('Terms','t')],[[str(y),n,tl(o_) if o_ else 'League',nt] for y,n,o_,nt in ow_],'po',csv=False))
    body+='<p class="nnote">2027 picks are placed by today’s standings with the 3-2-1 lottery order, before any drawing. Swaps show as the team’s own pick until draft night. <a href="'+CUR.nba('draft/future-picks/')+'">Every team’s picks</a>, <a href="'+CUR.up+'teams/'+a.lower()+'/">who the '+nk+' could draft</a>.</p>'
    write(b+'/picks',f"{nm} Future Draft Picks 2027 to 2033 | Gar's Front Office",f"Every first and second-round pick the {nm} own or owe through 2033, with protections and swaps.",body,src='RealGM and Hoops Rumors pick details, resolved with this site’s pick rules',pr=.5,idx=nm+' draft picks')
    # history
    begin(b+'/history'); W_=sum(int(r.w) for r in H); L_=sum(int(r.l) for r in H); best=max(H,key=lambda r:r.w/(r.w+r.l)); rows=[[(sea(int(r.season)),int(r.season)),r.team.replace('*',''),int(r.w),int(r.l),f3(r.w/(r.w+r.l)),('Yes' if r.playoffs is True or str(r.playoffs)=='True' else ''),('Champions' if int(r.season) in CH[a] else ''),sgn(r.srs),num(r.o_rtg),num(r.d_rtg)] for r in sorted(H,key=lambda r:-r.season)]
    f=fl[fl.f==a]; 
    def lead(c,n,k2):
        v=[]
        for r in f.sort_values(c,ascending=False).head(12).itertuples():
            p=bb.get(r.player_id); x=int(getattr(r,c)); cur=p and p['team']==a and p.get('tot'); v.append([pl(p['k']) if p else esc(r.n),x+(p['tot'][k2] if cur else 0)])
        v.sort(key=lambda z:-z[1]); return f'<section><h3>{n}</h3>'+table([('Player','h'),('','n')],[[z[0],(f'{z[1]:,}',z[1])] for z in v[:10]],'l'+c,rank=True,csv=False,cls='nosort')+'</section>'
    body=head(a,'history')+T(a,'History')+tiles([('Seasons',len(H)+1),('All-time record',f'{W_+t["w"]:,}-{L_+t["l"]:,}'),('Championships',len(CH[a]),', '.join(map(str,CH[a][-6:]))),('Playoff trips',sum(str(r.playoffs)=='True' for r in H)),('Best season',f'{int(best.w)}-{int(best.l)}',sea(int(best.season)))])+'<div class="nsec"><h2>Franchise leaders</h2></div><div class="grid3">'+lead('pts','Points','pts')+lead('trb','Rebounds','reb')+lead('ast','Assists','ast')+'</div>'
    body+='<div class="nsec"><h2>Season by season</h2></div>'+table([('Season','n'),('Team','t'),('W','n'),('L','n'),('Pct','n'),('Playoffs','t'),('Title','t'),('SRS','n','Point margin adjusted for schedule'),('Off rating','n'),('Def rating','n')],rows,'hs')
    write(b+'/history',f"{nm} History: Records by Season and Franchise Leaders | Gar's Front Office",f"{nm} record in every season, championships, playoff trips and all-time leaders.",body,src='Basketball Reference data',pr=.3,idx=nm+' history')
