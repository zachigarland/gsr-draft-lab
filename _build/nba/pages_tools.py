"""Data for the interactive tools and their page shells."""
from site_ import *
import pages_fa as PFA, pages_teams as PT
from collections import defaultdict
POS=lambda p: p.get('npos') or p.get('pos') or '-'
import numpy as np
from pages_players import RAT
_x=[(p['gfo']['r'],RAT[p['k']]) for p in PL.values() if p.get('gfo') and p['gfo'].get('r') is not None and p['gfo']['min']>=350 and p['k'] in RAT]
_a,_b=np.polyfit(*zip(*_x),1)
POT=facts('gm_pot'); POT={K(n):v for n,v in POT.items()}
def lott(p): d=p.get('draft'); return bool(d and d[0]>=2025 and d[2] and d[2]<=14)
def score(p):
    """Expansion draft order: how good he is (70% NBA GM overall, 30% GFO rating), room to grow through age 24, then salary against model price and age."""
    o=RAT.get(p['k'],70); g=p.get('gfo') or {}; q=o if g.get('r') is None or g['min']<350 else .7*o+.3*(_a*g['r']+_b)
    y=[z[1] for z in p['c']['y'][:4]]; sv=(p['prj']['price']-sum(y)/len(y))/1e6; ag=p.get('age') or 26
    up=.5*max(0,POT.get(p['k'],o)-o) if ag<=24 else 0
    return round(float(q+up+max(-6,min(4,sv*.2))+(-1 if ag in(33,34) else -3 if ag>=35 else 0)),1),round(float(q),1),round(float(sv),1)
def keep(p):
    """What a team protects: talent and upside first, salary counts half as much, and a lottery pick from the last two drafts is never left open."""
    o=RAT.get(p['k'],70); _,q,sv=score(p); ag=p.get('age') or 26
    return round(q+(.6*max(0,POT.get(p['k'],o)-o) if ag<=24 else 0)+max(-3,min(2,sv*.1))+(-1 if ag in(33,34) else -3 if ag>=35 else 0)+(100 if lott(p) else 0),1)
MIN28=[1448623,2331341,2613333,2707334,2801331,3036326,3271326,3506321,3741321,3759945,4135942]
MAXY=lambda p: [41240250,49488300,57736350][0 if (p.get('exp') or 0)<7 else 1 if (p.get('exp') or 0)<10 else 2]
def data():
    ml=facts('mle'); ba=facts('bae'); hc=facts('hard_caps'); tp=defaultdict(list); AMT={'mle':15044000,'taxpayer':6064000,'room':9366000}; cash=facts('cash_trades')
    for x in facts('trade_exceptions'): tp[x['team']].append([x['amount'],x['player'],x['expires']])
    T={}
    for a in TEAMS:
        used=sum(x['amount'] for x in ml[a].get('used',[])); pk=[]
        for y,n,og,pos,note,sw in PT.picks_for(a): pk.append([f'{y}{n[0]}{og}',y,1 if n=='1st' else 2,og,(f'No. {pos} today. ' if pos else '')+(note or ''),1 if sw else 0])
        ow=[[y,1 if n=='1st' else 2,o or '',nt] for y,n,o,nt in PT.owed(a) if n=='1st']
        T[a]={'n':TNAME(a),'k':TEAMS[a][1],'c':TEAMS[a][2],'cf':TEAMS[a][3],'pay':PAY[a],'dead':[[deadm(a,y) for y in SEASONS]][0],'dl':[[d['player'],[dict(map(tuple,d['y'])).get(y,0) for y in SEASONS]] for d in DEAD if d['team']==a],'hc':hc[a].get('level') or 0,'why':' '.join(hc[a].get('why',[])),'rep':1 if a in REPEAT else 0,'w':TM[a]['w'],'l':TM[a]['l'],
          'mle':[ml[a]['type'],max(0,AMT[ml[a]['type']]-used)],'bae':5477000 if ba[a]['status']=='available' else 0,'cs':cash[a]['send'],'cr':cash[a]['receive'],'tpe':sorted(tp[a],key=lambda x:-x[0]),'pk':pk,'ow':ow}
    P=[]
    for p in sorted(PL.values(),key=lambda p:-(sal(p) or 0)):
        c=p.get('c'); d={'s':p['slug'],'n':p['name'],'t':p['team'],'p':POS(p),'a':p.get('age'),'x':p.get('exp') or 0,'g':(p.get('gfo') or {}).get('r'),'w':p['prj']['war'],'pr':p['prj']['price'],'v':(p.get('gfo') or {}).get('sur'),'av':p['prj']['av']}
        d['ov']=RAT.get(p['k'])
        if p.get('c'): d['kp'],d['q'],d['sv']=score(p); d['pt']=POT.get(p['k']); d['pv']=keep(p)
        if c:
            d['y']=[[z[0],z[1],z[2]] if z[2] else [z[0],z[1]] for z in c['y']]; d['fa']=c['fa']
            if c.get('kick'): d['k']=float(re.sub(r'[^\d.]','',c['kick']) or 0)
            if c.get('veto'): d['nt']=c['veto']
            if c.get('restr') and (c['restr'][0]=='season' or c['restr'][0]>DB['asof']): d['r']=c['restr']
            if c.get('ng'): d['ng']=1
            if c['type']=='Minimum' and len(c['y'])<=2: d['mn']=1
            nx=[x for x in c['deals'] if x['s']>2027]
            if nx and nx[0]['t'].startswith('Rookie') and c['type'].startswith('Rookie scale'): d['pp']=round(sum(z[1] for z in c['y'])/len(c['y']))
            d['mx']=MAXY(p); d['gt']=c.get('gtd') or 0
            if c['y'][-1][0]==2027 or any(z[0]==2028 and z[2] for z in c['y']): d['h']=PFA.hold(p)
        else: d['two']=1
        P.append(d)
    os.makedirs(OUT+'data',exist_ok=True)
    o={'asof':DB['asof'],'cap':{str(y):[CAPS[y]['cap'],CAPS[y]['tax'],CAPS[y]['apron1'],CAPS[y]['apron2']] for y in SEASONS},'cash':8495000,'exp':9096000,'br':6064000,'days':174,'left':round((dt.date(2027,4,11)-dt.date(2026,12,26)).days+1),'min':MINSCALE,'est':PFA.EST,'T':T,'P':P}
    json.dump({'cap':o['cap'],'min':MINSCALE,'min28':MIN28,'est':PFA.EST,'br':o['br'],'exp':o['exp'],'left':o['left'],'days':o['days'],'rs':json.load(open(W+'/rookie_scale.json'))},open(OUT+'data/calc.json','w'),separators=(',',':'))
    json.dump(o,open(OUT+'data/tool.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':')); print('tool.json',os.path.getsize(OUT+'data/tool.json')//1024,'KB')
    fa=[]
    for p,t,a in sorted(PFA.fyear(2027),key=lambda x:-x[0]['prj']['price']):
        if t in('Team option',) and p['prj']['price']>(a or 0): continue
        fa.append([p['slug'],p['name'],p['team'],POS(p),p.get('age'),t,p['prj']['price'],PFA.hold(p),a])
    com={a:[sum(z[1] for p in PL.values() if p['team']==a and p.get('c') for z in p['c']['y'] if z[0]==2028 and z[2] not in('P','T','M'))+deadm(a,2028),sum(z[1] for p in PL.values() if p['team']==a and p.get('c') for z in p['c']['y'] if z[0]==2028 and z[2] in('T','M'))] for a in TEAMS}
    json.dump({'fa':fa[:60],'com':com,'cap':P28,'T':{a:[TNAME(a),TEAMS[a][2]] for a in TEAMS}},open(OUT+'data/fa27.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
def shell(path,js,t,desc,h1,intro,src,pr=.8,extra=''):
    begin(path); write(path,t+" | Gar's Front Office",desc,f'<div id="app" class="tool"><p class="empty">Loading.</p></div>{extra}',h1=h1,kicker='Tools',intro=intro,src=src,js=f'<script src="{CUR.nba("js/"+js)}?v={V}" defer></script>\n',pr=pr,wide=True)
def build():
    data(); S='Basketball Reference, ESPN, Hoops Rumors, RealGM and Spotrac contract data'
    shell('trade-machine','trade.js',"NBA Trade Machine 2026-27: Up to Five Teams, All Cap Rules","NBA trade machine with current salaries, draft picks, cash, trade exceptions, apron limits, hard caps and trade restrictions. Build and share deals.",'Trade machine','Pick your teams, move players, picks and cash, and see if the league would allow it.',S,.9,extra='\n'+open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'trade_machine_about.html'),encoding='utf8').read())
    shell('roster-manager','roster.js',"NBA Roster Manager: Run Any Team's Salary Cap","Manage any NBA team's cap sheet: waive, stretch, sign, use options and exceptions, and watch the cap, tax and aprons through 2031-32.",'Roster manager','Take over a cap sheet. Every move updates six seasons of payroll, the tax bill and both aprons.',S,.8)
    shell('expansion-draft','expansion.js',"NBA Expansion Draft Simulator: Las Vegas and Seattle","Run the NBA expansion draft: protect eight players per team, then build the Las Vegas or Seattle roster.",'Expansion draft','Las Vegas joins in 2029-30. Build its roster as if the draft were today.',S+'. Values are from our model',.7)
    shell('free-agents/predict','predict.js',"Predict 2027 NBA Free Agency","Pick a landing spot and a price for every top 2027 NBA free agent, watch cap space change, and share your picks.",'Predict 2027 free agency','Send each free agent to a team and set his price. Cap room updates as you go.',S+'. Prices are from our model',.6)
    shell('calculators','calc.js',"NBA Salary Cap Calculators: Max, Tax, Stretch, Trade Matching","NBA contract calculators for max deals, raises, luxury tax, stretch provision, trade matching, extensions and prorated minimums.",'Cap calculators','Quick math for contracts, trades and taxes.','NBA collective bargaining agreement and Hoops Rumors',.6)
