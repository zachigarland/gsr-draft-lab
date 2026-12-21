/* ============================== LEAGUE LAYER 5 (Dec 21, 2026) ==============================
   - NBA Cup knockout rounds now work like the real ones: quarterfinals and semifinals are
     regular-season games (each replaces one of the two teams' remaining meetings, so everyone
     still plays 82), the final doesn't count.
   - Multi-team trades (three or four teams), like 2K27's four-team trades.
   - Customize League: rename or relocate teams, change colors, move teams between conferences
     and divisions.
   - Expansion: Las Vegas and Seattle (ESPN reports both are expected to join for 2029-30), or
     right away, with an expansion draft (each team protects 8, loses at most one player). */

/* ---------- team list that survives saves ---------- */
const BASE_TEAMS = JSON.parse(JSON.stringify(TEAMS));
function restoreTeams(list){ TEAMS.length = 0; JSON.parse(JSON.stringify(list)).forEach(t=>TEAMS.push(t)); }
function snapshotTeams(){ STATE.leagueTeams = JSON.parse(JSON.stringify(TEAMS)); }
const __newGame5 = window.newGame;
window.newGame = function(){ restoreTeams(BASE_TEAMS); const r = __newGame5.apply(this, arguments); snapshotTeams(); STATE.expansion = defaultExpansion(); return r; };
const __norm5 = window.normalizeLoadedState;
window.normalizeLoadedState = function(){ restoreTeams(STATE && STATE.leagueTeams ? STATE.leagueTeams : BASE_TEAMS); const r = __norm5.apply(this, arguments); if(STATE && !STATE.expansion) STATE.expansion = defaultExpansion();
  if(STATE && STATE.expansion && !STATE.expansion.done){ const lv = STATE.expansion.teams.find(t=>t.key==='LVS'); if(lv && lv.name==='Neon'){ lv.name = 'Vipers'; lv.colors = ['#1B1B1B','#2BB673']; } }
  return r; };

/* ---------- schedule for any league shape ----------
   Each team plays every team in the other conference twice. Inside the conference it plays some
   opponents 4 times and the rest 3 times so the total is 82 (division rivals get the 4s). */
function standardShape(){
  if(TEAMS.length!==30) return false;
  const conf = c => TEAMS.filter(t=>t.conf===c);
  if(conf('East').length!==15) return false;
  const divs = {}; TEAMS.forEach(t=>divs[t.conf+t.div] = (divs[t.conf+t.div]||0)+1);
  return Object.values(divs).length===6 && Object.values(divs).every(n=>n===5);
}
function scheduleShapeOK(){
  const e = TEAMS.filter(t=>t.conf==='East').length, w = TEAMS.filter(t=>t.conf==='West').length;
  if(e!==w) return `The conferences need the same number of teams (East ${e}, West ${w}).`;
  const n = e, x = (82 - 2*n) - 3*(n-1);
  if(x<0 || x>n-1 || (x%2===1 && n%2===1)) return `An 82-game schedule doesn't work with ${n} teams per conference.`;
  return '';
}
const __buildSched5 = window.buildSchedule;
window.buildSchedule = function(){
  if(standardShape()) return __buildSched5.apply(this, arguments);
  const games = [];
  const series = (a,b,n,flip) => { for(let g=0; g<n; g++){ const homeA = (g%2===0) !== !!flip; games.push(homeA?{home:a,away:b}:{home:b,away:a}); } };
  const confs = ['East','West'];
  confs.forEach(c=>{
    const list = TEAMS.filter(t=>t.conf===c).sort((a,b)=>a.div.localeCompare(b.div) || a.key.localeCompare(b.key)).map(t=>t.key);
    const n = list.length, x = (82 - 2*TEAMS.filter(t=>t.conf!==c).length) - 3*(n-1);
    const four = new Set();
    for(let i=0;i<n;i++){
      for(let d=1; d<=Math.floor(x/2); d++){ const j = (i+d)%n; four.add([Math.min(i,j),Math.max(i,j)].join('-')); }
      if(x%2===1){ const j = (i+n/2)%n; four.add([Math.min(i,j),Math.max(i,j)].join('-')); }
    }
    for(let i=0;i<n;i++) for(let j=i+1;j<n;j++) series(list[i], list[j], four.has(i+'-'+j) ? 4 : 3, (i+j)%2);
  });
  const E = TEAMS.filter(t=>t.conf==='East').map(t=>t.key), W = TEAMS.filter(t=>t.conf==='West').map(t=>t.key);
  E.forEach(e=>W.forEach(w=>series(e,w,2)));
  shuffleArr(games);
  const TOTAL_DAYS = 172, last = {}; TEAMS.forEach(t=>last[t.key]=-9);
  const byDay = []; let pending = games;
  for(let d=1; d<=TOTAL_DAYS && pending.length; d++){
    if(d===ALL_STAR_DAY || d===ALL_STAR_DAY+1 || d===ALL_STAR_DAY-1) continue;
    const busy = new Set(), left = [];
    const daysLeft = TOTAL_DAYS - d + 1, target = Math.ceil(pending.length/Math.max(1,daysLeft));
    let k = 0;
    for(const g of pending){
      const rest = Math.min(d-last[g.home], d-last[g.away]);
      if(k < target+2 && !busy.has(g.home) && !busy.has(g.away) && (rest>1 || daysLeft<12)){
        busy.add(g.home); busy.add(g.away); last[g.home]=d; last[g.away]=d; byDay.push({home:g.home, away:g.away, day:d, played:false}); k++;
      } else left.push(g);
    }
    pending = left;
  }
  let dd = TOTAL_DAYS; pending.forEach(g=>{ dd++; byDay.push({home:g.home, away:g.away, day:dd, played:false}); });
  byDay.sort((a,b)=>a.day-b.day);
  STATE.schedule = byDay;
};

/* ---------- NBA Cup, real knockout rules ---------- */
window.drawCupGroups = function(){
  if(STATE.seasonYear===1 && standardShape()) return JSON.parse(JSON.stringify(CUP_GROUPS_2026));
  const out = {};
  ['East','West'].forEach(c=>{
    const teams = STATE.teams.filter(t=>teamInfo(t.key) && teamInfo(t.key).conf===c).sort((a,b)=>winPct(b)-winPct(a)).map(t=>t.key);
    const n = teams.length, size = n%5===0 ? 5 : 4, G = Math.round(n/size);
    const names = Array.from({length:G}, (_,i)=>`${c} ${'ABCD'[i]}`); names.forEach(x=>out[x]=[]);
    for(let pot=0; pot*G < n; pot++){ const pt = teams.slice(pot*G, pot*G+G); shuffleArr(pt); pt.forEach((k,i)=>out[names[i]].push(k)); }
  });
  return out;
};
window.cupSeeds = function(){
  const out = {};
  ['East','West'].forEach(c=>{
    const names = Object.keys(STATE.cup.groups).filter(n=>n.startsWith(c));
    const sortR = (x,y)=>(y.w-x.w)||(y.pd-x.pd)||(y.pts-x.pts)||(Math.random()-0.5);
    const winners = names.map(n=>cupTable(n)[0]).sort(sortR);
    const rest = names.flatMap(n=>cupTable(n).slice(1)).sort(sortR);
    out[c] = winners.concat(rest).slice(0,4).map(r=>r.k);
  });
  return out;
};
// turn the two teams' last remaining meeting into the knockout game, so both still play 82
function koGame(home, away, day, tag){
  let g = STATE.schedule.filter(x=>!x.played && !x.cup && x.day>day && ((x.home===home&&x.away===away)||(x.home===away&&x.away===home))).sort((a,b)=>b.day-a.day)[0];
  const oldDay = g ? g.day : null;
  if(!g){ g = {home, away, day, played:false}; STATE.schedule.push(g); }
  Object.assign(g, {home, away, day, cup:'Knockout', cupId:tag});
  STATE.schedule.filter(x=>x!==g && !x.played && x.day===day && [x.home,x.away].some(k=>k===home||k===away)).forEach(c=>{
    const free = d => d!==ALL_STAR_DAY && !STATE.schedule.some(y=>y!==c && !y.played && y.day===d && [y.home,y.away].some(k=>k===c.home||k===c.away));
    let nd = (oldDay && free(oldDay)) ? oldDay : null;
    for(let d=day+1; !nd && d<220; d++) if(free(d)) nd = d;
    c.day = nd || day+1;
  });
  STATE.schedule.sort((a,b)=>a.day-b.day);
  return g;
}
function koResult(id){
  const g = STATE.schedule.find(x=>x.cupId===id); if(!g || !g.played || !g.result) return null;
  const hs = g.result.hScore, as = g.result.aScore;
  return {home:g.home, away:g.away, hs, as, winner: hs>as ? g.home : g.away};
}
window.cupTick = function(){
  const c = STATE.cup; if(!c || c.champion || STATE.phase!=='regular') return;
  if(!c.ko && STATE.day >= 43 && cupGroupsDone()){
    const s = cupSeeds(), d1 = Math.max(CUP_DAYS.qf, STATE.day+2);
    c.ko = {seeds:s, qf:[], sf:[], final:null, real:true};
    koGame(s.East[0], s.East[3], d1, 'qf0'); koGame(s.East[1], s.East[2], d1, 'qf1');
    koGame(s.West[0], s.West[3], d1+1, 'qf2'); koGame(s.West[1], s.West[2], d1+1, 'qf3');
    logNews(`NBA Cup quarterfinals set: ${['East','West'].map(cf=>`${teamInfo(s[cf][0]).abbr} vs ${teamInfo(s[cf][3]).abbr}, ${teamInfo(s[cf][1]).abbr} vs ${teamInfo(s[cf][2]).abbr}`).join(', ')}. They count in the standings.`);
    if([...s.East, ...s.West].includes(STATE.userTeam)) cupToast('You made the NBA Cup quarterfinals.');
    return;
  }
  if(c.ko && c.ko.real){
    c.ko.qf = ['qf0','qf1','qf2','qf3'].map(koResult).filter(Boolean);
    if(c.ko.qf.length===4 && !c.ko.sfMade){
      const seedOf = k => c.ko.seeds[teamInfo(k).conf].indexOf(k);
      const pair = (a,b,id,day) => seedOf(a) <= seedOf(b) ? koGame(a,b,day,id) : koGame(b,a,day,id);
      const d2 = Math.max(CUP_DAYS.sf, STATE.day+2);
      pair(c.ko.qf[0].winner, c.ko.qf[1].winner, 'sf0', d2); pair(c.ko.qf[2].winner, c.ko.qf[3].winner, 'sf1', d2);
      c.ko.sfMade = true;
      logNews(`NBA Cup semifinals: ${c.ko.qf.map(g=>teamInfo(g.winner).abbr).join(', ')} advance.`);
    }
    c.ko.sf = ['sf0','sf1'].map(koResult).filter(Boolean);
    if(c.ko.sf.length===2 && !c.ko.final && STATE.day >= Math.max(CUP_DAYS.final, (c.ko.finalDay ||= STATE.day+2))){
      const f = cupGame(c.ko.sf[0].winner, c.ko.sf[1].winner, true);
      c.ko.final = f; c.champion = f.winner;
      const mvp = rosterOf(f.winner).filter(p=>!p.two_way).sort((a,b)=>b.ovr-a.ovr)[0];
      c.mvp = mvp ? mvp.uid : null;
      (STATE.cupHistory ||= []).push({season:STATE.seasonLabel, champ:f.winner, runner: f.winner===f.home?f.away:f.home, score:`${Math.max(f.hs,f.as)}-${Math.min(f.hs,f.as)}`, mvp: mvp ? mvp.name : ''});
      logNews(`The ${teamName(f.winner)} win the NBA Cup, ${Math.max(f.hs,f.as)}-${Math.min(f.hs,f.as)}. ${mvp ? mvp.name+' is Cup MVP.' : ''}`);
      if(f.winner===STATE.userTeam){ cupToast('You won the NBA Cup.'); rosterOf(STATE.userTeam).forEach(p=>p.morale = clamp((p.morale??70)+5,0,100)); }
    }
  }
};
const __renderCup5 = window.renderCup;
window.renderCup = function(){
  return __renderCup5.apply(this, arguments)
    .replace('Group games count in the standings. The knockout games here are extra and don\'t count.', 'Group games, quarterfinals and semifinals count in the standings (a knockout game replaces one of the two teams\' remaining meetings, so everyone still plays 82). The final doesn\'t count.')
    .replace('Group winners and one wild card per conference reach the quarterfinals', TEAMS.length===30 ? 'Group winners and one wild card per conference reach the quarterfinals' : 'The four group winners in each conference reach the quarterfinals');
};

/* ---------- multi-team trades ---------- */
let TRADE3 = null;
function t3Init(){ if(!TRADE3 || TRADE3.teams[0]!==STATE.userTeam){ const others = TEAMS.map(t=>t.key).filter(k=>k!==STATE.userTeam); TRADE3 = {teams:[STATE.userTeam, others[0], others[1]], assets:{}}; } }
function t3Assets(){
  const out = [];
  Object.entries(TRADE3.assets).forEach(([id, a])=>{
    if(!TRADE3.teams.includes(a.from) || !TRADE3.teams.includes(a.to) || a.from===a.to){ delete TRADE3.assets[id]; return; }
    if(a.kind==='p'){ const p = STATE.players.find(x=>x.uid===id.slice(2)); if(p && p.team===a.from) out.push({...a, id, p}); else delete TRADE3.assets[id]; }
    else { const tm = STATE.teams.find(t=>t.key===a.from), pk = tm && tm.picks.find(x=>x.id===id.slice(2)); if(pk) out.push({...a, id, pk}); else delete TRADE3.assets[id]; }
  });
  return out;
}
function t3Eval(){
  const A = t3Assets(), res = {};
  TRADE3.teams.forEach(tk=>{
    const outP = A.filter(a=>a.from===tk && a.p).map(a=>a.p), inP = A.filter(a=>a.to===tk && a.p).map(a=>a.p);
    const outK = A.filter(a=>a.from===tk && a.pk).map(a=>a.pk), inK = A.filter(a=>a.to===tk && a.pk).map(a=>a.pk);
    const leg = tradeLegality(tk, outP, inP);
    const r = {outP, inP, outK, inK, leg, involved: outP.length+inP.length+outK.length+inK.length>0};
    if(tk===STATE.userTeam){ r.grade = gradeForSide(sideValue(inP, inK, tk), sideValue(outP, outK, tk)); }
    else { r.ratio = r.involved ? cpuDealRatio(tk, inP, inK, outP, outK) : 1; r.ok = r.ratio >= tradeAcceptMin(); }
    res[tk] = r;
  });
  return res;
}
function t3Execute(){
  const A = t3Assets(), ev = t3Eval();
  if(!A.length) return;
  if(TRADE3.teams.some(tk=>!ev[tk].leg.legal || (tk!==STATE.userTeam && !ev[tk].ok))) return;
  STATE.tradeVersion = (STATE.tradeVersion||0) + 1;
  A.forEach(a=>{
    if(a.p){
      if(a.from===STATE.userTeam && a.p.signedByUser!=null && STATE.seasonYear - a.p.signedByUser < 1 && (a.p.years_remaining||0)>=2){ trustChange(-4, `traded ${a.p.name} months after signing him to a multi-year deal`); delete a.p.promise; }
      a.p.team = a.to; a.p.morale = 70; a.p.tradeDemand = false; a.p.lowMoraleStreak = 0;
    } else {
      const F = STATE.teams.find(t=>t.key===a.from), T = STATE.teams.find(t=>t.key===a.to);
      F.picks = F.picks.filter(x=>x!==a.pk); a.pk.movedInGame = true; T.picks.push(a.pk);
    }
  });
  const label = a => a.p ? a.p.name : `${2026+STATE.seasonYear+a.pk.year-1} R${a.pk.round}${a.pk.from!==a.from?` (${teamInfo(a.pk.from).abbr})`:''}`;
  logNews(`TRADE (${TRADE3.teams.length} teams): ` + TRADE3.teams.map(tk=>`${teamName(tk)} get ${A.filter(a=>a.to===tk).map(label).join(', ')||'nothing'}`).join('; ') + '.');
  TRADE3.assets = {}; saveGame(); showToast('Trade done.'); render();
}
function renderTrade3(){
  t3Init();
  const A = t3Assets(), ev = t3Eval(), teams = TRADE3.teams;
  const destSel = (id, from, to) => `<select data-t3dest="${id}" class="small" aria-label="Send to">${teams.filter(k=>k!==from).map(k=>`<option value="${k}" ${k===to?'selected':''}>to ${teamInfo(k).abbr}</option>`).join('')}</select>`;
  const col = (tk, i) => {
    const ro = rosterOf(tk).sort((a,b)=>b.salary-a.salary), tm = STATE.teams.find(t=>t.key===tk);
    const sel = i===0 ? `${teamCrest(tk,24)} ${teamName(tk)} <span class="muted small">(you)</span>`
      : `${teamCrest(tk,24)} <select data-t3team="${i}" class="teamselect">${TEAMS.filter(t=>t.key===tk || !teams.includes(t.key)).sort((a,b)=>a.city.localeCompare(b.city)).map(t=>`<option value="${t.key}" ${t.key===tk?'selected':''}>${t.city} ${t.name}</option>`).join('')}</select>`;
    const pRows = ro.map(p=>{
      const id = 'p:'+p.uid, a = TRADE3.assets[id];
      const locked = recentlySigned(p) || (i>0 && !p.tradeDemand && (p.tradeStatus==='untouchable' || isTeamCornerstone(p, tk)));
      return `<div class="logline" style="display:flex;gap:6px;align-items:center;opacity:${locked?0.5:1}"><input type="checkbox" data-t3="${id}" data-from="${tk}" ${a?'checked':''} ${locked?'disabled':''} aria-label="Trade ${esc(p.name)}">
        <span class="click plink" data-player="${p.uid}" style="flex:1">${esc(p.name)} <span class="muted small">${p.pos} · ${ovr2k(p)} · ${fmtM(p.salary)}</span></span>${a ? destSel(id, tk, a.to) : ''}</div>`;
    }).join('');
    const kRows = tm.picks.slice().sort((a,b)=>a.year-b.year||a.round-b.round).map(pk=>{
      const id = 'k:'+pk.id, a = TRADE3.assets[id];
      return `<div class="logline" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-t3="${id}" data-from="${tk}" ${a?'checked':''} aria-label="Trade pick"><span style="flex:1" class="small">${pickLabelUI(pk, tk)}</span>${a ? destSel(id, tk, a.to) : ''}</div>`;
    }).join('');
    return `<div class="card"><h3 class="flexrow" style="gap:6px">${sel}</h3>${i>=3 ? `<button class="small" id="t3remove">Remove team</button>` : ''}
      <div class="muted small">Players</div>${pRows}<div class="muted small" style="margin-top:8px">Picks</div>${kRows || '<div class="muted small">No picks.</div>'}</div>`;
  };
  const anyAssets = A.length>0;
  const blockers = [];
  teams.forEach(tk=>{ const r = ev[tk]; if(!r.involved && anyAssets) blockers.push(`${teamName(tk)} isn't sending or getting anything.`);
    if(!r.leg.legal) blockers.push(`${teamName(tk)}: ${r.leg.reasons.join(' ')}`);
    if(tk!==STATE.userTeam && r.involved && !r.ok) blockers.push(`${teamName(tk)} says no: they don't get enough back.`); });
  const summary = teams.map(tk=>{ const r = ev[tk];
    const gets = [...r.inP.map(p=>p.name), ...r.inK.map(pk=>pickLabelUI(pk, tk))], gives = [...r.outP.map(p=>p.name), ...r.outK.map(pk=>pickLabelUI(pk, tk))];
    const verdict = tk===STATE.userTeam ? `Your grade: <b>${r.grade.label}</b>` : r.involved ? `Their read: <b style="color:${r.ok?'var(--gm-good)':'var(--gm-bad)'}">${tradeGradeLabel(r.ratio)}</b> ${r.ok?'(would accept)':'(would refuse)'}` : '';
    return `<div><b>${teamCrest(tk,18)} ${teamName(tk)}</b><div class="small">Gets: ${gets.join(', ')||'<span class="muted">nothing</span>'} (${fmtM(sum(r.inP,p=>p.salary))})</div><div class="small">Sends: ${gives.join(', ')||'<span class="muted">nothing</span>'} (${fmtM(sum(r.outP,p=>p.salary))})</div><div class="small">${verdict}</div></div>`; }).join('');
  return `<div class="card"><h3>Multi-team trade</h3><p class="small">Pick what each team sends and where it goes. Every team must match salaries on its own and stay at 15 or fewer players, and each CPU team has to like what it gets back. Up to four teams.</p>
      ${teams.length<4 ? `<button class="small" id="t3add">Add a fourth team</button>` : ''}</div>
    <div class="grid cols-${teams.length}">${teams.map(col).join('')}</div>
    <div class="card"><h3>Summary</h3><div class="grid cols-${teams.length}">${summary}</div>
      ${blockers.length && anyAssets ? `<div style="color:var(--gm-bad);margin-top:8px" class="small">${blockers.map(esc).join('<br>')}</div>` : ''}
      <div style="margin-top:10px"><button class="primary" id="t3go" ${anyAssets && !blockers.length ? '' : 'disabled'}>Make the trade</button> <button id="t3clear">Clear</button></div></div>`;
}
function bindTrade3(){
  document.querySelectorAll('[data-t3]').forEach(cb=>cb.onchange=()=>{
    const id = cb.dataset.t3, from = cb.dataset.from;
    if(cb.checked){ const to = from===STATE.userTeam ? TRADE3.teams[1] : STATE.userTeam; TRADE3.assets[id] = {kind:id[0], from, to}; }
    else delete TRADE3.assets[id];
    render(); });
  document.querySelectorAll('[data-t3dest]').forEach(s=>s.onchange=()=>{ TRADE3.assets[s.dataset.t3dest].to = s.value; render(); });
  document.querySelectorAll('[data-t3team]').forEach(s=>s.onchange=()=>{ const i = +s.dataset.t3team; TRADE3.teams[i] = s.value; render(); });
  const b = id => document.getElementById(id);
  if(b('t3add')) b('t3add').onclick = ()=>{ const k = TEAMS.map(t=>t.key).find(x=>!TRADE3.teams.includes(x)); TRADE3.teams.push(k); render(); };
  if(b('t3remove')) b('t3remove').onclick = ()=>{ TRADE3.teams = TRADE3.teams.slice(0,3); render(); };
  if(b('t3clear')) b('t3clear').onclick = ()=>{ TRADE3.assets = {}; render(); };
  if(b('t3go')) b('t3go').onclick = t3Execute;
}

/* ---------- expansion ---------- */
function defaultExpansion(){
  return {mode:'off', joinYear:4, done:false,
    teams:[{key:'SEA', abbr:'SEA', city:'Seattle', name:'SuperSonics', conf:'West', div:'Northwest', colors:['#00653A','#FFC200']},
           {key:'LVS', abbr:'LV', city:'Las Vegas', name:'Vipers', conf:'West', div:'Pacific', colors:['#1B1B1B','#2BB673']}],
    move:{key:'MEM', conf:'East', div:'Southeast'}};
}
function expansionDue(){ const e = STATE.expansion; return e && e.mode!=='off' && !e.done && STATE.seasonYear === e.joinYear-1; }
function expansionJoinLabel(e){ const y = 2025 + e.joinYear; return `${y}-${String((y+1)%100).padStart(2,'0')}`; }
function addExpansionTeams(){
  const e = STATE.expansion;
  if(e.move && e.move.key){ const t = TEAMS.find(x=>x.key===e.move.key); if(t){ t.conf = e.move.conf; t.div = e.move.div; } }
  const relYears = [...new Set(STATE.teams.flatMap(t=>t.picks.map(p=>p.year)))].filter(y=>y>=2).sort((a,b)=>a-b);
  e.teams.forEach(nt=>{
    if(TEAMS.find(t=>t.key===nt.key)) return;
    TEAMS.push(JSON.parse(JSON.stringify(nt)));
    const picks = []; relYears.forEach(y=>[1,2].forEach(r=>picks.push({id:uid(), year:y, round:r, from:nt.key})));
    STATE.teams.push({key:nt.key, wins:0, losses:0, streak:0, lastTen:[], picks});
    STATE.frontOffice[nt.key] = randomCpuFO();
    STATE.teamCoach[nt.key] = (STATE.coachPool && STATE.coachPool.length) ? STATE.coachPool.shift() : genCoach();
    (STATE.chem ||= {})[nt.key] = 40; facOf(nt.key);
  });
  snapshotTeams();
  STATE.tradeVersion = (STATE.tradeVersion||0) + 1;
}
function expansionPool(){
  const draftYear = 2026 + STATE.seasonYear, newKeys = STATE.expansion.teams.map(t=>t.key);
  return STATE.players.filter(p=>p.team && !newKeys.includes(p.team) && !p.two_way && (p.years_remaining||0)>=2 && p.draft_year!==draftYear && !p.retired);
}
function cpuProtect(tk){ return rosterOf(tk).filter(p=>!p.two_way).sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0,8).map(p=>p.uid); }
function runExpansionDraft(){
  const e = STATE.expansion, d = STATE.expDraft;
  const userProt = new Set(d.protect||[]);
  const prot = new Set(userProt);
  STATE.teams.forEach(t=>{ if(t.key!==STATE.userTeam && !e.teams.some(x=>x.key===t.key)) cpuProtect(t.key).forEach(u=>prot.add(u)); });
  const pool = expansionPool().filter(p=>!prot.has(p.uid));
  const lostFrom = new Set(), order = e.teams.map(t=>t.key); if(Math.random()<0.5) order.reverse();
  d.picks = [];
  for(let round=0; round<14; round++){
    const seq = round%2===0 ? order : order.slice().reverse();
    seq.forEach(tk=>{
      const avail = pool.filter(p=>p.team && !lostFrom.has(p.team) && !e.teams.some(x=>x.key===p.team) && teamSalaryTotal(tk) + p.salary <= CBA.TAX);
      if(!avail.length) return;
      const pick = avail.sort((a,b)=>playerTradeValue(b)*(b.age<=27?1.15:1) - playerTradeValue(a)*(a.age<=27?1.15:1))[0];
      lostFrom.add(pick.team); d.picks.push({team:tk, uid:pick.uid, name:pick.name, from:pick.team, ovr:ovr2k(pick)});
      pick.lastTeam = pick.team; pick.team = tk; pick.morale = 65; pick.tradeDemand = false;
    });
  }
  d.stage = 'done'; e.done = true;
  const mine = d.picks.find(x=>x.from===STATE.userTeam);
  logNews(`Expansion draft: ${e.teams.map(t=>`the ${t.city} ${t.name} take ${d.picks.filter(x=>x.team===t.key).length} players`).join(' and ')}.${mine ? ` You lose ${mine.name}.` : ' You lose nobody.'}`);
  STATE.tradeVersion = (STATE.tradeVersion||0) + 1;
  faStartMarket(); saveGame(); render();
}
const __beginFA5 = window.beginFreeAgency;
window.beginFreeAgency = function(){
  const r = __beginFA5.apply(this, arguments);
  if(expansionDue()){
    STATE.faMarket = null;
    addExpansionTeams();
    STATE.expDraft = {stage:'protect', protect: cpuProtect(STATE.userTeam)};
    logNews(`The ${STATE.expansion.teams.map(t=>t.city+' '+t.name).join(' and the ')} join the league for ${expansionJoinLabel(STATE.expansion)}. Protect up to 8 players before the expansion draft.`);
    STATE.flowEvent = {phase:'freeagency', title:'Expansion draft', body:`The ${STATE.expansion.teams.map(t=>t.city+' '+t.name).join(' and the ')} join the league. Each team protects up to 8 players under contract and can lose at most one. Pick your 8, then run the draft. Free agency opens after it.`, buttons:[{label:'Pick protections', nav:'expansion'}]};
  }
  return r;
};
function expansionPending(){ return STATE.expDraft && STATE.expDraft.stage==='protect'; }
const __simCtl5 = window.renderSimControls;
window.renderSimControls = function(){ if(STATE.phase==='freeagency' && expansionPending()) return `<button class="primary" id="btnExpGo">Expansion Draft</button>`; return __simCtl5.apply(this, arguments); };
function renderExpansion(){
  const e = STATE.expansion, d = STATE.expDraft;
  if(!d) return `<div class="card"><h3>Expansion draft</h3><p>${e && e.mode!=='off' ? `Set for the ${expansionJoinLabel(e)} offseason, right after the draft. Change it under Customize League.` : 'Expansion is off. Turn it on under Customize League.'}</p></div>`;
  if(d.stage==='done') return `<div class="card"><h3>Expansion draft results</h3><div class="grid cols-2">${e.teams.map(t=>`<div><h4>${teamCrest(t.key,20)} ${esc(t.city+' '+t.name)}</h4>${d.picks.filter(x=>x.team===t.key).map((x,i)=>`<div class="small">${i+1}. <span class="click" data-player="${x.uid}">${esc(x.name)}</span> (${x.ovr}) from ${teamInfo(x.from).abbr}</div>`).join('')}</div>`).join('')}</div></div>`;
  const ro = rosterOf(STATE.userTeam).filter(p=>!p.two_way).sort((a,b)=>b.ovr-a.ovr), prot = new Set(d.protect), pool = new Set(expansionPool().map(p=>p.uid));
  return `<div class="card"><h3>Expansion draft: protect your players</h3>
    <p class="small">Protect up to 8. Unprotected players under contract can be taken, but you lose at most one. Two-way players, this year's draft picks and players without a contract for next season are safe.</p>
    <p class="small">Protected: <b>${prot.size}</b> of 8</p>
    <div class="tablewrap"><table><thead><tr><th>Protect</th><th>Player</th><th>Pos</th><th>Age</th><th>OVR</th><th class="right">Salary</th><th>Years</th></tr></thead><tbody>
    ${ro.map(p=>`<tr><td>${pool.has(p.uid) ? `<input type="checkbox" data-protect="${p.uid}" ${prot.has(p.uid)?'checked':''} aria-label="Protect ${esc(p.name)}">` : '<span class="tiny muted">exempt</span>'}</td><td class="click" data-player="${p.uid}">${esc(p.name)}</td><td>${p.pos}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td><td class="right">${fmtM(p.salary)}</td><td>${p.years_remaining}</td></tr>`).join('')}
    </tbody></table></div><button class="primary" id="btnExpRun" style="margin-top:10px">Run the expansion draft</button></div>`;
}

/* ---------- Customize League ---------- */
let CUST = null;
function custEditable(){ return ['offseason','draft','freeagency'].includes(STATE.phase) || (STATE.phase==='regular' && STATE.day===0); }
function renderCustomize(){
  if(!CUST) CUST = {teams: JSON.parse(JSON.stringify(TEAMS)), exp: JSON.parse(JSON.stringify(STATE.expansion || defaultExpansion()))};
  const ed = custEditable(), dis = ed ? '' : 'disabled';
  const divsOf = c => [...new Set(CUST.teams.filter(t=>t.conf===c).map(t=>t.div).concat(c==='East'?['Atlantic','Central','Southeast']:['Northwest','Pacific','Southwest']))];
  const row = (t, i) => `<tr><td>${teamCrest(t.key,22)}</td>
    <td><input ${dis} data-ct="${i}:city" value="${esc(t.city)}" style="width:120px" aria-label="City"></td>
    <td><input ${dis} data-ct="${i}:name" value="${esc(t.name)}" style="width:120px" aria-label="Name"></td>
    <td><input ${dis} data-ct="${i}:abbr" value="${esc(t.abbr)}" maxlength="3" style="width:50px" aria-label="Abbreviation"></td>
    <td><select ${dis} data-ct="${i}:conf" aria-label="Conference"><option ${t.conf==='East'?'selected':''}>East</option><option ${t.conf==='West'?'selected':''}>West</option></select></td>
    <td><select ${dis} data-ct="${i}:div" aria-label="Division">${divsOf(t.conf).map(d=>`<option ${d===t.div?'selected':''}>${d}</option>`).join('')}</select></td>
    <td><input ${dis} type="color" data-ct="${i}:c0" value="${t.colors[0]}" aria-label="Main color"> <input ${dis} type="color" data-ct="${i}:c1" value="${t.colors[1]||t.colors[0]}" aria-label="Second color"></td></tr>`;
  const confTable = c => `<div class="card"><h3>${c}ern Conference (${CUST.teams.filter(t=>t.conf===c).length})</h3><div class="tablewrap"><table><thead><tr><th></th><th>City</th><th>Name</th><th>Abbr</th><th>Conf</th><th>Division</th><th>Colors</th></tr></thead>
    <tbody>${CUST.teams.map((t,i)=>[t,i]).filter(([t])=>t.conf===c).sort((a,b)=>a[0].div.localeCompare(b[0].div)||a[0].city.localeCompare(b[0].city)).map(([t,i])=>row(t,i)).join('')}</tbody></table></div></div>`;
  const ex = CUST.exp, exLocked = ex.done || STATE.expDraft;
  const expRow = (t, i) => `<tr><td><input ${exLocked?'disabled':''} data-ce="${i}:city" value="${esc(t.city)}" style="width:110px" aria-label="City"></td><td><input ${exLocked?'disabled':''} data-ce="${i}:name" value="${esc(t.name)}" style="width:110px" aria-label="Name"></td>
    <td><input ${exLocked?'disabled':''} data-ce="${i}:abbr" value="${esc(t.abbr)}" maxlength="3" style="width:50px" aria-label="Abbreviation"></td>
    <td><select ${exLocked?'disabled':''} data-ce="${i}:conf" aria-label="Conference"><option ${t.conf==='East'?'selected':''}>East</option><option ${t.conf==='West'?'selected':''}>West</option></select></td>
    <td><select ${exLocked?'disabled':''} data-ce="${i}:div" aria-label="Division">${divsOf(t.conf).map(d=>`<option ${d===t.div?'selected':''}>${d}</option>`).join('')}</select></td>
    <td><input ${exLocked?'disabled':''} type="color" data-ce="${i}:c0" value="${t.colors[0]}" aria-label="Main color"> <input ${exLocked?'disabled':''} type="color" data-ce="${i}:c1" value="${t.colors[1]}" aria-label="Second color"></td></tr>`;
  return `<div class="card"><h3>Customize League</h3>
      <p class="small">Rename or relocate teams, change colors, and move teams between conferences and divisions. ${ed ? 'Changes apply when you save.' : '<b>Changes open in the offseason</b> (or before opening night of a new league).'} Conferences need the same number of teams. The schedule adapts to any division setup and still comes out to 82 games.</p>
      ${ed ? `<button class="primary" id="custSave">Save league</button> <button id="custReset">Undo changes</button> <span class="small" id="custMsg" style="color:var(--gm-bad)"></span>` : ''}</div>
    <div class="card"><h3>Expansion</h3>
      <p class="small">ESPN reported on Dec. 16, 2026 that Las Vegas and Seattle are expected to join for the 2029-30 season, making 32 teams, with Minnesota or Memphis likely moving East. Each existing team protects 8 players and loses at most one in the expansion draft. Expansion teams get their own picks from the next draft on.</p>
      ${exLocked ? `<p class="small"><b>${ex.done ? 'Expansion is done.' : 'The expansion draft is under way.'}</b></p>` : `
      <p><label><input type="radio" name="expmode" value="off" ${ex.mode==='off'?'checked':''}> Off</label>
         <label style="margin-left:12px"><input type="radio" name="expmode" value="real" ${ex.mode==='real'?'checked':''}> Reported plan: join for 2029-30</label>
         <label style="margin-left:12px"><input type="radio" name="expmode" value="next" ${ex.mode==='next'?'checked':''}> Join next season</label></p>
      <div class="tablewrap"><table><thead><tr><th>City</th><th>Name</th><th>Abbr</th><th>Conf</th><th>Division</th><th>Colors</th></tr></thead><tbody>${ex.teams.map(expRow).join('')}</tbody></table></div>
      <p class="small">Realignment when they join: <select id="ceMove" aria-label="Team moving to the East"><option value="">No team moves</option>${CUST.teams.filter(t=>t.conf==='West').map(t=>`<option value="${t.key}" ${ex.move && ex.move.key===t.key?'selected':''}>${t.city} ${t.name} moves East</option>`).join('')}</select>
        <select id="ceMoveDiv" aria-label="New division">${['Atlantic','Central','Southeast'].map(d=>`<option ${ex.move && ex.move.div===d?'selected':''}>${d}</option>`).join('')}</select></p>
      <button class="primary" id="expSave">Save expansion</button> <span class="small" id="expMsg"></span>`}</div>
    ${confTable('East')}${confTable('West')}`;
}
function bindCustomize(){
  document.querySelectorAll('[data-ct]').forEach(inp=>inp.onchange=()=>{
    const [i, f] = inp.dataset.ct.split(':'), t = CUST.teams[+i];
    if(f==='c0') t.colors[0] = inp.value; else if(f==='c1') t.colors[1] = inp.value;
    else if(f==='abbr') t.abbr = inp.value.toUpperCase().slice(0,3);
    else { t[f] = inp.value; if(f==='conf') t.div = (t.conf==='East'?'Atlantic':'Northwest'); }
    render(); });
  document.querySelectorAll('[data-ce]').forEach(inp=>inp.onchange=()=>{
    const [i, f] = inp.dataset.ce.split(':'), t = CUST.exp.teams[+i];
    if(f==='c0') t.colors[0] = inp.value; else if(f==='c1') t.colors[1] = inp.value;
    else if(f==='abbr') t.abbr = inp.value.toUpperCase().slice(0,3);
    else { t[f] = inp.value; if(f==='conf') t.div = (t.conf==='East'?'Atlantic':'Northwest'); }
    render(); });
  document.querySelectorAll('input[name="expmode"]').forEach(r=>r.onchange=()=>{ CUST.exp.mode = r.value; render(); });
  const mv = document.getElementById('ceMove'), md = document.getElementById('ceMoveDiv');
  if(mv) mv.onchange = ()=>{ CUST.exp.move = mv.value ? {key:mv.value, conf:'East', div:md ? md.value : 'Southeast'} : null; render(); };
  if(md) md.onchange = ()=>{ if(CUST.exp.move) CUST.exp.move.div = md.value; };
  const b = id => document.getElementById(id);
  if(b('custReset')) b('custReset').onclick = ()=>{ CUST = null; render(); };
  if(b('custSave')) b('custSave').onclick = ()=>{
    const keep = JSON.parse(JSON.stringify(TEAMS));
    restoreTeams(CUST.teams);
    const err = scheduleShapeOK();
    if(err){ restoreTeams(keep); b('custMsg').textContent = err; return; }
    snapshotTeams();
    if(STATE.phase==='regular' && STATE.day===0){ buildSchedule(); setupCup(); }
    STATE.tradeVersion = (STATE.tradeVersion||0) + 1;
    logNews('League settings updated: team names, colors and alignment.'); saveGame(); CUST = null; showToast('League saved.'); render(); };
  if(b('expSave')) b('expSave').onclick = ()=>{
    const ex = CUST.exp;
    // with the two new teams the league must still split evenly
    const sim = JSON.parse(JSON.stringify(TEAMS));
    if(ex.mode!=='off'){
      if(ex.move && ex.move.key){ const t = sim.find(x=>x.key===ex.move.key); if(t){ t.conf='East'; t.div=ex.move.div; } }
      ex.teams.forEach(t=>sim.push(t));
      const keep = JSON.parse(JSON.stringify(TEAMS)); restoreTeams(sim); const err = scheduleShapeOK(); restoreTeams(keep);
      if(err){ b('expMsg').textContent = 'With the new teams: ' + err; b('expMsg').style.color = 'var(--gm-bad)'; return; }
      if(new Set(sim.map(t=>t.abbr)).size !== sim.length){ b('expMsg').textContent = 'Every team needs its own abbreviation.'; return; }
    }
    const lateInYear = ['freeagency','resigning'].includes(STATE.phase);
    ex.joinYear = ex.mode==='real' ? Math.max(4, STATE.seasonYear + (lateInYear?2:1)) : STATE.seasonYear + (lateInYear?2:1);
    STATE.expansion = JSON.parse(JSON.stringify(ex));
    logNews(ex.mode==='off' ? 'Expansion is off.' : `Expansion set: ${ex.teams.map(t=>t.city+' '+t.name).join(' and ')} join for ${expansionJoinLabel(ex)}. The expansion draft follows that offseason's draft.`);
    saveGame(); CUST = null; showToast('Expansion saved.'); render(); };
}

/* ---------- draft and lottery with any number of teams ---------- */
const __cdo5 = window.computeDraftOrder;
window.computeDraftOrder = function(){
  const order = __cdo5.apply(this, arguments);
  if(STATE.lotteryInfo && STATE.lotteryInfo.teams) STATE.lotteryOrder16 = order.slice(0, STATE.lotteryInfo.teams.length);
  return order;
};

/* ---------- meetings: vote threshold scales with the league ---------- */
const __resolveMeeting5 = window.resolveMeeting;
window.resolveMeeting = function(){
  const m = STATE.meeting; if(!m || m.done) return;
  const n = STATE.teams.length, need = Math.ceil(n*23/30), defs = meetingProposals();
  m.props.forEach(pr=>{
    let yes = 0;
    STATE.teams.forEach(t=>{ if(t.key===STATE.userTeam){ if(pr.vote===true) yes++; } else if(teamVote(t.key, pr)) yes++; });
    pr.yes = yes; pr.no = n - yes; pr.passed = yes >= need;
    const d = defs.find(x=>x.id===pr.id); if(d) d.apply(pr.passed);
    logNews(`League meetings: "${pr.text}" ${pr.passed ? 'PASSED' : 'was rejected'}, ${yes}-${n-yes}.`);
  });
  m.done = true;
};
const __renderMeet5 = window.renderMeetings;
window.renderMeetings = function(){ const n = STATE.teams.length; return __renderMeet5.apply(this, arguments).replace(/23 of 30/g, `${Math.ceil(n*23/30)} of ${n}`); };

/* ---------- pages and hooks ---------- */
const __renderPage5 = window.renderPage;
window.renderPage = function(){
  if(!VIEWPLAYER && !VIEWBOX){
    if(NAV==='trade3') return renderTrade3();
    if(NAV==='customize') return renderCustomize();
    if(NAV==='expansion') return renderExpansion();
    if(NAV==='freeagency' && STATE.phase==='freeagency' && expansionPending()) return renderExpansion();
  }
  return __renderPage5.apply(this, arguments);
};
function afterRender5(){
  if(!STATE) return;
  const nav = document.querySelector('.sidebar');
  const after = (re, id, label, nv) => {
    if(!nav || document.getElementById(id)) return;
    const item = [...nav.querySelectorAll('.navbtn')].find(n=>re.test(n.textContent)); if(!item) return;
    item.insertAdjacentHTML('afterend', `<div class="navbtn ${NAV===nv?'active':''}" id="${id}">${label}</div>`);
    document.getElementById(id).onclick = ()=>{ NAV = nv; VIEWPLAYER = null; VIEWBOX = null; SIDEBAR_OPEN = false; render(); };
  };
  after(/^Trade Finder/, 'navT3', 'Multi-Team Trade', 'trade3');
  after(/^Front Office/, 'navCust', 'Customize League', 'customize');
  if(STATE.expDraft || (STATE.expansion && STATE.expansion.mode!=='off')) after(/^Customize League/, 'navExp', `Expansion Draft${expansionPending()?' •':''}`, 'expansion');
  if(NAV==='trade3' && !VIEWPLAYER) bindTrade3();
  if(NAV==='customize' && !VIEWPLAYER) bindCustomize();
  document.querySelectorAll('[data-protect]').forEach(cb=>cb.onchange=()=>{
    const s = new Set(STATE.expDraft.protect); cb.checked ? s.add(cb.dataset.protect) : s.delete(cb.dataset.protect);
    if(s.size>8){ s.delete(cb.dataset.protect); showToast('You can protect 8 players.'); }
    STATE.expDraft.protect = [...s]; saveGame(); render(); });
  const go = document.getElementById('btnExpGo'); if(go) go.onclick = ()=>{ NAV = 'expansion'; VIEWPLAYER = null; render(); };
  const run = document.getElementById('btnExpRun'); if(run) run.onclick = runExpansionDraft;
  document.querySelectorAll('.main [data-player]').forEach(e=>{ if(!e.onclick) e.onclick = ev=>{ ev.preventDefault(); VIEWPLAYER = e.dataset.player; render(); }; });
}
