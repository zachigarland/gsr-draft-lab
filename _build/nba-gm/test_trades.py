import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8774", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errs=[]
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8774/nba-gm/", wait_until="networkidle")
    pg.evaluate("newGame('CHI'); HELP_OPEN=false;")
    V = "n=>{const p=STATE.players.find(x=>x.name===n); return p? [p.name,p.team,p.age,ovr2k(p),pot2k(p),'$'+(p.salary/1e6).toFixed(1)+'M x'+p.years_remaining, playerTradeValue(p).toFixed(2)] : n}"
    for n in ["VJ Edgecombe","Jalen Smith","Shai Gilgeous-Alexander","Victor Wembanyama","Jayson Tatum","Cooper Flagg","Bradley Beal","Jordan Poole","Draymond Green","Josh Giddey","LeBron James","Zion Williamson"]:
      print(pg.evaluate(f"({V})('{n}')"))
    print("PHI context:", pg.evaluate("[tradeContext('PHI').tier, isTeamCornerstone(STATE.players.find(x=>x.name==='VJ Edgecombe'),'PHI')]"))
    r = pg.evaluate("(()=>{const js=STATE.players.find(x=>x.name==='Jalen Smith'), vj=STATE.players.find(x=>x.name==='VJ Edgecombe'); return cpuDealRatio('PHI',[js],[],[vj],[]).toFixed(2);})()")
    print("PHI read on Smith for Edgecombe:", r)
    t0=time.time()
    res = pg.evaluate("findTrades([], [], 'any').map(r=>r.teamB+': give '+[...r.giveP.map(p=>p.name+'('+ovr2k(p)+')'),...r.giveK.map(k=>(2026+k.year)+' R'+k.round+' '+k.from)].join(' + ')+'  GET '+[...r.getP.map(p=>p.name+'('+ovr2k(p)+')'),...r.getK.map(k=>(2026+k.year)+' R'+k.round+' '+k.from)].join(' + ')+'  you '+r.gradeA.ratio.toFixed(2)+' cpu '+r.gradeB.ratio.toFixed(2))")
    print("finder (whole roster) %.1fs" % (time.time()-t0)); print("\n".join(res[:10]))
    t0=time.time()
    res = pg.evaluate("findTrades([STATE.players.find(x=>x.name==='Josh Giddey').uid], [], 'any').map(r=>r.teamB+': give '+[...r.giveP.map(p=>p.name+'('+ovr2k(p)+')'),...r.giveK.map(k=>(2026+k.year)+' R'+k.round+' '+k.from)].join(' + ')+'  GET '+[...r.getP.map(p=>p.name+'('+ovr2k(p)+')'),...r.getK.map(k=>(2026+k.year)+' R'+k.round+' '+k.from)].join(' + ')+'  you '+r.gradeA.ratio.toFixed(2)+' cpu '+r.gradeB.ratio.toFixed(2))")
    print("finder (Giddey) %.1fs" % (time.time()-t0)); print("\n".join(res[:8]))
    pg.evaluate("let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; }")
    print("cpu trades:", pg.evaluate("STATE.cpuTradesThisSeason"), pg.evaluate("STATE.news.filter(n=>/^TRADE/.test(n.msg)).slice(0,6).map(n=>n.msg.slice(0,170))"))
    print("offers to user this season:", pg.evaluate("STATE.userTradeOffersThisSeason"))
    pg.evaluate("STATE.flowEvent=null; NAV='tradefinder'; render()"); pg.click("#btnFindTrades"); pg.wait_for_timeout(300); pg.screenshot(path="shots/30_finder.png", full_page=False)
    b.close()
finally: srv.terminate()
print("ERRORS", errs[:5])
