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
# keep "I'm at N" in each why line equal to the player's current rank (moves happen often)
import re as _re
_rk={p['name']:p['rank'] for p in b}
for _n,_r in R.items():
    if _n in _rk and isinstance(_r.get('why'),str):
        _r['why']=_re.sub(r"I'm at \d+\b",f"I'm at {_rk[_n]}",_r['why'])
        if _n in V and isinstance(V[_n].get('why'),str): V[_n]['why']=_r['why']
json.dump(b,open(W+'board_current.json','w'),indent=0); json.dump(R,open(W+'reports_all.json','w'),indent=1,ensure_ascii=False); json.dump(V,open(W+'research/reports_v2.json','w'),indent=1,ensure_ascii=False)
print('scouts for',len(S),'players; field fixes for',len(FIX))
