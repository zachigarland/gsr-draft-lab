import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,"-m","http.server","8778","-d","/home/claude/gsr-draft-lab"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); errs=[]
S="/home/claude/build/shots/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_page(viewport={"width":1366,"height":900})
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:8778/nba-gm/",wait_until="networkidle"); pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'",timeout=15000)
    pg.fill("#newLeagueName","Bulls test league"); pg.click("[data-diff=hard]"); pg.select_option("#newTeamSelect","CHI")
    pg.screenshot(path=S+"40_start.png")
    pg.click("#btnNewGame"); pg.wait_for_timeout(400); pg.evaluate("HELP_OPEN=false; render()")
    print("league:", pg.evaluate("[STATE.leagueName, STATE.difficulty, STATE.teamCoach.CHI.name, STATE.teamCoach.MIA.name, STATE.schedule.length]"))
    print("topbar:", pg.inner_text(".topbar .small"))
    # sim a week, then to the deadline
    pg.click("#btnSimWeek"); pg.wait_for_timeout(200)
    print("after week:", pg.inner_text(".topbar .small"))
    for i in range(30):
      if pg.query_selector("#flowModalBg"): break
      pg.click("#btnSimToPlayoffs"); pg.wait_for_timeout(100)
    print("stopped at:", pg.evaluate("[STATE.day, STATE.flowEvent && STATE.flowEvent.title]"))
    pg.screenshot(path=S+"41_deadline.png")
    pg.click("[data-flowbtn='1']") if pg.query_selector("[data-flowbtn='1']") else None
    pg.evaluate("STATE.flowEvent=null; render()")
    pg.click("#btnSimToPlayoffs"); pg.wait_for_timeout(200)
    print("stopped again:", pg.evaluate("[STATE.day, STATE.flowEvent && STATE.flowEvent.title]"))
    pg.evaluate("STATE.flowEvent=null; render()")
    pg.click("#btnSimDay"); pg.wait_for_timeout(100)
    print("after deadline:", pg.evaluate("[STATE.day, STATE.flowEvent && STATE.flowEvent.title, tradesLocked()]"))
    pg.evaluate("STATE.flowEvent=null; NAV='trade'; TRADE_UI.teamB='MIA'; render()")
    print("trade page locked note:", pg.locator("text=Trades are closed").count())
    # free agents in season
    pg.evaluate("NAV='freeagency'; render()"); pg.screenshot(path=S+"42_fa.png")
    first = pg.evaluate("document.querySelector('[data-signopen]') && document.querySelector('[data-signopen]').dataset.signopen")
    pg.click(f"[data-signopen='{first}']"); pg.wait_for_timeout(200); pg.screenshot(path=S+"43_sign.png")
    print("sign routes:", pg.evaluate("[...document.querySelectorAll('[data-signroute]')].map(b=>b.dataset.signroute+(b.disabled?':no':':ok'))"))
    pg.evaluate("STATE.flowEvent=null; render()")
    # extension + position on a player page
    u = pg.evaluate("(rosterOf('CHI').find(p=>extensionEligible(p))||{}).uid")
    print("extension candidate:", pg.evaluate(f"(STATE.players.find(p=>p.uid==='{u}')||{{}}).name"))
    if u:
      pg.evaluate(f"VIEWPLAYER='{u}'; render()"); pg.screenshot(path=S+"44_player.png")
      print("position card:", pg.locator("#posChange").count())
      pg.select_option("#posChange","C"); print("pos now:", pg.evaluate(f"STATE.players.find(p=>p.uid==='{u}').pos"))
      pg.click("[data-extopen]"); pg.wait_for_timeout(100); pg.click("[data-flowbtn='0']"); pg.wait_for_timeout(100)
      print("after extension:", pg.evaluate(f"(p=>[p.years_remaining, p.ladderR, p.extRefused])(STATE.players.find(p=>p.uid==='{u}'))"))
    pg.evaluate("VIEWPLAYER=null; NAV='teamstats'; render()"); pg.screenshot(path=S+"45_teamstats.png", full_page=True)
    # finish the season, playoffs prompt
    pg.evaluate("STATE.flowEvent=null; let g=0; while(regularSeasonRemaining()&&g<300){simulateDay();g++;} render()")
    print("season end prompt:", pg.evaluate("STATE.flowEvent && STATE.flowEvent.title"))
    pg.click("[data-flowbtn='0']"); pg.wait_for_timeout(300)
    print("phase:", pg.evaluate("[STATE.phase, STATE.playoffs && STATE.playoffs.round]"))
    # save and reload the league from the start screen
    pg.evaluate("(async()=>{ await saveGameNow(); STATE=null; render(); })()"); pg.wait_for_timeout(500)
    pg.screenshot(path=S+"46_saves.png")
    print("saved leagues:", pg.evaluate("slotIndex().map(s=>s.name+' '+s.record+' '+s.difficulty)"))
    pg.click("[data-loadslot]"); pg.wait_for_timeout(800)
    print("reloaded:", pg.evaluate("STATE && [STATE.leagueName, STATE.phase, STATE.teams.find(t=>t.key==='CHI').wins]"))
    b.close()
finally: srv.terminate()
print("ERRORS", errs[:5])
