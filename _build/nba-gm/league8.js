/* ============================== LEAGUE LAYER 8 (Dec 24, 2026) ==============================
   - Training focus for each of your players and team practice intensity.
   - Injuries: re-injury risk, injury history, load management on back-to-backs (CPU teams rest
     older stars too).
   - Legacy: jersey numbers, retired jerseys, achievements, an end-of-season message from
     ownership, and job offers from other teams if you're fired.
   - League settings: progression speed, injury rate, trade difficulty, scoring level, and
     switching teams.
   - Start from today: a new league can begin from the real standings through Dec. 23, 2026. */
window.AFTER_RENDER_HOOKS = window.AFTER_RENDER_HOOKS || [];

/* ---------- settings ---------- */
function settings(){ STATE.settings ||= {prog:1, injury:1, trade:1, scoring:0, pace:97.9}; if(STATE.settings.pace==null) STATE.settings.pace = 97.9; return STATE.settings; }
const __accept8 = window.tradeAcceptMin;
window.tradeAcceptMin = function(){ return __accept8.apply(this, arguments) * (STATE ? settings().trade : 1); };

/* ---------- training and practice ---------- */
const TRAIN_FOCUS = {balanced:{label:'Balanced', attrs:[]}, shooting:{label:'Shooting', attrs:['three','ft']}, finishing:{label:'Finishing', attrs:['finish','vertical']},
  playmaking:{label:'Playmaking', attrs:['pass_','handle']}, defense:{label:'Defense', attrs:['perim_d','int_d']}, rebounding:{label:'Rebounding', attrs:['reb_def','reb_off']}, conditioning:{label:'Strength and conditioning', attrs:['stamina','strength','speed']}};
const PRACTICE = {light:{label:'Light', grow:-0.4, inj:0.8}, normal:{label:'Normal', grow:0, inj:1}, intense:{label:'Intense', grow:0.6, inj:1.2}};
function practiceOf(tk){ return PRACTICE[(STATE.practice||{})[tk] || 'normal']; }
function applyTraining(){
  STATE.players.forEach(p=>{
    if(!p.team || p.retired) return;
    const f = TRAIN_FOCUS[p.trainFocus];
    if(f && f.attrs.length){ const g = p.age<=24 ? 2 : p.age<=28 ? 1.2 : 0.6; f.attrs.forEach(a=>{ p[a] = clamp((p[a]||50) + rnd(g), 25, 99); }); if(p.age<=25 && Math.random()<0.35) applyOvrDelta(p, 1); }
    const pr = practiceOf(p.team); if(p.age<=25 && pr.grow) { const d = rnd(Math.abs(pr.grow)) * Math.sign(pr.grow); if(d) applyOvrDelta(p, d); }
  });
}
const __offOvr8 = window.offseasonOvrChange;
window.offseasonOvrChange = function(p){ const d = __offOvr8.apply(this, arguments); return d>0 ? Math.round(d * settings().prog) : d; };

/* ---------- injuries ---------- */
function injuryRiskMult(p){
  let m = settings().injury * (p.team ? practiceOf(p.team).inj : 1);
  if(p.loadMgmt) m *= 0.75;
  const last = (p.injuryHistory||[]).slice(-1)[0];
  if(last && STATE.seasonYear - last.y <= 1) m *= 1.25;
  return m;
}
const __inflict8 = window.inflictInjury;
window.inflictInjury = function(real, ageRisk){
  const last = (real.injuryHistory||[]).slice(-1)[0];
  const keep = window.pickInjuryType;
  if(last && STATE.seasonYear - last.y <= 1 && Math.random() < 0.3){ const same = INJURY_TYPES.find(t=>t.name===last.name); if(same) window.pickInjuryType = ()=>same; }
  try{ __inflict8.apply(this, arguments); } finally { window.pickInjuryType = keep; }
  (real.injuryHistory ||= []).push({name:real.injuryType, y:STATE.seasonYear, season:STATE.seasonLabel, weeks:real.injuryWeeks});
  if(real.injuryHistory.length > 12) real.injuryHistory.shift();
};
// load management: a resting player sits the second night of a back-to-back
let SIM_DAY = 0;
const __unavail8 = window.unavailable;
window.unavailable = function(p){
  if(__unavail8.apply(this, arguments)) return true;
  if(STATE.phase!=='regular' || !p.team) return false;
  const rest = p.loadMgmt || (!isHuman(p.team) && p.age>=33 && ovr2k(p)>=82);
  return !!(rest && (STATE.lastGameDay||{})[p.team] === SIM_DAY - 1);
};
const __simDay8 = window.simulateDay;
window.simulateDay = function(){
  SIM_DAY = STATE.day + 1;
  const r = __simDay8.apply(this, arguments);
  if(STATE && STATE.phase==='regular'){ STATE.lastGameDay ||= {}; STATE.schedule.forEach(g=>{ if(g.played && g.day===STATE.day){ STATE.lastGameDay[g.home] = g.day; STATE.lastGameDay[g.away] = g.day; } }); }
  return r;
};

/* ---------- legacy: jerseys, retired numbers, achievements, owner message, new jobs ---------- */
function assignJerseys(){
  STATE.teams.forEach(t=>{
    const ro = rosterOf(t.key), used = new Set(ro.map(p=>p.jersey).filter(x=>x!=null)), retired = new Set(((STATE.retiredJerseys||{})[t.key]||[]).map(r=>r.num));
    ro.forEach(p=>{ if(p.jersey==null || retired.has(p.jersey)){ let n, g = 0; do { n = Math.random()<0.6 ? randInt(0,35) : randInt(0,99); } while((used.has(n) || retired.has(n)) && g++<200); p.jersey = n; used.add(n); } });
  });
}
function seasonsWithTeam(p, tk){ return (p.seasonsHistory||[]).filter(s=>s.team===tk && s.g>=20).length; }
function retireJersey(uidv){
  const p = findPlayerAnywhere(uidv), tk = STATE.userTeam; if(!p) return;
  const list = (STATE.retiredJerseys ||= {})[tk] ||= [];
  if(list.some(r=>r.num===p.jersey)) return;
  list.push({num:p.jersey, name:p.name, uid:p.uid, season:STATE.seasonLabel});
  logNews(`The ${teamName(tk)} retire No. ${p.jersey} for ${p.name}.`); saveGame(); render();
}
const ACHIEVEMENTS = [
  {id:'title', label:'Champions', desc:'Win the NBA title.'},
  {id:'cup', label:'Cup winners', desc:'Win the NBA Cup.'},
  {id:'sixty', label:'Sixty', desc:'Win 60 games in a season.'},
  {id:'first', label:'Instant impact', desc:'Win the title in your first season.'},
  {id:'mvp', label:'MVP factory', desc:'Have a player win MVP.'},
  {id:'roy', label:'Rookie scale', desc:'Have the Rookie of the Year.'},
  {id:'streak5', label:'Perennial', desc:'Make the playoffs five years in a row.'},
  {id:'frugal', label:'Moneyball', desc:'Win a title under the luxury tax.'},
  {id:'big3', label:'Big 3', desc:'Have three 88+ players at once.'},
  {id:'turnaround', label:'Turnaround', desc:'Go from under 30 wins to the playoffs the next season.'},
  {id:'dynasty', label:'Dynasty', desc:'Win three titles.'},
  {id:'expansion', label:'New kids', desc:'Make the playoffs with an expansion team.'},
];
function earn(id){ STATE.achievements ||= {}; if(STATE.achievements[id]) return; STATE.achievements[id] = STATE.seasonLabel; const a = ACHIEVEMENTS.find(x=>x.id===id); if(a){ logNews(`Achievement unlocked: ${a.label}. ${a.desc}`); cupToast && cupToast(`Achievement: ${a.label}`); } }
function madePlayoffs(tk){ const p = STATE.playoffs; if(!p) return false; return (p.history||[]).concat([{east:p.east, west:p.west}]).some(r=>[...(r.east||[]),...(r.west||[])].some(s=>s && (s.a===tk||s.b===tk))); }
function checkSeasonAchievements(){
  const tk = STATE.userTeam, t = STATE.teams.find(x=>x.key===tk), p = STATE.playoffs;
  const hist = STATE.userSeasons ||= [];
  const po = madePlayoffs(tk), champ = p && p.champion===tk;
  hist.push({y:STATE.seasonYear, wins:t.wins, po, champ, team:tk});
  if(champ) earn('title');
  if(t.wins>=60) earn('sixty');
  if(champ && hist.filter(h=>h.team===tk).length===1) earn('first');
  if(champ && teamSalaryTotal(tk) < CBA.TAX) earn('frugal');
  if(hist.filter(h=>h.champ).length>=3) earn('dynasty');
  const last5 = hist.slice(-5); if(last5.length===5 && last5.every(h=>h.po)) earn('streak5');
  const prev = hist[hist.length-2]; if(prev && prev.wins<30 && po) earn('turnaround');
  if(po && STATE.expansion && STATE.expansion.teams && STATE.expansion.teams.some(x=>x.key===tk)) earn('expansion');
  const a = (STATE.awardsHistory||[]).slice(-1)[0]; const mine = u => { const pl = findPlayerAnywhere(u); return pl && pl.team===tk; };
  if(a && a.mvp && mine(a.mvp)) earn('mvp'); if(a && a.roy && mine(a.roy)) earn('roy');
  if(STATE.cup && STATE.cup.champion===tk) earn('cup');
}
function ownerMessage(){
  const tk = STATE.userTeam, t = STATE.teams.find(x=>x.key===tk), seat = STATE.gmSeat || {}, exp = seat.expectedWins || 41;
  const p = STATE.playoffs, champ = p && p.champion===tk, po = madePlayoffs(tk), sal = teamSalaryTotal(tk);
  const lines = [];
  lines.push(champ ? 'You brought a championship to this city. That is the job, and you did it.' : t.wins >= exp + 6 ? `We expected about ${exp} wins and you gave us ${t.wins}. Strong work.` : t.wins >= exp - 3 ? `${t.wins} wins is about what we expected (${exp}).` : `We expected about ${exp} wins. ${t.wins} is not good enough.`);
  lines.push(po ? (champ ? '' : 'Making the playoffs keeps the building full.') : 'Missing the playoffs hurts the business and the fans notice.');
  lines.push(sal > CBA.APRON2 ? 'Our payroll is over the second apron. The tax bill and the rules that come with it are a real cost, so it had better be worth it.' : sal > CBA.TAX ? 'We paid the luxury tax this year. I will sign off on that for a contender.' : 'You kept us under the tax. I appreciate the discipline.');
  lines.push(seat.confidence >= 70 ? 'You have my full confidence.' : seat.confidence >= 40 ? 'I expect progress next season.' : 'Your job is on the line next season.');
  return lines.filter(Boolean).join(' ');
}
const __adv8 = window.advancePlayoffRound;
window.advancePlayoffRound = function(){
  const before = STATE.playoffs && STATE.playoffs.champion;
  const r = __adv8.apply(this, arguments);
  if(!before && STATE.playoffs && STATE.playoffs.champion && STATE.ownerMsgSeason !== STATE.seasonYear){
    STATE.ownerMsgSeason = STATE.seasonYear;
    checkSeasonAchievements();
  }
  return r;
};
window.renderFiredScreen = function(){
  const seat = STATE.gmSeat;
  const offers = STATE.jobOffers ||= STATE.teams.filter(t=>!isHuman(t.key)).sort((a,b)=>winPct(a)-winPct(b)).slice(0,6).map(t=>t.key).sort(()=>Math.random()-0.5).slice(0, gameDiff().jobOffers||3);
  return `<div style="max-width:620px;margin:60px auto;padding:0 20px" class="card">
    <h1 style="margin-top:0">You've been fired</h1>
    <p class="muted">Ownership of the ${teamName(STATE.userTeam)} moved on after ${seat.seasonsAsGM} season(s). Other teams want to talk.</p>
    ${offers.map(k=>{ const t = STATE.teams.find(x=>x.key===k); return `<div class="logline flexrow" style="gap:10px;align-items:center">${teamCrest(k,28)} <b style="flex:1">${teamName(k)}</b> <span class="small muted">${t.wins}-${t.losses}</span> <button class="small primary" data-takejob="${k}">Take the job</button></div>`; }).join('')}
    <p style="margin-top:14px"><button id="btnAcknowledgeFired">Start a new franchise instead</button></p></div>`;
};
window.attachFiredHandlers = function(){
  const b = document.getElementById('btnAcknowledgeFired'); if(b) b.onclick = ()=>{ deleteSave(); STATE = null; render(); };
  document.querySelectorAll('[data-takejob]').forEach(x=>x.onclick = ()=>{
    const old = STATE.mainTeam || STATE.userTeam, k = x.dataset.takejob;
    (STATE.gmHistory ||= []).push({team:old, seasons:STATE.gmSeat.seasonsAsGM, until:STATE.seasonLabel});
    STATE.userTeam = k; afterNewJob(old, k); STATE.gmSeat = {confidence:seatStart(60), seasonsAsGM:0, expectedWins:seatExpected(k), fired:false}; delete STATE.jobOffers;
    logNews(`You were hired as GM of the ${teamName(k)}.`); NAV = 'dashboard'; saveGame(); render();
  });
};

/* ---------- start from today ---------- */
const REAL_STANDINGS_1223 = {BOS:[22,8],MIA:[20,10],PHI:[19,11],ATL:[18,11],DET:[17,13],ORL:[15,14],NYK:[15,15],CLE:[14,17],CHI:[13,17],IND:[13,17],TOR:[12,18],CHO:[11,18],BRK:[11,19],WAS:[11,20],MIL:[5,27],
  SAS:[26,6],LAL:[23,7],HOU:[22,8],MIN:[21,10],MEM:[21,11],DAL:[18,11],DEN:[16,12],POR:[17,13],OKC:[16,14],GSW:[15,15],PHO:[15,15],UTA:[8,23],NOP:[8,24],LAC:[6,23],SAC:[4,25]};
const TODAY_DAY = 65;   // games through Dec. 23
function applyToday(){
  const real = {}; Object.entries(REAL_STANDINGS_1223).forEach(([k,v])=>real[teamKeyFix(k)] = v);
  // play exactly each team's real number of games so far; any other early game moves later in the season
  const quota = {}; STATE.teams.forEach(t=>{ const r = real[t.key] || [15,15]; quota[t.key] = r[0]+r[1]; });
  const past = [];
  STATE.schedule.filter(g=>g.day<=TODAY_DAY).sort((a,b)=>a.day-b.day).forEach(g=>{
    if(quota[g.home]>0 && quota[g.away]>0){ quota[g.home]--; quota[g.away]--; past.push(g); return; }
    const free = d => d!==ALL_STAR_DAY && !STATE.schedule.some(y=>y!==g && y.day===d && [y.home,y.away].some(k=>k===g.home||k===g.away));
    let d = TODAY_DAY + 1; while(!free(d) && d<260) d++; g.day = d;
  });
  // teams still short of their real games: pull forward a later meeting between two such teams
  STATE.schedule.filter(g=>g.day>TODAY_DAY && !g.played).forEach(g=>{ if(quota[g.home]>0 && quota[g.away]>0){ quota[g.home]--; quota[g.away]--; g.day = TODAY_DAY; past.push(g); } });
  STATE.schedule.sort((a,b)=>a.day-b.day);
  const left = {}, need = {}, w = {}, l = {};
  STATE.teams.forEach(t=>{ left[t.key] = past.filter(g=>g.home===t.key||g.away===t.key).length; const r = real[t.key] || [15,15]; need[t.key] = Math.round(r[0]/(r[0]+r[1]) * left[t.key]); w[t.key] = 0; l[t.key] = 0; });
  const order = past.slice(); shuffleArr(order);
  order.forEach(g=>{
    const rh = (need[g.home]-w[g.home]) / Math.max(1,left[g.home]), ra = (need[g.away]-w[g.away]) / Math.max(1,left[g.away]);
    const homeWins = rh===ra ? Math.random()<0.55 : rh>ra;
    const win = homeWins ? g.home : g.away, lose = homeWins ? g.away : g.home;
    w[win]++; l[lose]++; left[g.home]--; left[g.away]--;
    const base = 112 + randInt(-8,8), m = randInt(2,18);
    g.played = true; g.result = {hScore: homeWins ? base + Math.ceil(m/2) : base - Math.floor(m/2), aScore: homeWins ? base - Math.floor(m/2) : base + Math.ceil(m/2), winner:win};
  });
  // flip results until every team's wins match its real record (as closely as the games allow)
  for(let pass=0; pass<400; pass++){
    let flipped = false;
    for(const g of past){ const win = g.result.winner, lose = win===g.home ? g.away : g.home;
      if(w[win] > need[win] && w[lose] < need[lose]){ w[win]--; l[win]++; w[lose]++; l[lose]--; const hs = g.result.hScore; g.result.hScore = g.result.aScore; g.result.aScore = hs; g.result.winner = lose; flipped = true; } }
    if(!flipped) break;
  }
  // two-step fix through a third team when the two teams that are off never met
  const flip = g => { const win = g.result.winner, lose = win===g.home ? g.away : g.home; w[win]--; l[win]++; w[lose]++; l[lose]--; const hs = g.result.hScore; g.result.hScore = g.result.aScore; g.result.aScore = hs; g.result.winner = lose; };
  for(let pass=0; pass<60; pass++){
    const over = STATE.teams.map(t=>t.key).find(k=>w[k]>need[k]), under = STATE.teams.map(t=>t.key).find(k=>w[k]<need[k]);
    if(!over || !under) break;
    const g1s = past.filter(g=>g.result.winner===over), g2s = past.filter(g=>(g.home===under||g.away===under) && g.result.winner!==under);
    let done = false;
    for(const g1 of g1s){ const c = g1.home===over ? g1.away : g1.home; const g2 = g2s.find(g=>g.result.winner===c); if(g2){ flip(g1); flip(g2); done = true; break; } }
    if(!done) break;
  }
  STATE.teams.forEach(t=>{ t.wins = w[t.key]; t.losses = l[t.key];
    const recent = past.filter(g=>g.home===t.key||g.away===t.key).sort((a,b)=>b.day-a.day).slice(0,10).map(g=>g.result.winner===t.key?'W':'L');
    t.lastTen = recent.slice().reverse(); let s = 0; for(const x of recent){ if(x===recent[0]) s++; else break; } t.streak = recent[0]==='W' ? s : -s; });
  STATE.day = TODAY_DAY;
  // real stat lines so far, scaled to the games each team has played here
  STATE.players.forEach(p=>{
    const r = p.real2627; if(!p.team || !r || !r.gp || !r.mpg) return;
    const t = STATE.teams.find(x=>x.key===p.team), tg = t.wins + t.losses, rt = real[p.team] ? real[p.team][0]+real[p.team][1] : tg;
    const g = Math.min(tg, Math.round(r.gp * tg / Math.max(1, rt))); if(!g) return;
    const s = p.seasonStats, per = (x36) => Math.round((x36||0) * r.mpg/36 * g);
    s.g = g; s.min = Math.round(r.mpg*g); s.pts = per(r.pts36); s.reb = per(r.reb36); s.ast = per(r.ast36);
    s.fga = Math.round(s.pts/1.17); s.fg3a = Math.round(s.fga*(0.15 + (p.three/99)*0.4)); s.fg3 = Math.round(s.fg3a*0.36);
    s.fg = Math.round(s.fga*0.47); s.ft = Math.max(0, s.pts - (2*s.fg + s.fg3)); s.fta = Math.round(s.ft/0.78);
    s.stl = Math.round(p.perim_d/55 * r.mpg/36 * g * 0.9); s.blk = Math.round(p.int_d/55 * r.mpg/36 * g * 0.6); s.tov = Math.round((s.ast*0.4 + s.fga*0.08));
  });
  // the seeded lines cover most but not every player, so scale each team's points to its game scores
  STATE.teams.forEach(t=>{
    const scored = past.filter(g=>g.home===t.key||g.away===t.key).reduce((s,g)=>s + (g.home===t.key ? g.result.hScore : g.result.aScore), 0);
    const ro = rosterOf(t.key).filter(p=>p.seasonStats && p.seasonStats.g), seeded = ro.reduce((s,p)=>s+p.seasonStats.pts, 0);
    if(!seeded || !scored) return;
    // the missing points belong to players with no real line (injured or rarely used); give them modest lines
    let missing = scored - seeded;
    const rest = rosterOf(t.key).filter(p=>!(p.seasonStats && p.seasonStats.g) && !p.two_way).sort((a,b)=>b.ovr-a.ovr).slice(0,4);
    const tg = t.wins + t.losses;
    if(missing>0 && rest.length){
      const wsum = rest.reduce((s,p)=>s+p.ovr,0);
      rest.forEach(p=>{ const s = p.seasonStats, pts = Math.round(missing * p.ovr/wsum), g = Math.max(1, Math.round(tg*0.55));
        s.g = g; s.min = Math.round(g*Math.min(24, 6 + pts/g)); s.pts = pts; s.reb = Math.round(g*2.5); s.ast = Math.round(g*1.2);
        s.fga = Math.round(pts/1.15); s.fg = Math.round(s.fga*0.46); s.fg3a = Math.round(s.fga*0.35); s.fg3 = Math.round(s.fg3a*0.35); s.ft = Math.max(0, pts - (2*s.fg + s.fg3)); s.fta = Math.round(s.ft/0.75); s.stl = Math.round(g*0.6); s.blk = Math.round(g*0.3); s.tov = Math.round(g*0.9); });
    } else {
      const f = clamp(scored/seeded, 0.92, 1.08);
      ro.forEach(p=>['pts','fg','fga','fg3','fg3a','ft','fta'].forEach(k=>p.seasonStats[k] = Math.round(p.seasonStats[k]*f)));
    }
  });
  // the real 2026 NBA Cup is already decided: Boston beat San Antonio 94-84, Tatum MVP
  if(STATE.cup){
    const tat = STATE.players.find(p=>p.name==='Jayson Tatum');
    STATE.cup.champion = 'BOS'; STATE.cup.ko = {seeds:{East:[],West:[]}, qf:[], sf:[], final:{home:'BOS', away:'SAS', hs:94, as:84, winner:'BOS'}, real:false};
    STATE.cup.mvp = tat ? tat.uid : null; STATE.cup.realNote = true;
    (STATE.cupHistory ||= []).push({season:'2026-27', champ:'BOS', runner:'SAS', score:'94-84', mvp:'Jayson Tatum'});
  }
  STATE.fromToday = true;
  logNews('League started from the real standings through Dec. 23, 2026. Records match each team\'s real win percentage; games played can differ by a game or two.');
}
function seedCupHistory(){
  if(STATE.cupHistory && STATE.cupHistory.some(h=>h.real)) return;
  STATE.cupHistory = [{season:'2023-24', champ:'LAL', runner:'IND', score:'', mvp:'LeBron James', real:true}, {season:'2024-25', champ:'MIL', runner:'OKC', score:'97-81', mvp:'Giannis Antetokounmpo', real:true},
    {season:'2025-26', champ:'NYK', runner:'SAS', score:'124-113', mvp:'Jalen Brunson', real:true}].concat(STATE.cupHistory||[]);
}
const __newGame8 = window.newGame;
window.newGame = function(){
  const r = __newGame8.apply(this, arguments);
  settings(); seedCupHistory(); assignJerseys();
  if(typeof START_UI!=='undefined' && START_UI.fromToday) applyToday();
  return r;
};
const __roll8 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ const r = __roll8.apply(this, arguments); applyTraining(); assignJerseys(); return r; };
const __start8 = window.renderStartScreen;
window.renderStartScreen = function(){
  return __start8.apply(this, arguments).replace('<button class="primary" id="btnNewGame">Start league</button>',
    `<label class="small" style="display:block;margin:0 0 12px"><input type="checkbox" id="fromToday" ${START_UI.fromToday?'checked':''}> <b>Start from today</b>: real standings through Dec. 23, 2026, with real stats so far and the real NBA Cup result</label>
     <button class="primary" id="btnNewGame">Start league</button>`);
};
const __startH8 = window.attachStartHandlers;
window.attachStartHandlers = function(){ __startH8.apply(this, arguments); const c = document.getElementById('fromToday'); if(c) c.onchange = ()=>{ START_UI.fromToday = c.checked; }; };

/* ---------- pages ---------- */
function renderSettings(){
  const s = settings();
  // stacked rows (not a table) so the sliders stay on screen on a phone
  const slider = (k, label, min, max, step, fmt, note) => `<div style="padding:10px 0;border-bottom:1px solid var(--gm-border)"><b>${label}</b><div class="tiny muted">${note}</div>
    <div class="flexrow" style="gap:12px;align-items:center;margin-top:6px"><input type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}" style="flex:1;max-width:340px;accent-color:#D71920" aria-label="${label}"><span class="mono" data-setv="${k}" style="min-width:60px">${fmt(s[k])}</span></div></div>`;
  const pct = v => `${Math.round(v*100)}%`;
  return `<div class="card"><h3>League settings</h3><p class="small">Tune the league to taste. Changes apply right away. The defaults match the real NBA as closely as the game can.</p>
    <div>
    ${slider('prog','Player progression',0.5,1.5,0.05,pct,'How fast young players improve.')}
    ${slider('injury','Injury rate',0,2,0.1,pct,'0% turns injuries off.')}
    ${slider('trade','Trade strictness',0.8,1.4,0.02,pct,'On top of your difficulty. 100% is normal for it.')}
    ${slider('scoring','Scoring level',-8,8,1,v=>(v>0?'+':'')+v+' pts','Points per team per game vs the real 2026-27 average (112.6).')}
    ${slider('pace','Pace',92,104,0.5,v=>(+v).toFixed(1)+' poss.','Possessions per team per game. The real 2026-27 pace is 97.9. More possessions means more points, shots, rebounds and assists.')}
    </div><button class="small" id="setReset" style="margin-top:10px">Reset to defaults</button></div>
    <div class="card"><h3>Switch teams</h3><p class="small">Take over another team in this league. The CPU runs your old team from here on.</p>
      <select id="switchTeam" aria-label="Team">${TEAMS.slice().sort((a,b)=>a.city.localeCompare(b.city)).map(t=>`<option value="${t.key}" ${t.key===STATE.userTeam?'selected':''}>${t.city} ${t.name}</option>`).join('')}</select> <button class="small primary" id="switchGo">Switch</button></div>`;
}
function legacyCards(){
  const tk = STATE.userTeam, ach = STATE.achievements||{}, ret = (STATE.retiredJerseys||{})[tk]||[];
  const cands = STATE.players.filter(p=>seasonsWithTeam(p,tk)>=5 && (p.retired || p.team!==tk || seasonsWithTeam(p,tk)>=8) && !ret.some(r=>r.uid===p.uid)).slice(0,8);
  return `<div class="grid cols-2"><div class="card"><h3 style="margin-top:0">Achievements (${Object.keys(ach).length}/${ACHIEVEMENTS.length})</h3>
      ${ACHIEVEMENTS.map(a=>`<div class="small" style="opacity:${ach[a.id]?1:0.5}">${ach[a.id]?'✓':'·'} <b>${a.label}</b>: ${a.desc}${ach[a.id]?` <span class="muted">(${ach[a.id]})</span>`:''}</div>`).join('')}</div>
    <div class="card"><h3 style="margin-top:0">Retired numbers</h3>${ret.length ? ret.map(r=>`<div class="small"><b>No. ${r.num}</b> ${esc(r.name)} <span class="muted">(${r.season})</span></div>`).join('') : '<p class="small muted">None yet.</p>'}
      ${cands.length ? `<p class="small" style="margin-top:8px">Eligible (5+ seasons with you):</p>${cands.map(p=>`<div class="small">${esc(p.name)} No. ${p.jersey ?? '-'} <button class="small" data-retire="${p.uid}">Retire his number</button></div>`).join('')}` : ''}
      ${STATE.ownerMsg ? `<p class="small" style="margin-top:10px"><b>Ownership, ${STATE.ownerMsg.season}:</b> ${esc(STATE.ownerMsg.text)}</p>` : ''}</div></div>`;
}
function practiceCard(){
  const cur = (STATE.practice||{})[STATE.userTeam] || 'normal';
  return `<div class="card"><h3 style="margin-top:0">Practice intensity</h3><div class="flexrow" style="gap:6px">${Object.entries(PRACTICE).map(([k,v])=>`<button class="small ${k===cur?'primary':''}" data-practice="${k}">${v.label}</button>`).join('')}</div>
    <p class="tiny muted">Intense practice helps players 25 and under develop but raises injury risk about 20%. Light practice does the opposite.</p></div>`;
}
const __renderPage8 = window.renderPage;
window.renderPage = function(){ if(!VIEWPLAYER && !VIEWBOX && NAV==='settings') return renderSettings(); return __renderPage8.apply(this, arguments); };
const __renderCup8 = window.renderCup;
window.renderCup = function(){ const h = __renderCup8.apply(this, arguments); return STATE.cup && STATE.cup.realNote ? h.replace('<div class="grid cols-3">', '<div class="card"><p class="small">This league started after the real 2026 Cup, so the champion is real. Group tables here are simulated.</p></div><div class="grid cols-3">') : h; };
AFTER_RENDER_HOOKS.push(function layer8(){
  if(!STATE) return;
  const nav = document.querySelector('.sidebar');
  if(nav && !document.getElementById('navSet')){ const it = [...nav.querySelectorAll('.navbtn')].find(n=>/^Customize League/.test(n.textContent)); if(it){ it.insertAdjacentHTML('afterend', `<div class="navbtn ${NAV==='settings'?'active':''}" id="navSet">League Settings</div>`); document.getElementById('navSet').onclick = ()=>{ NAV='settings'; VIEWPLAYER=null; VIEWBOX=null; SIDEBAR_OPEN=false; render(); }; } }
  if(NAV==='settings' && !VIEWPLAYER){
    document.querySelectorAll('[data-set]').forEach(r=>{ r.oninput = ()=>{ settings()[r.dataset.set] = +r.value; const v = document.querySelector(`[data-setv="${r.dataset.set}"]`); if(v) v.textContent = r.dataset.set==='scoring' ? ((+r.value>0?'+':'')+r.value+' pts') : Math.round(r.value*100)+'%'; }; r.onchange = ()=>saveGame(); });
    const rs = document.getElementById('setReset'); if(rs) rs.onclick = ()=>{ STATE.settings = {prog:1, injury:1, trade:1, scoring:0, pace:97.9}; saveGame(); render(); };
    const sw = document.getElementById('switchGo'); if(sw) sw.onclick = ()=>{ const k = document.getElementById('switchTeam').value; if(k===STATE.userTeam) return; const oldMain = STATE.mainTeam || STATE.userTeam; (STATE.gmHistory ||= []).push({team:oldMain, seasons:(STATE.gmSeat||{}).seasonsAsGM||0, until:STATE.seasonLabel, switched:true});
      STATE.userTeam = k; VIEWTEAM = k; afterNewJob(oldMain, k); STATE.gmSeat = {confidence:seatStart(65), seasonsAsGM:0, expectedWins:seatExpected(k), fired:false}; STATE.tradeVersion = (STATE.tradeVersion||0)+1; logNews(`You took over the ${teamName(k)}.`); NAV = 'dashboard'; saveGame(); render(); };
  }
  if(NAV==='frontoffice' && !VIEWPLAYER){ const last = document.querySelector('.main .card:last-of-type'); if(last && !document.getElementById('legMark')) last.insertAdjacentHTML('afterend', `<span id="legMark"></span>` + legacyCards()); }
  document.querySelectorAll('[data-retire]').forEach(b=>b.onclick=()=>retireJersey(b.dataset.retire));
  if(NAV==='gameplan' && !VIEWPLAYER){ const first = document.querySelector('.main .grid'); if(first && !document.getElementById('prMark')) first.insertAdjacentHTML('beforebegin', `<span id="prMark"></span>` + practiceCard()); }
  document.querySelectorAll('[data-practice]').forEach(b=>b.onclick=()=>{ (STATE.practice ||= {})[STATE.userTeam] = b.dataset.practice; saveGame(); render(); });
  if(VIEWPLAYER){
    const p = findPlayerAnywhere(VIEWPLAYER), mark = document.getElementById('p7Mark');
    if(p && mark && !document.getElementById('p8Mark')){
      const hist = (p.injuryHistory||[]).slice(-4).reverse();
      const mine = p.team===STATE.userTeam;
      mark.nextElementSibling.insertAdjacentHTML('beforeend', `<span id="p8Mark"></span>
        ${p.jersey!=null ? `<p class="small" style="margin-top:8px"><b>No. ${p.jersey}</b></p>` : ''}
        ${mine ? `<p class="small"><label>Training focus: <select id="trainSel" aria-label="Training focus">${Object.entries(TRAIN_FOCUS).map(([k,v])=>`<option value="${k}" ${(p.trainFocus||'balanced')===k?'selected':''}>${v.label}</option>`).join('')}</select></label>
          <label style="margin-left:12px"><input type="checkbox" id="loadSel" ${p.loadMgmt?'checked':''}> Rest on back-to-backs</label></p>
          <p class="tiny muted">Training focus adds growth to those skills each offseason (most for players 24 and under). Resting on back-to-backs cuts injury risk about 25%.</p>` : ''}
        ${hist.length ? `<p class="small"><b>Injury history:</b> ${hist.map(h=>`${esc(h.name)} (${h.season}, ${h.weeks} wk)`).join(', ')}</p>` : ''}`);
      const ts = document.getElementById('trainSel'); if(ts) ts.onchange = ()=>{ p.trainFocus = ts.value; saveGame(); };
      const ls = document.getElementById('loadSel'); if(ls) ls.onchange = ()=>{ p.loadMgmt = ls.checked; saveGame(); };
    }
  }
});
