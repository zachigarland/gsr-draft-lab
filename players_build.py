"""Builds one static page per prospect (players/<slug>/index.html), a players index page and the sitemap.
Static HTML on purpose: Google reads it without running any JavaScript.
Usage: python3 players_build.py <out_root> "<Nov 25, 2026>" <2026-11-25>
<out_root> is the site folder (the one that holds index.html)."""
import json, os, re, sys, html, unicodedata
W = os.path.dirname(os.path.abspath(__file__)) + '/'
SITE = 'https://zachigarland.github.io/gsr-draft-lab/'
V = '20261224a'
TIERNAME = {'S': 'Tier S', 'A': 'Tier A', 'B': 'Tier B', 'C': 'Tier C', 'D': 'Tier D', 'E': 'Tier E', 'F': 'Tier F', 'W': 'Watchlist'}
TIERDESC = {'S': 'All-Star / starter', 'A': 'Starter / rotational piece', 'B': 'Rotational piece', 'C': 'Bench player', 'D': 'End of the roster', 'E': 'Drafted / G League', 'F': 'Drafted / G League', 'W': 'Watchlist'}
OUTLETS = [('espn', 'ESPN'), ('br', 'Bleacher Report'), ('cbs', 'CBS Sports'), ('ndr', 'NBA Draft Room'),
           ('tk', 'Tankathon'), ('fs', 'FanSided'), ('ho', 'HoopObsession'), ('sv', 'Sam Vecenie'), ('tpm', 'TPM consensus (71 boards)')]

import charts_build as CB
def esc(s): return html.escape(str(s if s is not None else ''), quote=True)
def slug(s):
    s = unicodedata.normalize('NFD', s); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
def grp(pos):
    p = pos.upper()
    if ('C' in p or 'PF' in p) and 'SF' not in p: return 'B'
    if 'PG' in p or p in ('SG', 'SG/PG'): return 'G'
    return 'W'
def load(path, default):
    try: return json.load(open(path))
    except Exception: return default

def team_tag(team, TEAMS):
    t = TEAMS.get(team)
    if not t: return f'<span class="tm" style="background:#E6EBF1;color:#33414F">{esc(team[:4].upper())}</span>'
    return f'<span class="tm" style="background:{t[1]};color:{t[2]}">{esc(t[0])}</span>'

def age_txt(p):
    if p.get('age') is None: return ''
    return ('about ' if p.get('age_est') else '') + f"{float(p['age']):.1f}"

PAGE_CSS = """
.pctb .r{display:grid;grid-template-columns:minmax(0,220px) minmax(0,1fr) 34px;gap:10px;align-items:center;font-size:13.5px;margin:4px 0}
.pctb .t{height:12px;background:var(--panel-2);border-radius:4px;overflow:hidden}.pctb .t i{display:block;height:100%;border-radius:4px}
.pctb b{font-family:var(--mono);font-size:12px;text-align:right;color:var(--navy)}
.pctb .t0{display:flex;justify-content:space-between;font-family:var(--mono);font-size:10.5px;color:var(--muted)}.pctb .t0 em{font-style:normal}
@media (max-width:520px){.pctb .r{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 28px;font-size:12.5px}}

.nmrow{display:flex;gap:14px;align-items:center;min-width:0}.nmrow>div{min-width:0}.av{flex:0 0 auto;border-radius:14px}
@media (max-width:640px){.av{width:48px;height:48px}}
.phot{margin:0 0 12px}.phot img{max-width:100%;border-radius:10px;display:block}.phot figcaption{font-size:12px;color:var(--muted);margin-top:4px}
.yt{margin:0 0 12px}.yt iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:10px}

.swl{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
.swc{border-radius:999px;padding:4px 10px;font-size:13px;border:1px solid var(--line)}
.swc b{font-family:var(--mono);font-size:12px;margin-left:4px}
.swc.g{background:rgba(30,142,79,.10);border-color:rgba(30,142,79,.35)} .swc.g b{color:var(--up)}
.swc.r{background:rgba(200,56,46,.08);border-color:rgba(200,56,46,.3)} .swc.r b{color:var(--down)}
.advrow{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
.advrow div{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:6px 8px}
.advrow span{display:block;font-family:var(--mono);font-size:10.5px;color:var(--muted)} .advrow b{font-size:17px;color:var(--navy)}
@media (max-width:640px){.advrow{grid-template-columns:repeat(3,minmax(0,1fr))}}
.smallwarn{background:#FFF6E5;border:1px solid #F0D9A8;border-radius:8px;padding:6px 10px;font-size:13px;color:#7A5300}

.glog{width:100%;border-collapse:collapse;font-size:13px;min-width:720px}
.glog th,.glog td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
.glog th{font-family:var(--mono);font-size:11px;color:var(--muted);font-weight:500;background:var(--panel)}
.glog .num{text-align:right;font-family:var(--mono)}
.glog td.w{color:var(--up)} .glog td.l{color:var(--down)}
.glog tr.best td{background:var(--accent-soft)}
.glog .gsc{color:var(--navy);font-weight:600}

.crumb{font-size:13px;color:var(--muted);margin:14px 0 0}
.crumb a{color:var(--muted)}
.ph{display:grid;grid-template-columns:auto 1fr auto;gap:18px;align-items:center;padding:16px 0 18px;border-bottom:1px solid var(--line)}
.ph .rk{font-family:var(--display);font-size:78px;line-height:.9;color:var(--tierc,var(--navy));text-align:center;min-width:86px}
.ph{position:relative;border-top:6px solid var(--team,var(--navy));border-radius:12px 12px 0 0;padding-inline:14px;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--team) 22%,transparent) 1.2px,transparent 1.6px) 0 0/9px 9px,linear-gradient(180deg,color-mix(in srgb,var(--team) 14%,transparent),transparent 85%)}
.ph .rk small{display:block;font-family:var(--mono);font-size:11px;letter-spacing:.8px;color:var(--muted)}
.ph h1{font-family:var(--display);font-weight:400;font-size:clamp(40px,6vw,60px);line-height:.95;margin:0;color:var(--navy)}
.ph .meta{margin-top:6px;font-size:15px;color:var(--muted);display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ph .tiers{display:flex;flex-direction:column;gap:6px;align-items:flex-end}
.tierpill{font-family:var(--display);font-size:18px;letter-spacing:.4px;color:#fff;padding:4px 12px;border-radius:6px}
.strip{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:1px solid var(--line);border-radius:10px;margin:16px 0;background:var(--panel)}
.strip>div{padding:12px 14px;border-left:1px solid var(--line)}.strip>div:first-child{border-left:0}
.strip .lab{display:block;margin-bottom:4px}
.strip b{font-family:var(--display);font-weight:400;font-size:28px;color:var(--navy)}
.strip span.s{display:block;font-size:12.5px;color:var(--muted)}
.lay{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:24px;align-items:start}
.sec{margin-bottom:22px}
.sec h2{margin:0 0 8px}
.sec p{margin:6px 0;font-size:15.5px;line-height:1.55}
.sec h4{font-family:var(--mono);font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:var(--muted);margin:14px 0 4px;font-weight:500}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.badges{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 8px}
.badge{border:1px solid var(--line);background:#fff;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:600}
.comps{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--line);border-radius:8px;overflow:hidden;margin:6px 0}
.comps>div{padding:10px 12px;border-left:1px solid var(--line);background:#fff}.comps>div:first-child{border-left:0}
.comps span{display:block;font-family:var(--mono);font-size:10.5px;letter-spacing:.6px;text-transform:uppercase;color:var(--muted)}
.comps b{font-size:16px}
.sct{display:inline-block;color:#fff;font-family:var(--mono);font-size:10.5px;letter-spacing:.5px;text-transform:uppercase;padding:2px 7px;border-radius:4px}.sctbl td{vertical-align:top}
.side .card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px;margin-bottom:14px}
.side .card h3{margin-bottom:6px}
.side a.pl{display:flex;gap:8px;align-items:center;padding:6px 0;text-decoration:none;color:var(--fg);border-top:1px solid var(--line)}
.side a.pl:first-of-type{border-top:0}
.side a.pl b{font-family:var(--display);font-weight:400;font-size:20px;color:var(--navy);min-width:26px;text-align:center}
.side a.pl:hover span.n{color:var(--accent)}
.cta{display:flex;gap:8px;flex-wrap:wrap}
.cta a{text-decoration:none}
.lastg{background:#FFF7F2;border:1px solid #F3D3BF;border-radius:8px;padding:8px 12px;font-size:14.5px;margin:8px 0}
.srcs{font-size:13px;word-break:break-word}
.srcs li{margin:4px 0}
.pn{display:flex;justify-content:space-between;gap:10px;margin-top:20px;flex-wrap:wrap}
.pn a{text-decoration:none;font-weight:600}
@media (max-width:900px){.lay{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.ph{grid-template-columns:auto 1fr}.ph .tiers{grid-column:1/-1;flex-direction:row;align-items:center}.ph .rk{font-size:60px;min-width:64px}
  .strip{grid-template-columns:1fr 1fr}.strip>div:nth-child(3){border-left:0}.strip>div:nth-child(n+3){border-top:1px solid var(--line)}
  .grid2,.comps{grid-template-columns:1fr}.comps>div{border-left:0;border-top:1px solid var(--line)}.comps>div:first-child{border-top:0}}
"""
TIERCOL = {'S': '#D71920', 'A': '#111111', 'B': '#36373B', 'C': '#55575C', 'D': '#6E7177', 'E': '#8F9297', 'F': '#8F9297', 'W': '#B0B2B6'}

def head(title, desc, url, depth, extra_ld, og=None):
    up = '../' * depth
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>try{{if(localStorage.getItem("gsrTheme")==="dark"){{document.documentElement.dataset.theme="dark";document.documentElement.style.background="#0B0B0C"}}}}catch(e){{}}</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{og or (SITE + 'og-board.png')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}tools/tools.css?v={V}">
<script src="{up}tools/shell.js?v={V}" defer></script>
<style>{PAGE_CSS}</style>
<script type="application/ld+json">{json.dumps(extra_ld, ensure_ascii=False)}</script>
</head>
<body>
<div class="wrap">
"""

def stat_table(p, e):
    sl = p.get('sl') or {}
    if not sl.get('g'): return ''
    lg = sl.get('lg') or 'NCAA'
    def f(v, pct=False):
        if v is None: return '-'
        return f"{v:.1f}" if isinstance(v, (int, float)) else esc(v)
    cols = [('G', sl.get('g')), ('MIN', e.get('mp') if e else None), ('PTS', sl.get('pts')), ('REB', sl.get('reb')), ('AST', sl.get('ast')),
            ('STL', sl.get('stl')), ('BLK', sl.get('blk')), ('FG%', sl.get('fg')), ('3P%', sl.get('tp')), ('FT%', sl.get('ft')),
            ('TS%', (e.get('ts') or 0) * 100 if e and e.get('ts') else None)]
    th = ''.join(f'<th class="num">{c}</th>' for c, _ in cols)
    td = ''.join(f'<td class="num">{(str(v) if c=="G" else f(v))}</td>' for c, v in cols)
    per36 = ''
    if e and e.get('p36'):
        per36 = (f'<tr><td class="small">Per 36 min</td><td class="num">-</td><td class="num">36.0</td><td class="num">{e["p36"]:.1f}</td>'
                 f'<td class="num">{e["r36"]:.1f}</td><td class="num">{e["a36"]:.1f}</td><td class="num">{e["s36"]:.1f}</td>'
                 f'<td class="num">{e["b36"]:.1f}</td><td class="num" colspan="4"></td></tr>')
    return (f'<div class="scrollx"><table class="tbl"><tr><th>2026-27</th>{th}</tr>'
            f'<tr><td>{esc(lg)}</td>{td}</tr>{per36}</table></div>')


TIERC = {'Star': '#D71920', 'Starter': '#111111', 'Rotation': '#55575C', 'Bench': '#6E7177', 'Fringe': '#9AA6B2', 'Early career': '#B0B2B6'}
def ordn(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"
def statprofile_html(p):
    sw, a = p.get('sw'), p.get('adv')
    if not sw or not a: return ''
    chip = lambda lab, pc, cls: f'<span class="swc {cls}">{esc(lab)} <b>{ordn(pc)}</b></span>'
    st = ''.join(chip(l, v, 'g') for l, v in sw['str']) or '<span class="small">Nothing in the top 30% yet.</span>'
    wk = ''.join(chip(l, v, 'r') for l, v in sw['weak']) or '<span class="small">Nothing in the bottom 30%.</span>'
    adv = (f'<div class="advrow"><div title="True shooting: scoring efficiency counting threes and free throws"><span>TS%</span><b>{a["ts"] if a["ts"] is not None else "-"}</b></div><div title="Effective field goal %: a three counts as 1.5 makes"><span>eFG%</span><b>{a["efg"] if a["efg"] is not None else "-"}</b></div>'
           f'<div title="Share of his shots taken from three"><span>3PA rate</span><b>{a["tpar"] if a["tpar"] is not None else "-"}</b></div><div title="Free throw attempts per shot attempt"><span>FTA rate</span><b>{a["ftr"] if a["ftr"] is not None else "-"}</b></div>'
           f'<div title="Assists per turnover"><span>AST/TO</span><b>{a["ato"] if a["ato"] is not None else "-"}</b></div><div title="Average game score: about 10 is an average game, 20+ is a big one"><span>Game score</span><b>{a["gsc"]}</b></div></div>')
    warn = ('<p class="smallwarn">Small sample: under 6 games or under 15 minutes a game, so these percentiles can swing a lot.</p>' if sw.get('small') else '')
    return ('<section class="sec"><h2>Stat profile</h2>'
            f'<p class="small">Percentiles against the {sw["n"]} {esc(sw["grp"])} on my board with 3 or more games. Three-point % needs 15 attempts and free throw % needs 12.</p>'
            + warn + f'<h4>Stat strengths</h4><div class="swl">{st}</div><h4>Stat weaknesses</h4><div class="swl">{wk}</div>'
            + '<h4>Every stat, percentile at his position</h4>' + CB.pct_svg(sw) + '<h4>Advanced</h4>' + adv + '</section>')

def gamelog_html(gl):
    if not gl or not gl.get('games'): return ''
    G = gl['games']; best = max(G, key=lambda x: x['sc'])
    rows = ''.join(
        f'<tr{" class=\"best\"" if x is best else ""}><td>{esc(x["d"])}</td><td>{esc(x["ha"])} {esc(x["o"])}</td><td class="{"w" if x["res"][0]=="W" else "l"}">{esc(x["res"])}</td>'
        f'<td class="num">{x["mn"]}</td><td class="num">{x["fg"]}</td><td class="num">{x["tp"]}</td><td class="num">{x["ft"]}</td>'
        f'<td class="num">{x["reb"]}</td><td class="num">{x["ast"]}</td><td class="num">{x["stl"]}</td><td class="num">{x["blk"]}</td>'
        f'<td class="num">{x["to"]}</td><td class="num"><b>{x["pts"]}</b></td><td class="num gsc">{x["sc"]:.1f}</td></tr>'
        for x in reversed(G))
    avg = sum(x['sc'] for x in G) / len(G)
    return ('<section class="sec"><h2>2026-27 game log</h2>'
            f'<p class="small">Every game this season, newest first, from ESPN box scores through {esc(gl.get("thru", ""))}. '
            f'Game score (GmSc) rolls a box score into one number: about 10 is an average game, 20 or more is a big one. His average is {avg:.1f}. '
            'His best game is highlighted.</p>' + CB.gamescore_svg(gl) + '<p class="small" style="margin-top:2px">Game score by game, oldest to newest. Orange is his best game, the dashed line is his average. Hover a bar for the box score.</p>'
            '<div class="scrollx"><table class="glog"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th class="num">MIN</th>'
            '<th class="num">FG</th><th class="num">3PT</th><th class="num">FT</th><th class="num">REB</th><th class="num">AST</th>'
            '<th class="num">STL</th><th class="num">BLK</th><th class="num">TO</th><th class="num">PTS</th><th class="num">GmSc</th></tr></thead>'
            f'<tbody>{rows}</tbody></table></div></section>')

def stat_comps_html(name, SC):
    v = SC.get(name)
    if not v or v.get('status') != 'ok': return ''
    rows = ''
    for c in v['comps']:
        pk = f"No. {c['pick']} pick · " if c.get('pick') else ''
        best = f", best {c['best_ppg']} ppg" if c.get('best_ppg') else ''
        rows += (f'<tr><td class="num"><b>{int(c["sim"])}</b></td><td><b>{esc(c["name"])}</b><br><span class="small">{esc(c["college"])} {c["season"]-1}-{str(c["season"])[2:]} · {esc(c["ht"])} · age {c["age"]}</span></td>'
                 f'<td>{esc(c["line"])}</td><td><span class="sct" style="background:{TIERC.get(c["tier"], "#999")}">{esc(c["tier"])}</span><br>'
                 f'<span class="small">{pk}{c["nba_g"]} games, {c["nba_ppg"]} ppg{best}</span></td></tr>')
    yr = v.get('season', '')
    note = '' if yr == '2026-27' else f' He has not played this season, so this uses his {esc(yr)} numbers.'
    return (f'<section class="sec"><h2>Stat comps</h2><p class="small">College seasons since 2006 that look most like his {esc(yr)} season '
            f'({esc(v["season_line"])} in {v["games"]} games). Matched on size, age and per-40 production, '
            f'with stats scaled to each season so older eras compare fairly. Only players who reached the NBA count. '
            f'Match is out of 100.{note}</p>'
            f'<div class="scrollx"><table class="tbl sctbl"><tr><th class="num">Match</th><th>Player</th><th>That college season</th><th>NBA result</th></tr>{rows}</table></div>'
            f'<p class="small">These come from the numbers only. The comps above are mine from watching him.</p></section>')

def xpost(p, url):
    from urllib.parse import quote
    t = f"{p['name']} ({p['team']}) is No. {p['rank']} on @GarsFrontOffice's 2027 NBA Draft board."
    if p.get('ret'): t += " Tagged as needing another year."
    if p.get('boom'): t += f" Ceiling: {p['boom']}. Likely: {p.get('proj') or '-'}."
    t += " Full report:"
    return 'https://x.com/intent/post?text=' + quote(t[:250]) + '&url=' + quote(url)

def changelog_html(p, H, iso=None):
    """Dated list of every rank change, from history.json snapshots plus today's board."""
    import datetime as _dt
    snaps = [(d, H[d].get(p['name'], {}).get('rank')) for d in sorted(H)]
    if iso and (not snaps or snaps[-1][0] != iso): snaps.append((iso, p['rank']))
    elif snaps: snaps[-1] = (snaps[-1][0], p['rank'])
    rows, prev = [], None
    for d, r in snaps:
        if r is None: continue
        lab = _dt.date.fromisoformat(d).strftime('%b %-d, %Y')
        if prev is None: rows.append((lab, f'No. {r} on the first saved board' if d == min(H) else f'Added at No. {r}', ''))
        elif r != prev:
            ch = prev - r
            rows.append((lab, f'No. {prev} to No. {r}', ('up' if ch > 0 else 'down') + f' {abs(ch)}'))
        prev = r
    if not rows: return ''
    li = ''.join(f'<tr><td>{esc(a)}</td><td>{esc(b)}</td><td class="num {"up" if c.startswith("up") else "dn" if c else ""}">{esc(c.capitalize())}</td></tr>' for a, b, c in reversed(rows))
    return '<h4>Change log</h4><div class="tbl"><table class="t"><thead><tr><th>Date</th><th>Move</th><th class="num">Change</th></tr></thead><tbody>' + li + '</tbody></table></div>'

def player_page(p, ctx):
    R, TEAMS, E, LG, txt = ctx['R'], ctx['TEAMS'], ctx['E'], ctx['LG'], ctx['txt']
    r = R.get(p['name'], {})
    s = slug(p['name']); url = f'{SITE}players/{s}/'
    e = E.get(p['name'])
    tier = p.get('tier', 'W')
    title = f"{p['name']} Scouting Report, 2027 NBA Draft | Gar's Scouting Report"
    why = r.get('why') or p.get('note', '')
    desc = f"No. {p['rank']} on Gar's 2027 NBA Draft big board. {p['name']} ({p['pos']}, {p['team']}): {why}"[:300]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "ProfilePage", "name": title, "url": url, "dateModified": ctx['iso'],
         "mainEntity": {"@type": "Person", "name": p['name'], "affiliation": {"@type": "SportsTeam", "name": p['team']},
                        "jobTitle": "Basketball player", "description": why}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "2027 Big Board", "item": SITE},
            {"@type": "ListItem", "position": 2, "name": "Players", "item": SITE + 'players/'},
            {"@type": "ListItem", "position": 3, "name": p['name'], "item": url}]}]}
    _card = os.path.exists(f'/home/claude/gsr-draft-lab/players/{s}/card.jpg')
    out = [head(title, desc, url, 2, ld, og=(f'{SITE}players/{s}/card.jpg' if _card else None))]
    out.append(f'<div class="crumb"><a href="../../">2027 Big Board</a> › <a href="../">Players</a> › {esc(p["name"])}</div>')
    meta = ' · '.join(x for x in [esc(p['pos']), esc(p.get('ht', '')), (esc(p['wt']) + ' lbs') if p.get('wt') else '', esc(p.get('cls', '')),
                                  ('draft-night age ' + age_txt(p)) if age_txt(p) else ''] if x)
    _tc = (TEAMS.get(p['team']) or (None, '#0B2239'))[1]
    out.append(f'''<div class="ph" style="--team:{_tc};--tierc:{TIERCOL.get(tier, '#0B2239')}"><div class="rk"><small>GAR RANK</small>{p["rank"]}</div>
      <div class="nmrow">{CB.avatar(p, TEAMS)}<div><h1>{esc(p["name"])}</h1>{('<div class="injb">Injured: '+esc(p["inj"])+'</div>') if p.get("inj") else ""}<div class="meta">{team_tag(p["team"], TEAMS)} <b style="color:var(--fg)">{esc(p["team"])}</b> · {meta}</div></div></div>
      <div class="tiers"><span class="tierpill" style="background:{TIERCOL.get(tier, "#999")}">{TIERNAME.get(tier, tier)}</span>{('<span class="tierpill" style="background:#111111" title="' + ('My take: he should play another season overseas before entering the draft' if p.get('cls') == 'Intl' else 'My take: he should go back to school for another year. He may be ready, but with NIL money I think staying is the better move') + '">Needs another year</span>') if p.get("ret") else ""}</div></div>''')
    cons = p.get('consensus'); delta = p.get('delta')
    mv = p.get('move') or ''
    mvhead = re.match(r'^(Up \d+|Down \d+|Same spot|New)', mv)
    out.append(f'''<div class="strip">
      <div><span class="lab">Gar rank</span><b>No. {p["rank"]}</b><span class="s">{TIERNAME.get(tier, tier)}: {TIERDESC.get(tier, "")}</span></div>
      <div><span class="lab">Outlet consensus</span><b>{f"{cons:.1f}" if isinstance(cons, (int, float)) else "-"}</b><span class="s">{p.get("outlets") or 0} outlets ranked him</span></div>
      <div><span class="lab">Gar vs outlets</span><b class="{"up" if (delta or 0) > 0 else "down" if (delta or 0) < 0 else ""}">{f"{delta:+.1f}" if isinstance(delta, (int, float)) else "-"}</b><span class="s">+ means I have him higher</span></div>
      <div><span class="lab">Movement</span><b style="font-size:22px">{esc(mvhead.group(1) if mvhead else "-")}</b><span class="s">since the Dec 6 board</span></div></div>''')
    out.append('<div class="lay"><main>')
    # stats
    out.append('<section class="sec"><h2>2026-27 stats</h2>' + (stat_table(p, e) or '<p class="small">No 2026-27 games yet.</p>'))
    if p.get('early'): out.append(f'<p class="small">{esc(p["early"])}</p>')
    lg = LG.get(p['name'])
    if lg:
        tp = f", {lg['tpm']}-{lg['tpa']} from three" if lg.get('tpa') else ''
        out.append(f'<div class="lastg"><b>Last game:</b> {lg["pts"]} points, {lg["reb"]} rebounds, {lg["ast"]} assists, {lg["stl"]} steals, {lg["blk"]} blocks in {lg["min"]} minutes{tp}.</div>')
    out.append('</section>')
    out.append(statprofile_html(p))
    out.append(gamelog_html(ctx.get('GL', {}).get(p['name'])))
    # report
    if r:
        out.append('<section class="sec"><h2>Scouting report</h2>')
        out.append('<div class="badges">' + ''.join(f'<span class="badge">{esc(b)}</span>' for b in r.get('badges', [])) + '</div>')
        out.append(f'<p><b>Why No. {p["rank"]}:</b> {esc(r.get("why", ""))}</p>')
        if r.get('role'): out.append(f'<p><b>Projected NBA role:</b> {esc(r["role"])}</p>')
        out.append(f'<div class="grid2"><div><h4>Offense</h4><p>{esc(r.get("off", ""))}</p></div><div><h4>Defense</h4><p>{esc(r.get("def", ""))}</p></div></div>')
        out.append(f'<div class="grid2"><div><h4>Strengths</h4><p>{esc(r.get("str", ""))}</p></div><div><h4>Weaknesses</h4><p>{esc(r.get("weak", ""))}</p></div></div>')
        if r.get('improve'): out.append(f'<h4>What he needs to improve</h4><p>{esc(r["improve"])}</p>')
        out.append(f'<h4>Swing skill</h4><p>{esc(r.get("swing", ""))}</p>')
        if r.get('extra'): out.append(f'<h4>Worth knowing</h4><p>{esc(r["extra"])}</p>')
        if r.get('scouts'): out.append(f'<h4>What others are saying</h4><p>{esc(r["scouts"])}</p>')
        out.append('</section>')
    out.append(f'<section class="sec" id="media" data-slug="{s}" hidden></section>')
    out.append(f'''<section class="sec"><h2>NBA comps</h2><div class="comps"><div><span>Ceiling</span><b>{esc(p.get("boom", ""))}</b></div>
      <div><span>Likely</span><b>{esc(p.get("proj", ""))}</b></div><div><span>Floor</span><b>{esc(p.get("bust", ""))}</b></div></div>
      {f"<p>{esc(r.get('why_comp'))}</p>" if r.get('why_comp') else ""}</section>''')
    out.append(stat_comps_html(p['name'], ctx.get('SC', {})))
    cl = changelog_html(p, ctx.get('HIST', {}), ctx.get('iso'))
    if mv or cl: out.append(f'<section class="sec"><h2>Board movement</h2>' + (f'<p>{esc(mv)}</p>' if mv else '') + CB.rank_svg(p['name'], ctx.get('HIST', {})) + '<p class="small">How his rank has changed across recent board updates.</p>' + cl + '</section>')
    # outlets
    rows = ''.join(f'<tr><td>{n}</td><td class="num">{esc(p[k])}</td></tr>' for k, n in OUTLETS if isinstance(p.get(k), (int, float)))
    out.append('<section class="sec"><h2>Where the outlets have him</h2>' + (
        f'<div class="scrollx" style="max-width:420px"><table class="tbl"><tr><th>Outlet</th><th class="num">Rank</th></tr>{rows}'
        f'<tr><td><b>Gar\'s Scouting Report</b></td><td class="num"><b>{p["rank"]}</b></td></tr></table></div>' if rows else '<p class="small">No outlet rankings yet.</p>'))
    if r.get('outlets'): out.append(f'<p>{esc(r["outlets"])}</p>')
    out.append('</section>')
    # role and background
    if p.get('depth') or p.get('outlook'):
        out.append('<section class="sec"><h2>Role and situation</h2>')
        if p.get('depth'): out.append(f'<p>{esc(p["depth"])}</p>')
        if p.get('outlook'): out.append(f'<p>{esc(p["outlook"])}</p>')
        out.append('</section>')
    if p.get('stats') or p.get('note'):
        out.append('<section class="sec"><h2>Background</h2>')
        if p.get('note'): out.append(f'<p>{esc(p["note"])}</p>')
        if p.get('stats'): out.append(f'<p class="small">{esc(p["stats"])}</p>')
        out.append('</section>')
    src = [u for u in (p.get('src') or []) if isinstance(u, str) and u.startswith('http')]
    if src:
        short = lambda u: re.sub(r'^https?://(www[.])?', '', u)[:90]
        out.append('<section class="sec"><h2>Sources</h2><ul class="srcs">' + ''.join(
            '<li><a href="' + esc(u) + '" rel="noopener nofollow">' + esc(short(u)) + '</a></li>' for u in src) + '</ul></section>')
    prv, nxt = ctx['by_rank'].get(p['rank'] - 1), ctx['by_rank'].get(p['rank'] + 1)
    out.append('<div class="pn">' + (f'<a href="../{slug(prv["name"])}/">‹ No. {prv["rank"]} {esc(prv["name"])}</a>' if prv else '<span></span>') +
               (f'<a href="../{slug(nxt["name"])}/">No. {nxt["rank"]} {esc(nxt["name"])} ›</a>' if nxt else '') + '</div>')
    out.append('</main><aside class="side">')
    out.append(f'''<div class="card"><h3>Use him in the tools</h3><div class="cta">
      <a class="btn primary" href="../../mock/">Mock draft</a><a class="btn" href="../../bigboard/">Board builder</a><a class="btn" href="../../?p={s}">See him on the board</a><a class="btn" href="../../compare/?p={s}">Compare him</a>{('<a class="btn" href="card.jpg" download="'+s+'-gsr-card.jpg">Download card</a>') if _card else ""}<a class="btn" href="{esc(xpost(p, url))}" target="_blank" rel="noopener">Post on X</a></div></div>''')
    def plist(title, ps):
        if not ps: return ''
        return f'<div class="card"><h3>{title}</h3>' + ''.join(
            f'<a class="pl" href="../{slug(q["name"])}/"><b>{q["rank"]}</b>{team_tag(q["team"], TEAMS)}<span><span class="n">{esc(q["name"])}</span><br><span class="small">{esc(q["pos"])} · {esc(q["team"])}</span></span></a>' for q in ps) + '</div>'
    g = grp(p['pos'])
    near = sorted([q for q in ctx['board'] if q['name'] != p['name'] and grp(q['pos']) == g], key=lambda q: abs(q['rank'] - p['rank']))[:5]
    out.append(plist({'G': 'Guards near him on the board', 'W': 'Wings near him on the board', 'B': 'Bigs near him on the board'}[g], sorted(near, key=lambda q: q['rank'])))
    mates = [q for q in ctx['board'] if q['team'] == p['team'] and q['name'] != p['name']]
    out.append(plist(f'Also on the board from {esc(p["team"])}', mates))
    out.append('</aside></div>')
    out.append(f'<div class="pagenote">Report and rank by Gar\'s Scouting Report. Board updated {esc(txt)}. Stats from ESPN and RealGM.</div>')
    out.append(f'</div>\n<script src="../../tools/media.js?v={V}" defer></script>\n</body>\n</html>\n')
    return s, ''.join(out)

def players_index(board, TEAMS, txt, iso):
    url = SITE + 'players/'
    title = f"2027 NBA Draft Prospects: All {len(board)} Scouting Reports | Gar's Scouting Report"
    desc = "Every prospect on Gar's 2027 NBA Draft big board, with full scouting reports, stats, NBA comps and outlet rankings."
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": url, "dateModified": iso}
    out = [head(title, desc, url, 1, ld).replace('../tools/', '../tools/')]
    out.append(f'''<div class="hero"><div class="kicker">2027 NBA Draft</div><h1>Prospects</h1>
      <p>Every player on my board with a full page: scouting report, stats, game log, comps, outlet ranks and sources. Updated {esc(txt)}.</p><nav class="yrsw" aria-label="Draft year" style="display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;margin-top:10px"><a href="../players/" style="padding:8px 14px;text-decoration:none;font-weight:600;background:#111;color:#fff">2027 class</a><a href="../2028/" style="padding:8px 14px;text-decoration:none;font-weight:600;color:var(--navy)">2028 class</a></nav></div>
      <div class="filters" style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><input type="search" id="pq" placeholder="Filter by name, school or position" style="flex:1 1 240px" aria-label="Filter prospects"></div>''')
    rows = ''.join(f'<tr data-q="{esc((p["name"]+" "+p["team"]+" "+p["pos"]).lower())}"><td class="num">{p["rank"]}</td><td><span class="tier {p["tier"]}">{p["tier"]}</span></td>'
                   f'<td><a href="{slug(p["name"])}/"><b>{esc(p["name"])}</b></a></td><td>{team_tag(p["team"], TEAMS)} {esc(p["team"])}</td><td>{esc(p["pos"])}</td>'
                   f'<td class="hide-m">{esc(p.get("ht",""))}</td><td class="num hide-m">{age_txt(p)}</td></tr>' for p in board)
    out.append(f'<div class="scrollx"><table class="tbl" id="pt"><tr><th class="num">Rank</th><th>Tier</th><th>Player</th><th>School / club</th><th>Pos</th><th class="hide-m">Ht</th><th class="num hide-m">Age</th></tr>{rows}</table></div>')
    out.append("""<script>document.getElementById('pq').addEventListener('input',e=>{const t=e.target.value.toLowerCase();document.querySelectorAll('#pt tr[data-q]').forEach(r=>r.hidden=t&&!r.dataset.q.includes(t));});</script>""")
    out.append('</div>\n</body>\n</html>\n')
    return ''.join(out)

def sitemap(board, iso):
    urls = [('', 'daily'), ('2028/', 'weekly'), ('players/', 'daily'), ('stats/', 'daily'), ('compare/', 'weekly'), ('teams/', 'daily'), ('needs/', 'daily'), ('draft-picks/', 'daily'), ('mock/', 'weekly'), ('bigboard/', 'weekly'), ('lottery/', 'weekly'), ('about/', 'monthly')]
    urls += [(f'teams/{t}/', 'daily') for t in ['atl','bos','bkn','cha','chi','cle','dal','den','det','gsw','hou','ind','lac','lal','mem','mia','mil','min','nop','nyk','okc','orl','phi','phx','por','sac','sas','tor','uta','was']]
    urls += [(f'players/{slug(p["name"])}/', 'daily') for p in board]
    body = ''.join(f'  <url>\n    <loc>{SITE}{u}</loc>\n    <lastmod>{iso}</lastmod>\n    <changefreq>{c}</changefreq>\n  </url>\n' for u, c in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}</urlset>\n'

# ---------- data file, stats leaderboard ----------
def player_data(board, R, E):
    rows = []
    for p in board:
        sl, e, r = p.get('sl') or {}, E.get(p['name']) or {}, R.get(p['name'], {})
        def rnd(v, n=1): return round(v, n) if isinstance(v, (int, float)) else None
        rows.append({
            'id': slug(p['name']), 'name': p['name'], 'rank': p['rank'], 'tier': p['tier'], 'ret': bool(p.get('ret')), 'team': p['team'], 'pos': p['pos'], 'grp': grp(p['pos']),
            'ht': p.get('ht'), 'wt': p.get('wt'), 'cls': p.get('cls'), 'age': p.get('age'), 'age_est': bool(p.get('age_est')),
            'lg': sl.get('lg') or ('NCAA' if e else None), 'pro': bool(sl.get('lg') and sl.get('lg') != 'NCAA'),
            'g': sl.get('g'), 'mp': rnd(e.get('mp')), 'pts': sl.get('pts'), 'reb': sl.get('reb'), 'ast': sl.get('ast'), 'stl': sl.get('stl'), 'blk': sl.get('blk'),
            'to': rnd(e.get('to')), 'fg': sl.get('fg'), 'tp': sl.get('tp'), 'tpa': rnd(e['tpa'] / e['g']) if e.get('g') and e.get('tpa') is not None else None,
            'ft': sl.get('ft'), 'ts': rnd(e['ts'] * 100) if e.get('ts') else None,
            'p36': rnd(e.get('p36')), 'r36': rnd(e.get('r36')), 'a36': rnd(e.get('a36')), 's36': rnd(e.get('s36')), 'b36': rnd(e.get('b36')),
            'cons': p.get('consensus'), 'delta': p.get('delta'), 'outlets': p.get('outlets'),
            'boom': p.get('boom'), 'proj': p.get('proj'), 'bust': p.get('bust'), 'badges': r.get('badges', []), 'why': r.get('why', ''),
            'off': r.get('off', ''), 'def': r.get('def', ''), 'swing': r.get('swing', ''),
            'ranks': {k: p.get(k) for k, _ in OUTLETS if isinstance(p.get(k), (int, float))}})
    return rows

STAT_COLS = [('g', 'G', 0), ('mp', 'MIN', 1), ('pts', 'PTS', 1), ('reb', 'REB', 1), ('ast', 'AST', 1), ('stl', 'STL', 1), ('blk', 'BLK', 1), ('to', 'TOV', 1),
             ('fg', 'FG%', 1), ('tp', '3P%', 1), ('tpa', '3PA', 1), ('ft', 'FT%', 1), ('ts', 'TS%', 1)]

def stats_page(rows, TEAMS, txt, iso):
    url = SITE + 'stats/'
    title = "2027 NBA Draft Prospect Stats: Sortable Leaderboard | Gar's Scouting Report"
    desc = "Sortable 2026-27 stats for every prospect on Gar's 2027 NBA Draft big board. Filter by position, tier and league, and switch between per game and per 36 minutes."
    ld = {"@context": "https://schema.org", "@type": "Dataset", "name": "2027 NBA Draft prospect stats", "url": url, "dateModified": iso,
          "description": desc, "creator": {"@type": "Organization", "name": "Gar's Scouting Report"}}
    out = [head(title, desc, url, 1, ld)]
    out.append(f"""<style>
.sb{{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}}
.sb input[type=search]{{flex:1 1 220px}}
#st th{{cursor:pointer;user-select:none}}
#st th[aria-sort=descending]::after{{content:" ▼";font-size:9px}}#st th[aria-sort=ascending]::after{{content:" ▲";font-size:9px}}
#st td.top{{background:#FFF1E8;font-weight:700}}
#st td.pl a{{font-weight:700;color:var(--fg);text-decoration:none}}#st td.pl a:hover{{color:var(--accent)}}
#st td.pl{{white-space:nowrap}}
.cmpbar{{position:sticky;bottom:0;background:var(--navy);color:#fff;border-radius:10px 10px 0 0;padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:10px}}
.cmpbar .btn{{background:var(--accent);border-color:var(--accent);color:#fff}}
</style>
<div class="hero"><div class="kicker">2027 NBA Draft</div><h1>Prospect Stats</h1>
<p>2026-27 numbers for every player on my board. Click any column to sort, filter by position, class, tier or league, and check up to four players to compare them. Updated {esc(txt)}.</p></div>
<div class="sb">
  <input type="search" id="sq" placeholder="Filter by name or school" aria-label="Filter players">
  <div class="seg" id="s-pos"><button data-v="" aria-pressed="true">All</button><button data-v="G">Guards</button><button data-v="W">Wings</button><button data-v="B">Bigs</button></div>
  <div class="seg" id="s-lg"><button data-v="" aria-pressed="true">All leagues</button><button data-v="ncaa">College</button><button data-v="pro">Pro / intl</button></div>
  <div class="seg" id="s-mode"><button data-v="pg" aria-pressed="true">Per game</button><button data-v="36">Per 36</button></div>
  <div class="ctl"><label for="s-tier">Tier</label><select id="s-tier"><option value="">All tiers</option><option>S</option><option>A</option><option>B</option><option>C</option><option>D</option><option>F</option><option value="RET">Needs another year</option></select></div>
  <div class="ctl"><label for="s-cls">Class</label><select id="s-cls"><option value="">All classes</option><option value="Fr">Freshmen</option><option value="So">Sophomores</option><option value="Jr">Juniors</option><option value="Sr">Seniors</option><option value="Intl">International</option></select></div>
  <div class="ctl"><label for="s-min">Min games</label><select id="s-min"><option value="0">Any</option><option value="3">3+</option><option value="5" selected>5+</option><option value="8">8+</option></select></div>
</div>""")
    head_ = '<tr><th data-k="cmp" style="cursor:default"><span class="lab">Cmp</span></th><th data-k="rank" class="num">Rank</th><th data-k="name">Player</th><th data-k="pos">Pos</th><th data-k="age" class="num">Age</th>' + \
        ''.join(f'<th data-k="{k}" class="num">{lab}</th>' for k, lab, _ in STAT_COLS) + '<th data-k="cons" class="num">Cons</th></tr>'
    body = []
    for r in rows:
        cells = ''.join(f'<td class="num">{"" if r[k] is None else (r[k] if n == 0 else f"{r[k]:.1f}")}</td>' for k, _, n in STAT_COLS)
        body.append(f'<tr data-id="{r["id"]}"><td><input type="checkbox" aria-label="Compare {esc(r["name"])}"></td><td class="num">{r["rank"]}</td>'
                    f'<td class="pl"><span class="tier {r["tier"]}">{r["tier"]}</span> <a href="../players/{r["id"]}/">{esc(r["name"])}</a> <span class="small">{esc(r["team"])}</span></td>'
                    f'<td>{esc(r["pos"])}</td><td class="num">{age_txt({"age": r["age"], "age_est": r["age_est"]})}</td>{cells}'
                    '<td class="num">' + ('' if r['cons'] is None else '%.1f' % r['cons']) + '</td></tr>')
    out.append(f'<div class="scrollx"><table class="tbl" id="st"><thead>{head_}</thead><tbody>{"".join(body)}</tbody></table></div>')
    out.append('<div class="small" id="scount" style="margin-top:6px"></div>')
    out.append('<div class="cmpbar" id="cmpbar" hidden><span id="cmpn"></span><a class="btn" id="cmpgo" href="../compare/">Compare</a></div>')
    out.append('<div class="pagenote">College stats from ESPN through the latest refresh. Pro and international stats from RealGM and league sites, which do not always list minutes, turnovers or TS%. Per-36 numbers are for college players only. "Cons" is the average rank across ESPN, B/R, CBS and NBA Draft Room.</div>')
    out.append(f'</div>\n<script src="../tools/tools.js?v={V}"></script>\n<script src="../tools/stats.js?v={V}"></script>\n</body>\n</html>\n')
    return ''.join(out)

def build(out_root, txt, iso):
    sys.path.insert(0, W)
    import ringer_patch
    TEAMS = ringer_patch.TEAMS
    board = sorted(load(W + 'board_current.json', []), key=lambda p: p['rank'])
    ctx = dict(R=load(W + 'reports_all.json', {}), TEAMS=TEAMS, E=load(W + 'espn_current.json', {}),
               LG={g['name']: g for g in load(W + 'last_games.json', [])}, SC=load(W + 'statcomps/stat_comps.json', {}), GL=load(W + 'gamelogs.json', {}), HIST=load(W + 'history.json', {}), MEDIA=load(W + 'media.json', {}), txt=txt, iso=iso, board=board,
               by_rank={p['rank']: p for p in board})
    pdir = os.path.join(out_root, 'players'); os.makedirs(pdir, exist_ok=True)
    keep = set()
    for p in board:
        s, page = player_page(p, ctx); keep.add(s)
        os.makedirs(os.path.join(pdir, s), exist_ok=True)
        open(os.path.join(pdir, s, 'index.html'), 'w').write(page)
    open(os.path.join(pdir, 'index.html'), 'w').write(players_index(board, TEAMS, txt, iso))
    rows = player_data(board, ctx['R'], ctx['E'])
    json.dump({'asof': txt, 'players': rows}, open(os.path.join(pdir, 'data.json'), 'w'), ensure_ascii=False)
    sdir = os.path.join(out_root, 'stats'); os.makedirs(sdir, exist_ok=True)
    open(os.path.join(sdir, 'index.html'), 'w').write(stats_page(rows, TEAMS, txt, iso))
    open(os.path.join(out_root, 'sitemap.xml'), 'w').write(sitemap(board, iso))
    # players who left the board keep their old page (so links do not break) but drop out of the sitemap
    return len(keep)

if __name__ == '__main__':
    n = build(sys.argv[1], sys.argv[2], sys.argv[3])
    print('player pages:', n)
