"""Merge research into the board and reports: scouts text, field fixes, injury updates, Szumert move. Safe to rerun."""
import json, glob, importlib.util
W='/home/claude/work/'
b=json.load(open(W+'board_current.json')); R=json.load(open(W+'reports_all.json')); V=json.load(open(W+'research/reports_v2.json'))
P={p['name']:p for p in b}
S={}; FIX={}
for f in sorted(glob.glob(W+'research/scouts_*.py'), key=lambda x:int(x.split('_')[-1][:-3])):
    s=importlib.util.spec_from_file_location('m',f); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
    S.update(m.S); FIX.update(getattr(m,'FIX',{}))
miss=[n for n in S if n not in R]; assert not miss, miss
for n,t in S.items(): R[n]['scouts']=t
for n,fx in FIX.items():
    for k,v in fx.items():
        R[n][k]=v
        if k in V.get(n,{}): V[n][k]=v
for n,v in json.load(open(W+'research/inj_updates_dec25.json')).items(): P[n]['inj']=v
for n,fx in json.load(open(W+'research/age_fixes.json')).items():
    for k,v in fx['board'].items(): P[n][k]=v
    for k,v in fx['report'].items():
        R[n][k]=v
        if k in V.get(n,{}): V[n][k]=v
sz=json.load(open(W+'research/szumert_fix.json'))
for k,v in sz['board'].items(): P['Jakub Szumert'][k]=v
for k,v in sz['report'].items():
    R['Jakub Szumert'][k]=v
    if k in V['Jakub Szumert']: V['Jakub Szumert'][k]=v
# write-ups talk about the player, not his rank or tier (Dec 31)
import sys as _sys; _sys.path.insert(0,W+'research'); from clean_why import clean_why, clean_other, SPOT
_M=json.load(open(W+'research/why_manual.json'))
for _n,_r in R.items():
    if isinstance(_r.get('why'),str): _r['why']=_M.get(_n) or clean_why(_r['why'])
    for _k in ('role','str','weak','swing','improve','extra','scouts','off','def'):
        if isinstance(_r.get(_k),str): _r[_k]=clean_other(_r[_k])
    if _n in V:
        for _k in V[_n]:
            if _k in _r: V[_n][_k]=_r[_k]
for _p in b:
    for _k in ('outlook','note'):
        if isinstance(_p.get(_k),str): _p[_k]=clean_other(_p[_k])
json.dump(b,open(W+'board_current.json','w'),indent=0); json.dump(R,open(W+'reports_all.json','w'),indent=1,ensure_ascii=False); json.dump(V,open(W+'research/reports_v2.json','w'),indent=1,ensure_ascii=False)
print('scouts for',len(S),'players; field fixes for',len(FIX))
