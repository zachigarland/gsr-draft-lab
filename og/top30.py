"""Top 30 big board graphic for X posts (same layout every time).
Usage: python3 og/top30.py "Dec 6, 2026" [out.png]
Arrows compare to the last graphic made (og/last_top30.json), so they show movement between posts."""
import json, sys, os, html, subprocess
W = '/home/claude/work/'
sys.path.insert(0, W); import ringer_patch
TEAMS = ringer_patch.TEAMS
date = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else W + 'og/top30.png'
FONTS = '/tmp/claude-0/og/node_modules/@fontsource'
if not os.path.isdir(FONTS):
    os.makedirs('/tmp/claude-0/og', exist_ok=True)
    subprocess.run('cd /tmp/claude-0/og && npm i -s @fontsource/bebas-neue @fontsource/barlow @fontsource/ibm-plex-mono', shell=True, check=True)
b = sorted(json.load(open(W + 'board_current.json')), key=lambda p: p['rank'])[:30]
try: last = json.load(open(W + 'og/last_top30.json'))
except Exception: last = {}
TC = {'S': '#B5172E', 'A': '#E2500A', 'B': '#1F5FA8', 'C': '#2E8B57', 'D': '#B07D2B', 'E': '#0F8B8D', 'F': '#0F8B8D', 'W': '#7B61C9'}
TD = {'S': 'All-Star / starter', 'A': 'Starter / rotational piece', 'B': 'Rotational piece', 'C': 'Bench player', 'D': 'End of the roster', 'E': 'Drafted / G League', 'F': 'Drafted / G League', 'W': 'Watchlist'}
e = html.escape
def team(t):
    c = TEAMS.get(t)
    short = t.replace(' (Spain)', '').replace(' (France)', '').replace(' (Italy)', '')
    chip = f'<span class="chip" style="background:{c[1]};color:{c[2]}">{e(c[0])}</span>' if c else ''
    return chip, short
def mv(p):
    o = last.get(p['name'])
    if o is None: return '<span class="mv new">NEW</span>' if last else ''
    d = o - p['rank']
    return f'<span class="mv up">▲{d}</span>' if d > 0 else f'<span class="mv dn">▼{-d}</span>' if d < 0 else ''
def row(p):
    chip, short = team(p['team'])
    return (f'<div class="r"><div class="bar" style="background:{TC[p["tier"]]}"></div><div class="n">{p["rank"]}</div>'
            f'<div class="t"><div class="nm">{e(p["name"])}{mv(p)}</div><div class="sb">{chip}{e(short)} · {e(p["pos"])}</div></div></div>')
col1 = ''.join(row(p) for p in b[:15]); col2 = ''.join(row(p) for p in b[15:30])
tiers = [t for t in 'SABCDF' if any(p['tier'] == t for p in b)]
legend = ''.join(f'<span><i style="background:{TC[t]}"></i>Tier {t}: {TD[t]}</span>' for t in tiers)
F = FONTS
page = f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Bebas;src:url({F}/bebas-neue/files/bebas-neue-latin-400-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:500;src:url({F}/barlow/files/barlow-latin-500-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:700;src:url({F}/barlow/files/barlow-latin-700-normal.woff2)}}
@font-face{{font-family:Plex;font-weight:500;src:url({F}/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1080px;height:1350px;background:#fff;font-family:Barlow;color:#0E1A26;position:relative;overflow:hidden}}
.top{{height:12px;background:#0B2239}}
.hd{{padding:34px 48px 0;display:flex;justify-content:space-between;align-items:flex-end}}
.k{{font-family:Plex;font-weight:500;color:#1F5FA8;font-size:19px;letter-spacing:5px}}
h1{{font-family:Bebas;font-weight:400;font-size:92px;line-height:.9;color:#0B2239;margin-top:8px}}
h1 span{{color:#E2500A}}
.dt{{text-align:right;font-family:Plex;font-weight:500;font-size:17px;letter-spacing:2px;color:#5A6878;line-height:1.5}}
.dt b{{display:block;font-family:Bebas;font-weight:400;font-size:44px;letter-spacing:.5px;color:#0B2239;line-height:1}}
.cols{{display:grid;grid-template-columns:1fr 1fr;gap:0 28px;padding:22px 48px 0}}
.r{{display:flex;align-items:center;height:70px;border-bottom:1px solid #DCE3EB;gap:12px}}
.bar{{width:6px;height:48px;border-radius:3px;flex:0 0 6px}}
.n{{font-family:Bebas;font-size:42px;width:50px;text-align:center;color:#0B2239;flex:0 0 50px;padding-top:4px}}
.t{{min-width:0}}
.nm{{font-weight:700;font-size:25px;white-space:nowrap;line-height:1.1;color:#0B2239}}
.sb{{font-size:16px;color:#5A6878;margin-top:3px;white-space:nowrap;display:flex;align-items:center;gap:7px;font-weight:500}}
.chip{{font-family:Plex;font-weight:500;font-size:11.5px;padding:2px 6px;border-radius:4px;letter-spacing:.3px}}
.mv{{font-family:Plex;font-weight:500;font-size:14px;margin-left:8px;vertical-align:3px}}
.mv.up{{color:#1E8E4F}}.mv.dn{{color:#C8382E}}.mv.new{{color:#E2500A}}
.lg{{position:absolute;left:48px;right:48px;bottom:86px;display:flex;flex-wrap:wrap;gap:8px 22px;font-size:16px;color:#33414F;font-weight:500}}
.lg i{{display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:7px;vertical-align:-1px}}
.ft{{position:absolute;left:0;right:0;bottom:0;height:64px;background:#0B2239;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 48px;font-family:Plex;font-weight:500;font-size:19px;letter-spacing:1.5px}}
.ft span:last-child{{color:#C9D6E3;font-size:16px;letter-spacing:.5px}}
</style></head><body><div class="top"></div>
<div class="hd"><div><div class="k">GAR'S SCOUTING REPORT</div><h1>2027 BIG BOARD <span>TOP 30</span></h1></div><div class="dt">UPDATED<b>{e(date.upper())}</b></div></div>
<div class="cols"><div>{col1}</div><div>{col2}</div></div>
<div class="lg">{legend}</div>
<div class="ft"><span>@GarsFrontOffice</span><span>zachigarland.github.io/gsr-draft-lab</span></div></body></html>'''
hp = '/tmp/claude-0/og/top30.html'; open(hp, 'w').write(page)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1080,height:1350}},deviceScaleFactor:2}});await p.goto('file://{hp}');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({{path:'{out}'}});const w=await p.evaluate(()=>[...document.querySelectorAll('.nm')].filter(e=>e.scrollWidth>e.parentElement.clientWidth+1).map(e=>e.textContent));console.log('overflow',JSON.stringify(w));await b.close()}})()"""
open('/tmp/claude-0/og/shot30.js', 'w').write(js)
r = subprocess.run(['node', '/tmp/claude-0/og/shot30.js'], capture_output=True, text=True, cwd='/tmp/claude-0/og'); print(r.stdout.strip(), r.stderr.strip()[:300])
if '--commit' in sys.argv:
    json.dump({p['name']: p['rank'] for p in b}, open(W + 'og/last_top30.json', 'w'))
print('wrote', out)
