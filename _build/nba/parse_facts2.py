"""Second half of the one-time parser: trades, cash, fines, league history tables."""
import re,json
from parse_facts import TN,NICK,NK,money,save,R
import datetime as dt
MONTHS={m:i+1 for i,m in enumerate(['January','February','March','April','May','June','July','August','September','October','November','December'])}
fix=lambda s:s.replace('\u2019',"'").replace('\u2018',"'")
T=fix(open(R+'hr_trades.txt',encoding='utf8').read())
secs={p.partition('\n')[0].strip():p.partition('\n')[2] for p in re.split(r'@@@ ',T)[1:]}
def team_of(s):
    for k in NK:
        if s.startswith(k+' '): return NICK[k],s[len(k)+1:]
    return None,s
out=[]
def trades(key,start):
    s=secs[key]; s=s[s.find("Here's the full list"):]; cur=None; y=None; prev=None
    for l in [x.strip() for x in s.split('\n') if x.strip()]:
        m=re.match(r'([A-Z][a-z]+) (\d{1,2})(?: \(.*\))?$',l)
        if m and m[1] in MONTHS:
            mo=MONTHS[m[1]]; y=start[0] if mo>=start[1] else start[0]+start[2]
            cur={'date':f"{y}-{mo:02d}-{int(m[2]):02d}",'sides':[],'notes':[]}; out.append(cur); continue
        if cur is None: continue
        if l.startswith('•'):
            b=l[1:].strip(); t,rest=team_of(b)
            if t and rest.startswith('acquire '):
                if any(x['team']==t for x in cur['sides']):
                    cur={'date':cur['date'],'sides':[],'notes':[]}; out.append(cur)
                cur['sides'].append({'team':t,'gets':rest[8:].rstrip('.')})
            elif b.startswith('Note:'): cur['notes'].append(b[5:].strip())
trades('/2026/11/2026-27-in-season-nba-trades.html',(2026,10,1))
trades('/2026/06/2026-nba-offseason-trades.html',(2026,6,0))
trades('/2026/01/2025-26-in-season-nba-trades.html',(2026,1,0))
trades('/2025/06/2025-nba-offseason-trades.html',(2025,6,0))
out=[t for t in out if t['sides']]
# in-season 2025-26 list can hold late 2025 dates
for t in out: t['season']='2026-27' if t['date']>='2026-06-01' else '2025-26' if t['date']>='2025-06-01' else ''
save('trades',out)
from collections import Counter; print(Counter(t['season'] for t in out), [t for t in out if len(t['sides'])==1][:4])
cash={};t=None
for l in [x.strip() for x in secs['/2026/08/cash-sent-received-in-nba-trades-for-2026-27.html'].split('\n') if x.strip()]:
    if l in TN: t=TN[l]; cash[t]={'send':None,'receive':None,'log':[]};continue
    if not t: continue
    m=re.search(r'\$([\d,]+)',l)
    if 'available to send' in l: cash[t]['send']=money(m[1])
    elif 'available to receive' in l: cash[t]['receive']=money(m[1])
    elif re.match(r'• (Sent|Received)',l): cash[t]['log'].append(l[2:].rstrip('.'))
save('cash_trades',cash)
# draft signings
ds=[];rnd=1
for l in json.load(open(__file__.replace('parse_facts2.py','facts/draft_signings_raw.json'))):
    if l=='First round': rnd=1
    if l=='Second round': rnd=2
    m=re.match(r'• (.+?): (.+?), ([A-Z/]+), (.+?): (.+)$',l)
    if m and m[1] in TN: ds.append({'round':rnd,'team':TN[m[1]],'player':m[2],'pos':m[3],'from':m[4],'status':m[5]})
save('draft_signings',ds)
# fines and suspensions
fx=[]
for l in fix(open(R+'fines.txt',encoding='utf8').read()).split('\n'):
    if ' || ' not in l: continue
    u,_,b=l.partition(' || '); m=re.match(r'(.+?) ((?:January|February|March|April|May|June|July|August|September|October|November|December) \d+, \d{4}) (.+)$',b)
    if not m: continue
    d=dt.datetime.strptime(m[2],'%B %d, %Y').date().isoformat(); body=re.sub(r'^NEW YORK, .+?\d{4} ?[\u2013-] ?','',m[3])
    am=[money(a) for a in re.findall(r'\$([\d,]{5,})',body)]; g=re.search(r'suspended (?:without pay for )?(\w+) games?',body) or re.search(r'for (\d+) games',body)
    fx.append({'date':d,'title':m[1],'amounts':am,'games':g[1] if g else None,'body':body.split(', it was announced')[0].replace('\u2026Read More','').strip()[:300],'url':'https://official.nba.com'+u})
save('fines_raw',fx)
W=fix(open(R+'wiki.txt',encoding='utf8').read()); W2=fix(open(R+'wiki2.txt',encoding='utf8').read())
def page(t,p):
    i=t.find('@@@ '+p+'\n'); j=t.find('@@@ ',i+5); return t[i:j if j>0 else None]
s=page(W,'List_of_NBA_arenas'); a=[]
for l in s[s.find('## Current arenas'):s.find('## Map')].split('\n')[2:]:
    c=l.split('|')
    if len(c)>=6: a.append({'arena':c[1].strip('*† '),'city':c[2],'team':TN.get(c[3].strip()),'team_raw':c[3],'capacity':money(c[4][:7]) if re.search(r'\d',c[4]) else None,'opened':c[5][:4]})
save('arenas',a); print([x for x in a if not x['team']])
f=s[s.find('## Future or proposed'):s.find('## Former arenas')]; save('arenas_future',[l.split('|') for l in f.split('\n') if '|' in l])
o=[]
for l in page(W2,'List_of_NBA_team_owners').split('\n'):
    c=l.split('|')
    if len(c)>=6 and c[0] in TN or (len(c)>=6 and c[0].replace('Los Angeles Clippers','LA Clippers') in TN):
        mj=re.sub(r'^Majority owners?','',c[1]); mj,_,mn=mj.partition('Minority owner'); mn=re.sub(r'^s','',mn)
        o.append({'team':TN[c[0]],'owner':mj.strip(' ,;'),'minority':mn.strip(),'governor':c[2],'entity':c[3],'value':float(re.search(r'[\d.]+',c[4])[0]) if re.search(r'\d',c[4]) else None,'since':c[5][:4]})
save('owners',o)
e=[]
for l in page(W2,'List_of_NBA_team_presidents').split('\n'):
    c=l.split('|')
    if c[0] in TN and len(c)>=3 and not any(x['team']==TN[c[0]] for x in e):
        ppl=re.findall(r'([^*^~]+)([*^~]+)',c[1]); e.append({'team':TN[c[0]],'basketball':[p.strip() for p,k in ppl if '*' in k],'business':[p.strip() for p,k in ppl if '^' in k]})
save('execs',e)
rg=fix(open(R+'realgm.txt',encoding='utf8').read())
def tab(h):
    i=rg.find(h); return [l.split('|') for l in rg[i:rg.find('\n\n',i)].split('\n')[2:] if '|' in l]
save('coaches',[{'name':r[0],'team':TN[r[1]],'since':r[2],'years':int(r[3])} for r in tab('## T0 Current NBA Head Coaches')])
save('gms',[{'name':r[0],'team':TN[r[1]],'since':r[2]} for r in tab('## T0 Current NBA General Managers')])
ch=[];seen=set()
for r in tab('## T0 NBA Salary Cap History'):
    if not re.match(r'\d{4}-\d{4}',r[0]) or r[0] in seen: continue
    seen.add(r[0]); v=[money(x) if '$' in x else None for x in r[1:9]]
    ch.append(dict(zip(['cap','tax','apron1','apron2','bae','mle','tmle','room'],v),season=int(r[0][5:9])))
save('cap_history',ch)
# champions: rebuild rows, carrying nothing across rowspans except what is present
c=[]
for l in page(W2,'List_of_NBA_champions').split('\n'):
    x=l.split('|')
    if re.match(r'^(19|20)\d\d$',x[0]) and len(x)>=4:
        sc=next((i for i,v in enumerate(x) if re.match(r'^\d[\u2013-]\d',v)),None)
        if sc is None: continue
        west=re.sub(r'\s*\(.*','',x[1]).strip('† *'); east=re.sub(r'\s*\(.*','',x[sc+1]).strip('† *'); a_,b_=[int(z) for z in re.split(r'[\u2013-]',x[sc][:3])]
        c.append({'year':int(x[0]),'champion':west if a_>b_ else east,'runnerup':east if a_>b_ else west,'result':f"{max(a_,b_)}-{min(a_,b_)}"})
save('champions',c); print(c[-2:],len(c))
i=W2.find('## Current teams',W2.find('@@@ NBA_G_League')); g=[]
for l in W2[i:i+9000].split('\n'):
    x=l.split('|')
    if len(x)>=9 and x[0]!='Team': g.append({'team':x[0],'city':x[1],'arena':x[3],'coach':x[7],'nba':TN.get(x[8].strip())})
save('gleague',g)
s=page(W,'2025\u201326_NBA_season'); s=s[s.find('## Awards'):]
save('awards_2026_raw',[l for l in s.split('\n') if l.strip()])
s=page(W,'2026_NBA_Cup'); save('cup_2026_raw',[l for l in s.split('\n') if l.strip()])
s=page(W,'NBA_Cup'); save('cup_history_raw',[l for l in s.split('\n') if l.strip()])
s=page(W,'2026\u201327_NBA_season'); s=s[s.find('## Awards'):]; save('awards_2027_raw',[l for l in s.split('\n') if l.strip()])
s=page(W,'2026_NBA_playoffs'); save('playoffs_2026_raw',[l for l in s.split('\n') if l.strip()][:400])
s=page(W,'2026_NBA_All-Star_Game'); save('allstar_2026_raw',[l for l in s.split('\n') if l.strip()])
th=[];cur=None
for l in open(R+'tax_hist.txt',encoding='utf8').read().split('\n'):
    l=l.strip()
    if l in TN: cur=TN[l]
    m=re.match(r'Total penalties: \$([\d,]+)',l)
    if m and cur: th.append({'team':cur,'total':money(m[1])})
    m=re.match(r'Taxpaying seasons: (\d+)',l)
    if m and th and th[-1]['team']==cur: th[-1]['seasons']=int(m[1])
save('tax_totals_2023',th)
save('tax_bills',{'2023':{'BOS':64669126,'BKN':11436872,'DAL':56156205,'DEN':14241065,'GSW':130986055,'LAC':140302811,'LAL':35723805,'MIL':79333581,'PHX':52727704},'2024':{'BOS':39752046,'DEN':22740495,'GSW':185265238,'LAC':142409186,'LAL':7049960,'MIA':15203206,'MIL':51963508,'PHX':68158648},'2025':{'BOS':53496169,'DAL':6888737,'DEN':20356788,'GSW':15116939,'LAL':53477202,'MIA':3411258,'MIL':34381666,'MIN':93377899,'NOP':777038,'NYK':38034863,'PHX':152262705},'2026':{'CLE':67598627,'GSW':67909145,'HOU':7174301,'LAC':6665742,'LAL':22728132,'MIN':6263303,'NYK':44583990,'PHI':5610169}})
