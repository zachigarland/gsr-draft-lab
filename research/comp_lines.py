"""Replace the templated comp lines (which used the prospect's height for the comp) with facts about the comp himself:
his own college height and school, draft slot when known, and his NBA games and seasons."""
import json,re,collections,pandas as pd,sys
W='/home/claude/work/'
b=sorted(json.load(open(W+'board_current.json')),key=lambda p:p['rank']); R=json.load(open(W+'reports_all.json'))
d=json.load(open(W+'statcomps/similar_seasons.json'))
core=pd.read_parquet(W+'statcomps/core_all.parquet'); mbb=pd.read_parquet(W+'statcomps/mbb_seasons.parquet'); nba=pd.read_parquet(W+'statcomps/nba_seasons.parquet')
pool=collections.defaultdict(dict)
for v in d.values():
    for c in (v.get('nba_pool') or [])+(v.get('comps') or []):
        for k,x in c.items():
            if x is not None and k not in pool[c['name']]: pool[c['name']][k]=x
NUM='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split()
POS={'PG':'point guard','SG':'guard','G':'guard','SF':'wing','G-F':'wing','F-G':'wing','F':'forward','PF':'forward','F-C':'big','C-F':'big','C':'center'}
def facts(n):
    c=pool[n]; yr=int(c['season'][:4])+1 if c.get('season') else None
    mr=mbb[(mbb.name==n)&(mbb.season==yr)].sort_values('points',ascending=False) if yr else mbb.iloc[0:0]
    if mr.empty: mr=mbb[mbb.name==n].sort_values('points',ascending=False)
    aid=mr.iloc[0].athlete_id if len(mr) else None; team=mr.iloc[0].team if len(mr) else c.get('team')
    cr=core[core.athlete_id==aid] if aid is not None else core.iloc[0:0]
    if cr.empty: cr=core[core.display_name==n]
    cr=cr.assign(dd=(cr.season-(yr or 0)).abs()).sort_values('dd')
    hr=cr[cr.height.notna()]; ht=int(hr.iloc[0].height) if len(hr) else None
    pr=cr[cr.position_abbreviation.isin(list(POS))]; pos=POS[pr.iloc[0].position_abbreviation] if len(pr) else None
    if ht and (pos is None or (pos in ('guard','point guard') and ht>=81) or (pos=='center' and ht<=78)):
        pos='center' if ht>=83 else 'big' if ht>=81 else 'wing' if ht>=77 else 'guard'
    if ht and pos in ('guard','point guard') and ht>=79: pos='wing'
    if ht and pos=='forward' and ht>=84: pos='center'
    elif ht and pos=='forward' and ht>=82: pos='big'
    dr=cr[cr.draft_selection.notna()&cr.draft_year.notna()]
    pick=(int(dr.iloc[0].draft_year),int(dr.iloc[0].draft_selection)) if len(dr) else None
    ns=nba[(nba.name==n)&(nba.gp>0)]
    return dict(team=team,ht=ht,pos=pos or 'player',pick=pick,g=int(c.get('nba_g') or 0),s=ns.season.nunique(),last=int(ns.season.max()) if len(ns) else None,
                mpg=c.get('nba_mpg') or 0,tp=c.get('nba_tp') or 0,tpa=c.get('nba_tpa') or 0,pg=int(ns.gp.sum()))
W1='zero one two three four five six seven eight nine'.split()
def nw(k): return W1[k] if k<10 else str(k)
def line(n):
    f=facts(n); h=f"{f['ht']//12}'{f['ht']%12}\"" if f['ht'] else ''
    who=' '.join(x for x in [h,f['pos']] if x); art='an' if who[:1]=='8' else 'a'
    base=f"{art} {who}"+(f" out of {f['team']}" if f['team'] else '')
    act=f['last']==2027; g,s=f['g'],f['s']
    went=f"went {ordinal(f['pick'][1])} in {f['pick'][0]} and " if f['pick'] else ''
    if g==0: tail=f"who {went}never stuck in the NBA"
    else:
        verb='has played' if act else 'played'
        if g<60: tail=f"who {went}{verb} {nw(g)} NBA game{'s' if g!=1 else ''}"
        elif g<250: tail=f"who {went}{verb} {g} NBA games"+(f" over {nw(s)} season{'s' if s!=1 else ''}" if s else '')+(", mostly off the bench" if f['mpg']>=12 else ", mostly at the end of the bench")
        else:
            sh=' as a shooter' if f['tp']>=36 and f['tpa']>=2 else ''
            if f['mpg']>=22: tail=f"who {went}{'has held' if act else 'held'} a rotation spot{sh}"+(f" for {nw(s)} NBA seasons" if s else '')
            else: tail=f"who {went}{'has lasted' if act else 'lasted'}"+(f" {nw(s)} NBA seasons" if s else ' several NBA seasons')+f" off the bench{sh}"
    return base+' '+tail, f
def ordinal(k): return f"{k}{'th' if 10<=k%100<=20 else {1:'st',2:'nd',3:'rd'}.get(k%10,'th')}"
T=re.compile(r"(?P<last>[A-Z][\w.'’-]*(?: [A-Z][\w.'’-]*)?) is the (?P<role>ceiling|likely outcome|floor): an? \d'\d+(?:\.\d+)?\" (?:point guard|guard|wing|forward|center|player) who (?:had a strong college career but only got a short NBA look|bounced between the end of NBA benches and the G League|carved out a (?:shooting )?role off NBA benches for several seasons)\.")
out={}; checks=[]
for p in b:
    t=R[p['name']].get('why_comp') or ''
    names={'ceiling':p.get('boom'),'likely outcome':p.get('proj'),'floor':p.get('bust')}
    def rep(m):
        full=names[m.group('role')]; ln,f=line(full); checks.append((p['rank'],full,f,ln))
        return f"{m.group('last')} is the {m.group('role')}: {ln}."
    nt=T.sub(rep,t)
    if nt!=t: out[p['name']]=nt
json.dump(out,open(W+'research/comp_lines_dec25.json','w'),indent=1,ensure_ascii=False)
print(len(out),'players,',len(checks),'lines')
for x in checks[:int(sys.argv[1]) if len(sys.argv)>1 else 0]: print(x[0],x[1],'|',x[3],'| g',x[2]['g'],'pool g',x[2]['pg'])
bad=[x for x in checks if abs(x[2]['g']-x[2]['pg'])>5 or not x[2]['ht'] or not x[2]['team']]
print('mismatch/missing:',len(bad)); [print('  ',x[0],x[1],x[2]) for x in bad[:20]]
