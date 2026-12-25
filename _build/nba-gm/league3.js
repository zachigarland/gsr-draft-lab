/* ============================== LEAGUE LAYER 3 (Dec 21, 2026) ==============================
   More MyNBA systems, from 2K's MyNBA pages for 2K26 and 2K27:
   - team chemistry and friendships, with Dynamic Duos that play better together
   - GM Trust (starts at 50): keeping promises, extending and re-signing your own players raise it,
     broken role promises and dumping players you just signed lower it. Free agents believe a
     trusted GM.
   - contract offers with a player or team option and a role promise
   - facilities (training, recovery) bought with Facility Points earned in the playoffs
   - a buyout market after the trade deadline, and a daily free agency recap */

/* ---------- tenure and friendships ---------- */
function ensureTenure(){
  STATE.players.forEach(p=>{
    if(!p.team){ return; }
    if(p.tenTeam!==p.team){ p.tenTeam = p.team; p.tenSince = (p.t0===p.team && STATE.seasonYear===1 && !p._tenInit) ? 0 : STATE.seasonYear + (STATE.phase==='regular'||STATE.phase==='playoffs' ? 0.5 : 1); }
    p._tenInit = true;
  });
}
function seasonsWith(p){ return p.tenSince==null ? 0 : Math.max(0, Math.floor(STATE.seasonYear - p.tenSince)); }
function originOf(p){ const m = /\(([^)]+)\)\s*$/.exec(p.college||''); return m ? m[1] : null; }
function schoolOf(p){ const c = (p.college||'').replace(/\s*\([^)]*\)\s*$/,'').trim(); return c && !/G League|Overtime Elite|NBL|Ignite/i.test(c) ? c : null; }
function friendship(a, b){
  let f = 0;
  if(schoolOf(a) && schoolOf(a)===schoolOf(b)) f += 40;
  if(originOf(a) && originOf(a)===originOf(b) && !/^(Georgia|Florida|Texas|California)$/.test(originOf(a))) f += 35;
  if(a.team && a.team===b.team) f += Math.min(60, 15*Math.min(seasonsWith(a), seasonsWith(b)) + 5);
  return Math.min(100, f);
}
function friendReason(a, b){
  const r = [];
  if(schoolOf(a) && schoolOf(a)===schoolOf(b)) r.push(schoolOf(a));
  if(originOf(a) && originOf(a)===originOf(b)) r.push(originOf(a));
  const s = Math.min(seasonsWith(a), seasonsWith(b)); if(a.team===b.team && s>=1) r.push(`${s+1} seasons together`);
  return r.join(', ');
}
function teamDuos(tk){
  const stars = rosterOf(tk).filter(p=>!p.two_way && !(p.injuryWeeks>0) && ovr2k(p)>=84).sort((a,b)=>b.ovr-a.ovr).slice(0,4);
  const out = [];
  for(let i=0;i<stars.length;i++) for(let j=i+1;j<stars.length;j++){ const f = friendship(stars[i], stars[j]); if(f>=50) out.push({a:stars[i], b:stars[j], f}); }
  return out.sort((x,y)=>y.f-x.f).slice(0,2);
}

/* ---------- team chemistry ---------- */
function chemOf(tk){ STATE.chem ||= {}; return STATE.chem[tk] ?? 50; }
function chemTarget(tk){
  const t = STATE.teams.find(x=>x.key===tk), g = t.wins + t.losses;
  const rot = depthChartOrder(tk).filter(p=>!p.two_way).slice(0,9);
  const cont = rot.length ? rot.filter(p=>seasonsWith(p)>=1).length / rot.length : 0.6;
  const mor = rot.length ? rot.reduce((s,p)=>s + (p.morale ?? 70), 0)/rot.length : 70;
  let v = 50 + (cont - 0.6)*40 + (mor - 70)*0.5;
  if(g>=5) v += (t.wins/g - 0.5)*30;
  if(isHuman(tk)) v += ((STATE.gmTrust ?? 50) - 50)*0.15;
  return clamp(v, 5, 98);
}
function updateChemistry(){
  ensureTenure();
  STATE.chem ||= {};
  STATE.teams.forEach(t=>{ const c = chemOf(t.key); STATE.chem[t.key] = Math.round((c + (chemTarget(t.key) - c)*0.25)*10)/10; });
}
const __teamOverall3 = window.teamOverall;
window.teamOverall = function(tk){
  const r = __teamOverall3.apply(this, arguments);
  if(!STATE || !STATE.chem || !r) return r;
  // year one is already tuned to each team's real 2026-27 results, so chemistry counts half and duos start in year two
  let adj = (chemOf(tk) - 50)/50 * 0.6 * (STATE.seasonYear>1 ? 1 : 0.5);
  if(STATE.seasonYear>1 && (STATE.phase==='regular' || STATE.phase==='playoffs')) adj += Math.min(0.8, teamDuos(tk).length*0.4);
  r.ovr += adj; r.chemAdj = adj;
  return r;
};

/* ---------- GM Trust ---------- */
function trust(){ return STATE.gmTrust ?? 50; }
function trustChange(d, why){
  STATE.gmTrust = clamp(Math.round(trust() + d), 0, 100);
  (STATE.trustLog ||= []).unshift({season:STATE.seasonLabel, d, why}); STATE.trustLog = STATE.trustLog.slice(0, 30);
  logNews(`GM Trust ${d>0?'+':''}${d}: ${why} (now ${STATE.gmTrust}).`);
}
const __offerExt3 = window.offerExtension;
window.offerExtension = function(p){
  const r = __offerExt3.apply(this, arguments);
  if(r && r.accepted && p.team===STATE.userTeam) trustChange(3, `extended ${p.name}`);
  return r;
};
const __execTrade3 = window.executeTrade;
window.executeTrade = function(teamA, teamB, sendFromA, sendFromB){
  const user = teamA===STATE.userTeam ? sendFromA : teamB===STATE.userTeam ? sendFromB : [];
  const dumped = (user||[]).filter(p=>p.signedByUser!=null && STATE.seasonYear - p.signedByUser < 1 && (p.years_remaining||0) >= 2);
  const r = __execTrade3.apply(this, arguments);
  dumped.forEach(p=>{ trustChange(-4, `traded ${p.name} months after signing him to a multi-year deal`); delete p.promise; });
  return r;
};

/* ---------- role promises ---------- */
const ROLE_PROMISE = {starter:{label:'Starter', slot:5, pull:9}, sixth:{label:'Sixth man', slot:6, pull:6}, rotation:{label:'Rotation player', slot:9, pull:3}};
function checkPromises(final){
  rosterOf(STATE.userTeam).forEach(p=>{
    if(!p.promise || p.promise.checked===STATE.seasonYear*10+(final?1:0)) return;
    const rp = ROLE_PROMISE[p.promise.role]; if(!rp) return;
    p.promise.checked = STATE.seasonYear*10+(final?1:0);
    const rank = depthChartOrder(STATE.userTeam).findIndex(x=>x.uid===p.uid) + 1;
    const gp = STATE.gameplan && STATE.gameplan[STATE.userTeam];
    const byMin = gp && gp.on ? Object.entries(gp.min).sort((a,b)=>b[1]-a[1]).findIndex(([u])=>u===p.uid) + 1 : rank;
    const where = Math.max(rank, byMin||rank);
    if(p.injuryWeeks>0 || where<=rp.slot) return;
    p.morale = clamp((p.morale??70) - 15, 0, 100);
    trustChange(-6, `broke your ${rp.label.toLowerCase()} promise to ${p.name}`);
    (p.moraleWhy ||= []).unshift(`Promised a ${rp.label.toLowerCase()} role and didn't get it`);
    if(final) delete p.promise;
  });
}

/* ---------- facilities ---------- */
function facOf(tk){ STATE.fac ||= {}; if(!STATE.fac[tk]){ STATE.fac[tk] = {train: randInt(2,4), rec: randInt(2,4)}; } return STATE.fac[tk]; }
function facPointsEarned(round){ return round>=5 ? 4 : round>=3 ? 2 : round>=1 ? 1 : 0; }
function awardFacilityPoints(){
  const p = STATE.playoffs; if(!p) return;
  const furthest = tk => { if(p.champion===tk) return 5; if(p.finals && (p.finals.a===tk||p.finals.b===tk)) return 4;
    let f = 0; (p.history||[]).forEach(r=>{ if([...(r.east||[]),...(r.west||[])].some(s=>s && (s.a===tk||s.b===tk))) f = Math.max(f, r.round); }); return f; };
  STATE.facPts ||= {};
  STATE.teams.forEach(t=>{
    const pts = facPointsEarned(furthest(t.key)); if(!pts) return;
    STATE.facPts[t.key] = (STATE.facPts[t.key]||0) + pts;
    if(t.key===STATE.userTeam) logNews(`You earned ${pts} Facility Point${pts===1?'':'s'} from the playoffs.`);
    else { const f = facOf(t.key); const k = f.train<=f.rec ? 'train' : 'rec'; if(f[k]<5 && STATE.facPts[t.key] >= f[k]+1){ STATE.facPts[t.key] -= f[k]+1; f[k]++; } }
  });
}
function upgradeFacility(kind){
  const f = facOf(STATE.userTeam), cost = f[kind]+1, have = (STATE.facPts||{})[STATE.userTeam]||0;
  if(f[kind]>=5){ showToast('Already at the top level.'); return; }
  if(have < cost){ showToast(`You need ${cost} Facility Points.`); return; }
  STATE.facPts[STATE.userTeam] = have - cost; f[kind]++;
  logNews(`You upgraded your ${kind==='train'?'training':'recovery'} facility to level ${f[kind]}.`); saveGame(); render();
}
const __offOvr3 = window.offseasonOvrChange;
window.offseasonOvrChange = function(p){
  let d = __offOvr3.apply(this, arguments);
  if(p.team && p.age<=27) d += rnd((facOf(p.team).train - 3)*0.5);
  return d;
};
const __injure3 = window.inflictInjury;
window.inflictInjury = function(real){
  const r = __injure3.apply(this, arguments);
  if(real.team && real.injuryWeeks>1){
    const w = Math.max(1, Math.round(real.injuryWeeks*(1 - (facOf(real.team).rec - 3)*0.08)));
    real.injuryWeeks = w; real.injuryWeeksTotal = w;
  }
  return r;
};

/* ---------- free agency: trust, facilities, options and promises count ---------- */
const __faScore3 = faScore;
window.faScore = function(p, offer){
  let s = __faScore3(p, offer); if(s<=-999) return s;
  const f = facOf(offer.team); s += (f.train + f.rec - 6)*1.5;
  if(offer.team===STATE.userTeam){
    s += (trust() - 50)*0.2;
    if(offer.opt==='p') s += 5; if(offer.opt==='t') s -= 7;
    const rp = ROLE_PROMISE[offer.role]; if(rp) s += rp.pull * trust()/50;
  }
  return s;
};
// the offer modal gains options and a role promise; signings record them
const __showOffer3 = window.showOfferModal;
window.showOfferModal = function(){
  OFFER_UI.opt ||= ''; OFFER_UI.role ||= '';
  __showOffer3.apply(this, arguments);
  const e = STATE.flowEvent; if(!e || !e.offerUid) return;
  const extra = `<span style="display:block;margin-top:8px" class="small">
      <label>Option: <select id="offOpt"><option value="">None</option><option value="p" ${OFFER_UI.opt==='p'?'selected':''}>Player option, last year</option><option value="t" ${OFFER_UI.opt==='t'?'selected':''}>Team option, last year</option></select></label>
      <label style="margin-left:10px">Role promise: <select id="offRole"><option value="">None</option>${Object.entries(ROLE_PROMISE).map(([k,v])=>`<option value="${k}" ${OFFER_UI.role===k?'selected':''}>${v.label}</option>`).join('')}</select></label>
      <span class="tiny muted" style="display:block">GM Trust ${trust()}: promises count for more when players trust you. Break one and trust drops.</span></span>`;
  e.body = e.body.replace('<span style="display:block;margin-top:10px" class="small">His read', extra + '<span style="display:block;margin-top:10px" class="small">His read');
  const make = e.buttons[0], orig = make.custom;
  make.custom = ()=>{ orig(); const list = faOffers(OFFER_UI.uid), mine = list.find(o=>o.team===STATE.userTeam); if(mine){ mine.opt = OFFER_UI.opt; mine.role = OFFER_UI.role; saveGame(); } };
  render();
};
const __bindOffer3 = window.bindOfferModal;
window.bindOfferModal = function(){
  __bindOffer3.apply(this, arguments);
  const e = STATE && STATE.flowEvent; if(!e || !e.offerUid) return;
  const o = document.getElementById('offOpt'), r = document.getElementById('offRole');
  const rerate = ()=>{ const p = STATE.players.find(x=>x.uid===OFFER_UI.uid); const i = interestLabel(p), el = document.getElementById('offInterest'); if(el){ el.textContent = i.label; el.style.color = i.color; } };
  if(o) o.onchange = ev=>{ OFFER_UI.opt = ev.target.value; rerate(); };
  if(r) r.onchange = ev=>{ OFFER_UI.role = ev.target.value; rerate(); };
};
const __interest3 = window.interestLabel;
window.interestLabel = function(p){
  // the read uses the options and promise currently picked in the modal
  const mineOffer = {team:STATE.userTeam, salary:OFFER_UI.salary, years:OFFER_UI.years, opt:OFFER_UI.opt, role:OFFER_UI.role};
  if(!offerRoute(STATE.userTeam, p, OFFER_UI.salary).ok) return {label:"You can't offer this much", color:'var(--gm-bad)'};
  const ms = faScore(p, mineOffer); if(ms<=-999) return {label:'Not interested at that price', color:'var(--gm-bad)'};
  const others = faOffers(p.uid).filter(o=>o.team!==STATE.userTeam);
  if(!others.length) return {label: ms>=60 ? 'Leaning your way' : 'Interested', color:'var(--gm-good)'};
  const gap = ms - Math.max(...others.map(o=>faScore(p,o)));
  if(gap>=6) return {label:'Leaning your way', color:'var(--gm-good)'};
  if(gap>=-4) return {label:'In the running', color:'inherit'};
  return {label:'Long shot', color:'var(--gm-bad)'};
};
// record signings for the recap, and apply your option and promise when you win a player
const __sign3 = window.signFreeAgent;
window.signFreeAgent = function(p, tk, salary, years){
  const wasYours = p.lastTeam===STATE.userTeam;
  const r = __sign3.apply(this, arguments);
  if(STATE.faMarket){ (STATE.faMarket.recap ||= []).push({day:STATE.faMarket.day, uid:p.uid, name:p.name, team:tk, salary, years, ovr:ovr2k(p)}); }
  if(tk===STATE.userTeam){
    p.signedByUser = STATE.seasonYear + (STATE.phase==='regular'||STATE.phase==='playoffs' ? 0 : 1);
    const mine = STATE.faMarket && (STATE.faMarket.offers[p.uid]||[]).find(o=>o.team===tk);
    if(mine && mine.opt && years>=2) p.options = [{y:years-1, t:mine.opt}];
    if(mine && mine.role) p.promise = {role:mine.role, season:p.signedByUser};
    if(wasYours && STATE.phase==='freeagency') trustChange(2, `re-signed ${p.name}`);
  }
  return r;
};

/* ---------- buyout market ---------- */
function runBuyouts(){
  STATE.buyouts ||= {};
  if(STATE.buyouts[STATE.seasonYear]) return;
  STATE.buyouts[STATE.seasonYear] = true;
  const cands = STATE.players.filter(p=>p.team && !isHuman(p.team) && !p.two_way && p.age>=29 && (p.years_remaining||0)===1 && ovr2k(p)>=72 && p.salary > 4e6
    && ['rebuilding','tanking'].includes(teamIdentity(p.team).tier)).sort((a,b)=>b.ovr-a.ovr).slice(0,6);
  cands.forEach(p=>{ const from = p.team; p._waivedFrom = from; waivePlayer(p, 85, false); p.buyoutFA = STATE.seasonYear; logNews(`Buyout: ${p.name} gives back part of his salary and leaves the ${teamName(from)}. Contenders will call.`); });
}
function buyoutSignings(){
  STATE.players.filter(p=>!p.team && p.buyoutFA===STATE.seasonYear).forEach(p=>{
    if(Math.random() > 0.3) return;
    const teams = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k) && k!==p._waivedFrom && standardCount(k)<15 && ['contending','competitive'].includes(teamIdentity(k).tier));   // can't re-sign a player you just bought out
    if(!teams.length) return;
    const tk = teams.sort((a,b)=>faFitScore(p,b)-faFitScore(p,a))[0];
    signFreeAgent(p, tk, minSalary(p.yos||0), 1); delete p.buyoutFA;
  });
}

/* ---------- daily hooks ---------- */
const __simDay3 = window.simulateDay;
window.simulateDay = function(){
  const r = __simDay3.apply(this, arguments);
  if(!STATE) return r;
  if(STATE.phase==='regular'){
    if(STATE.day % 7 === 0) updateChemistry();
    if(STATE.day > TRADE_DEADLINE_DAY) { runBuyouts(); buyoutSignings(); }
    if(STATE.day === 100) checkPromises(false);
  }
  return r;
};
const __roll3 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){
  checkPromises(true);
  awardFacilityPoints();
  const r = __roll3.apply(this, arguments);
  ensureTenure(); updateChemistry();
  return r;
};
const __seat3 = window.evaluateGMSeat;
window.evaluateGMSeat = function(){
  const md = mandateComplianceDelta();
  const r = __seat3.apply(this, arguments);
  if(md>=8) trustChange(4, 'beat ownership\'s directive'); else if(md>0) trustChange(2, 'met ownership\'s directive'); else if(md<-4) trustChange(-4, 'missed ownership\'s directive');
  return r;
};
const __newGame3 = window.newGame;
window.newGame = function(){
  const r = __newGame3.apply(this, arguments);
  STATE.gmTrust = 50; STATE.chem = {}; STATE.teams.forEach(t=>{ STATE.chem[t.key] = 50; facOf(t.key); }); STATE.facPts = {};
  ensureTenure();
  return r;
};

/* ---------- display ---------- */
function chemLabel(c){ return c>=80 ? 'Elite' : c>=65 ? 'Strong' : c>=45 ? 'Steady' : c>=30 ? 'Shaky' : 'Toxic'; }
function chemCard(tk){
  const c = chemOf(tk), duos = teamDuos(tk);
  return `<div class="card"><h3>Chemistry</h3>
    <p><b style="font-size:1.4em">${Math.round(c)}%</b> <span class="muted">${chemLabel(c)}</span>${tk===STATE.userTeam ? ` · GM Trust <b>${trust()}</b>` : ''}</p>
    <p class="small">${duos.length ? duos.map(d=>`<b>Dynamic Duo:</b> <span class="click" data-player="${d.a.uid}">${esc(d.a.name)}</span> + <span class="click" data-player="${d.b.uid}">${esc(d.b.name)}</span> <span class="tiny muted">(${esc(friendReason(d.a,d.b))})</span>`).join('<br>') : '<span class="muted">No Dynamic Duo. Two 84+ players who are friends (same school or country plus some time together, or three seasons as teammates) form one.</span>'}</p>
    <p class="tiny muted">Chemistry builds with winning, happy players and a rotation that has played together. Trades reset it. Good chemistry adds up to about 2 points a game, and each Dynamic Duo about 1.</p></div>`;
}
function facilitiesCard(){
  const f = facOf(STATE.userTeam), pts = (STATE.facPts||{})[STATE.userTeam]||0;
  const row = (k, name, desc) => `<tr><td><b>${name}</b><div class="tiny muted">${desc}</div></td><td class="num">Level ${f[k]} of 5</td>
    <td class="right">${f[k]<5 ? `<button class="small" data-facup="${k}">Upgrade (${f[k]+1} pts)</button>` : '<span class="muted small">Maxed</span>'}</td></tr>`;
  const log = (STATE.trustLog||[]).slice(0,5);
  return `<div class="grid cols-2"><div class="card"><h3>Facilities</h3><p class="small">Facility Points: <b>${pts}</b>. Earn them in the playoffs: 1 for making it, 2 for the conference finals, 4 for a title.</p>
      <div class="tablewrap"><table><tbody>${row('train','Training','Young players (27 and under) grow faster. Free agents notice.')}${row('rec','Recovery','Injuries heal faster. Free agents notice.')}</tbody></table></div></div>
    <div class="card"><h3>GM Trust: ${trust()}</h3><p class="small">Players believe your promises when trust is high. Extending and re-signing your own players and meeting ownership's directive raise it. Breaking a role promise or trading a player you just signed to a multi-year deal lowers it.</p>
      ${log.length ? `<div class="tiny">${log.map(l=>`<div>${l.d>0?'+':''}${l.d} · ${esc(l.why)} <span class="muted">(${l.season})</span></div>`).join('')}</div>` : '<p class="tiny muted">No changes yet.</p>'}</div></div>`;
}
function faRecapCard(){
  const m = STATE.faMarket; if(!m) return '';
  const day = m.day - 1, list = (m.recap||[]).filter(x=>x.day===day || (day<1 && x.day===m.day)).sort((a,b)=>b.ovr-a.ovr).slice(0,10);
  const power = STATE.teams.map(t=>({k:t.key, v:teamOverall(t.key).ovr})).sort((a,b)=>b.v-a.v).slice(0,5);
  return `<div class="grid cols-2"><div class="card"><h3>Daily recap${day>=1?` · Day ${day}`:''}</h3>${list.length ? `<div class="small">${list.map(x=>`<div>${teamCrest(x.team,16)} <span class="click" data-player="${x.uid}">${esc(x.name)}</span> (${x.ovr}) · ${fmtM(x.salary)} x ${x.years}</div>`).join('')}</div>` : '<p class="small muted">No signings yet. Players decide as the days go by.</p>'}</div>
    <div class="card"><h3>Power rankings</h3><div class="small">${power.map((x,i)=>`<div>${i+1}. ${teamCrest(x.k,16)} ${teamName(x.k)}</div>`).join('')}</div></div></div>`;
}
function afterRender3(){
  if(!STATE || VIEWPLAYER || VIEWBOX) return;
  const tb = document.querySelector('.main .topbar');
  if(NAV==='dashboard' && tb){ const anchor = tb.nextElementSibling && tb.nextElementSibling.classList.contains('card') && /Contract decisions/.test(tb.nextElementSibling.textContent) ? tb.nextElementSibling : tb; anchor.insertAdjacentHTML('afterend', chemCard(STATE.userTeam)); }
  if(NAV==='roster' && tb){ const vk = VIEWTEAM || STATE.userTeam; tb.insertAdjacentHTML('afterend', chemCard(vk)); }
  if(NAV==='frontoffice' && tb) tb.insertAdjacentHTML('afterend', facilitiesCard());
  if(NAV==='freeagency' && STATE.phase==='freeagency' && tb) tb.insertAdjacentHTML('afterend', faRecapCard());
  document.querySelectorAll('[data-facup]').forEach(b=>b.onclick=()=>upgradeFacility(b.dataset.facup));
  document.querySelectorAll('.main [data-player]').forEach(e=>{ if(!e.onclick) e.onclick = ()=>{ VIEWPLAYER = e.dataset.player; render(); }; });
}
// a player page notes friendships on his team
function friendsLine(p){
  if(!p.team) return '';
  const fr = rosterOf(p.team).filter(x=>x.uid!==p.uid).map(x=>({x, f:friendship(p,x)})).filter(o=>o.f>=40).sort((a,b)=>b.f-a.f).slice(0,4);
  const pr = p.promise && ROLE_PROMISE[p.promise.role] ? `<p class="small"><b>Promised:</b> ${ROLE_PROMISE[p.promise.role].label} role</p>` : '';
  return (fr.length ? `<p class="small"><b>Friends on the team:</b> ${fr.map(o=>`<span class="click" data-player="${o.x.uid}">${esc(o.x.name)}</span> <span class="tiny muted">(${esc(friendReason(p,o.x))})</span>`).join(', ')}</p>` : '') + pr;
}
const __profileExtras3 = window.profileExtras;
window.profileExtras = function(p){ const f = friendsLine(p); return (f ? `<div class="card">${f}</div>` : '') + __profileExtras3.apply(this, arguments); };
