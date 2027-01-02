"""Downloads the Basketball Reference CSVs the NBA section uses into $NBA_WORK/bbd/ (sumitrodatta/bball-reference-datasets on GitHub, updated through the current season).
Still missing from any public download, needed by model.py and pages_*: bbd/g_nba_salaries_master.csv, bbd/g_nba_dead_money.csv, raw/bbref_contracts.txt,
raw/espn_contracts.json, raw/espn_contracts_past.json, raw/hr/rookie-scale-salaries-for-2026-nba-first-round-picks.txt, raw/hr_news.json."""
import os,sys,urllib.request,urllib.parse
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import BBD
B='https://raw.githubusercontent.com/sumitrodatta/bball-reference-datasets/master/Data/'
NAMES=['Player Totals','Player Per Game','Advanced','Player Award Shares','End of Season Teams','All-Star Selections','Draft Pick History']
if __name__=='__main__':
    os.makedirs(BBD,exist_ok=True)
    for n in NAMES:
        out=BBD+n.replace(' ','_')+'.csv'; urllib.request.urlretrieve(B+urllib.parse.quote(n)+'.csv',out); print(out,os.path.getsize(out))
