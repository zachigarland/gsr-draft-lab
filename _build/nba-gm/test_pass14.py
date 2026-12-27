# Checks pass 14 (trade rules for suggestions, automation). Pass 12 header kept for reference:: CPU extensions (mid-season and preseason windows), Bird raises on them, the tax check
# on next year's books, teams you run left alone, and the news line. Run: python3 test_pass12.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8799", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
JS = r"""
(()=>{ const out = {}, fail = []; const ok = (c, m) => { if(!c) fail.push(m); };
const rx = /\bNaN\b|undefined|\[object Object\]|\bInfinity\b/;
const scan = tag => { const t = document.querySelector('#root').innerText; const m = t.match(rx); if(m) fail.push(tag+': '+t.slice(Math.max(0,m.index-50), m.index+30)); };
newGame('CHI'); HELP_OPEN=false;
const me = STATE.userTeam;
// 1. finder results all go through, also when I'm over the second apron (no aggregating salary there)
const checkAll = (list, tag) => { let bad = 0; list.forEach(r=>{ if(!tradeGoesThrough(me, r.teamB, r.giveP, r.giveK||[], r.getP, r.getK||[])) bad++; }); out[tag] = list.length; ok(bad===0, tag+': '+bad+' suggested deals would not go through'); };
checkAll(findTrades([], [], 'any'), 'finder');
const targets = STATE.players.filter(p=>p.team && p.team!==me && !p.two_way && ovr2k(p)>=80).slice(0, 6);
let tcount = 0; targets.forEach(t=>{ const l = findTradesForTarget(t.uid); tcount += l.length; checkAll(l, 'target'); }); out.targetDeals = tcount;
rosterOf(me).filter(p=>!p.two_way).sort((a,b)=>a.salary-b.salary).slice(0,4).forEach(p=>{ p.salary += Math.round(CBA.CAP*0.12); });
out.mePay = [(teamSalaryTotal(me)/1e6).toFixed(1), (CBA.APRON2/1e6).toFixed(1)];
STATE.tradeVersion = (STATE.tradeVersion||0)+1;
checkAll(findTrades([], [], 'any'), 'finderOverApron2'); targets.forEach(t=>checkAll(findTradesForTarget(t.uid), 'targetOverApron2'));
// a deal the rules block gets no CPU value while suggesting
const rich = rosterOf(me).filter(p=>!p.two_way).sort((a,b)=>b.salary-a.salary).slice(0,2), other = STATE.teams.find(t=>t.key!==me).key;
const cheap = rosterOf(other).filter(p=>!p.two_way).sort((a,b)=>b.salary-a.salary)[0];
SUGGESTING++; const r0 = cpuDealRatio(other, [cheap], [], rich, []); SUGGESTING--;
ok(tradeGoesThrough(me, other, [cheap], [], rich, []) || r0===0 || r0 < Math.min(tradeAcceptMin(), 0.95), 'blocked deal still valued while suggesting');
// 2. CPU offers in my inbox all go through
let g = 0; while(STATE.day < 100 && g++ < 200) simulateDay(); STATE.flowEvent = null;
out.offers = (STATE.tradeOffers||[]).length;
// an offer that breaks the rules (puts me at 16 standard players) gets withdrawn
const cpuT = STATE.teams.find(t=>t.key!==me && !isHuman(t.key)).key, two = rosterOf(cpuT).filter(p=>!p.two_way && !recentlySigned(p)).sort((a,b)=>a.salary-b.salary).slice(0,2);
while(standardCount(me) < 15){ const f = freeAgentPool().find(x=>!x.retired); if(!f) break; signFreeAgent(f, me, minSalary(f.yos||0), 1); }
STATE.tradeOffers = [...(STATE.tradeOffers||[]), {id:'t1', cpuTeam:cpuT, giveP:[], giveK:[STATE.teams.find(t=>t.key===me).picks.find(pk=>pk.round===2).id], getP:two.map(p=>p.uid), getK:[], day:STATE.day, expiresDay:STATE.day+5}];
pruneOffers(); ok(!STATE.tradeOffers.some(o=>o.id==='t1'), 'illegal inbox offer not withdrawn');
(STATE.tradeOffers||[]).forEach(o=>{ const s = offerSides(o); ok(s && tradeGoesThrough(me, o.cpuTeam, s.outA, s.outAK, s.outB, s.outBK), 'inbox offer would not go through'); });
// 3. automation
STATE.auto = {}; Object.keys(AUTO_ITEMS).forEach(k=>STATE.auto[k] = true);
const st = staffOf(me); const role = STAFF_ORDER[0]; const was = st[role]; st[role] = null; if(was) STATE.staffPool.push(Object.assign({}, was, {uid:uid()}));
scoutState().pts = 5;
rosterOf(me).filter(p=>p.two_way).forEach(p=>{ p.team = null; p.two_way = false; });
const young = STATE.players.filter(p=>!p.two_way && p.age<=23).slice(0,1)[0];
runAutomation(true);
const ro = rosterOf(me).filter(p=>!p.two_way);
out.auto = {mentored: ro.filter(p=>p.mentor).length, focus: ro.filter(p=>p.age<=27 && p.trainFocus && p.trainFocus!=='balanced').length, practice: STATE.practice[me], gleague: ro.filter(p=>p.gleague).map(p=>p.name), twoWays: twoWayCount(me), staffFilled: !!staffOf(me)[role], scoutLeft: scoutState().pts};
const vets = ro.filter(m=>m.age>=29 && ovr2k(m)>=78).length, kids = ro.filter(p=>p.age<=23).length;
ok(out.auto.mentored >= Math.min(vets, kids), 'mentors not assigned');
ok(ro.filter(p=>p.age<=27).every(p=>p.trainFocus), 'training focus not set');
ok(!!STATE.practice[me], 'practice not set');
ok(out.auto.twoWays === 3 || !freeAgentPool().some(x=>(x.yos||0)<=3 && x.age<=25 && faDemand(x, me) <= minSalary(x.yos||0)*1.1), 'two-way spots left open');
ok(out.auto.staffFilled || !(STATE.staffPool||[]).some(s=>s.role===role && s.salary <= staffBudget(me)-staffSpend(me)), 'staff job left open');
ok(out.auto.scoutLeft === 0, 'scouting points not spent');
ok(ro.filter(p=>p.gleague).every(p=>p.age<=22), 'sent an older player to the G League');
// 13-man minimum: drop to 11 and sim a day, no prompt needed
rosterOf(me).filter(p=>!p.two_way).sort((a,b)=>a.ovr-b.ovr).slice(0, standardCount(me)-11).forEach(p=>{ p.team = null; });
ok(!userRosterShort(), 'roster still short with automation on'); simulateDay(); out.std = standardCount(me);
ok(standardCount(me) >= 13, 'roster not refilled: '+standardCount(me));
NAV='settings'; render(); scan('settings'); ok(!!document.getElementById('autoCard'), 'automation card missing');
NAV='trade'; render(); scan('trade'); NAV='tradefinder'; render(); scan('tradefinder');
// a season rollover keeps it running
while(regularSeasonRemaining() && g++ < 400) simulateDay();
return JSON.stringify({out, fail});
})()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:220]))
        pg.on("console", lambda m: errs.append("console: " + m.text[:220]) if m.type == "error" else None)
        pg.goto("http://localhost:8799/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(JS))
        print(json.dumps(r["out"], indent=1)); print("FAILS", json.dumps(r["fail"], indent=1))
        b.close()
finally:
    srv.terminate()
print("ERRORS", json.dumps(errs[:8]))
