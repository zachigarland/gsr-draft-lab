"""Player value model: GFO rating (this season), projected value (three seasons, age adjusted), dollar value and surplus."""
import pandas as pd
from common import *
import market
def run(PL,TM):
    im={}
    for y in(2025,2026,2027):
        d=pd.read_parquet(SDV+f'nba_player_impact__nba_player_impact_{y}.parquet')
        if 'season_type' in d: d=d[d.season_type.astype(str).str.contains('reg|2',case=False,regex=True)|(d.season_type.isna())] if len(d) and d.season_type.nunique()>1 else d
        d['player_id']=d.player_id.astype(str); im[y]=d.sort_values('min',ascending=False).drop_duplicates('player_id').set_index('player_id')
    G={a:TM[a]['w']+TM[a]['l'] for a in TEAMS}
    def rate(bpm,adj): return .9*(.55*adj+.45*bpm)
    for k,p in PL.items():
        i=p.get('nba'); g=G[p['team']]; s=[]
        if i in im[2027].index and p.get('imp',{}).get('cur') is not None:
            q=im[2027].loc[i]; mn=float(q['min']); r=rate(float(q.bpm),float(p['imp']['cur'])); rr=r*mn/(mn+220)-2.0*220/(mn+220)*.6
            w=(rr+2)*mn/(g*48)*2.7
            p['gfo']={'rate':round(rr,2),'r':max(1,min(99,round(50+5*rr))),'war':round(w,1),'min':mn,'o':round(.9*(.55*(p['imp'].get('ocur') or 0)+.45*(p['imp'].get('obpm') or 0)),2),'d':round(.9*(.55*(p['imp'].get('dcur') or 0)+.45*(p['imp'].get('dbpm') or 0)),2)}
            s.append((1.0,rr,mn/(g*48),mn))
        for y,wt in((2026,.55),(2025,.25)):
            if i in im[y].index:
                q=im[y].loc[i]; mn=float(q['min']); 
                if mn<200: continue
                s.append((wt*min(1,mn/1500),rate(float(q.bpm),float(q.adj_rapm))*mn/(mn+300)-.35,mn/(82*48),mn))
        if s:
            W_=sum(a for a,*_ in s) or 1; r=sum(a*b for a,b,*_ in s)/W_; sh=max(sum(a*c for a,_,c,_ in s)/W_, .75*max(c for _,_,c,_ in s[:2]))
            ag=p.get('age') or 26; adj=(.55 if ag<=20 else .45 if ag<=22 else .25 if ag<=24 else .05 if ag<=27 else -.15 if ag<=29 else -.4 if ag<=31 else -.75 if ag<=33 else -1.15)
            nr=r+adj; p['prj']={'rate':round(nr,2),'war':round(max(-1,(nr+2)*min(sh,.76)*2.7),1),'sh':round(sh,3)}
        else:
            d=p.get('draft'); slot=d[2] if d else 61
            p['prj']={'rate':-2.2,'war':round(max(.1,3.2-1.05*(slot**.35)) if p.get('exp') in(0,1,None) and d else .2,1),'sh':.2}
    # price of a win this season: salary above the minimum divided by wins above replacement
    M=market.fit(); std=[p for p in PL.values() if p.get('c')]
    pool=sum(max(0,p['c']['y'][0][1]-MINSCALE[2]) for p in std); wins=sum(max(0,p['gfo']['war']) for p in PL.values() if p.get('gfo')); ppw=pool/wins
    for p in PL.values():
        if p.get('gfo') and p.get('c'):
            worth=MINSCALE[2]+ppw*max(0,p['gfo']['war']); p['gfo']['worth']=round(worth); p['gfo']['sur']=round(worth-p['c']['y'][0][1])
        # next deal, in 2027-28 dollars, from the market model
        yos=(p.get('exp') or 0)+1; mx=176e6*(.25 if yos<7 else .30 if yos<10 else .35); mn=[1448623,2331341,2613333,2707334,2801331,3036326,3271326,3506321,3741321,3759945,4135942][min(10,yos)]
        st=p.get('st'); ls=[]
        if st and st['gp']>=6: ls.append(({'ppg':st['pts'],'mpg':st['min'],'rpg':st['reb'],'apg':st['ast'],'bpm':max(-6,min(12,(p.get('imp') or {}).get('bpm') or 0)),'vorp':max(-1.5,((p.get('imp') or {}).get('bpm') or 0)+2)*st['min']/48*.85,'g':st['gp']*82/G[p['team']]},min(1,st['gp']/18)))
        l6=M['line'](p['k'],2026)
        if l6: ls.append((l6,.7*min(1,l6['g']/55)))
        if ls:
            W_=sum(w for _,w in ls) or 1; f={q:sum(x[q]*w for x,w in ls)/W_ for q in('ppg','mpg','rpg','apg','bpm','vorp','g')}; f['age']=(p.get('age') or 26)+.6; pr=market.price(M,f)
        else: pr=mn
        p['prj']['price']=int(round(min(mx,pr),-5)) if pr>mn*1.25 else mn; p['prj']['max']=int(mx); p['prj']['min']=mn
        # trade value: what he should be worth over his contract minus his pay, plus the right to re-sign him and draft pedigree for kids.
        # worth = half market price, half wins; an overpaid veteran's own contract counts for 45 percent, since a team already judged him worth it; stars carry a premium because five spots are scarce
        if not p.get('c'): p['prj']['av']=500000; continue
        ag=(p.get('age') or 26); base=(p['prj']['price']+mn+ppw*max(0,p['prj']['war']))/2; s0=p['c']['y'][0][1]; ty=p['c']['type']
        nx=next((x for x in p['c']['deals'] if x['s']>2027),None); se=next((z[1] for z in p['c']['y'] if nx and z[0]==nx['s']),None) or (s0 if ty!='Rookie scale' else None)
        if se and se>max(8e6,base): base=.55*base+.45*min(se,2.2*base)
        if base>30e6: base+=.8*(base-30e6)
        v=0; w=base
        for i,z in enumerate(p['c']['y'][:5]):
            if i>1: a_=ag+i; w*=1.05*(1.07 if a_<23 else 1.04 if a_<26 else 1.0 if a_<30 else .93 if a_<33 else .82)
            d=(w*.955-z[1])*.61 if i==0 else w-z[1]
            if z[2]=='T': d=max(d,0)
            if z[2]=='P': d=min(d,0)
            v+=d*.88**i
        v+=w*.25*.88**len(p['c']['y'][:5])
        dr=p.get('draft')
        if dr and (p.get('exp') or 0)<=2 and ty=='Rookie scale': v+=70e6*dr[2]**-.65*{0:1,1:.6,2:.3}[p.get('exp') or 0]
        p['prj']['av']=int(round(v,-5)); p['prj']['keep']=int(round(base-.5*(p['c']['y'][1][1] if len(p['c']['y'])>1 else s0)+.15*v))
    rk=sorted([p for p in PL.values() if p.get('gfo') and p['gfo']['min']>=350],key=lambda p:-p['gfo']['rate'])
    for i,p in enumerate(rk): p['gfo']['rk']=i+1
    return {'ppw':ppw,'n':len(rk),'mn':M['n'],'med':M['med'],'r2':M['r2']}
