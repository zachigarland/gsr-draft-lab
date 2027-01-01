"""Build nba-gm/index.html for the Gar's Front Office site from the Gar's GM artifact source.
Usage: python3 build_gm.py SRC.html OUT.html
Every edit is anchored on exact text and fails loudly if the anchor is missing."""
import json, re, sys
from pathlib import Path

HERE = Path(__file__).parent
src_path, out_path = sys.argv[1], sys.argv[2]
L = Path(src_path).read_text(encoding="utf-8").split("\n")

# ---------- data lines: rosters (in-season trades through Dec 16, 2026) ----------
DATA = {i for i, l in enumerate(L) if l.startswith(("const PLAYERS_SEED", "const TEAMS =", "const REAL_DRAFT_PROSPECTS"))}
pi = next(i for i in DATA if L[i].startswith("const PLAYERS_SEED"))
players = json.loads(L[pi][L[pi].index("=") + 1:].strip().rstrip(";"))
sys.path.insert(0, str(HERE))
from data_step import update_players, r2k_table
players, DEAD, ROSTER_REPORT = update_players(players)
R2K = r2k_table(players)
from data_step import apply_ratings
print("re-rated (2026-27 stats):", apply_ratings(players))
# attribute display tables from the re-rated league, so a player's raised skills don't all read 96-99
_R2Kafter = r2k_table(players)
for _k in _R2Kafter:
    if _k != "ovr": R2K[_k] = _R2Kafter[_k]
from data_step import apply_tendencies
print("tendencies (2026-27 per-36):", apply_tendencies(players))
from data_step import apply_real_minutes
print("real minutes:", apply_real_minutes(players))
from data_step import apply_ladders
print("salary ladders:", apply_ladders(players))
from data_step import team_adjustments
TEAM_ADJ, TEAM_SLOPE = team_adjustments(players)
print("team adj slope:", TEAM_SLOPE, "range", min(TEAM_ADJ.values()), max(TEAM_ADJ.values()))

# real names for the 2028-2030 classes (replaces the older research lists, drops 2031)
from data_step import future_classes
_fc = future_classes()
_ri = next(i for i in DATA if L[i].startswith("const REAL_DRAFT_PROSPECTS"))
_old = json.loads(L[_ri][L[_ri].index("=") + 1:].strip().rstrip(";"))
_new = {"2027": _old.get("2027", []), **_fc}
L[_ri] = "const REAL_DRAFT_PROSPECTS = " + json.dumps(_new) + ";"
print("future classes:", {k: len(v) for k, v in _new.items()})
print("rosters:", {k: (len(v) if isinstance(v, list) else v) for k, v in ROSTER_REPORT.items()})
L[pi] = "const PLAYERS_SEED = " + json.dumps(players) + ";\nconst DEAD_MONEY_SEED = " + json.dumps(DEAD) + ";\nconst R2K = " + json.dumps(R2K) + ";\nconst TEAM_REAL_DIFF_2627 = " + json.dumps({l.split("|")[0]: float(l.strip().split("|")[3]) for l in open(HERE / "data/espn_standings_1219.txt") if "|" in l and not l.startswith("#")}) + ";"

# ---------- head and CSS ----------
style_start = next(i for i, l in enumerate(L) if l.strip() == "<style>")
style_end = next(i for i, l in enumerate(L) if l.strip() == "</style>" and i > style_start)
css = "\n".join(L[style_start + 1:style_end])
tok_a = css.index("/* ---- Design tokens")
tok_b = css.index("*{box-sizing:border-box}")
css = css[:tok_a] + (HERE / "brand.css").read_text() + "\n" + css[tok_b:]
css += "\n" + (HERE / "brand_after.css").read_text()

HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>try{if(localStorage.getItem("gsrTheme")==="dark"){document.documentElement.dataset.theme="dark";document.documentElement.style.background="#0B0B0C"}}catch(e){}</script>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>NBA GM: Free Game With Real Rosters and Cap Rules | Gar's Front Office</title>
<meta name="description" content="Run an NBA team with real 2026-27 rosters and contracts, the salary cap, tax and both aprons, trades, free agency, a full season sim and a draft built on the Gar's Front Office 2027 big board.">
<link rel="canonical" href="https://garsfrontoffice.com/nba-gm/">
<meta property="og:title" content="NBA GM: Free Game With Real Rosters and Cap Rules | Gar's Front Office">
<meta property="og:description" content="Run any NBA team: real rosters, contracts, cap and aprons, trades, free agency and a draft on the Gar's Front Office big board.">
<meta property="og:image" content="https://garsfrontoffice.com/tools/gars-logo-1024.png">
<meta name="twitter:card" content="summary">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<script src="../tools/shell.js?v=20270101d" defer></script>
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "VideoGame", "name": "NBA GM", "url": "https://garsfrontoffice.com/nba-gm/", "description": "Free NBA general manager game with real 2026-27 rosters, contracts and salary cap rules.", "genre": ["Sports", "Simulation"], "gamePlatform": "Web browser", "applicationCategory": "Game", "operatingSystem": "Any", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}, "publisher": {"@type": "Organization", "name": "Gar's Front Office", "url": "https://garsfrontoffice.com/"}}</script>
<script src="../tools/tools.js?v=20261221a" defer></script>
<style>"""
body = "\n".join(L[style_end + 1:])
assert body.lstrip().startswith('<div id="root"></div>')
doc = HEAD + "\n" + css + "\n</style>\n</head>\n<body>\n" + body

# rename the game's CSS variables so they cannot clash with the site's (--panel, --muted, ...)
VARS = r"bg|panel3|panel2|panel|border|text2|text|muted|accent-ink|accent2|accent|good-bg|good|bad-bg|bad|tax-bg|tax|apron1-bg|apron1|apron2-bg|apron2|shadow|font-display|font-body|font-mono"
head_part, rest = doc.split("<style>", 1)
css_part, rest2 = rest.split("</style>", 1)
brand_vars = (HERE / "brand.css").read_text()
after_vars = (HERE / "brand_after.css").read_text()
game_css = css_part.replace(brand_vars, "@@BRAND@@").replace(after_vars, "@@AFTER@@")
game_css = re.sub(r"--(" + VARS + r")(?![\w-])", r"--gm-\1", game_css)
game_css = game_css.replace("@@BRAND@@", brand_vars).replace("@@AFTER@@", after_vars)
# the JS (inline styles) uses var(--x) too; leave the data lines alone
out_lines = []
for line in rest2.split("\n"):
    if line.startswith(("const PLAYERS_SEED", "const TEAMS =", "const REAL_DRAFT_PROSPECTS")):
        out_lines.append(line); continue
    out_lines.append(re.sub(r"var\(--(" + VARS + r")\)", r"var(--gm-\1)", line))
doc = head_part + "<style>" + game_css + "</style>" + "\n".join(out_lines)


def rep(old, new, count=1):
    global doc
    n = doc.count(old)
    assert n == count, (n, old[:90])
    doc = doc.replace(old, new)


def cut(start, end, new, keep_end=True):
    """Replace from `start` up to (not including) `end` with `new`."""
    global doc
    a = doc.index(start); b = doc.index(end, a)
    assert doc.count(start) == 1, start[:80]
    doc = doc[:a] + new + doc[b:] if keep_end else doc[:a] + new + doc[b + len(end):]


# ---------- save key, theme (the site header owns light/dark) ----------
rep('const SAVE_KEY = "garsgm_save_v1";', 'const SAVE_KEY = "gfo_nbagm_save_v1";')
cut('let THEME = "system";', "function showToast(msg)",
    'let THEME = "site"; // light and dark come from the site header toggle (tools/shell.js)\nfunction applyTheme(){}\nfunction setTheme(t){}\n\n')

# ---------- start screen and sidebar ----------
cut("function renderStartScreen(){", "function attachStartHandlers(){", (HERE / "start.js").read_text() + "\n")
rep("""<div class="logo">Gar's<span>GM</span></div>""", """<div class="logo">NBA <span>GM</span><small>Gar's Front Office</small></div>""")
rep("""${STATE.phase==='draft' ? navItem('draft','Draft') : ''}""",
    """${navItem('draft', STATE.phase==='draft' ? 'Draft Room' : 'Draft Class')}""")
a = doc.index('<div class="themeToggle" style="margin:0 8px 8px">')
blk_end = doc.index('<div class="tiny muted" style="padding:8px 8px 2px">', a)
doc = doc[:a] + doc[blk_end:]
rep("case 'draft': return 'Draft';", "case 'draft': return STATE.phase==='draft' ? 'Draft Room' : 'Draft Class';")

# ---------- draft: board class, 3-2-1 lottery, pick ledger, live draft room ----------
gsr = (HERE / "gsr_draft.js").read_text()
cut("function computeDraftOrder(){", "// who currently HOLDS the original team's pick", "")
cut("function runDraft(){", "/* ============================== CAREER VALUE", "")
cut("function renderDraft(){", "/* ---------- PLAYOFFS ---------- */", "")
cut("// Real researched prospects (see REAL_DRAFT_PROSPECTS / \"About the data\") fill the best draft",
    "/* ============================== COACHING STAFF", gsr + "\n")
rep("""  if(STATE.phase==='draft'){
    return `<button class="primary" id="btnRunDraft">Run the Draft</button>`;
  }""", """  if(STATE.phase==='draft'){
    const d = STATE.draftLive;
    if(d && d.done) return `<button class="primary" id="btnFinishDraft">Continue to Free Agency</button>`;
    const s = d ? currentSlot() : null, mine = !!(s && slotOwner(s).owner===STATE.userTeam);
    return `${mine?'':`<button class="primary" id="btnSimToPick">Sim to My Pick</button>`}<button id="btnSimDraft">${mine?'Auto-Pick and Sim to End':'Sim Rest of Draft'}</button>`;
  }""")
rep("""  bind('btnGoDraft', ()=>{ STATE.phase='draft'; NAV='draft'; generateDraftClass(); saveGame(); render(); });
  bind('btnRunDraft', ()=>{ runDraft(); STATE.phase='freeagency'; beginFreeAgency(); NAV='freeagency'; render(); });""",
    """  bind('btnGoDraft', ()=>{ STATE.phase='draft'; NAV='draft'; generateDraftClass(); startLiveDraft(); saveGame(); render(); });
  bind('btnSimToPick', ()=>{ if(!STATE.draftLive) startLiveDraft(); simDraftPicks(true); NAV='draft'; VIEWPLAYER=null; render(); });
  bind('btnSimDraft', ()=>{ if(!STATE.draftLive) startLiveDraft(); simDraftPicks(false); NAV='draft'; VIEWPLAYER=null; render(); });
  bind('btnFinishDraft', ()=>{ finishDraft(); STATE.phase='freeagency'; beginFreeAgency(); NAV='freeagency'; render(); });
  document.querySelectorAll('[data-draftpick]').forEach(elx=>elx.onclick=()=>{
    const s = currentSlot(); if(!s || slotOwner(s).owner!==STATE.userTeam) return;
    const p = STATE.draftClass.find(x=>x.uid===elx.dataset.draftpick);
    if(p && makeDraftPick(p.uid)){ saveGame(); showToast(`You drafted ${p.name} at No. ${s.overall}.`); } else render();
  });""")
rep("STATE.draftOrder = null; STATE.draftClass = null;",
    "STATE.draftOrder = null; STATE.draftClass = null; STATE.draftOrder2 = null; STATE.draftLive = null; STATE.lotteryInfo = null; STATE.draftSource = null;")
rep("(picksFromA||[]).forEach(pk=>{ A.picks=A.picks.filter(x=>x!==pk); B.picks.push(pk); });",
    "(picksFromA||[]).forEach(pk=>{ A.picks=A.picks.filter(x=>x!==pk); pk.movedInGame=true; B.picks.push(pk); });")
rep("(picksFromB||[]).forEach(pk=>{ B.picks=B.picks.filter(x=>x!==pk); A.picks.push(pk); });",
    "(picksFromB||[]).forEach(pk=>{ B.picks=B.picks.filter(x=>x!==pk); pk.movedInGame=true; A.picks.push(pk); });")
rep("  const frontOffice = {};\n  teams.forEach(t=>{ frontOffice[t.key]",
    "  applyLedger2027(teams);\n  const frontOffice = {};\n  teams.forEach(t=>{ frontOffice[t.key]")
prof = re.search(r"\n        \$\{p\.real \? `<p class=\"small\"><span class=\"badge\">Real prospect</span>.*\n", doc)
assert prof
doc = doc[:prof.start()] + "\n        ${prospectBlurb(p)}\n" + doc[prof.end():]

# draft-night ratings in line with the real 2026 rookies in the data (No. 1 pick around 70-75)
rep("  const tier = clamp(90 - rank*1.6 + (rng()*10-5), 45, 88);\n  function r(){ return clamp(Math.round(tier + (rng()*24-12)), 30, 92); }",
    "  const tier = clamp(65 - rank*0.5 + (rng()*6-3), 30, 68);\n  function r(){ return clamp(Math.round(tier + (rng()*20-10)), 30, 90); }")
# the site header's height can change after fonts load, so the sticky sidebar measures it itself
rep("/* ---------- BOOT ---------- */", """/* ---------- site header height (for the sticky sidebar) ---------- */
function fitSiteHeader(){ const h = document.querySelector('.gsr-hd'); if(h) document.documentElement.style.setProperty('--gm-hd', h.offsetHeight+'px'); }
document.addEventListener('DOMContentLoaded', ()=>{ fitSiteHeader(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fitSiteHeader);
  const h = document.querySelector('.gsr-hd'); if(h && window.ResizeObserver) new ResizeObserver(fitSiteHeader).observe(h); });
addEventListener('resize', fitSiteHeader);

/* ---------- BOOT ---------- */""")

# the 2nd-apron note was always worded as if the team were over it
rep('<p class="muted">2nd-apron restrictions in effect:', '<p class="muted">${sal>CBA.APRON2?\'2nd-apron restrictions in effect\':\'If you go over the 2nd apron\'}:')

exec((HERE / 'edits2.py').read_text())

# ---------- About the data ----------
m = re.search(r"\n    <p>Draft classes for 2027-2031 [^\n]*\n", doc); assert m
doc = doc[:m.start()] + """
    <p>The 2027 draft class is the live Gar's Front Office big board, read from the site when the draft opens (the top 75 prospects). Their game ratings are a model: draft rank sets the overall, and each player's stat line moves his shooting, passing, rebounding and defense up or down. Players I think should go back to school are still in the class, marked ANOTHER YEAR. CPU teams draft close to the board, with the odd reach for a thin position. Later classes (2028-2031) use researched names at the top and generated depth after that.</p>
    <p>The 2027, 2028 and 2029 lotteries use the 3-2-1 system the site's lottery tool runs: all 16 lottery picks are drawn, the three worst teams get 2 balls and can fall no lower than No. 12, and round 2 goes by record. 2027 pick ownership follows the site's pick tracker. First-round picks for 2028-2033 follow RealGM (checked Dec. 18, 2026): straight trades and top-N protections start with the team that really holds them, and swaps and "most favorable of" deals (marked COND.) settle on draft night against the real order. RealGM's biggest multi-team webs in 2028 are simplified so each team still ends up with the right number of picks in the right order. Traded second-round picks for 2028-2033 come from RealGM (Dec. 19). Where a second-rounder goes to the more favorable of several teams' picks, it starts with the first team named. A pick traded inside your game goes to whoever holds it.</p>
""" + doc[m.end():]
rep("    <p>Rosters reflect the real 2026-27 season as researched through mid-September 2026,",
    """    <p><b>Rosters and contracts (Dec. 18, 2026).</b> Every team, salary, contract length and player or team option comes from Basketball Reference's 2026-27 contracts page, and current teams from ESPN's 2026-27 rosters. That covers every trade through Dec. 16. Players with no contract and no games this season were moved to free agency. Young players on two-way deals who haven't played yet were kept where they were, which is a guess. Dead money from waived players (Basketball Reference) is on each team's cap sheet. Future salaries follow each contract's actual year-by-year amounts from Basketball Reference (Dec. 19), including rookie extensions that start next season. New deals signed in the game step up about 3% a year (8% for rookie deals). A team that is still under the salary floor when the regular season ends pays the shortfall to its players, like the real CBA.</p>
    <p><b>Ratings and progression.</b> Ratings are shown on a 2K-style scale: the best player in the league is about 98, a good starter about 80, the middle of the league about 75. Ratings move three times a season like 2K's MyNBA: two in-season updates driven by how a player is producing against his rating, and an offseason update by age and potential (young players grow, primes hold, veterans past 30 decline). Each offseason the league is re-rated rank for rank against the real 2026-27 league, so a 90 always means the same thing and scoring doesn't creep up over a long save. See the Progression page.</p>
    <p><b>Money.</b> The cap, tax and aprons rise about 6% a year and are kept in your save. Minimum salaries, the rookie scale and free agent asks grow with the cap. A free agent asks for a share of the cap set by his rating, up to the real max (25%, 30% or 35% of the cap by years of service). Waiving a player leaves his money on your cap as dead money, stretched if you choose. Options are decided when free agency opens.</p>
    <p>Rosters reflect the real 2026-27 season as researched through mid-September 2026,""")

# ---------- names, em dashes, emoji (visible text only; data lines untouched) ----------
doc = doc.replace("Gar's GM is an unofficial", "NBA GM is an unofficial")
lines = doc.split("\n")
EMOJI = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u26FF\u2700-\u27BF]\uFE0F? ?")
for i, l in enumerate(lines):
    if l.startswith(("const PLAYERS_SEED", "const TEAMS =", "const REAL_DRAFT_PROSPECTS")):
        continue
    l = l.replace("'— favors", "'(favors").replace("'— money talks'", "'(money talks)'")
    l = re.sub(r"\(favors ([^']*)'", r"(favors \1)'", l)
    l = l.replace("— Full Schedule", ": Full Schedule").replace("</b> — Team West", "</b>, Team West")
    l = l.replace('"—"', '"-"').replace("'—'", "'-'").replace(">—<", ">-<")
    l = l.replace(" — ", ", ").replace("—", "-")
    l = EMOJI.sub(lambda mm: mm.group(0) if mm.group(0).startswith(("\u2630", "\u2715")) else "", l)
    lines[i] = l
doc = "\n".join(lines)
Path(out_path).parent.mkdir(parents=True, exist_ok=True)
import re as _re
doc, _n = _re.subn(r"<p>Player ratings \(0-99\) are derived from real 2025-26[^<]*", "<p>Player ratings started from 2025-26 box score rates and advanced metrics, then were re-rated in December 2026 against real 2026-27 production (ESPN per-36 numbers through Dec 19), weighted by minutes played. Young players with small samples lean on draft position. Each player's shot volume, assist rate and rebound rate in the sim are also fit to his real 2026-27 per-36 line, so a high-usage scorer plays like one. Ratings are a model, not an official rating.", doc)
assert _n == 1, "about ratings text"
doc = doc.replace("<p>Player ratings started from 2025-26", """<p><b>Season and leagues (Dec. 19, 2026).</b> Each league has a name and a difficulty, and several can be saved in one browser. The season is 82 games in the real NBA format, the trade deadline is Feb. 4 and the sim stops for it, and prompts walk you from the deadline to the playoffs, the draft and free agency. Team strength comes from player overalls like 2K, and in 2026-27 each team also carries how far its real point differential (ESPN, Dec. 19) sits above or below what its ratings predict, for the share of that rotation still together. Trades follow the 2023 CBA salary rules, and CPU teams ask more for their three best players. Free agents can be signed all year with cap space, the mid-level exception or a minimum deal. Head coaches are the real 2026-27 coaches. The 2028 draft class comes from the Gar's Front Office 2028 board, 2029 and 2030 from NBA Draft Room's running mocks, and later classes are generated.</p>
    <p>Player ratings started from 2025-26""", 1)
# plain text about the game under the start screen, so search engines and AI assistants can read it
assert doc.count('<div id="root"></div>') == 1
doc = doc.replace('<div id="root"></div>', '<div id="root"></div>\n' + (HERE / "about.html").read_text().rstrip("\n"), 1)
Path(out_path).write_text(doc, encoding="utf-8")
print("wrote", out_path, len(doc))
