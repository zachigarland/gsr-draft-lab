"""Move players on the board. Usage: python3 rerank.py "<Mon D>" 'Name:+3' 'Other:+12' ...
Positive = up. Moves are applied together, then tiers are re-cut by position so tier sizes stay the same,
and the "Up/Down N since Nov 18" lead of each move note is recomputed from prev_rank."""
import json, re, sys
W = '/home/claude/work/'
day = sys.argv[1]; moves = {}
for a in sys.argv[2:]:
    n, d = a.rsplit(':', 1); moves[n] = int(d)
b = json.load(open(W + 'board_current.json'))
names = {p['name'] for p in b}
for n in moves: assert n in names, n
old = {p['name']: p['rank'] for p in b}
# tier ranges by position before the move
ranges = []
for p in sorted(b, key=lambda p: p['rank']):
    if not ranges or ranges[-1][0] != p['tier']: ranges.append([p['tier'], p['rank'], p['rank']])
    else: ranges[-1][2] = p['rank']
b.sort(key=lambda p: p['rank'])
# one player at a time, top of the board first, each to a fixed target (old rank minus the move)
for n in sorted(moves, key=lambda n: old[n]):
    i = next(k for k, p in enumerate(b) if p['name'] == n)
    j = max(0, min(len(b) - 1, old[n] - 1 - moves[n]))
    b.insert(j, b.pop(i))
for i, p in enumerate(b, 1):
    p['rank'] = i
    p['tier'] = next(t for t, lo, hi in ranges if lo <= i <= hi)
    pr = p.get('prev_rank')
    if pr:
        lead = f"Up {pr - i} since Nov 18." if pr > i else f"Down {i - pr} since Nov 18." if pr < i else "Holds since Nov 18."
        mv = p.get('move') or ''
        mv = re.sub(r'^(Up \d+|Down \d+|Holds) since Nov 18\.', lead, mv) if re.match(r'^(Up \d+|Down \d+|Holds) since Nov 18\.', mv) else (lead + ' ' + mv).strip()
        mv = re.sub(r' (Up|Down) \d+ in the [A-Z][a-z]{2} \d+ update\.', '', mv)
        if p['name'] in moves and old[p['name']] != i:
            d = old[p['name']] - i
            mv += f" {'Up' if d > 0 else 'Down'} {abs(d)} in the {day} update."
        p['move'] = mv
json.dump(b, open(W + 'board_current.json', 'w'), indent=0)
for p in b:
    if old[p['name']] != p['rank']: print(f"{p['name']:24} {old[p['name']]:>3} -> {p['rank']:>3}  {p['tier']}" + ('  *' if p['name'] in moves else ''))
