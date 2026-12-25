# Checks pass 11: luxury tax bills and repeater rates, restricted free agency (qualifying offers,
# offer sheets, matching, taking the QO), designated extensions, CPU two-ways, award watch, staff
# notice, and the money calibration. Run: python3 test_pass11.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8794", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
JS = r"""
(()=>{ const out = {}, fail = []; const ok = (c, m) => { if(!c) fail.push(m); };
const rx = /\bNaN\b|undefined|\[object Object\]|\bInfinity\b/;
const scan = tag => { const t = document.querySelector('#root').innerText; const m = t.match(rx); if(m || t.includes('display problem')) fail.push(tag+': '+(m ? t.slice(Math.max(0,m.index-50), m.index+30).replace(/\n/g,' ') : 'crash')); };
newGame('CHI'); HELP_OPEN=false;
// ---- tax math (2026-27 brackets) ----
const near = (a, b) => Math.abs(a-b) < 2000;
ok(near(taxBillFor(CBA.TAX + 7e6, false), 6064000*1.00 + 936000*1.25), 'standard tax math');
ok(near(taxBillFor(CBA.TAX + 7e6, true), 6064000*3.00 + 936000*3.25), 'repeater tax math');
ok(taxBillFor(CBA.TAX - 1, false)===0, 'tax under the line');
ok(isRepeater('GSW') && isRepeater('BOS') && !isRepeater('CHI'), 'real repeaters');
out.taxNow = STATE.teams.map(t=>({k:t.key, b:projectedTax(t.key)})).filter(x=>x.b>0).sort((a,b)=>b.b-a.b).slice(0,6).map(x=>x.k+' '+(x.b/1e6).toFixed(1));
NAV='capsheet'; render(); ok(document.querySelector('#root').innerText.toLowerCase().includes('luxury tax'), 'no tax card'); scan('capsheet');
// ---- two-ways, award watch, staff notice ----
out.twoWays = STATE.teams.filter(t=>t.key!=='CHI').map(t=>twoWayCount(t.key)).reduce((a,b)=>a+b,0);
ok(out.twoWays >= 75 && STATE.teams.every(t=>twoWayCount(t.key)<=3), 'two-way spots wrong: '+out.twoWays);
let g=0; while(STATE.day < 40 && g<60){ simulateDay(); g++; }
NAV='leaders'; render(); ok(!!document.getElementById('awardWatch'), 'no award watch'); scan('leaders');
staffOf('CHI').defense = null; NAV='dashboard'; render(); ok(!!document.getElementById('staffOpen'), 'no open staff notice'); scan('dashboard');
// ---- season end: tax assessed, owner review ----
while(regularSeasonRemaining() && g<400){ simulateDay(); g++; }
if(!STATE.awardsComputedThisSeason) computeSeasonAwards();
const log = STATE.taxLog[STATE.seasonLabel]; ok(log && log.length===STATE.teams.length, 'tax not assessed');
out.payers = log.filter(r=>r.bill>0).length; out.share = log.find(r=>r.bill===0) && log.find(r=>r.bill===0).share;
// make CHI a big taxpayer and check the owner reacts after an early exit
log.find(r=>r.tk==='CHI').bill = 40e6; STATE.playoffs = null;
STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket(); let k=0; while(!STATE.playoffs.champion && k<12){ advancePlayoffRound(); k++; }
const chiWins = (STATE.poTrack.wins.CHI||0); const c0 = STATE.gmSeat.confidence;
STATE.phase='offseason'; evaluateGMSeat();
ok(chiWins>=4 || STATE.news.some(n=>String(n.msg||n.text||'').includes('tax bill')), 'owner did not react to the tax bill');
// ---- designated extensions ----
const star = STATE.players.filter(p=>p.team && !p.two_way).sort((a,b)=>b.ovr-a.ovr).find(p=>(p.yos||0)>=7 && (p.yos||0)<=9) || STATE.players.find(p=>p.team && ovr2k(p)>=88);
star.yos = 8; star.awards.allNBA.push({season:STATE.seasonLabel, team:1});
ok(designatedShare(star, star.team)===0.35, 'supermax not recognized');
ok(designatedShare(star, 'BOS'===star.team ? 'NYK' : 'BOS')===null, 'supermax should be own team only');
ok(maxSalaryFor(star, star.team) > maxSalaryFor(star, star.team==='BOS'?'NYK':'BOS'), 'designated max not higher');
out.supermax = star.name+' '+(maxSalaryFor(star, star.team)/1e6).toFixed(1)+'M';
const rook = STATE.players.find(p=>p.team && p.rookie_scale && (p.yos||0)<=3 && ovr2k(p)>=84);
if(rook){ rook.awards.allNBA.push({season:STATE.seasonLabel, team:3}); ok(designatedShare(rook, rook.team)===0.30, 'Rose Rule not recognized'); out.rose = rook.name; }
// ---- restricted free agency ----
STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false); finishDraft();
// give CHI an expiring rookie-scale player to decide on
const myRook = rosterOf('CHI').find(p=>p.rookie_scale && !p.two_way) || rosterOf('CHI').find(p=>!p.two_way); myRook.rookie_scale = true; myRook.years_remaining = 1; myRook.yos = 3; myRook.draft_pick = 8;
STATE.phase='freeagency'; beginFreeAgency();
ok(STATE.flowEvent && /qualifying offers/i.test(STATE.flowEvent.title), 'no qualifying offer prompt');
render(); const qcb = document.querySelector(`[data-qo="${myRook.uid}"]`); ok(!!qcb, 'my rookie not in the QO prompt');
if(qcb){ qcb.checked = true; document.querySelector('[data-flowbtn="0"]').click(); }
ok(myRook.rfa && myRook.rfa.team==='CHI', 'QO did not make him restricted');
const rfas = STATE.players.filter(p=>activeRFA(p)); out.rfas = rfas.length;
ok(rfas.length >= 5, 'few restricted free agents: '+rfas.length);
// offer sheets are at least two years
const shortSheets = Object.entries(STATE.faMarket.offers).filter(([u,l])=>{ const p = STATE.players.find(x=>x.uid===u), rf = p && activeRFA(p); return rf && l.some(o=>o.team!==rf.team && o.years<2); }).length;
ok(shortSheets===0, 'one-year offer sheets');
// a CPU team signs my RFA to an offer sheet: I get to match
(STATE.faMarket.offers[myRook.uid] ||= []).push({team:'BOS', salary:Math.max(faDemand(myRook,'BOS'), 8e6), years:3, day:1, kind:'space'});
signFreeAgent(myRook, 'BOS', 8e6, 3);
ok(!myRook.team && STATE.faMarket.sheets && STATE.faMarket.sheets.length===1, 'offer sheet not queued for me');
ok(STATE.flowEvent && /offer sheet/i.test(STATE.flowEvent.title), 'no offer sheet prompt'); render(); scan('sheet modal');
const before = STATE.faMarket.day; faNextDay(); ok(STATE.faMarket.day===before, 'day advanced with a sheet pending');
document.querySelector('[data-flowbtn="0"]').click();
ok(myRook.team==='CHI' && myRook.salary===8e6 && myRook.years_remaining===3, 'match did not keep him: '+myRook.team);
// CPU RFAs: matched or not, nobody is lost
const cpuR = STATE.players.find(p=>activeRFA(p) && !isHuman(p.rfa.team));
if(cpuR){ const orig = cpuR.rfa.team; signFreeAgent(cpuR, 'CHI', Math.round(faDemand(cpuR,'CHI')*1.1/50000)*50000, 3); ok(cpuR.team===orig || cpuR.team==='CHI', 'CPU sheet resolution lost the player'); out.cpuSheet = cpuR.name+' -> '+cpuR.team+' (orig '+orig+')'; }
// end of free agency: unsigned RFAs take the QO (decide any offer sheets for my team first)
let guard = 0; do { faSimAll(); while(STATE.faMarket && STATE.faMarket.sheets && STATE.faMarket.sheets.length && guard++<20) resolveSheet(Math.random()<0.5); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && guard++<40);
faSimAll();
const leftover = STATE.players.filter(p=>activeRFA(p)).length; ok(leftover===0, 'restricted free agents left unsigned after free agency: '+leftover);
out.qoTaken = STATE.news.filter(n=>String(n.msg||'').includes('takes his qualifying offer')).length;
NAV='freeagency'; render(); scan('fa page');
autoFillUserRoster(); rolloverToNextSeason(); STATE.flowEvent=null;
ok(STATE.players.every(p=>!p.rfa), 'rfa flags survived rollover');
render(); scan('after rollover');
out.dumpsAtRollover = (STATE.lastDumps||[]).map(d=>`${d.name} ${d.from}->${d.to} ${(d.salary/1e6).toFixed(1)}M +${d.picks}`);
ok((STATE.lastDumps||[]).every(d=>!isHuman(d.from) && !isHuman(d.to)), 'a salary dump touched my team');
// a non-contender far over the tax sheds salary to a team with room, and never to me
const cpuKeys = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k));
const giver = cpuKeys.slice().sort((a,b)=>teamOverall(a).ovr-teamOverall(b).ovr)[0];
rosterOf(giver).filter(p=>!p.two_way).sort((a,b)=>a.ovr-b.ovr).slice(0,5).forEach(p=>{ p.salary = Math.round(CBA.CAP*0.16); p.signedFA = null; });
const roomy = cpuKeys.filter(k=>k!==giver).sort((a,b)=>teamSalaryTotal(a)-teamSalaryTotal(b)).slice(0,3);
roomy.forEach(k=>{ rosterOf(k).filter(p=>!p.two_way).sort((a,b)=>b.salary-a.salary).slice(0,3).forEach(p=>{ p.salary = minSalary(p.yos||0); }); });
const payBefore = teamSalaryTotal(giver), mine = rosterOf(STATE.userTeam).map(p=>p.uid).join(), seconds0 = STATE.teams.find(t=>t.key===giver).picks.filter(pk=>pk.round===2).length;
const forced = cpuSalaryDumps();
out.forced = forced.map(d=>`${d.name} ${d.from}->${d.to} +${d.picks}`); out.forcedPay = [(payBefore/1e6).toFixed(1), (teamSalaryTotal(giver)/1e6).toFixed(1), (CBA.TAX/1e6).toFixed(1)];
ok(forced.some(d=>d.from===giver) && teamSalaryTotal(giver) < payBefore, 'over-the-tax rebuilding team did not shed salary');
ok(rosterOf(STATE.userTeam).map(p=>p.uid).join()===mine, 'dump changed my roster');
ok(forced.filter(d=>d.from===giver).every(d=>d.picks===0) || STATE.teams.find(t=>t.key===giver).picks.filter(pk=>pk.round===2).length < seconds0, 'pick sweeteners not moved');
ok(standardCount(giver) >= 13, 'giver left short: '+standardCount(giver));
// a rebuilding team over the tax won't pay a bench player with Bird rights; a contender keeps a core piece
CPU_TIER = {}; STATE.teams.forEach(t=>CPU_TIER[t.key] = teamIdentity(t.key).tier);
let bench = null, star2 = null;
const over = cpuKeys.filter(k=>teamSalaryTotal(k) < CBA.TAX).sort((a,b)=>teamSalaryTotal(b)-teamSalaryTotal(a))[0], bump = Math.max(CBA.TAX - teamSalaryTotal(over) + CBA.CAP*0.02, minSalary(15)*2.5);   // well above a minimum deal
const ro11 = rosterOf(over).filter(p=>!p.two_way).sort((a,b)=>a.ovr-b.ovr);
bench = Object.assign({}, ro11[0], {uid:'x1', team:null}); star2 = Object.assign({}, ro11[ro11.length-1], {uid:'x2', team:null});
CPU_TIER[over] = 'rebuilding'; out.benchRebuild = cpuTaxOK(over, bench, bump);
CPU_TIER[over] = 'contending'; out.starContend = cpuTaxOK(over, star2, bump);
CPU_TIER = null;
ok(out.benchRebuild===false && out.starContend===true, 'tax test wrong: '+out.benchRebuild+' '+out.starContend);
render(); scan('after dumps');
return JSON.stringify({out, fail});
})()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:220]))
        pg.on("console", lambda m: errs.append("console: " + m.text[:220]) if m.type == "error" else None)
        pg.goto("http://localhost:8794/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(JS))
        print(json.dumps(r["out"], indent=1)); print("FAILS", json.dumps(r["fail"], indent=1))
        b.close()
finally:
    srv.terminate()
print("ERRORS", json.dumps(errs[:8]))
