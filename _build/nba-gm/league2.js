/* ============================== LEAGUE LAYER 2 (Dec 20, 2026) ==============================
   2K MyLeague-style pieces: a coach gameplan with set minutes, a contracts page, a calendar,
   free agency as a market where CPU teams bid and players choose, game-by-game sims in the
   season and playoffs, next pick in the draft, mentorship, badges, a back button, and real
   2026-27 stats on player pages. Runs after league.js; declarations here replace older ones. */

/* ---------- back button: every page you open goes on a history stack ---------- */
let HIST = [], LASTVIEW = null, GOING_BACK = false;
function viewSig(v){ return v ? [v.NAV, v.VIEWPLAYER||'', v.VIEWTEAM||'', v.VIEWBOX ? 'box' : ''].join('|') : ''; }
function trackHistory(){
  if(!STATE) { HIST = []; LASTVIEW = null; return; }
  const cur = {NAV, VIEWPLAYER, VIEWTEAM, VIEWBOX};
  if(!GOING_BACK && LASTVIEW && viewSig(LASTVIEW)!==viewSig(cur)){ HIST.push(LASTVIEW); if(HIST.length>40) HIST.shift(); }
  GOING_BACK = false; LASTVIEW = cur;
}
function goBack(){
  const v = HIST.pop(); if(!v) return;
  GOING_BACK = true; NAV = v.NAV; VIEWPLAYER = v.VIEWPLAYER; VIEWTEAM = v.VIEWTEAM; VIEWBOX = v.VIEWBOX; render();
}

/* ---------- sidebar with the new pages ---------- */
function renderApp(){
  return `
  <div class="app">
    <div class="sidebarOverlay ${SIDEBAR_OPEN?'open':''}" id="sidebarOverlay"></div>
    <div class="sidebar ${SIDEBAR_OPEN?'open':''}">
      <div class="logo">NBA <span>GM</span><small>Gar's Front Office</small></div>
      ${navItem('dashboard','Dashboard')}
      ${navItem('roster','Roster')}
      ${navItem('gameplan','Coach Gameplan')}
      ${navItem('contracts','Contracts')}
      ${navItem('capsheet','Cap Sheet')}
      ${navItem('trade','Trade Machine')}
      ${navItem('tradefinder','Trade Finder')}
      ${navItem('freeagency', STATE.phase==='freeagency'||STATE.phase==='resigning' ? 'Free Agency' : 'Free Agents')}
      ${navItem('draft', STATE.phase==='draft' ? 'Draft Room' : 'Draft Class')}
      ${navItem('calendar','Calendar')}
      ${navItem('league','Standings')}
      ${navItem('teamstats','Team Stats')}
      ${navItem('leaders','Leaders')}
      ${STATE.playoffs ? navItem('playoffs','Playoffs') : ''}
      ${navItem('awards','Awards')}
      ${navItem('history','Franchise History')}
      ${navItem('injuries','Injury Report')}
      ${navItem('frontoffice','Front Office')}
      ${navItem('schedule','Schedule')}
      ${navItem('progression','Progression')}
      ${navItem('news','News Feed')}
      ${navItem('about','About the data')}
      <div class="navbtn" id="btnOpenHelp">? How to Play</div>
      <div class="spacer"></div>
      <div class="tiny muted" style="padding:8px 8px 2px">${esc(STATE.leagueName||'')} saves automatically in this browser.</div>
      <button class="small danger" id="btnQuit" style="margin:2px 8px 8px">Abandon Franchise</button>
      <div class="legalNote">Unofficial fan project, not affiliated with, endorsed by, or sponsored by the NBA, the NBPA, or any team. Real player names/stats are used for simulation only.</div>
    </div>
    <div class="main">
      ${renderTopbar()}
      ${renderPage()}
    </div>
  </div>
  ${TOAST? `<div class="toast">${TOAST}</div>` : ''}`;
}

/* ---------- sim controls: game by game, playoff games, next pick, free agency days ---------- */
function userSeriesAlive(){
  const p = STATE.playoffs; if(!p) return false;
  const list = p.round===4 ? [p.finals] : [...(p.east||[]), ...(p.west||[])];
  return list.some(s=>s && !s.done && (s.a===STATE.userTeam || s.b===STATE.userTeam));
}
function renderSimControls(){
  if(STATE.phase==='regular'){
    if(regularSeasonRemaining()){
      return `<button class="primary" id="btnPlayNext">Play Next Game</button>
              <button id="btnSimDay">Sim Day</button>
              <button id="btnSimWeek">Sim Week</button>
              <button id="btnSimToPlayoffs">Sim to Playoffs</button>`;
    }
    return `<button class="primary" id="btnStartPlayoffs">Start Playoffs</button>`;
  }
  if(STATE.phase==='playoffs'){
    if(STATE.playoffs.round===0) return `<button class="primary" id="btnSimPlayIn">Sim Play-In Tournament</button>`;
    if(STATE.playoffs.round<=4) return `<button class="primary" id="btnPlayoffGame">Sim Next Game</button><button id="btnSimRound">Sim Rest of Round</button>`;
    return `<button class="primary" id="btnGoOffseason">Continue to Offseason</button>`;
  }
  if(STATE.phase==='offseason') return `<button class="primary" id="btnGoDraft">Go to Draft</button>`;
  if(STATE.phase==='draft'){
    const d = STATE.draftLive;
    if(d && d.done) return `<button class="primary" id="btnFinishDraft">Continue to Free Agency</button>`;
    const s = d ? currentSlot() : null, mine = !!(s && slotOwner(s).owner===STATE.userTeam);
    if(mine) return `<span class="small" style="align-self:center"><b>You're on the clock.</b> Pick from the board below.</span><button id="btnSimDraft">Auto-Pick and Sim to End</button>`;
    return `<button class="primary" id="btnDraftNext">Next Pick</button><button id="btnSimToPick">Sim to My Pick</button><button id="btnSimDraft">Sim Rest of Draft</button>`;
  }
  if(STATE.phase==='freeagency'){
    const m = STATE.faMarket;
    if(m && m.day < m.maxDays) return `<span class="small muted" style="align-self:center">Free agency day ${m.day} of ${m.maxDays}</span>
      <button class="primary" id="btnFADay">Next Day</button><button id="btnFASimAll">Sim to End of Free Agency</button><button id="btnEndFA">Start Season</button>`;
    return `<button class="primary" id="btnEndFA">Start Season</button>`;
  }
  return '';
}
function playNextGame(){
  const rec = ()=>{ const t = STATE.teams.find(x=>x.key===STATE.userTeam); return t.wins+t.losses; };
  const before = rec(); STATE.flowEvent = null;
  let guard = 0;
  while(regularSeasonRemaining() && rec()===before && guard++<10){ simulateDay(); if(STATE.flowEvent) break; }
  const g = STATE.schedule.filter(x=>x.played && (x.home===STATE.userTeam || x.away===STATE.userTeam)).sort((a,b)=>b.day-a.day)[0];
  if(g && g.result && rec()!==before){
    const home = g.home===STATE.userTeam, us = home ? g.result.hScore : g.result.aScore, them = home ? g.result.aScore : g.result.hScore;
    const opp = home ? g.away : g.home;
    TOAST = `${us>them?'W':'L'} ${us}-${them} ${home?'vs':'at'} ${teamInfo(opp).abbr}`; const tmsg = TOAST; setTimeout(()=>{ if(TOAST===tmsg) hideToast(); }, 3500);
  }
  saveGame(); render();
}
function playoffNextGame(){
  const p = STATE.playoffs; if(!p || p.round<1 || p.round>4) return;
  const list = p.round===4 ? [p.finals] : [...p.east, ...p.west];
  list.forEach(s=>{ if(s && !s.done) simSeriesGame(s); });
  if(list.every(s=>s.done)) advancePlayoffRound();
  saveGame(); render();
}
function draftNextPick(){
  if(!STATE.draftLive) startLiveDraft();
  const s = currentSlot(); if(!s) return render();
  const owner = slotOwner(s).owner;
  if(isHuman(owner)){ if(owner!==STATE.userTeam) switchActive(owner, true); showToast("You're on the clock."); return; }
  const pick = cpuChooseProspect(owner);
  if(pick) makeDraftPick(pick.uid);
  NAV = 'draft'; VIEWPLAYER = null; saveGame(); render();
}

/* ---------- coach gameplan: set minutes like 2K, or let the coach decide ---------- */
const GP_POS = ['PG','SG','SF','PF','C'];
function gameplanFor(tk){ STATE.gameplan ||= {}; return STATE.gameplan[tk] ||= {on:false, min:{}}; }
function suggestedMinutes(tk){
  const order = depthChartOrder(tk).filter(p=>!(p.injuryWeeks>0));
  const W = [34,32,31,30,28,24,20,16,13,12], out = {};
  order.forEach((p,i)=>{ out[p.uid] = W[i]||0; });
  const tot = Object.values(out).reduce((a,b)=>a+b,0) || 1;
  Object.keys(out).forEach(k=>out[k] = Math.round(out[k]*240/tot));
  return out;
}
function renderGameplan(){
  const tk = STATE.userTeam, gp = gameplanFor(tk), sug = suggestedMinutes(tk);
  const order = depthChartOrder(tk);
  const mins = p => gp.on ? (gp.min[p.uid]||0) : (sug[p.uid]||0);
  const total = order.reduce((s,p)=>s + (p.injuryWeeks>0 ? 0 : mins(p)), 0);
  const posMin = {}; GP_POS.forEach(x=>posMin[x]=0); order.forEach(p=>{ if(!(p.injuryWeeks>0)) posMin[p.pos] = (posMin[p.pos]||0) + mins(p); });
  const bar = (v, max) => `<div style="height:8px;background:var(--gm-panel2,#eee);width:100%"><div style="height:8px;width:${clamp(v/max*100,0,100)}%;background:var(--accent)"></div></div>`;
  return `<div class="grid cols-2">
    <div class="card"><h3>Minutes per position</h3>
      <div class="tablewrap"><table><tbody>${GP_POS.map(x=>`<tr><td style="width:40px"><b>${x}</b></td><td>${bar(posMin[x], 96)}</td><td class="num" style="width:50px">${posMin[x]}</td></tr>`).join('')}</tbody></table></div>
      <p class="tiny muted">A full game is 48 minutes at each of five spots, 240 in all. Each player counts at his listed position. Change positions on a player's page.</p></div>
    <div class="card"><h3>Rotation</h3>
      <p>${gp.on ? `<b>Your minutes are in use.</b> The sim plays healthy players about these minutes and fills in for injuries.` : `<b>The coach sets minutes</b> from your depth chart order. Turn on your own minutes to set them by hand.`}</p>
      <div class="flexrow" style="gap:8px;flex-wrap:wrap">
        <button class="${gp.on?'':'primary'}" id="gpToggle">${gp.on ? 'Let the coach decide' : 'Use my minutes'}</button>
        ${gp.on ? `<button id="gpSuggest">Reset to suggested</button>` : ''}
        <button id="gpDepth">Edit depth chart order</button>
      </div>
      <p class="small" style="margin-top:10px">Remaining minutes: <b style="color:${total===240?'var(--gm-good)':'var(--gm-bad)'}">${240-total}</b> ${total!==240 && gp.on ? '<span class="tiny muted">(the sim scales to 240)</span>' : ''}</p></div>
  </div>
  <div class="card"><h3>Minutes</h3><div class="tablewrap"><table>
    <thead><tr><th>#</th><th>Player</th><th>Pos</th><th>OVR</th><th>Minutes</th><th class="num">Suggested</th><th>Season MPG</th></tr></thead>
    <tbody>${order.map((p,i)=>{ const inj = p.injuryWeeks>0; const s = p.seasonStats;
      return `<tr ${inj?'class="muted"':''}><td>${i+1}</td><td class="click" data-player="${p.uid}">${p.name}${inj?` <span class="badge" style="color:var(--gm-bad)">OUT ${p.injuryWeeks}w</span>`:''}${p.two_way?' <span class="badge">2W</span>':''}</td>
      <td>${p.pos}</td><td>${ratingSpan(ovr2k(p))}</td>
      <td>${gp.on && !inj ? `<input type="range" min="0" max="44" step="1" value="${gp.min[p.uid]||0}" data-gpmin="${p.uid}" aria-label="Minutes for ${esc(p.name)}" style="width:160px;vertical-align:middle;accent-color:#D71920"> <b data-gpval="${p.uid}">${gp.min[p.uid]||0}</b>` : `<span class="muted">${inj ? '-' : (sug[p.uid]||0)}</span>`}</td>
      <td class="num">${sug[p.uid]||0}</td><td class="num">${s && s.g ? (s.min/s.g).toFixed(1) : '-'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}

/* ---------- contracts ---------- */
function renderContracts(){
  const tk = STATE.userTeam, ro = rosterOf(tk).sort((a,b)=>b.salary-a.salary);
  const yr = y => `${2026+STATE.seasonYear+y-1}-${String((2026+STATE.seasonYear+y)%100).padStart(2,'0')}`;
  const cell = (p,y) => y < (p.years_remaining||0) ? fmtM(y===0 ? p.salary : projectedSalary(p,y)) + ((p.options||[]).some(o=>o.y===y) ? ` <span class="tiny muted">${(p.options.find(o=>o.y===y).t==='p'?'PO':'TO')}</span>` : '') : '';
  const totals = [0,1,2,3,4].map(y=>ro.reduce((s,p)=>s + (y<(p.years_remaining||0) && !p.two_way ? (y===0?p.salary:projectedSalary(p,y)) : 0), 0));
  const ext = ro.filter(p=>extensionEligible(p));
  return `${ext.length ? `<div class="card" style="border-left:4px solid var(--accent)"><h3 style="margin-top:0">Extensions</h3>
      <p class="small">These players can sign an extension now. The new years start after their current deal.</p>
      <div class="flexrow" style="gap:8px;flex-wrap:wrap">${ext.map(p=>`<button class="small" data-extopen="${p.uid}">Extend ${esc(p.name)} (${ovr2k(p)})</button>`).join('')}</div></div>` : ''}
  <div class="card"><h3>Contracts</h3><div class="tablewrap"><table>
    <thead><tr><th>Player</th><th>Age</th><th>OVR</th>${[0,1,2,3,4].map(y=>`<th class="right">${yr(y+1)}</th>`).join('')}<th>Status</th><th></th></tr></thead>
    <tbody>${ro.map(p=>`<tr><td class="click" data-player="${p.uid}">${p.name}${p.two_way?' <span class="badge">2W</span>':''}${p.rookie_scale?' <span class="badge">RC</span>':''}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td>
      ${[0,1,2,3,4].map(y=>`<td class="right">${cell(p,y)}</td>`).join('')}
      <td class="small">${(p.years_remaining||0)<=1 ? (p.rookie_scale ? 'Restricted FA after the season' : 'Free agent after the season') : `${p.years_remaining} years left`}</td>
      <td>${extensionEligible(p) ? `<button class="small primary" data-extopen="${p.uid}">Extend</button>` : ''}</td></tr>`).join('')}
    <tr style="border-top:2px solid var(--gm-border)"><td colspan="3"><b>Total (standard contracts)</b></td>${totals.map(t=>`<td class="right"><b>${t?fmtM(t):''}</b></td>`).join('')}<td colspan="2" class="small muted">Cap ${fmtM(CBA.CAP)} · Tax ${fmtM(CBA.TAX)}</td></tr>
    </tbody></table></div>
    <p class="tiny muted">PO is a player option, TO a team option. Later years follow each contract's real amounts where known.</p></div>`;
}

/* ---------- calendar ---------- */
let CAL_MONTH = null;
function renderCalendar(){
  const tk = STATE.userTeam;
  const games = STATE.schedule.filter(g=>g.home===tk || g.away===tk);
  const months = [];
  for(let m=0; m<7; m++){ const d = seasonStartDate(); d.setUTCDate(1); d.setUTCMonth(9+m); months.push(d); }
  if(CAL_MONTH===null){ const cur = dateForDay(Math.max(1, STATE.day+1)); CAL_MONTH = clamp((cur.getUTCFullYear()-months[0].getUTCFullYear())*12 + cur.getUTCMonth()-9, 0, 6); }
  const m0 = months[CAL_MONTH], y = m0.getUTCFullYear(), mo = m0.getUTCMonth();
  const first = new Date(Date.UTC(y, mo, 1)), days = new Date(Date.UTC(y, mo+1, 0)).getUTCDate();
  const byDate = {}; games.forEach(g=>{ const d = dateForDay(g.day); if(d.getUTCMonth()===mo && d.getUTCFullYear()===y) byDate[d.getUTCDate()] = g; });
  const cells = []; for(let i=0;i<first.getUTCDay();i++) cells.push('<div></div>');
  for(let d=1; d<=days; d++){
    const g = byDate[d];
    let inner = `<div class="tiny muted">${d}</div>`;
    if(g){ const home = g.home===tk, opp = home ? g.away : g.home;
      let res = '';
      if(g.played && g.result){ const us = home ? g.result.hScore : g.result.aScore, them = home ? g.result.aScore : g.result.hScore; res = `<div class="tiny"><b style="color:${us>them?'var(--gm-good)':'var(--gm-bad)'}">${us>them?'W':'L'}</b> ${us}-${them}</div>`; }
      inner += `<div class="flexrow" style="gap:4px">${teamCrest(opp,18)}<span class="small">${home?'vs':'@'} ${teamInfo(opp).abbr}</span></div>${res}`; }
    const isDeadline = (()=>{ const dd = dateForDay(TRADE_DEADLINE_DAY); return dd.getUTCMonth()===mo && dd.getUTCDate()===d; })();
    if(isDeadline) inner += `<div class="tiny" style="color:var(--accent)"><b>Trade deadline</b></div>`;
    cells.push(`<div style="border:1px solid var(--gm-border);min-height:64px;padding:4px;${g && g.home===tk ? 'background:var(--gm-panel2,rgba(0,0,0,.03))' : ''}">${inner}</div>`);
  }
  return `<div class="card"><div class="flexrow"><h3 style="margin:0">${first.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</h3><span class="spacer"></span>
    <button class="small" id="calPrev" ${CAL_MONTH===0?'disabled':''}>Previous</button> <button class="small" id="calNext" ${CAL_MONTH===6?'disabled':''}>Next</button></div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:10px">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>`<div class="tiny muted" style="text-align:center">${x}</div>`).join('')}${cells.join('')}</div>
    <p class="tiny muted">Shaded days are home games.</p></div>`;
}

/* ---------- free agency as a market: CPU teams bid, players choose ---------- */
function faScore(p, offer){
  const dem = faDemand(p, offer.team), m = STATE.faMarket;
  const money = offer.salary / Math.max(1, dem);
  if(money < 0.85 && !(m && m.day>=m.maxDays-1 && offer.salary>=minSalary(p.yos||0))) return -999;
  let s = Math.min(money, 1.35)*60;
  const want = p.age<=26 ? 4 : p.age<=30 ? 3 : p.age<=33 ? 2 : 1;
  s -= Math.abs(offer.years - want)*2;
  const ranks = STATE.teams.map(t=>({k:t.key, v:teamOverall(t.key).ovr})).sort((a,b)=>b.v-a.v).map(x=>x.k);
  const win = (29 - ranks.indexOf(offer.team))/29;
  s += win * (p.faPersona==='winner' ? 28 : 15);
  const better = rosterOf(offer.team).filter(x=>x.ovr>p.ovr && !x.two_way).length;
  s += better<5 ? 10 : better<8 ? 5 : -5;
  if(p.lastTeam===offer.team) s += p.faPersona==='loyal' ? 14 : 5;
  if(isHuman(offer.team)) s += gameDiff().faFit*0.6;
  p._faR ||= {}; if(p._faR[offer.team]==null) p._faR[offer.team] = Math.random()*6;
  return s + p._faR[offer.team];
}
function faOffers(uid){ const m = STATE.faMarket; return (m && m.offers[uid]) || []; }
function pendingOfferSum(tk, exceptUid){ const m = STATE.faMarket; if(!m) return 0; let s = 0; Object.entries(m.offers).forEach(([u,list])=>{ if(u===exceptUid) return; list.forEach(o=>{ if(o.team===tk && o.kind==='space') s += o.salary; }); }); return s; }
function offerRoute(tk, p, salary){
  const min = minSalary(p.yos||0), sal = teamSalaryTotal(tk);
  if(p.lastTeam===tk && p.bird && p.bird!=='none') return {kind:'bird', ok:true};
  if(salary <= capSpace(tk) - pendingOfferSum(tk, p.uid)) return {kind:'space', ok:true};
  const usedMle = (STATE.mleUsed||{})[tk];
  const mle = sal + salary < CBA.APRON1 ? CBA.NTMLE : CBA.TMLE;
  const mleBusy = STATE.faMarket && Object.entries(STATE.faMarket.offers).some(([u,l])=>u!==p.uid && l.some(o=>o.team===tk && o.kind==='mle'));
  if(!usedMle && !mleBusy && salary<=mle && sal + salary < CBA.APRON2) return {kind:'mle', ok:true};
  if(salary <= min*1.001) return {kind:'min', ok:true};
  return {kind:null, ok:false, why: usedMle ? 'Over the cap and your mid-level is used: only minimum deals.' : mleBusy ? 'Your mid-level is already offered to another player.' : `Over the cap: up to ${fmtM(mle)} with the mid-level, or a minimum deal.`};
}
function faStartMarket(){
  STATE.faMarket = {day:1, maxDays:8, offers:{}};
  cpuMakeOffers();
}
function cpuMakeOffers(){
  const m = STATE.faMarket; if(!m) return;
  const pool = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr).slice(0,140);
  const teams = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k)); shuffleArr(teams);
  teams.forEach(tk=>{
    const mine = Object.values(m.offers).flat().filter(o=>o.team===tk);
    if(mine.length>=3 || standardCount(tk) + mine.length >= 15) return;
    const counts = positionCounts(tk);
    const cands = pool.filter(p=>!faOffers(p.uid).some(o=>o.team===tk)).slice(0,60).filter(p=>{
      const d = faDemand(p, tk), r = offerRoute(tk, p, d); return r.ok && (r.kind!=='min' || d<=minSalary(p.yos||0)*1.001);
    });
    if(!cands.length) return;
    const pick = weightedChoice(cands.slice(0,12), p=>Math.pow(Math.max(p.ovr,1),1.6)*Math.exp(faFitScore(p,tk)/18)*Math.exp(positionNeedScore(counts,p.pos)/2));
    if(!pick) return;
    const d = faDemand(pick, tk), r = offerRoute(tk, pick, d);
    const pay = teamSalaryTotal(tk), bump = pay < CBA.FLOOR ? 1.15 : (CBA.CAP - pay) > CBA.CAP*0.25 ? 1.06 : 1;   // they'd pay the floor shortfall anyway
    // bidding war: a team that wants a player others already bid on tops the best offer, up to a quarter over his ask
    const rival = Math.max(0, ...faOffers(pick.uid).filter(o=>o.team!==tk).map(o=>o.salary));
    const top = Math.min(d*1.25, typeof maxSalaryFor==='function' ? maxSalaryFor(pick, tk) : Infinity);
    const salary = r.kind==='min' ? minSalary(pick.yos||0) : Math.round(Math.min(top, Math.max(d*bump*(0.95+Math.random()*0.15), rival ? rival*(1.02+Math.random()*0.06) : 0))/50000)*50000;
    const r2 = offerRoute(tk, pick, salary);
    if(!r2.ok) return;
    const maxY = typeof rules==='function' ? rules().maxYears : 5;   // 5 years only when re-signing with Bird rights
    const years = Math.min(pick.age<=26 ? randInt(3,5) : pick.age<=30 ? randInt(3,4) : pick.age<=33 ? randInt(2,3) : randInt(1,2), r2.kind==='bird' ? maxY : Math.min(4, maxY));
    (m.offers[pick.uid] ||= []).push({team:tk, salary, years, day:m.day, kind:r2.kind});
  });
}
function faResolveDay(final){
  const m = STATE.faMarket; if(!m) return;
  Object.keys(m.offers).forEach(uid=>{
    const p = STATE.players.find(x=>x.uid===uid);
    let list = (m.offers[uid]||[]).filter(o=>offerRoute(o.team, p, o.salary).ok && standardCount(o.team) < 15);
    m.offers[uid] = list;
    if(!p || p.team || !list.length){ delete m.offers[uid]; return; }
    const waited = m.day - Math.min(...list.map(o=>o.day));
    const star = ovr2k(p)>=85;
    const prob = final ? 1 : clamp(0.15 + 0.2*waited - (star?0.15:0), 0.05, 0.95);
    if(Math.random() > prob) return;
    const scored = list.map(o=>({o, s:faScore(p,o)})).filter(x=>x.s>-999).sort((a,b)=>b.s-a.s);
    if(!scored.length){ if(final) delete m.offers[uid]; return; }
    const win = scored[0].o;
    const userOffer = list.find(o=>o.team===STATE.userTeam);
    signFreeAgent(p, win.team, win.salary, win.years);
    if(win.kind==='mle' && p.team===win.team) (STATE.mleUsed ||= {})[win.team] = true;
    if(win.team===STATE.userTeam && p.team===STATE.userTeam) logNews(`${p.name} accepts your offer: ${win.years} year${win.years===1?'':'s'}, ${fmtM(win.salary)} a year.`);
    else if(userOffer && p.team && p.team!==STATE.userTeam) logNews(`${p.name} chose the ${teamName(win.team)} (${fmtM(win.salary)} a year) over your offer.`);
    delete m.offers[uid];
  });
}
function faNextDay(){
  const m = STATE.faMarket; if(!m) return;
  faResolveDay(false);
  m.day++;
  cpuMakeOffers();
  if(m.day>=m.maxDays){ faResolveDay(true); }
  saveGame(); render();
}
function faSimAll(){
  const m = STATE.faMarket; if(!m) return;
  const sheet = () => m.sheets && m.sheets.length;   // an offer sheet for your restricted free agent stops the sim
  let g = 0; while(m.day<m.maxDays && g++<20 && !sheet()){ faResolveDay(false); m.day++; cpuMakeOffers(); }
  if(!sheet()) faResolveDay(true);
  saveGame(); render();
}
let OFFER_UI = null;
function openOfferModal(uidv){
  const p = STATE.players.find(x=>x.uid===uidv); if(!p) return;
  const existing = faOffers(uidv).find(o=>o.team===STATE.userTeam);
  const dem = faDemand(p);
  OFFER_UI = {uid:uidv, salary: existing ? existing.salary : dem, years: existing ? existing.years : (p.age<=26?4:p.age<=30?3:p.age<=33?2:1)};
  if(!existing && !offerRoute(STATE.userTeam, p, dem).ok){   // start at the most you can legally offer
    const sal = teamSalaryTotal(STATE.userTeam), space = Math.max(0, capSpace(STATE.userTeam) - pendingOfferSum(STATE.userTeam, p.uid));
    const mle = (STATE.mleUsed||{})[STATE.userTeam] ? 0 : (sal + CBA.NTMLE < CBA.APRON1 ? CBA.NTMLE : CBA.TMLE);
    OFFER_UI.salary = Math.max(minSalary(p.yos||0), Math.floor(Math.max(space, mle)/250000)*250000);
  }
  showOfferModal();
}
function interestLabel(p){
  const others = faOffers(p.uid).filter(o=>o.team!==STATE.userTeam);
  const mine = {team:STATE.userTeam, salary:OFFER_UI.salary, years:OFFER_UI.years};
  if(!offerRoute(STATE.userTeam, p, OFFER_UI.salary).ok) return {label:"You can't offer this much", color:'var(--gm-bad)'};
  const ms = faScore(p, mine);
  if(ms<=-999) return {label:'Not interested at that price', color:'var(--gm-bad)'};
  const best = Math.max(-1, ...others.map(o=>faScore(p,o)));
  const gap = ms - best;
  if(!others.length) return {label: ms>=60 ? 'Leaning your way' : 'Interested', color:'var(--gm-good)'};
  if(gap>=6) return {label:'Leaning your way', color:'var(--gm-good)'};
  if(gap>=-4) return {label:'In the running', color:'inherit'};
  return {label:'Long shot', color:'var(--gm-bad)'};
}
function offerRouteText(r){ return r.ok ? ({bird:'Re-signing with Bird rights (can go over the cap).', space:'Uses cap space.', mle:'Uses your mid-level exception.', min:'Minimum contract.'})[r.kind] : r.why; }
function showOfferModal(){
  const p = STATE.players.find(x=>x.uid===OFFER_UI.uid), dem = faDemand(p), min = minSalary(p.yos||0);
  const maxSal = typeof maxSalaryFor==='function' ? maxSalaryFor(p, STATE.userTeam) : Math.round(CBA.CAP*(p.yos>=10?0.35:p.yos>=7?0.30:0.25)/50000)*50000;
  OFFER_UI.salary = clamp(OFFER_UI.salary, min, maxSal);
  const others = faOffers(p.uid).filter(o=>o.team!==STATE.userTeam);
  const route = offerRoute(STATE.userTeam, p, OFFER_UI.salary), il = interestLabel(p);
  const existing = faOffers(p.uid).find(o=>o.team===STATE.userTeam);
  STATE.flowEvent = {phase:STATE.phase, offerUid:p.uid, title:`Offer ${p.name}`, body:`${p.pos} · Age ${p.age} · OVR ${ovr2k(p)} · ${FA_PERSONA_LABEL[p.faPersona]||''}<br>
    Asking about <b>${fmtM(dem)}</b> a year. ${others.length ? `<b>${others.length}</b> other team${others.length===1?' has':'s have'} made offers.` : 'No other offers yet.'}
    <span style="display:block;margin:12px 0 4px"><label class="small">Salary per year: <b id="offSalTxt">${fmtM(OFFER_UI.salary)}</b><br>
      <input type="range" id="offSal" min="${min}" max="${maxSal}" step="250000" value="${OFFER_UI.salary}" style="width:100%;accent-color:#D71920" aria-label="Salary per year"></label></span>
    <label class="small">Years: <select id="offYears">${[1,2,3,4,5].map(y=>`<option ${y===OFFER_UI.years?'selected':''}>${y}</option>`).join('')}</select></label>
    <span style="display:block;margin-top:10px" class="small">His read: <b style="color:${il.color}" id="offInterest">${il.label}</b><br>
      <span class="tiny muted" id="offRoute">${offerRouteText(route)}</span></span>
    <span class="tiny muted" style="display:block;margin-top:8px">Players weigh money, years, how good your team is, their role and loyalty. Each day some players decide. Stars take longer.</span>`,
    buttons:[{label: existing ? 'Update offer' : 'Make offer', custom:()=>{
        const r = offerRoute(STATE.userTeam, p, OFFER_UI.salary);
        if(!r.ok){ showOfferModal(); showToast(r.why); return; }
        const mineCount = Object.values(STATE.faMarket.offers).flat().filter(o=>o.team===STATE.userTeam).length - (existing?1:0);
        if(standardCount(STATE.userTeam) + mineCount >= 15){ showToast('Your roster plus open offers would pass 15. Waive someone or pull an offer first.'); return; }
        const list = (STATE.faMarket.offers[p.uid] ||= []).filter(o=>o.team!==STATE.userTeam);
        list.push({team:STATE.userTeam, salary:OFFER_UI.salary, years:OFFER_UI.years, day:STATE.faMarket.day, kind:r.kind});
        STATE.faMarket.offers[p.uid] = list; saveGame(); showToast(`Offer sent to ${p.name}. He'll decide in the coming days.`);
      }},
      ...(existing ? [{label:'Withdraw offer', custom:()=>{ STATE.faMarket.offers[p.uid] = faOffers(p.uid).filter(o=>o.team!==STATE.userTeam); saveGame(); render(); }}] : []),
      {label:'Cancel'}]};
  render();
}
function bindOfferModal(){
  const e = STATE && STATE.flowEvent; if(!e || !e.offerUid || !OFFER_UI || OFFER_UI.uid!==e.offerUid) return;
  const p = STATE.players.find(x=>x.uid===OFFER_UI.uid);
  const upd = ()=>{ const t = document.getElementById('offSalTxt'); if(t) t.textContent = fmtM(OFFER_UI.salary);
    const i = interestLabel(p), el = document.getElementById('offInterest'); if(el){ el.textContent = i.label; el.style.color = i.color; }
    const rt = document.getElementById('offRoute'); if(rt) rt.textContent = offerRouteText(offerRoute(STATE.userTeam, p, OFFER_UI.salary)); };
  const sl = document.getElementById('offSal'); if(sl){ sl.value = OFFER_UI.salary; sl.oninput = ev=>{ OFFER_UI.salary = +ev.target.value; upd(); }; }
  const ys = document.getElementById('offYears'); if(ys){ ys.value = OFFER_UI.years; ys.onchange = ev=>{ OFFER_UI.years = +ev.target.value; upd(); }; }
  upd();
}
const __renderFA1 = window.renderFreeAgency;
window.renderFreeAgency = function(){
  if(STATE.phase!=='freeagency' || !STATE.faMarket) return __renderFA1();
  const m = STATE.faMarket, tk = STATE.userTeam;
  const fas = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr).slice(0,120);
  const myOffers = Object.entries(m.offers).filter(([u,l])=>l.some(o=>o.team===tk));
  return `<div class="card"><div class="flexrow"><h3 style="margin:0">Free Agency · Day ${m.day} of ${m.maxDays}</h3><span class="spacer"></span>
      <span class="muted small">Roster ${standardCount(tk)}/15 · Cap space ${fmtM0(Math.max(0, capSpace(tk)))} · ${(STATE.mleUsed||{})[tk]?'Mid-level used':'Mid-level available'}</span></div>
    <p class="tiny muted">Make offers, then advance the day. CPU teams bid too, and each day some players pick the offer they like best: money, years, team quality, role and loyalty all count. Your own free agents can be re-signed over the cap with Bird rights.</p>
    ${myOffers.length ? `<p class="small"><b>Your offers:</b> ${myOffers.map(([u,l])=>{ const p = STATE.players.find(x=>x.uid===u); const o = l.find(x=>x.team===tk); return `<span class="click" data-offer="${u}">${esc(p.name)} (${fmtM(o.salary)} x ${o.years})</span>`; }).join(' · ')}</p>` : ''}
    <div class="tablewrap"><table>
      <thead><tr><th>Player</th><th>Pos</th><th>Age</th><th>OVR</th><th>POT</th><th class="right">Asking</th><th class="center">Offers</th><th>Your offer</th><th></th></tr></thead>
      <tbody>${fas.map(p=>{ const offs = faOffers(p.uid), mine = offs.find(o=>o.team===tk);
        return `<tr><td class="click" data-player="${p.uid}">${playerAvatar(p,20)} ${p.name}${p.lastTeam===tk?' <span class="badge">Yours</span>':''}</td><td>${p.pos}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td><td>${p.age<27?pot2k(p):''}</td>
          <td class="right">${fmtM(faDemand(p))}</td><td class="center">${offs.length||''}</td><td class="small">${mine ? `${fmtM(mine.salary)} x ${mine.years}` : ''}</td>
          <td class="right"><button class="small ${mine?'':'primary'}" data-offer="${p.uid}">${mine?'Edit':'Offer'}</button></td></tr>`; }).join('')}</tbody>
    </table></div></div>`;
};

/* ---------- mentorship ---------- */
function mentorOptions(p){
  return rosterOf(STATE.userTeam).filter(m=>m.uid!==p.uid && m.age>=29 && ovr2k(m)>=78 && (!m.mentee || m.mentee===p.uid)).sort((a,b)=>ovr2k(b)-ovr2k(a));
}
function mentorBonus(p){
  if(!p.mentor) return 0;
  const m = STATE.players.find(x=>x.uid===p.mentor);
  if(!m || m.team!==p.team || m.retired){ p.mentor = null; if(m && m.mentee===p.uid) m.mentee = null; return 0; }
  return ovr2k(m)>=88 ? 1.5 : 1.0;
}

/* ---------- badges: the scouting tags in 2K's tiers ---------- */
const BADGE_TIER = {Notable:'Bronze', Strong:'Silver', Elite:'Gold', Signature:'Hall of Fame'};
const BADGE_COLOR = {Bronze:'#8C5A2B', Silver:'#7D8288', Gold:'#B8860B', 'Hall of Fame':'#6A2C8E'};
function badgesCard(p){
  const tags = playerScoutingTags(p); if(!tags.length) return '';
  return `<div class="card"><h3>Badges</h3><div class="flexrow" style="flex-wrap:wrap;gap:6px">${tags.map(t=>{ const tier = BADGE_TIER[t.tier]||t.tier;
    return `<span class="badge" title="${esc(t.category)}" style="border-color:${BADGE_COLOR[tier]};color:${BADGE_COLOR[tier]}">${esc(t.label)} · <b>${tier}</b></span>`; }).join('')}</div>
    <p class="tiny muted">Badges come from a player's ratings and move with them as he develops or ages.</p></div>`;
}
function profileExtras(p){
  let html = '';
  if(p.real2627 && p.real2627.mpg && !p.isProspect){
    const r = p.real2627;
    html += `<div class="card"><h3>Real 2026-27 so far</h3><div class="tablewrap"><table><thead><tr><th>Team</th><th class="right">GP</th><th class="right">MIN</th><th class="right">PTS</th><th class="right">REB</th><th class="right">AST</th></tr></thead>
      <tbody><tr><td>${p.t0?teamInfo(p.t0).abbr:'-'}</td><td class="right">${r.gp}</td><td class="right">${r.mpg.toFixed(1)}</td><td class="right">${(r.pts36*r.mpg/36).toFixed(1)}</td><td class="right">${(r.reb36*r.mpg/36).toFixed(1)}</td><td class="right">${(r.ast36*r.mpg/36).toFixed(1)}</td></tr></tbody></table></div>
      <p class="tiny muted">ESPN, through Dec. 19, 2026. The sim's season starts from opening night.</p></div>`;
  }
  if(p.team===STATE.userTeam && !p.retired){
    let mentorHtml = '';
    if(p.age<=24){
      const opts = mentorOptions(p);
      const cur = p.mentor ? STATE.players.find(x=>x.uid===p.mentor) : null;
      mentorHtml = `<p><b>Mentor:</b> <select id="mentorSel" aria-label="Mentor"><option value="">None</option>${opts.map(m=>`<option value="${m.uid}" ${cur&&cur.uid===m.uid?'selected':''}>${esc(m.name)} (${ovr2k(m)}, age ${m.age})</option>`).join('')}</select>
        <span class="tiny muted">A veteran mentor (29+, 78+ OVR) adds about 1 point of growth a year (1.5 from an 88+).</span></p>`;
    } else if(p.mentee){
      const y = STATE.players.find(x=>x.uid===p.mentee);
      if(y && y.team===p.team) mentorHtml = `<p><b>Mentoring:</b> <span class="click" data-player="${y.uid}">${esc(y.name)}</span></p>`;
    }
    const why = (p.moraleWhy||[]).length ? `<p class="small"><b>Mood:</b> ${p.moraleWhy.map(esc).join(' · ')}</p>` : '';
    if(mentorHtml || why) html = `<div class="card">${why}${mentorHtml}</div>` + html;
  } else if(p.team && (p.moraleWhy||[]).length){
    html = `<div class="card"><p class="small"><b>Mood:</b> ${p.moraleWhy.map(esc).join(' · ')}</p></div>` + html;
  }
  return html + badgesCard(p);
}

/* ---------- render hooks ---------- */
const __renderPage1 = window.renderPage;
window.renderPage = function(){
  if(!VIEWPLAYER && !VIEWBOX){
    if(NAV==='gameplan') return renderGameplan();
    if(NAV==='contracts') return renderContracts();
    if(NAV==='calendar') return renderCalendar();
  }
  return __renderPage1();
};
function afterRender2(){
  const bind = (id, fn)=>{ const e = document.getElementById(id); if(e) e.onclick = fn; };
  const gate = fn => ()=>{ if(userRosterShort()){ rosterShortNotice(); return; } fn(); };
  bind('btnPlayNext', gate(playNextGame));
  bind('btnPlayoffGame', playoffNextGame);
  bind('btnDraftNext', draftNextPick);
  bind('btnFADay', faNextDay);
  bind('btnFASimAll', faSimAll);
  const endFA = document.getElementById('btnEndFA');
  if(endFA){ const orig = endFA.onclick; endFA.onclick = ()=>{ if(STATE.faMarket){ faSimAll(); cpuFreeAgencyPass(); STATE.faMarket = null; } if(orig) orig(); }; }
  document.querySelectorAll('[data-offer]').forEach(b=>b.onclick=()=>openOfferModal(b.dataset.offer));
  bindOfferModal();
  // back button in the top bar
  const top = document.querySelector('.main .topbar');
  if(top && HIST.length && !document.getElementById('btnBackFromProfile') && !document.getElementById('btnBackFromBox')){ const b = document.createElement('button'); b.className = 'small'; b.textContent = '← Back'; b.id = 'btnHistBack'; b.style.marginBottom = '8px'; b.onclick = goBack; top.parentNode.insertBefore(b, top); }
  ['btnBackFromProfile','btnBackFromBox'].forEach(id=>{ const pb = document.getElementById(id); if(pb){ const orig = pb.onclick; pb.onclick = ()=>{ if(HIST.length) goBack(); else if(orig) orig(); }; } });
  // player links inside trade rows open the profile without ticking the box
  document.querySelectorAll('.plink[data-player]').forEach(a=>a.onclick = e=>{ e.preventDefault(); e.stopPropagation(); VIEWPLAYER = a.dataset.player; render(); });
  // profile extras
  if(VIEWPLAYER){
    const p = findPlayerAnywhere(VIEWPLAYER);
    const cards = [...document.querySelectorAll('.main .card')];
    const anchor = cards.find(c=>{ const h = c.querySelector('h3'); return h && /attributes/i.test(h.textContent); }) || cards.find(c=>c.querySelector('#btnBackFromProfile')) || cards[cards.length-1];
    if(p && anchor){ anchor.insertAdjacentHTML('afterend', profileExtras(p));
      const ms = document.getElementById('mentorSel');
      if(ms) ms.onchange = e=>{ const old = p.mentor ? STATE.players.find(x=>x.uid===p.mentor) : null; if(old) old.mentee = null;
        p.mentor = e.target.value || null; if(p.mentor){ const m = STATE.players.find(x=>x.uid===p.mentor); m.mentee = p.uid; logNews(`${m.name} will mentor ${p.name}.`); } saveGame(); render(); };
      document.querySelectorAll('.main [data-player]').forEach(elx=>{ if(!elx.onclick) elx.onclick = ()=>{ VIEWPLAYER = elx.dataset.player; render(); }; });
    }
  }
  // gameplan controls
  if(NAV==='gameplan' && !VIEWPLAYER){
    const gp = gameplanFor(STATE.userTeam);
    bind('gpToggle', ()=>{ gp.on = !gp.on; if(gp.on && !Object.keys(gp.min).length) gp.min = suggestedMinutes(STATE.userTeam); saveGame(); render(); });
    bind('gpSuggest', ()=>{ gp.min = suggestedMinutes(STATE.userTeam); saveGame(); render(); });
    bind('gpDepth', ()=>{ NAV = 'roster'; render(); });
    document.querySelectorAll('[data-gpmin]').forEach(r=>{ r.oninput = e=>{ gp.min[r.dataset.gpmin] = +e.target.value; const v = document.querySelector(`[data-gpval="${r.dataset.gpmin}"]`); if(v) v.textContent = e.target.value; };
      r.onchange = ()=>{ saveGame(); render(); }; });
  }
  if(NAV==='calendar' && !VIEWPLAYER){ bind('calPrev', ()=>{ CAL_MONTH = Math.max(0, CAL_MONTH-1); render(); }); bind('calNext', ()=>{ CAL_MONTH = Math.min(6, CAL_MONTH+1); render(); }); }
  // dashboard: contract decisions waiting
  if(NAV==='dashboard' && !VIEWPLAYER && !VIEWBOX){
    const ext = rosterOf(STATE.userTeam).filter(p=>extensionEligible(p));
    const tb = document.querySelector('.main .topbar');
    if(ext.length && tb) tb.insertAdjacentHTML('afterend', `<div class="card" style="border-left:4px solid var(--accent)"><b>Contract decisions:</b> ${ext.length} player${ext.length===1?' is':'s are'} eligible for an extension. <button class="small" data-nav2="contracts">Open Contracts</button></div>`);
    document.querySelectorAll('[data-nav2]').forEach(b=>b.onclick=()=>{ NAV = b.dataset.nav2; render(); });
  }
  document.querySelectorAll('[data-extopen]').forEach(b=>b.onclick=()=>openExtendModal(b.dataset.extopen));
}

/* free agency opens as a market */
const __beginFA0 = window.beginFreeAgency;
window.beginFreeAgency = function(){ const r = __beginFA0.apply(this, arguments); faStartMarket(); return r; };

/* CPU rosters: 13 to 15 standard contracts, like the CBA asks */
function enforceCpuRosters(){
  STATE.teams.forEach(t=>{
    const tk = t.key; if(isHuman(tk)) return;
    let g = 0;
    while(standardCount(tk) > 15 && g++ < 6){
      const cut = rosterOf(tk).filter(p=>!p.two_way).sort((a,b)=>(a.ovr - b.ovr) || (a.salary - b.salary))[0];
      if(!cut) break; waivePlayer(cut, 100, false);
    }
    g = 0;
    while(standardCount(tk) < 14 && g++ < 6){
      const pick = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr)[randInt(0,2)];
      if(!pick) break; signFreeAgent(pick, tk, minSalary(pick.yos||0), 1);
    }
  });
}
const __rollover0 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ enforceCpuRosters(); const r = __rollover0.apply(this, arguments); enforceCpuRosters(); return r; };
const __simDay2 = window.simulateDay;
window.simulateDay = function(){ const r = __simDay2.apply(this, arguments); if(STATE && STATE.phase==='regular' && STATE.day % 7 === 0) enforceCpuRosters(); return r; };
