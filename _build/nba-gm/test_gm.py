import subprocess, time, sys, json
from playwright.sync_api import sync_playwright

ROOT = "/home/claude/gsr-draft-lab"
OUT = "/home/claude/build/shots"
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "-d", ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 1366, "height": 900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console." + m.type + ": " + m.text) if m.type in ("error", "warning") else None)
        pg.goto("http://localhost:8765/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=15000)
        print("board:", pg.evaluate("[GSR_BOARD_STATE, GSR_BOARD&&GSR_BOARD.length, GSR_BOARD_DATE]"))
        pg.screenshot(path=f"{OUT}/1_start.png", full_page=False)
        pg.select_option("#newTeamSelect", "NOP")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnNewGame")
        pg.wait_for_timeout(500)
        if pg.query_selector("#helpModalBg"):
            pg.evaluate("HELP_OPEN=false; render()")
        print("NOP roster has MPJ:", pg.evaluate("rosterOf('NOP').map(p=>p.name).filter(n=>/Porter|Mann|Green|Murphy/.test(n))"))
        print("2027 picks SAS:", pg.evaluate("STATE.teams.find(t=>t.key==='SAS').picks.filter(p=>p.year===1).map(p=>p.round+':'+p.from)"))
        pg.screenshot(path=f"{OUT}/2_dashboard.png")
        pg.evaluate("NAV='draft'; render()")
        pg.screenshot(path=f"{OUT}/3_draftclass.png")
        pg.evaluate("NAV='capsheet'; render()")
        pg.screenshot(path=f"{OUT}/4_capsheet.png")
        # whole season
        t0 = time.time()
        pg.evaluate("let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; } render();")
        print("season sim s:", round(time.time() - t0, 1))
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnStartPlayoffs"); pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnSimPlayIn")
        for _ in range(4):
            pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnSimRound")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnGoOffseason")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnGoDraft")
        pg.wait_for_timeout(300)
        print("source:", pg.evaluate("STATE.draftSource"), "class:", pg.evaluate("STATE.draftClass.length"))
        print("lottery:", pg.evaluate("JSON.stringify(STATE.lotteryInfo && STATE.lotteryInfo.system)"), pg.evaluate("STATE.draftOrder.slice(0,5)"))
        print("slots owners 1-30:", pg.evaluate("STATE.draftLive.slots.slice(0,30).map(s=>s.orig+'>'+slotOwner(s).owner).join(' ')"))
        pg.screenshot(path=f"{OUT}/5_draftroom.png")
        if pg.query_selector("#btnSimToPick"):
            pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnSimToPick")
        print("on clock:", pg.evaluate("(()=>{const s=currentSlot(); return s? [s.overall, slotOwner(s).owner] : 'done'})()"))
        pg.screenshot(path=f"{OUT}/6_onclock.png")
        btn = pg.query_selector("[data-draftpick]")
        if btn:
            btn.click(); pg.wait_for_timeout(200)
            print("my picks:", pg.evaluate("STATE.draftLive.picks.filter(p=>p.team===STATE.userTeam).map(p=>p.overall+' '+p.name)"))
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnSimDraft")
        pg.screenshot(path=f"{OUT}/7_draftdone.png")
        print("first 10:", pg.evaluate("STATE.draftLive.picks.slice(0,10).map(p=>p.overall+' '+p.team+' '+p.name+' #'+p.boardRank).join(' | ')"))
        uid = pg.evaluate("STATE.draftLive.picks[0].uid")
        pg.evaluate(f"VIEWPLAYER='{uid}'; render()")
        pg.screenshot(path=f"{OUT}/8_profile.png")
        pg.evaluate("VIEWPLAYER=null; render()")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnFinishDraft")
        print("phase:", pg.evaluate("STATE.phase"), "rookies NOP:", pg.evaluate("rosterOf('NOP').filter(p=>p.draft_year===2027).map(p=>p.name+' $'+p.salary)"))
        # dark mode
        pg.evaluate("document.querySelector('.gsr-theme').click()")
        pg.evaluate("NAV='roster'; render()")
        pg.screenshot(path=f"{OUT}/9_dark_roster.png")
        # next season rollover + mobile
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnFASimAll"); pg.evaluate("(()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })(); autoFillUserRoster(); STATE.flowEvent=null; render()"); pg.click("#btnEndFA")
        print("season:", pg.evaluate("STATE.seasonLabel"))
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.evaluate("NAV='dashboard'; render()")
        pg.screenshot(path=f"{OUT}/10_mobile.png")
        b.close()
finally:
    srv.terminate()
print("ERRORS:", json.dumps(errs[:20], indent=1))
