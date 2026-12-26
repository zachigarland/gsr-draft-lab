"""One-time parser: turns the saved tracker text (work/raw) into facts/*.json. Facts only, no article text."""
import re,json,os
R='/home/claude/work/raw/'; F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'facts/')
HR=R+'hr/'
rd=lambda n:open(HR+n+'.txt',encoding='utf8').read().replace('\u2019',"'").replace('\u2018',"'")
def save(n,o): json.dump(o,open(F+n+'.json','w',encoding='utf8'),ensure_ascii=False,indent=1); print(n,len(o))
TN={'Atlanta Hawks':'ATL','Boston Celtics':'BOS','Brooklyn Nets':'BKN','Charlotte Hornets':'CHA','Chicago Bulls':'CHI','Cleveland Cavaliers':'CLE','Dallas Mavericks':'DAL','Denver Nuggets':'DEN','Detroit Pistons':'DET','Golden State Warriors':'GSW','Houston Rockets':'HOU','Indiana Pacers':'IND','Los Angeles Clippers':'LAC','LA Clippers':'LAC','Los Angeles Lakers':'LAL','Memphis Grizzlies':'MEM','Miami Heat':'MIA','Milwaukee Bucks':'MIL','Minnesota Timberwolves':'MIN','New Orleans Pelicans':'NOP','New York Knicks':'NYK','Oklahoma City Thunder':'OKC','Orlando Magic':'ORL','Philadelphia 76ers':'PHI','Philadelphia Sixers':'PHI','Phoenix Suns':'PHX','Portland Trail Blazers':'POR','Sacramento Kings':'SAC','San Antonio Spurs':'SAS','Toronto Raptors':'TOR','Utah Jazz':'UTA','Washington Wizards':'WAS'}
NICK={k.split()[-1]:v for k,v in TN.items()}; NICK.update({'Trail Blazers':'POR','Blazers':'POR','Sixers':'PHI','76ers':'PHI','Wolves':'MIN','Cavs':'CLE','Mavs':'DAL'})
NK=sorted(NICK,key=len,reverse=True)
money=lambda s:int(re.sub(r'[^\d]','',s))
def lines(n): return [l.strip() for l in rd(n).split('\n') if l.strip()]
def iso(d):
    m,dd,y=d.split('/'); return f"20{y}-{int(m):02d}-{int(dd):02d}"
# trade exceptions
out=[];t=None;cur=None
for l in lines('outstanding-trade-exceptions'):
    if l in TN: t=TN[l]; continue
    if l.startswith('Amount:'): cur={'team':t,'amount':money(l)}; out.append(cur)
    elif l.startswith('Obtained:') and cur:
        m=re.match(r'Obtained: (.+?) \((.+)\)',l); cur['player']=m[1]; cur['to']=NICK.get(m[2],m[2])
    elif l.startswith('Initial amount:') and cur: cur['initial']=money(l)
    elif l.startswith('Used:') and cur: cur['used']=[{'player':a.strip(' ,;'),'amount':money(b)} for a,b in re.findall(r'([^()]+?) \(\$([\d,]+)\)',l[5:])]
    elif l.startswith('Expires') and cur: cur['expires']=iso(re.search(r'[\d/]+',l)[0])
save('trade_exceptions',out)
# hard caps
out={};lvl=None;t=None
for l in lines('nba-teams-with-hard-caps-for-2026-27'):
    if l=='Hard-capped at first tax apron': lvl=1;continue
    if l=='Hard-capped at second tax apron': lvl=2;continue
    if l=='No hard cap': lvl=0;continue
    if lvl is None: continue
    if l in TN: t=TN[l]; out[t]={'level':lvl,'why':[]}; continue
    if lvl==0 and l.startswith('•') and l[2:] in TN: out[TN[l[2:]]]={'level':0,'why':[]}
    elif l.startswith('•') and lvl and t: out[t]['why'].append(l[2:])
save('hard_caps',out)
# MLE and BAE
mle={};t=None;kind='mle'
for l in lines('how-teams-are-using-2026-27-mid-level-exceptions'):
    if l.startswith('Room Exception:'): kind='room'
    if l in TN: t=TN[l]; mle[t]={'type':kind,'used':[]}; continue
    if l.startswith('• Used:') and t:
        for a,p in re.findall(r'\$([\d,]+) \(([^)]+)\)',l): mle[t]['used'].append({'player':p,'amount':money(a)})
    if t and 'operating above the first apron' in l: mle[t]['type']='taxpayer'
save('mle',mle)
bae={};sec=None;t=None
for l in lines('how-teams-are-using-2026-27-bi-annual-exceptions'):
    if l=='Unused:': sec='available'
    elif l=='Used:': sec='used'
    elif l=='Went under cap:': sec='under cap'
    elif l=='Over first apron:': sec='over first apron'
    elif l=='Used last year:': sec='used last year'
    elif sec and l.startswith('•') and l[2:] in TN: t=TN[l[2:]]; bae[t]={'status':sec}
    elif sec=='used' and l.startswith('• Used:') and t:
        m=re.search(r'\$([\d,]+) \(([^)]+)\)',l); bae[t].update(amount=money(m[1]),player=m[2])
save('bae',bae)
# extensions, this year and history
def ext(text,season):
    o=[];kind=None
    for l in [x.strip() for x in text.split('\n') if x.strip()]:
        if l.lower().startswith('rookie scale contract extensions'): kind='Rookie scale';continue
        if l.lower().startswith('veteran contract extensions'): kind='Veteran';continue
        m=re.match(r'• (.+?) \(([^)]+)\): (One|Two|Three|Four|Five) years?, (.+)',l)
        if not (m and kind): continue
        yrs={'One':1,'Two':2,'Three':3,'Four':4,'Five':5}[m[3]]; rest=m[4]
        am=re.search(r'\$([\d,]{9,})',rest); st=re.search(r'Starts in (\d{4})/(\d\d)',rest)
        opt=[]
        for w,k in (('player and team option','mutual'),('mutual option','mutual'),('player option','player'),('team option','team')):
            if w in rest or w+'s' in rest: opt.append(k); break
        kick=re.search(r'trade kicker \(([^)]+)\)',rest)
        o.append({'player':m[1],'team':NICK.get(m[2],m[2]),'kind':kind,'years':yrs,'total':money(am[1]) if am else None,'max':'maximum salary' in rest,'option':opt[0] if opt else None,'kicker':kick[1] if kick else None,'incentives':(lambda q:money(q[1]) if q else None)(re.search(r'\$([\d,]+) in incentives',rest)),'starts':int(st[1])+1 if st else None,'signed':season})
    return o
E=ext(rd('2026-27-nba-contract-extension-tracker'),2027)
hist=open(R+'hr_ext_history.txt',encoding='utf8').read().replace('\u2019',"'")
for part in re.split(r'@@@ ',hist)[1:]:
    y=int(re.search(r'(\d{4})-\d\d-nba-contract',part)[1])+1; E+=ext(part,y)
save('extensions',E)
from collections import Counter; print(Counter((e['signed'],e['kind']) for e in E))
# veteran extension eligible
out=[];t=None
for l in lines('players-eligible-for-in-season-veteran-extensions-in-2026-27'):
    if l in TN: t=TN[l];continue
    if not t or not l.startswith('•'): continue
    s=l[2:]
    if s.startswith('Limited eligibility'): out[-1]['limited_until']=s.split('until ')[1].rstrip('.')
    elif s.startswith('Eligible as of'): out[-1]['from']=s[len('Eligible as of '):].rstrip('.')
    elif 'option must be declined' in s: out[-1]['option']='player' if 'player option' in s else 'team'
    elif s!='None': out.append({'player':s,'team':t})
save('vet_ext_eligible',out)
# rookie scale option decisions
out=[];st=None;yr=None
for l in lines('recap-of-2027-28-rookie-scale-option-decisions'):
    if l=='Declined options:': st='declined'
    if l=='Exercised options:': st='exercised'
    if l=='Fourth year:': yr=4
    if l=='Third year:': yr=3
    m=re.match(r'• (.+?), (.+?) \((?:(\w+) year, )?\$([\d,]+)\)( \*)?',l)
    if m and st: out.append({'player':m[1],'team':NICK.get(m[2],m[2]),'status':st+(' (waived)' if m[5] else ''),'year':{'third':3,'fourth':4}.get(m[3],yr),'amount':money(m[4])})
save('rookie_options',out)
# vetoes
out=[];sec=None
for l in lines('nba-players-who-can-veto-trades-in-2026-27'):
    if l.startswith('Players with a no-trade clause'): sec='No-trade clause'
    elif l.startswith('Players whose offer sheets'): sec='Offer sheet matched'
    elif l.startswith('Players who re-signed for one year'): sec='One-year Bird rights'
    elif 'have agreed to forfeit' in l: sec='Waived the right'
    m=re.match(r'• (.+?) \((.+)\)$',l)
    if m and sec: out.append({'player':m[1],'team':NICK.get(m[2],m[2]),'why':sec})
save('vetoes',out)
# trade kickers
out=[];sec='active'
for l in lines('nba-players-with-trade-kickers-in-2026-27'):
    if 'would be voided' in l: sec='voided'
    if 'signed contract extensions that will include' in l: sec='future'
    m=re.match(r'• (.+?), (.+?) \(([^)]+)\)(: Traded)?',l)
    if m: out.append({'player':m[1],'team':NICK.get(m[2],m[2]),'pct':m[3],'status':'triggered' if m[4] else sec})
save('trade_kickers',out)
# trade date restrictions
out=[];t=None
for l in lines('players-who-cant-be-traded-until-january-15-10'):
    if l in TN: t=TN[l];continue
    if t and l.startswith('•') and not l[2:].startswith('Note'): out.append({'player':l[2:].replace(' *',''),'team':t,'until':'2027-01-15','why':'Re-signed with Bird rights and a raise over 20%'})
MON={'November':'2026-11','December':'2026-12','January':'2027-01','February':'2027-02'}
txt=rd('special-trade-eligibility-dates-for-2026-27'); sec=None;d=None
for l in [x.strip() for x in txt.split('\n') if x.strip()]:
    if l.startswith('Players who recently signed as free agents'): sec='Signed after Sept. 15'
    elif l.startswith('Players who sign free agent contracts or have'): d='season'; sec='Signed after Nov. 11'
    elif l.startswith('Players who recently signed veteran'): sec='Signed an extension over the extend-and-trade limits'
    elif l.startswith('Ineligible to be traded before this season'): d='season'
    elif l.startswith('Players who were recently claimed'): sec=None
    elif l.startswith('Players who were recently traded:'): sec='agg'
    m=re.match(r'(November|December|January|February) (\d+):$',l)
    if m: d=f"{MON[m[1]]}-{int(m[2]):02d}"
    m=re.match(r'• (.+?) \((.+)\)$',l)
    if m and sec and d:
        o={'player':m[1],'team':NICK.get(m[2],m[2]),'until':d,'why':'Recently traded: cannot be combined with other salaries' if sec=='agg' else sec}
        if sec=='agg': o['aggregateOnly']=True
        out.append(o)
save('trade_restrictions',out)
# two-way
out=[];t=None
for l in lines('2026-27-nba-two-way-contract-tracker'):
    if l in TN: t=TN[l];continue
    m=re.match(r'• (.+?) ?, ([A-Z/]+)( \*)?$',l)
    if t and m: out.append({'player':m[1].strip(),'team':t,'pos':m[2],'twoYears':bool(m[3])})
save('two_way',out)
# non-guaranteed
out=[];t=None
for l in lines('2026-27-non-guaranteed-contracts-by-team'):
    if l in TN: t=TN[l];continue
    if not t or not l.startswith('•') or l=='• None': continue
    if l.startswith('• Partially'): out[-1]['partial']=money(re.search(r'\$([\d,]+)',l)[1])
    else: out.append({'player':re.sub(r' \(\$.*','',l[2:]),'team':t})
save('non_guaranteed',out)
# free agents 2027 / 2028 / available now
def fa(n):
    o=[];ty=pos=None;P={'Point Guards':'PG','Shooting Guards':'SG','Small Forwards':'SF','Power Forwards':'PF','Centers':'C'}
    T={'Unrestricted Free Agents':'UFA','Restricted Free Agents':'RFA','Player Options':'Player option','Team Options':'Team option','Mutual Options':'Mutual option','Two-Way Free Agents':'Two-way','Early Termination Options':'ETO'}
    for l in lines(n):
        if l in T: ty=T[l];continue
        if l in P: pos=P[l];continue
        m=re.match(r"• (.+?) \((\d+)\)(?: [\u2014\u2013-] \$([\d,]+) \((.+)\))?$",l)
        if m and ty: o.append({'player':m[1],'pos':pos,'age':int(m[2]),'type':ty,'option':money(m[3]) if m[3] else None})
    return o
f27=fa('2027-nba-free-agents'); save('free_agents_2027',f27); print(Counter(x['type'] for x in f27))
f28=fa('2028-nba-free-agents'); save('free_agents_2028',f28); print(Counter(x['type'] for x in f28))
save('free_agents_now',fa('2026-nba-free-agents'))
# signings
out=[];y=None
for l in open(R+'hr_signings.txt',encoding='utf8').read().replace('\u2019',"'").split('\n'):
    if l.startswith('@@@'): y=int(l.split()[1]);continue
    c=l.split('|')
    if len(c)<6 or c[0]=='Player': continue
    amt=re.search(r'\$([\d.,]+)(MM|K)?',c[5]); v=None
    if amt: v=float(amt[1].replace(',','')); v=int(round(v*1e6)) if amt[2]=='MM' else int(v*1e3) if amt[2]=='K' else int(v)
    out.append({'year':y,'player':re.sub(r'\s*[\u2020*^\u2021]+\s*$','',c[0]).strip(),'camp':'\u2020' in c[0],'pos':c[1].replace(' ',''),'team':NICK.get(c[2],c[2]),'type':c[3],'years':int(c[4]) if c[4].isdigit() else None,'total':v})
save('signings',out); print(Counter(x['type'] for x in out if x['year']==2026))
# repeater / frozen
rep={};y=None
for l in lines('nba-repeater-taxpayer-tracker'):
    m=re.match(r'(\d{4})/(\d\d):$',l)
    if m: y=int(m[1])+1; rep[y]=[];continue
    if l.startswith('Based on'): y='2027 repeaters'; rep[y]=[];continue
    if y and l.startswith('•'):
        k=l[2:].replace(' *','')
        if k in TN: rep[y].append(TN[k])
save('taxpayers',rep)
# draft signings
save('draft_signings_raw',lines('2026-nba-draft-pick-signings')[3:])
