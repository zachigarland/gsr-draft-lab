import json, re, pandas as pd, unicodedata
W='/home/claude/work/'
b=sorted(json.load(open(W+'board_current.json')),key=lambda p:p['rank']); gl=json.load(open(W+'gamelogs.json'))
ts=pd.read_parquet(W+'statcomps/team_strength.parquet'); ts=ts[ts.season==2027]
def norm(s):
    s=unicodedata.normalize('NFD',s or ''); s=''.join(c for c in s if unicodedata.category(c)!='Mn').lower()
    s=re.sub(r'\bst\b\.?','state',s); s=re.sub(r'[^a-z0-9]','',s); return s
TS={norm(t):r for t,r in zip(ts.team,ts.rating_pct)}
alias={'pennsylvania':'penn','miamifl':'miami','ucf':'centralflorida','uconn':'connecticut'}
def opp_pct(o):
    k=norm(o); k=alias.get(k,k)
    if k in TS: return TS[k]
    for kk,v in TS.items():
        if kk.startswith(k) or k.startswith(kk): return v
    return None
def mk(s):
    m=re.match(r'(\d+)-(\d+)',s or ''); return (int(m[1]),int(m[2])) if m else (0,0)
def split(games):
    hi=[g for g in games if (opp_pct(g['o']) or 0)>=75]; lo=[g for g in games if g not in hi]
    def agg(gs):
        if not gs: return None
        pts=sum(g['pts'] for g in gs); fga=sum(mk(g['fg'])[1] for g in gs); fta=sum(mk(g['ft'])[1] for g in gs)
        t3=[mk(g['tp']) for g in gs]; m3=sum(a for a,_ in t3); a3=sum(c for _,c in t3)
        tsp=pts/(2*(fga+0.44*fta))*100 if fga+fta else 0
        return f"{len(gs)}g {pts/len(gs):.1f}p TS{tsp:.0f} 3P{m3}-{a3}"
    return agg(hi), agg(lo)
K=['espn','br','fs','cbs','ndr','tk','ho','sv','tpm']; KN=dict(espn='ESPN',br='BR',fs='FS',cbs='CBS',ndr='NDR',tk='TK',ho='HO',sv='SV',tpm='TPM')
for p in b:
    g=(gl.get(p['name']) or {}).get('games') or []
    o={KN[k]:p[k] for k in K if p.get(k) is not None}
    sw=p.get('sw') or {}; al=sw.get('all') or []
    top=', '.join(f"{a.split(' (')[0]} {v}" for a,v in al[:4]); bot=', '.join(f"{a.split(' (')[0]} {v}" for a,v in al[-3:])
    ad=p.get('adv') or {}
    hi,lo=split(g) if g else (None,None)
    best=max(g,key=lambda x:x.get('sc') or 0) if g else None
    l5=g[-5:]; l5p=sum(x['pts'] for x in l5)/len(l5) if l5 else None
    print(f"#{p['rank']} {p['name']} | {p['cls']} {p['pos']} {p['ht']} {p.get('wt') or '?'}lb age{p.get('age')} | cons {p.get('consensus')} {o}")
    if al: print(f"  pct({sw.get('grp')}): top {top} | low {bot} | 3PAr{ad.get('tpar')} FTr{ad.get('ftr')} ATO{ad.get('ato')} p36 {ad.get('p36pts')}/{ad.get('p36reb')}/{ad.get('p36ast')} stl{ad.get('p36stl')} blk{ad.get('p36blk')} to{ad.get('p36to')}")
    if g: print(f"  vs top-quarter opp: {hi} | others: {lo} | last5 {l5p:.1f}p | best: {best['d']} {best['ha']} {best['o']} {best['pts']}p {best['reb']}r {best['ast']}a {best['fg']} FG {best['tp']} 3P")
    pr=(p.get('stats') or '')[:150]; ou=(p.get('outlook') or '')[:150]; dp=(p.get('depth') or '')[:80]
    print(f"  prior: {pr} | outlook: {ou} | depth: {dp}")
