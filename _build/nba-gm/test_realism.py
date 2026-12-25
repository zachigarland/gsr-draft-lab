# Sims six seasons and checks the league stays realistic: scoring near the real 112.6, varied award
# winners, a Rookie of the Year every season, and no runaway win totals. Run: python3 test_realism.py
import subprocess, json, sys, os
here = os.path.dirname(os.path.abspath(__file__))
js = open(os.path.join(here, 'realism.js')).read()
out = subprocess.run([sys.executable, os.path.join(here, 'diag_runner.py'), js], capture_output=True, text=True).stdout
rows = json.loads([l for l in out.splitlines() if l.startswith('[{')][0])
fails = []
for r in rows:
    print(r['season'], r['ppg'], r['top'], r['wins'], 'MVP', r['mvp'], 'ROY', r['roy'])
    if not 108 <= r['ppg'] <= 117: fails.append(f"{r['season']} scoring {r['ppg']}")
    if r['roy'] == '-': fails.append(f"{r['season']} no Rookie of the Year")
    if r['wins'][1] > 76 or r['wins'][0] < 6: fails.append(f"{r['season']} wins {r['wins']}")
if len({r['mvp'] for r in rows}) < 2: fails.append('same MVP every season')
print('FAILS', fails)
