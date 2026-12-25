"""Link preview (1200x630) for the big board, red/black/grey/white. Top 10 with moves vs the board a week ago.
Writes MAIN/og-board.png and W/og_version.txt (used as ?v= so X and others refetch).
    python3 og/board_og.py "Dec 24, 2026"
"""
import json, sys, os, html, subprocess, datetime as dt
W = '/home/claude/work/'; MAIN = '/home/claude/gsr-draft-lab/'
FONTS = '/tmp/claude-0/og/node_modules/@fontsource'
DATE = sys.argv[1] if len(sys.argv) > 1 else dt.date.today().strftime('%b %-d, %Y')
e = lambda s: html.escape(str(s if s is not None else ''))
b = sorted(json.load(open(W + 'board_current.json')), key=lambda p: p['rank'])
H = json.load(open(W + 'history.json'))
cut = (dt.date.today() - dt.timedelta(days=7)).isoformat()
keys = [k for k in sorted(H) if k <= cut] or sorted(H)[:1]
base = H[keys[-1]] if keys else {}
rows = ''
for p in b[:10]:
    pr = base.get(p['name'], {}).get('rank')
    if pr is None: mv = '<em class="new">NEW</em>'
    elif pr > p['rank']: mv = f'<em class="up">&#9650; {pr - p["rank"]}</em>'
    elif pr < p['rank']: mv = f'<em class="dn">&#9660; {p["rank"] - pr}</em>'
    else: mv = '<em class="eq">&ndash;</em>'
    rows += f'<div class="r"><b>{p["rank"]}</b><span class="n">{e(p["name"])}<small>{e(p["team"])} · {e(p.get("pos") or "")}</small></span>{mv}</div>'
page = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Bebas;src:url({FONTS}/bebas-neue/files/bebas-neue-latin-400-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:600;src:url({FONTS}/barlow/files/barlow-latin-600-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:700;src:url({FONTS}/barlow/files/barlow-latin-700-normal.woff2)}}
@font-face{{font-family:Plex;font-weight:500;src:url({FONTS}/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}body{{width:1200px;height:630px;background:#fff;font-family:Barlow;color:#111;position:relative;overflow:hidden}}
.top{{height:14px;background:#111}}.red{{height:5px;background:#D71920}}
.l{{position:absolute;left:52px;top:70px;width:560px}}.k{{font-family:Plex;font-size:16px;letter-spacing:5px;color:#D71920}}
h1{{font-family:Bebas;font-weight:400;font-size:118px;line-height:.9;margin-top:14px}}h1 span{{color:#D71920;display:block}}
p{{font-size:28px;font-weight:600;color:#55575C;line-height:1.3;margin-top:22px}}
.h{{position:absolute;left:52px;bottom:46px;font-family:Barlow;font-weight:700;font-size:30px}}.d{{position:absolute;left:52px;bottom:22px;font-family:Plex;font-size:14px;letter-spacing:3px;color:#55575C}}
.rt{{position:absolute;right:52px;top:62px;width:470px}}.rt .lab{{font-family:Plex;font-size:13px;letter-spacing:4px;color:#55575C;border-top:4px solid #111;padding-top:10px;margin-bottom:6px}}
.r{{display:grid;grid-template-columns:46px 1fr 70px;align-items:center;height:47px;border-bottom:1px solid #DCDCE0}}
.r b{{font-family:Bebas;font-weight:400;font-size:34px;color:#D71920}}.n{{font-weight:700;font-size:23px;line-height:1}}.n small{{display:block;font-weight:600;font-size:14px;color:#55575C;margin-top:3px}}
em{{font-style:normal;font-family:Plex;font-size:15px;text-align:right}}.up{{color:#1E8E3E}}.dn{{color:#D71920}}.eq{{color:#8F9297}}.new{{color:#111}}
</style></head><body><div class="top"></div><div class="red"></div>
<div class="l"><div class="k">GAR'S SCOUTING REPORT</div><h1>2027 NBA Draft<span>Big Board</span></h1>
<p>{len(b)} prospects with live stats, game logs, NBA comps and outlet consensus.</p></div>
<div class="h">@GarsFrontOffice</div><div class="d">UPDATED {e(DATE.upper())}</div>
<div class="rt"><div class="lab">TOP 10 · MOVES VS LAST WEEK</div>{rows}</div></body></html>"""
tmp = '/tmp/claude-0/og/board'; os.makedirs(tmp, exist_ok=True)
open(tmp + '/og.html', 'w').write(page)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch({{executablePath:'/usr/bin/google-chrome'}});const p=await b.newPage({{viewport:{{width:1200,height:630}}}});
await p.goto('file://{tmp}/og.html');await p.evaluate(()=>document.fonts.ready);await p.screenshot({{path:'{MAIN}og-board.png'}});await b.close();}})();"""
open(tmp + '/run.js', 'w').write(js)
r = subprocess.run(['node', tmp + '/run.js'], capture_output=True, text=True, cwd='/tmp/claude-0/og')
if r.returncode: print(r.stderr[-400:]); sys.exit(1)
v = dt.date.today().strftime('%Y%m%d')
open(W + 'og_version.txt', 'w').write(v)
print('og-board.png', v)
