import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8771", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8771/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=15000)
        pg.evaluate("newGame('BOS'); HELP_OPEN=false;")
        navs = pg.evaluate("[...new Set([...document.querySelectorAll('[data-nav]')].map(e=>e.dataset.nav))]") or []
        def crawl(tag):
            pg.evaluate("render()")
            ns = pg.evaluate("[...new Set([...document.querySelectorAll('[data-nav]')].map(e=>e.dataset.nav))]")
            bad = []
            for n in ns:
                pg.evaluate(f"NAV='{n}'; VIEWPLAYER=null; render()")
                if pg.query_selector("text=Something went wrong") or pg.evaluate("!!document.querySelector('#root') && document.querySelector('#root').innerText.includes('display problem')"): bad.append(n)
            # a profile of a star and a rookie, the trade machine with a partner
            pg.evaluate("VIEWPLAYER = STATE.players.slice().sort((a,b)=>b.ovr-a.ovr)[0].uid; render()")
            pg.evaluate("VIEWPLAYER=null; NAV='trade'; TRADE_UI.teamB='OKC'; render()")
            print(tag, "pages:", len(ns), "crash pages:", bad)
        crawl("start")
        pg.evaluate("let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; }")
        crawl("end of season")
        pg.evaluate("NAV='progression'; render()"); pg.screenshot(path="/home/claude/build/shots/20_progression.png", full_page=False)
        pg.evaluate("NAV='capsheet'; VIEWTEAM='MIL'; render()"); pg.screenshot(path="/home/claude/build/shots/21_cap_mil.png", full_page=True)
        pg.evaluate("NAV='roster'; VIEWTEAM='BOS'; render()"); pg.screenshot(path="/home/claude/build/shots/22_roster.png")
        pg.evaluate("NAV='trade'; TRADE_UI.teamB='BRK'; render()"); pg.screenshot(path="/home/claude/build/shots/23_trade.png", full_page=True)
        pg.evaluate("""if(!STATE.awardsComputedThisSeason) computeSeasonAwards(); STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket();
              let k=0; while(STATE.playoffs.round<=4 && k<10){ advancePlayoffRound(); k++; } STATE.phase='offseason'; evaluateGMSeat(); render();""")
        crawl("offseason")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnGoDraft"); crawl("draft")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnSimDraft"); pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnFinishDraft"); crawl("free agency")
        pg.evaluate("for(let i=0;i<4;i++){ if(STATE) STATE.flowEvent=null; render(); }"); pg.click("#btnFASimAll"); pg.evaluate("autoFillUserRoster(); STATE.flowEvent=null; render()"); pg.click("#btnEndFA"); crawl("season 2")
        pg.evaluate("NAV='progression'; render()"); pg.screenshot(path="/home/claude/build/shots/24_progression_off.png")
        top = pg.evaluate("STATE.players.filter(p=>p.team==='BOS').sort((a,b)=>b.ovr-a.ovr).slice(0,1)[0].uid")
        pg.evaluate(f"VIEWPLAYER='{top}'; render()"); pg.screenshot(path="/home/claude/build/shots/25_profile.png")
        b.close()
finally:
    srv.terminate()
print("ERRORS:", json.dumps(errs[:15], indent=1))
