import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,"-m","http.server","8777","-d","/home/claude/gsr-draft-lab"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
JS=sys.argv[1] if len(sys.argv)>1 else ""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_page()
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:8777/nba-gm/",wait_until="networkidle")
    pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'",timeout=15000)
    pg.evaluate("newGame('CHI'); HELP_OPEN=false;")
    pre=pg.evaluate("""(()=>{ const r=STATE.teams.map(t=>[t.key, +teamOverall(t.key).ovr.toFixed(1)]).sort((a,b)=>b[1]-a[1]); return {games:STATE.schedule.length, perTeam: STATE.schedule.filter(g=>g.home==='CHI'||g.away==='CHI').length, top:r.slice(0,8), chi:r.findIndex(x=>x[0]==='CHI')+1, bottom:r.slice(-4)}; })()""")
    print(json.dumps(pre))
    for i in range(3):
      pg.evaluate("newGame('CHI'); HELP_OPEN=false; let g=0; while(regularSeasonRemaining() && g<400){ simulateDay(); g++; }")
      print(pg.evaluate("""(()=>{ const s=['East','West'].map(c=>standingsFor(c).slice(0,6).map(t=>t.key+' '+t.wins+'-'+t.losses)); const c=STATE.teams.find(t=>t.key==='CHI'); return {east:s[0], west:s[1], chi:c.wins+'-'+c.losses}; })()"""))
    if JS: print(pg.evaluate(JS))
    b.close()
finally: srv.terminate()
print("ERR",errs[:3])
