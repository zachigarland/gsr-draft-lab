# Checks that Easy, Medium and Hard change what they should, only for the user's team, and nothing
# else: trade thresholds, CPU-to-CPU neutrality, free agent and extension prices, ownership, scouting,
# job offers, the settings switch and the Hard achievement. Run: python3 test_difficulty.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8786", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
CHECKS = r"""
(()=>{ const out = {}, fail = [];
const ok = (c, msg) => { if(!c) fail.push(msg); };
for(const d of ['easy','medium','hard']){
  newGame('CHI', {difficulty:d}); HELP_OPEN=false; const D = DIFFICULTY[d], r = {};
  ok(Math.abs(tradeAcceptMin() - D.tradeMin) < 1e-9, d+' trade threshold');
  STATE.settings.trade = 1.4;
  DIFF_NEUTRAL++; const neutral = tradeAcceptMin(), nd = gameDiff(); DIFF_NEUTRAL--;
  ok(Math.abs(neutral - 1.1) < 1e-9 && nd===DIFFICULTY.medium, d+' CPU-to-CPU not neutral: '+neutral);
  ok(Math.abs(tradeAcceptMin() - D.tradeMin*1.4) < 1e-9, d+' slider not applied to user trades');
  STATE.settings.trade = 1;
  const fa = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>faDemand(b,'BOS')-faDemand(a,'BOS'))[0];
  const mine = faDemand(fa), cpu = faDemand(fa, 'BOS');
  r.faUserVsCpu = (mine/cpu).toFixed(2);
  ok(Math.abs(mine/cpu - D.faAsk) < 0.03 || mine===minSalary(fa.yos||0), d+' FA ask ratio '+(mine/cpu));
  const base = expectedWinsFor('CHI');
  r.expected = STATE.gmSeat.expectedWins+' (base '+base+')';
  ok(STATE.gmSeat.expectedWins === clamp(Math.round(base + D.ownerExp), 8, 70), d+' expected wins offset');
  ok(STATE.gmSeat.confidence === 65 + D.ownerStart, d+' starting job security '+STATE.gmSeat.confidence);
  ok(scoutRangeWidth(0) === clamp(12 + D.scoutFog, 2, 14), d+' scouting range '+scoutRangeWidth(0));
  // a bad season: 12 under expectations
  const t = STATE.teams.find(x=>x.key==='CHI'); STATE.gmSeat.confidence = 50; t.wins = Math.max(0, STATE.gmSeat.expectedWins - 12); t.losses = 82 - t.wins;
  STATE.ownerMandate = null; evaluateGMSeat();
  r.badSeason = '50 -> '+STATE.gmSeat.confidence;
  ok(STATE.gmSeat.confidence === clamp(Math.round(50 - 32*D.ownerLoss), 0, 100), d+' bad season job security '+STATE.gmSeat.confidence);
  ok(STATE.ownerMsg && STATE.ownerMsg.text.length > 20, d+' owner message missing');
  // fired: job offers by difficulty
  STATE.gmSeat.confidence = 5; t.wins = Math.max(0, STATE.gmSeat.expectedWins - 14); t.losses = 82 - t.wins; STATE.ownerMsgSeason2 = null; evaluateGMSeat();
  ok(STATE.gmSeat.fired, d+' not fired at 5 after a bad season');
  render(); const offers = document.querySelectorAll('[data-takejob]').length; r.jobOffers = offers;
  ok(offers === D.jobOffers, d+' job offers '+offers);
  document.querySelector('[data-takejob]').click();
  ok(!STATE.gmSeat.fired && STATE.gmSeat.confidence === clamp(60 + D.ownerStart, 5, 100), d+' new job seat');
  out[d] = r;
}
// settings switch, the season record and the Hard achievement
newGame('CHI', {difficulty:'hard'}); HELP_OPEN=false; NAV='settings'; render();
ok(document.querySelectorAll('[data-setdiff]').length===3, 'settings has no difficulty buttons');
document.querySelector('[data-setdiff="easy"]').click();
ok(STATE.difficulty==='easy' && STATE.diffSeasonMin===0, 'switch to easy');
document.querySelector('[data-setdiff="hard"]').click();
ok(STATE.difficulty==='hard' && STATE.diffSeasonMin===0, 'switch back keeps the season record at easy');
STATE.playoffs = {champion:'CHI', round:5, east:[], west:[], history:[]}; STATE.achievements = {};
checkSeasonAchievements(); ok(!STATE.achievements.hardtitle, 'Hard achievement after switching');
STATE.diffSeasonMin = 2; checkSeasonAchievements(); ok(!!STATE.achievements.hardtitle, 'Hard achievement not earned');
// weekly scouting points
// weekly points: 1 + half the scouting level, +1 on Easy (the level now comes from the head scout, so compare against each league's own level)
for(const d of ['easy','medium']){ newGame('CHI', {difficulty:d}); HELP_OPEN=false; const lvl = STATE.frontOffice.CHI.scouting||0, p0 = scoutState().pts; let g=0, weeks=0; while(STATE.day < 15 && g<40){ simulateDay(); g++; if(STATE.day%7===0) weeks++; }
  out[d].scoutPts = scoutState().pts - p0; ok(out[d].scoutPts === weeks*(1 + Math.floor(lvl/2) + (DIFFICULTY[d].scoutPts||0)), d+' weekly scouting points '+out[d].scoutPts+' for level '+lvl+' over '+weeks+' weeks'); }
// a season on each difficulty: the league around you is the same
for(const d of ['easy','medium','hard']){
  newGame('NOP', {difficulty:d}); HELP_OPEN=false; let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; }
  const pay = STATE.teams.filter(t=>t.key!=='NOP').map(t=>teamSalaryTotal(t.key)); const w = STATE.teams.map(t=>t.wins);
  out[d].season = {cpuTrades:(STATE.tradeLog||[]).filter(x=>!Object.keys(x.sides).includes('NOP')).length, cpuPayroll:Math.round(pay.reduce((a,b)=>a+b,0)/pay.length/1e6), wins:[Math.min(...w), Math.max(...w)], nop:STATE.teams.find(t=>t.key==='NOP').wins};
}
return JSON.stringify({out, fail}); })()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:200]))
        pg.on("console", lambda m: errs.append("console: " + m.text[:200]) if m.type == "error" else None)
        pg.goto("http://localhost:8786/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=20000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(CHECKS))
        for d, v in r["out"].items(): print(d, json.dumps(v))
        print("FAILS", r["fail"])
        b.close()
finally:
    srv.terminate()
print("ERRORS", json.dumps(errs[:8]))
