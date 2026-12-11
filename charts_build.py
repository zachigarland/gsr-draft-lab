"""Original charts and media slots for player pages (no third-party images).
- game score bars from the ESPN game log
- percentile bars from the stat profile
- rank history line from history.json
- school-color avatar, optional licensed photo / YouTube highlight / X post slots (filled by Zach in media.json)"""
import html, json, datetime
esc = lambda s: html.escape(str(s if s is not None else ''), quote=True)
NAVY, BLUE, ACC, MUTED, LINE, UP, DOWN = '#0B2239', '#1F5FA8', '#E2500A', '#5A6878', '#DCE3EB', '#1E8E4F', '#C8382E'

def gamescore_svg(gl):
    if not gl or len(gl.get('games', [])) < 2: return ''
    G = gl['games']; n = len(G); W, H, L, B, T = 640, 210, 34, 30, 14
    vals = [x['sc'] for x in G]; hi = max(30, max(vals) + 2); lo = min(0, min(vals))
    y = lambda v: T + (hi - v) / (hi - lo) * (H - T - B)
    bw = (W - L - 10) / n; avg = sum(vals) / n; best = vals.index(max(vals))
    s = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Game score by game, average {avg:.1f}" style="max-width:100%;display:block">']
    for v in (0, 10, 20, 30):
        if v > hi: continue
        s.append(f'<line x1="{L}" x2="{W-6}" y1="{y(v):.1f}" y2="{y(v):.1f}" stroke="{LINE}" stroke-width="1"/><text x="{L-6}" y="{y(v)+4:.1f}" text-anchor="end" font-size="11" fill="{MUTED}" font-family="IBM Plex Mono,monospace">{v}</text>')
    for i, x in enumerate(G):
        v = x['sc']; x0 = L + i * bw + 2; w = max(bw - 4, 3); top, bot = (y(v), y(0)) if v >= 0 else (y(0), y(v))
        col = ACC if i == best else BLUE
        s.append(f'<g><rect x="{x0:.1f}" y="{top:.1f}" width="{w:.1f}" height="{max(bot-top,1.5):.1f}" rx="3" fill="{col}"/>'
                 f'<rect x="{L + i*bw:.1f}" y="{T}" width="{bw:.1f}" height="{H-T-B}" fill="transparent"><title>{esc(x["d"])} {esc(x["ha"])} {esc(x["o"])} ({esc(x["res"])}): {x["pts"]} pts, {x["reb"]} reb, {x["ast"]} ast. Game score {v:.1f}</title></rect></g>')
        if n <= 16 or i % 2 == 0:
            s.append(f'<text x="{x0 + w/2:.1f}" y="{H-12}" text-anchor="middle" font-size="10" fill="{MUTED}" font-family="IBM Plex Mono,monospace">{esc(x["d"])}</text>')
    s.append(f'<line x1="{L}" x2="{W-6}" y1="{y(avg):.1f}" y2="{y(avg):.1f}" stroke="{NAVY}" stroke-width="1.5" stroke-dasharray="4 4"/>'
             f'<text x="{W-8}" y="{y(avg)-5:.1f}" text-anchor="end" font-size="11" fill="{NAVY}" font-family="IBM Plex Mono,monospace">avg {avg:.1f}</text></svg>')
    return ''.join(s)

def pct_svg(sw):
    """Percentile bars as HTML so labels stay readable on phones."""
    rows = (sw or {}).get('all') or []
    if len(rows) < 3: return ''
    out = ['<div class="pctb" role="img" aria-label="Percentiles at his position">']
    for lab, v in rows:
        col = UP if v >= 70 else DOWN if v <= 30 else '#8FA3B8'
        out.append(f'<div class="r" title="{esc(lab)}: {v}th percentile"><span class="l">{esc(lab)}</span><span class="t"><i style="width:{max(v,2)}%;background:{col}"></i></span><b>{v}</b></div>')
    out.append('<div class="r ax"><span></span><span class="t0"><em>0</em><em>50</em><em>100</em></span><b></b></div></div>')
    return ''.join(out)

def rank_svg(name, hist):
    pts = []
    for d in sorted(hist):
        r = hist[d].get(name, {}).get('rank')
        if r: pts.append((d, r))
    if len(pts) < 2: return ''
    W, H, L, B, T = 640, 190, 40, 30, 16
    lo, hi = 1, max(r for _, r in pts) + 5
    x = lambda i: L + i * (W - L - 30) / (len(pts) - 1)
    y = lambda r: T + (r - lo) / (hi - lo) * (H - T - B)
    s = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Board rank over time" style="max-width:100%;display:block">']
    for r in sorted({1, pts[-1][1], max(r for _, r in pts)}):
        s.append(f'<line x1="{L}" x2="{W-10}" y1="{y(r):.1f}" y2="{y(r):.1f}" stroke="{LINE}"/><text x="{L-6}" y="{y(r)+4:.1f}" text-anchor="end" font-size="11" fill="{MUTED}" font-family="IBM Plex Mono,monospace">{r}</text>')
    path = ' '.join(f'{"M" if i == 0 else "L"}{x(i):.1f},{y(r):.1f}' for i, (_, r) in enumerate(pts))
    s.append(f'<path d="{path}" fill="none" stroke="{BLUE}" stroke-width="2"/>')
    for i, (d, r) in enumerate(pts):
        lab = datetime.date.fromisoformat(d).strftime('%b %-d')
        s.append(f'<g><circle cx="{x(i):.1f}" cy="{y(r):.1f}" r="5" fill="{ACC if i == len(pts)-1 else BLUE}" stroke="#fff" stroke-width="2"><title>{lab}: No. {r}</title></circle>'
                 f'<text x="{x(i):.1f}" y="{H-10}" text-anchor="middle" font-size="10" fill="{MUTED}" font-family="IBM Plex Mono,monospace">{lab}</text></g>')
    s.append(f'<text x="{x(len(pts)-1)-8:.1f}" y="{y(pts[-1][1])-10:.1f}" text-anchor="end" font-size="12" fill="{NAVY}" font-family="IBM Plex Mono,monospace">No. {pts[-1][1]}</text></svg>')
    return ''.join(s)

def avatar(p, TEAMS):
    t = TEAMS.get(p['team']); bg, fg = (t[1], t[2]) if t else ('#0B2239', '#fff')
    ini = ''.join(w[0] for w in p['name'].replace('Jr.', '').replace('III', '').replace('II', '').split()[:2]).upper()
    return (f'<svg class="av" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="{esc(p["name"])}">'
            f'<rect width="64" height="64" rx="14" fill="{bg}"/><circle cx="32" cy="25" r="11" fill="{fg}" opacity=".22"/>'
            f'<path d="M12 60c2-12 10-18 20-18s18 6 20 18z" fill="{fg}" opacity=".22"/>'
            f'<text x="32" y="40" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="24" fill="{fg}">{esc(ini)}</text></svg>')

def media_html(m):
    """m: entry from media.json for this player. Every item is added by Zach with its license or source."""
    if not m: return ''
    out = []
    if m.get('photo'):
        ph = m['photo']
        out.append(f'<figure class="phot"><img src="{esc(ph["url"])}" alt="{esc(ph.get("alt", ""))}" loading="lazy"><figcaption>Photo: {esc(ph.get("credit", ""))}'
                   + (f', <a href="{esc(ph["license_url"])}" rel="noopener" target="_blank">{esc(ph.get("license", "license"))}</a>' if ph.get('license_url') else '') + '</figcaption></figure>')
    for v in m.get('youtube', []):
        out.append(f'<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/{esc(v["id"])}" title="{esc(v.get("title", "Highlights"))}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'
                   + (f'<p class="small">{esc(v["note"])}</p>' if v.get('note') else '') + '</div>')
    xs = m.get('x', [])
    for u in xs:
        out.append(f'<blockquote class="twitter-tweet"><a href="{esc(u)}"></a></blockquote>')
    if xs: out.append('<script async src="https://platform.twitter.com/widgets.js"></script>')
    return '<section class="sec"><h2>Photos, film and posts</h2>' + ''.join(out) + '</section>' if out else ''
