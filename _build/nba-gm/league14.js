
/* ===================== NBA GM pass 14: trade finder only shows deals that go through, and automation ===================== */
/* 1. Every trade the game suggests (Trade Finder, "find a trade" for a player, counter offers in the Trade Machine,
      CPU offers in your inbox) now has to pass the same rules as the Execute button: salary matching and the
      aprons (with trade exceptions), 15-man rosters, frozen picks, the Stepien rule, recently signed players and the
      deadline. Offers sitting in your inbox that stop passing (after another move) are withdrawn.
   2. Automation (League Settings): mentors and mentor badges, training focus, practice intensity, G League
      assignments, two-way spots, draft scouting and interviews, open staff jobs, and the 13-man minimum. Each one is
      a switch. They run weekly in the season and at the start of each season, for every team you run. */
function tradeGoesThrough(tA, tB, outA, outAK, outB, outBK){
  outA = outA||[]; outAK = outAK||[]; outB = outB||[]; outBK = outBK||[];
  if(tradesLocked()) return false;
  if(!(outA.length + outAK.length + outB.length + outBK.length)) return false;
  if([...outA, ...outB].some(p=>!p || recentlySigned(p))) return false;
  if(!tradeLegality(tA, outA, outB).legal || !tradeLegality(tB, outB, outA).legal) return false;
  const std = a => a.filter(p=>!p.two_way).length;
  if(standardCount(tA) - std(outA) + std(outB) > rosterCap() || standardCount(tB) - std(outB) + std(outA) > rosterCap()) return false;
  if([...outAK, ...outBK].some(pk=>!pk || pk.frozen)) return false;
  if(stepienBreaks(tA, outAK.map(p=>p.id), outBK) || stepienBreaks(tB, outBK.map(p=>p.id), outAK)) return false;
  return true;
}
// while the game is looking for deals to show you, a deal that can't go through is worth nothing to the CPU side
let SUGGESTING = 0;
const __cdr14 = window.cpuDealRatio;
window.cpuDealRatio = function(cpu, getsP, getsK, givesP, givesK){
  const r = __cdr14.apply(this, arguments);
  if(!SUGGESTING || !STATE || r < Math.min(tradeAcceptMin(), CPU_TRADE_ACCEPT_MIN)) return r;
  const obj = a => (a||[]).map(x=>typeof x==='string' ? STATE.players.find(p=>p.uid===x) : x);
  return tradeGoesThrough(STATE.userTeam, cpu, obj(getsP), getsK||[], obj(givesP), givesK||[]) ? r : 0;
};
function suggesting(fn){ return function(){ SUGGESTING++; try { return fn.apply(this, arguments); } finally { SUGGESTING--; } }; }
['findTrades', 'findTradesForTarget', 'computeTradeCounterSuggestion', 'cpuOfferTradeToUserTick', 'sweetenDeclinedOffer'].forEach(n=>{ if(typeof window[n]==='function') window[n] = suggesting(window[n]); });
// inbox offers that stop passing the rules are withdrawn
function offerSides(o){
  const user = STATE.userTeam, cpu = o.cpuTeam, uids = [...(o.giveP||[]), ...(o.getP||[])], ids = [...(o.giveK||[]), ...(o.getK||[])];
  const ps = uids.map(u=>STATE.players.find(p=>p.uid===u)), picksOf = k => (STATE.teams.find(t=>t.key===k)||{picks:[]}).picks;
  if(ps.some(p=>!p || (p.team!==user && p.team!==cpu))) return null;
  const pk = ids.map(id=>[...picksOf(user), ...picksOf(cpu)].find(x=>x.id===id)); if(pk.some(x=>!x)) return null;
  return {outA: ps.filter(p=>p.team===user), outB: ps.filter(p=>p.team===cpu), outAK: pk.filter(x=>picksOf(user).includes(x)), outBK: pk.filter(x=>picksOf(cpu).includes(x))};
}
function pruneOffers(){
  if(!STATE || !(STATE.tradeOffers||[]).length) return;
  const keep = STATE.tradeOffers.filter(o=>{ const s = offerSides(o); return s && tradeGoesThrough(STATE.userTeam, o.cpuTeam, s.outA, s.outAK, s.outB, s.outBK); });
  const gone = STATE.tradeOffers.length - keep.length;
  if(gone){ STATE.tradeOffers = keep; logNews(gone===1 ? 'A trade offer was withdrawn because it no longer fits the trade rules.' : `${gone} trade offers were withdrawn because they no longer fit the trade rules.`); }
}
const __exec14 = window.executeTrade;
window.executeTrade = function(){ const r = __exec14.apply(this, arguments); try { pruneOffers(); } catch(e){} return r; };
AFTER_RENDER_HOOKS.push(function offersStillGood(){ if(STATE && ['inbox','offers','dashboard','trade'].includes(NAV)) { const n = (STATE.tradeOffers||[]).length; pruneOffers(); if((STATE.tradeOffers||[]).length !== n) render(); } });

/* ---------- automation ---------- */
const AUTO_ITEMS = {
  mentors:   {label:'Mentors', what:'Pairs each player 23 and under with your best available veteran (29+, 78+) and picks the badges he teaches.'},
  training:  {label:'Training focus', what:'Sets each player 27 and under to work on his weakest skill for his position, every season.'},
  practice:  {label:'Practice intensity', what:'Intense when the team is healthy, normal in the second half, light when three or more rotation players are hurt.'},
  gleague:   {label:'G League', what:'Sends players 22 and under who are outside the top 10 of the rotation to the G League, and calls them back when you need bodies.'},
  twoway:    {label:'Two-way spots', what:'Fills open two-way spots with the best young free agent who will take one.'},
  scouting:  {label:'Draft scouting', what:'Spends scouting points on the prospects ranked closest to where you are projected to pick, and uses your interviews before the draft.'},
  staff:     {label:'Staff jobs', what:'Fills an open staff job with the best coach you can afford in your budget.'},
  roster:    {label:'13-man minimum', what:'Signs minimum players when an injury or a trade leaves you short, instead of stopping the sim to ask.'}
};
function autoOn(k){ return !!((STATE && STATE.auto) || {})[k]; }
function autoMentors(tk){
  const ro = rosterOf(tk).filter(p=>!p.two_way), vets = ro.filter(m=>m.age>=29 && ovr2k(m)>=78).sort((a,b)=>ovr2k(b)-ovr2k(a));
  ro.filter(p=>p.age<=23).sort((a,b)=>(b.potential||b.ovr)-(a.potential||a.ovr)).forEach(p=>{
    let m = p.mentor ? STATE.players.find(x=>x.uid===p.mentor && x.team===tk) : null;
    if(!m){ m = vets.find(v=>!v.mentee || !STATE.players.some(x=>x.uid===v.mentee && x.team===tk && x.mentor===v.uid)); if(!m) return;
      if(m.mentee){ const old = STATE.players.find(x=>x.uid===m.mentee); if(old && old.mentor===m.uid) old.mentor = null; }
      p.mentor = m.uid; m.mentee = p.uid; p.mentorBadges = []; logNews(`Assistant GM: ${m.name} will mentor ${p.name}.`); }
    if(!(p.mentorBadges||[]).length) p.mentorBadges = teachableBadges(p, m).sort((a,b)=>TIER_RANK[b.tier]-TIER_RANK[a.tier]).slice(0, 3).map(t=>t.key);
  });
}
const FOCUS_BY_POS = {PG:['shooting','playmaking','defense'], SG:['shooting','playmaking','defense'], SF:['shooting','defense','finishing'], PF:['defense','rebounding','finishing','shooting'], C:['rebounding','defense','finishing']};
function autoTraining(tk){
  rosterOf(tk).filter(p=>p.age<=27).forEach(p=>{
    const opts = (FOCUS_BY_POS[p.pos] || FOCUS_BY_POS.SF).filter(k=>TRAIN_FOCUS[k]);
    const avg = k => { const a = TRAIN_FOCUS[k].attrs; return a.reduce((s,x)=>s+(p[x]||50),0)/Math.max(1,a.length); };
    p.trainFocus = opts.sort((a,b)=>avg(a)-avg(b))[0] || 'balanced';
  });
}
function autoPractice(tk){
  const rot = depthChartOrder(tk).filter(p=>!p.two_way).slice(0, 9), hurt = rot.filter(p=>p.injuryWeeks>0).length;
  STATE.practice ||= {};
  STATE.practice[tk] = hurt >= 3 ? 'light' : (STATE.phase==='regular' && STATE.day <= 90 && hurt <= 1) ? 'intense' : 'normal';
}
function autoGLeague(tk){
  if(STATE.phase!=='regular') return;
  const order = depthChartOrder(tk), top = new Set(order.slice(0, 10).map(p=>p.uid));
  const healthy = rosterOf(tk).filter(p=>!p.gleague && !(p.injuryWeeks>0)).length;
  rosterOf(tk).forEach(p=>{
    if(p.gleague && (top.has(p.uid) || healthy < 10)){ p.gleague = false; return; }
    if(!p.gleague && p.age<=22 && !top.has(p.uid) && !(p.injuryWeeks>0) && healthy > 11) p.gleague = true;
  });
}
function autoTwoWay(tk){
  let n = twoWayCount(tk);
  while(n < 3){
    const p = freeAgentPool().filter(x=>!x.retired && (x.yos||0)<=3 && x.age<=25 && faDemand(x, tk) <= minSalary(x.yos||0)*1.1).sort((a,b)=>((b.potential||b.ovr)+b.ovr)-((a.potential||a.ovr)+a.ovr))[0];
    if(!p) break;
    signFreeAgent(p, tk, TWO_WAY_SAL, 1); if(p.team!==tk) break; p.two_way = true; n++;
    logNews(`Assistant GM: signed ${p.name} to a two-way contract.`);
  }
}
function myPickGuess(tk){
  const order = STATE.teams.slice().sort((a,b)=>winPct(a)-winPct(b)).map(t=>t.key);
  const mine = STATE.teams.find(t=>t.key===tk).picks.filter(p=>p.year===1 && p.round===1).map(p=>order.indexOf(p.from)+1).filter(x=>x>0);
  return mine.length ? Math.min(...mine) : 30;
}
function autoScouting(tk){
  const pros = upcomingProspects(); if(!pros.length) return;
  const slot = myPickGuess(tk), near = pros.slice().sort((a,b)=>Math.abs(a.rank-slot)-Math.abs(b.rank-slot) || a.rank-b.rank);
  const s = scoutState(); let n = 0;
  for(const b of near){ if(s.pts < 1) break; if(s.done[b.key] || s.done[b.name]) continue; s.pts--; s.done[b.key] = true; s.done[b.name] = true; n++; }
  if(['regular','playoffs','offseason'].includes(STATE.phase) && (STATE.phase!=='regular' || STATE.day >= 120)){
    const iv = interviewState();
    for(const b of near){ if(iv.left < 1) break; if(iv.done[b.key]) continue; const traits = traitsFor(b.name, b.rank<=5 ? 2 : b.rank<=14 ? 1 : 0); iv.left--; iv.done[b.key] = {traits, grade:interviewGrade(traits, b.name), name:b.name}; (STATE.knownTraits ||= {})[b.name] = traits; n++; }
  }
  if(n) logNews(`Assistant GM: your scouts covered ${n} more prospect${n===1?'':'s'} near your projected pick (No. ${slot}).`);
}
function autoStaff(tk){
  const st = staffOf(tk); let hired = 0;
  STAFF_ORDER.forEach(r=>{ if(st[r]) return;
    const room = staffBudget(tk) - staffSpend(tk);
    const c = (STATE.staffPool||[]).filter(s=>s.role===r && s.salary<=room).sort((a,b)=>b.rating-a.rating)[0];
    if(c){ st[r] = c; STATE.staffPool = STATE.staffPool.filter(x=>x!==c); hired++; logNews(`Assistant GM: hired ${c.name} as ${STAFF_ROLES[r].label.toLowerCase()} (${c.rating}).`); } });
  if(hired) syncFO(tk);
}
function runAutomation(force){
  if(!STATE || !STATE.auto || !Object.values(STATE.auto).some(Boolean)) return;
  controlled().forEach(tk=>withTeam(tk, ()=>{
    try {
      if(autoOn('mentors')) autoMentors(tk);
      if(autoOn('training') && (force || !STATE.autoTrainedSeason || STATE.autoTrainedSeason[tk]!==STATE.seasonYear)){ autoTraining(tk); (STATE.autoTrainedSeason ||= {})[tk] = STATE.seasonYear; }
      if(autoOn('practice')) autoPractice(tk);
      if(autoOn('gleague')) autoGLeague(tk);
      if(autoOn('twoway') && ['regular','freeagency','offseason'].includes(STATE.phase)) autoTwoWay(tk);
      if(autoOn('scouting') && tk===STATE.mainTeam) autoScouting(tk);
      if(autoOn('staff')) autoStaff(tk);
      if(autoOn('roster') && STATE.phase==='regular' && standardCount(tk) < 13) autoFillUserRoster();
    } catch(e){ console.warn('automation', e); }
  }));
}
const __simDay14 = window.simulateDay;
window.simulateDay = function(){
  if(STATE && autoOn('roster')) runRosterAuto();
  const r = __simDay14.apply(this, arguments);
  try { if(STATE && STATE.phase==='regular' && STATE.day % 7 === 0) runAutomation(); } catch(e){ console.warn('automation', e); }
  return r;
};
function runRosterAuto(){ controlled().forEach(tk=>withTeam(tk, ()=>{ if(STATE.phase==='regular' && standardCount(tk) < 13) autoFillUserRoster(); })); }
const __short14 = window.userRosterShort;
window.userRosterShort = function(){ if(STATE && autoOn('roster')) runRosterAuto(); return __short14.apply(this, arguments); };
const __roll14 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ const r = __roll14.apply(this, arguments); try { runAutomation(true); } catch(e){} return r; };
const __beginFA14 = window.beginFreeAgency;
window.beginFreeAgency = function(){ const r = __beginFA14.apply(this, arguments); try { runAutomation(); } catch(e){} return r; };
function automationCard(){
  const a = STATE.auto || {}, on = Object.values(a).filter(Boolean).length;
  return `<div class="card" id="autoCard"><h3>Automation</h3>
    <p class="small">Your assistant GM can handle the routine jobs. Each switch runs every week of the season and at the start of each season, for every team you run. You can still change anything by hand. Money decisions (signings, extensions, trades) stay with you.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px 16px">${Object.entries(AUTO_ITEMS).map(([k,v])=>`<label class="small" style="display:block"><input type="checkbox" data-auto="${k}" ${a[k]?'checked':''}> <b>${v.label}</b><br><span class="tiny muted">${v.what}</span></label>`).join('')}</div>
    <p style="margin-top:10px"><button class="small" id="autoAll">${on===Object.keys(AUTO_ITEMS).length ? 'Turn all off' : 'Turn all on'}</button> <button class="small" id="autoNow" ${on?'':'disabled'}>Run now</button></p></div>`;
}
const __renderSettings14 = window.renderSettings;
window.renderSettings = function(){ return __renderSettings14.apply(this, arguments) + automationCard(); };
AFTER_RENDER_HOOKS.push(function autoUI(){
  if(NAV!=='settings' || VIEWPLAYER || !STATE) return;
  document.querySelectorAll('[data-auto]').forEach(c=>c.onchange=()=>{ (STATE.auto ||= {})[c.dataset.auto] = c.checked; saveGame(); render(); });
  const all = document.getElementById('autoAll'); if(all) all.onclick = ()=>{ const turnOn = Object.values(STATE.auto||{}).filter(Boolean).length !== Object.keys(AUTO_ITEMS).length; STATE.auto = {}; Object.keys(AUTO_ITEMS).forEach(k=>STATE.auto[k] = turnOn); saveGame(); render(); };
  const now = document.getElementById('autoNow'); if(now) now.onclick = ()=>{ runAutomation(true); saveGame(); showToast('Assistant GM is caught up.'); render(); };
});
