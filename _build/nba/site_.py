"""Page builder helpers for the /nba/ section."""
import json,os,re,html,shutil
from common import *
V='20261226c'
SITE='https://zachigarland.github.io/gsr-draft-lab/'
OUT=ROOT+'/nba/'
DB=json.load(open(W+'/nba_db.json')); LG=json.load(open(W+'/nba_league.json')); PL=DB['players']; DEAD=DB['dead']; TM=LG['teams']
esc=lambda s: html.escape(str('' if s is None else s),quote=True)
MON=['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
def dfmt(s,yr=True):
    if not s: return ''
    y,m,d=str(s)[:10].split('-'); return f"{MON[int(m)]} {int(d)}"+(f", {y}" if yr else '')
def sea(y): return f"{y-1}-{str(y)[2:]}"            # 2027 -> 2026-27
def money(v,dash='-'): return dash if v is None else (f"${int(round(v)):,}" if v>=0 else f"-${int(round(-v)):,}")
def mm(v,n=1,dash='-'):
    if v is None: return dash
    a=abs(v); s='-' if v<0 else ''
    return f"{s}${a/1e9:.2f}B" if a>=1e9 else f"{s}${a/1e6:.{n}f}M" if a>=1e6 else f"{s}${a/1e3:.0f}K" if a>=1000 else f"{s}${a:.0f}"
def num(v,n=1,dash='-'): return dash if v is None or v!=v else f"{v:,.{n}f}" if n else f"{int(round(v)):,}"
def sgn(v,n=1): return '-' if v is None or v!=v else f"{v:+.{n}f}"
def pc(v,n=1): return '-' if v is None else f"{100*v:.{n}f}"
def f3(v): return '-' if v is None else (f"{v:.3f}".lstrip('0') if v<1 else f"{v:.3f}")
PATHS=[]          # (path,title,priority) for the sitemap and the search index
# Links are written with placeholders (\x01 = /nba/, \x02 = site root) and turned into relative paths in write(), so a row can be reused on any page.
class Pg:
    def __init__(s,path): s.path=path.strip('/'); s.root='../'*(s.path.count('/')+2 if s.path else 1); s.n='' if not s.path else '../'*(s.path.count('/')+1)
    up='\x02'
    def nba(s,p=''): return '\x01'+p
    def fix(s,o): return re.sub('(href|src)="\x01"',lambda m: f'{m[1]}="{s.n or "./"}"',o).replace('\x01',s.n).replace('\x02',s.root)
CUR=Pg('')
def tl(a,full=False,cls='nba'):
    return f'<a class="{cls}" style="background:{TEAMS[a][2]}" href="{CUR.nba("teams/"+a.lower()+"/")}" title="{TNAME(a)}">{a}</a>' if a in TEAMS else esc(a or '')
def tn(a,nick=False): return f'<a class="tn" href="{CUR.nba("teams/"+a.lower()+"/")}">{esc(TEAMS[a][1] if nick else TNAME(a))}</a>' if a in TEAMS else esc(a or '')
def pl(k,name=None):
    k2=k if k in PL else K(k); p=PL.get(k2)
    return f'<a class="pn" href="{CUR.nba("players/"+p["slug"]+"/")}">{esc(name or p["name"])}</a>' if p else esc(name or k)
def sal(p,y=2027):
    for z in (p.get('c') or {}).get('y',[]):
        if z[0]==y: return z[1]
def opt(p,y):
    for z in (p.get('c') or {}).get('y',[]):
        if z[0]==y: return z[2]
OPTN={'P':'Player option','T':'Team option','M':'Mutual option','E':'Early termination option'}
def tag(t,c='',title=''): return f'<span class="tg {c}"{f" title={chr(34)}{esc(title)}{chr(34)}" if title else ""}>{esc(t)}</span>'
# ---------- tables ----------
def table(cols,rows,id='t',sort=None,filters=None,cls='',cap=None,limit=None,rank=False,foot=None,csv=True,search=None,note=None):
    """cols: (label,kind,title?) kind: t text, n number, h html, m money. rows: lists. A cell can be (display, sortvalue)."""
    ks=[c[1] for c in cols]
    o=[]
    bar=''
    if search or filters or csv:
        b=[]
        if search: b.append(f'<input type="search" class="nt-q" placeholder="{esc(search if isinstance(search,str) else "Search")}" aria-label="{esc(search if isinstance(search,str) else "Search")}">')
        for f in (filters or []):
            ci,lab,vals=f[0],f[1],f[2] if len(f)>2 else None
            if vals is None: vals=sorted({re.sub(r'<[^>]+>','',str(r[ci][0] if isinstance(r[ci],tuple) else r[ci])).strip() for r in rows}-{'','-'})
            b.append(f'<select class="nt-f" data-c="{ci+(1 if rank else 0)}" aria-label="{esc(lab)}"><option value="">{esc(lab)}</option>'+''.join(f'<option>{esc(v)}</option>' for v in vals)+'</select>')
        b.append('<span class="nt-n" aria-live="polite"></span>')
        if csv: b.append('<button type="button" class="nt-csv">Download CSV</button>')
        bar=f'<div class="nt-bar" data-for="{id}">{"".join(b)}</div>'
    o.append(bar+f'<div class="ntw"><table class="nt {cls}" id="{id}"'+(f' data-sort="{sort}"' if sort else '')+(f' data-limit="{limit}"' if limit else '')+(' data-rank="1"' if rank else '')+'>')
    if cap: o.append(f'<caption>{esc(cap)}</caption>')
    o.append('<thead><tr>'+('<th class="n rk0" scope="col">#</th>' if rank else '')+''.join(f'<th scope="col" class="{"n" if k in"nm" else "t"}"'+(f' title="{esc(c[2])}"' if len(c)>2 and c[2] else '')+f'>{esc(c[0])}</th>' for c,k in zip(cols,ks))+'</tr></thead><tbody>')
    for i,r in enumerate(rows):
        rc=''
        if isinstance(r,dict): rc=r.get('cls',''); r=r['r']
        t=[]
        for v,k in zip(r,ks):
            sv=None
            if isinstance(v,tuple): v,sv=v
            if k=='m': d=(money(v) if v else '-') if not isinstance(v,str) else v; sv=None
            elif k in('h',): d='' if v is None else str(v)
            elif k=='n': d='-' if v is None else str(v)
            else: d=esc(v)
            t.append(f'<td{" class=n" if k in"nm" else ""}'+(f' data-v="{esc(sv)}"' if sv is not None else '')+f'>{d}</td>')
        o.append(f'<tr{f" class={chr(34)}{rc}{chr(34)}" if rc else ""}>'+(f'<td class="n rk0">{i+1}</td>' if rank else '')+''.join(t)+'</tr>')
    o.append('</tbody>')
    if foot: o.append('<tfoot><tr>'+('<td></td>' if rank else '')+''.join(f'<td{" class=n" if k in"nm" else ""}>{money(v) if k=="m" and not isinstance(v,str) and v is not None else ("" if v is None else v)}</td>' for v,k in zip(foot,ks))+'</tr></tfoot>')
    o.append('</table></div>')
    if note: o.append(f'<p class="nnote">{note}</p>')
    return ''.join(o)
def tiles(items): return '<div class="tiles">'+''.join(f'<div class="tile"><span>{esc(a)}</span><b>{b}</b>{f"<i>{c}</i>" if c else ""}</div>' for a,b,*c_ in items for c in [c_[0] if c_ else ''])+'</div>'
def tabs(items,cur): return '<nav class="ntabs" aria-label="Views">'+''.join(f'<a href="{h}"{" aria-current=page" if h==cur or l==cur else ""}>{esc(l)}</a>' for l,h in items)+'</nav>'
def bars(rows,fmt=mm,mx=None,color='var(--fg)'):
    """Horizontal bars: (label html, value, note)"""
    m=mx or max(abs(r[1]) for r in rows) or 1
    return '<div class="bars">'+''.join(f'<div class="bar"><span class="bl">{r[0]}</span><span class="bt"><i style="width:{100*abs(r[1])/m:.1f}%;background:{r[3] if len(r)>3 else color}"></i></span><span class="bv">{fmt(r[1])}{f" <em>{r[2]}</em>" if len(r)>2 and r[2] else ""}</span></div>' for r in rows)+'</div>'
def linechart(series,xs,fmt=mm,h=260,w=900,labels=None,ymin=None,title='Chart'):
    """series: [(name,[values],css color,dash?)]"""
    vals=[v for s in series for v in s[1] if v is not None]; lo=min(vals) if ymin is None else ymin; hi=max(vals)*1.04; L_,R_,T_,B_=64,14,10,26
    X=lambda i: L_+(w-L_-R_)*i/(len(xs)-1); Y=lambda v: T_+(h-T_-B_)*(1-(v-lo)/(hi-lo))
    g=''.join(f'<line x1="{L_}" x2="{w-R_}" y1="{Y(lo+(hi-lo)*j/4):.1f}" y2="{Y(lo+(hi-lo)*j/4):.1f}" class="gl"/><text x="{L_-8}" y="{Y(lo+(hi-lo)*j/4)+4:.1f}" text-anchor="end">{fmt(lo+(hi-lo)*j/4)}</text>' for j in range(5))
    st=max(1,len(xs)//9); g+=''.join(f'<text x="{X(i):.1f}" y="{h-6}" text-anchor="middle">{x}</text>' for i,x in enumerate(xs) if i%st==0)
    p=''
    for s in series:
        d='';pen=False
        for i,v in enumerate(s[1]):
            if v is None: pen=False; continue
            d+=f"{'L' if pen else 'M'}{X(i):.1f} {Y(v):.1f}"; pen=True
        p+=f'<path d="{d}" fill="none" stroke="{s[2]}" stroke-width="2.5"{" stroke-dasharray="+chr(34)+"6 5"+chr(34) if len(s)>3 and s[3] else ""}/>'
    leg='<div class="lg">'+''.join(f'<span><i style="background:{s[2]}"></i>{esc(s[0])}</span>' for s in series)+'</div>' if len(series)>1 else ''
    return f'<figure class="cht">{leg}<svg viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}">{g}{p}</svg></figure>'
# ---------- navigation ----------
NAV=[('Scores','scores/',[('Scores','scores/'),('Schedule','schedule/'),('Standings','standings/'),('Playoff odds','playoff-odds/'),('NBA Cup','nba-cup/'),('2026 playoffs','playoffs/')]),
('Rumors','rumors/',[('Rumors','rumors/'),('Headlines','news/'),('Trade buzz','trade-candidates/'),('Injuries','injuries/')]),
('Teams','teams/',[('All teams','teams/'),('Depth charts','depth-charts/'),('Power rankings','power-rankings/'),('Front offices','front-offices/'),('Coaches','coaches/'),('Owners','ownership/'),('Arenas','arenas/'),('Expansion','expansion/')]),
('Players','players/',[('All players','players/'),('Rankings','rankings/'),('GM ratings','gm-ratings/'),('Compare','compare/'),('Bios','bios/'),('Colleges','colleges/'),('Countries','countries/'),('Jersey numbers','jerseys/')]),
('Stats','stats/',[('Player stats','stats/'),('Leaders','stats/leaders/'),('Team stats','stats/teams/'),('Lineups','stats/lineups/'),('Rookies','stats/rookies/'),('Shooting','stats/shooting/'),('Impact','stats/impact/'),('Referees','stats/referees/'),('All-time leaders','stats/all-time/')]),
('Salary cap','cap/',[('Cap tracker','cap/'),('Multi-year','cap/multi-year/'),('Aprons','cap/apron/'),('Luxury tax','cap/tax/'),('Cash','cap/cash/'),('Total AAV','cap/aav/'),('Exceptions','cap/exceptions/'),('Trade exceptions','cap/trade-exceptions/'),('Dead money','cap/dead-money/'),('By position','cap/positions/')]),
('Contracts','contracts/',[('All contracts','contracts/'),('Salary rankings','contracts/salaries/'),('Extensions','contracts/extensions/'),('Extension candidates','contracts/extension-candidates/'),('Options','contracts/options/'),('Two-way','contracts/two-way/'),('10-day','contracts/ten-day/'),('Non-guaranteed','contracts/non-guaranteed/'),('Trade kickers','contracts/trade-kickers/'),('No-trade','contracts/no-trade/'),('Best value','contracts/value/'),('Career earnings','contracts/earnings/')]),
('Free agents','free-agents/',[('2027','free-agents/'),('2028','free-agents/2028/'),('2029','free-agents/2029/'),('2030','free-agents/2030/'),('Available now','free-agents/available/'),('By team','free-agents/teams/'),('2026 signings','free-agents/signings/'),('Past signings','free-agents/history/'),('Predict 2027','free-agents/predict/'),('Offseason outlook','offseason/')]),
('Trades','trades/',[('Trades','trades/'),('Transactions','transactions/'),('Trade restrictions','trade-restrictions/'),('Deadlines','deadlines/'),('Fines and suspensions','fines/')]),
('Draft','draft/',[('2026 class','draft/'),('Future picks','draft/future-picks/'),('Rookie scale','draft/rookie-scale/'),('Draft history','draft/history/'),('By team','draft/teams/'),('Pick value','draft/pick-value/')]),
('Tools','tools/',[('Trade machine','trade-machine/'),('Roster manager','roster-manager/'),('Expansion draft','expansion-draft/'),('Calculators','calculators/'),('Compare','compare/'),('Predict free agency','free-agents/predict/')]),
('CBA','cba/',[('How the cap works','cba/'),('Cap history','cba/cap-history/'),('Max salaries','cba/maximum/'),('Minimum salaries','cba/minimum/'),('Exceptions','cba/exceptions/'),('Trade rules','cba/trades/'),('Tax and aprons','cba/tax/'),('FAQ','cba/faq/')]),
('History','history/',[('Awards','awards/'),('Champions','champions/'),('All-NBA teams','awards/all-nba/'),('All-Stars','awards/all-stars/'),('All-time earnings','contracts/earnings/all-time/'),('G League','g-league/')])]
def nav(path):
    p=path.strip('/')+'/' if path.strip('/') else ''
    best=None
    for g in NAV:
        for l,h in g[2]:
            if p==h or (p.startswith(h) and h not in('stats/','cap/','contracts/','free-agents/','draft/','cba/','players/','teams/')):
                if best is None or len(h)>best[1]: best=(g[0],len(h))
        if p.startswith(g[1]) and best is None: best=(g[0],len(g[1]))
    if p.startswith('compare/'): best=('Players',9)
    if p.startswith('free-agents/predict/'): best=('Free agents',9)
    cur=best[0] if best else None
    a='<nav class="nnav" aria-label="NBA sections"><a class="nh" href="'+CUR.nba('')+f'"{" aria-current=page" if not p else ""}>NBA</a>'+''.join(f'<a href="{CUR.nba(g[1])}"{" aria-current=true" if g[0]==cur else ""}>{g[0]}</a>' for g in NAV)+'</nav>'
    g=[g for g in NAV if g[0]==cur]
    if g: a+=f'<nav class="nsub" aria-label="{esc(cur)} pages">'+''.join(f'<a href="{CUR.nba(h)}"{" aria-current=page" if h==p else ""}>{esc(l)}</a>' for l,h in g[0][2])+'</nav>'
    return a
HEAD='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>try{if(localStorage.getItem("gsrTheme")==="dark"){document.documentElement.dataset.theme="dark";document.documentElement.style.background="#0B0B0C"}}catch(e){}</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
'''
def begin(path):
    global CUR
    CUR=Pg(path); return CUR
def write(path,title,desc,body,h1=None,kicker=None,intro=None,js='',data=None,src=None,pr=0.5,wide=False,crumb=None,stats=False,noindex=False,idx=None):
    c=Pg(path); up=c.root
    d=OUT+(c.path+'/' if c.path else ''); os.makedirs(d,exist_ok=True)
    url=SITE+'nba/'+(c.path+'/' if c.path else '')
    upd=f'Updated {dfmt(DB["asof"])}.'+(f' Stats through {dfmt(DB["statsThrough"])}.' if stats else '')
    ft=f'<p class="nfoot">{upd}{" Sources: "+src+"." if src else ""}</p>'
    o=HEAD+f'<title>{esc(title)}</title>\n<meta name="description" content="{esc(desc)}">\n<link rel="canonical" href="{url}">\n'+('<meta name="robots" content="noindex">\n' if noindex else '')
    o+=f'<meta property="og:title" content="{esc(title)}">\n<meta property="og:description" content="{esc(desc)}">\n<meta property="og:image" content="{SITE}tools/gars-logo-1024.png">\n<meta name="twitter:card" content="summary">\n'
    o+='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">\n'
    o+=f'<link rel="stylesheet" href="{up}tools/tools.css?v=20261215c">\n<link rel="stylesheet" href="{up}nba/nba.css?v={V}">\n<script src="{up}tools/shell.js?v={V}" defer></script>\n<script src="{up}nba/nba.js?v={V}" defer></script>\n'
    o+=js+'</head>\n<body class="nbap">\n<div class="wrap'+(' wide' if wide else '')+'">\n'+nav(c.path)+'\n<main>\n'
    if h1: o+='<header class="nhd">'+(f'<div class="kicker">{kicker}</div>' if kicker else '')+f'<h1>{h1}</h1>'+(f'<p>{intro}</p>' if intro else '')+'</header>\n'
    o+=body+'\n'+ft+'\n</main>\n</div>\n</body>\n</html>\n'
    if c.path in('trades','ownership'): # source text uses semicolons
        o=''.join(x if x.startswith('<script') else re.sub(r'(?<=>)[^<>]+(?=<)',lambda m: re.sub(r'(&#?\w+;)|;',lambda q: q[1] or ',',m[0]),x) for x in re.split(r'(<script.*?</script>)',o,flags=re.S))
    o=c.fix(o); open(d+'index.html','w',encoding='utf8').write(o)
    if not noindex: PATHS.append((c.path,idx or re.sub(r' \| .*','',title),pr))
    return len(o)
def redirect(path,to):
    c=Pg(path); os.makedirs(OUT+c.path,exist_ok=True); open(OUT+c.path+'/index.html','w').write(f'<!doctype html><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><link rel="canonical" href="{to}"><meta http-equiv="refresh" content="0;url={to}"><a href="{to}">Moved here</a>')
# ---------- money helpers ----------
SEASONS=[2027,2028,2029,2030,2031,2032]
CAPS={r['season']:r for r in facts('cap_history')}
# 2026-27 is set. Later seasons are projections.
CAPS[2027].update(cap=CAP,tax=TAX,apron1=AP1,apron2=AP2)
P28=dict(cap=176000000,tax=213000000,apron1=222000000,apron2=236000000)
CAPS[2028].update(P28)
for y in range(2029,2036):
    for k_ in('cap','tax','apron1','apron2'):
        if y in CAPS: CAPS[y][k_]=int(round(P28[k_]*1.05**(y-2028),-6))
def roster(a,std=None): return sorted([p for p in PL.values() if p['team']==a and (std is None or bool(p.get('two'))!=std)],key=lambda p:-(sal(p) or 0))
def payroll(a,y=2027): return sum(z[1] for p in PL.values() if p['team']==a and p.get('c') for z in p['c']['y'] if z[0]==y)
def deadm(a,y=2027): return sum(z[1] for d in DEAD if d['team']==a for z in d['y'] if z[0]==y)
def total(a,y=2027): return payroll(a,y)+deadm(a,y)
REPEAT={'BOS','DEN','GSW','LAC','LAL','MIL','PHX'}
def taxbill(pay,rep=False,y=2027,line=None):
    over=pay-(line or CAPS[y]['tax']); 
    if over<=0: return 0
    br=6064000*(CAPS[y]['cap']/CAP); r=[3.0,3.25,5.5,6.75] if rep else [1.0,1.25,3.5,4.75]; t=0; i=0
    while over>0:
        a=min(over,br); t+=a*(r[i] if i<4 else r[3]+.5*(i-3)); over-=a; i+=1
    return t
STAT=lambda v: ('Second apron','a2') if v>AP2 else ('First apron','a1') if v>AP1 else ('Tax','tx') if v>TAX else ('Over the cap','oc') if v>CAP else ('Under the cap','uc')
POSG=lambda p: {'PG':'G','SG':'G','G':'G','SF':'F','PF':'F','F':'F','C':'C'}.get(p.get('pos') or 'F','F')
PAY={a:total(a) for a in TEAMS}
def CUR_(p): return CUR.nba(p)
_deal={}
def deal(p):
    """Summary of the contract in force: start, end, years, total, yearly average."""
    if p['k'] in _deal: return _deal[p['k']]
    c=p.get('c'); 
    if not c: return {}
    ds=c.get('deals') or []; cur=[x for x in ds if x['s']<=2027]; nxt=[x for x in ds if x['s']>2027]; cur=cur[-1] if cur else None
    y=c['y']; h={r[0]:r[2] for r in p.get('sal',[])}
    end=(nxt[0]['s']-1) if nxt else y[-1][0]
    s=cur['s'] if cur else 2027
    if s<2027 and c['type']=='Minimum' and not(cur and cur.get('n') and cur['n']>1): s=2027
    now=[z for z in y if z[0]<=end]; past=[h.get(q) for q in range(s,2027)]
    if s==2027: tot=sum(z[1] for z in now)
    elif all(past): tot=sum(past)+sum(z[1] for z in now)
    elif cur and cur.get('tot'): tot=cur['tot']
    else: tot=None
    n=end-s+1
    d={'type':c['type'],'s':s,'e':end,'n':n,'tot':tot,'aav':(tot/n if tot else sum(z[1] for z in now)/len(now)),'left':len(y),'rem':sum(z[1] for z in y),'gtd':c.get('gtd') or None,'next':nxt[0] if nxt else None,'opt':[(z[0],z[2]) for z in y if z[2]]}
    _deal[p['k']]=d; return d
import value
VAL=value.run(PL,TM)

def rumorbox(team=None,k=None,n=6):
    """Own-words rumor items for one team or one player."""
    rs=[r for r in facts('rumors') if (team in r['teams'] if team else k in [K(p) for p in r['players']])][:n]
    if not rs: return ''
    return '<div class="nsec"><h2>Rumors</h2><a href="'+CUR.nba('rumors/')+'">All rumors</a></div><ul class="feed">'+''.join(f'<li>{esc(r["text"])}<span class="m">{tag(r["kind"])} {esc(r["src"])}, <a href="{r["url"]}" rel="noopener">via Hoops Rumors</a>. {dfmt(r["date"],False)}</span></li>' for r in rs)+'</ul>'
