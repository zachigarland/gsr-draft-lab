"""Prospect games page: upcoming college games with board prospects (next 7 days) and recent box lines (last 7 days).

Reads board_current.json and gamelogs.json, downloads the sportsdataverse schedule. Writes <out>/games/index.html.
    python3 statcomps/games_build.py /home/claude/gsr-draft-lab
"""
import json, sys, os, html, re, unicodedata, urllib.request, datetime as dt
import pandas as pd

W = '/home/claude/work/'
OUT = sys.argv[1] if len(sys.argv) > 1 else W + 'site'
SCHED = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_mens_college_basketball_schedules/mbb_schedule_2027.parquet'
SITE = 'https://garsfrontoffice.com/'
esc = lambda s: html.escape(str(s if s is not None else ''), quote=True)


def slug(s):
    s = unicodedata.normalize('NFD', s); s = re.sub(r'[\u0300-\u036f]', '', s).lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def key(s):
    s = unicodedata.normalize('NFD', str(s)); s = re.sub(r'[\u0300-\u036f]', '', s).lower()
    s = s.replace('saint ', 'st ').replace('state', 'st')
    return re.sub(r'[^a-z]', '', s)


board = sorted(json.load(open(W + 'board_current.json')), key=lambda p: p['rank'])
college = [p for p in board if p.get('cls') != 'Intl']
GL = json.load(open(W + 'gamelogs.json'))
ET = dt.timezone(dt.timedelta(hours=-5))
now = dt.datetime.now(ET)
today = now.date()

# upcoming
tmp = '/tmp/_sched.parquet'
urllib.request.urlretrieve(SCHED, tmp)
d = pd.read_parquet(tmp)
d['t'] = pd.to_datetime(d.date, utc=True).dt.tz_convert(ET)
up = d[(d.status_type_completed != True) & (d.t >= pd.Timestamp(now)) & (d.t < pd.Timestamp(now + dt.timedelta(days=7)))].sort_values('t')

by_team = {}
for p in college:
    by_team.setdefault(key(p['team']), []).append(p)


def team_players(row, side):
    for col in (f'{side}_location', f'{side}_short_display_name', f'{side}_display_name'):
        ps = by_team.get(key(row.get(col, '')))
        if ps: return ps
    return []


def plinks(ps):
    return ', '.join(f'<a href="../players/{slug(p["name"])}/">{p["rank"]}. {esc(p["name"])}</a>' for p in ps)


days = {}
for _, g in up.iterrows():
    ap, hp = team_players(g, 'away'), team_players(g, 'home')
    if not ap and not hp: continue
    best = min(p['rank'] for p in ap + hp)
    days.setdefault(g.t.date(), []).append((best, g, ap, hp))

up_html = []
for day in sorted(days):
    rows = []
    for best, g, ap, hp in sorted(days[day], key=lambda x: (x[1].t, x[0])):
        tv = g.get('broadcast_name') or g.get('broadcast') or ''
        at = 'vs' if g.get('neutral_site') else '@'
        rows.append(f'<tr><td class="num">{g.t.strftime("%-I:%M %p")}</td><td><b>{esc(g.away_location)}</b> {at} <b>{esc(g.home_location)}</b>'
                    f'<div class="small">{plinks(ap + hp)}</div></td><td>{esc(tv)}</td></tr>')
    lab = day.strftime('%A, %b %-d')
    up_html.append(f'<h3>{lab}</h3><div class="tbl"><table class="t"><thead><tr><th class="num">Time (ET)</th><th>Game and prospects</th><th>TV</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div>')

# recent box lines (last 7 days)
def gdate(s):
    m = dt.datetime.strptime(s + ' 2026', '%b %d %Y').date()
    return m if m.month >= 8 else m.replace(year=2027)


rec = {}
rank = {p['name']: p['rank'] for p in board}
for name, gl in GL.items():
    if name not in rank: continue
    for g in gl.get('games', []):
        try: gd = gdate(g['d'])
        except Exception: continue
        if (today - gd).days <= 7 and gd <= today:
            rec.setdefault(gd, []).append((rank[name], name, gl.get('team', ''), g))

rec_html = []
for day in sorted(rec, reverse=True):
    rows = ''.join(
        f'<tr><td class="num">{r}</td><td class="pl"><a href="../players/{slug(n)}/">{esc(n)}</a><div class="small">{esc(t)} {esc(g["ha"])} {esc(g["o"])}, {esc(g["res"])}</div></td>'
        f'<td class="num">{g["pts"]}</td><td class="num">{g["reb"]}</td><td class="num">{g["ast"]}</td><td class="num">{g["stl"]}</td><td class="num">{g["blk"]}</td>'
        f'<td class="num">{esc(g["fg"])}</td><td class="num">{esc(g["tp"])}</td><td class="num">{esc(g["ft"])}</td><td class="num">{g["mn"]}</td></tr>'
        for r, n, t, g in sorted(rec[day]))
    rec_html.append(f'<h3>{day.strftime("%A, %b %-d")}</h3><div class="tbl"><table class="t"><thead><tr><th class="num">Rk</th><th>Prospect</th><th class="num">PTS</th><th class="num">REB</th><th class="num">AST</th><th class="num">STL</th><th class="num">BLK</th><th class="num">FG</th><th class="num">3P</th><th class="num">FT</th><th class="num">MIN</th></tr></thead><tbody>{rows}</tbody></table></div>')

thru = max(rec) if rec else None
title = "2027 NBA Draft Prospect Games: Schedule and Box Scores | Gar's Front Office"
desc = "Upcoming college games with 2027 NBA Draft prospects from Gar's big board, plus each prospect's box score from the last week."
page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<script>try{{if(localStorage.getItem("gsrTheme")==="dark"){{document.documentElement.dataset.theme="dark";document.documentElement.style.background="#0B0B0C"}}}}catch(e){{}}</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{SITE}games/"><meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{SITE}games/"><meta property="og:image" content="{SITE}og-board.png"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../tools/tools.css?v=20261219d"><script src="../tools/shell.js?v=20270101d" defer></script>
<style>.t td.pl a,.t .small a{{font-weight:700;color:var(--fg);text-decoration:none}}.t .small a:hover,.t td.pl a:hover{{color:var(--accent)}}.t .small{{line-height:1.6}}h3{{margin:22px 0 8px}}</style>
</head><body><div class="wrap">
<div class="hero"><div class="kicker">2027 NBA Draft</div><h1>Prospect Games</h1>
<p>College games this week with players from my big board, and every prospect's box score from the last seven days. Box scores run through {thru.strftime("%b %-d") if thru else "the last update"}. Times are Eastern.</p></div>
<section class="sec"><h2>Upcoming games</h2>{"".join(up_html) or '<p class="small">No prospect games in the next seven days. The schedule picks back up after the holiday break.</p>'}</section>
<section class="sec"><h2>Last seven days</h2>{"".join(rec_html) or '<p class="small">No prospect games in the last seven days.</p>'}</section>
<p class="small">Schedule and box scores from ESPN via the sportsdataverse data project.</p>
</div></body></html>'''
os.makedirs(OUT + '/games', exist_ok=True)
open(OUT + '/games/index.html', 'w').write(page)
print('games page:', sum(len(v) for v in days.values()), 'upcoming games,', sum(len(v) for v in rec.values()), 'recent lines')

# score bar data: ESPN team id -> prospects on that team (rank, name, slug), read by tools/shell.js
ids = {}
for side in ('home', 'away'):
    for _, r in d[[f'{side}_id', f'{side}_location', f'{side}_short_display_name', f'{side}_display_name']].drop_duplicates().iterrows():
        for col in (f'{side}_location', f'{side}_short_display_name', f'{side}_display_name'):
            k = key(r[col])
            if k in by_team and str(r[f'{side}_id']) not in ids:
                ids[str(r[f'{side}_id'])] = [[p['rank'], p['name'], slug(p['name'])] for p in sorted(by_team[k], key=lambda p: p['rank'])]
                break
os.makedirs(OUT + '/data', exist_ok=True)
json.dump({'asof': today.isoformat(), 'teams': ids}, open(OUT + '/data/scorebar.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('scorebar teams', len(ids))
