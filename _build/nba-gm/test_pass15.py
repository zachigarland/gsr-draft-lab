# Checks pass 15: pick values by slot and labels, draft-night trading (21-man offseason limit, shop
# button, trade-up offers), pick finder, overpay fallbacks, gems and busts, 2K depth chart, FA
# last-day floor, more CPU offers. Run: python3 test_pass15.py
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8798", "-d", "/home/claude/gsr-draft-lab"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
JS = r"""
(()=>{ const out = {}, fail = []; const ok = (c, m) => { if(!c) fail.push(m); };
const rx = /\bNaN\b|undefined|\[object Object\]|\bInfinity\b/;
const scan = tag => { const t = document.querySelector('#root').innerText; const m = t.match(rx); if(m) fail.push(tag+': '+t.slice(Math.max(0,m.index-50), m.index+30)); };
newGame('CHI'); HELP_OPEN=false; STATE.difficulty = 'hard';
const me = STATE.userTeam;
// depth chart: CPU starters cover the positions, UI has five starter spots
['BOS','DEN','OKC','NYK'].forEach(k=>{ const st = depthChartOrder(k).slice(0,5); ok(new Set(st.map(p=>p.pos)).size >= 3, k+' starters bunched: '+st.map(p=>p.pos)); });
NAV='roster'; VIEWTEAM=me; render(); scan('roster');
ok(document.querySelectorAll('[data-depthslot]').length===5, 'five starter selects');
const order0 = depthChartOrder(me).map(p=>p.uid), benchUid = order0[7];
const sel = document.querySelector('[data-depthslot="2"]'); sel.value = benchUid; sel.dispatchEvent(new Event('change'));
ok(depthChartOrder(me)[2].uid===benchUid, 'set SF starter'); ok(depthChartOrder(me)[7].uid===order0[2], 'old SF swapped to bench spot');
// injured starter: best fit off the bench takes the spot, the rest keep theirs
const pg = depthChartOrder(me)[0]; pg.injuryWeeks = 3; const healthy = rosterOf(me).filter(p=>p.injuryWeeks<=0);
const ord = effectiveRosterOrder(me, healthy); ok(ord[2].uid===benchUid && !ord.includes(pg), 'injury fill keeps other slots'); pg.injuryWeeks = 0;
resetDepthChart(me);
// season: more CPU offers, all legal
let offers = 0, seen = new Set(), g = 0;
while(regularSeasonRemaining() && g++ < 300){ simulateDay(); (STATE.tradeOffers||[]).forEach(o=>{ if(!seen.has(o.id)){ seen.add(o.id); offers++; } }); STATE.tradeOffers = []; STATE.flowEvent = null; }
out.offersSeason = offers; ok(offers >= 3, 'too few CPU offers: '+offers);
const myPk = STATE.teams.find(t=>t.key===me).picks.find(p=>p.year===1 && p.round===1);
if(myPk){ out.labelSeason = pickLabelUI(myPk, me).replace(/<[^>]+>/g,''); ok(/proj\. No\. \d+/.test(out.labelSeason), 'projected slot label'); }
if(!STATE.awardsComputedThisSeason) computeSeasonAwards(); STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket(); let k=0; while(!STATE.playoffs.champion && k<12){ advancePlayoffRound(); k++; }
STATE.phase='offseason'; evaluateGMSeat(); STATE.phase='draft'; generateDraftClass(); startLiveDraft(); STATE.flowEvent=null;
out.dev = {gem: STATE.draftClass.filter(p=>p.devHidden==='gem').length, bust: STATE.draftClass.filter(p=>p.devHidden==='bust').length};
ok(out.dev.gem>=1 && out.dev.bust>=1 && out.dev.gem+out.dev.bust<=25, 'gem/bust counts '+JSON.stringify(out.dev));
// values follow the slot
const slots = STATE.draftLive.slots, hold = s=>{ for(const t of STATE.teams){ const pk = t.picks.find(p=>p.year===1&&p.round===s.round&&p.from===s.orig); if(pk) return pk; } return null; };
const v = n => { const pk = hold(slots[n-1]); return pk ? pickTradeValue(pk) : null; };
out.vals = [1,3,8,15,25,30,35].map(n=>[n, v(n) && v(n).toFixed(2)]);
ok(v(1) > v(8) && v(8) > v(15) && v(15) > v(30), 'pick values follow slot');
ok(v(1) >= 9, 'No. 1 pick is cheap: '+v(1));
const p1 = hold(slots[0]); ok(/No\. 1\b/.test(pickLabelUI(p1, p1.from).replace(/<[^>]+>/g,'')), 'No. 1 label');
// 21-man limit tonight
ok(rosterCap()===21, 'draft roster cap');
const full = STATE.teams.find(t=>t.key!==me && standardCount(t.key)>=15 && capSpace(t.key) > 5e6);
if(full){ const cheap = rosterOf(me).filter(p=>!p.two_way).sort((a,b)=>a.salary-b.salary)[0]; ok(tradeLegality(full.key, [], [cheap]).legal, '15-man team can take a player on draft night'); }
// pick finder: deals for a top-5 pick, all legal, overpays marked
const tgt = hold(slots[2]); const holder = STATE.teams.find(t=>t.picks.includes(tgt));
if(!isHuman(holder.key)){ const res = findTradesForTarget('pick:'+tgt.id); out.pickDeals = res.length;
  res.forEach(r=>ok(tradeGoesThrough(me, r.teamB, r.giveP, r.giveK, r.getP, r.getK), 'pick finder deal breaks rules'));
  res.forEach(r=>ok(!!r.overpay === (r.gradeA.ratio < 0.8), 'overpay flag')); }
const gen = findTrades([], [], 'picks'); out.genPick = gen.length; ok(gen.length>0, 'pick finder (general) empty');
ok(gen.filter(r=>r.overpay).length <= 4, 'too many overpays');
NAV='tradefinder'; TF_TARGET.uid = 'pick:'+tgt.id; TF_TARGET.results = null; render(); scan('finder');
ok(document.querySelector('#tfTarget optgroup[label="First-round picks"]'), 'picks in target list');
// draft room: banner, shop button, trade-up offers on the clock
simDraftPicks(true); NAV='draft'; VIEWPLAYER=null; render(); scan('draft');
const onClock = !!userPickOnClock(); out.onClock = onClock;
if(onClock){ out.draftOffers = (STATE.tradeOffers||[]).filter(o=>o.draftNight).length;
  ok(document.getElementById('btnShopPick'), 'shop button');
  document.getElementById('btnShopPick').click(); ok(NAV==='tradefinder' && TF_UI.results && TF_UI.results.length, 'shop my picks gives deals'); out.shop = TF_UI.results.length; scan('shop');
  // accept a draft-night offer if there is one: the pick moves and the draft goes on
  const o = (STATE.tradeOffers||[]).find(x=>x.draftNight);
  if(o && typeof acceptTradeOffer==='function'){ acceptTradeOffer(o.id); const s = currentSlot(); out.afterAccept = slotOwner(s).owner; ok(slotOwner(s).owner===o.cpuTeam, 'traded pick now theirs'); }
}
simDraftPicks(false); finishDraft(); ok(!(STATE.tradeOffers||[]).some(o=>o.draftNight), 'draft offers cleared');
// FA last day: a star does not take the minimum
const star = STATE.players.filter(p=>!p.retired).sort((a,b)=>ovr2k(b)-ovr2k(a))[0];
STATE.faMarket = STATE.faMarket || {day:0, maxDays:10, offers:{}}; const d0 = STATE.faMarket.day; STATE.faMarket.day = STATE.faMarket.maxDays;
ok(faScore(star, {team:me, salary:minSalary(star.yos||10), years:1}) === -999, 'star takes minimum on last day'); STATE.faMarket.day = d0;
// gems and busts move off their draft-night projection
const gem = Object.assign({}, STATE.draftClass.find(p=>p.devHidden==='gem')), bust = Object.assign({}, STATE.draftClass.find(p=>p.devHidden==='bust'));
[gem, bust].forEach(p=>{ p.yos = 1; p.draft_pick = 10; p.devApplied = 0; p.devRevealed = false; p.devDone = false; });
const g0 = gem.potential, b0 = bust.potential; for(let y=0; y<4; y++){ progressPlayer(gem, 1); gem.yos++; progressPlayer(bust, 1); bust.yos++; }
out.gem = [g0, gem.potential, gem.ovr]; out.bust = [b0, bust.potential, bust.ovr];
ok(gem.potential > g0 && bust.potential < b0 && gem.devRevealed && bust.devRevealed, 'gem/bust drift and reveal');
out.fail = fail; return JSON.stringify(out); })()
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8798/nba-gm/", wait_until="networkidle")
        pg.wait_for_function("typeof GSR_BOARD_STATE!=='undefined' && GSR_BOARD_STATE!=='loading'", timeout=15000)
        pg.set_default_timeout(0)
        r = json.loads(pg.evaluate(JS))
        print(json.dumps(r, indent=1)[:3000])
        b.close()
finally:
    srv.terminate()
print("ERRORS", errs[:8])
fails = r.get("fail", []) + errs
print("PASS" if not fails else "FAIL")
sys.exit(1 if fails else 0)
