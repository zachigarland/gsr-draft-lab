# Rebuild every page from board_current.json without pulling new stats (use after rerank.py or note edits).
# Usage: python3 rebuild.py "Dec 5" 2026-12-06 "Dec 6, 2026"
import json
import sys as _s; _s.path.insert(0, "/home/claude/work"); import outlets_text, sys, subprocess, shutil, os
W = '/home/claude/work/'; MAIN = '/home/claude/gsr-draft-lab/'
thru, iso, txt = sys.argv[1:4]
env = dict(os.environ, GSR_THRU=thru, GSR_ISO=iso, GSR_TXT=txt)
shutil.copy(W + 'site_v63_backup.html', W + 'site/index.html')
import enrich_adv; enrich_adv.run()
outlets_text.run()
subprocess.run(['python3', W + 'build_site_daily.py'], check=True, env=env)
sys.path.insert(0, W); import players_build
players_build.build(W + 'site', txt, iso)
import seo_players; seo_players.run(W + "site")
shutil.copy(W + 'site/index.html', MAIN + 'index.html')
shutil.copytree(W + 'site/data', MAIN + 'data', dirs_exist_ok=True)
shutil.copytree(W + 'site/players', MAIN + 'players', dirs_exist_ok=True)
shutil.copytree(W + 'site/stats', MAIN + 'stats', dirs_exist_ok=True)
import sitemap_merge; sitemap_merge.merge(W + 'site/sitemap.xml', MAIN + 'sitemap.xml')
board = json.load(open(W + 'board_current.json'))
hist = json.load(open(W + 'history.json'))
hist[iso] = {p['name']: {'rank': p['rank'], 'tier': p['tier'], **({k: p['sl'][k] for k in ('g','pts','reb','ast') if k in p['sl']} if p.get('sl') else {})} for p in board}
json.dump(hist, open(W + 'history.json', 'w'))
print('rebuilt from board_current.json')
