"""Season simulation: remaining schedule, play-in and playoffs, 20,000 runs. Ratings come from schedule-adjusted net rating, pulled toward average for sample size."""
import numpy as np
from math import erf
from common import *
def run(LG,n=20000,seed=7):
    T=LG['teams']; ab=sorted(TEAMS); ix={a:i for i,a in enumerate(ab)}; rng=np.random.default_rng(seed)
    g=np.array([T[a]['w']+T[a]['l'] for a in ab]); net=np.array([T[a]['adj'] for a in ab]); bpi=np.array([T[a]['bpi']['bpi'] for a in ab])
    base=.6*net*g/(g+8)+.4*bpi*.85; base-=base.mean()
    w=np.tile(np.array([T[a]['w'] for a in ab],float),(n,1)); R=base+rng.normal(0,2.1,(n,30))
    lut=np.array([.5*(1+erf(x/2**.5)) for x in np.linspace(-5,5,2001)]); P=lambda d: lut[np.clip(((d/12.3+5)*200).astype(int),0,2000)]
    for q in LG['games']:
        if q[5] is None:
            a,h=ix[q[3]],ix[q[4]]; hw=rng.random(n)<P(R[:,h]-R[:,a]+2.3); w[:,h]+=hw; w[:,a]+=~hw
    out={a:dict(w=float(w[:,ix[a]].mean()),lo=float(np.percentile(w[:,ix[a]],10)),hi=float(np.percentile(w[:,ix[a]],90)),t6=0,pi=0,po=0,s1=0,sf=0,cf=0,fin=0,ti=0) for a in ab}
    champs={}; rows=np.arange(n)
    def series(a,b,hca=True): # a has home court
        d=R[rows,a]-R[rows,b]; ph=P(d+2.6); pa=P(d-2.6); wa=np.zeros(n,int); wb=np.zeros(n,int)
        for home in(1,1,0,0,1,0,1):
            live=(wa<4)&(wb<4); x=rng.random(n)<np.where(home,ph,pa); wa+=live&x; wb+=live&~x
        return np.where(wa==4,a,b),np.where(wa==4,b,a)
    fin=[]
    for c in('East','West'):
        t=np.array([ix[a] for a in ab if TEAMS[a][3]==c]); s=t[np.argsort(-(w[:,t]+rng.random((n,15))*.5+R[:,t]*.001),axis=1)]
        def one(a,b): d=rng.random(n)<P(R[rows,a]-R[rows,b]+2.6); return np.where(d,a,b),np.where(d,b,a)
        s7,l=one(s[:,6],s[:,7]); x,_=one(s[:,8],s[:,9]); s8,_=one(l,x)
        seeds=[s[:,i] for i in range(6)]+[s7,s8]
        for a in t:
            A=out[ab[a]]; A['t6']+=float((s[:,:6]==a).any(1).mean()); A['pi']+=float((s[:,6:10]==a).any(1).mean()); A['s1']+=float((s[:,0]==a).mean()); A['po']+=float(np.mean([(q==a) for q in seeds],axis=0).sum()*8/n) if 0 else float(np.any([q==a for q in seeds],axis=0).mean())
        r1=[series(seeds[a],seeds[b])[0] for a,b in((0,7),(3,4),(2,5),(1,6))]
        for q in r1:
            for a in t: out[ab[a]]['sf']+=float((q==a).mean())
        rank=np.zeros((n,30)); 
        for i,q in enumerate(seeds): rank[rows,q]=i
        def m(a,b): sw=rank[rows,a]>rank[rows,b]; return series(np.where(sw,b,a),np.where(sw,a,b))[0]
        r2=[m(r1[0],r1[1]),m(r1[2],r1[3])]
        for q in r2:
            for a in t: out[ab[a]]['cf']+=float((q==a).mean())
        f=m(r2[0],r2[1]); fin.append(f)
        for a in t: out[ab[a]]['fin']+=float((f==a).mean())
    sw=w[rows,fin[0]]<w[rows,fin[1]]; ch=series(np.where(sw,fin[1],fin[0]),np.where(sw,fin[0],fin[1]))[0]
    for a in ab: out[a]['ti']=float((ch==ix[a]).mean()); out[a]['base']=float(base[ix[a]])
    return out
