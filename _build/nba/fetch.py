"""Downloads the daily data files this section is built from (sportsdataverse-data releases, CC BY 4.0) into $NBA_WORK/sdv."""
import os,sys,urllib.request,concurrent.futures as cf
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import SDV,SEASON
B='https://github.com/sportsdataverse/sportsdataverse-data/releases/download/'
S=SEASON
FILES=[f'espn_nba_{a}/{b}_{S}.parquet' for a,b in [('coaches','coaches'),('depthcharts','depthcharts'),('game_rosters','game_rosters'),('injuries','injuries'),('officials','officials'),('player_boxscores','player_box'),('player_core','player_core'),('player_season_stats','player_season_stats'),('rosters','rosters'),('schedules','nba_schedule'),('standings','standings'),('team_boxscores','team_box'),('team_power_index','team_power_index'),('team_season_stats','team_season_stats'),('transactions','transactions')]]
FILES+=[f'nba_stats_{a}/{b}_{S}.parquet' for a,b in [('coaches','coaches'),('injury_report','injury_report'),('lineups','lineups'),('officials','officials'),('player_game_logs','player_game_logs'),('player_season_stats','player_season_stats'),('rosters','rosters'),('schedules','nba_schedule'),('shots','shots'),('standings','standings'),('team_game_logs','team_game_logs'),('team_season_stats','team_season_stats'),('team_strength','team_strength')]]
FILES+=[f'{a}/{a}_{S}.parquet' for a in ['nba_current_impact','nba_player_impact','nba_playtype','nba_shot_value','nba_tracking_value']]+[f'nba_play_context/nba_play_context_team_{S}.parquet',f'nba_crosswalk/nba_player_crosswalk_{S}.parquet']
def one(p):
    t,f=p.split('/'); out=f'{SDV}{t}__{f}'
    try:
        d=urllib.request.urlopen(B+p,timeout=90).read()
        if len(d)>500: open(out,'wb').write(d); return p,len(d)
    except Exception as e: return p,repr(e)[:90]
if __name__=='__main__':
    os.makedirs(SDV,exist_ok=True)
    with cf.ThreadPoolExecutor(8) as ex:
        for p,n in ex.map(one,FILES): print(p,n)
