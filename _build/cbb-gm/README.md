# CBB GM build

`cbb-gm/` is the game: `index.html` (page and styles), `game.js` (engine), `ui.js` (screens), `data.js` (generated).

    python3 build_data.py          # data/ -> ../../cbb-gm/data.js
    node test_engine.js 6          # 6 headless seasons with integrity checks
    python3 test_ui.py 2           # run from repo root: Chromium plays 2 seasons, opens every tab

- `data/cbb_data.json`: ESPN teams, rosters, head coaches, colors and 2026-27 player stats for all 365 D1 teams, pulled Dec 23, 2026 in Chrome from site.api.espn.com (`/standings?group=50`, `/teams/{id}`, `/teams/{id}/roster`) and site.web.api.espn.com (`/teams/{id}/athletes/statistics`).
- `data/recruits_2027.txt`: ESPN SC Next 100, class of 2027, Dec 23, 2026. We show our own ratings, not ESPN's grades.
- NIL: CBS Sports seven tiers (Oct 2026) for 82 high-majors at tier midpoints; everything else is a labeled estimate (`build_data.py` CONF_NIL, SPECIAL_NIL).
- Titles, prestige, facilities, coach ratings: hand entered or estimated in `build_data.py`.
- Saves: gzip (CompressionStream) in localStorage key `cbbgmSave1`, about 0.8-1 MB.
- Refresh: re-pull the two files, rerun `build_data.py`. Bump `?v=` on the three scripts in `cbb-gm/index.html`.

## v2 (Dec 23, 2026)
- `calibrate.js`: replays brackets and compares seed results with 1985-2026 history (bracketodds.cs.illinois.edu). Team strength uses the efficiency-margin curve `EMC` in game.js, game SD 11.
- `seedrank.js`: median power rank of each seed line, used to set the curve.
- `data/cbb_recruits_future.json`: ESPN 2028 top 60 and 2029 top 25 (Dec 23). 2030 is generated; a new class is added 3 years out every offseason.
- 15 attributes per player from stats (build_data.py TMPL and fine_pos), archetypes, badges, dev traits, rotation by position, injuries (NCAA ISP rates), fatigue, practice plans, AD goals, job security, firing and job offers, awards, staff auto-recruiting.
- Save key `cbbgmSave2` (old v1 saves are ignored).

## v3 (Dec 23-25, 2026)
- Saves: gzip in IndexedDB (db `cbbgm`, store `s`, key `cbbgmSave3`), localStorage fallback. `migrate()` in game.js fills in fields added after a save was made, so v3 saves from any earlier build keep working.
- Data added: real 2026-27 schedules (`data/cbb_schedules.json`, ESPN), program history (`data/cbb_history.json`, Sports Reference), NBA alumni (`data/cbb_nba_alumni.json` + `data/bref_map.json`, Basketball Reference), GSR 2027 big board for the draft.
- Systems: live transfer portal with NIL bidding (5 rounds on the real Apr 7-21 window), promises, official visits, NBA Draft (2 rounds), conference tournaments and NCAA rounds one at a time with real 2027 dates, bracketology, live games rebuilt from box scores, recruiting history, achievements, career mode, JUCO and international recruits, home court by school, program budget, difficulty (DIFF in game.js: Easy and Hard change only the user's program).
- NBA GM link: `exportDraft()` writes localStorage `gfoCBBDraft`; `_build/nba-gm/gsr_draft.js` `cbbClass()` reads it.
- Tests: `test_engine.js` (seasons + realism), `test_long.js [seasons] [team] [difficulty]` (integrity checks after every phase on each difficulty), `test_recruit.js`, `test_portal.js`, `calibrate.js`, `test_ui.py` (Chromium run through every tab), `test_audit.py [team] [difficulty]` (every tab in every phase, dark mode, phone width, contact sheets in /tmp).
- Backtests (Dec 25): `backtest_real.js` (game model vs the 2,228 real D1 games played through Dec 22), `backtest_league.js [seasons]` (home win %, close games, overtime, conference tournament favorites, champion records, stat leaders, portal size, draft), `backtest_diff.js` + `backtest_diff_report.py` (each difficulty against the computer running the same school; run several schools with xargs -P 2).
- Model changes from the backtests: regular-season spread 11.2 (postseason stays 10.4), overtime (TIE_PULL 0.25 gives about 6%), guarantee games no longer swap home sites in later years, conference tournaments give the top 4 seeds byes to the quarterfinals and smaller leagues host at the higher seed, rebounds/steals/blocks spread toward the players built for them, usage USEP 4 / UCAP 0.33, recruit ratings recOvr() (No. 1 about 88), growth GROWA/GROWB, portal entry portalRate() (about a third of players), Division II/NAIA/JUCO transfers join the portal, leftover portal players sign before walk-ons, box score reads attributes against the 2026-27 league (AA) so the stat environment holds steady, the user runs the staff plan until changing it, AD goals come from expSeason() (expected results on the real schedule).
- `calib_goals.js [seasons] [school] [out.json]` + `calib_goals_report.py out.json ...`: how often computer-run schools would meet each AD goal formula, by talent rank. Goals are set so each kind is met about 55-60% of the time on Medium: talent rank 1-3 Final Four, 4-6 Elite Eight, 7-16 Sweet 16, 17-24 win an NCAA game, otherwise a wins goal (expected wins +1.2 for ranks 25-40, +0.8 below that), conference finish at the expected spot, class rank inside prestige rank + 20, and identity goals counted on regular-season games only (points E+0.3, points allowed E+0.8, home wins E+0.1). Old saves: a "Make the NCAA Tournament" goal now counts an Opening Round team.
- Box scores: the step that makes player points add up to the team score now also works in very low-scoring games where the extra points are all threes (stress test: 364,635 box scores with short rotations and overtime, 0 mismatches).
- Dec 25 later: `diag_scoring.js [seasons]` (who the top scorers are each season by class, rating and team, league rating by class, next to the real 2026-27 season). Fixes from it: recruit ratings now come from a table of real 2026-27 freshmen by class rank (RECT in game.js) instead of a formula that made deep recruits 8-12 points too good, growth GROWA 0.16 / GROWB 0.12, usage USEP 3.5 / UCAP 0.30 (about 30 players at 20+ ppg), recruiting spread (wider suitor pools for top-300 recruits, a fixed school-recruit affinity AFF, playing time counts good players at every spot, signing-day classes capped, the 12 most prestigious programs cap high school classes at 4), larger rating misses for low-ranked recruits, draft score DSR 0.25 / DSA 1.0 (about 12 freshmen in round 1). NCAA seeding: committee misses (SELNZ 3, none for the top 8 by power, full size from the 38th team down) put 12 seeds at 33-35% against 5s in calibrate.js.
