"""Mock draft graphic: all picks in three columns. Usage: python3 og/mockdraft.py marketing/mock.md "Dec 31, 2026" out.png"""
import re, sys, html, subprocess, json
W = '/home/claude/work/'
src, date, out = sys.argv[1], sys.argv[2], sys.argv[3]
FONTS = '/tmp/claude-0/og/node_modules/@fontsource'
NBA = {'Atlanta Hawks':('ATL','#C8102E','#fff'),'Boston Celtics':('BOS','#007A33','#fff'),'Brooklyn Nets':('BKN','#000','#fff'),'Charlotte Hornets':('CHA','#1D1160','#00A2B8'),'Chicago Bulls':('CHI','#CE1141','#fff'),'Cleveland Cavaliers':('CLE','#860038','#FDBB30'),'Dallas Mavericks':('DAL','#00538C','#fff'),'Denver Nuggets':('DEN','#0E2240','#FEC524'),'Detroit Pistons':('DET','#C8102E','#fff'),'Golden State Warriors':('GSW','#1D428A','#FFC72C'),'Houston Rockets':('HOU','#CE1141','#fff'),'Indiana Pacers':('IND','#002D62','#FDBB30'),'LA Clippers':('LAC','#C8102E','#fff'),'Los Angeles Lakers':('LAL','#552583','#FDB927'),'Memphis Grizzlies':('MEM','#5D76A9','#fff'),'Miami Heat':('MIA','#98002E','#fff'),'Milwaukee Bucks':('MIL','#00471B','#EEE1C6'),'Minnesota Timberwolves':('MIN','#0C2340','#78BE20'),'New Orleans Pelicans':('NOP','#0C2340','#C8102E'),'New York Knicks':('NYK','#006BB6','#F58426'),'Oklahoma City Thunder':('OKC','#007AC1','#fff'),'Orlando Magic':('ORL','#0077C0','#fff'),'Philadelphia 76ers':('PHI','#006BB6','#fff'),'Phoenix Suns':('PHX','#1D1160','#E56020'),'Portland Trail Blazers':('POR','#E03A3E','#fff'),'Sacramento Kings':('SAC','#5A2D81','#fff'),'San Antonio Spurs':('SAS','#000','#C4CED4'),'Toronto Raptors':('TOR','#CE1141','#fff'),'Utah Jazz':('UTA','#002B5C','#F9A01B'),'Washington Wizards':('WAS','#002B5C','#E31837')}
picks = []
for m in re.finditer(r'^\*\*(\d+)\. (.+?)(?: \(via (\w+)\))?: (.+?), ([A-Z/]+), (.+?)\*\*$', open(src).read(), re.M):
    picks.append(dict(n=int(m[1]), team=m[2], via=m[3], name=m[4], pos=m[5], school=m[6]))
assert len(picks) == 60, len(picks)
e = html.escape
items = []
for p in picks:
    if p['n'] in (1, 31): items.append(('h', 'Round 1' if p['n'] == 1 else 'Round 2'))
    items.append(('p', p))
H = lambda it: 0.75 if it[0] == 'h' else 1.0
cols = [[], [], []]; per = sum(map(H, items)) / 3; acc = 0; c = 0
for it in items:
    if c < 2 and acc + H(it) > per * (c + 1) + 0.4 and cols[c]:
        c += 1
        if cols[c - 1][-1][0] == 'h': cols[c].append(cols[c - 1].pop())
    cols[c].append(it); acc += H(it)
def cell(it):
    k, p = it
    if k == 'h': return f'<div class="th"><b>{p}</b></div>'
    ab, bg, fg = NBA[p['team']]
    via = f' <i>via {p["via"]}</i>' if p['via'] else ''
    return (f'<div class="r"><div class="n">{p["n"]}</div><span class="tm" style="background:{bg};color:{fg}">{ab}</span>'
            f'<div class="t"><div class="nm">{e(p["name"])}</div><div class="sb">{e(p["school"])} · {e(p["pos"])}{via}</div></div></div>')
colhtml = ''.join('<div class="col">' + ''.join(cell(i) for i in col) + '</div>' for col in cols)
F = FONTS
page = f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Bebas;src:url({F}/bebas-neue/files/bebas-neue-latin-400-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:500;src:url({F}/barlow/files/barlow-latin-500-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:700;src:url({F}/barlow/files/barlow-latin-700-normal.woff2)}}
@font-face{{font-family:Plex;font-weight:500;src:url({F}/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1440px;height:1800px;background:#fff;font-family:Barlow;color:#0E1A26;position:relative;overflow:hidden}}
.top{{height:12px;background:#0B2239}}
.hd{{padding:30px 48px 0;display:flex;justify-content:space-between;align-items:flex-end}}
.k{{font-family:Plex;font-weight:500;color:#1F5FA8;font-size:20px;letter-spacing:5px}}
h1{{font-family:Bebas;font-weight:400;font-size:96px;line-height:.9;color:#0B2239;margin-top:8px}}
h1 span{{color:#E2500A}}
.dt{{text-align:right;font-family:Plex;font-weight:500;font-size:17px;letter-spacing:2px;color:#5A6878;line-height:1.5}}
.dt b{{display:block;font-family:Bebas;font-weight:400;font-size:46px;letter-spacing:.5px;color:#0B2239;line-height:1}}
.cols{{display:grid;grid-template-columns:repeat(3,1fr);gap:0 30px;padding:20px 48px 0}}
.th{{border-top:4px solid #E2500A;margin-top:6px;padding:8px 0 4px;height:44px}}
.th b{{font-family:Bebas;font-weight:400;font-size:30px;color:#0B2239;letter-spacing:.5px}}
.r{{display:flex;align-items:center;height:68px;border-bottom:1px solid #E3E8EE;gap:10px}}
.n{{font-family:Bebas;font-size:38px;width:42px;text-align:center;flex:0 0 42px;padding-top:3px;color:#0B2239}}
.tm{{font-family:Plex;font-weight:500;font-size:13px;width:46px;text-align:center;padding:4px 0;border-radius:5px;flex:0 0 46px;letter-spacing:.5px}}
.t{{min-width:0;flex:1}}
.nm{{font-weight:700;font-size:22px;white-space:nowrap;line-height:1.1;color:#0B2239;overflow:hidden;text-overflow:ellipsis}}
.sb{{font-size:14.5px;color:#5A6878;margin-top:3px;white-space:nowrap;font-weight:500;overflow:hidden;text-overflow:ellipsis}}
.sb i{{font-style:normal;color:#8A96A3}}
.ft{{position:absolute;left:0;right:0;bottom:0;height:66px;background:#0B2239;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 48px;font-family:Plex;font-weight:500;font-size:20px;letter-spacing:1.5px}}
.ft span:last-child{{color:#C9D6E3;font-size:17px;letter-spacing:.5px}}
</style></head><body><div class="top"></div>
<div class="hd"><div><div class="k">GAR'S SCOUTING REPORT</div><h1>2027 NBA MOCK DRAFT <span>2 ROUNDS</span></h1></div><div class="dt">UPDATED<b>{e(date.upper())}</b></div></div>
<div class="cols">{colhtml}</div>
<div class="ft"><span>@GarsFrontOffice</span><span>Run your own mock: zachigarland.github.io/gsr-draft-lab/mock</span></div></body></html>'''
hp = '/tmp/claude-0/og/mock.html'; open(hp, 'w').write(page)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1440,height:1800}},deviceScaleFactor:2}});await p.goto('file://{hp}');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({{path:'{out}'}});
const r=await p.evaluate(()=>({{clip:[...document.querySelectorAll('.nm,.sb')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),bottom:Math.max(...[...document.querySelectorAll('.col')].map(c=>c.getBoundingClientRect().bottom))}}));console.log(JSON.stringify(r));await b.close()}})()"""
open('/tmp/claude-0/og/shotmock.js', 'w').write(js)
r = subprocess.run(['node', '/tmp/claude-0/og/shotmock.js'], capture_output=True, text=True, cwd='/tmp/claude-0/og'); print(r.stdout.strip(), r.stderr.strip()[:300]); print('wrote', out)
