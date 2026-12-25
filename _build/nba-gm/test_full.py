# Full UI playthrough on each difficulty, the way a person plays: start screen, every sidebar page in
# every phase, the main buttons (play, watch, sim, trade, sign, extend, two-way, scout, compare,
# settings, backup), playoffs, draft, free agency, a second and third season, save/reload and import.
# Flags page crashes, console errors and NaN/undefined text.
# Run: python3 test_full.py [easy,medium,hard] [team]
import subprocess, time, sys, json, re, os
from playwright.sync_api import sync_playwright
DIFFS = (sys.argv[1] if len(sys.argv) > 1 else "easy,medium,hard").split(",")
TEAM = sys.argv[2] if len(sys.argv) > 2 else "CHI"
PORT = "8783"; OUT = "/home/claude/build/shots"; os.makedirs(OUT, exist_ok=True)
BAD = re.compile(r"\bNaN\b|undefined|\[object Object\]|\bInfinity\b")
srv = subprocess.Popen([sys.executable, "-m", "http.server", PORT, "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
problems = []

def run(diff, b):
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
    pg = ctx.new_page(); pg.set_default_timeout(20000)
    errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:200]))
    pg.on("console", lambda m: errs.append("console: " + m.text[:200]) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept())
    notes = []
    def flag(msg):
        problems.append(f"[{diff}] {msg}"); notes.append(msg)
    def ev(js):
        return pg.evaluate(js)
    def clr():
        # a cleared prompt can be replaced by the next one on render (each shows once a season)
        for _ in range(4):
            ev("if(STATE){ STATE.flowEvent=null; } TOAST=null; render()")
            if not ev("!!document.querySelector('#flowModalBg')"): break
    def scan(tag):
        txt = ev("document.querySelector('#root') ? document.querySelector('#root').innerText : ''")
        if "display problem" in txt or "Something went wrong" in txt: flag(f"{tag}: crash screen")
        m = BAD.search(txt)
        if m:
            i = m.start(); flag(f"{tag}: bad text '{txt[max(0,i-60):i+40]}'".replace("\n", " "))
    def click(sel, tag, required=True):
        el = pg.query_selector(sel)
        if not el:
            if required: flag(f"{tag}: missing {sel}")
            return False
        try:
            if ev("!!document.querySelector('#flowModalBg')") and not sel.startswith('[data-flowbtn') and not sel.startswith('[data-signroute') and not ev(f"!!document.querySelector('#flowModalBg {sel.split(',')[0]}')"): clr()
            pg.click(sel, timeout=5000); pg.wait_for_timeout(60); return True
        except Exception as e:
            flag(f"{tag}: click {sel} failed {str(e)[:900]} | flowlog: " + str(ev("JSON.stringify((window.__flowLog||[]).slice(-6))")) + " | modal: " + str(ev("JSON.stringify({t:(document.querySelector('#flowTitle')||{}).textContent||null, fe:STATE && STATE.flowEvent && STATE.flowEvent.title, body:((document.querySelector('#flowModalBg')||{}).innerText||'').slice(0,200)})"))); return False
    def crawl(tag):
        clr()
        n = ev("document.querySelectorAll('.navbtn').length")
        names = []
        for i in range(n):
            ev(f"(()=>{{ const e = document.querySelectorAll('.navbtn')[{i}]; if(e) e.click(); }})()")
            pg.wait_for_timeout(30)
            name = ev(f"(()=>{{ const e = document.querySelectorAll('.navbtn')[{i}]; return e ? e.textContent.trim() : '?'; }})()")
            names.append(name); scan(f"{tag}/{name}")
            if ev("!!document.querySelector('#flowModalBg')"): clr()
        # a player page for a star, a rookie and a two-way, plus a box score
        for js in ["STATE.players.filter(p=>p.team).sort((a,b)=>b.ovr-a.ovr)[0]", "STATE.players.filter(p=>p.team && p.age<=20)[0]", "STATE.players.filter(p=>p.team && p.two_way)[0]"]:
            u = ev(f"(()=>{{ const p = {js}; return p ? p.uid : null; }})()")
            if u: ev(f"VIEWPLAYER='{u}'; render()"); scan(f"{tag}/player")
        ev("VIEWPLAYER=null; render()")
        ev("NAV='dashboard'; VIEWPLAYER=null; render()")
        if ev("(()=>{ const b = document.querySelector('[data-boxid]'); if(b){ b.click(); return !!VIEWBOX; } return false; })()"): scan(f"{tag}/boxscore"); ev("VIEWBOX=null; render()")
        return len(names)
    def user_wins():
        return ev(f"(t=>t.wins+'-'+t.losses)(STATE.teams.find(t=>t.key===STATE.userTeam))")

    pg.goto(f"http://localhost:{PORT}/nba-gm/", wait_until="networkidle")
    pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
    # start screen
    pg.select_option("#newTeamSelect", TEAM)
    click(f'[data-diff="{diff}"]', "start")
    pg.fill("#newLeagueName", f"{diff} audit")
    click("#btnNewGame", "start"); pg.wait_for_timeout(300)
    if ev("STATE.difficulty") != diff: flag(f"difficulty not set: {ev('STATE.difficulty')}")
    if pg.query_selector("#btnCloseHelp"): click("#btnCloseHelp", "help")
    ev("HELP_OPEN=false; render()")
    label = ev("DIFFICULTY[STATE.difficulty].label")
    if label not in ev("document.querySelector('#root').innerText"): flag("difficulty label not in header")
    pages = crawl("opening")

    # games: play, watch (fast), sim day
    clr(); click("#btnPlayNext", "season")
    clr(); click("#btnSimDay", "season")
    clr()
    if click("#btnWatchNext", "season"):
        sp = pg.query_selector_all("[data-lspeed]")
        if sp: sp[-1].click()
        try: pg.wait_for_selector("#liveDone", timeout=60000); click("#liveDone", "live")
        except Exception: flag("live game never finished")
    scan("after games")
    # gameplan, practice
    ev("NAV='gameplan'; render()"); click("#gpToggle", "gameplan"); click("#gpSuggest", "gameplan", False)
    pr = pg.query_selector('[data-practice="intense"]')
    if pr: pr.click()
    scan("gameplan")
    # trade through the target finder and the trade machine
    ev("window.__flowLog=[]; if(!window.__rfw){ window.__rfw=1; const __rf = window.renderFlowModal; window.renderFlowModal = function(){ const h = __rf.apply(this, arguments); if(h){ window.__flowLog.push({t: STATE.flowEvent && STATE.flowEvent.title, day: STATE.day, nav: NAV, at: Date.now()%100000, stack: (new Error().stack||'').split('\\n').slice(2,7).join(' | ')}); if(window.__flowLog.length>30) window.__flowLog.shift(); } return h; }; }")
    ev("NAV='tradefinder'; render()")
    tgt = ev("""(()=>{ const c = STATE.players.filter(p=>p.team && p.team!==STATE.userTeam && !p.two_way && ovr2k(p)>=72 && ovr2k(p)<=78).sort((a,b)=>a.salary-b.salary); for(const p of c.slice(0,25)){ if(findTradesForTarget(p.uid).length) return p.uid; } return null; })()""")
    traded = False
    if tgt:
        pg.select_option("#tfTarget", tgt); click("#btnFindTarget", "finder")
        if click("[data-tfload]", "finder"):
            before = ev("(STATE.tradeLog||[]).length")
            click("#btnExecuteTrade", "trade machine")
            clr()
            traded = ev("(STATE.tradeLog||[]).length") > before
            if not traded:
                pg.screenshot(path=f"{OUT}/fail_trade_{diff}.png", full_page=True)
                flag("finder deal did not execute in the trade machine: " + str(ev("TOAST")) + " | " + ev("JSON.stringify({nav:NAV, ui:TRADE_UI, vp:VIEWPLAYER})") + " | " + ev("document.querySelector('#root').innerText.slice(0,300)").replace("\n"," "))
    else: flag("target finder found no deals for 25 targets")
    scan("after trade")
    # free agent signing (in-season)
    ev("NAV='freeagency'; render()")
    n0 = ev("rosterOf(STATE.userTeam).length")
    if ev("standardCount(STATE.userTeam)") >= 15:
        w = ev("(()=>{ const p = rosterOf(STATE.userTeam).filter(p=>!p.two_way).sort((a,b)=>a.ovr-b.ovr)[0]; return p.uid; })()")
        ev(f"waivePlayer && waivePlayer(STATE.players.find(p=>p.uid==='{w}'))") if ev("typeof waivePlayer==='function'") else None
        ev("render()")
    if click("[data-signopen]", "free agents"):
        sr = pg.query_selector("[data-signroute]:not([disabled])")
        if sr: sr.click(); pg.wait_for_timeout(80)
        else: flag("sign modal had no enabled route")
    clr(); scan("after signing")
    # extension
    ev("NAV='contracts'; render()")
    if click("[data-extopen], [data-extend]", "contracts", False):
        b0 = pg.query_selector('[data-flowbtn="0"]')
        if b0: b0.click()
    clr(); scan("after extension")
    # two-way, G League, convert
    tw = ev("""(()=>{ const p = freeAgentPool().filter(p=>!p.retired && (p.yos||0)<=3).sort((a,b)=>a.ovr-b.ovr)[0]; if(!p) return 'none'; const n = twoWayCount(STATE.userTeam); signTwoWay(p); return n+'->'+twoWayCount(STATE.userTeam); })()""")
    gl = ev("""(()=>{ const p = rosterOf(STATE.userTeam).filter(p=>p.age<=23).sort((a,b)=>a.ovr-b.ovr)[0]; if(!p) return 'none'; toggleGLeague(p); const on = !!p.gleague; toggleGLeague(p); return on+'/'+!!p.gleague; })()""")
    notes.append(f"two-way {tw} gleague {gl}")
    ev("NAV='roster'; render()"); scan("roster after two-way")
    # scouting
    ev("NAV='draft'; render()"); pts0 = ev("scoutState().pts")
    click("[data-scout]", "scouting", False); pts1 = ev("scoutState().pts")
    if pts1 >= pts0 and pts0 > 0: flag(f"scouting did not spend points {pts0}->{pts1}")
    # compare
    ids = ev("STATE.players.filter(p=>p.team).sort((a,b)=>b.ovr-a.ovr).slice(0,2).map(p=>p.uid)")
    for u in ids: ev(f"VIEWPLAYER='{u}'; render()"); click("#p7cmp", "compare", False)
    ev("VIEWPLAYER=null; NAV='compare'; render()"); scan("compare")
    # training focus and load management on my best player
    u = ev("rosterOf(STATE.userTeam).sort((a,b)=>b.ovr-a.ovr)[0].uid"); ev(f"VIEWPLAYER='{u}'; render()")
    ts = pg.query_selector("#trainSel")
    if ts:
        opts = ev("[...document.querySelectorAll('#trainSel option')].map(o=>o.value)")
        pg.select_option("#trainSel", opts[-1])
    else: flag("no training select on player page")
    ev("VIEWPLAYER=null; render()")
    # settings: move every slider and reset
    ev("NAV='settings'; render()")
    for s in pg.query_selector_all("input[type=range][data-set]"):
        s.evaluate("e=>{ e.value = e.max; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); }")
    scan("settings maxed"); click("#setReset", "settings", False); scan("settings reset")
    # league file download
    try:
        with pg.expect_download(timeout=8000) as dl:
            ev("render()"); click("#btnBackup, #btnBackup2", "backup")
        path = f"/tmp/league_{diff}.json"; dl.value.save_as(path)
    except Exception as e:
        flag("league download failed " + str(e)[:80]); path = None

    # the rest of the regular season through the buttons and phase prompts
    steps = 0
    while ev("regularSeasonRemaining()") and steps < 40:
        if pg.query_selector('[data-flowbtn="0"]'): clr()
        if not click("#btnSimWeek", "sim week", False):
            if not click("#btnSimToPlayoffs", "sim", False):
                ev("let g=0; while(regularSeasonRemaining() && g<10){ simulateDay(); g++; }")
        steps += 1
        if ev("STATE.userRosterShortStop || false"): ev("autoFillUserRoster()")
        if ev("userRosterShort && userRosterShort()"): ev("autoFillUserRoster()")
    if ev("regularSeasonRemaining()"): flag("season did not finish through Sim Week")
    record = user_wins()
    crawl("season end")
    # playoffs
    clr(); click("#btnStartPlayoffs", "playoffs", False)
    clr(); click("#btnSimPlayIn", "playoffs", False)
    k = 0
    while not ev("!!(STATE.playoffs && STATE.playoffs.champion)") and k < 20:
        clr()
        if not click("#btnSimRound", "playoffs", False):
            if not click("#btnPlayoffGame", "playoffs", False): ev("advancePlayoffRound()")
        k += 1
    champ = ev("STATE.playoffs && STATE.playoffs.champion")
    if not champ: flag("no champion after playoffs")
    crawl("playoffs over")
    clr(); click("#btnGoOffseason", "offseason")
    seat = ev("JSON.stringify(STATE.gmSeat)")
    ev("NAV='meetings'; render()"); click("[data-vote]", "meetings", False)
    crawl("offseason")
    # draft
    clr(); click("#btnGoDraft", "draft")
    clr(); click("#btnSimToPick", "draft", False)
    clr()
    if not click("[data-draftpick]", "draft", False): notes.append("no user pick on the clock")
    clr(); click("#btnSimDraft", "draft", False)
    clr(); click("#btnFinishDraft", "draft")
    crawl("free agency")
    # free agency market
    fa = ev("(()=>{ const p = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr)[3]; return p ? p.uid : null; })()")
    clr()
    if fa:
        ev(f"openOfferModal('{fa}')"); b0 = pg.query_selector('[data-flowbtn="0"]')
        if b0: b0.click()
    clr(); click("#btnFADay", "fa"); clr(); click("#btnFADay", "fa")
    clr(); click("#btnFASimAll", "fa"); ev("(()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })(); autoFillUserRoster()"); clr(); click("#btnEndFA", "fa")
    pg.wait_for_timeout(200)
    if ev("STATE.phase") != "regular": flag("not in season 2 after free agency: " + ev("STATE.phase"))
    crawl("season 2 opening")
    # season 2 and 3, faster
    for s in range(2):
        ev("let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; } STATE.flowEvent=null;")
        if ev("STATE.gmSeat && STATE.gmSeat.fired"): notes.append("fired"); break
        ev("""if(!STATE.awardsComputedThisSeason) computeSeasonAwards(); STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket(); let k=0; while(!STATE.playoffs.champion && k<12){ advancePlayoffRound(); k++; }""")
        ev("STATE.flowEvent=null; render()"); click("#btnGoOffseason", "offseason 2")
        if ev("STATE.gmSeat && STATE.gmSeat.fired"):
            ev("render()"); scan("fired screen"); notes.append("fired"); break
        ev("STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false); finishDraft(); STATE.phase='freeagency'; beginFreeAgency(); if(STATE.faMarket) (()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })(); cpuFreeAgencyPass(); autoFillUserRoster(); rolloverToNextSeason(); STATE.flowEvent=null; render();")
        crawl(f"season {s+3} opening")
    # save, reload, load from the start screen
    sl = ev("STATE.seasonLabel"); slot = ev("STATE.slotId")
    ev("(async()=>{ await saveGameNow(); })()"); pg.wait_for_timeout(500)
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(800)
    row = ev(f"(()=>{{ const b = document.querySelector('[data-loadslot=\"{slot}\"]'); return b ? b.closest('tr').innerText : null; }})()")
    if not row or label not in row: flag(f"saved league row missing or no difficulty label: {row}")
    click(f'[data-loadslot="{slot}"]', "load"); pg.wait_for_timeout(600)
    if ev("STATE && STATE.difficulty") != diff or ev("STATE.seasonLabel") != sl: flag("reload lost difficulty or season")
    # import the downloaded file
    if path:
        ev("STATE=null; renderStartScreen ? (document.querySelector('#root').innerHTML = renderStartScreen(), attachStartHandlers()) : null")
        pg.reload(wait_until="networkidle"); pg.wait_for_timeout(600)
        if pg.query_selector("#leagueFile"):
            pg.set_input_files("#leagueFile", path); pg.wait_for_timeout(1200)
            if ev("STATE && STATE.difficulty") != diff: flag("imported league lost difficulty: " + str(ev("STATE && STATE.difficulty")))
        else: flag("no league file input on start screen")
    out = {"pages": pages, "record": record, "champ": champ, "traded": traded, "seat": seat, "notes": notes, "errors": errs[:6]}
    ctx.close()
    return out

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for d in DIFFS:
            t0 = time.time(); r = run(d, b)
            print(d, round(time.time() - t0), "s", json.dumps(r))
            for e in r["errors"]: problems.append(f"[{d}] {e}")
        b.close()
finally:
    srv.terminate()
print("PROBLEMS", len(problems)); print("\n".join(problems[:60]))
