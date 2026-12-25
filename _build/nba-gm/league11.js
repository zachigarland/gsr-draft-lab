/* ---------- Pass 10, part 2: staff and budget, and running more than one team ----------
   Staff: every team has an offense coach, a defense coach, a player development coach, a head
   trainer and a head scout (fictional people), paid out of a staff budget that ownership sets.
   Their ratings drive the old Front Office levels (development, medical, scouting) and the two
   assistants add a little to the team in games. Multi-team: you can run several teams. The CPU
   leaves those teams alone, and your job security, owner and achievements follow your main team. */

/* ===== teams you control ===== */
function controlled(){
  if(!STATE) return [];
  if(!Array.isArray(STATE.controlled) || !STATE.controlled.length) STATE.controlled = [STATE.userTeam];
  if(!STATE.mainTeam) STATE.mainTeam = STATE.controlled[0];
  if(!STATE.controlled.includes(STATE.userTeam)) STATE.controlled.push(STATE.userTeam);
  return STATE.controlled;
}
function isHuman(k){ return !!STATE && !!k && (k===STATE.userTeam || (STATE.controlled||[]).includes(k)); }
function withTeam(k, fn){ const act = STATE.userTeam; if(k===act) return fn(); STATE.userTeam = k; try { return fn(); } finally { if(STATE.userTeam===k) STATE.userTeam = act; } }
function withMain(fn){ controlled(); return withTeam(STATE.mainTeam, fn); }
function switchActive(k, quiet){
  if(!isHuman(k) || k===STATE.userTeam) return;
  STATE.userTeam = k; VIEWTEAM = k; VIEWPLAYER = null; VIEWBOX = null;
  if(typeof TRADE_UI!=='undefined' && TRADE_UI){ TRADE_UI.teamB = null; TRADE_UI.giveA = []; TRADE_UI.giveB = []; TRADE_UI.picksA = []; TRADE_UI.picksB = []; }
  if(typeof TRADE3!=='undefined') TRADE3 = null;
  if(typeof OFFER_UI!=='undefined') OFFER_UI = null;
  if(!quiet){ NAV = 'dashboard'; STATE.flowEvent = null; }
  showToast(`Now running the ${teamName(k)}.`);
  saveGame(); render();
}
function setControl(k, on){
  controlled();
  if(k===STATE.mainTeam) return;
  if(on && !STATE.controlled.includes(k)) STATE.controlled.push(k);
  if(!on){ STATE.controlled = STATE.controlled.filter(x=>x!==k); if(STATE.userTeam===k){ STATE.userTeam = STATE.mainTeam; VIEWTEAM = STATE.mainTeam; } }
  logNews(on ? `You now also run the ${teamName(k)}.` : `The ${teamName(k)} go back to the CPU.`);
  saveGame(); render();
}
// a new main job: the old main team goes back to the CPU
function afterNewJob(old, k){
  controlled();
  STATE.controlled = STATE.controlled.filter(x=>x!==old && x!==k); STATE.controlled.unshift(k);
  STATE.mainTeam = k;
}
// the career (job security, owner, achievements) follows the main team
const __seat11 = window.evaluateGMSeat;
window.evaluateGMSeat = function(){ const a = arguments; return withMain(()=>__seat11.apply(this, a)); };
const __ach11 = window.checkSeasonAchievements;
window.checkSeasonAchievements = function(){ const a = arguments; return withMain(()=>__ach11.apply(this, a)); };
// trades between two teams you run: you are both sides, so only the CBA rules apply
const __cdr11 = window.cpuDealRatio;
window.cpuDealRatio = function(tk){ if(STATE && tk!==STATE.userTeam && isHuman(tk)) return 9; return __cdr11.apply(this, arguments); };
// roster limits for the other teams you run stop the sim too
function humanRosterIssue(){
  if(!STATE || STATE.phase!=='regular') return null;
  for(const k of controlled()){ if(k===STATE.userTeam) continue; const n = standardCount(k); if(n<13) return {k, n, kind:'short'}; if(n>15) return {k, n, kind:'long'}; }
  return null;
}
const __short11 = window.userRosterShort;
window.userRosterShort = function(){ return __short11.apply(this, arguments) || !!humanRosterIssue(); };
const __shortNote11 = window.rosterShortNotice;
window.rosterShortNotice = function(){
  if(__short11.apply(this, [])) return __shortNote11.apply(this, arguments);
  const is = humanRosterIssue(); if(!is) return __shortNote11.apply(this, arguments);
  STATE.flowEvent = {phase:STATE.phase, title:`${teamName(is.k)} roster`, body: is.kind==='short'
      ? `The ${teamName(is.k)}, a team you run, have ${is.n} players on standard contracts. Teams need at least 13.`
      : `The ${teamName(is.k)}, a team you run, have ${is.n} players on standard contracts. The limit is 15.`,
    buttons:[{label:`Switch to the ${teamName(is.k)}`, custom:()=>switchActive(is.k)},
      {label: is.kind==='short' ? 'Sign minimum players for them' : 'Waive their lowest-rated players', custom:()=>{
        withTeam(is.k, ()=>{ if(is.kind==='short') autoFillUserRoster(); else { let g = 0; while(standardCount(is.k) > 15 && g++ < 5){ const cut = rosterOf(is.k).filter(p=>!p.two_way).sort((a,b)=>(a.ovr-b.ovr)||(a.salary-b.salary))[0]; if(!cut) break; waivePlayer(cut, 100, false); } } });
        saveGame(); render(); }},
      {label:'Cancel'}]};
  render();
};
function controlCard(){
  controlled();
  const teams = STATE.teams.slice().sort((a,b)=>teamName(a.key).localeCompare(teamName(b.key)));
  return `<div class="card"><h3>Teams you run</h3>
    <p class="small">Check a team to run it yourself. The CPU won't trade, sign, cut, draft or hire staff for teams you run, and their draft picks wait for you. Switch between them with the team menu at the top of the page. Your job security, owner and achievements follow your main team, the ${teamName(STATE.mainTeam)}.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:4px 12px">${teams.map(t=>{ const on = STATE.controlled.includes(t.key), main = t.key===STATE.mainTeam;
      return `<label class="small"><input type="checkbox" data-ctrl="${t.key}" ${on?'checked':''} ${main?'disabled':''}> ${teamCrest(t.key,14)} ${esc(teamName(t.key))}${main?' <span class="tiny muted">(main)</span>':''}${t.key===STATE.userTeam && !main?' <span class="tiny muted">(active)</span>':''}</label>`; }).join('')}</div></div>`;
}

/* ===== staff ===== */
const STAFF_ROLES = {
  offense:     {label:'Offense coach'},
  defense:     {label:'Defense coach'},
  development: {label:'Player development coach'},
  trainer:     {label:'Head trainer'},
  scout:       {label:'Head scout'},
};
const STAFF_ORDER = ['offense','defense','development','trainer','scout'];
function staffSalary(r){ return Math.round((300000 + (r-40)/55*2700000)/50000)*50000; }
function genStaffer(role, center){
  const rating = clamp(Math.round(center + (Math.random()-0.5)*16), 38, 95);
  return {uid:uid(), role, name:choice(COACH_FIRST)+' '+choice(COACH_LAST), rating, age:randInt(30, 64), salary:staffSalary(rating), years:randInt(1,4)};
}
function foLevel(s){ return s ? clamp(Math.round((s.rating-40)/11), 0, 5) : 0; }
function staffEdge(s){ return s ? clamp((s.rating-60)/35*0.35, -0.25, 0.35) : -0.25; }   // team strength; no coach at all hurts
function staffOf(tk){ STATE.staff ||= {}; return STATE.staff[tk] ||= {}; }
function syncFO(tk){ const st = staffOf(tk); STATE.frontOffice[tk] = Object.assign(STATE.frontOffice[tk]||{}, {scouting:foLevel(st.scout), development:foLevel(st.development), medical:foLevel(st.trainer)}); }
function staffBudget(tk){
  const tr = STATE.poTrackLast, wins = tr && tr.wins ? (tr.wins[tk]||0) : 0;
  let b = FO_BUDGET_ANNUAL + Math.min(2e6, wins*5e5);
  if(isHuman(tk)) b += ({easy:1e6, medium:0, hard:-1e6})[STATE.difficulty||'medium'] || 0;
  return b;
}
function staffSpend(tk){ const st = staffOf(tk); return STAFF_ORDER.reduce((s,r)=>s + (st[r] ? st[r].salary : 0), 0) + ((STATE.staffDead||{})[tk]||0); }
function fitBudget(tk){
  let g = 0;
  while(staffSpend(tk) > staffBudget(tk) && g++ < 20){
    const st = staffOf(tk), r = STAFF_ORDER.filter(x=>st[x]).sort((a,b)=>st[b].salary-st[a].salary)[0]; if(!r) break;
    st[r] = genStaffer(r, st[r].rating - 10);
  }
}
function refillStaffPool(){
  STATE.staffPool ||= [];
  STAFF_ORDER.forEach(r=>{ let n = STATE.staffPool.filter(s=>s.role===r).length; while(n++ < 7) STATE.staffPool.push(genStaffer(r, randInt(45, 86))); });
  if(STATE.staffPool.length > 60) STATE.staffPool = STATE.staffPool.sort((a,b)=>b.rating-a.rating).slice(0, 60);
}
function initStaff(){
  STATE.staff = {}; STATE.staffPool = []; STATE.staffDead = {};
  STATE.teams.forEach(t=>{
    const fo = STATE.frontOffice[t.key] || {scouting:2, development:2, medical:2}, st = staffOf(t.key);
    st.offense = genStaffer('offense', randInt(54,76)); st.defense = genStaffer('defense', randInt(54,76));
    st.development = genStaffer('development', 40 + (fo.development||0)*11);
    st.trainer = genStaffer('trainer', 40 + (fo.medical||0)*11);
    st.scout = genStaffer('scout', 40 + (fo.scouting||0)*11);
    fitBudget(t.key); syncFO(t.key);
  });
  refillStaffPool();
}
function ensureStaff(){
  if(!STATE) return;
  if(!STATE.staff){ initStaff(); return; }
  // a team added later (expansion) gets a staff of its own
  STATE.teams.forEach(t=>{ if(STATE.staff[t.key]) return; const st = staffOf(t.key); STAFF_ORDER.forEach(r=>st[r] = genStaffer(r, randInt(50,68))); fitBudget(t.key); syncFO(t.key); });
  refillStaffPool();
}
function releaseStaff(tk, role, inSeason){
  const st = staffOf(tk), cur = st[role]; if(!cur) return;
  if(inSeason){ STATE.staffDead ||= {}; STATE.staffDead[tk] = (STATE.staffDead[tk]||0) + cur.salary; }
  st[role] = null; cur.years = randInt(1,3); STATE.staffPool.push(cur);
}
function inSeasonNow(){ return ['regular','playoffs'].includes(STATE.phase); }
function hireStaff(uidv){
  const s = (STATE.staffPool||[]).find(x=>x.uid===uidv); if(!s) return;
  const tk = STATE.userTeam, st = staffOf(tk), cur = st[s.role], inSeason = inSeasonNow();
  const after = staffSpend(tk) - (cur && !inSeason ? cur.salary : 0) + s.salary;   // during the season the man you replace is still paid
  if(after > staffBudget(tk)){ showToast(`Not enough staff budget: that would be ${fmtM(after)} of ${fmtM(staffBudget(tk))}.`); return; }
  if(cur) releaseStaff(tk, s.role, inSeason);
  st[s.role] = s; STATE.staffPool = STATE.staffPool.filter(x=>x!==s);
  syncFO(tk); logNews(`You hired ${s.name} as ${STAFF_ROLES[s.role].label.toLowerCase()} (${s.rating}).`); saveGame(); render();
}
function fireStaff(role){
  const tk = STATE.userTeam, cur = staffOf(tk)[role]; if(!cur) return;
  releaseStaff(tk, role, inSeasonNow()); syncFO(tk);
  logNews(`You let ${cur.name} go.${inSeasonNow() ? ' His salary stays on this season\'s budget.' : ''}`); saveGame(); render();
}
function extendStaff(role){
  const tk = STATE.userTeam, s = staffOf(tk)[role]; if(!s || s.years>1) return;
  const ns = Math.round(s.salary*1.05/50000)*50000;
  if(staffSpend(tk) - s.salary + ns > staffBudget(tk)){ showToast('Not enough staff budget for the raise.'); return; }
  s.salary = ns; s.years += 2; logNews(`${s.name} signs a 2-year extension.`); saveGame(); render();
}
function cpuFillStaff(tk){
  const st = staffOf(tk);
  STAFF_ORDER.forEach(r=>{ if(st[r]) return;
    const room = staffBudget(tk) - staffSpend(tk);
    const c = STATE.staffPool.filter(s=>s.role===r && s.salary<=room).sort((a,b)=>b.rating-a.rating)[0] || STATE.staffPool.filter(s=>s.role===r).sort((a,b)=>a.salary-b.salary)[0];
    if(c){ st[r] = c; STATE.staffPool = STATE.staffPool.filter(x=>x!==c); } });
}
function staffRollover(){
  STATE.staffDead = {};
  STATE.teams.forEach(t=>{
    const st = staffOf(t.key), human = isHuman(t.key);
    STAFF_ORDER.forEach(r=>{ const s = st[r]; if(!s) return;
      s.age++; s.rating = clamp(s.rating + (s.age<45 ? randInt(0,2) : s.age>60 ? -randInt(0,2) : randInt(-1,1)), 38, 95); s.years--;
      if(s.years<=0){
        if(!human && s.rating>=62){ s.years = randInt(2,3); s.salary = staffSalary(s.rating); }
        else { st[r] = null; s.years = randInt(1,3); s.salary = staffSalary(s.rating); STATE.staffPool.push(s); if(human) logNews(`${STAFF_ROLES[r].label} ${s.name} left the ${teamName(t.key)} when his contract ran out.`); }
      } });
    if(!human){ cpuFillStaff(t.key); fitBudget(t.key); }
    syncFO(t.key);
  });
  refillStaffPool();
}
const __teamOverall11 = window.teamOverall;
window.teamOverall = function(tk){
  const r = __teamOverall11.apply(this, arguments);
  if(!r || !STATE || !STATE.staff || !STATE.staff[tk]) return r;
  const st = STATE.staff[tk], adj = (staffEdge(st.offense) + staffEdge(st.defense)) * (STATE.seasonYear>1 ? 1 : 0.5);   // year one is tuned to real results
  r.ovr += adj; r.staffAdj = adj;
  return r;
};
// short version for the hiring table
function staffShort(r, s){
  if(r==='offense' || r==='defense'){ const x = Math.round(staffEdge(s)*TEAM_PTS_PER_OVR*(STATE.seasonYear>1?1:0.5)*10)/10; return x===0 ? 'No change' : `${x>0?'+':''}${x.toFixed(1)} pts a game`; }
  return `${({development:'Development', trainer:'Medical', scout:'Scouting'})[r]} ${foLevel(s)}/5`;
}
function staffWhat(r, s){
  if(!s) return r==='offense' || r==='defense' ? 'Nobody in the job: costs you in games' : 'Nobody in the job: no bonus';
  const pts = v => { const x = Math.round(v*TEAM_PTS_PER_OVR*(STATE.seasonYear>1?1:0.5)*10)/10; return x===0 ? 'No change' : `${x>0?'+':''}${x.toFixed(1)} points a game`; };
  if(r==='offense') return `${pts(staffEdge(s))} on offense`;
  if(r==='defense') return `${pts(staffEdge(s))} on defense`;
  if(r==='development') return `Development level ${foLevel(s)} of 5: young players grow faster`;
  if(r==='trainer') return `Medical level ${foLevel(s)} of 5: fewer injuries, quicker recovery`;
  return `Scouting level ${foLevel(s)} of 5: sharper prospect reads, more scouting points and interviews`;
}
let STAFF_FILTER = 'all';
function renderStaff(){
  ensureStaff();
  const tk = STATE.userTeam, st = staffOf(tk), budget = staffBudget(tk), spend = staffSpend(tk), dead = (STATE.staffDead||{})[tk]||0, human = true;
  const coach = (STATE.teamCoach||{})[tk];
  const pool = (STATE.staffPool||[]).filter(s=>STAFF_FILTER==='all' || s.role===STAFF_FILTER).sort((a,b)=>b.rating-a.rating).slice(0, 30);
  const best = STATE.teams.map(t=>{ const s = staffOf(t.key), rs = STAFF_ORDER.map(r=>s[r] ? s[r].rating : 0); return {k:t.key, avg: rs.reduce((a,b)=>a+b,0)/rs.length}; }).sort((a,b)=>b.avg-a.avg);
  const myRank = best.findIndex(b=>b.k===tk) + 1;
  return `<div class="grid cols-2"><div class="card"><h3>Staff budget</h3>
      <div class="stat-box" style="max-width:320px"><div class="label">This season</div><div class="value">${fmtM0(spend)} / ${fmtM0(budget)}</div>
      <div class="pbar" style="margin-top:6px"><div style="width:${clamp(spend/budget*100,0,100)}%;background:${spend>budget?'var(--gm-bad)':'var(--accent)'}"></div></div>
      <div class="tiny muted" style="margin-top:2px">${fmtM0(Math.max(0, budget-spend))} left${dead ? ` · ${fmtM0(dead)} still owed to staff you let go` : ''}</div></div>
      <p class="tiny muted" style="margin-top:8px">Ownership sets the budget: ${fmtM0(FO_BUDGET_ANNUAL)} base, plus $0.5M for each playoff series won last season (up to $2M), ${({easy:'plus $1M on Easy', medium:'no change on Medium', hard:'minus $1M on Hard'})[STATE.difficulty||'medium']}. It's separate from the salary cap. Let someone go during the season and you still pay him for the rest of it.</p></div>
    <div class="card"><h3>Head coach</h3>${coach ? `<p><b>${esc(coach.name)}</b> · Offense ${coach.offense} · Defense ${coach.defense}</p>` : '<p class="muted">None</p>'}<p class="small">Hire or change the head coach on the <span class="click" id="toFO">Front Office</span> page. His pay doesn't come out of the staff budget. Your staff ranks <b>${myRank}</b> of ${STATE.teams.length} by average rating.</p></div></div>
  <div class="card"><h3>Your staff</h3><div class="tablewrap"><table><thead><tr><th>Job</th><th>Name</th><th class="center">Rating</th><th>Effect now</th><th class="right">Salary</th><th class="center">Years</th><th></th></tr></thead><tbody>
    ${STAFF_ORDER.map(r=>{ const s = st[r]; return `<tr><td>${STAFF_ROLES[r].label}</td><td>${s ? esc(s.name)+` <span class="tiny muted">age ${s.age}</span>` : '<span class="muted">Open</span>'}</td><td class="center">${s ? ratingSpan(s.rating) : ''}</td><td class="small" style="white-space:normal;min-width:180px">${staffWhat(r, s)}</td><td class="right">${s ? fmtM(s.salary) : ''}</td><td class="center">${s ? s.years : ''}</td>
      <td class="right">${s ? `${s.years<=1 ? `<button class="small" data-stext="${r}">Extend</button> ` : ''}<button class="small" data-stfire="${r}">Let go</button>` : `<button class="small primary" data-stfilter="${r}">Find one</button>`}</td></tr>`; }).join('')}
  </tbody></table></div><p class="tiny muted">Staff are fictional. Ratings change a little each year: younger staff improve, older ones slip. Contracts that run out end in the offseason unless you extend them in their last year.</p></div>
  <div class="card"><div class="flexrow"><h3 style="margin:0">Available staff</h3><span class="spacer"></span>
    <select id="staffFilter" aria-label="Job">${['all', ...STAFF_ORDER].map(r=>`<option value="${r}" ${STAFF_FILTER===r?'selected':''}>${r==='all'?'All jobs':STAFF_ROLES[r].label}</option>`).join('')}</select></div>
    <div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>Name</th><th>Job</th><th class="center">Rating</th><th>Effect</th><th class="right">Salary</th><th class="center">Years</th><th></th></tr></thead><tbody>
    ${pool.map(s=>{ const cur = st[s.role], after = spend - (cur && !inSeasonNow() ? cur.salary : 0) + s.salary, ok = after <= budget;
      return `<tr><td>${esc(s.name)} <span class="tiny muted">age ${s.age}</span></td><td class="small">${STAFF_ROLES[s.role].label}</td><td class="center">${ratingSpan(s.rating)}</td><td class="small">${staffShort(s.role, s)}</td><td class="right">${fmtM(s.salary)}</td><td class="center">${s.years}</td>
        <td class="right"><button class="small ${ok?'primary':''}" data-sthire="${s.uid}" ${ok?'':'disabled title="Not enough budget"'}>${cur?'Replace':'Hire'}</button></td></tr>`; }).join('')}
    </tbody></table></div></div>
  <div class="card"><h3>Best staffs in the league</h3><div class="tablewrap"><table><thead><tr><th class="num">#</th><th>Team</th><th class="center">Average rating</th></tr></thead><tbody>
    ${best.slice(0,10).map((b,i)=>`<tr><td class="num">${i+1}</td><td>${teamCrest(b.k,16)} ${esc(teamName(b.k))}${b.k===tk?' <span class="badge">you</span>':''}</td><td class="center">${Math.round(b.avg)}</td></tr>`).join('')}
  </tbody></table></div></div>`;
}

/* ===== season hooks ===== */
const __newGame11 = window.newGame;
window.newGame = function(){
  const r = __newGame11.apply(this, arguments);
  if(STATE){ STATE.controlled = [STATE.userTeam]; STATE.mainTeam = STATE.userTeam; initStaff(); if(STATE.gmSeat) STATE.gmSeat.expectedWins = seatExpected(STATE.userTeam); }   // staff changes team strength, so expectations are set last
  return r;
};
const __roll11 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ ensureStaff(); const r = __roll11.apply(this, arguments); staffRollover(); return r; };
const __renderPage11 = window.renderPage;
window.renderPage = function(){ if(!VIEWPLAYER && !VIEWBOX && NAV==='staff') return renderStaff(); return __renderPage11.apply(this, arguments); };
const __renderSettings11 = window.renderSettings;
window.renderSettings = function(){ return __renderSettings11.apply(this, arguments) + controlCard(); };
AFTER_RENDER_HOOKS.push(function layer11(){
  if(!STATE) return;
  controlled();
  const nav = document.querySelector('.sidebar');
  if(nav && !document.getElementById('navStaff')){ const it = [...nav.querySelectorAll('.navbtn')].find(n=>/^Front Office/.test(n.textContent)); if(it){ it.insertAdjacentHTML('afterend', `<div class="navbtn ${NAV==='staff'?'active':''}" id="navStaff">Staff</div>`); document.getElementById('navStaff').onclick = ()=>{ NAV='staff'; VIEWPLAYER=null; VIEWBOX=null; SIDEBAR_OPEN=false; render(); }; } }
  // the team menu when you run more than one team
  const tb = document.querySelector('.main .topbar');
  if(tb && STATE.controlled.length>1 && !document.getElementById('activeTeamSel')){
    tb.insertAdjacentHTML('afterbegin', `<label class="small" style="margin-right:10px">Running: <select id="activeTeamSel" aria-label="Team you are running">${STATE.controlled.map(k=>`<option value="${k}" ${k===STATE.userTeam?'selected':''}>${esc(teamName(k))}${k===STATE.mainTeam?' (main)':''}</option>`).join('')}</select></label>`);
    document.getElementById('activeTeamSel').onchange = e=>switchActive(e.target.value);
  }
  if(NAV==='settings' && !VIEWPLAYER) document.querySelectorAll('[data-ctrl]').forEach(c=>c.onchange=()=>setControl(c.dataset.ctrl, c.checked));
  if(NAV==='staff' && !VIEWPLAYER && !VIEWBOX){
    document.querySelectorAll('[data-sthire]').forEach(b=>b.onclick=()=>hireStaff(b.dataset.sthire));
    document.querySelectorAll('[data-stfire]').forEach(b=>b.onclick=()=>fireStaff(b.dataset.stfire));
    document.querySelectorAll('[data-stext]').forEach(b=>b.onclick=()=>extendStaff(b.dataset.stext));
    document.querySelectorAll('[data-stfilter]').forEach(b=>b.onclick=()=>{ STAFF_FILTER = b.dataset.stfilter; render(); });
    const f = document.getElementById('staffFilter'); if(f) f.onchange = e=>{ STAFF_FILTER = e.target.value; render(); };
    const fo = document.getElementById('toFO'); if(fo) fo.onclick = ()=>{ NAV='frontoffice'; render(); };
  }
  // the Front Office page's old budget sliders are now the Staff page
  if(NAV==='frontoffice' && !VIEWPLAYER && !VIEWBOX){
    ensureStaff();
    document.querySelectorAll('.main input[data-fo]').forEach(inp=>{ const g = inp.closest('.grid'); if(g) g.remove(); else { const c = inp.closest('.card'); if(c) c.remove(); } });
    const card = [...document.querySelectorAll('.main .card')].find(c=>{ const h = c.querySelector('h3'); return h && h.textContent.trim()==='Front Office Budget'; });
    if(card){ const tk = STATE.userTeam; card.innerHTML = `<h3>Staff and budget</h3><p class="small">Your budget now pays real staff: an offense coach, a defense coach, a player development coach, a head trainer and a head scout. Spent ${fmtM0(staffSpend(tk))} of ${fmtM0(staffBudget(tk))}. Development level ${STATE.frontOffice[tk].development}, medical ${STATE.frontOffice[tk].medical}, scouting ${STATE.frontOffice[tk].scouting}.</p><button class="small primary" id="toStaff">Go to Staff</button>`; document.getElementById('toStaff').onclick = ()=>{ NAV='staff'; render(); }; }
  }
});
