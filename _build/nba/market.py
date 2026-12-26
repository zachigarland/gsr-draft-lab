"""Free agent price model. Fits yearly pay (as a share of the cap) on the two seasons before each deal signed since 2021."""
import pandas as pd, numpy as np, json
from common import *
def feats(s):  # weighted two-season line
    return [1,s['ppg'],max(0,s['ppg']-12),max(0,s['ppg']-18),max(0,s['ppg']-23),s['mpg'],s['rpg'],s['apg'],s['vorp'],s['bpm'],s['g'],max(0,s['age']-30),max(0,s['age']-34),max(0,25-s['age'])]
def fit():
    pg=pd.read_csv(BBD+'Player_Per_Game.csv',low_memory=False); ad=pd.read_csv(BBD+'Advanced.csv',low_memory=False)
    pg=pg[(pg.season>=2020)&(pg.season<2027)]; ad=ad[(ad.season>=2020)&(ad.season<2027)]
    pg['multi']=pg.team.astype(str).str.match(r'\dTM|TOT'); pg=pg.sort_values('multi',ascending=False).drop_duplicates(['player_id','season']); ad['multi']=ad.team.astype(str).str.match(r'\dTM|TOT'); ad=ad.sort_values('multi',ascending=False).drop_duplicates(['player_id','season'])
    m=pg.merge(ad[['player_id','season','vorp','bpm']],on=['player_id','season']); m['k']=m.player.map(K); S={(r.k,int(r.season)):r for r in m.itertuples()}
    cap={r['season']:r['cap'] for r in facts('cap_history')}; cap[2027]=CAP
    def line(k,y):
        o=[(S.get((k,y)),1.0),(S.get((k,y-1)),.45)]; o=[(r,w*min(1,r.g/50)) for r,w in o if r is not None and r.g>=8]
        if not o: return None
        W_=sum(w for _,w in o); z=lambda f: sum(f(r)*w for r,w in o)/W_; q=lambda v: 0 if v!=v else v
        return {'ppg':z(lambda r:q(r.pts_per_game)),'mpg':z(lambda r:q(r.mp_per_game)),'rpg':z(lambda r:q(r.trb_per_game)),'apg':z(lambda r:q(r.ast_per_game)),'vorp':z(lambda r:q(r.vorp)*82/max(r.g,41)),'bpm':max(-6,min(12,z(lambda r:q(r.bpm)))),'g':z(lambda r:r.g),'age':(o[0][0].age or 26)+1}
    X=[];Y=[];N=[]
    for x in facts('signings'):
        if x['camp'] or not x['total'] or not x['years']: continue
        l=line(K(x['player']),x['year'])
        if l: X.append(feats(l)); Y.append(x['total']/x['years']/cap[x['year']+1]); N.append((x['player'],x['year']))
    for x in facts('extensions'):
        if not x['total'] or not x['years']: continue
        y=x['signed']-1; l=line(K(x['player']),y); st=x['starts'] or x['signed']+1
        if l and y<=2026: X.append(feats(l)); Y.append(min(.36,x['total']/x['years']/cap.get(st,176e6)/1.08)); N.append((x['player'],y))
    X=np.array(X);Y=np.array(Y); mu=X.mean(0);sd=X.std(0);sd[0]=1;mu[0]=0; Z=(X-mu)/sd; T_=np.sqrt(Y); lam=3
    def solve(i): A=Z[i].T@Z[i]+lam*np.eye(Z.shape[1]); A[0,0]-=lam; return np.linalg.solve(A,Z[i].T@T_[i])
    idx=np.arange(len(Y)); rng=np.random.default_rng(1); rng.shuffle(idx); pr=np.zeros(len(Y))
    for f in np.array_split(idx,10): tr=np.setdiff1d(idx,f); pr[f]=np.maximum(0,Z[f]@solve(tr))**2
    err=np.median(np.abs(pr-Y))*CAP; r2=1-((pr-Y)**2).sum()/((Y-Y.mean())**2).sum(); b=solve(idx)
    return {'b':b.tolist(),'mu':mu.tolist(),'sd':sd.tolist(),'n':len(Y),'med':err,'r2':r2,'line':line}
def price(M,l,cap=176e6):
    x=(np.array(feats(l))-np.array(M['mu']))/np.array(M['sd']); v=float(x@np.array(M['b'])); return max(0,v)**2*cap
