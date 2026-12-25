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
