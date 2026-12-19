"""Big board graphic for X posts: top 60 in three columns with tier headers, same layout every time.
Usage: python3 og/bigboard.py "Dec 6, 2026" [out.png] [--commit]
Arrows compare to og/last_bigboard.json (the board in the last posted graphic). --commit saves this board as that baseline."""
import json, sys, os, html, subprocess
W = '/home/claude/work/'; N = 60
sys.path.insert(0, W); import ringer_patch
TEAMS = ringer_patch.TEAMS
args = [a for a in sys.argv[1:] if not a.startswith('--')]
date = args[0]; out = args[1] if len(args) > 1 else W + 'og/bigboard.png'
FONTS = '/tmp/claude-0/og/node_modules/@fontsource'
if not os.path.isdir(FONTS):
    os.makedirs('/tmp/claude-0/og', exist_ok=True)
    subprocess.run('cd /tmp/claude-0/og && npm i -s @fontsource/bebas-neue @fontsource/barlow @fontsource/ibm-plex-mono', shell=True, check=True)
b = sorted(json.load(open(W + 'board_current.json')), key=lambda p: p['rank'])[:N]
try: last = json.load(open(W + 'og/last_bigboard.json'))
except Exception: last = {}
TC = {'S': '#D71920', 'A': '#111111', 'B': '#36373B', 'C': '#55575C', 'D': '#6E7177', 'E': '#8F9297', 'F': '#8F9297', 'W': '#B0B2B6'}
TD = {'S': 'All-Star / starter', 'A': 'Starter / rotational piece', 'B': 'Rotational piece', 'C': 'Bench player', 'D': 'End of the roster', 'E': 'Drafted / G League', 'F': 'Drafted / G League', 'W': 'Watchlist'}
e = html.escape
def short(t): return t.replace(' (Spain)', '').replace(' (France)', '').replace(' (Italy)', '').replace('South East Melbourne Phoenix', 'SE Melbourne')
def mv(p):
    if not last: return ''
    o = last.get(p['name'])
    if o is None: return '<span class="mv new">NEW</span>'
    d = o - p['rank']
    return f'<span class="mv up">▲{d}</span>' if d > 0 else f'<span class="mv dn">▼{-d}</span>' if d < 0 else ''
items = []
for p in b:
    if not items or items[-1][1]['tier'] != p['tier']: items.append(('h', p))
    items.append(('p', p))
# split into 3 columns by height (header = 0.75 of a row), never ending a column on a header
H = lambda it: 0.75 if it[0] == 'h' else 1.0
tot = sum(map(H, items)); cols = [[], [], []]; c = 0; acc = 0
for k, it in enumerate(items):
    if c < 2 and acc + H(it) > tot / 3 + 0.4 and cols[c]:
        if cols[c][-1][0] == 'h': cols[c + 1].append(cols[c].pop())
        c += 1; acc = sum(map(H, cols[c]))
    cols[c].append(it); acc += H(it)
def cell(it):
    k, p = it
    if k == 'h':
        return f'<div class="th" style="--c:{TC[p["tier"]]}"><b>{"Watchlist" if p["tier"]=="W" else "Tier "+p["tier"]}</b><span>{e(TD[p["tier"]])}</span></div>'
    t = TEAMS.get(p['team'])
    chip = f'<span class="chip" style="background:{t[1]};color:{t[2]}">{e(t[0])}</span>' if t else ''
    return (f'<div class="r"><div class="n" style="color:{TC[p["tier"]]}">{p["rank"]}</div><div class="t"><div class="nm">{e(p["name"])}{'<span class="inj">INJ</span>' if p.get("inj") else ""}{'<span class="inj" style="background:#7B61C9">ANOTHER YR</span>' if p.get("ret") else ""}{mv(p)}</div>'
            f'<div class="sb">{chip}<span>{e(short(p["team"]))} · {e(p["pos"])}</span></div></div></div>')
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
.th{{display:flex;align-items:baseline;gap:10px;border-top:4px solid var(--c);margin-top:6px;padding:8px 0 4px;height:44px}}
.th b{{font-family:Bebas;font-weight:400;font-size:28px;color:var(--c);letter-spacing:.5px}}
.th span{{font-family:Plex;font-weight:500;font-size:13.5px;color:#5A6878;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.r{{display:flex;align-items:center;height:70px;border-bottom:1px solid #E3E8EE;gap:10px}}
.n{{font-family:Bebas;font-size:40px;width:46px;text-align:center;flex:0 0 46px;padding-top:3px}}
.t{{min-width:0;flex:1}}
.nm{{font-weight:700;font-size:23px;white-space:nowrap;line-height:1.1;color:#0B2239;overflow:hidden;text-overflow:ellipsis}}
.sb{{font-size:14.5px;color:#5A6878;margin-top:3px;white-space:nowrap;display:flex;align-items:center;gap:6px;font-weight:500;overflow:hidden}}
.sb span{{overflow:hidden;text-overflow:ellipsis}}
.chip{{font-family:Plex;font-weight:500;font-size:11px;padding:1px 5px;border-radius:4px;letter-spacing:.3px;flex:0 0 auto}}
.mv{{font-family:Plex;font-weight:500;font-size:13px;margin-left:7px;vertical-align:2px}}
.inj{{font-family:Plex;font-weight:500;font-size:12px;background:#C8382E;color:#fff;padding:1px 5px;border-radius:4px;margin-left:7px;vertical-align:3px}}
.mv.up{{color:#1E8E4F}}.mv.dn{{color:#C8382E}}.mv.new{{color:#E2500A}}
.ft{{position:absolute;left:0;right:0;bottom:0;height:66px;background:#0B2239;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 48px;font-family:Plex;font-weight:500;font-size:20px;letter-spacing:1.5px}}
.ft span:last-child{{color:#C9D6E3;font-size:17px;letter-spacing:.5px}}
</style></head><body><div class="top"></div>
<div class="hd"><div><div class="k">GAR'S SCOUTING REPORT</div><h1>2027 BIG BOARD <span>TOP {N}</span></h1></div><div class="dt">UPDATED<b>{e(date.upper())}</b></div></div>
<div class="cols">{colhtml}</div>
<div class="ft"><span>@GarsFrontOffice</span><span>Full board: zachigarland.github.io/gsr-draft-lab</span></div></body></html>'''
hp = '/tmp/claude-0/og/bigboard.html'; open(hp, 'w').write(page)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1440,height:1800}},deviceScaleFactor:2}});await p.goto('file://{hp}');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({{path:'{out}'}});
const r=await p.evaluate(()=>({{clip:[...document.querySelectorAll('.nm,.sb span,.th span')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),bottom:Math.max(...[...document.querySelectorAll('.col')].map(c=>c.getBoundingClientRect().bottom)),ft:document.querySelector('.ft').getBoundingClientRect().top}}));console.log(JSON.stringify(r));await b.close()}})()"""
open('/tmp/claude-0/og/shotbb.js', 'w').write(js)
r = subprocess.run(['node', '/tmp/claude-0/og/shotbb.js'], capture_output=True, text=True, cwd='/tmp/claude-0/og'); print(r.stdout.strip(), r.stderr.strip()[:300])
if '--commit' in sys.argv: json.dump({p['name']: p['rank'] for p in b}, open(W + 'og/last_bigboard.json', 'w'))
print('wrote', out)
