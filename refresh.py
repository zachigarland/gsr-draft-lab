"""GSR stat refresh from the sportsdataverse box score file. No Chrome step.

Usage:
  python3 refresh.py            build everything and show what changed (nothing goes live)
  python3 refresh.py --publish  same, then push the site (main) and the pipeline branch

Stats come from player_box_2027.parquet (ESPN box scores that sportsdataverse posts on GitHub
every morning). Season totals match the ESPN team stats pages exactly, apart from minutes,
which can differ by a minute or two from rounding.
"""
import subprocess, sys, json, datetime, shutil, os
import pandas as pd

W = '/home/claude/work/'
MAIN = '/home/claude/gsr-draft-lab/'
PUBLISH = '--publish' in sys.argv
GIT = ['git', '-c', 'user.name=Zach Garland', '-c', 'user.email=zachigarland@gmail.com']


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        print(r.stdout[-2000:], r.stderr[-2000:]); sys.exit('failed: ' + ' '.join(map(str, cmd)))
    return r.stdout


# 1. pull both branches so we build on the latest
run(['git', '-C', W, 'pull', '-q'])
run(['git', '-C', MAIN, 'pull', '-q'])

# 2. season totals from the box score file, in the same format the Chrome step wrote
out = run([sys.executable, W + 'statcomps/raw_from_box.py', W + 'espn_raw.txt'])
print(out.strip())
thru_iso = out.split('through', 1)[1].split()[0]
thru = datetime.date.fromisoformat(thru_iso)
today = datetime.date.today()
thru_txt = f"{thru:%b} {thru.day}"
today_txt = f"{today:%b} {today.day}, {today.year}"

old_thru = None
try:
    old_thru = json.load(open(W + 'board_current.json'))[0].get('early', '').split(':')[0].replace('ESPN through ', '')
except Exception:
    pass
print(f'stats through {thru_txt} (site was through {old_thru})')

# 3. the existing build: board, site, player pages, game logs, comps, rosters
print(run([sys.executable, W + 'daily.py', W + 'espn_raw.txt', thru_txt, today.isoformat(), today_txt])[-1500:])
shutil.copy(W + 'site/index.html', MAIN + 'index.html')

# 4. similar seasons workbook on the new numbers
run([sys.executable, W + 'statcomps/team_strength.py'])
run([sys.executable, W + 'statcomps/similar_seasons.py', '1', '400'])
run([sys.executable, W + 'statcomps/write_similar_xlsx.py'])
# share cards for every player and the board link preview, then point every page at the new preview
print(run([sys.executable, W + 'og/player_cards.py', today_txt] + ([] if '--cards' in sys.argv else ['--changed']))[-200:])
print(run([sys.executable, W + 'og/board_og.py', today_txt])[-200:])
print(run([sys.executable, W + 'statcomps/stock_build.py', today_txt])[-200:])
import re as _re, glob as _glob
_v = open(W + 'og_version.txt').read().strip()
for _f in _glob.glob(MAIN + '**/*.html', recursive=True):
    _s = open(_f, encoding='utf-8').read()
    _n = _re.sub(r'og-(?:dec15|board)\.png(?:\?v=\d+)?', 'og-board.png?v=' + _v, _s)
    if _n != _s: open(_f, 'w', encoding='utf-8').write(_n)

# 5. show what changed
print(run(['git', '-C', MAIN, 'add', '-A', '.']))
print('site files changed:', run(['git', '-C', MAIN, 'diff', '--cached', '--shortstat']).strip())

if not PUBLISH:
    print('\nDry run: nothing pushed. Run with --publish to put it live.')
    sys.exit()

run(GIT + ['-C', MAIN, 'commit', '-qm', f'Stats through {thru_txt}'])
run(['git', '-C', MAIN, '-c', 'push.negotiate=true', 'push', '-q'])
run(['git', '-C', W, 'add', 'board_current.json', 'espn_current.json', 'espn_raw.txt', 'history.json',
     'last_games.json', 'gamelogs.json', 'statcomps', 'refresh.py', 'reports_all.json', 'og', 'gap_patch.py', 'build_site_daily.py', 'players_build.py', 'teams_build.py', 'seo_patch.py', 'tools_patch.py', 'og_version.txt'])
run(GIT + ['-C', W, 'commit', '-qm', f'Refresh: stats through {thru_txt}'])
run(['git', '-C', W, '-c', 'push.negotiate=true', 'push', '-q'])
print('live: site and pipeline pushed')
