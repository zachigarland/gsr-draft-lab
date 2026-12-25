"""Stock up / stock down: compares today's board to the board about a week ago.
Writes MAIN/stock/index.html and MAIN/graphics/stock-watch-<date>.png (a ready-to-post graphic).
    python3 statcomps/stock_build.py "Dec 24, 2026"
"""
import json, sys, os, html, re, unicodedata, subprocess, datetime as dt
W = '/home/claude/work/'; MAIN = '/home/claude/gsr-draft-lab/'; SITE = 'https://zachigarland.github.io/gsr-draft-lab/'
FONTS = '/tmp/claude-0/og/node_modules/@fontsource'
DATE = sys.argv[1] if len(sys.argv) > 1 else dt.date.today().strftime('%b %-d, %Y')
esc = lambda s: html.escape(str(s if s is not None else ''), quote=True)
def slug(s):
    s = unicodedata.normalize('NFD', s); s = re.sub(r'[\u0300-\u036f]', '', s).lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

b = sorted(json.load(open(W + 'board_current.json')), key=lambda p: p['rank'])
H = json.load(open(W + 'history.json'))
today = dt.date.today()
cut = (today - dt.timedelta(days=7)).isoformat()
keys = [k for k in sorted(H) if k <= cut] or sorted(H)[:1]
bk = keys[-1]; base = H[bk]
since = dt.date.fromisoformat(bk).strftime('%b %-d')
# moves are measured only among players on both boards, so new additions don't count as someone falling
both = [p for p in b if base.get(p['name'], {}).get('rank') is not None]
new = [p for p in b if base.get(p['name'], {}).get('rank') is None]
old_order = sorted(both, key=lambda p: base[p['name']]['rank'])
old_pos = {p['name']: i + 1 for i, p in enumerate(old_order)}
moves = []
for i, p in enumerate(both, 1):
    d = old_pos[p['name']] - i
    if d: moves.append((d, base[p['name']]['rank'], p))
up = sorted([m for m in moves if m[0] > 0], key=lambda m: (-m[0], m[2]['rank']))[:15]
dn = sorted([m for m in moves if m[0] < 0], key=lambda m: (m[0], m[2]['rank']))[:15]
new = sorted(new, key=lambda p: p['rank'])

def line(p):
    e = p.get('early') or ''
    m = re.search(r'through [A-Za-z]+ \d+: (.*?)(?:, [\d.]+ FG%|$)', e)
    return (m.group(1) if m else '')[:80]

def rows(lst, cls):
    out = ''
    for d, pr, p in lst:
        out += (f'<tr><td class="num"><b>{p["rank"]}</b></td><td class="pl"><a href="../players/{slug(p["name"])}/">{esc(p["name"])}</a>'
                f'<div class="small">{esc(p["team"])} · {esc(p.get("pos") or "")} · {esc(line(p))}</div></td>'
                f'<td class="num {cls}">{"&#9650;" if d > 0 else "&#9660;"} {abs(d)}</td><td class="num small">was {pr}</td></tr>')
    return out
newrows = ''.join(f'<tr><td class="num"><b>{p["rank"]}</b></td><td class="pl"><a href="../players/{slug(p["name"])}/">{esc(p["name"])}</a>'
                  f'<div class="small">{esc(p["team"])} · {esc(p.get("pos") or "")}</div></td><td class="num">NEW</td><td></td></tr>' for p in new)
thead = '<thead><tr><th class="num">Rk</th><th>Prospect</th><th class="num">Move</th><th class="num"></th></tr></thead>'
title = f"2027 NBA Draft Stock Watch: Risers and Fallers ({DATE}) | Gar's Scouting Report"
desc = f"Who moved on Gar's 2027 NBA Draft big board since {since}: the biggest risers, fallers and new prospects."
page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<script>try{{if(localStorage.getItem("gsrTheme")==="dark"){{document.documentElement.dataset.theme="dark";document.documentElement.style.background="#0B0B0C"}}}}catch(e){{}}</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{SITE}stock/"><meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{SITE}stock/"><meta property="og:image" content="{SITE}graphics/stock-watch-latest.png"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../tools/tools.css?v=20261219d"><script src="../tools/shell.js?v=20261223b" defer></script>
<style>.t td.pl a{{font-weight:700;color:var(--fg);text-decoration:none}}.t td.pl a:hover{{color:var(--accent)}}.up{{color:#1E8E3E;font-weight:700}}.dn{{color:#D71920;font-weight:700}}.cols{{display:grid;grid-template-columns:1fr 1fr;gap:24px}}@media(max-width:820px){{.cols{{grid-template-columns:1fr}}}}</style>
</head><body><div class="wrap">
<div class="hero"><div class="kicker">2027 NBA Draft</div><h1>Stock Watch</h1>
<p>Every move on my big board since {since}. Moves only count players who were on both boards, so new additions don't push anyone down. Rankings move when the film and the numbers say so. Click any name for his full scouting report and rank history.</p>
<p><a class="btn" href="../graphics/stock-watch-latest.png" download>Download the graphic</a> <a class="btn" href="../">Full big board</a></p></div>
<div class="cols"><section class="sec"><h2>Stock up</h2><div class="tbl"><table class="t">{thead}<tbody>{rows(up, "up") or '<tr><td colspan=4 class="small">No risers this week.</td></tr>'}</tbody></table></div></section>
<section class="sec"><h2>Stock down</h2><div class="tbl"><table class="t">{thead}<tbody>{rows(dn, "dn") or '<tr><td colspan=4 class="small">No fallers this week.</td></tr>'}</tbody></table></div></section></div>
<section class="sec"><h2>New on the board</h2><div class="tbl"><table class="t">{thead}<tbody>{newrows or '<tr><td colspan=4 class="small">No new prospects this week.</td></tr>'}</tbody></table></div></section>
</div></body></html>'''
os.makedirs(MAIN + 'stock', exist_ok=True)
open(MAIN + 'stock/index.html', 'w').write(page)

# graphic: top 6 risers, top 6 fallers
def gl(lst, cls):
    return ''.join(f'<div class="r"><b>{p["rank"]}</b><span class="n">{esc(p["name"])}<small>{esc(p["team"])}</small></span><em class="{cls}">{"&#9650;" if d > 0 else "&#9660;"} {abs(d)}</em></div>' for d, pr, p in lst[:6])
g = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Bebas;src:url({FONTS}/bebas-neue/files/bebas-neue-latin-400-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:600;src:url({FONTS}/barlow/files/barlow-latin-600-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:700;src:url({FONTS}/barlow/files/barlow-latin-700-normal.woff2)}}
@font-face{{font-family:Plex;font-weight:500;src:url({FONTS}/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}body{{width:1200px;height:1200px;background:#fff;font-family:Barlow;color:#111;position:relative}}
.top{{height:16px;background:#111}}.red{{height:6px;background:#D71920}}.hd{{padding:44px 56px 0}}.k{{font-family:Plex;font-size:18px;letter-spacing:5px;color:#D71920}}
h1{{font-family:Bebas;font-weight:400;font-size:120px;line-height:.9;margin-top:8px}}.sub{{font-family:Plex;font-size:17px;letter-spacing:2px;color:#55575C;margin-top:8px}}
.cols{{display:grid;grid-template-columns:1fr 1fr;gap:40px;padding:34px 56px 0}}.lab{{font-family:Bebas;font-size:48px;border-bottom:5px solid #111;padding-bottom:4px;margin-bottom:6px}}.lab.u{{color:#1E8E3E}}.lab.d{{color:#D71920}}
.r{{display:grid;grid-template-columns:84px 1fr 78px;align-items:center;height:96px;border-bottom:1px solid #DCDCE0}}.r b{{font-family:Bebas;font-weight:400;font-size:44px;color:#111}}
.n{{font-weight:700;font-size:28px;line-height:1.05}}.n small{{display:block;font-weight:600;font-size:17px;color:#55575C;margin-top:4px}}em{{font-style:normal;font-family:Plex;font-size:22px;text-align:right}}.up{{color:#1E8E3E}}.dn{{color:#D71920}}
.ft{{position:absolute;left:0;right:0;bottom:0;height:70px;background:#111;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 56px;font-family:Plex;font-size:20px;letter-spacing:1px}}
</style></head><body><div class="top"></div><div class="red"></div><div class="hd"><div class="k">GAR'S SCOUTING REPORT</div><h1>Stock Watch</h1><div class="sub">2027 NBA DRAFT BIG BOARD · MOVES SINCE {since.upper()}</div></div>
<div class="cols"><div><div class="lab u">Stock up</div>{gl(up, "up")}</div><div><div class="lab d">Stock down</div>{gl(dn, "dn")}</div></div>
<div class="ft"><span>@GarsFrontOffice</span><span>{esc(DATE.upper())}</span></div></body></html>"""
tmp = '/tmp/claude-0/og/stock'; os.makedirs(tmp, exist_ok=True); open(tmp + '/g.html', 'w').write(g)
os.makedirs(MAIN + 'graphics', exist_ok=True)
out = f'{MAIN}graphics/stock-watch-{today.isoformat()}.png'
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch({{executablePath:'/usr/bin/google-chrome'}});const p=await b.newPage({{viewport:{{width:1200,height:1200}}}});
await p.goto('file://{tmp}/g.html');await p.evaluate(()=>document.fonts.ready);await p.screenshot({{path:'{out}'}});await p.screenshot({{path:'{MAIN}graphics/stock-watch-latest.png'}});await b.close();}})();"""
open(tmp + '/run.js', 'w').write(js)
r = subprocess.run(['node', tmp + '/run.js'], capture_output=True, text=True, cwd='/tmp/claude-0/og')
print('stock watch:', len(up), 'up,', len(dn), 'down,', len(new), 'new since', since, (r.stderr or '')[-200:])
