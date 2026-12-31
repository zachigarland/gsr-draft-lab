"""Dec 25 comp fixes: swap four comps that were clear misfits (name collisions or big height gaps), and rewrite the
templated comp lines with facts about each comp (his own height, school, draft slot, NBA games and seasons)."""
import json,re,sys
W='/home/claude/work/'
exec(open(W+'research/comp_lines.py').read().split("T=re.compile")[0])
sys.path.insert(0,W+'statcomps'); from comp_roles import ROLE
CH={'Najai Hines':{'proj':"Day'Ron Sharpe"},'Trevin Jirak':{'boom':'Kelly Olynyk','proj':'Moritz Wagner'},'Brady Koehler':{'boom':'Myles Turner','proj':'Jalen Smith'},'Kayden Mingo':{'boom':'Immanuel Quickley'},'Dedan Thomas Jr.':{'boom':'Tyus Jones'},'Moustapha Thiam':{'boom':'Mo Bamba'},'Zvonimir Ivisic':{'boom':'Jock Landale'},'Austin Goosby':{'proj':'Shake Milton'},'Blue Cain':{'boom':'Norman Powell'},'Juke Harris':{'boom':'Rodney Hood'}}
T=re.compile(r"(?P<last>[A-Z][\w.'’-]*(?: [A-Z][\w.'’-]*)?) is the (?P<role>ceiling|likely outcome|floor): an? \d'\d+(?:\.\d+)?\" (?:point guard|guard|wing|forward|center|player) who (?:had a strong college career but only got a short NBA look|bounced between the end of NBA benches and the G League|carved out a (?:shooting )?role off NBA benches for several seasons)\.")
RW={'boom':'ceiling','proj':'likely outcome','bust':'floor'}
def last(n):
    t=n.split(); return t[-2] if t[-1].rstrip('.') in ('Jr','II','III','Sr','IV') else t[-1]
SEG=re.compile(r"([A-Z][\w.'’-]*(?:[ -][A-Z][\w.'’-]*)?) is the (ceiling|likely outcome|floor): ")
def segments(t):
    ms=list(SEG.finditer(t)); out=[]
    for i,m in enumerate(ms):
        end=ms[i+1].start() if i+1<len(ms) else (t.find(' All three came',m.end()) if t.find(' All three came',m.end())>0 else len(t))
        out.append((m.start(),end,m.group(2)))
    return out
def desc(n): return ROLE.get(n) or line(n)[0]
P={p['name']:p for p in b}; log=[]
for name,ch in CH.items():
    p=P[name]; t=R[name]['why_comp']
    for k,new in ch.items():
        role=RW[k]; seg=[s for s in segments(t) if s[2]==role][0]
        new_s=f"{last(new)} is the {role}: {desc(new)}."; trail=t[seg[1]:]
        t=t[:seg[0]]+new_s+(' ' if trail and not trail.startswith(' ') else '')+trail.lstrip(' ') if trail else t[:seg[0]]+new_s
        log.append((name,role,p[k],'->',new)); p[k]=new
    R[name]['why_comp']=re.sub(r'\s+',' ',t).strip()
n2=0
for p in b:
    t=R[p['name']].get('why_comp') or ''; names={'ceiling':p.get('boom'),'likely outcome':p.get('proj'),'floor':p.get('bust')}
    nt=T.sub(lambda m:f"{m.group('last')} is the {m.group('role')}: {line(names[m.group('role')])[0]}.",t)
    if nt!=t: R[p['name']]['why_comp']=nt; n2+=1
json.dump(b,open(W+'board_current.json','w'),indent=0); json.dump(R,open(W+'reports_all.json','w'),indent=1,ensure_ascii=False)
for x in log: print(*x)
print('templated lines rewritten for',n2,'players')
for n in CH: print('\n'+n+':',R[n]['why_comp'])
