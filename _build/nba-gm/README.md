# NBA GM build

`nba-gm/index.html` is generated. Don't edit it by hand: edit the files here and rebuild.

    python3 build_gm.py garsgm-source.html ../../nba-gm/index.html

- `garsgm-source.html`: the Gar's GM claude.ai artifact (Sept 20, 2026), untouched.
- `build_gm.py`, `edits2.py`: every change to the source, each anchored on exact text (the build stops if an anchor is missing).
- `data_step.py`, `rosters.py`, `data/`: rosters and contracts. `bbref_contracts.txt` is Basketball Reference's 2026-27 contracts page (name|team|2026-27 salary in $1,000s|years|options) and `espn_adjust.txt` is ESPN roster data, both read Dec 18-19, 2026. Refresh these files and rebuild to update rosters.
- `ledger.js`: real first-round pick ownership 2028-2033 (RealGM, Dec 18, 2026).
- `gm2k.js`: 2K-scale ratings, progression, dead money, options, roster fill, re-rating.
- `gsr_draft.js`: draft class from the big board, 3-2-1 lottery, draft room.
- `test_*.py`: headless checks (Playwright + Chrome): a full season and draft, a page crawl, and a multi-season league health sim.

Folders starting with `_` are not published by GitHub Pages.
