"""Share card (1200x630 JPEG) for every player: rank, tier, stats, comps, stat strengths.
Original design, no photos. Writes main/players/<slug>/card.jpg. Usage: python3 og/player_cards.py "Dec 11, 2026" """
import json, sys, os, html, subprocess
W = '/home/claude/work/'; MAIN = '/home/claude/gsr-draft-lab/'
sys.path.insert(0, W); import ringer_patch, players_build as PB, charts_build as CB
TEAMS = ringer_patch.TEAMS
FONTS = '/tmp/claude-0/og/node_modules/@fontsource'
DATE = next((a for a in sys.argv[1:] if not a.startswith('--')), '') or ''
e = lambda s: html.escape(str(s if s is not None else ''))
TC = PB.TIERCOL; TN = PB.TIERDESC
b = json.load(open(W + 'board_current.json'))
CSS = f"""@font-face{{font-family:Bebas;src:url({FONTS}/bebas-neue/files/bebas-neue-latin-400-normal.woff2)}}
@font-face{{font-family:'Bebas Neue';src:url({FONTS}/bebas-neue/files/bebas-neue-latin-400-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:500;src:url({FONTS}/barlow/files/barlow-latin-500-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:700;src:url({FONTS}/barlow/files/barlow-latin-700-normal.woff2)}}
@font-face{{font-family:Plex;font-weight:500;src:url({FONTS}/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}body{{width:1200px;height:630px;background:#fff;font-family:Barlow;color:#111111;overflow:hidden;position:relative}}
.top{{height:10px;background:#111111}}.wrap{{padding:30px 48px 0;display:grid;grid-template-columns:150px 1fr;gap:28px}}
.rk{{font-family:Bebas;font-size:150px;line-height:.82;text-align:center;display:flex;flex-direction:column;align-items:center}}.rk small{{display:block;font-family:Plex;font-size:14px;letter-spacing:3px;color:#5A6878;margin-bottom:6px}}
.tier{{display:inline-block;margin-top:10px;font-family:Plex;font-size:15px;color:#fff;padding:4px 10px;border-radius:6px}}
.nm{{display:flex;align-items:center;gap:18px}}h1{{font-family:Bebas;font-weight:400;font-size:76px;line-height:.9;color:#111111}}
.meta{{font-size:22px;color:#5A6878;margin-top:8px;font-weight:500}}.inj{{display:inline-block;background:#C8382E;color:#fff;font-family:Plex;font-size:14px;padding:2px 8px;border-radius:5px;margin-left:10px;vertical-align:4px}}
.stats{{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-top:22px}}.stats div{{background:#F6F8FB;border:1px solid #DCE3EB;border-radius:10px;padding:8px 10px}}
.stats span{{display:block;font-family:Plex;font-size:13px;color:#5A6878}}.stats b{{font-family:Bebas;font-weight:400;font-size:40px;color:#111111;line-height:1}}
.row2{{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px}}.lab{{font-family:Plex;font-size:13px;letter-spacing:2px;color:#5A6878;margin-bottom:6px}}
.comps div{{font-size:21px;margin:2px 0}}.comps i{{font-style:normal;font-family:Plex;font-size:13px;color:#5A6878;display:inline-block;width:78px}}
.chips span{{display:inline-block;background:rgba(30,142,79,.12);border:1px solid rgba(30,142,79,.4);border-radius:999px;padding:4px 12px;font-size:17px;margin:0 6px 6px 0}}.chips b{{font-family:Plex;font-size:14px;color:#1E8E4F;margin-left:6px}}
.why{{margin-top:16px;font-size:20px;line-height:1.35;color:#2B3946;border-left:4px solid #D71920;padding-left:12px}}
.pb{{display:grid;grid-template-columns:210px 1fr 34px;gap:8px;align-items:center;font-size:16px;margin:3px 0}}.pb .t{{height:12px;background:#EDF1F6;border-radius:4px;overflow:hidden}}.pb .t i{{display:block;height:100%;border-radius:4px}}.pb b{{font-family:Plex;font-size:14px;text-align:right}}
.ft{{position:absolute;left:0;right:0;bottom:0;height:56px;background:#111111;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 48px;font-family:Plex;font-size:18px;letter-spacing:1px}}.ft span:last-child{{color:#B0B2B6;font-size:15px}}"""
def card(p):
    s = p.get('sl') or {}; a = p.get('adv') or {}; sw = p.get('sw') or {}
    st = [('PTS', s.get('pts')), ('REB', s.get('reb')), ('AST', s.get('ast')), ('STL', s.get('stl')), ('BLK', s.get('blk')),
          ('TS%', a.get('ts')), ('3P%', s.get('tp'))]
    stats = ''.join(f'<div><span>{k}</span><b>{"-" if v is None else f"{float(v):.1f}"}</b></div>' for k, v in st) if s else ''
    allr = sw.get('all') or []
    pick = allr[:4] + [x for x in allr[-2:] if x not in allr[:4] and x[1] <= 30]
    strengths = ''.join(f'<div class="pb"><span>{e(l)}</span><span class="t"><i style="width:{max(v,2)}%;background:{"#1E8E4F" if v>=70 else "#C8382E" if v<=30 else "#8FA3B8"}"></i></span><b>{v}</b></div>' for l, v in pick)
    R = json.load(open(W + 'reports_all.json')).get(p['name'], {})
    why = (R.get('why') or p.get('note') or '')
    why = why if len(why) <= 170 else why[:167].rsplit(' ', 1)[0] + '...'
    meta = ' · '.join(x for x in [p['team'], p.get('pos'), p.get('ht'), p.get('cls')] if x)
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="top"></div>
<div class="wrap"><div class="rk"><small>GAR'S RANK</small><span style="color:{TC.get(p['tier'], '#111111')}">{p['rank']}</span><span class="tier" style="background:{TC.get(p['tier'], '#999')}">{'Watchlist' if p['tier']=='W' else 'Tier '+p['tier']}</span></div>
<div><div class="nm">{CB.avatar(p, TEAMS).replace('width="64" height="64"', 'width="84" height="84"')}<div><h1>{e(p['name'])}{'<span class="inj">INJ</span>' if p.get('inj') else ''}{'<span class="inj" style="background:#55575C">ANOTHER YEAR</span>' if p.get('ret') else ''}</h1><div class="meta">{e(meta)} · {e(TN.get(p['tier'], ''))}</div></div></div>
<div class="stats">{stats}</div>{'' if s else ('<div class="why" style="border-color:#C8382E">' + (('Injured: ' + e(p.get('inj')) + '. ') if p.get('inj') else 'No 2026-27 games yet. ') + e((p.get('stats') or '')[:150]) + '</div>')}
<div class="row2"><div class="comps"><div class="lab">NBA COMPS</div><div><i>CEILING</i>{e(p.get('boom'))}</div><div><i>LIKELY</i>{e(p.get('proj'))}</div><div><i>FLOOR</i>{e(p.get('bust'))}</div></div>
<div><div class="lab">{('PERCENTILE VS ' + sw.get('grp', '').upper() + ' ON THE BOARD') if strengths else ''}</div>{strengths}</div></div>
<div class="why">{e(why)}</div></div></div>
<div class="ft"><span>GAR'S FRONT OFFICE · GARSFRONTOFFICE.COM</span><span>2027 BIG BOARD · {e(DATE.upper())}</span></div></body></html>"""
tmp = '/tmp/claude-0/og/cards'; os.makedirs(tmp, exist_ok=True)
jobs = []
# --changed: only redo cards whose rank, tier, comps, tags or note changed, plus missing cards (keeps the repo small)
CHANGED = '--changed' in sys.argv
STATE = W + 'og/cards_state.json'
try: state = json.load(open(STATE))
except Exception: state = {}
key = lambda p: json.dumps([p['rank'], p['tier'], p.get('boom'), p.get('proj'), p.get('bust'), bool(p.get('inj')), bool(p.get('ret')), p.get('pos'), p.get('team')])
newstate = {}
for p in b:
    newstate[p['name']] = key(p)
    if CHANGED and state.get(p['name']) == key(p) and os.path.exists(f"{MAIN}players/{PB.slug(p['name'])}/card.jpg"):
        continue
    sl = PB.slug(p['name']); hp = f'{tmp}/{sl}.html'; open(hp, 'w').write(card(p))
    os.makedirs(f'{MAIN}players/{sl}', exist_ok=True); jobs.append([hp, f'{MAIN}players/{sl}/card.jpg'])
json.dump(jobs, open(f'{tmp}/jobs.json', 'w'))
js = f"""const {{chromium}}=require('playwright');(async()=>{{const jobs=require('{tmp}/jobs.json');const b=await chromium.launch({{executablePath:'/usr/bin/google-chrome'}});const p=await b.newPage({{viewport:{{width:1200,height:630}}}});
for(const [h,o] of jobs){{await p.goto('file://'+h);await p.evaluate(()=>document.fonts.ready);await p.screenshot({{path:o,type:'jpeg',quality:84}});}}await b.close();console.log('cards',jobs.length);}})();"""
open(f'{tmp}/run.js', 'w').write(js)
r = subprocess.run(['node', f'{tmp}/run.js'], capture_output=True, text=True, cwd='/tmp/claude-0/og')
print((r.stdout + r.stderr).strip()[-300:])
if r.returncode == 0: json.dump(newstate, open(STATE, 'w'))
