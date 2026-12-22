"""Best-guess ceiling/likely/floor for ranks the user hasn't picked. From each prospect's 40 closest NBA matches,
filtered to his style (shooting, steals, blocks, passing), with the ceiling capped by board rank so a
mid-board prospect doesn't get an All-Star ceiling. Writes board_current.json and reports_all.json."""
import json, sys
W = '/home/claude/work/'
d = json.load(open(W + 'statcomps/similar_seasons.json'))
b = json.load(open(W + 'board_current.json')); R = json.load(open(W + 'reports_all.json'))
SKIP = set(int(x) for x in sys.argv[1].split(',')) if len(sys.argv) > 1 else set()
def val(c): return (c['nba_mpg'] or 0) * min((c['nba_g'] or 0) / 500, 1) + 0.3 * (c['nba_best'] or 0)
def cap(r): return 37 if r <= 29 else 33 if r <= 75 else 29
def desc(c):
    t = []
    if (c.get('nba_tp') or 0) >= 36 and (c.get('nba_tpa') or 0) >= 3: t.append('a shooter')
    if (c.get('nba_bpg') or 0) >= 1.2: t.append('a shot blocker')
    elif (c.get('nba_spg') or 0) >= 1.2: t.append('a ball hawk')
    if (c.get('nba_rpg') or 0) >= 8: t.append('a rebounder')
    if (c.get('nba_apg') or 0) >= 5: t.append('a playmaker')
    kind = ' and '.join(t[:2]) if t else 'a role player'
    return f"{kind} who averaged {c['nba_ppg']} points over {c['nba_g']} NBA games"
changed = []
for p in b:
    v = d.get(p['name'], {})
    if p['rank'] in SKIP or not v.get('nba_pool'): continue
    me = v['me']; per40 = lambda k: (me.get(k) or 0) * 40 / max(me.get('mpg') or 1, 1)
    big = 'C' in p['pos'] or p['pos'].startswith('PF')
    T = []
    if (me.get('tp') or 0) >= 35 and (me.get('tpa') or 0) >= 3: T.append(lambda c: (c.get('nba_tp') or 0) >= 35 and (c.get('nba_tpa') or 0) >= 2.5)
    if not big and per40('stl') >= 2.2: T.append(lambda c: (c.get('nba_spg') or 0) >= 1.1)
    if big and per40('blk') >= 2.5: T.append(lambda c: (c.get('nba_bpg') or 0) >= 1.0)
    if not big and (me.get('ast') or 0) >= 5: T.append(lambda c: (c.get('nba_apg') or 0) >= 4)
    pool = [dict(c, v=val(c)) for c in v['nba_pool'] if val(c) <= cap(p['rank'])]
    u = list(T)
    while True:
        m = [c for c in pool if all(t(c) for t in u)]
        if len(m) >= 6 or not u: break
        u = u[:-1]
    m = sorted(m[:15], key=lambda c: -c['v'])
    if len(m) < 3: continue
    C, L, F = m[0], m[len(m) // 2], m[-2] if len(m) >= 4 else m[-1]
    p['boom'], p['proj'], p['bust'] = C['name'], L['name'], F['name']
    last = lambda n: n.split()[-1] if not n.split()[-1].rstrip('.') in ('Jr', 'II', 'III', 'Sr') else n.split()[-2]
    R.setdefault(p['name'], {})['why_comp'] = (f"{last(C['name'])} is the ceiling: {desc(C)}. {last(L['name'])} is the likely outcome: {desc(L)}. "
        f"{last(F['name'])} is the floor: {desc(F)}. All three came from players whose college seasons were closest to his statistically, filtered to his style.")
    changed.append((p['rank'], p['name'], C['name'], L['name'], F['name']))
json.dump(b, open(W + 'board_current.json', 'w'), indent=0); json.dump(R, open(W + 'reports_all.json', 'w'), indent=1, ensure_ascii=False)
for x in changed: print(*x, sep=' | ')
print(len(changed), 'updated')
