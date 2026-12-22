"""Write similar_seasons.json to similar_seasons.xlsx for the Sheets artifact."""
import json
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

D = '/home/claude/work/statcomps/'
d = json.load(open(D + 'similar_seasons.json'))
ages = {p['name']: p.get('age') for p in json.load(open('/home/claude/work/board_current.json'))}
CL = {1: 'Fr', 2: 'So', 3: 'Jr', 4: 'Sr+'}
hdr = PatternFill('solid', fgColor='F3F3F3')

wb = Workbook(); ws = wb.active; ws.title = 'Similar seasons'
H = ['Board rank', 'Prospect', '#', 'Player', 'Similarity', 'Season', 'College', 'Schedule pctile', 'Team pctile', 'Class', 'Age', 'Ht',
     'PTS', 'REB', 'AST', 'STL', 'BLK', 'TOV', 'FG%', '3P%', '3PA', 'FT%', 'TS%', 'MPG', 'G',
     'Draft', 'NBA result', 'NBA G', 'NBA MPG', 'NBA PPG', 'NBA RPG', 'NBA APG', 'NBA SPG', 'NBA BPG', 'NBA FG%', 'NBA 3P%', 'NBA FT%', 'Best NBA PPG']
ws.append(H)
def res(c):
    if c['nba']: return 'Reached NBA'
    return 'Too early' if int(c['season'][:4]) >= 2024 else 'No NBA games'
n = 0
for name, v in sorted(d.items(), key=lambda kv: kv[1]['rank']):
    if v.get('none'): continue
    me = v['me']
    ws.append([v['rank'], name, 'Now', f"{name} (this season)", None, '2026-27', v['team'], me.get('sos_pct'), me.get('team_pct'), v['cls'], ages.get(name), v['ht'],
               me['pts'], me['reb'], me['ast'], me['stl'], me['blk'], me['tov'], me['fg'], me['tp'], me['tpa'], me['ft'], me['ts'], me['mpg'], me['gp'],
               ] + [None] * 13)
    for i, c in enumerate(v['comps'], 1):
        ws.append([v['rank'], name, i, c['name'], c['sim'], c['season'], c['team'], c.get('sos_pct'), c.get('team_pct'), CL[c['yr']], c.get('age'), c['ht'],
                   c['pts'], c['reb'], c['ast'], c['stl'], c['blk'], c['tov'], c['fg'], c['tp'], c['tpa'], c['ft'], c['ts'], c['mpg'], c['gp'],
                   c['draft'], res(c), c['nba_g'] or None, c['nba_mpg'], c['nba_ppg'], c.get('nba_rpg'), c.get('nba_apg'), c.get('nba_spg'), c.get('nba_bpg'),
                   c.get('nba_fg'), c.get('nba_tp'), c.get('nba_ft'), c['nba_best']]); n += 1
for c in ws[1]: c.fill = hdr
for row in ws.iter_rows(min_row=2):
    if row[2].value == 'Now':
        for c in row: c.font = Font(bold=True)
ws.freeze_panes = 'C2'
ws.auto_filter.ref = f"A1:{ws.cell(1, len(H)).column_letter}{ws.max_row}"
for k, w in dict(A=8, B=22, C=5, D=26, E=9, F=9, G=18, H=10, I=9, J=6, K=6, L=6).items(): ws.column_dimensions[k].width = w
for col in ['M','N','O','P','Q','R','S','T','U','V','W','X','Y','AA','AB','AC','AD']: ws.column_dimensions[col].width = 7
ws.column_dimensions['Z'].width = 14

p = wb.create_sheet('Prospects')
p.append(['Board rank', 'Prospect', 'Team', 'Schedule pctile', 'Class', 'Ht', 'Pos', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG%', '3P%', '3PA', 'FT%', 'TS%', 'G',
          'NBA players among 25 closest', 'Note'])
for name, v in sorted(d.items(), key=lambda kv: kv[1]['rank']):
    if v.get('none'):
        p.append([v['rank'], name, v['team'], None, v['cls'], v['ht'], v['pos']] + [None] * 12 + ['No 2026-27 D1 season (international or no games yet)'])
    else:
        me = v['me']
        p.append([v['rank'], name, v['team'], me.get('sos_pct'), v['cls'], v['ht'], v['pos'], me['pts'], me['reb'], me['ast'], me['stl'], me['blk'],
                  me['fg'], me['tp'], me['tpa'], me['ft'], me['ts'], me['gp'], v['hit25'], None])
for c in p[1]: c.fill = hdr
p.freeze_panes = 'C2'; p.auto_filter.ref = f"A1:T{p.max_row}"
for k, w in dict(A=8, B=22, C=16, D=10, E=6, F=6, G=8, S=14, T=48).items(): p.column_dimensions[k].width = w

h = wb.create_sheet('How it works')
lines = [
 'How the similar seasons are found',
 'Pool: every Division I season from 2006-07 through 2025-26 with at least 400 minutes, players who made the NBA and players who did not (ESPN box scores via sportsdataverse).',
 'A prospect is only compared with players in the same class year, within 1 inch of his listed height (2 inches only when fewer than 150 seasons qualify), and with a similar schedule strength (within 15 percentile points, widened to 25 or 40 only when fewer than 25 seasons qualify). The 20 closest seasons are listed for each prospect.',
 'Similarity uses per-40 points, rebounds, assists, steals, blocks and turnovers, plus true shooting, 3-point attempt rate, free throw rate, FT%, 3P%, height and schedule strength. Steals, blocks, rebounds and 3P% count the most, so two-way players match with two-way players and shooters with shooters. Each stat is compared against that season\'s players, so eras line up.',
 'Similarity is 0 to 100. Above 75 is a close statistical match. Below 60 means nobody in the pool looks much like him.',
 'Schedule pctile: how strong the team\'s opponents were that season, from 0 (weakest in D1) to 100 (toughest), rated from every game score with a margin-of-victory model adjusted for opponent and home court. Team pctile: how good the team itself was, on the same scale.',
 'For prospects, schedule and team strength use their team\'s full 2025-26 season, because December schedules are mostly non-conference games.',
 'Draft: year and pick number (2015 #2). Undrafted = never picked. Still in college = still playing college ball this season. NBA stats are career per-game averages through Dec 2026, and percentages are career makes over attempts.',
 'NBA result: Reached NBA = played at least one NBA game (careers through Dec 2026). Too early = the season was 2024-25 or 2025-26 and the player has no NBA games yet. No NBA games = an older season with no NBA career.',
 '',
 'Data flags',
 'Weight is not in this data source, so it is not used. Handedness is not in it either.',
 'Age is draft-night age where a birth date is known (mostly players who reached the NBA). Seasons before 2006-07 are not in the data in any usable form.',
 'For 2006-07 to 2008-09, class year rests on 2004-05 and 2005-06 data, which miss some games, so freshmen and sophomores with a known age too old for that class were dropped.',
 'Class year is counted from the player\'s first Division I season in the data. Junior college transfers and players from outside D1 count as freshmen in their first D1 season.',
 'NBA careers are matched by name, and only to NBA careers that start after the college season.',
 'International prospects have no college season, so they have no matches (see the Prospects tab).',
 'Prospect stats are 2026-27 games through Dec 20.',
]
for l in lines: h.append([l])
h['A1'].font = Font(bold=True); h['A11'].font = Font(bold=True)
h.column_dimensions['A'].width = 140
for r in h.iter_rows():
    for c in r: c.alignment = Alignment(wrap_text=True, vertical='top')

# Comps to decide: two picks per slot from his 12 closest NBA matches, plus blank columns for Zach's call
import os
if os.path.exists(D + 'comp_proposals.json'):
    cp = wb.create_sheet('Comps to decide', 0)
    CH = ['Rank', 'Prospect', 'Pos', 'Class', 'Comps must match', 'Site ceiling now', 'Site likely now', 'Site floor now',
          'Ceiling option 1', 'Ceiling option 2', 'Likely option 1', 'Likely option 2', 'Floor option 1', 'Floor option 2',
          'Flag', 'YOUR CEILING', 'YOUR LIKELY', 'YOUR FLOOR']
    cp.append(CH)
    for r in json.load(open(D + 'comp_proposals.json')):
        g = lambda k, i: (r.get(k) or [None, None])[i] if len(r.get(k) or []) > i else None
        cp.append([r['rank'], r['name'], r['pos'], r['cls'], r.get('style') or None, *r['site'], g('ceil', 0), g('ceil', 1), g('likely', 0), g('likely', 1),
                   g('floor', 0), g('floor', 1), r['flag'] or None, None, None, None])
    for c in cp[1]: c.font = Font(bold=True); c.fill = hdr
    for c in cp[1][15:]: c.fill = PatternFill('solid', fgColor='FCE4E4')
    cp.freeze_panes = 'C2'; cp.auto_filter.ref = f"A1:R{cp.max_row}"
    for k, w in dict(A=6, B=22, C=8, D=6, E=22, F=20, G=20, H=20, I=44, J=44, K=44, L=44, M=44, N=44, O=30, P=20, Q=20, R=20).items(): cp.column_dimensions[k].width = w

wb.save(D + 'similar_seasons.xlsx'); print(n, 'match rows')
