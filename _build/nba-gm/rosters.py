import json, re, unicodedata
def nz(s):
    s = unicodedata.normalize('NFD', s); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    s = re.sub(r'[^a-z]', '', s); return re.sub(r'(jr|sr|ii|iii|iv)$', '', s)
def load_seed(path):
    L = open(path, encoding='utf-8').read().split('\n')
    i = next(i for i,l in enumerate(L) if l.startswith('const PLAYERS_SEED'))
    return json.loads(L[i][L[i].index('=')+1:].strip().rstrip(';'))
def load_bbref(path):
    rows = []
    for l in open(path, encoding='utf-8'):
        n,t,s,y,o = l.rstrip('\n').split('|'); rows.append(dict(name=n, team=t, sal=int(s)*1000, yrs=int(y), opt=o))
    return rows
def load_espn(path):
    sec = None; out = {'team':{}, 'new':[], 'fringe':[]}
    for l in open(path, encoding='utf-8'):
        l = l.strip()
        if not l or l.startswith('#'): continue
        if l.startswith('@'): sec = l[1:]; continue
        f = l.split('|')
        if sec == 'team': out['team'][nz(f[0])] = f[1]
        elif sec == 'new': out['new'].append(dict(name=f[0], team=f[1], gp=int(f[2]), mpg=float(f[3]), pts=float(f[4]), reb=float(f[5]), ast=float(f[6]), age=int(f[7]), pos=f[8]))
        else: out['fringe'].append(dict(name=f[0], team=f[1], age=int(f[2]), pos=f[3]))
    return out
if __name__ == '__main__':
    P = load_seed('/home/claude/src/garsgm.html'); B = load_bbref('/home/claude/build/data/bbref_contracts.txt'); E = load_espn('/home/claude/build/data/espn_adjust.txt')
    seed = {nz(p['name']): p for p in P}
    active = [r for r in B if r['sal'] >= 1200000]
    bb = {}
    for r in active: bb.setdefault(nz(r['name']), []).append(r)
    espn_only = {nz(x['name']): x for x in E['new'] + E['fringe']}
    print('seed', len(P), 'rostered seed', sum(1 for p in P if p['team']))
    print('bbref active rows', len(active), 'players', len(bb))
    print('bbref not in seed:', [r[0]['name'] for k,r in bb.items() if k not in seed])
    print('espn-only not in seed:', [x['name'] for k,x in espn_only.items() if k not in seed])
    gone = [p['name']+'('+str(p['team'])+')' for k,p in seed.items() if p['team'] and k not in bb and k not in espn_only]
    print('seed rostered but not found -> FA:', len(gone), gone[:80])
    back = [p['name'] for k,p in seed.items() if not p['team'] and (k in bb or k in espn_only)]
    print('seed FA now signed:', len(back), back)
    moved = [(p['name'], p['team'], (E['team'].get(k) or bb[k][-1]['team'])) for k,p in seed.items() if k in bb and p['team'] and p['team'] not in [r['team'] for r in bb[k]] and k not in E['team']]
    print('team changes:', len(moved), moved[:60])
