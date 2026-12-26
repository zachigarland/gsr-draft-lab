# Checks pass 12: CPU extensions (mid-season and preseason windows), Bird raises on them, the tax check
# on next year's books, teams you run left alone, and the news line. Run: python3 test_pass12.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8795", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
JS = r"""
(()=>{ const out = {}, fail = []; const ok = (c, m) => { if(!c) fail.push(m); };
const rx = /\bNaN\b|undefined|\[object Object\]|\bInfinity\b/;
const scan = tag => { const t = document.querySelector('#root').innerText; const m = t.match(rx); if(m) fail.push(tag+': '+t.slice(Math.max(0,m.index-50), m.index+30)); };
newGame('CHI'); HELP_OPEN=false; setControl('BOS', true);
const before = {}; STATE.players.forEach(p=>{ before[p.uid] = {yrs:p.years_remaining, team:p.team, sal:p.salary}; });
let g = 0; while(STATE.day < CPU_EXT_DAY + 2 && g++ < 200) simulateDay();
const ext = STATE.players.filter(p=>p.extendedSeason===STATE.seasonYear && p.team);
out.mid = ext.length; out.sample = ext.sort((a,b)=>projectedSalary(b,1)-projectedSalary(a,1)).slice(0,5).map(p=>`${p.name} ${p.team} ${(projectedSalary(p,1)/1e6).toFixed(1)}M x${p.years_remaining-1}`);
ok(ext.length >= 8, 'too few CPU extensions: '+ext.length);
ok(ext.every(p=>!isHuman(p.team)), 'extended a player on a team I run');
ok(ext.every(p=>before[p.uid] && p.years_remaining > before[p.uid].yrs), 'extension did not add years');
ok(ext.every(p=>p.ladderR && p.ladderSal===p.salary && p.ladderR.length===p.years_remaining-1), 'extension ladder missing');
const two = ext.filter(p=>p.ladderR.length>=2); ok(two.every(p=>Math.abs(p.ladderR[1]/p.ladderR[0] - 1.08) < 0.01), 'extensions should rise 8% a year');
ok(ext.every(p=>!p.rookie_scale), 'extended rookie still flagged rookie-scale');
ok(STATE.news.some(n=>String(n.msg).includes('extensions with CPU teams')), 'no extension news');
// CPU extension prices don't move with the user's difficulty
const someone = STATE.players.find(p=>p.team && !isHuman(p.team) && !p.two_way && ovr2k(p) >= 82);
const d0 = STATE.difficulty; setDifficulty('easy'); const askE = cpuExtAsk(someone); setDifficulty('hard'); const askH = cpuExtAsk(someone); setDifficulty(d0 || 'medium');
out.extAsk = [someone.name, askE, askH]; ok(askE === askH, 'CPU extension price depends on difficulty');
// next year's books: no non-contender pushed past the second apron by an extension
CPU_TIER = null;
const a2n = CBA.APRON2*(CBA.CAP_GROWTH||1.06);
out.overA2Next = STATE.teams.filter(t=>!isHuman(t.key) && nextYearBook(t.key).pay > a2n).map(t=>t.key+' '+teamIdentity(t.key).tier);
// the tax check itself
withTiers(()=>{ const k = STATE.teams.map(t=>t.key).find(k=>!isHuman(k)); const p = rosterOf(k).filter(x=>!x.two_way).sort((a,b)=>a.ovr-b.ovr)[0];
  CPU_TIER[k] = 'rebuilding'; out.benchHuge = cpuExtTaxOK(k, Object.assign({}, p, {uid:'zz'}), CBA.CAP*0.9); });
ok(out.benchHuge===false, 'a rebuilding team would extend a bench player deep into the tax');
NAV='dashboard'; render(); scan('dashboard'); NAV='contracts'; render(); scan('contracts'); NAV='news'; render(); scan('news');
// deadline: a team just over the tax ducks under, never with my teams
const cpuK = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k));
const dodger = cpuK.filter(k=>teamIdentity(k).tier!=='contending' && teamSalaryTotal(k) < CBA.TAX).sort((a,b)=>teamSalaryTotal(b)-teamSalaryTotal(a))[0];
const bumpP = rosterOf(dodger).filter(p=>!p.two_way && !p.rookie_scale).sort((a,b)=>a.ovr-b.ovr)[2];
bumpP.salary += CBA.TAX - teamSalaryTotal(dodger) + CBA.CAP*0.03; bumpP.signedFA = null;
cpuK.filter(k=>k!==dodger).sort((a,b)=>teamSalaryTotal(a)-teamSalaryTotal(b)).slice(0,2).forEach(k=>{ rosterOf(k).filter(p=>!p.two_way).sort((a,b)=>b.salary-a.salary).slice(0,2).forEach(p=>{ p.salary = minSalary(p.yos||0); }); });
const overBefore = teamSalaryTotal(dodger) - CBA.TAX;
while(STATE.day <= CPU_DODGE_DAY && g++ < 300) simulateDay();
out.dodges = (STATE.lastDodges||[]).map(d=>`${d.name} ${d.from}->${d.to}`); out.dodger = [dodger, (overBefore/1e6).toFixed(1), ((teamSalaryTotal(dodger)-CBA.TAX)/1e6).toFixed(1)];
ok(Array.isArray(STATE.lastDodges), 'deadline pass did not run');
ok(Array.isArray(STATE.lastEarlyDodges), 'December pass did not run');
ok((STATE.lastEarlyDodges||[]).every(d=>!isHuman(d.from) && !isHuman(d.to)), 'December move touched a team I run');
out.early = (STATE.lastEarlyDodges||[]).map(d=>`${d.name} ${d.from}->${d.to}`);
withTiers(()=>{ const bad = cpuK.filter(k=>{ const t = dodgeTarget(k), over = teamSalaryTotal(k) - CBA.TAX; return t===CBA.TAX && (over <= 0 || over > CBA.CAP*0.2001); }); ok(!bad.length, 'dodge target wrong for '+bad.join()); });
// a two-way you convert in the season gets a prorated deal for the tax
const tw = rosterOf('CHI').find(p=>p.two_way);
if(tw && standardCount('CHI') < 15){ convertTwoWay(tw); ok(tw.midSign && tw.midSign.d===STATE.day, 'converted two-way not prorated'); }
ok((STATE.lastDodges||[]).every(d=>!isHuman(d.from) && !isHuman(d.to)), 'deadline move touched a team I run');
ok(teamSalaryTotal(dodger) <= CBA.TAX || (STATE.lastDodges||[]).length===0 || !(STATE.lastDodges||[]).some(d=>d.from===dodger), 'dodger stayed over the tax after a move');
// in-season signings count prorated for the tax
const fa = freeAgentPool().filter(x=>!x.retired).sort((a,b)=>b.ovr-a.ovr)[0], sgn = cpuK.find(k=>standardCount(k) < 15);
if(fa && sgn){ const t0 = taxPayroll(sgn), s0 = teamSalaryTotal(sgn); signFreeAgent(fa, sgn, minSalary(fa.yos||0)*2, 1);
  const frac = (STATE.day-1)/seasonLastDay(); out.prorate = [(fa.salary/1e6).toFixed(2), ((teamSalaryTotal(sgn)-s0)/1e6).toFixed(2), ((taxPayroll(sgn)-t0)/1e6).toFixed(2), frac.toFixed(2)];
  ok(fa.midSign && Math.abs((taxPayroll(sgn)-t0) - fa.salary*(1-frac)) < 20000, 'in-season signing not prorated for the tax'); }
// CPU trades: taking salary into the tax costs value for a team that isn't contending
TIER_DAY = null; const tk2 = cpuK.find(k=>teamIdentity(k).tier!=='contending' && teamSalaryTotal(k) > CBA.TAX - CBA.CAP*0.05 && teamSalaryTotal(k) < CBA.TAX);
if(tk2){ const theirs = rosterOf(tk2).filter(x=>!x.two_way).sort((a,b)=>a.salary-b.salary)[0], big = STATE.players.filter(x=>x.team && x.team!==tk2 && !x.two_way && x.salary > CBA.CAP*0.12)[0];
  const base = __cdr13(tk2, [big], [], [theirs], []), taxed = cpuDealRatio(tk2, [big], [], [theirs], []);
  out.tradeTax = [tk2, base.toFixed(3), taxed.toFixed(3)]; ok(taxed < base, 'CPU trade ignores the tax'); }
// finish the season and roll over: the preseason window runs
while(regularSeasonRemaining() && g++ < 400) simulateDay();
if(!STATE.awardsComputedThisSeason) computeSeasonAwards();
STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket(); let k=0; while(!STATE.playoffs.champion && k<12){ advancePlayoffRound(); k++; }
STATE.phase='offseason'; evaluateGMSeat();
STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false); finishDraft();
STATE.phase='freeagency'; beginFreeAgency(); STATE.flowEvent = null;
(()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })();
cpuFreeAgencyPass();
out.late = (STATE.lastLate||[]).map(d=>`${d.name}->${d.team} ${(d.amt/1e6).toFixed(1)}${d.home?' home':''}`);
out.leftGood = freeAgentPool().filter(p=>!p.retired && ovr2k(p)>=80).map(p=>p.name+' '+ovr2k(p));
ok(out.leftGood.length <= 2, 'good free agents left unsigned after the market: '+out.leftGood.join(', '));
// the roster fill only takes players who'd sign for the minimum
rosterOf('CHI').filter(p=>!p.two_way).slice(0, 4).forEach(p=>{ p.team = null; p.lastTeam = 'CHI'; });
const pool0 = freeAgentPool().filter(p=>!p.retired);
const before12 = new Set(rosterOf('CHI').map(p=>p.uid)); autoFillUserRoster();
const got = rosterOf('CHI').filter(p=>!before12.has(p.uid));
out.filled = got.map(p=>p.name+' '+ovr2k(p)+' ask '+(faDemand(p,'CHI')/1e6).toFixed(1));
ok(got.length > 0, 'roster fill signed nobody');
ok(got.every(p=>faDemand(p, 'CHI') <= minSalary(p.yos||0)*1.3) || !pool0.some(p=>faDemand(p,'CHI') <= minSalary(p.yos||0)*1.3), 'roster fill signed a player who would not take the minimum');
STATE.faMarket = null; rolloverToNextSeason();
// a franchise player on a team that isn't contending still gets re-signed over the tax
withTiers(()=>{ const k = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k) && teamIdentity(k).tier!=='contending').sort((a,b)=>teamSalaryTotal(b)-teamSalaryTotal(a))[0];
  const star = Object.assign({}, rosterOf(k).filter(x=>!x.two_way).sort((a,b)=>ovr2k(b)-ovr2k(a))[0], {uid:'zz9', team:null});
  const amt = Math.max(CBA.TAX - teamSalaryTotal(k) + CBA.CAP*0.05, CBA.CAP*0.05);
  out.franchise = [k, cpuTier(k), ovr2k(star), cpuTaxOK(k, star, amt)];
  ok(ovr2k(star) < 85 || teamSalaryTotal(k) + amt > CBA.APRON2 + CBA.CAP*0.03 || cpuTaxOK(k, star, amt), 'franchise player blocked by the tax check'); });
out.log = STATE.cpuExtLog; out.reSigned = STATE.lastReSigned;
ok(Object.keys(STATE.cpuExtLog||{}).some(k=>k.endsWith(':pre')), 'preseason extension window did not run');
ok(STATE.players.filter(p=>p.extendedSeason===STATE.seasonYear && p.team).every(p=>!isHuman(p.team)), 'preseason: extended a player on a team I run');
render(); scan('after rollover');
return JSON.stringify({out, fail});
})()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:220]))
        pg.on("console", lambda m: errs.append("console: " + m.text[:220]) if m.type == "error" else None)
        pg.goto("http://localhost:8795/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(JS))
        print(json.dumps(r["out"], indent=1)); print("FAILS", json.dumps(r["fail"], indent=1))
        b.close()
finally:
    srv.terminate()
print("ERRORS", json.dumps(errs[:8]))
