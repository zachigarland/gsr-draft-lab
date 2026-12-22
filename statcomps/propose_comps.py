"""Two ceiling, two likely and two floor NBA comps per prospect from his 12 closest college seasons
by players who reached the NBA (seasons through 2023-24, drafted before 2024). Value = career MPG scaled by
longevity (full credit at 500 games) plus 0.3 x best season PPG. Ceiling = two highest values,
floor = two lowest, likely = the two around the middle."""
import json
D = '/home/claude/work/statcomps/'
d = json.load(open(D + 'similar_seasons.json'))
board = {p['name']: p for p in json.load(open('/home/claude/work/board_current.json'))}
def val(c): return (c['nba_mpg'] or 0) * min((c['nba_g'] or 0) / 500, 1) + 0.3 * (c['nba_best'] or 0)
def tag(c): return f"{c['name']} ({c['sim']}, {c['nba_ppg']} ppg, {c['nba_g']} g)"
out = []
for n, p in sorted(board.items(), key=lambda kv: kv[1]['rank']):
    v = d.get(n, {})
    nba = [dict(c, v=val(c)) for c in v.get('nba_pool', [])]
    nba.sort(key=lambda c: -c['v'])
    k = len(nba)
    row = dict(rank=p['rank'], name=n, pos=p['pos'], cls=p['cls'], site=[p.get('boom'), p.get('proj'), p.get('bust')], n_nba=k)
    if k >= 6:
        mid = k // 2
        row['ceil'] = [tag(c) for c in nba[:2]]
        row['likely'] = [tag(c) for c in nba[mid - 1:mid + 1]]
        row['floor'] = [tag(c) for c in nba[-2:]]
    elif k:
        row['ceil'] = [tag(c) for c in nba[:min(2, k)]]
        row['likely'] = [tag(c) for c in nba[2:4]] if k > 2 else []
        row['floor'] = [tag(c) for c in nba[4:6]] if k > 4 else []
    row['flag'] = ('International: no college season to match' if not v or v.get('none') else
                   f'Only {k} NBA matches' if k < 6 else
                   ('No star among his 12 closest NBA matches' if p['rank'] <= 10 and (nba[0]['nba_best'] or 0) < 18 else ''))
    out.append(row)
json.dump(out, open(D + 'comp_proposals.json', 'w'), indent=1)
for r in out[:10]: print(r['rank'], r['name'], '| C', r.get('ceil'), '| L', r.get('likely'), '| F', r.get('floor'), r['flag'])
print(sum(1 for r in out if r['flag']), 'flagged of', len(out))
