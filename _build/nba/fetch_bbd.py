"""Downloads the Basketball Reference CSVs the NBA section uses into $NBA_WORK/bbd/ (sumitrodatta/bball-reference-datasets on GitHub, updated through the current season).
Also gets the two g_nba salary files from gabriel1200/site_Data. Still missing, needed by model.py and pages_*: raw/bbref_contracts.txt,
raw/espn_contracts.json, raw/espn_contracts_past.json, raw/hr/rookie-scale-salaries-for-2026-nba-first-round-picks.txt, raw/hr_news.json."""
import os,sys,urllib.request,urllib.parse
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import BBD
B='https://raw.githubusercontent.com/sumitrodatta/bball-reference-datasets/master/Data/'
NAMES=['Player Career Info','Player Season Info','Team Summaries','Player Totals','Player Per Game','Advanced','Player Award Shares','End of Season Teams','All-Star Selections','Draft Pick History']
G='https://raw.githubusercontent.com/gabriel1200/site_Data/master/'
def salaries():
    # g_nba_salaries_master.csv (history through 2024) and g_nba_dead_money.csv, reshaped to the 12 columns model.py reads
    import csv
    urllib.request.urlretrieve(G+'nba_salaries_master.csv',BBD+'g_nba_salaries_master.csv')
    urllib.request.urlretrieve(G+'nba_dead_money.csv',BBD+'g_nba_dead_money.csv')
    rows=list(csv.reader(open(BBD+'g_nba_dead_money.csv')))
    if len(rows[0])>12: csv.writer(open(BBD+'g_nba_dead_money.csv','w',newline='')).writerows([r[:11]+[r[-1]] for r in rows])
if __name__=='__main__':
    salaries()
    os.makedirs(BBD,exist_ok=True)
    for n in NAMES:
        out=BBD+n.replace(' ','_')+'.csv'; urllib.request.urlretrieve(B+urllib.parse.quote(n)+'.csv',out); print(out,os.path.getsize(out))
