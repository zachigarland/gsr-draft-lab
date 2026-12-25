# Starts a league with every team (difficulty rotating Easy/Medium/Hard, opening night and "start
# from today"), renders the main pages and flags crashes or NaN/undefined text. Run: python3 test_teams.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8787", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
JS = r"""
(()=>{ const bad = [], rx = /\bNaN\b|undefined|\[object Object\]|\bInfinity\b/; const keys = TEAMS.map(t=>t.key); const rows = [];
keys.forEach((k, i)=>{
  const d = ['easy','medium','hard'][i%3], today = i%2===1;
  START_UI.fromToday = today; newGame(k, {difficulty:d}); START_UI.fromToday = false; HELP_OPEN=false; STATE.flowEvent=null;
  for(const nav of ['dashboard','roster','capsheet','contracts','trade','tradefinder','freeagency','league','frontoffice','settings','gameplan']){
    NAV=nav; VIEWPLAYER=null; render();
    const t = document.querySelector('#root').innerText; const m = t.match(rx);
    if(m || t.includes('display problem')) bad.push(k+' '+d+(today?' today':'')+' '+nav+': '+(m ? t.slice(Math.max(0,m.index-50), m.index+30).replace(/\n/g,' ') : 'crash'));
  }
  const tm = STATE.teams.find(t=>t.key===k);
  rows.push(k+(today?'*':'')+' '+d[0]+' '+tm.wins+'-'+tm.losses+' exp'+STATE.gmSeat.expectedWins+' js'+STATE.gmSeat.confidence+' n'+standardCount(k));
});
return JSON.stringify({bad: bad.slice(0,20), nbad: bad.length, rows}); })()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:200]))
        pg.on("console", lambda m: errs.append("console: " + m.text[:200]) if m.type == "error" else None)
        pg.goto("http://localhost:8787/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(JS))
        print(" ".join(r["rows"])); print("BAD", r["nbad"]); print("\n".join(r["bad"]))
        b.close()
finally:
    srv.terminate()
print("ERRORS", json.dumps(errs[:8]))
