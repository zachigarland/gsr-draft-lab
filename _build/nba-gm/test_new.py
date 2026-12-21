import subprocess, time, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable,"-m","http.server","8767","-d","/home/claude/gsr-draft-lab"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]; OUT="/home/claude/build/shots"
def clr(pg): pg.evaluate("if(STATE) STATE.flowEvent=null; render()")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_page(viewport={"width":1366,"height":900})
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8767/nba-gm/",wait_until="networkidle"); pg.wait_for_timeout(1500)
    pg.select_option("#newTeamSelect","CHI"); pg.click("#btnNewGame"); pg.wait_for_timeout(400)
    pg.evaluate("HELP_OPEN=false; DIFFICULTY_KEY='hard'; STATE.difficulty='hard'; render()")
    pg.evaluate("NAV='dashboard'; render()"); pg.screenshot(path=f"{OUT}/n_dash.png")
    pg.evaluate("NAV='frontoffice'; render()"); pg.screenshot(path=f"{OUT}/n_fo.png")
    clr(pg); pg.click("#btnPlayNext"); print("after 1 game:", pg.evaluate("(t=>t.wins+'-'+t.losses)(STATE.teams.find(t=>t.key==='CHI'))"), pg.evaluate("TOAST"))
    clr(pg); pg.click("#btnPlayNext"); print("after 2:", pg.evaluate("(t=>t.wins+'-'+t.losses)(STATE.teams.find(t=>t.key==='CHI'))"))
    # gameplan
    pg.evaluate("NAV='gameplan'; render()"); pg.click("#gpToggle"); pg.screenshot(path=f"{OUT}/n_gameplan.png", full_page=True)
    print("plan ovr vs coach:", pg.evaluate("(()=>{const a=teamOverall('CHI').ovr; const gp=STATE.gameplan.CHI; const top=depthChartOrder('CHI')[0]; const keep=gp.min[top.uid]; gp.min[top.uid]=0; const b=teamOverall('CHI').ovr; gp.min[top.uid]=keep; return [a.toFixed(1), b.toFixed(1), top.name]})()"))
    pg.evaluate("NAV='contracts'; render()"); pg.screenshot(path=f"{OUT}/n_contracts.png", full_page=True)
    pg.evaluate("NAV='calendar'; render()"); pg.screenshot(path=f"{OUT}/n_calendar.png")
    # trade machine link + back
    pg.evaluate("NAV='trade'; render()"); lk = pg.query_selector(".plink[data-player]")
    print("trade plinks:", len(pg.query_selector_all(".plink[data-player]")))
    if lk: lk.click(); pg.wait_for_timeout(200); pg.screenshot(path=f"{OUT}/n_profile.png", full_page=True); print("profile open:", pg.evaluate("!!VIEWPLAYER"), "back btn:", bool(pg.query_selector("#btnHistBack")))
    pg.click("#btnBackFromProfile"); print("after back NAV:", pg.evaluate("NAV+' '+VIEWPLAYER"))
    # season + playoffs game by game
    pg.evaluate("let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; } STATE.flowEvent=null; render();")
    clr(pg); pg.click("#btnStartPlayoffs"); clr(pg); pg.click("#btnSimPlayIn")
    clr(pg); pg.click("#btnPlayoffGame"); print("series games after 1 click:", pg.evaluate("STATE.playoffs.east.map(s=>s.winsA+'-'+s.winsB).join(' ')"))
    n=0
    while pg.query_selector("#btnPlayoffGame") and n<40: clr(pg); pg.click("#btnPlayoffGame"); n+=1
    print("playoff game clicks:", n, "round", pg.evaluate("STATE.playoffs.round"))
    clr(pg); pg.click("#btnGoOffseason"); clr(pg); pg.click("#btnGoDraft"); pg.wait_for_timeout(200)
    print("lottery16:", pg.evaluate("(STATE.lotteryOrder16||[]).length"), pg.evaluate("JSON.stringify(Object.keys(STATE.top5History||{}))"))
    clr(pg)
    if pg.query_selector("#btnDraftNext"): pg.click("#btnDraftNext"); print("picks made after Next Pick:", pg.evaluate("STATE.draftLive.idx"))
    clr(pg); pg.click("#btnSimDraft"); clr(pg); pg.click("#btnFinishDraft"); pg.wait_for_timeout(200)
    print("market:", pg.evaluate("JSON.stringify({day:STATE.faMarket.day, players:Object.keys(STATE.faMarket.offers).length, offers:Object.values(STATE.faMarket.offers).flat().length})"))
    clr(pg); pg.evaluate("NAV='freeagency'; render()"); pg.screenshot(path=f"{OUT}/n_fa.png")
    top = pg.evaluate("freeAgentPool().sort((a,b)=>b.ovr-a.ovr)[0].uid")
    pg.evaluate(f"openOfferModal('{top}')"); pg.screenshot(path=f"{OUT}/n_offer.png")
    pg.click('[data-flowbtn="0"]'); print("toast after offer:", pg.evaluate("TOAST")); print("my offer:", pg.evaluate(f"JSON.stringify(faOffers('{top}'))"))
    for _ in range(3): clr(pg); pg.click("#btnFADay")
    pg.evaluate("NAV='freeagency'; render()"); pg.screenshot(path=f"{OUT}/n_fa2.png")
    print("day:", pg.evaluate("STATE.faMarket.day"), "signed so far:", pg.evaluate("STATE.players.filter(p=>p.team && p.newDeal).length"))
    clr(pg); pg.click("#btnFASimAll"); pg.evaluate("autoFillUserRoster(); STATE.flowEvent=null; render()")
    print("FA news:", pg.evaluate("JSON.stringify(STATE.news.slice(0,8))")[:900])
    print("toast:", pg.evaluate("TOAST"), "cap CHI", pg.evaluate("capSpace('CHI')"))
    print("over15 before end:", pg.evaluate("STATE.teams.filter(t=>standardCount(t.key)>15).map(t=>t.key+':'+standardCount(t.key)+' newdeals '+rosterOf(t.key).filter(p=>p.newDeal&&!p.two_way).length)"))
    clr(pg); pg.click("#btnEndFA"); pg.wait_for_timeout(300)
    print("phase:", pg.evaluate("STATE.phase"), "rosters:", pg.evaluate("STATE.teams.map(t=>standardCount(t.key)).join(',')"))
    print("ERRORS:", errs[:5])
finally: srv.kill()
