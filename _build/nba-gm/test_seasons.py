import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
ROOT = "/home/claude/gsr-draft-lab"; SEASONS = int(sys.argv[1]) if len(sys.argv) > 1 else 5
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8770", "-d", ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
METRICS = r"""
(()=>{
  const act = STATE.players.filter(p=>p.team);
  const o2 = act.map(p=>ovr2k(p)).sort((a,b)=>b-a);
  const med = a => a[Math.floor(a.length/2)];
  const pay = STATE.teams.map(t=>teamSalaryTotal(t.key));
  const sizes = STATE.teams.map(t=>standardCount(t.key)); window.__ext = STATE.teams.map(t=>t.key+":"+t.wins+":"+standardCount(t.key)+(t.key===STATE.userTeam?"*":"")).sort((a,b)=>+a.split(":")[1]-+b.split(":")[1]);
  const wins = STATE.teams.map(t=>t.wins);
  const q = act.filter(p=>p.seasonStats && p.seasonStats.g>=40);
  const ppg = q.map(p=>[p.name, +(p.seasonStats.pts/p.seasonStats.g).toFixed(1)]).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const prog = (STATE.progLog||[]).filter(x=>x.season===STATE.seasonLabel);
  return {season:STATE.seasonLabel, top10:o2.slice(0,10), med:med(o2), n90:o2.filter(v=>v>=90).length, n80:o2.filter(v=>v>=80).length,
    payMax:Math.round(Math.max(...pay)/1e6), payMin:Math.round(Math.min(...pay)/1e6), overA2:pay.filter(v=>v>=CBA.APRON2).length, underFloor:pay.filter(v=>v<CBA.FLOOR).length,
    cap:Math.round(CBA.CAP/1e6), size:[Math.min(...sizes), Math.max(...sizes)], wins:[Math.min(...wins), Math.max(...wins)], ext:window.__ext.slice(0,4).concat(window.__ext.slice(-4)), ppg,
    short: STATE.teams.filter(t=>standardCount(t.key)<13).map(t=>t.key+':'+standardCount(t.key)+(t.key===STATE.userTeam?'*':'')), fa: STATE.players.filter(p=>!p.team).length, active: act.length, dead: (STATE.deadMoney||[]).length,
    progUpdates: prog.map(x=>x.label+':'+x.changes.length), kb: Math.round(JSON.stringify(STATE).length/1024), parts: Object.fromEntries(Object.keys(STATE).map(k=>[k, Math.round(JSON.stringify(STATE[k]||'').length/1024)]).filter(x=>x[1]>40)), top450med: (()=>{const a=STATE.players.filter(p=>p.team).sort((a,b)=>b.ovr-a.ovr).slice(0,450).map(p=>ovr2k(p)); return a[225];})(), news: STATE.news.length, retired:(STATE.retiredPlayers||[]).length};
})()
"""
AGE = r"""
(()=>{ const L = (STATE.progLog||[]).find(x=>x.kind==='offseason'); if(!L) return null;
  const b = {}; L.changes.forEach(c=>{ const k = c.age<=21?'<=21':c.age<=24?'22-24':c.age<=27?'25-27':c.age<=30?'28-30':c.age<=33?'31-33':'34+'; (b[k] ||= []).push(c.to-c.from); });
  const out = {}; for(const k in b){ const a=b[k]; out[k] = [a.length, +(a.reduce((s,x)=>s+x,0)/a.length).toFixed(2), Math.min(...a), Math.max(...a)]; } return out; })()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8770/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=15000)
        pg.evaluate("newGame('NOP'); HELP_OPEN=false; NAV='dashboard'; render();")
        print("start", json.dumps(pg.evaluate(METRICS)))
        print("2028 ledger holders:", pg.evaluate("STATE.teams.map(t=>t.key+':'+t.picks.filter(p=>p.year===2&&p.round===1).map(p=>p.from+(p.cond?'*':'')+(p.protection?'p':'')).join('/')).filter(s=>!/^(\\w+):\\1\\*?$/.test(s)).join(' ')"))
        for s in range(SEASONS):
            t0 = time.time()
            pg.evaluate("let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; }")
            m = pg.evaluate(METRICS)
            pg.evaluate("""if(!STATE.awardsComputedThisSeason) computeSeasonAwards(); STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket();
              let k=0; while(STATE.playoffs.round<=4 && k<10){ advancePlayoffRound(); k++; }
              STATE.phase='offseason'; evaluateGMSeat(); STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false);""")
            d = pg.evaluate("[STATE.draftSource.type, STATE.draftLive.picks.filter(x=>x.uid).slice(0,3).map(x=>x.team+' '+x.name+' '+ovr2k(STATE.players.find(p=>p.uid===x.uid))+'/'+pot2k(STATE.players.find(p=>p.uid===x.uid))).join(' | '), STATE.lotteryInfo.system]")
            pg.evaluate("finishDraft(); STATE.phase='freeagency'; beginFreeAgency(); cpuFreeAgencyPass(); cpuFreeAgencyPass(); rolloverToNextSeason();")
            print(json.dumps(m)); print("  draft:", d); print("  offseason prog by age [n, mean, min, max]:", json.dumps(pg.evaluate(AGE)), round(time.time()-t0, 1), "s")
        # reload keeps the grown cap
        cap = pg.evaluate("CBA.CAP"); pg.evaluate("(async()=>{ const id=STATE.slotId; await saveGameNow(); Object.assign(CBA, CBA_BASE); await loadSlot(id); })()")
        print("cap before/after reload:", cap, pg.evaluate("CBA.CAP"))
        b.close()
finally:
    srv.terminate()
print("ERRORS:", json.dumps(errs[:15], indent=1))
