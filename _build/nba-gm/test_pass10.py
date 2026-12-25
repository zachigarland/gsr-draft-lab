# Checks the pass 10 features: pace, personalities and clashes, rivalries, incentives, max free agent
# pitches, draft interviews, the Hall of Fame, staff and budget, and running more than one team.
# Run: python3 test_pass10.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8792", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
JS = r"""
(()=>{ const out = {}, fail = []; const ok = (c, m) => { if(!c) fail.push(m); };
const rx = /\bNaN\b|undefined|\[object Object\]|\bInfinity\b/;
const scan = tag => { const t = document.querySelector('#root').innerText; const m = t.match(rx); if(m || t.includes('display problem')) fail.push(tag+': '+(m ? t.slice(Math.max(0,m.index-50), m.index+30).replace(/\n/g,' ') : 'crash')); };
const simDays = n => { let g=0; while(g<n && regularSeasonRemaining()){ simulateDay(); g++; } };
const leaguePPG = () => { const gs = STATE.schedule.filter(g=>g.played && g.result); return gs.length ? gs.reduce((s,g)=>s+g.result.hScore+g.result.aScore,0)/gs.length/2 : 0; };
const rpg = () => { const ps = STATE.players.filter(p=>p.seasonStats && p.seasonStats.g); const g = STATE.schedule.filter(x=>x.played).length*2; return ps.reduce((s,p)=>s+p.seasonStats.reb,0)/g; };

// ---- pace ----
newGame('CHI'); HELP_OPEN=false; STATE.settings.pace = 104; simDays(21);
const fast = leaguePPG(), fastReb = rpg();
newGame('CHI'); HELP_OPEN=false; simDays(21);
const norm = leaguePPG(), normReb = rpg();
out.pace = {fast:+fast.toFixed(1), normal:+norm.toFixed(1), fastReb:+fastReb.toFixed(1), normReb:+normReb.toFixed(1)};
ok(fast > norm + 4 && Math.abs(norm-112.5) < 3, 'pace does not change scoring '+fast+' vs '+norm);
ok(fastReb > normReb*1.03, 'pace does not change rebounds');
const box = STATE.players.filter(p=>p.seasonStats.g).reduce((s,p)=>s+p.seasonStats.pts,0), pts = STATE.schedule.filter(g=>g.played).reduce((s,g)=>s+g.result.hScore+g.result.aScore,0);
ok(Math.abs(box-pts) < 3, 'box totals off from scores '+box+' vs '+pts);
NAV='settings'; render(); ok(!!document.querySelector('input[data-set="pace"]'), 'no pace slider'); scan('settings');

// ---- personalities and clashes ----
ok(STATE.players.every(p=>p.retired || (p.traits && p.traits.length)), 'some players have no traits');
const stars = STATE.players.filter(p=>!p.retired && ovr2k(p)>=88), alphaShare = stars.filter(p=>p.traits.includes('alpha')).length/stars.length;
out.alphaShareStars = +alphaShare.toFixed(2);
const clashTeams = STATE.teams.filter(t=>teamClashes(t.key).length).length; out.clashTeams = clashTeams;
ok(clashTeams>0 && clashTeams<30, 'clash count looks wrong '+clashTeams);
const lb = STATE.players.find(p=>p.name==='LeBron James'); newGame('CHI'); HELP_OPEN=false;
const lb2 = STATE.players.find(p=>p.name==='LeBron James'); ok(!lb || JSON.stringify(lb.traits)===JSON.stringify(lb2.traits), 'traits change between leagues');
VIEWPLAYER = lb2.uid; render(); ok(document.querySelector('#root').innerText.toLowerCase().includes('personality'), 'no personality card'); scan('player'); VIEWPLAYER=null;
const ct = STATE.teams.find(t=>teamClashes(t.key).length); if(ct){ NAV='dashboard'; VIEWTEAM = ct.key; render(); scan('dashboard with clash'); VIEWTEAM = STATE.userTeam; }

// ---- rivalries ----
const s0 = seriesInit('BOS','NYK'); s0.winsA = 3; rosterOf('NYK').forEach(p=>{ p.elimBy = {BOS:1}; });
let gg=0; while(!s0.done && gg++<10) simSeriesGame(s0);
const loser = s0.winner==='BOS' ? 'NYK' : 'BOS';
const rivalsMade = rosterOf(loser).filter(p=>(p.rivals||[]).length).length;
out.rivalry = s0.winner+' won, rivals on '+loser+': '+rivalsMade;
if(s0.winner==='BOS') ok(rivalsMade>0, 'no rivalry after a second elimination');
const nyk = depthChartOrder('NYK').filter(p=>!p.two_way && !(p.injuryWeeks>0))[0], bosStar = rosterOf('BOS').filter(p=>!p.two_way).sort((a,b)=>b.ovr-a.ovr)[0];
nyk.rivals = [{uid:bosStar.uid, name:bosStar.name, team:'BOS'}];
const base = teamOverall('NYK').ovr; CUR_GAME = {home:'NYK', away:'BOS', elim:true}; const fired = teamOverall('NYK').ovr; CUR_GAME = null;
ok(fired > base, 'no rivalry boost in an elimination game');
const fa = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr)[0]; fa.rivals = [{uid:bosStar.uid, name:bosStar.name, team:'BOS'}];
ok(faScore(fa, {team:'BOS', salary:faDemand(fa,'BOS'), years:2}) < faScore(fa, {team:'NYK', salary:faDemand(fa,'NYK'), years:2}) - 10, 'free agent signs with his rival');
fa.rivals = [];

// ---- interviews ----
NAV='draft'; render();
const iv0 = interviewState().left, b = document.querySelector('[data-interview]');
ok(!!b, 'no interview button'); if(b){ const name = b.dataset.iname; b.click(); ok(interviewState().left===iv0-1, 'interview did not use a slot'); ok(STATE.knownTraits && STATE.knownTraits[name], 'interview did not reveal traits'); out.interview = name+': '+JSON.stringify(interviewState().done[b.dataset.interview]); }
scan('draft page');

// ---- Hall of Fame ----
const lbj = STATE.players.find(p=>p.name==='LeBron James');
ok(lbj && lbj.legacy===HOF_THRESHOLD, 'LeBron legacy not seeded');
ok(careerValue(lbj) >= HOF_THRESHOLD, 'LeBron not Hall of Fame level');
lbj.retired = true; lbj.team = null; lbj.retiredSeason = '2026-27'; lbj.hof = true; (STATE.retiredPlayers ||= []).push(lbj);
runHofClass(2029); ok(!lbj.hofClass, 'inducted before two full seasons out');
runHofClass(2030); ok(lbj.hofClass===2030, 'not inducted in 2030');
NAV='hof'; render(); ok(document.querySelector('#root').innerText.toLowerCase().includes('class of 2030'), 'Hall of Fame page missing the class'); scan('hof');

// ---- staff ----
newGame('CHI'); HELP_OPEN=false;
ok(STATE.teams.every(t=>STAFF_ORDER.every(r=>staffOf(t.key)[r])), 'a team is missing staff');
ok(STATE.teams.every(t=>staffSpend(t.key) <= staffBudget(t.key)), 'a team is over its staff budget');
ok(STATE.teams.every(t=>STATE.frontOffice[t.key].development===foLevel(staffOf(t.key).development)), 'front office levels not synced');
NAV='staff'; render(); scan('staff');
const hireBtn = document.querySelector('[data-sthire]:not([disabled])');
if(hireBtn){ const u = hireBtn.dataset.sthire, role = STATE.staffPool.find(s=>s.uid===u).role, spend0 = staffSpend('CHI'); hireBtn.click(); ok(staffOf('CHI')[role].uid===u, 'hire did not take'); ok(staffSpend('CHI') > spend0 - 1, 'in-season replace should keep the old salary on the books'); }
const fireBtn = document.querySelector('[data-stfire]'); if(fireBtn){ const r = fireBtn.dataset.stfire; fireBtn.click(); ok(!staffOf('CHI')[r], 'fire did not take'); ok((STATE.staffDead||{}).CHI > 0, 'no dead money after letting someone go in season'); }
NAV='frontoffice'; render(); ok(!document.querySelector('input[data-fo]'), 'old budget sliders still on Front Office'); scan('front office');
const so = teamOverall('CHI'); ok(so.staffAdj!==undefined, 'staff does not affect team strength');
// a rollover keeps CPU staffs full
STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false); finishDraft(); STATE.phase='freeagency'; beginFreeAgency(); if(STATE.faMarket) (()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })(); cpuFreeAgencyPass(); autoFillUserRoster(); rolloverToNextSeason(); STATE.flowEvent=null;
ok(STATE.teams.filter(t=>t.key!=='CHI').every(t=>STAFF_ORDER.every(r=>staffOf(t.key)[r])), 'CPU staff not refilled after rollover');
out.staffBudgetCHI = staffBudget('CHI');

// ---- more than one team ----
newGame('CHI', {difficulty:'hard'}); HELP_OPEN=false;
NAV='settings'; render(); const cb = document.querySelector('[data-ctrl="BOS"]'); ok(!!cb, 'no team checkboxes'); cb.checked = true; cb.dispatchEvent(new Event('change'));
ok(STATE.controlled.includes('BOS') && isHuman('BOS') && STATE.mainTeam==='CHI', 'control BOS failed');
render(); ok(!!document.getElementById('activeTeamSel'), 'no team menu');
const sel = document.getElementById('activeTeamSel'); sel.value = 'BOS'; sel.dispatchEvent(new Event('change'));
ok(STATE.userTeam==='BOS', 'switch to BOS failed');
// the CPU leaves both teams alone for a month
const bosBefore = rosterOf('BOS').map(p=>p.uid).sort().join(), chiBefore = rosterOf('CHI').map(p=>p.uid).sort().join();
simDays(30);
const tradedHuman = (STATE.tradeLog||[]).filter(x=>Object.keys(x.sides).some(k=>k==='BOS'||k==='CHI')).length;
ok(tradedHuman===0, 'CPU traded with a team you run');
ok(rosterOf('BOS').map(p=>p.uid).sort().join()===bosBefore || standardCount('BOS')>=13, 'BOS roster changed by the CPU');
// your job is judged on your main team even while running Boston
const chi = STATE.teams.find(t=>t.key==='CHI'); chi.wins = 70; chi.losses = 12; STATE.gmSeat.confidence = 50;
evaluateGMSeat(); ok(STATE.gmSeat.confidence > 50 && STATE.userTeam==='BOS', 'job review did not use the main team');
// a trade between your two teams only needs the CBA rules
ok(cpuDealRatio('CHI', [], [], [], []) === 9, 'trade between your teams still needs CPU approval');
// the draft waits for each team you run
STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(true);
const d = STATE.draftLive, owner = d && !d.done ? slotOwner(d.slots[d.idx]).owner : null;
ok(owner && isHuman(owner) && STATE.userTeam===owner, 'draft did not stop for a team you run: '+owner+' active '+STATE.userTeam);
out.draftStopFor = owner;
render(); scan('draft room multi');
// handing BOS back to the CPU
setControl('BOS', false); ok(!isHuman('BOS') && STATE.userTeam==='CHI', 'release BOS failed');

// ---- free agency: incentives, pitches, moratorium ----
newGame('NOP', {difficulty:'medium'}); HELP_OPEN=false;
let g2=0; while(regularSeasonRemaining() && g2<300){ simulateDay(); g2++; }
if(!STATE.awardsComputedThisSeason) computeSeasonAwards(); STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket(); let k2=0; while(!STATE.playoffs.champion && k2<12){ advancePlayoffRound(); k2++; }
ok(rosterOf(STATE.playoffs.champion).some(p=>(p.rings||[]).length), 'champions got no rings');
STATE.phase='offseason'; evaluateGMSeat(); STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false); finishDraft(); STATE.phase='freeagency'; beginFreeAgency();
ok(STATE.faMarket && STATE.faMarket.day===1, 'no FA market');
let maxes = freeAgentPool().filter(p=>isMaxFA(p)).sort((a,b)=>b.ovr-a.ovr); out.maxFAs = maxes.map(p=>p.name+' '+ovr2k(p)+' '+(faDemand(p,'NONE')/1e6).toFixed(1)).slice(0,6);
// clear cap room so offers are legal
rosterOf('NOP').filter(p=>!p.two_way).sort((a,b)=>b.salary-a.salary).slice(0,4).forEach(p=>waivePlayer(p, 0, false));
NAV='freeagency'; STATE.flowEvent=null; render(); scan('fa market day 1');
const target = maxes[0];
if(target){
  ok(!!document.querySelector(`[data-pitchopen="${target.uid}"]`), 'no pitch button for a max free agent');
  openPitchModal(target.uid); ok(document.querySelectorAll('[data-pitch]').length>=4, 'pitch options missing');
  const first = document.querySelector('[data-pitch]'); first.checked = true;
  const left0 = STATE.faMarket.pitchLeft; document.querySelector('[data-flowbtn="0"]').click();
  ok(STATE.faMarket.pitch[target.uid] && STATE.faMarket.pitchLeft===left0-1, 'pitch did not register');
  out.pitch = STATE.faMarket.pitch[target.uid] && STATE.faMarket.pitch[target.uid].result;
  // the pitch opens the offer modal: add a bonus and send
  const k = document.getElementById('offIncK'); ok(!!k, 'no bonus picker in the offer modal');
  if(k){ k.value = 'allstar'; k.dispatchEvent(new Event('change')); }
  const mk = document.querySelector('[data-flowbtn="0"]'); if(mk) mk.click();
  const myOff = faOffers(target.uid).find(o=>o.team==='NOP');
  ok(myOff && myOff.inc && myOff.inc.length===1, 'offer did not keep the bonus: '+JSON.stringify(myOff||null));
  const withP = faScore(target, myOff), noP = (()=>{ const keep = STATE.faMarket.pitch[target.uid]; delete STATE.faMarket.pitch[target.uid]; const v = faScore(target, myOff); STATE.faMarket.pitch[target.uid] = keep; return v; })();
  ok(withP !== noP, 'pitch does not change his read');
  // nobody max signs on day 1
  faNextDay(); ok(!target.team || STATE.faMarket.day>1, 'state');
  out.targetAfterDay1 = target.team || 'unsigned';
  ok(!target.team || target.team==='NOP', 'max FA signed on day 1');
}
(()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })(); autoFillUserRoster();
const signed = target && target.team==='NOP';
out.signedTarget = !!signed;
if(signed){ ok(target.inc && target.inc[0].k==='allstar', 'signed without his bonus'); const t0 = teamSalaryTotal('NOP'); out.likely = target.inc[0].likely; }
// extension with a bonus
STATE.phase='regular';
const ext = rosterOf('NOP').find(p=>extensionEligible(p));
if(ext){ openExtendModal(ext.uid); const ek = document.getElementById('extIncK'); ok(!!ek, 'no bonus picker on extensions'); if(ek){ ek.value='games'; ek.dispatchEvent(new Event('change')); } ok(EXT_INC.uid===ext.uid && EXT_INC.list.length===1, 'extension bonus not read'); STATE.flowEvent=null; EXT_INC={uid:null,list:[]}; }
render(); scan('after fa');
return JSON.stringify({out, fail});
})()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:220]))
        pg.on("console", lambda m: errs.append("console: " + m.text[:220]) if m.type == "error" else None)
        pg.goto("http://localhost:8792/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(JS))
        print(json.dumps(r["out"], indent=1)); print("FAILS", json.dumps(r["fail"], indent=1))
        b.close()
finally:
    srv.terminate()
print("ERRORS", json.dumps(errs[:8]))
