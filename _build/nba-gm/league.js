/* ============================== LEAGUE LAYER (Dec 19, 2026) ==============================
   Named leagues with difficulty and save slots, the season calendar with a real trade deadline,
   step-by-step prompts through the year (deadline, playoffs, draft, free agency), free agents
   all year with cap space / mid-level / minimum offers, contract extensions, position changes,
   real head coaches, a team stats page and a trade finder that can target a player.
   Function declarations here replace the older ones of the same name (this script runs last). */

/* ---------- difficulty ---------- */
const DIFFICULTY = {
  easy:   {label:'Easy',   tradeMin:1.0,  starPremium:1.05, pickPremium:1.0, simEdge:0.8, faAsk:0.9,  faFit:8,   note:'CPU teams take fair trades, free agents ask a little less, your team gets a small boost in the sim.'},
  medium: {label:'Medium', tradeMin:1.1,  starPremium:1.15, pickPremium:1.2, simEdge:0, faAsk:1.0,  faFit:0,   note:'CPU teams need to win the trade by their own read. Like 2K\'s default.'},
  hard:   {label:'Hard',   tradeMin:1.22, starPremium:1.3,  pickPremium:1.45, simEdge:0,  faAsk:1.1,  faFit:-8,  note:'CPU teams want a clear win, guard their stars and their own first-round picks, and free agents are choosier. The sim plays it straight.'},
};
function gameDiff(){ return DIFFICULTY[(STATE && STATE.difficulty) || 'medium']; }
function tradeAcceptMin(){ return gameDiff().tradeMin; }

/* ---------- calendar ---------- */
const TRADE_DEADLINE_DAY = 108;  // about Feb 4 (day 1 is opening night, Oct 20)
function seasonStartDate(){ return new Date(Date.UTC(2025 + (STATE ? STATE.seasonYear : 1), 9, 20)); }
function dateForDay(day){ const d = seasonStartDate(); d.setUTCDate(d.getUTCDate() + Math.max(0, day-1)); return d; }
function fmtDate(d){ return d.toLocaleDateString('en-US', {month:'short', day:'numeric', timeZone:'UTC'}); }
function calendarLabel(){
  if(!STATE) return '';
  if(STATE.phase==='regular') return STATE.day===0 ? 'Opening night ' + fmtDate(dateForDay(1)) : fmtDate(dateForDay(STATE.day));
  if(STATE.phase==='playoffs') return 'Playoffs';
  if(STATE.phase==='offseason') return 'Draft lottery';
  if(STATE.phase==='draft') return 'Draft night';
  return 'Summer';
}
function tradesLocked(){
  if(!STATE) return false;
  return (STATE.phase==='regular' && STATE.day > TRADE_DEADLINE_DAY) || STATE.phase==='playoffs';
}

/* ---------- saves: named leagues in IndexedDB (room for several), index in localStorage ---------- */
const SLOT_INDEX_KEY = 'gfo_nbagm_slots';
const IDB = {
  db: null,
  open(){ if(this.db) return Promise.resolve(this.db); return new Promise((res, rej)=>{ const r = indexedDB.open('gfo_nbagm', 1); r.onupgradeneeded = ()=>r.result.createObjectStore('saves'); r.onsuccess = ()=>{ this.db = r.result; res(this.db); }; r.onerror = ()=>rej(r.error); }); },
  async get(k){ const db = await this.open(); return new Promise((res, rej)=>{ const q = db.transaction('saves').objectStore('saves').get(k); q.onsuccess = ()=>res(q.result); q.onerror = ()=>rej(q.error); }); },
  async put(k, v){ const db = await this.open(); return new Promise((res, rej)=>{ const t = db.transaction('saves', 'readwrite'); t.objectStore('saves').put(v, k); t.oncomplete = ()=>res(); t.onerror = ()=>rej(t.error); }); },
  async del(k){ const db = await this.open(); return new Promise((res)=>{ const t = db.transaction('saves', 'readwrite'); t.objectStore('saves').delete(k); t.oncomplete = ()=>res(); t.onerror = ()=>res(); }); },
};
function slotIndex(){ try{ return JSON.parse(localStorage.getItem(SLOT_INDEX_KEY) || '[]'); }catch(e){ return []; } }
function writeSlotIndex(list){ try{ localStorage.setItem(SLOT_INDEX_KEY, JSON.stringify(list)); }catch(e){} }
function legacySaveExists(){ try{ return !!localStorage.getItem(SAVE_KEY); }catch(e){ return false; } }
let SAVE_PENDING = Promise.resolve();
function saveGameNow(){
  clearTimeout(SAVE_TIMER);
  if(!STATE) return SAVE_PENDING;
  snapshotCBA();
  if(!STATE.slotId) STATE.slotId = 'L' + Date.now().toString(36);
  const t = STATE.teams.find(x=>x.key===STATE.userTeam) || {wins:0, losses:0};
  const meta = {id:STATE.slotId, name:STATE.leagueName || teamName(STATE.userTeam), team:STATE.userTeam, difficulty:STATE.difficulty||'medium',
    season:STATE.seasonLabel, record:`${t.wins}-${t.losses}`, updated:Date.now()};
  writeSlotIndex([meta, ...slotIndex().filter(s=>s.id!==meta.id)]);
  let copy;
  try{ copy = JSON.parse(JSON.stringify(STATE)); }catch(e){ console.warn('save failed', e); return SAVE_PENDING; }
  SAVE_PENDING = IDB.put('slot:' + STATE.slotId, copy).catch(e=>console.warn('save failed', e));
  return SAVE_PENDING;
}
async function loadSlot(id){
  try{
    let data;
    if(id==='legacy'){ data = JSON.parse(localStorage.getItem(SAVE_KEY)); }
    else data = await IDB.get('slot:' + id);
    if(!data) return false;
    STATE = data; normalizeLoadedState(); restoreCBA();
    if(id==='legacy'){ STATE.slotId = null; STATE.leagueName = STATE.leagueName || teamName(STATE.userTeam); STATE.difficulty = STATE.difficulty || 'medium'; await saveGameNow(); try{ localStorage.removeItem(SAVE_KEY); }catch(e){} }
    return true;
  }catch(e){ console.warn('load failed', e); STATE = null; return false; }
}
function loadGame(){ return false; }  // the old one-slot loader; leagues load with loadSlot(id)
function hasSave(){ return slotIndex().length>0 || legacySaveExists(); }
function deleteSave(id){
  const sid = id || (STATE && STATE.slotId);
  if(sid==='legacy'){ try{ localStorage.removeItem(SAVE_KEY); }catch(e){} return; }
  if(!sid) return;
  writeSlotIndex(slotIndex().filter(s=>s.id!==sid));
  IDB.del('slot:' + sid);
}

/* ---------- start screen: saved leagues, new league with a name and difficulty ---------- */
let START_UI = {difficulty:'medium'};
function renderStartScreen(){
  const teamOptions = TEAMS.slice().sort((a,b)=>a.city.localeCompare(b.city)).map(t=>`<option value="${t.key}">${t.city} ${t.name}</option>`).join('');
  const slots = slotIndex();
  const saved = [...slots.map(s=>({...s})), ...(legacySaveExists() ? [{id:'legacy', name:'Saved game (from before leagues had names)', team:null, season:'', record:'', difficulty:'medium'}] : [])];
  const savedHtml = saved.length ? `<div class="card"><h3 style="margin-top:0">Your leagues</h3>
      <div class="tablewrap"><table><thead><tr><th>League</th><th>Team</th><th>Season</th><th>Difficulty</th><th></th></tr></thead><tbody>
      ${saved.map(s=>`<tr><td><b>${esc(s.name)}</b>${s.updated?`<div class="tiny muted">Saved ${new Date(s.updated).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</div>`:''}</td>
        <td>${s.team?teamCrest(s.team,18)+' '+teamInfo(s.team).abbr:''}</td><td>${esc(s.season||'')} ${s.record?`<span class="muted small">(${esc(s.record)})</span>`:''}</td>
        <td>${(DIFFICULTY[s.difficulty]||DIFFICULTY.medium).label}</td>
        <td class="right"><button class="small primary" data-loadslot="${s.id}">Continue</button> <button class="small danger" data-delslot="${s.id}">Delete</button></td></tr>`).join('')}
      </tbody></table></div></div>` : '';
  return `<div class="gm-start">
    <div class="kicker">Gar's Front Office</div>
    <h1>NBA <span style="color:var(--accent)">GM</span></h1>
    <p class="intro">Take over any NBA team. Real 2026-27 rosters and contracts, the real cap, tax and both aprons, an 82-game season with a trade deadline, the draft on the Gar's Scouting Report big board, and free agency.</p>
    <div class="facts">
      <div><b>${fmtM(CBA.CAP)}</b><span>Salary cap</span></div>
      <div><b>${fmtM(CBA.TAX)}</b><span>Luxury tax</span></div>
      <div><b>${fmtM(CBA.APRON1)}</b><span>1st apron</span></div>
      <div><b>${fmtM(CBA.APRON2)}</b><span>2nd apron</span></div>
    </div>
    ${BOOT_ERROR ? `<p class="small" style="color:var(--gm-bad);background:var(--gm-bad-bg);padding:8px 10px">${BOOT_ERROR}</p>` : ''}
    ${savedHtml}
    <div class="card">
      <h3 style="margin-top:0">New league</h3>
      <label class="small" for="newLeagueName"><b>League name</b></label>
      <input id="newLeagueName" type="text" maxlength="40" placeholder="Leave blank to use the team name" style="display:block;width:100%;max-width:420px;margin:4px 0 14px;padding:8px 10px;border:1px solid var(--gm-border);background:var(--gm-panel);color:var(--fg);font:inherit">
      <label class="small" for="newTeamSelect"><b>Your team</b></label>
      <div style="margin:4px 0 14px"><select id="newTeamSelect" class="teamselect" aria-label="Team to run">${teamOptions}</select></div>
      <div class="small"><b>Difficulty</b></div>
      <div class="flexrow" role="radiogroup" aria-label="Difficulty" style="margin:6px 0 4px;gap:6px">
        ${Object.entries(DIFFICULTY).map(([k,d])=>`<button type="button" class="${START_UI.difficulty===k?'primary':''}" role="radio" aria-checked="${START_UI.difficulty===k}" data-diff="${k}">${d.label}</button>`).join('')}
      </div>
      <p class="tiny muted" style="margin:0 0 14px">${DIFFICULTY[START_UI.difficulty].note}</p>
      <button class="primary" id="btnNewGame">Start league</button>
      <p class="tiny muted" style="margin-top:16px">Ratings blend 2025-26 and real 2026-27 production. Rosters and contracts as of Dec. 19, 2026. Leagues are saved in this browser.</p>
      <p class="legalNote" style="margin-top:10px;padding:0">Unofficial fan project. Not affiliated with, endorsed by or sponsored by the NBA, the NBPA or any team.</p>
    </div>
  </div>`;
}
function attachStartHandlers(){
  document.querySelectorAll('[data-diff]').forEach(b=>b.onclick=()=>{ START_UI.difficulty = b.dataset.diff; const nm = document.getElementById('newLeagueName'); START_UI.name = nm ? nm.value : ''; const ts = document.getElementById('newTeamSelect'); START_UI.team = ts ? ts.value : null; render(); });
  const nm = document.getElementById('newLeagueName'); if(nm && START_UI.name) nm.value = START_UI.name;
  const ts = document.getElementById('newTeamSelect'); if(ts && START_UI.team) ts.value = START_UI.team;
  document.querySelectorAll('[data-loadslot]').forEach(b=>b.onclick=async ()=>{
    b.disabled = true; b.textContent = 'Loading...';
    const ok = await loadSlot(b.dataset.loadslot);
    if(!ok){ BOOT_ERROR = "That league couldn't be loaded. It may be damaged; you can delete it and start another."; render(); return; }
    BOOT_ERROR = null; NAV = 'dashboard'; render();
  });
  document.querySelectorAll('[data-delslot]').forEach(b=>b.onclick=()=>{ if(confirm('Delete this league? This cannot be undone.')){ deleteSave(b.dataset.delslot); render(); } });
  const n = document.getElementById('btnNewGame');
  if(n) n.onclick = ()=>{
    const key = document.getElementById('newTeamSelect').value;
    const name = (document.getElementById('newLeagueName').value || '').trim() || `${teamInfo(key).city} ${teamInfo(key).name} league`;
    newGame(key, {name, difficulty:START_UI.difficulty});
    NAV = 'dashboard'; render();
  };
}

/* ---------- real head coaches, 2026-27 (Wikipedia list of current NBA head coaches, Dec 2026;
   Kings and Wizards interims). Ratings are this project's read, not official. ---------- */
const REAL_COACHES = {
  ATL:['Quin Snyder',60,76,74], BOS:['Joe Mazzulla',38,82,80], BRK:['Jordi Fernández',44,66,68], CHO:['Charles Lee',42,66,66],
  CHI:['Tiago Splitter',42,62,64], CLE:['Kenny Atkinson',59,80,72], DAL:['Dusty May',50,68,70], DEN:['David Adelman',45,70,64],
  DET:['J.B. Bickerstaff',47,68,82], GSW:['Steve Kerr',61,82,78], HOU:['Ime Udoka',49,68,86], IND:['Rick Carlisle',67,84,74],
  LAC:['Tyronn Lue',49,80,78], LAL:['JJ Redick',42,76,68], MEM:['Tuomas Iisalo',44,74,68], MIA:['Erik Spoelstra',56,84,86],
  MIL:['Taylor Jenkins',42,72,74], MIN:['Chris Finch',56,76,82], NOP:['Jamahl Mosley',48,62,78], NYK:['Mike Brown',56,74,80],
  OKC:['Mark Daigneault',41,82,90], ORL:['Sean Sweeney',41,62,76], PHI:['Nick Nurse',59,74,80], PHO:['Jordan Ott',41,66,68],
  POR:['Micah Nori',52,64,66], SAC:['Mike Woodson',68,58,66], SAS:['Mitch Johnson',39,78,74], TOR:['Darko Rajaković',47,72,70],
  UTA:['Will Hardy',38,72,66], WAS:['Adam Caporn',44,58,60],
};
const REAL_COACH_POOL = [['Tom Thibodeau',68,64,86],['Michael Malone',55,78,70],['Jason Kidd',53,74,72],['Doc Rivers',65,72,70],
  ['Mike Budenholzer',57,74,78],['Monty Williams',55,70,74],['Doug Christie',56,56,62],['Brian Keefe',50,60,62],['Frank Vogel',53,64,80],['Willie Green',45,66,70]];
function realCoach(arr){ return {uid:uid(), name:arr[0], age:arr[1], offense:arr[2], defense:arr[3], tenure:0, real:true}; }

/* ---------- new game: league name, difficulty, real coaches ---------- */
const __newGame0 = window.newGame;
window.newGame = function(userTeamKey, opts){
  __newGame0(userTeamKey);
  opts = opts || {};
  STATE.leagueName = opts.name || `${teamInfo(userTeamKey).city} ${teamInfo(userTeamKey).name} league`;
  STATE.difficulty = DIFFICULTY[opts.difficulty] ? opts.difficulty : 'medium';
  STATE.slotId = 'L' + Date.now().toString(36);
  Object.keys(REAL_COACHES).forEach(k=>{ STATE.teamCoach[k] = realCoach(REAL_COACHES[k]); });
  STATE.coachPool = REAL_COACH_POOL.map(realCoach).slice(0, COACH_POOL_SIZE);
  STATE.flowSeen = {};
  // real teams carry 15 standard contracts plus up to 3 two-way players: cheap young depth
  // players past 15 are on two-way deals
  STATE.teams.forEach(t=>{
    let extra = standardCount(t.key) - 15;
    if(extra<=0) return;
    const two = rosterOf(t.key).filter(p=>p.two_way).length;
    rosterOf(t.key).filter(p=>!p.two_way && (p.yos||0)<=2 && p.salary <= minSalary(p.yos||0)*1.6).sort((a,b)=>a.ovr-b.ovr)
      .slice(0, Math.min(extra, Math.max(0, 3-two))).forEach(p=>{ p.two_way = true; });
  });
  // nobody signed these players by December, so the league doesn't see them as rotation players
  const cap = Math.round(inv2k('ovr', 73));
  STATE.players.forEach(p=>{ if(!p.team && !p.retired && !p.rmpg && !p.isProspect && p.ovr>cap) applyOvrDelta(p, cap-p.ovr); });
  // how much better or worse each team is really playing than its ratings say (ESPN point
  // differential through Dec 19), in sim points, 70% of the gap; used in 2026-27 only
  STATE.teamAdj = {};
  const str = {}; STATE.teams.forEach(t=>{ str[t.key] = teamOverall(t.key).ovr; });
  const mean = Object.values(str).reduce((a,b)=>a+b,0)/30;
  STATE.teams.forEach(t=>{ const real = (typeof TEAM_REAL_DIFF_2627!=='undefined' ? TEAM_REAL_DIFF_2627[t.key] : null);
    if(real!=null) STATE.teamAdj[t.key] = Math.round(0.7*(real - (str[t.key]-mean)*TEAM_PTS_PER_OVR)*100)/100; });
  saveGameNow();
};

/* ---------- step-by-step season flow ---------- */
function flowNotice(key, title, body, buttons){
  STATE.flowSeen ||= {};
  const k = STATE.seasonLabel + ':' + key;
  if(STATE.flowSeen[k]) return false;
  STATE.flowSeen[k] = 1;
  STATE.flowEvent = {title, body, buttons, phase:STATE.phase};
  return true;
}
function flowCheck(){
  if(!STATE) return;
  const d = STATE.day, deadline = fmtDate(dateForDay(TRADE_DEADLINE_DAY));
  if(STATE.phase==='regular'){
    if(d>=TRADE_DEADLINE_DAY-7 && d<TRADE_DEADLINE_DAY) flowNotice('deadline-week', 'One week to the trade deadline', `The trade deadline is ${deadline}. After that, no trades until the season is over. CPU teams are busiest this week.`, [{label:'Open Trade Finder', nav:'tradefinder'}, {label:'Keep simming'}]);
    else if(d===TRADE_DEADLINE_DAY) flowNotice('deadline-day', 'Trade deadline day', `Today (${deadline}) is the last day to make a trade this season.`, [{label:'Open Trade Machine', nav:'trade'}, {label:'Open Trade Finder', nav:'tradefinder'}, {label:'Keep simming'}]);
    else if(d>TRADE_DEADLINE_DAY) flowNotice('deadline-passed', 'The trade deadline has passed', `Trades are closed until after the Finals. You can still sign free agents and extend your own players.`, [{label:'OK'}]);
    if(!regularSeasonRemaining()){ const t = STATE.teams.find(x=>x.key===STATE.userTeam); flowNotice('season-over', 'The regular season is over', `You finished ${t.wins}-${t.losses}. The play-in and playoffs are next.`, [{label:'Start the playoffs', click:'btnStartPlayoffs'}, {label:'Not yet'}]); }
  }
  if(STATE.phase==='playoffs' && STATE.playoffs && STATE.playoffs.round>4){
    flowNotice('finals-over', 'The season is over', `The Finals are done. Next: awards, the draft lottery and the draft.`, [{label:'Go to the draft', click:'btnGoOffseason', then:'btnGoDraft'}, {label:'Not yet'}]);
  }
  if(STATE.phase==='offseason') flowNotice('offseason', 'Draft lottery', 'The lottery is set. Head to the draft room when you\'re ready.', [{label:'Go to the draft', click:'btnGoDraft'}, {label:'Not yet'}]);
  if(STATE.phase==='draft' && STATE.draftLive && STATE.draftLive.done) flowNotice('draft-done', 'The draft is over', 'Free agency opens next. Players with expiring deals and declined options hit the market.', [{label:'Go to free agency', click:'btnFinishDraft', nav:'freeagency'}, {label:'Not yet'}]);
  if(STATE.phase==='freeagency') flowNotice('fa-open', 'Free agency is open', `Sign players with cap space, the mid-level exception or minimum deals, and extend your own. You need at least 13 players to start the season.`, [{label:'Go to free agents', nav:'freeagency'}, {label:'OK'}]);
}
function renderFlowModal(){
  if(STATE && !STATE.flowEvent) flowCheck();
  const e = STATE && STATE.flowEvent; if(!e) return '';
  if(e.phase && e.phase!==STATE.phase){ STATE.flowEvent = null; return ''; }
  return `<div class="modal-bg" id="flowModalBg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="flowTitle">
    <h2 id="flowTitle" style="margin-top:0">${esc(e.title)}</h2><p>${e.body}</p>
    <div class="flexrow" style="gap:8px;margin-top:14px">${e.buttons.map((b,i)=>`<button class="${i===0?'primary':''}" data-flowbtn="${i}">${esc(b.label)}</button>`).join('')}</div>
  </div></div>`;
}
function bindFlowModal(){
  document.querySelectorAll('[data-flowbtn]').forEach(btn=>btn.onclick=()=>{
    const b = STATE.flowEvent.buttons[+btn.dataset.flowbtn];
    STATE.flowEvent = null;
    if(b.custom){ b.custom(); return; }
    if(b.click){ render(); const el = document.getElementById(b.click); if(el) el.click();
      if(b.then){ const el2 = document.getElementById(b.then); if(el2) el2.click(); } }
    if(b.nav){ NAV = b.nav; VIEWPLAYER = null; VIEWBOX = null; }
    saveGame(); render();
  });
  const first = document.querySelector('[data-flowbtn="0"]'); if(first) first.focus();
}

/* ---------- daily sim: calendar checks after every day ---------- */
const __simulateDay0 = simulateDay;
window.simulateDay = function(){
  const r = __simulateDay0();
  flowCheck();
  return r;
};

/* ---------- roster minimum: no more signing players for you behind your back ---------- */
const USER_ROSTER_MIN = 13;
function standardCount(tk){ return rosterOf(tk).filter(p=>!p.two_way).length; }
function userRosterShort(){ return STATE && standardCount(STATE.userTeam) < USER_ROSTER_MIN; }
function autoFillUserRoster(){
  const tk = STATE.userTeam, signed = [];
  let guard = 0;
  while(standardCount(tk) < USER_ROSTER_MIN && guard++ < 15){
    // only players who'd take a minimum deal (asks fall week by week in the season); if nobody would, the cheapest asks
    const pool = freeAgentPool().filter(p=>!p.retired);
    let avail = pool.filter(p=>faDemand(p, tk) <= minSalary(p.yos||0)*1.3).sort((a,b)=>b.ovr-a.ovr);
    if(!avail.length) avail = pool.sort((a,b)=>faDemand(a, tk)-faDemand(b, tk));
    if(!avail.length) break;
    const p = avail[0];
    signFreeAgent(p, tk, minSalary(p.yos||0), 1); signed.push(p.name);
  }
  if(signed.length) logNews(`You signed ${signed.join(', ')} to one-year minimum deals.`);
}
function rosterShortNotice(){
  STATE.flowEvent = {phase:STATE.phase, title:`You need ${USER_ROSTER_MIN} players`, body:`NBA teams must carry at least ${USER_ROSTER_MIN} players. You have ${standardCount(STATE.userTeam)} on standard contracts (two-way players don't count). Sign free agents yourself, or let your front office add the best available players on minimum deals.`,
    buttons:[{label:'Go to free agents', nav:'freeagency'}, {label:'Sign minimum players for me', custom:()=>{ autoFillUserRoster(); saveGame(); render(); }}, {label:'Cancel'}]};
  render();
}

/* ---------- free agents all year: cap space, mid-level exception, minimum ---------- */
function faDemand(p, tk){
  // difficulty changes only the price asked of your team; CPU teams see the market price
  let ask = estimateFAAsk(p) * (tk && !isHuman(tk) ? 1 : gameDiff().faAsk);
  if(STATE.phase==='regular') ask *= Math.max(0.3, 1 - STATE.day/45);  // unsigned players come down fast once the season starts
  return Math.max(minSalary(p.yos||0), Math.round(ask/50000)*50000);
}
function signingRoutes(p){
  const tk = STATE.userTeam, sal = teamSalaryTotal(tk), space = CBA.CAP - sal, demand = faDemand(p), routes = [];
  const full = standardCount(tk) >= 15;
  routes.push({kind:'space', label:'Cap space', salary:demand, ok:!full && space>=demand, why: space>=demand ? '' : `You have ${fmtM(Math.max(0,space))} in cap space.`});
  const usedMle = (STATE.mleUsed||{})[tk];
  const mle = sal + demand < CBA.APRON1 ? CBA.NTMLE : CBA.TMLE;
  routes.push({kind:'mle', label:sal + demand < CBA.APRON1 ? 'Mid-level exception' : 'Taxpayer mid-level', salary:demand, ok:!full && !usedMle && sal + demand < CBA.APRON2 && demand<=mle,
    why: usedMle ? 'Already used this season.' : sal + demand >= CBA.APRON2 ? 'Not allowed above the 2nd apron.' : demand>mle ? `He wants ${fmtM(demand)}, the exception is ${fmtM(mle)}.` : ''});
  const min = minSalary(p.yos||0);
  routes.push({kind:'min', label:'Minimum contract', salary:min, ok:!full && demand<=min*1.02, why: demand>min*1.02 ? `He wants ${fmtM(demand)}.` : ''});
  if(full) routes.forEach(r=>r.why = 'Your roster is full (15).');
  return {demand, routes};
}
let SIGN_UI = null;
function openSignModal(uidv){
  const p = STATE.players.find(x=>x.uid===uidv); if(!p) return;
  SIGN_UI = {uid:uidv, years: p.age>=33 ? 1 : 2};
  showSignModal();
}
function showSignModal(){
  const p = STATE.players.find(x=>x.uid===SIGN_UI.uid), {demand, routes} = signingRoutes(p);
  const fit = faFitScore(p, STATE.userTeam) + gameDiff().faFit;
  STATE.flowEvent = {phase:STATE.phase, title:`Sign ${p.name}`, body:`${p.pos} · Age ${p.age} · OVR ${ovr2k(p)}. He's asking about <b>${fmtM(demand)}</b> a year.
      ${fit<=-8?'<br><span style="color:var(--gm-bad)">Poor fit: he may turn you down.</span>':fit>=8?'<br><span style="color:var(--gm-good)">Good fit for your team.</span>':''}
      <div style="margin:12px 0 4px"><label class="small">Years: <select id="signYears">${[1,2,3,4].map(y=>`<option ${y===SIGN_UI.years?'selected':''}>${y}</option>`).join('')}</select></label></div>
      <div class="tablewrap"><table><tbody>${routes.map(r=>`<tr><td>${r.label}</td><td class="num">${fmtM(r.salary)}/yr</td><td class="small muted">${r.ok?'':esc(r.why)}</td>
        <td class="right"><button class="small ${r.ok?'primary':''}" data-signroute="${r.kind}" ${r.ok?'':'disabled'}>Offer</button></td></tr>`).join('')}</tbody></table></div>`,
    buttons:[{label:'Cancel'}]};
  render();
  const ys = document.getElementById('signYears'); if(ys) ys.onchange = e=>{ SIGN_UI.years = +e.target.value; };
  document.querySelectorAll('[data-signroute]').forEach(b=>b.onclick=()=>{
    const r = routes.find(x=>x.kind===b.dataset.signroute); if(!r || !r.ok) return;
    STATE.flowEvent = null;
    const rejectChance = fit < 0 ? clamp(-fit/60, 0, 0.75) : 0;
    if(Math.random() < rejectChance){ showToast(`${p.name} turns down your offer. ${p.faPersona==='winner' ? 'He wants to compete for a title right now.' : 'The fit isn\'t right.'}`); return; }
    const yrs = SIGN_UI.years;
    signFreeAgent(p, STATE.userTeam, r.salary, yrs);
    if(r.kind==='mle') (STATE.mleUsed ||= {})[STATE.userTeam] = true;
    SIGN_UI = null; showToast(`Signed ${p.name}: ${fmtM(r.salary)} a year for ${yrs} year${yrs===1?'':'s'}.`);
  });
}
function renderFreeAgency(){
  const fas = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr);
  const tk = STATE.userTeam, sal = teamSalaryTotal(tk), n = standardCount(tk);
  const ext = rosterOf(tk).filter(p=>extensionEligible(p)).sort((a,b)=>ovr2k(b)-ovr2k(a));
  return `<div class="card">
    <div class="flexrow"><h3 style="margin:0">Free Agents</h3><span class="spacer"></span>
      <span class="muted small">Roster ${n}/15 standard · Cap space ${fmtM0(Math.max(0, CBA.CAP-sal))} · ${(STATE.mleUsed||{})[tk] ? 'Mid-level used' : 'Mid-level available'}</span></div>
    <p class="tiny muted">You can sign free agents any time, in the summer or during the season. Teams over the cap use the mid-level exception (once a season) or minimum deals. Once the season starts, unsigned players lower their asks week by week.</p>
    <div class="tablewrap"><table>
      <thead><tr><th>Player</th><th>Pos</th><th>Age</th><th>OVR</th><th>POT</th><th>Fit</th><th class="right">Asking</th><th class="center"></th></tr></thead>
      <tbody>${fas.slice(0,100).map(p=>{
        const fit = faFitScore(p, tk) + gameDiff().faFit;
        const fitLabel = fit>=8 ? `<span style="color:var(--gm-good)">Good fit</span>` : fit<=-8 ? `<span style="color:var(--gm-bad)">Poor fit</span>` : `<span class="muted">Neutral</span>`;
        return `<tr><td class="click" data-player="${p.uid}">${playerAvatar(p,20)} ${p.name}</td><td>${p.pos}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td><td>${p.age<27?pot2k(p):''}</td>
          <td class="small">${fitLabel}</td><td class="right">${fmtM(faDemand(p))}</td>
          <td class="center"><button class="small primary" data-signopen="${p.uid}">Sign</button></td></tr>`;
      }).join('')}</tbody>
    </table></div>
  </div>
  ${ext.length ? `<div class="card"><h3>Extend your players</h3><p class="tiny muted">Players with two years or less left can be extended. The new years start after his current deal ends.</p>
    <div class="tablewrap"><table><thead><tr><th>Player</th><th>Age</th><th>OVR</th><th class="right">Salary</th><th>Years left</th><th></th></tr></thead><tbody>
    ${ext.map(p=>`<tr><td class="click" data-player="${p.uid}">${p.name}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))}</td><td class="right">${fmtM(p.salary)}</td><td>${p.years_remaining}</td>
      <td class="right"><button class="small" data-extopen="${p.uid}">Extend</button></td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
}

/* ---------- contract extensions: new years start after the current deal ---------- */
function extensionEligible(p){
  if(!p || p.team!==STATE.userTeam || p.retired || p.two_way) return false;
  if(!['regular','offseason','draft','freeagency','resigning'].includes(STATE.phase)) return false;
  if(p.extRefused===STATE.seasonYear || p.extendedSeason===STATE.seasonYear) return false;
  if(p.signedFA!=null && p.signedFA>=STATE.seasonYear) return false;
  const yrs = p.years_remaining||0;
  if(p.rookie_scale) return yrs===1 || (yrs===2 && STATE.phase!=='regular');
  return yrs>=1 && yrs<=2;
}
function estimateExtensionAsk(p){ return Math.round(estimateFAAsk(p)*0.95*gameDiff().faAsk/50000)*50000; }
function extensionYearsOffered(p){ return p.age<=26 ? 5 : p.age<=30 ? 4 : p.age<=34 ? 3 : 2; }
function extensionChance(p, years){
  let c = 0.75 + ((p.morale==null?70:p.morale)-70)/100;
  const w = STATE.teams.find(t=>t.key===p.team); const g = w.wins+w.losses;
  if(g>10) c += (w.wins/g - 0.5)*0.4;
  if(p.faPersona==='loyal') c += 0.15; if(p.faPersona==='business') c -= 0.1;
  if(p.faPersona==='winner' && g>10 && w.wins/g<0.45) c -= 0.2;
  if(p.age<=25 && ovr2k(p)>=84) c -= 0.15;   // young stars like to keep their options open
  if(years>=5 && p.age>=30) c += 0.1;
  c += gameDiff().faFit/100;
  return clamp(c, 0.1, 0.97);
}
function offerExtension(p, years){
  years = years || extensionYearsOffered(p);
  const ask = estimateExtensionAsk(p);
  if(Math.random() > extensionChance(p, years)){
    p.extRefused = STATE.seasonYear;
    logNews(`${p.name} turns down an extension from the ${teamName(p.team)}.`);
    saveGame();
    return {accepted:false, ask, years};
  }
  const cur = p.years_remaining||1, base = p.salary||ask;
  const ratios = [];
  for(let y=1; y<cur; y++) ratios.push(projectedSalary(p, y)/base);
  for(let k=0; k<years; k++) ratios.push(ask*Math.pow(1.08,k)/base);   // extensions carry Bird raises (up to 8% a year)
  p.ladderR = ratios.map(r=>Math.round(r*10000)/10000); p.ladderSal = p.salary;
  p.years_remaining = cur + years;
  p.options = (p.options||[]).filter(o=>o.y<cur);
  p.bird = 'full'; p.extendedSeason = STATE.seasonYear;
  if(cur<=1) p.rookie_scale = false;
  logNews(`${teamName(p.team)} sign ${p.name} to a ${years}-year extension worth ${fmtM(ask)} a year, starting next season.`);
  saveGame();
  return {accepted:true, ask, years};
}
function openExtendModal(uidv){
  const p = STATE.players.find(x=>x.uid===uidv); if(!p) return;
  let years = extensionYearsOffered(p);
  const ask = estimateExtensionAsk(p);
  STATE.flowEvent = {phase:STATE.phase, title:`Extend ${p.name}`, body:`He has ${p.years_remaining} year${p.years_remaining===1?'':'s'} left at ${fmtM(p.salary)}. His ask: <b>${fmtM(ask)}</b> a year, starting after his current deal.
    <div style="margin-top:10px"><label class="small">Years: <select id="extYears">${[1,2,3,4,5].map(y=>`<option ${y===years?'selected':''}>${y}</option>`).join('')}</select></label>
    <span class="small muted" id="extOdds"></span></div><p class="tiny muted">If he says no, you can't ask again until next season.</p>`,
    buttons:[{label:'Offer extension', custom:()=>{ const r = offerExtension(p, years); showToast(r.accepted ? `${p.name} signs the extension.` : `${p.name} says no for now.`); }}, {label:'Cancel'}]};
  render();
  const odds = ()=>{ const el = document.getElementById('extOdds'); if(el){ const c = extensionChance(p, years); el.textContent = c>=0.75 ? ' Likely to sign.' : c>=0.5 ? ' Could go either way.' : ' Unlikely to sign.'; } };
  const sel = document.getElementById('extYears'); if(sel) sel.onchange = e=>{ years = +e.target.value; odds(); };
  odds();
}

/* ---------- position changes (2K lets you move a player's position) ---------- */
const POSITIONS = ['PG','SG','SF','PF','C'];
function positionCard(p){
  if(!p || p.team!==STATE.userTeam) return '';
  return `<div class="card" style="padding:10px 14px"><div class="flexrow" style="gap:10px">
    <label class="small" for="posChange"><b>Position</b></label>
    <select id="posChange">${POSITIONS.map(x=>`<option ${x===p.pos?'selected':''}>${x}</option>`).join('')}</select>
    ${p.posOrig && p.posOrig!==p.pos ? `<span class="tiny muted">Natural position: ${p.posOrig}</span>` : ''}
    ${extensionEligible(p) ? `<span class="spacer"></span><button class="small" data-extopen="${p.uid}">Extend</button>` : ''}
  </div></div>`;
}

/* ---------- team stats ---------- */
function teamSeasonTotals(){
  const T = {}; STATE.teams.forEach(t=>T[t.key]={g:0, pf:0, pa:0});
  STATE.schedule.forEach(g=>{ if(!g.played || !g.result) return; const h=T[g.home], a=T[g.away];
    h.g++; a.g++; h.pf+=g.result.hScore; h.pa+=g.result.aScore; a.pf+=g.result.aScore; a.pa+=g.result.hScore; });
  return T;
}
function renderTeamStats(){
  const tk = STATE.userTeam, T = teamSeasonTotals();
  const rows = STATE.teams.map(t=>{ const x = T[t.key]; return {k:t.key, w:t.wins, l:t.losses, ppg:x.g?x.pf/x.g:0, opp:x.g?x.pa/x.g:0, net:x.g?(x.pf-x.pa)/x.g:0, str:teamOverall(t.key).ovr}; });
  const rank = (key, desc) => { const s = rows.slice().sort((a,b)=>desc?b[key]-a[key]:a[key]-b[key]); const m = {}; s.forEach((r,i)=>m[r.k]=i+1); return m; };
  const rP = rank('ppg',true), rO = rank('opp',false), rN = rank('net',true);
  const me = rows.find(r=>r.k===tk);
  const box = (STATE.userBoxScores||[]).filter(b=>{ const g = STATE.schedule.find(s=>s.day===b.day && s.home===b.home && s.away===b.away); return !!g; });
  const tot = {fg:0,fga:0,fg3:0,fg3a:0,ft:0,fta:0,reb:0,ast:0,stl:0,blk:0,tov:0,g:0};
  box.forEach(b=>{ const mine = b.home===tk ? b.hBox : b.aBox; tot.g++; (mine||[]).forEach(l=>{ ['fg','fga','fg3','fg3a','ft','fta','reb','ast','stl','blk','tov'].forEach(k=>tot[k]+=(l[k]||0)); }); });
  const pg = k => tot.g ? (tot[k]/tot.g).toFixed(1) : '-', pct = (a,b) => tot[b] ? (100*tot[a]/tot[b]).toFixed(1)+'%' : '-';
  const players = rosterOf(tk).filter(p=>p.seasonStats && p.seasonStats.g>0).sort((a,b)=>b.seasonStats.pts/b.seasonStats.g - a.seasonStats.pts/a.seasonStats.g);
  const s = (p,k) => (p.seasonStats[k]/p.seasonStats.g).toFixed(1);
  const sp = (p,a,b) => p.seasonStats[b] ? (100*p.seasonStats[a]/p.seasonStats[b]).toFixed(1) : '-';
  return `<div class="grid cols-2">
    <div class="card"><h3>${teamName(tk)}</h3>
      <div class="grid cols-2" style="gap:8px">
        <div class="stat-box"><div class="label">Record</div><div class="value">${me.w}-${me.l}</div></div>
        <div class="stat-box"><div class="label">Net rating</div><div class="value">${me.net>=0?'+':''}${me.net.toFixed(1)}</div><div class="tiny muted">${rN[tk]} of 30</div></div>
        <div class="stat-box"><div class="label">Points per game</div><div class="value">${me.ppg.toFixed(1)}</div><div class="tiny muted">${rP[tk]} of 30</div></div>
        <div class="stat-box"><div class="label">Opponent points</div><div class="value">${me.opp.toFixed(1)}</div><div class="tiny muted">${rO[tk]} of 30</div></div>
      </div>
      <div class="tablewrap" style="margin-top:10px"><table><tbody>
        <tr><td>FG%</td><td class="num">${pct('fg','fga')}</td><td>3P%</td><td class="num">${pct('fg3','fg3a')}</td><td>FT%</td><td class="num">${pct('ft','fta')}</td></tr>
        <tr><td>3PA</td><td class="num">${pg('fg3a')}</td><td>Rebounds</td><td class="num">${pg('reb')}</td><td>Assists</td><td class="num">${pg('ast')}</td></tr>
        <tr><td>Steals</td><td class="num">${pg('stl')}</td><td>Blocks</td><td class="num">${pg('blk')}</td><td>Turnovers</td><td class="num">${pg('tov')}</td></tr>
      </tbody></table></div>
    </div>
    <div class="card"><h3>League</h3><div class="tablewrap"><table>
      <thead><tr><th>Team</th><th class="num">W-L</th><th class="num">PPG</th><th class="num">OPP</th><th class="num">NET</th></tr></thead>
      <tbody>${rows.slice().sort((a,b)=>b.net-a.net).map(r=>`<tr ${r.k===tk?'style="font-weight:700"':''}><td>${teamCrest(r.k,16)} ${teamInfo(r.k).abbr}</td><td class="num">${r.w}-${r.l}</td><td class="num">${r.ppg.toFixed(1)}</td><td class="num">${r.opp.toFixed(1)}</td><td class="num">${r.net>=0?'+':''}${r.net.toFixed(1)}</td></tr>`).join('')}</tbody>
    </table></div></div>
  </div>
  <div class="card"><h3>Player stats</h3><div class="tablewrap"><table>
    <thead><tr><th>Player</th><th class="num">GP</th><th class="num">MIN</th><th class="num">PTS</th><th class="num">REB</th><th class="num">AST</th><th class="num">STL</th><th class="num">BLK</th><th class="num">TOV</th><th class="num">FG%</th><th class="num">3P%</th><th class="num">FT%</th></tr></thead>
    <tbody>${players.map(p=>`<tr><td class="click" data-player="${p.uid}">${p.name} <span class="muted small">${p.pos}</span></td><td class="num">${p.seasonStats.g}</td><td class="num">${s(p,'min')}</td><td class="num"><b>${s(p,'pts')}</b></td><td class="num">${s(p,'reb')}</td><td class="num">${s(p,'ast')}</td><td class="num">${s(p,'stl')}</td><td class="num">${s(p,'blk')}</td><td class="num">${s(p,'tov')}</td><td class="num">${sp(p,'fg','fga')}</td><td class="num">${sp(p,'fg3','fg3a')}</td><td class="num">${sp(p,'ft','fta')}</td></tr>`).join('') || '<tr><td colspan="12" class="muted">No games played yet.</td></tr>'}</tbody>
  </table></div></div>`;
}

/* ---------- CPU trade tags: stable, re-set only when a team's direction changes ---------- */
function refreshTradeStatuses(){
  STATE.teams.forEach(t=>{
    if(isHuman(t.key)) return;
    const tier = teamIdentity(t.key).tier;
    const roster = rosterOf(t.key).sort((a,b)=>playerTradeValue(b)-playerTradeValue(a));
    const sig = tier + ':' + roster.slice(0,3).map(p=>p.uid).join(',');
    if(t.tagSig===sig) return;
    t.tagSig = sig;
    roster.forEach(p=>{ if(!p.tradeDemand) p.tradeStatus = 'none'; });
    if(tier==='contending' || tier==='competitive') roster.slice(0,2).forEach(p=>{ p.tradeStatus = 'untouchable'; });
    else if(tier==='rebuilding' || tier==='tanking'){
      roster.filter(p=>p.age>=29 && ovr2k(p)>=74 && !p.rookie_scale).slice(0,2).forEach(p=>{ p.tradeStatus = 'block'; });
      roster.filter(p=>p.age<=23 && pot2k(p)>=84).slice(0,2).forEach(p=>{ if(p.tradeStatus!=='block') p.tradeStatus = 'untouchable'; });
    }
  });
}

/* ---------- trade finder: target a player on another team ---------- */
let TF_TARGET = {uid:null, results:null};
function findTradesForTarget(targetUid){
  const target = STATE.players.find(p=>p.uid===targetUid); if(!target || !target.team) return [];
  const teamA = STATE.userTeam, teamB = target.team, A = STATE.teams.find(t=>t.key===teamA), B = STATE.teams.find(t=>t.key===teamB);
  const salA = teamSalaryTotal(teamA), salB = teamSalaryTotal(teamB);
  const mine = rosterOf(teamA).filter(p=>!recentlySigned(p) && p.tradeStatus!=='untouchable').sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0,9);
  const picks = A.picks.slice().sort((a,b)=>pickTradeValue(b)-pickTradeValue(a)).slice(0,5);
  const assets = [...mine.map(p=>({type:'player', item:p})), ...picks.map(k=>({type:'pick', item:k}))];
  const extrasB = rosterOf(teamB).filter(p=>p.uid!==targetUid && !recentlySigned(p) && p.tradeStatus!=='untouchable').sort((a,b)=>a.salary-b.salary).slice(0,4);
  const getOptions = [[target], ...extrasB.map(x=>[target, x])];
  const out = [];
  assetCombos(assets, 3).forEach(combo=>{
    const giveP = combo.filter(a=>a.type==='player').map(a=>a.item), giveK = combo.filter(a=>a.type==='pick').map(a=>a.item);
    getOptions.forEach(getP=>{
      if(salaryMatchReasons(salA, giveP, getP).length || salaryMatchReasons(salB, getP, giveP).length) return;
      const std = a => a.filter(p=>!p.two_way).length;
      if(standardCount(teamA) - std(giveP) + std(getP) > rosterCap() || standardCount(teamB) - std(getP) + std(giveP) > rosterCap()) return;
      const cpuRatio = cpuDealRatio(teamB, giveP, giveK, getP, []);
      if(cpuRatio < tradeAcceptMin()) return;
      const give = sideValue(giveP, giveK, teamA), get = sideValue(getP, [], teamA);
      out.push({teamB, giveP, giveK, getP, getK:[], cost:give, gradeA:{ratio:give>0.05?get/give:2, label:tradeGradeLabel(give>0.05?get/give:2)}, gradeB:{ratio:cpuRatio, label:tradeGradeLabel(cpuRatio)}});
    });
  });
  return pickFinderResults(out);
}
// cheapest deals first, plus a couple that cost you more than they should, marked as overpays
function pickFinderResults(out){
  out.sort((a,b)=>a.cost-b.cost);
  const seen = new Set(), uniq = [];
  out.forEach(r=>{ const k = r.giveP.map(p=>p.uid).sort().join()+'|'+r.giveK.map(k=>k.id).sort().join()+'|'+r.getP.length; if(!seen.has(k)){ seen.add(k); uniq.push(r); } });
  uniq.forEach(r=>{ if(r.gradeA.ratio < 0.8) r.overpay = true; });
  const res = uniq.slice(0, 6), rest = uniq.slice(6);
  rest.filter(r=>r.gradeA.ratio < 0.9).slice(-2).forEach(r=>{ r.overpay = true; res.push(r); });
  if(res.length < 8) rest.filter(r=>!res.includes(r)).slice(0, 8-res.length).forEach(r=>{ if(r.gradeA.ratio < 0.9) r.overpay = true; res.push(r); });
  return res;
}
function tfCard(r){
  const info = teamInfo(r.teamB), teamA = STATE.userTeam;
  const pl = p => `<span class="click plink" data-player="${p.uid}">${p.name}</span> <span class="muted small">(${ovr2k(p)})</span>`;
  const send = [...r.giveP.map(pl), ...r.giveK.map(pk=>pickLabelUI(pk,teamA))].join(', ') || 'nothing';
  const get = [...r.getP.map(pl), ...(r.getK||[]).map(pk=>pickLabelUI(pk,r.teamB))].join(', ') || 'nothing';
  const cfg = JSON.stringify({teamB:r.teamB, giveA:r.giveP.map(p=>p.uid), giveB:r.getP.map(p=>p.uid), picksA:r.giveK.map(pk=>pk.id), picksB:(r.getK||[]).map(pk=>pk.id)});
  return `<div class="card"><h3 class="flexrow" style="gap:8px">${teamCrest(r.teamB,26)} ${info.city} ${info.name}</h3>
    <p>You send: <b>${send}</b> <span class="muted small">(${fmtM(sum(r.giveP,p=>p.salary))})</span></p>
    <p>You receive: <b>${get}</b> <span class="muted small">(${fmtM(sum(r.getP,p=>p.salary))})</span></p>
    <p class="small">Your grade: <b>${r.gradeA.label}</b> · ${info.abbr}'s grade: <b>${r.gradeB.label}</b>${r.overpay ? ' <span class="badge" style="color:var(--gm-bad);border-color:var(--gm-bad)">OVERPAY</span>' : ''}</p>
    <button class="primary" data-tfload='${cfg}'>Open in Trade Machine</button></div>`;
}
function targetFinderCard(){
  const others = STATE.players.filter(p=>p.team && p.team!==STATE.userTeam && !p.retired).sort((a,b)=>ovr2k(b)-ovr2k(a)).slice(0,250);
  const res = TF_TARGET.results;
  return `<div class="card"><h3>Find a deal for a player</h3>
    <p class="muted small">Pick a player on another team. The finder builds the cheapest packages from your roster and picks that his team would accept and that work under the salary rules.</p>
    <div class="flexrow" style="gap:8px"><select id="tfTarget" class="teamselect" aria-label="Player to target"><option value="">Choose a player</option>
      ${others.map(p=>`<option value="${p.uid}" ${TF_TARGET.uid===p.uid?'selected':''}>${p.name} · ${teamInfo(p.team).abbr} · ${p.pos} · ${ovr2k(p)} OVR · ${fmtM(p.salary)}</option>`).join('')}</select>
      <button class="primary" id="btnFindTarget">Find deals</button></div>
    ${tradesLocked() ? '<p class="small" style="color:var(--gm-bad)">Trades are closed until after the Finals.</p>' : ''}
  </div>
  ${res===null ? '' : res.length ? `<div class="grid cols-2">${res.map(tfCard).join('')}</div>` : `<div class="card"><p class="muted">No package from your roster gets that deal done. ${(()=>{ const t = STATE.players.find(p=>p.uid===TF_TARGET.uid); return t && (t.tradeStatus==='untouchable' || isTeamCornerstone(t, t.team)) ? 'His team considers him untouchable.' : 'Try adding picks or matching more salary.'; })()}</p></div>`}`;
}

/* ---------- rendering: modal, extra pages, post-render hooks ---------- */
function render(){
  const root = document.getElementById('root');
  try{
    if(!STATE){ root.innerHTML = renderStartScreen(); attachStartHandlers(); return; }
    if(STATE.gmSeat && STATE.gmSeat.fired){ root.innerHTML = renderFiredScreen(); attachFiredHandlers(); return; }
    VIEWTEAM = VIEWTEAM || STATE.userTeam;
    if(typeof trackHistory==='function') trackHistory();
    BOX_REGISTRY = {}; BOX_SEQ = 0;
    root.innerHTML = renderApp() + renderFlowModal();
    attachAppHandlers();
    afterRender();
    if(typeof afterRender2==='function') afterRender2();
    if(typeof afterRender3==='function') afterRender3();
    if(typeof afterRender4==='function') afterRender4();
    if(typeof afterRender5==='function') afterRender5();
    (window.AFTER_RENDER_HOOKS||[]).forEach(f=>{ try{ f(); }catch(e){ console.warn('render hook', e); } });
    bindFlowModal();
  }catch(err){ console.error('render failed', err); showCrashScreen(err); }
}
function afterRender(){
  const bind = (id, fn)=>{ const e = document.getElementById(id); if(e) e.onclick = fn; };
  const gate = fn => ()=>{ if(userRosterShort()){ rosterShortNotice(); return; } fn(); };
  // sims stop for the calendar (deadline, end of season) and won't run with too few players
  const runDays = n => { STATE.flowEvent = null; for(let i=0; i<n && regularSeasonRemaining(); i++){ simulateDay(); if(STATE.flowEvent) break; } saveGame(); render(); };
  bind('btnSimDay', gate(()=>runDays(1)));
  bind('btnSimWeek', gate(()=>runDays(7)));
  bind('btnSimToPlayoffs', gate(()=>runDays(250)));
  const endFA = document.getElementById('btnEndFA');
  if(endFA){ const orig = endFA.onclick; endFA.onclick = ()=>{ if(userRosterShort()){ rosterShortNotice(); return; } orig && orig(); }; }
  document.querySelectorAll('[data-signopen]').forEach(b=>b.onclick=()=>openSignModal(b.dataset.signopen));
  document.querySelectorAll('[data-extopen],[data-extend]').forEach(b=>b.onclick=()=>openExtendModal(b.dataset.extopen || b.dataset.extend));
  // position change on your own players' pages
  if(VIEWPLAYER){
    const p = STATE.players.find(x=>x.uid===VIEWPLAYER), main = document.querySelector('.main .topbar');
    if(p && main && p.team===STATE.userTeam){
      main.insertAdjacentHTML('afterend', positionCard(p));
      const sel = document.getElementById('posChange');
      if(sel) sel.onchange = e=>{ if(!p.posOrig) p.posOrig = p.pos; p.pos = e.target.value; logNews(`${p.name} moves to ${p.pos}.`); saveGame(); render(); };
      document.querySelectorAll('[data-extopen]').forEach(b=>b.onclick=()=>openExtendModal(b.dataset.extopen));
    }
  }
  // trade finder: target a player
  if(NAV==='tradefinder' && !VIEWPLAYER && !VIEWBOX){
    const top = document.querySelector('.main .topbar');
    if(top){ top.insertAdjacentHTML('afterend', targetFinderCard());
      const sel = document.getElementById('tfTarget'); if(sel) sel.onchange = e=>{ TF_TARGET.uid = e.target.value || null; TF_TARGET.results = null; };
      bind('btnFindTarget', ()=>{ if(!TF_TARGET.uid) return; TF_TARGET.results = tradesLocked() ? [] : findTradesForTarget(TF_TARGET.uid); render(); });
      document.querySelectorAll('[data-tfload]').forEach(b=>b.onclick=()=>{ const c = JSON.parse(b.dataset.tfload); TRADE_UI.teamB=c.teamB; TRADE_UI.giveA=c.giveA; TRADE_UI.giveB=c.giveB; TRADE_UI.picksA=c.picksA; TRADE_UI.picksB=c.picksB; NAV='trade'; render(); });
    }
  }
  if(NAV==='trade' && tradesLocked() && !VIEWPLAYER){
    const top = document.querySelector('.main .topbar');
    if(top) top.insertAdjacentHTML('afterend', `<div class="card" style="border-left:4px solid var(--accent)"><b>Trades are closed.</b> The deadline was ${fmtDate(dateForDay(TRADE_DEADLINE_DAY))}. Trading reopens after the Finals.</div>`);
  }
}
