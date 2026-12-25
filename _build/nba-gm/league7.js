/* ============================== LEAGUE LAYER 7 (Dec 24, 2026) ==============================
   - Two-way contracts: 50 NBA games a season, no playoffs, convert to a standard deal, sign young
     free agents to two-way deals. G League assignments for young players, which helps them develop.
   - Live game view: watch your game unfold as a play-by-play replay of the real box score.
   - Game highs and league single-game records.
   - Trade history page, and Compare Players. */
window.AFTER_RENDER_HOOKS = window.AFTER_RENDER_HOOKS || [];
const TWO_WAY_GAMES = 50, TWO_WAY_SAL = 678882;

/* ---------- availability in games ---------- */
let SIM_FILTER = false;
function unavailable(p){
  if(p.gleague) return true;
  if(p.two_way && STATE.phase==='playoffs') return true;
  if(p.two_way && STATE.phase==='regular' && (p.seasonStats ? p.seasonStats.g : 0) >= TWO_WAY_GAMES) return true;
  return false;
}
const __ero7 = window.effectiveRosterOrder;
window.effectiveRosterOrder = function(tk, roster){ const r = __ero7.apply(this, arguments); return SIM_FILTER ? r.filter(p=>!unavailable(p)) : r; };
const __simGame7 = window.simulateGame;
window.simulateGame = function(){ SIM_FILTER = true; try{ return __simGame7.apply(this, arguments); } finally { SIM_FILTER = false; } };
const __simDay7 = window.simulateDay;
window.simulateDay = function(){
  const r = __simDay7.apply(this, arguments);
  if(STATE && STATE.phase==='regular') STATE.players.forEach(p=>{ if(p.team && (p.gleague || p.two_way)) p.glDays = (p.glDays||0) + 1; });
  return r;
};
const __offOvr7 = window.offseasonOvrChange;
window.offseasonOvrChange = function(p){
  let d = __offOvr7.apply(this, arguments);
  if(p.age<=23 && (p.glDays||0)>=20) d += rnd(Math.min(p.glDays/60, 1.2));   // real reps in the G League help young players
  return d;
};
const __roll7 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ const r = __roll7.apply(this, arguments); STATE.players.forEach(p=>{ delete p.glDays; delete p.gleague; }); return r; };
function twoWayCount(tk){ return rosterOf(tk).filter(p=>p.two_way).length; }
function convertTwoWay(p){
  if(standardCount(p.team) >= 15){ showToast('Your roster has 15 standard contracts. Open a spot first.'); return; }
  p.two_way = false; p.salary = minSalary(p.yos||0); p.years_remaining = Math.max(1, p.years_remaining||1); delete p.gleague;
  logNews(`You converted ${p.name} to a standard contract.`); saveGame(); render();
}
function signTwoWay(p){
  const tk = STATE.userTeam;
  if(twoWayCount(tk) >= 3){ showToast('You already have 3 two-way players.'); return; }
  if((p.yos||0) > 3){ showToast('Two-way deals are for players with 3 or fewer seasons.'); return; }
  if(faDemand(p) > minSalary(p.yos||0)*1.1){ showToast(`${p.name} wants a standard contract.`); return; }
  signFreeAgent(p, tk, TWO_WAY_SAL, 1); p.two_way = true;
  logNews(`You signed ${p.name} to a two-way contract.`); saveGame(); render();
}
function toggleGLeague(p){
  if(STATE.phase!=='regular'){ showToast('G League assignments are during the regular season.'); return; }
  p.gleague = !p.gleague; logNews(p.gleague ? `You sent ${p.name} to the G League.` : `You recalled ${p.name} from the G League.`); saveGame(); render();
}
function devCard(){
  const tk = STATE.userTeam, ro = rosterOf(tk);
  const tw = ro.filter(p=>p.two_way), gl = ro.filter(p=>p.gleague && !p.two_way), young = ro.filter(p=>!p.two_way && !p.gleague && p.age<=24);
  return `<div class="card"><h3 style="margin-top:0">Two-way and G League</h3>
    <p class="small">Two-way players can play ${TWO_WAY_GAMES} NBA games and can't play in the playoffs. Convert one to a standard deal to lift that. Young players sent to the G League skip NBA games and grow faster for it.</p>
    <div class="tablewrap"><table><thead><tr><th>Player</th><th>Age</th><th>OVR</th><th>Status</th><th></th></tr></thead><tbody>
    ${tw.map(p=>`<tr><td class="click" data-player="${p.uid}">${esc(p.name)}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td><td class="small">Two-way: ${(p.seasonStats||{}).g||0}/${TWO_WAY_GAMES} games${p.gleague?' · in G League':''}</td>
      <td class="right"><button class="small" data-convert="${p.uid}">Convert</button> <button class="small" data-gl="${p.uid}">${p.gleague?'Recall':'G League'}</button></td></tr>`).join('')}
    ${gl.concat(young).map(p=>`<tr><td class="click" data-player="${p.uid}">${esc(p.name)}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td><td class="small">${p.gleague?`In the G League (${p.glDays||0} days)`:'With the team'}</td>
      <td class="right"><button class="small" data-gl="${p.uid}">${p.gleague?'Recall':'Send to G League'}</button></td></tr>`).join('')}
    </tbody></table></div><p class="tiny muted">Two-way slots used: ${tw.length} of 3.</p></div>`;
}

/* ---------- game highs and records ---------- */
function trackHigh(p, line){
  const s = p.seasonStats;
  ['pts','reb','ast'].forEach(k=>{ const hk = 'hi' + k[0].toUpperCase() + k.slice(1); if((line[k]||0) > (s[hk]||0)) s[hk] = line[k]; });
  const ch = p.careerHigh ||= {};
  ['pts','reb','ast'].forEach(k=>{ if((line[k]||0) > ((ch[k]||{}).v||0)) ch[k] = {v:line[k], season:STATE.seasonLabel, team:p.team}; });
  const rec = STATE.records ||= {};
  ['pts','reb','ast','fg3'].forEach(k=>{ if((line[k]||0) > ((rec[k]||{}).v||0)) rec[k] = {v:line[k], uid:p.uid, name:p.name, team:p.team, season:STATE.seasonLabel}; });
}
function recordsCard(){
  const rec = STATE.records||{}, lab = {pts:'Points', reb:'Rebounds', ast:'Assists', fg3:'Threes made'};
  const hi = k => STATE.players.filter(p=>p.seasonStats && p.seasonStats['hi'+k]).sort((a,b)=>b.seasonStats['hi'+k]-a.seasonStats['hi'+k]).slice(0,5);
  return `<div class="grid cols-2"><div class="card"><h3 style="margin-top:0">Season highs (single game)</h3>
      ${['Pts','Reb','Ast'].map(k=>`<div class="small"><b>${k==='Pts'?'Points':k==='Reb'?'Rebounds':'Assists'}:</b> ${hi(k).map(p=>`<span class="click" data-player="${p.uid}">${esc(p.name)}</span> ${p.seasonStats['hi'+k]}`).join(', ') || '-'}</div>`).join('')}</div>
    <div class="card"><h3 style="margin-top:0">League records in this league</h3>${Object.keys(lab).map(k=>rec[k]?`<div class="small"><b>${lab[k]}:</b> ${rec[k].v} by <span class="click" data-player="${rec[k].uid}">${esc(rec[k].name)}</span> (${teamInfo(rec[k].team)?teamInfo(rec[k].team).abbr:''}, ${rec[k].season})</div>`:'').join('') || '<p class="small muted">Records start with the first game.</p>'}</div></div>`;
}

/* ---------- live game view ---------- */
let LIVE = null;
function buildPBP(g){
  const ev = [];
  const side = (box, team) => box.filter(l=>!l.dnp && l.min>0).forEach(l=>{
    const make = (pts, n) => { for(let i=0;i<n;i++) ev.push({team, pts, uid:l.uid, name:l.name, kind:pts===3?'3':'2'}); };
    make(3, l.fg3); make(2, l.fg - l.fg3);
    for(let i=0;i<l.ft;i++) ev.push({team, pts:1, uid:l.uid, name:l.name, kind:'ft'});
    for(let i=0;i<Math.max(0, l.fga - l.fg);i++) ev.push({team, pts:0, uid:l.uid, name:l.name, kind:'miss'});
  });
  side(g.hBox, g.home); side(g.aBox, g.away);
  ev.forEach(e=>e.t = Math.random()*2880);
  ev.sort((a,b)=>a.t-b.t);
  // free throws come in pairs at the same moment
  for(let i=1;i<ev.length;i++) if(ev[i].kind==='ft' && ev[i-1].kind==='ft' && ev[i].uid===ev[i-1].uid) ev[i].t = ev[i-1].t;
  const assisters = (box, team) => box.filter(l=>!l.dnp && l.ast>0);
  let h = 0, a = 0;
  ev.forEach(e=>{
    if(e.team===g.home) h += e.pts; else a += e.pts;
    e.h = h; e.a = a; e.q = Math.min(4, Math.floor(e.t/720)+1);
    if(e.pts>=2 && Math.random()<0.6){ const pool = assisters(e.team===g.home?g.hBox:g.aBox).filter(l=>l.uid!==e.uid); if(pool.length) e.ast = weightedChoice(pool, l=>l.ast).name; }
    if(e.kind==='miss' && Math.random()<0.75){ const box = Math.random()<0.73 ? (e.team===g.home?g.aBox:g.hBox) : (e.team===g.home?g.hBox:g.aBox); const pool = box.filter(l=>!l.dnp && l.reb>0); if(pool.length) e.reb = weightedChoice(pool, l=>l.reb).name; }
  });
  return ev;
}
function clockLabel(t){ const left = 720 - (t % 720); const m = Math.floor(left/60), s = Math.floor(left%60); return `${m}:${String(s).padStart(2,'0')}`; }
function startLive(g){
  if(LIVE && LIVE.timer) clearInterval(LIVE.timer);
  LIVE = {g, ev:buildPBP(g), idx:0, speed:1, timer:null};
  NAV = 'live'; VIEWPLAYER = null; VIEWBOX = null; render();
  setLiveSpeed(1);
}
function setLiveSpeed(s){
  if(!LIVE) return; LIVE.speed = s;
  if(LIVE.timer) clearInterval(LIVE.timer);
  if(s===0){ LIVE.idx = LIVE.ev.length; renderLiveInPlace(); return; }
  LIVE.timer = setInterval(()=>{ if(!LIVE || NAV!=='live'){ clearInterval(LIVE && LIVE.timer); return; } LIVE.idx = Math.min(LIVE.ev.length, LIVE.idx + s); renderLiveInPlace(); if(LIVE.idx>=LIVE.ev.length) clearInterval(LIVE.timer); }, 400);
}
function renderLiveInPlace(){ const el = document.getElementById('liveWrap'); if(el) el.outerHTML = liveInner(); bindLive(); }
function liveInner(){
  const L = LIVE, g = L.g, shown = L.ev.slice(0, L.idx), last = shown[shown.length-1] || {h:0, a:0, q:1, t:0};
  const done = L.idx >= L.ev.length;
  const qs = [1,2,3,4].map(q=>{ const inQ = shown.filter(e=>e.q===q); const prev = shown.filter(e=>e.q<q).slice(-1)[0] || {h:0,a:0}; const end = inQ.slice(-1)[0]; return end ? [end.h-prev.h, end.a-prev.a] : ['','']; });
  const line = e => {
    const who = `<b>${esc(e.name)}</b>`, tm = teamInfo(e.team).abbr;
    const txt = e.kind==='3' ? `${who} hits a three` : e.kind==='2' ? `${who} scores` : e.kind==='ft' ? `${who} makes a free throw` : `${who} misses${e.reb?`, rebound ${esc(e.reb)}`:''}`;
    return `<div class="logline small"><span class="mono muted">Q${e.q} ${clockLabel(e.t)}</span> ${teamCrest(e.team,14)} ${tm}: ${txt}${e.ast?` (assist ${esc(e.ast)})`:''} <span class="mono">${e.pts?`${teamInfo(g.away).abbr} ${e.a} - ${e.h} ${teamInfo(g.home).abbr}`:''}</span></div>`;
  };
  return `<div id="liveWrap"><div class="card"><div class="flexrow" style="gap:18px;align-items:center;justify-content:center">
      <div style="text-align:center">${teamCrest(g.away,40)}<div><b>${teamInfo(g.away).abbr}</b></div></div>
      <div style="font-size:2.4em;font-weight:700" class="mono">${last.a} - ${last.h}</div>
      <div style="text-align:center">${teamCrest(g.home,40)}<div><b>${teamInfo(g.home).abbr}</b></div></div></div>
      <p style="text-align:center" class="small">${done ? '<b>Final</b>' : `Q${last.q} · ${clockLabel(last.t)}`}</p>
      <div class="tablewrap"><table style="max-width:420px;margin:0 auto"><thead><tr><th></th><th class="num">Q1</th><th class="num">Q2</th><th class="num">Q3</th><th class="num">Q4</th><th class="num">T</th></tr></thead>
        <tbody><tr><td>${teamInfo(g.away).abbr}</td>${qs.map(q=>`<td class="num">${q[1]}</td>`).join('')}<td class="num"><b>${last.a}</b></td></tr><tr><td>${teamInfo(g.home).abbr}</td>${qs.map(q=>`<td class="num">${q[0]}</td>`).join('')}<td class="num"><b>${last.h}</b></td></tr></tbody></table></div>
      <div class="flexrow" style="gap:6px;justify-content:center;margin-top:8px">${done ? `<button class="primary" id="liveBox">Box score</button> <button id="liveDone">Back to dashboard</button>` : `<button class="small ${L.speed===1?'primary':''}" data-lspeed="1">Normal</button><button class="small ${L.speed===4?'primary':''}" data-lspeed="4">Fast</button><button class="small" data-lspeed="0">Skip to final</button>`}</div></div>
    <div class="card"><h3 style="margin-top:0">Play-by-play</h3>${shown.slice(-40).reverse().map(line).join('') || '<p class="muted small">Tip-off.</p>'}</div></div>`;
}
function renderLive(){
  if(!LIVE){ const g = (STATE.userBoxScores||[]).slice(-1)[0]; if(!g) return `<div class="card"><h3>Live game</h3><p>Play a game first.</p></div>`; LIVE = {g, ev:buildPBP(g), idx:buildPBP(g).length, speed:0}; }
  return liveInner();
}
function bindLive(){
  document.querySelectorAll('[data-lspeed]').forEach(b=>b.onclick=()=>setLiveSpeed(+b.dataset.lspeed));
  const bx = document.getElementById('liveBox'); if(bx) bx.onclick = ()=>{ const g = LIVE.g; VIEWBOX = Object.assign({label:`${teamInfo(g.away).abbr} at ${teamInfo(g.home).abbr}`}, g); render(); };
  const dn = document.getElementById('liveDone'); if(dn) dn.onclick = ()=>{ NAV = 'dashboard'; render(); };
}
function watchNextGame(){
  const n = (STATE.userBoxScores||[]).length;
  playNextGame();
  const g = (STATE.userBoxScores||[]).slice(-1)[0];
  if((STATE.userBoxScores||[]).length > n && g) startLive(g);
}

/* ---------- trade history ---------- */
function logTrade(sides){
  (STATE.tradeLog ||= []).unshift({id:uid(), season:STATE.seasonLabel, day:STATE.phase==='regular'?STATE.day:null, phase:STATE.phase, sides});
  STATE.tradeLog = STATE.tradeLog.slice(0, 300);
}
function assetRec(x){ return x.uid && x.name && x.pos ? {kind:'p', uid:x.uid, name:x.name, ovr:ovr2k(x), age:x.age} : {kind:'k', label:`${2026+STATE.seasonYear+x.year-1} R${x.round} (${teamInfo(x.from).abbr})`, id:x.id}; }
const __exec7 = window.executeTrade;
window.executeTrade = function(teamA, teamB, sendFromA, sendFromB, picksFromA, picksFromB){
  const sides = {[teamA]:{got:[...(sendFromB||[]), ...(picksFromB||[])].map(assetRec)}, [teamB]:{got:[...(sendFromA||[]), ...(picksFromA||[])].map(assetRec)}};
  const r = __exec7.apply(this, arguments);
  logTrade(sides);
  return r;
};
const __t3exec7 = window.t3Execute;
window.t3Execute = function(){
  const before = STATE.tradeVersion, A = t3Assets(), sides = {};
  TRADE3.teams.forEach(tk=>sides[tk] = {got: A.filter(a=>a.to===tk).map(a=>assetRec(a.p || a.pk))});
  const r = __t3exec7.apply(this, arguments);
  if(STATE.tradeVersion !== before) logTrade(sides);
  return r;
};
function sinceValue(rec, tk){
  if(rec.kind!=='p') { const pk = STATE.players.find(p=>p.draftedVia===rec.id); return pk ? playerTradeValue(pk) : 0; }
  const p = findPlayerAnywhere(rec.uid); if(!p) return 0;
  return playerTradeValue(p) * (p.team===tk ? 1 : 0.6);
}
function renderTradeLog(){
  const log = STATE.tradeLog || [];
  const mine = TRADELOG_MINE;
  const list = log.filter(t=>!mine || Object.keys(t.sides).includes(STATE.userTeam));
  return `<div class="card"><div class="flexrow"><h3 style="margin:0">Trade history</h3><span class="spacer"></span><button class="small ${mine?'primary':''}" id="tlMine">${mine?'Showing your trades':'Show only your trades'}</button></div>
    <p class="small">Every trade in this league. "Value now" is what each side's haul is worth today: current ratings, age and contract, counting players who've since moved on at a discount.</p></div>
    ${list.length ? list.slice(0,80).map(t=>{ const keys = Object.keys(t.sides), vals = keys.map(k=>t.sides[k].got.reduce((s,x)=>s+sinceValue(x,k),0)); const best = vals.indexOf(Math.max(...vals));
      return `<div class="card"><div class="small muted">${t.season}${t.day?` · day ${t.day}`:` · ${t.phase}`}</div><div class="grid cols-${keys.length}">${keys.map((k,i)=>`<div><b>${teamCrest(k,18)} ${teamName(k)}</b> ${keys.length>1 && vals[i]>0 && i===best ? '<span class="badge" style="color:var(--gm-good);border-color:var(--gm-good)">WINNING IT</span>' : ''}
        <div class="small">Got: ${t.sides[k].got.map(x=>x.kind==='p'?`<span class="click" data-player="${x.uid}">${esc(x.name)}</span> <span class="muted">(${x.ovr} then${findPlayerAnywhere(x.uid)?`, ${ovr2k(findPlayerAnywhere(x.uid))} now`:''})</span>`:esc(x.label)).join(', ') || 'nothing'}</div>
        <div class="tiny muted">Value now: ${vals[i].toFixed(1)}</div></div>`).join('')}</div></div>`; }).join('') : '<div class="card"><p class="muted">No trades yet.</p></div>'}`;
}
let TRADELOG_MINE = false;

/* ---------- compare players ---------- */
let COMPARE = [];
function addCompare(uidv){ if(!COMPARE.includes(uidv)){ COMPARE.push(uidv); if(COMPARE.length>3) COMPARE.shift(); } NAV = 'compare'; VIEWPLAYER = null; render(); }
function perGame(s, k){ return s && s.g ? (s[k]/s.g) : 0; }
function careerTotals(p){ const t = {g:0, pts:0, reb:0, ast:0, min:0}; (p.seasonsHistory||[]).concat(p.seasonStats?[p.seasonStats]:[]).forEach(s=>{ ['g','pts','reb','ast','min'].forEach(k=>t[k] += s[k]||0); }); return t; }
function renderCompare(){
  const ps = COMPARE.map(u=>findPlayerAnywhere(u)).filter(Boolean);
  const opts = STATE.players.filter(p=>!p.retired && (p.team || p.isProspect)).sort((a,b)=>b.ovr-a.ovr).slice(0,450);
  const pick = `<select id="cmpAdd" aria-label="Add a player"><option value="">Add a player...</option>${opts.map(p=>`<option value="${p.uid}">${esc(p.name)} (${p.team?teamInfo(p.team).abbr:'FA'}, ${ovr2k(p)})</option>`).join('')}</select>`;
  if(!ps.length) return `<div class="card"><h3>Compare players</h3><p class="small">Pick up to three players, or use "Compare" on any player page.</p>${pick}</div>`;
  const row = (label, f) => `<tr><td class="muted small">${label}</td>${ps.map(p=>`<td>${f(p)}</td>`).join('')}</tr>`;
  const best = (f) => { const v = ps.map(f); const m = Math.max(...v); const fmt = x => Number.isInteger(x) ? x : x.toFixed(1); return p => { const x = f(p); return x===m && ps.length>1 ? `<b style="color:var(--gm-good)">${fmt(x)}</b>` : fmt(x); }; };
  const attr = (a) => best(p=>{ try { return map2k(a, p[a]); } catch(e){ return p[a]; } });
  return `<div class="card"><div class="flexrow"><h3 style="margin:0">Compare players</h3><span class="spacer"></span>${pick} <button class="small" id="cmpClear">Clear</button></div>
    <div class="tablewrap" style="margin-top:10px"><table><thead><tr><th></th>${ps.map(p=>`<th>${playerAvatar(p,28)} <span class="click" data-player="${p.uid}">${esc(p.name)}</span> <button class="small" data-cmprm="${p.uid}" aria-label="Remove">×</button></th>`).join('')}</tr></thead><tbody>
    ${row('Team', p=>p.team ? `${teamCrest(p.team,16)} ${teamInfo(p.team).abbr}` : (p.isProspect?'Prospect':'Free agent'))}
    ${row('Age · Pos', p=>`${p.age} · ${p.pos}`)}
    ${row('Overall', best(p=>ovr2k(p)))}
    ${row('Potential', p=>p.age<27 ? potGrade(pot2k(p)) : '-')}
    ${row('Archetype', p=>typeof archetype==='function' ? archetype(p) : '')}
    ${row('Contract', p=>p.team ? `${fmtM(p.salary)} · ${p.years_remaining} yr${p.years_remaining===1?'':'s'}` : '-')}
    ${row('PPG this season', best(p=>perGame(p.seasonStats,'pts')))}
    ${row('RPG this season', best(p=>perGame(p.seasonStats,'reb')))}
    ${row('APG this season', best(p=>perGame(p.seasonStats,'ast')))}
    ${row('Career PPG', best(p=>perGame(careerTotals(p),'pts')))}
    ${row('Career games', p=>careerTotals(p).g)}
    ${row('3PT', attr('three'))}${row('Finishing', attr('finish'))}${row('Passing', attr('pass_'))}${row('Perimeter D', attr('perim_d'))}${row('Interior D', attr('int_d'))}${row('Rebounding', attr('reb_def'))}${row('Speed', attr('speed'))}
    ${row('Badges', p=>playerScoutingTags(p).map(t=>esc(t.label)).join(', ') || '-')}
    ${row('Awards', p=>{ const a = p.awards||{}; const parts = []; if(a.mvp) parts.push(`${a.mvp}x MVP`); if(a.dpoy) parts.push(`${a.dpoy}x DPOY`); if((a.allNBA||[]).length) parts.push(`${a.allNBA.length}x All-NBA`); return parts.join(', ') || '-'; })}
    </tbody></table></div></div>`;
}

/* ---------- pages, buttons, hooks ---------- */
const __renderPage7 = window.renderPage;
window.renderPage = function(){
  if(!VIEWPLAYER && !VIEWBOX){
    if(NAV==='live') return renderLive();
    if(NAV==='tradelog') return renderTradeLog();
    if(NAV==='compare') return renderCompare();
  }
  return __renderPage7.apply(this, arguments);
};
const __simCtl7 = window.renderSimControls;
window.renderSimControls = function(){
  let h = __simCtl7.apply(this, arguments);
  if(STATE.phase==='regular' && regularSeasonRemaining()) h = h.replace('<button class="primary" id="btnPlayNext">Play Next Game</button>', '<button class="primary" id="btnPlayNext">Play Next Game</button><button id="btnWatchNext">Watch Next Game</button>');
  return h;
};
AFTER_RENDER_HOOKS.push(function layer7(){
  if(!STATE) return;
  const nav = document.querySelector('.sidebar');
  const add = (re, id, label, nv) => { if(!nav || document.getElementById(id)) return; const it = [...nav.querySelectorAll('.navbtn')].find(n=>re.test(n.textContent)); if(!it) return;
    it.insertAdjacentHTML('afterend', `<div class="navbtn ${NAV===nv?'active':''}" id="${id}">${label}</div>`); document.getElementById(id).onclick = ()=>{ NAV = nv; VIEWPLAYER = null; VIEWBOX = null; SIDEBAR_OPEN = false; render(); }; };
  add(/^Multi-Team Trade/, 'navTL', 'Trade History', 'tradelog');
  add(/^Leaders/, 'navCmp', 'Compare Players', 'compare');
  const w = document.getElementById('btnWatchNext'); if(w) w.onclick = ()=>{ if(userRosterShort()){ rosterShortNotice(); return; } watchNextGame(); };
  if(NAV==='live' && !VIEWPLAYER && !VIEWBOX) bindLive();
  if(NAV==='roster' && !VIEWPLAYER && !VIEWBOX && (!VIEWTEAM || VIEWTEAM===STATE.userTeam)){
    const anchor = document.querySelector('.main .card:last-of-type');
    if(anchor && !document.getElementById('devCardMark')){ anchor.insertAdjacentHTML('afterend', `<span id="devCardMark"></span>` + devCard()); }
  }
  if(NAV==='leaders' && !VIEWPLAYER){ const tb = document.querySelector('.main .topbar'); if(tb && !document.getElementById('recMark')) tb.insertAdjacentHTML('afterend', `<span id="recMark"></span>` + recordsCard()); }
  if(NAV==='tradelog'){ const b = document.getElementById('tlMine'); if(b) b.onclick = ()=>{ TRADELOG_MINE = !TRADELOG_MINE; render(); }; }
  if(NAV==='compare'){
    const s = document.getElementById('cmpAdd'); if(s) s.onchange = ()=>{ if(s.value) addCompare(s.value); };
    const c = document.getElementById('cmpClear'); if(c) c.onclick = ()=>{ COMPARE = []; render(); };
    document.querySelectorAll('[data-cmprm]').forEach(b=>b.onclick = e=>{ e.stopPropagation(); COMPARE = COMPARE.filter(u=>u!==b.dataset.cmprm); render(); });
  }
  document.querySelectorAll('[data-convert]').forEach(b=>b.onclick=()=>{ const p = STATE.players.find(x=>x.uid===b.dataset.convert); if(p) convertTwoWay(p); });
  document.querySelectorAll('[data-gl]').forEach(b=>b.onclick=()=>{ const p = STATE.players.find(x=>x.uid===b.dataset.gl); if(p) toggleGLeague(p); });
  document.querySelectorAll('[data-twoway]').forEach(b=>b.onclick=()=>{ const p = STATE.players.find(x=>x.uid===b.dataset.twoway); if(p) signTwoWay(p); });
  // player page: compare, career highs, two-way and G League controls
  if(VIEWPLAYER){
    const p = findPlayerAnywhere(VIEWPLAYER), cards = [...document.querySelectorAll('.main .card')];
    if(p && cards.length && !document.getElementById('p7Mark')){
      const ch = p.careerHigh||{};
      const mineCtl = p.team===STATE.userTeam ? `${p.two_way ? `<button class="small" data-convert="${p.uid}">Convert to standard contract</button> <span class="tiny muted">${(p.seasonStats||{}).g||0}/${TWO_WAY_GAMES} two-way games</span>` : ''}
        ${p.age<=25 && STATE.phase==='regular' ? ` <button class="small" data-gl="${p.uid}">${p.gleague?'Recall from G League':'Send to G League'}</button>` : ''}` : '';
      cards[0].insertAdjacentHTML('afterend', `<span id="p7Mark"></span><div class="card"><div class="flexrow" style="gap:8px;flex-wrap:wrap"><button class="small" id="p7cmp">Compare</button> ${mineCtl}</div>
        ${ch.pts ? `<p class="small" style="margin-top:8px"><b>Career highs:</b> ${ch.pts.v} points (${ch.pts.season}) · ${(ch.reb||{}).v||0} rebounds · ${(ch.ast||{}).v||0} assists</p>` : ''}</div>`);
      document.getElementById('p7cmp').onclick = ()=>addCompare(p.uid);
      document.querySelectorAll('[data-convert]').forEach(b=>b.onclick=()=>convertTwoWay(p));
      document.querySelectorAll('[data-gl]').forEach(b=>b.onclick=()=>toggleGLeague(p));
    }
  }
  // free agents: a two-way option for young players
  if(NAV==='freeagency' && !VIEWPLAYER){
    document.querySelectorAll('.main tr').forEach(tr=>{
      const link = tr.querySelector('[data-player]'); if(!link || tr.querySelector('[data-twoway]')) return;
      const p = STATE.players.find(x=>x.uid===link.dataset.player); if(!p || p.team || (p.yos||0)>3 || p.isProspect) return;
      const last = tr.lastElementChild; if(last) last.insertAdjacentHTML('beforeend', ` <button class="small" data-twoway="${p.uid}" title="Two-way contract (${TWO_WAY_GAMES} NBA games)">Two-way</button>`);
    });
    document.querySelectorAll('[data-twoway]').forEach(b=>b.onclick=()=>{ const p = STATE.players.find(x=>x.uid===b.dataset.twoway); if(p) signTwoWay(p); });
  }
  document.querySelectorAll('.main [data-player]').forEach(e=>{ if(!e.onclick) e.onclick = ev=>{ ev.preventDefault(); VIEWPLAYER = e.dataset.player; render(); }; });
});

/* ---------- draft scouting during the season, pre-draft workouts, CPU mock draft ---------- */
function scoutState(){ return STATE.scout ||= {pts:4, done:{}, workouts:0}; }
function prospectKey(p){ return (p.gsr && p.gsr.id) || p.id || p.name; }
function isScouted(p){ return !!scoutState().done[prospectKey(p)] || !!scoutState().done[p.name]; }
function upcomingProspects(){
  const year = 2026 + STATE.seasonYear;
  if(year===2027 && typeof GSR_BOARD!=='undefined' && GSR_BOARD) return GSR_BOARD.slice(0,60).map(b=>({key:b.id, name:b.name, pos:b.pos, rank:b.rank, school:b.school||b.college||'', age:b.age}));
  const list = (typeof REAL_DRAFT_PROSPECTS!=='undefined' && REAL_DRAFT_PROSPECTS[String(year)]) || [];
  return list.slice(0,60).map((b,i)=>({key:b.name, name:b.name, pos:b.pos, rank:i+1, school:b.college||'', age:b.age}));
}
function scoutProspect(key, name){
  const s = scoutState(); if(s.pts<1){ showToast('No scouting points left. You get more each week of the season.'); return; }
  s.pts--; s.done[key] = true; if(name) s.done[name] = true; saveGame(); render();
}
function projectedMock(){
  const teams = STATE.teams.slice().sort((a,b)=>winPct(a)-winPct(b)).map(t=>t.key);
  const pros = upcomingProspects(); if(!pros.length) return [];
  const pool = pros.slice(), out = [];
  teams.slice(0,14).forEach((orig,i)=>{
    const pk = STATE.teams.flatMap(t=>t.picks.map(p=>({p, owner:t.key}))).find(x=>x.p.year===1 && x.p.round===1 && x.p.from===orig);
    const owner = pk ? pk.owner : orig;
    const counts = positionCounts(owner);
    const choice = pool.slice(0,6).map(b=>({b, s:-b.rank + positionNeedScore(counts, b.pos)*1.2 + Math.random()*1.5})).sort((x,y)=>y.s-x.s)[0];
    if(!choice) return;
    pool.splice(pool.indexOf(choice.b),1);
    out.push({slot:i+1, owner, orig, b:choice.b});
  });
  return out;
}
function scoutingCard(){
  const s = scoutState(), pros = upcomingProspects(), year = 2026 + STATE.seasonYear;
  if(!pros.length) return '';
  const lvl = (STATE.frontOffice[STATE.userTeam]||{}).scouting || 0;
  const mock = STATE.phase==='regular' || STATE.phase==='offseason' ? projectedMock() : [];
  return `<div class="grid cols-2"><div class="card"><h3 style="margin-top:0">Scouting · ${year} class</h3>
      <p class="small">Scouting points: <b>${s.pts}</b>. You earn ${1+Math.floor(lvl/2)} a week during the season (more with a bigger scouting budget) and 6 for pre-draft workouts after the playoffs. A scouted prospect shows his exact rating and potential in the Draft Room.</p>
      <div class="tablewrap" style="max-height:420px;overflow:auto"><table><thead><tr><th class="num">Rk</th><th>Prospect</th><th>Pos</th><th></th></tr></thead><tbody>
      ${pros.map(b=>`<tr><td class="num">${b.rank}</td><td>${esc(b.name)} <span class="tiny muted">${esc(b.school||'')}</span></td><td>${b.pos||''}</td><td class="right">${s.done[b.key]||s.done[b.name] ? '<span class="small" style="color:var(--gm-good)">Scouted</span>' : `<button class="small" data-scout="${esc(b.key)}" data-sname="${esc(b.name)}" ${s.pts<1?'disabled':''}>Scout</button>`}</td></tr>`).join('')}
      </tbody></table></div></div>
    ${mock.length ? `<div class="card"><h3 style="margin-top:0">Mock draft: what the league's scouts expect</h3><p class="small">Lottery order by today's standings, before the lottery is drawn.</p>
      ${mock.map(m=>`<div class="small">${m.slot}. ${teamCrest(m.owner,16)} ${teamInfo(m.owner).abbr}${m.owner!==m.orig?` <span class="tiny muted">via ${teamInfo(m.orig).abbr}</span>`:''}: <b>${esc(m.b.name)}</b> <span class="tiny muted">${m.b.pos||''}</span></div>`).join('')}</div>` : ''}</div>`;
}
const __simDay7b = window.simulateDay;
window.simulateDay = function(){
  const r = __simDay7b.apply(this, arguments);
  if(STATE && STATE.phase==='regular' && STATE.day % 7 === 0){ const lvl = (STATE.frontOffice[STATE.userTeam]||{}).scouting || 0; scoutState().pts += 1 + Math.floor(lvl/2) + (gameDiff().scoutPts||0); }
  return r;
};
const __goOff7 = window.advancePlayoffRound;
window.advancePlayoffRound = function(){
  const r = __goOff7.apply(this, arguments);
  const s = scoutState();
  if(STATE.playoffs && STATE.playoffs.champion && s.workouts !== STATE.seasonYear){ s.workouts = STATE.seasonYear; s.pts += 6; logNews('Pre-draft workouts: you have 6 extra scouting points before the draft.'); }
  return r;
};
const __roll7b = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ const r = __roll7b.apply(this, arguments); const s = scoutState(); s.done = {}; s.pts = Math.min(s.pts, 6); return r; };
AFTER_RENDER_HOOKS.push(function scoutingUI(){
  if(!STATE || VIEWPLAYER || VIEWBOX) return;
  if(NAV==='draft' && STATE.phase!=='draft'){ const tb = document.querySelector('.main .topbar'); if(tb && !document.getElementById('scMark')){ const last = document.querySelector('.main .card:last-of-type'); (last||tb).insertAdjacentHTML('afterend', `<span id="scMark"></span>` + scoutingCard()); } }
  document.querySelectorAll('[data-scout]').forEach(b=>b.onclick=()=>scoutProspect(b.dataset.scout, b.dataset.sname));
});
