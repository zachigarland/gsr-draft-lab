/* ============================== LEAGUE LAYER 6 (Dec 24, 2026) ==============================
   - League backup: download a league as a file and load it back (saves otherwise live in one browser).
   - Second-apron rules: the first-round pick seven drafts out is frozen while a team is over the
     second apron, and after three straight second-apron seasons that pick drops to the end of round 1.
     Teams over the first apron can't sign bought-out players who earned more than the non-taxpayer MLE.
   - Stepien rule: no trade can leave a team without a first-round pick in back-to-back future drafts.
   - Trade exceptions: a team over the cap that sends out more salary than it takes back gets an
     exception for the difference, good for a year, to absorb salary later without matching.
   - Awards use the 65-game rule (MVP, DPOY, Sixth Man, Most Improved, All-NBA, All-Defense). */
window.AFTER_RENDER_HOOKS = window.AFTER_RENDER_HOOKS || [];

/* ---------- league backup ---------- */
function safeFileName(s){ return String(s||'league').replace(/[^\p{L}\p{N} ._-]+/gu, '').replace(/\s+/g,' ').trim().slice(0,60) || 'league'; }
function downloadLeague(){
  if(!STATE) return;
  saveGameNow();
  const data = JSON.stringify({app:'gfo-nbagm', version:1, exported:new Date().toISOString(), state:STATE});
  const blob = new Blob([data], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${safeFileName(STATE.leagueName || teamName(STATE.userTeam))} ${STATE.seasonLabel}.json`;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  STATE.lastBackup = Date.now(); saveGame();
  showToast('League downloaded. Keep the file somewhere safe.');
}
async function importLeagueFile(file){
  try{
    const text = await file.text();
    const obj = JSON.parse(text);
    const s = obj && obj.app==='gfo-nbagm' ? obj.state : obj;
    if(!s || !Array.isArray(s.teams) || !Array.isArray(s.players) || !s.userTeam) throw new Error('not a league file');
    if(s.slotId && slotIndex().some(x=>x.id===s.slotId)){ s.slotId = null; s.leagueName = (s.leagueName || 'League') + ' (copy)'; }
    STATE = s; normalizeLoadedState(); restoreCBA();
    await saveGameNow();
    BOOT_ERROR = null; NAV = 'dashboard'; render();
    showToast(`Loaded ${STATE.leagueName || 'your league'}.`);
  }catch(e){ console.warn(e); BOOT_ERROR = "That file isn't an NBA GM league, or it's damaged."; render(); }
}
const __start6 = window.renderStartScreen;
window.renderStartScreen = function(){
  return __start6.apply(this, arguments).replace('<div class="card">\n      <h3 style="margin-top:0">New league</h3>',
    `<div class="card"><h3 style="margin-top:0">Load a league file</h3><p class="small">Leagues are saved in this browser. To move one to another computer or keep a backup, use "Download league" inside the game, then load the file here.</p>
      <input type="file" id="leagueFile" accept=".json,application/json" aria-label="League file"></div>
    <div class="card">\n      <h3 style="margin-top:0">New league</h3>`);
};
const __startH6 = window.attachStartHandlers;
window.attachStartHandlers = function(){
  __startH6.apply(this, arguments);
  const f = document.getElementById('leagueFile'); if(f) f.onchange = ()=>{ if(f.files && f.files[0]) importLeagueFile(f.files[0]); };
};
AFTER_RENDER_HOOKS.push(function backupButton(){
  if(!STATE) return;
  const quit = document.getElementById('btnQuit');
  if(quit && !document.getElementById('btnBackup')){
    quit.insertAdjacentHTML('beforebegin', `<button class="small" id="btnBackup" style="margin:2px 8px 4px">Download league</button>`);
    document.getElementById('btnBackup').onclick = downloadLeague;
  }
  // a gentle reminder once a season
  if(NAV==='dashboard' && !VIEWPLAYER && STATE.phase==='offseason' && (!STATE.lastBackup || Date.now()-STATE.lastBackup > 7*864e5)){
    const tb = document.querySelector('.main .topbar');
    if(tb && !document.getElementById('backupNudge')){ tb.insertAdjacentHTML('afterend', `<div class="card" id="backupNudge"><b>Back up your league.</b> It's only saved in this browser. <button class="small" id="btnBackup2">Download league</button></div>`); document.getElementById('btnBackup2').onclick = downloadLeague; }
  }
});

/* ---------- second apron: frozen picks and the end-of-round penalty ---------- */
function absDraftYear(pk){ return 2026 + STATE.seasonYear + pk.year - 1; }
function markFrozenPicks(){
  const fr = STATE.frozenPicks || {};
  STATE.teams.forEach(t=>t.picks.forEach(pk=>{
    const f = (fr[pk.from]||[]).find(x=>x.year===absDraftYear(pk));
    pk.frozen = !!(f && pk.round===1 && t.key===pk.from);
    if(f && f.toEnd && pk.round===1) pk.toEnd = true;
  }));
}
function apronSeasonEnd(){
  STATE.frozenPicks ||= {}; STATE.apron2Seasons ||= {};
  STATE.teams.forEach(t=>{
    const over = teamSalaryTotal(t.key) > CBA.APRON2;
    const hist = STATE.apron2Seasons[t.key] ||= [];
    if(over && !hist.includes(STATE.seasonYear)) hist.push(STATE.seasonYear);
    if(!over) return;
    const y = 2026 + STATE.seasonYear + 7, streak = [0,1,2].every(k=>hist.includes(STATE.seasonYear-k));
    const list = STATE.frozenPicks[t.key] ||= [];
    if(!list.some(x=>x.year===y)) list.push({year:y, toEnd:streak});
    if(t.key===STATE.userTeam) logNews(`You finished over the second apron: your ${y} first-round pick is frozen and can't be traded${streak ? ', and after three straight seasons it drops to the end of the first round' : ''}.`);
  });
  markFrozenPicks();
}
const __tradeable6 = window.tradeablePicks;
window.tradeablePicks = function(teamObj){ return __tradeable6.apply(this, arguments).filter(pk=>!pk.frozen && !(pk.round===1 && stepienBreaks(teamObj.key, [pk.id], []))); };
const __pickLabel6 = window.pickLabelUI;
window.pickLabelUI = function(pk, tk){ return __pickLabel6.apply(this, arguments) + (pk.frozen ? ` <span class="badge" title="Over the second apron: can't be traded">FROZEN</span>` : '') + (pk.toEnd ? ` <span class="badge" title="Three straight seasons over the second apron">END OF ROUND</span>` : ''); };
const __cdo6 = window.computeDraftOrder;
window.computeDraftOrder = function(){
  let order = __cdo6.apply(this, arguments);
  // a team penalized for repeat second-apron seasons drafts last in round 1 with its own pick
  const pen = [...new Set(STATE.teams.flatMap(x=>x.picks).filter(pk=>pk.year===1 && pk.round===1 && pk.toEnd).map(pk=>pk.from))];
  if(Array.isArray(order) && pen.length){ const n = STATE.teams.length; pen.forEach(k=>{ const i = order.indexOf(k); if(i>=0 && i<n){ order.splice(i,1); order.splice(n-1,0,k); } }); }
  return order;
};

/* ---------- Stepien rule ---------- */
function stepienGaps(tk, removeIds, add){
  const t = STATE.teams.find(x=>x.key===tk); if(!t) return 0;
  const years = STATE.teams.flatMap(x=>x.picks.map(p=>p.year));
  if(!years.length) return 0;
  const lo = Math.min(...years), hi = Math.max(...years), has = {};
  t.picks.filter(p=>p.round===1 && !removeIds.includes(p.id)).concat((add||[]).filter(p=>p.round===1)).forEach(p=>has[p.year] = true);
  let gaps = 0; for(let y=lo; y<hi; y++) if(!has[y] && !has[y+1]) gaps++;
  return gaps;
}
function stepienBreaks(tk, removeIds, add){ return removeIds.length>0 && stepienGaps(tk, removeIds, add) > stepienGaps(tk, [], []); }

/* ---------- trade exceptions ---------- */
function clockNow(){ const ph = {regular:STATE.day, playoffs:180, offseason:200, draft:210, freeagency:220, resigning:220}[STATE.phase] ?? 0; return STATE.seasonYear*400 + ph; }
function teamTPEs(tk){ STATE.tpe ||= {}; const now = clockNow(); STATE.tpe[tk] = (STATE.tpe[tk]||[]).filter(e=>now - e.t < 400 && e.amt > 0); return STATE.tpe[tk]; }
function bestTPE(tk){ return teamTPEs(tk).slice().sort((a,b)=>b.amt-a.amt)[0] || null; }
const __legal6 = window.tradeLegality;
window.tradeLegality = function(tk, out, inc){
  const r = __legal6.apply(this, arguments);
  if(r.legal) return r;
  const ctx = tradeContext(tk), salaryR = salaryMatchReasons(ctx.sal, out, inc), other = r.reasons.filter(x=>!salaryR.includes(x));
  if(other.length || !salaryR.length) return r;
  const net = sum(inc.filter(p=>!p.two_way), p=>p.salary) - sum(out.filter(p=>!p.two_way), p=>p.salary);
  const e = bestTPE(tk);
  if(e && net>0 && net <= e.amt + 250000 && r.projected < CBA.APRON1){ return {...r, legal:true, reasons:[], tpe:e.id, tpeUse:net}; }
  return r;
};
function applyTradeExceptions(moves){
  // moves: {team: {out:[players], in:[players]}}
  Object.entries(moves).forEach(([tk, m])=>{
    const outS = sum(m.out.filter(p=>!p.two_way), p=>p.salary), inS = sum(m.in.filter(p=>!p.two_way), p=>p.salary);
    if(m.usedTPE){ const e = teamTPEs(tk).find(x=>x.id===m.usedTPE); if(e) e.amt -= Math.max(0, inS - outS); }
    else if(outS > inS && teamSalaryTotal(tk) > CBA.CAP && outS - inS >= 1e6){
      const biggest = Math.max(...m.out.map(p=>p.salary), 0);
      const amt = Math.min(outS - inS, biggest);
      teamTPEs(tk).push({id:uid(), amt, t:clockNow(), from:(m.out.find(p=>p.salary===biggest)||{}).name||''});
      if(tk===STATE.userTeam) logNews(`You created a ${fmtM(amt)} trade exception. It lasts a year.`);
    }
  });
}
const __exec6 = window.executeTrade;
window.executeTrade = function(teamA, teamB, sendFromA, sendFromB, picksFromA, picksFromB){
  const la = tradeLegality(teamA, sendFromA||[], sendFromB||[]), lb = tradeLegality(teamB, sendFromB||[], sendFromA||[]);
  const moves = {[teamA]:{out:(sendFromA||[]).slice(), in:(sendFromB||[]).slice(), usedTPE:la.tpe}, [teamB]:{out:(sendFromB||[]).slice(), in:(sendFromA||[]).slice(), usedTPE:lb.tpe}};
  const r = __exec6.apply(this, arguments);
  applyTradeExceptions(moves);
  return r;
};
const __t3exec6 = window.t3Execute;
window.t3Execute = function(){
  const before = STATE.tradeVersion, A = t3Assets(), moves = {};
  TRADE3.teams.forEach(tk=>{ const out = A.filter(a=>a.from===tk && a.p).map(a=>a.p), inn = A.filter(a=>a.to===tk && a.p).map(a=>a.p); moves[tk] = {out, in:inn, usedTPE:tradeLegality(tk, out, inn).tpe}; });
  const outPicks = {}; A.filter(a=>a.pk).forEach(a=>(outPicks[a.from] ||= []).push(a.pk.id));
  const inPicks = {}; A.filter(a=>a.pk).forEach(a=>(inPicks[a.to] ||= []).push(a.pk));
  const bad = TRADE3.teams.find(tk=>stepienBreaks(tk, outPicks[tk]||[], inPicks[tk]||[]));
  if(bad){ showToast(`${teamName(bad)} can't be left without a first-round pick in back-to-back drafts (Stepien rule).`); return; }
  if(A.some(a=>a.pk && a.pk.frozen)){ showToast('A frozen pick (second apron) can\'t be traded.'); return; }
  const r = __t3exec6.apply(this, arguments);
  if(STATE.tradeVersion !== before) applyTradeExceptions(moves);
  return r;
};
AFTER_RENDER_HOOKS.push(function tradeRulesUI(){
  if(!STATE || VIEWPLAYER) return;
  document.querySelectorAll('[data-pickid]').forEach(cb=>{
    const pk = STATE.teams.flatMap(t=>t.picks).find(x=>x.id===cb.dataset.pickid);
    if(pk && pk.frozen && !cb.checked){ cb.disabled = true; cb.title = 'Frozen: over the second apron'; }
  });
  if(NAV==='trade' && typeof TRADE_UI!=='undefined'){
    const btn = document.getElementById('btnExecuteTrade'); if(!btn) return;
    const tA = STATE.userTeam, tB = TRADE_UI.teamB;
    const allP = STATE.teams.flatMap(t=>t.picks);
    const pa = allP.filter(p=>(TRADE_UI.picksA||[]).includes(p.id)), pb = allP.filter(p=>(TRADE_UI.picksB||[]).includes(p.id));
    let msg = '';
    if(pa.concat(pb).some(p=>p.frozen)) msg = 'A frozen pick (second apron) can\'t be traded.';
    else if(stepienBreaks(tA, pa.map(p=>p.id), pb)) msg = 'Stepien rule: this would leave you without a first-round pick in back-to-back drafts.';
    else if(tB && stepienBreaks(tB, pb.map(p=>p.id), pa)) msg = `Stepien rule: this would leave ${teamName(tB)} without a first-round pick in back-to-back drafts.`;
    if(msg){ btn.disabled = true; btn.insertAdjacentHTML('afterend', `<div class="small" style="color:var(--gm-bad);margin-top:6px">${esc(msg)}</div>`); }
    const e = bestTPE(tA);
    if(e && !document.getElementById('tpeNote')) btn.insertAdjacentHTML('beforebegin', `<div class="tiny muted" id="tpeNote" style="margin-bottom:6px">Your trade exception: ${fmtM(e.amt)} (absorbs salary without matching while you stay under the first apron).</div>`);
  }
  if(NAV==='capsheet'){
    const list = teamTPEs(STATE.userTeam), fr = (STATE.frozenPicks||{})[STATE.userTeam]||[], ap = (STATE.apron2Seasons||{})[STATE.userTeam]||[];
    const tb = document.querySelector('.main .topbar');
    if(tb && !document.getElementById('apronCard')) tb.insertAdjacentHTML('afterend', `<div class="card" id="apronCard"><h3 style="margin-top:0">Exceptions and apron history</h3>
      <p class="small">${list.length ? 'Trade exceptions: ' + list.map(e=>`<b>${fmtM(e.amt)}</b>${e.from?` (from ${esc(e.from)})`:''}`).join(', ') + '. Each lasts a year from the trade and absorbs salary without matching while you stay under the first apron.' : 'No trade exceptions. You get one when you send out more salary than you take back while over the cap.'}</p>
      <p class="small">Seasons over the second apron: ${ap.length ? ap.map(y=>`${2025+y}-${String((2026+y)%100).padStart(2,'0')}`).join(', ') : 'none'}. ${fr.length ? 'Frozen first-round picks: ' + fr.map(f=>`${f.year}${f.toEnd?' (moves to the end of round 1)':''}`).join(', ') + '.' : ''}</p></div>`);
  }
});

/* ---------- buyout rule for apron teams ---------- */
const __runBuyouts6 = window.runBuyouts;
window.runBuyouts = function(){
  STATE.players.forEach(p=>{ if(p.team && p.team!==STATE.userTeam) p._preBuyout = p.salary; });
  const r = __runBuyouts6.apply(this, arguments);
  STATE.players.forEach(p=>{ if(p.buyoutFA===STATE.seasonYear && p._preBuyout) p.preBuyoutSalary = p._preBuyout; delete p._preBuyout; });
  return r;
};
function buyoutBlocked(p, tk){ return p.preBuyoutSalary > CBA.NTMLE && p.buyoutFA===STATE.seasonYear && teamSalaryTotal(tk) > CBA.APRON1; }
window.buyoutSignings = function(){
  STATE.players.filter(p=>!p.team && p.buyoutFA===STATE.seasonYear).forEach(p=>{
    if(Math.random() > 0.3) return;
    const teams = STATE.teams.map(t=>t.key).filter(k=>k!==STATE.userTeam && standardCount(k)<15 && ['contending','competitive'].includes(teamIdentity(k).tier) && !buyoutBlocked(p,k));
    if(!teams.length) return;
    const tk = teams.sort((a,b)=>faFitScore(p,b)-faFitScore(p,a))[0];
    signFreeAgent(p, tk, minSalary(p.yos||0), 1); delete p.buyoutFA;
  });
};
const __routes6 = window.signingRoutes;
window.signingRoutes = function(p){
  const r = __routes6.apply(this, arguments);
  if(buyoutBlocked(p, STATE.userTeam)) r.routes.forEach(x=>{ x.ok = false; x.why = 'Over the first apron: you can\'t sign a bought-out player who was making more than the non-taxpayer mid-level.'; });
  return r;
};

/* ---------- awards: the 65-game rule ---------- */
const __awards6 = window.computeSeasonAwards;
window.computeSeasonAwards = function(){
  const keep = window.qualifiedForLeaders;
  const gp = teamGamesPlayedSoFar();
  window.qualifiedForLeaders = p => p.team && (p.seasonStats.g >= Math.round(gp*65/82) || (p.yos===0 && p.seasonStats.g >= Math.round(gp*0.58)));
  try{ return __awards6.apply(this, arguments); } finally { window.qualifiedForLeaders = keep; if(!(STATE.apronDone ||= {})[STATE.seasonYear]){ STATE.apronDone[STATE.seasonYear] = true; apronSeasonEnd(); } }
};

/* ---------- season hooks ---------- */
const __roll6 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ const r = __roll6.apply(this, arguments); markFrozenPicks(); return r; };
