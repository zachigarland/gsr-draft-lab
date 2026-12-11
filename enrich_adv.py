"""Adds per-36 and advanced numbers (from ESPN game logs) and position-percentile stat strengths and
weaknesses to every college player on board_current.json. Run before building the site."""
import json, re
W = '/home/claude/work/'
def grp(pos):
    p = (pos or '').upper()
    if ('C' in p and 'SF' not in p) or ('PF' in p and 'SF' not in p): return 'B'
    if 'PG' in p or p in ('SG', 'PG/SG', 'SG/PG', 'G'): return 'G'
    return 'W'
GN = {'G': 'guards', 'W': 'wings', 'B': 'bigs'}
def mk(a, b):
    m = re.match(r'(\d+)-(\d+)', a); return int(m.group(1)), int(m.group(2))
def run():
    b = json.load(open(W + 'board_current.json')); GL = json.load(open(W + 'gamelogs.json'))
    for p in b:
        p.pop('adv', None); p.pop('sw', None)
        g = GL.get(p['name'], {}).get('games')
        if not g: continue
        T = dict(mn=0, pts=0, reb=0, ast=0, stl=0, blk=0, to=0, fgm=0, fga=0, tpm=0, tpa=0, ftm=0, fta=0, sc=0)
        for x in g:
            for k in ('mn', 'pts', 'reb', 'ast', 'stl', 'blk', 'to', 'sc'): T[k] += x[k]
            a, c = mk(x['fg'], 0); T['fgm'] += a; T['fga'] += c
            a, c = mk(x['tp'], 0); T['tpm'] += a; T['tpa'] += c
            a, c = mk(x['ft'], 0); T['ftm'] += a; T['fta'] += c
        n = len(g); mn = max(T['mn'], 1)
        r1 = lambda v: round(v, 1)
        adv = dict(g=n, mp=r1(T['mn'] / n), gsc=r1(T['sc'] / n), tov=r1(T['to'] / n),
                   ts=r1(T['pts'] / (2 * (T['fga'] + 0.44 * T['fta'])) * 100) if T['fga'] + T['fta'] else None,
                   efg=r1((T['fgm'] + 0.5 * T['tpm']) / T['fga'] * 100) if T['fga'] else None,
                   tpar=r1(T['tpa'] / T['fga'] * 100) if T['fga'] else None,
                   ftr=r1(T['fta'] / T['fga'] * 100) if T['fga'] else None,
                   ato=round(T['ast'] / T['to'], 2) if T['to'] else None,
                   tpa=T['tpa'], tpm=T['tpm'], fta=T['fta'])
        for k in ('pts', 'reb', 'ast', 'stl', 'blk', 'to'): adv['p36' + k] = r1(T[k] / mn * 36)
        p['adv'] = adv
    # position percentiles for strengths and weaknesses
    S = [('p36pts', 'Scoring (pts per 36)', 1), ('p36reb', 'Rebounding (per 36)', 1), ('p36ast', 'Passing (ast per 36)', 1),
         ('p36stl', 'Steals (per 36)', 1), ('p36blk', 'Blocks (per 36)', 1), ('ts', 'True shooting %', 1), ('tp', '3-point %', 1),
         ('ft', 'Free throw %', 1), ('tpar', '3-point volume (3PA rate)', 1), ('ftr', 'Getting to the line (FTA rate)', 1),
         ('ato', 'Assist to turnover', 1), ('p36to', 'Turnovers (per 36)', -1)]
    pool = [p for p in b if p.get('adv') and p['adv']['g'] >= 3]
    def val(p, k):
        if k in ('tp', 'ft'):
            a = p['adv']
            if k == 'tp' and a['tpa'] < 15: return None
            if k == 'ft' and a['fta'] < 12: return None
            return (p.get('sl') or {}).get(k)
        return p['adv'].get(k)
    for p in pool:
        gp = grp(p['pos']); peers = [q for q in pool if grp(q['pos']) == gp]
        out = []
        for k, lab, d in S:
            v = val(p, k)
            if v is None: continue
            arr = sorted(x for x in (val(q, k) for q in peers) if x is not None)
            if len(arr) < 8: continue
            pct = sum(1 for x in arr if x < v) / (len(arr) - 1)
            if d < 0: pct = 1 - pct
            out.append((lab, round(min(max(pct, 0), 1) * 100)))
        out.sort(key=lambda x: -x[1])
        p['sw'] = dict(all=out, grp=GN[gp], n=len(peers), str=[x for x in out if x[1] >= 70][:4], weak=[x for x in reversed(out) if x[1] <= 30][:4],
                       small=p['adv']['g'] < 6 or p['adv']['mp'] < 15)
    json.dump(b, open(W + 'board_current.json', 'w'), indent=1, ensure_ascii=False)
    return sum(1 for p in b if p.get('adv'))
if __name__ == '__main__': print('advanced stats for', run(), 'players')
