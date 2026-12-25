/* ============================== 2K-STYLE RATINGS ==============================
   The sim engine keeps its own rating scale (box scores are calibrated to it). Everything shown
   on screen is on a 2K-style scale instead, mapped from the league's real distribution when the
   game data was built: the best player in the league is about 98, a typical starter 78-82, the
   middle of the league about 75, the end of a bench in the 60s. Attributes use the same idea on
   a 25-99 range. R2K holds engine -> 2K knots for OVR and each attribute. */
function map2k(key, v){
  const kn = R2K[key] || R2K.ovr;
  if(v==null || isNaN(v)) return '';
  if(v <= kn[0][0]) return clamp(Math.round(kn[0][1] - (kn[0][0]-v)*0.8), 25, 99);
  for(let i=1;i<kn.length;i++){
    if(v <= kn[i][0]){ const [e0,k0] = kn[i-1], [e1,k1] = kn[i]; return clamp(Math.round(k0 + (k1-k0)*(v-e0)/(e1-e0)), 25, 99); }
  }
  const [eL,kL] = kn[kn.length-1];
  return clamp(Math.round(kL + (v-eL)*0.4), 25, 99);
}
function ovr2k(p){ return map2k('ovr', p.ovr); }
function pot2k(p){
  const now = ovr2k(p), ceil = map2k('ovr', Math.max(p.potential||p.ovr, p.ovr));
  if(p.age>=27) return now;                                   // a veteran's potential is what he is
  if(p.age>=25) return Math.round(now + (ceil-now)*0.5);
  return ceil;
}
// 2K-style potential grade for the profile and draft room
function potGrade(v){ return v>=95?'A+':v>=91?'A':v>=88?'A-':v>=85?'B+':v>=82?'B':v>=79?'B-':v>=76?'C+':v>=73?'C':v>=70?'C-':'D'; }

/* ============================== PROGRESSION ==============================
   Like 2K's MyNBA: ratings move three times a year. Two in-season updates (about a third and
   two thirds of the way through the schedule) are driven by how a player is actually playing
   against what his rating says he should produce, plus his age. The offseason update is the
   big one: young players grow toward their potential, primes hold, and veterans decline.
   Every update is logged on the Progression page. */
const PROG_POINTS = [0.34, 0.67];
function gameScore36(s){
  if(!s || !s.min) return null;
  const gs = s.pts + 0.4*s.fg - 0.7*s.fga - 0.4*(s.fta-s.ft) + 0.5*s.reb + 0.7*s.ast + s.stl + 0.7*s.blk - s.tov;
  return gs/s.min*36;
}
function applyOvrDelta(p, d){
  if(!d) return;
  p.ovr = clamp(p.ovr + d, 25, 99);
  SKILL_ATTRS.forEach(k=>{ p[k] = clamp(p[k] + d + (Math.random()<0.3 ? randInt(-1,1) : 0), 25, 99); });
  if(p.ovr > (p.potential||0)) p.potential = p.ovr; // ceiling moves up with a breakout
}
function logProgression(kind, label, before){
  const changes = [];
  STATE.players.forEach(p=>{
    if(p.retired || before[p.uid]==null) return;
    const from = map2k('ovr', before[p.uid]), to = ovr2k(p);
    if(from!==to) changes.push({uid:p.uid, name:p.name, team:p.team, age:p.age, from, to});
    (p.ovrHist ||= []).push({s:STATE.seasonLabel, k:label, v:to});
    if(p.ovrHist.length>24) p.ovrHist.shift();
  });
  changes.sort((a,b)=>(b.to-b.from)-(a.to-a.from));
  (STATE.progLog ||= []).unshift({kind, label, season:STATE.seasonLabel, changes});
  if(STATE.progLog.length>8) STATE.progLog.length = 8;
  const up = changes[0], down = changes[changes.length-1];
  if(up && down) logNews(`${label}: biggest riser ${up.name} (${up.from} to ${up.to}), biggest drop ${down.name} (${down.from} to ${down.to}).`);
  const mine = changes.filter(c=>c.team===STATE.userTeam);
  if(mine.length) logNews(`${label} for your team: ${mine.slice(0,4).map(c=>`${c.name} ${c.to>c.from?'+':''}${c.to-c.from}`).join(', ')}.`);
}
function runInSeasonProgression(n){
  const qual = STATE.players.filter(p=>p.team && p.seasonStats && p.seasonStats.min>=300 && p.seasonStats.g>=10);
  if(qual.length<40) return;
  const xs = qual.map(p=>p.ovr), ys = qual.map(p=>gameScore36(p.seasonStats));
  const mx = xs.reduce((a,b)=>a+b,0)/xs.length, my = ys.reduce((a,b)=>a+b,0)/ys.length;
  let sxy=0, sxx=0; xs.forEach((x,i)=>{ sxy += (x-mx)*(ys[i]-my); sxx += (x-mx)*(x-mx); });
  const b = sxx ? sxy/sxx : 0, a = my - b*mx;
  const resid = ys.map((y,i)=>y-(a+b*xs[i]));
  const sd = Math.sqrt(resid.reduce((s,r)=>s+r*r,0)/resid.length) || 1;
  const before = {}; STATE.players.forEach(p=>before[p.uid]=p.ovr);
  // raw change from production against rating, plus age; centered so the league as a whole
  // doesn't drift up or down, only individual players do
  const raw = qual.map((p,i)=>{
    const mpg = p.seasonStats.min/p.seasonStats.g;
    const z = resid[i]/sd, rel = clamp((mpg-8)/22, 0, 1); // spot minutes say little about a player
    const ageAdj = p.age<=21?0.5 : p.age<=24?0.25 : p.age<=27?0 : p.age<=30?-0.15 : p.age<=33?-0.4 : -0.8;
    return z*1.1*rel + ageAdj + (Math.random()-0.5)*0.6;
  });
  const mean = raw.reduce((a,b)=>a+b,0)/raw.length;
  qual.forEach((p,i)=>{
    let d = clamp(Math.round(raw[i]-mean), -2, 2);
    if(d>0 && p.age>25 && p.ovr+d > (p.potential||p.ovr)+1) d = Math.max(0, (p.potential||p.ovr)+1-p.ovr); // past 25, no blowing through the ceiling
    applyOvrDelta(p, d);
  });
  logProgression('inseason', `Progression update ${n}`, before);
}
function maybeInSeasonProgression(){
  if(STATE.phase!=='regular' || !STATE.schedule.length) return;
  const played = STATE.schedule.filter(g=>g.played).length / STATE.schedule.length;
  STATE.progDone ||= [];
  PROG_POINTS.forEach((pt,i)=>{ if(played>=pt && !STATE.progDone.includes(i)){ STATE.progDone.push(i); runInSeasonProgression(i+1); } });
}

function renderProgression(){
  const log = STATE.progLog || [];
  if(!log.length) return `<div class="card"><h3>Progression</h3><p class="muted">Ratings update about a third of the way into the season, again at two thirds, and then in the offseason. The first update hasn't happened yet.</p></div>`;
  const idx = clamp(PROG_VIEW||0, 0, log.length-1), L = log[idx];
  const row = c => `<tr><td><span class="click" data-player="${c.uid}">${c.name}</span></td><td>${c.team?teamInfo(c.team).abbr:'FA'}</td><td class="num">${c.age}</td><td class="num">${ratingSpan(c.from)}</td><td class="num">${ratingSpan(c.to)}</td><td class="num"><b style="color:${c.to>c.from?'var(--fg)':'var(--accent)'}">${c.to>c.from?'+':''}${c.to-c.from}</b></td></tr>`;
  const head = `<thead><tr><th>Player</th><th>Team</th><th class="num">Age</th><th class="num">Before</th><th class="num">After</th><th class="num">Change</th></tr></thead>`;
  const mine = L.changes.filter(c=>c.team===STATE.userTeam);
  const ups = L.changes.filter(c=>c.to>c.from).slice(0,15), downs = L.changes.filter(c=>c.to<c.from).slice(-15).reverse();
  return `<div class="card">
    <div class="flexrow" style="justify-content:space-between"><h3 style="margin:0">Progression</h3>
      <select id="progPick">${log.map((x,i)=>`<option value="${i}" ${i===idx?'selected':''}>${x.season} · ${x.label}</option>`).join('')}</select></div>
    <p class="small muted">Ratings on a 2K-style scale. In-season updates follow how a player is producing against his rating, plus age. The offseason update is the big one: young players grow toward their potential and veterans decline.</p>
  </div>
  <div class="card"><h3>Your team</h3>${mine.length?`<div class="tablewrap"><table>${head}<tbody>${mine.map(row).join('')}</tbody></table></div>`:'<p class="muted">No changes for your team in this update.</p>'}</div>
  <div class="grid cols-2">
    <div class="card"><h3>Biggest risers</h3><div class="tablewrap"><table>${head}<tbody>${ups.map(row).join('')}</tbody></table></div></div>
    <div class="card"><h3>Biggest drops</h3><div class="tablewrap"><table>${head}<tbody>${downs.map(row).join('')}</tbody></table></div></div>
  </div>`;
}
let PROG_VIEW = 0;

/* ============================== DEAD MONEY ==============================
   Waived players keep counting against the cap: their remaining guaranteed money stays on the
   books for the life of the deal, or is spread over twice the years left plus one when stretched.
   Real dead money from the 2026-27 books (Basketball Reference) is loaded at the start. */
function deadMoneyFor(teamKey, offset){
  return sum((STATE.deadMoney||[]).filter(d=>d.team===teamKey), d=>d.amounts[offset||0]||0);
}
function addDeadMoney(teamKey, name, amounts){
  (STATE.deadMoney ||= []).push({team:teamKey, name, amounts});
}
function rollDeadMoney(){
  (STATE.deadMoney||[]).forEach(d=>d.amounts.shift());
  STATE.deadMoney = (STATE.deadMoney||[]).filter(d=>d.amounts.some(a=>a>0));
}
function renderDeadMoneyCard(teamKey){
  const rows = (STATE.deadMoney||[]).filter(d=>d.team===teamKey && d.amounts[0]>0);
  if(!rows.length) return '';
  return `<div class="card"><h3>Dead money</h3><div class="tablewrap"><table><thead><tr><th>Player</th><th class="right">This season</th><th class="center">Seasons left</th></tr></thead>
    <tbody>${rows.map(d=>`<tr><td>${esc(d.name)}</td><td class="right">${fmtM(d.amounts[0])}</td><td class="center">${d.amounts.filter(a=>a>0).length}</td></tr>`).join('')}</tbody></table></div>
    <p class="tiny muted">Counts against the cap, tax and aprons.</p></div>`;
}

/* ============================== CONTRACT OPTIONS ==============================
   Player and team options from the real contracts. When free agency opens, any option on next
   season's money is decided: a player opts out when his market value clearly beats the option,
   a team declines when the player is not worth the money. Your own team's options follow the
   same rule and are reported in the news. */
function optionText(p){
  const o = (p.options||[]).filter(x=>x.y>=1 && x.y<p.years_remaining);
  if(!o.length) return '';
  const base = parseInt(STATE.seasonLabel.slice(0,4),10);
  return o.map(x=>`${x.t==='t'?'Team':'Player'} option ${base+x.y}-${String(base+x.y+1).slice(2)}`).join(', ');
}
function decideOptions(){
  STATE.players.forEach(p=>{
    if(!p.team || !p.options || !p.options.length) return;
    const o = p.options.find(x=>x.y===1);
    if(!o || p.years_remaining<=1) return;
    const next = projectedSalary(p,1), ask = estimateFAAsk(p), mine = p.team===STATE.userTeam;
    if(o.t==='p' || o.t==='e'){
      if(ask > next*1.15 && p.age<=32){
        logNews(`${p.name} declines his ${fmtM(next)} player option with the ${teamName(p.team)} and becomes a free agent.`);
        p.lastTeam = p.team; p.team = null; p.years_remaining = 0; p.options = [];
      } else if(mine) logNews(`${p.name} picks up his ${fmtM(next)} player option.`);
    } else if(o.t==='t'){
      if(ask < next*0.7){
        logNews(`The ${teamName(p.team)} decline ${p.name}'s ${fmtM(next)} team option.`);
        p.lastTeam = p.team; p.team = null; p.years_remaining = 0; p.options = [];
      } else if(mine) logNews(`Your front office picks up ${p.name}'s ${fmtM(next)} team option.`);
    }
    if(p.options) p.options = p.options.filter(x=>x!==o);
  });
}

/* ============================== SAVED CAP FIGURES ==============================
   The cap, tax and aprons grow every season. They live in the save so a reloaded game keeps
   the right numbers, and a new game starts back at the real 2026-27 figures. */
const CBA_BASE = JSON.parse(JSON.stringify(CBA));
function snapshotCBA(){ if(STATE) STATE.cba = JSON.parse(JSON.stringify(CBA)); }
function restoreCBA(){ Object.assign(CBA, JSON.parse(JSON.stringify(STATE && STATE.cba ? STATE.cba : CBA_BASE))); }

/* ============================== ROSTER FILL ==============================
   Every team carries at least 14 players. Over-the-cap teams can still add one real player a
   summer with the mid-level exception (the full one below the 1st apron, the taxpayer one below
   the 2nd apron), then fill the rest with minimum deals. Runs after CPU free agency and again
   before each season tips off (retirements happen in between). */
const ROSTER_TARGET = 14;
function fillRoster(tk, quiet){
  const signed = [];
  const sal = teamSalaryTotal(tk);
  if(tk!==STATE.userTeam && rosterOf(tk).length < 15 && sal < CBA.APRON2 && !(STATE.mleUsed||{})[tk]){
    const mle = sal < CBA.APRON1 ? CBA.NTMLE : CBA.TMLE;
    const pick = freeAgentPool().filter(p=>!p.retired && estimateFAAsk(p)<=mle).sort((a,b)=>b.ovr-a.ovr)[0];
    if(pick && pick.ovr >= 45){ signFreeAgent(pick, tk, Math.max(minSalary(pick.yos||0), estimateFAAsk(pick)), randInt(1,3)); (STATE.mleUsed ||= {})[tk] = true; signed.push(pick.name); }
  }
  let guard = 0;
  while(rosterOf(tk).length < ROSTER_TARGET && guard++ < 15){
    const avail = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr);
    if(!avail.length) break;
    const pick = avail[Math.min(avail.length-1, randInt(0,3))];
    signFreeAgent(pick, tk, minSalary(pick.yos||0), 1); signed.push(pick.name);
  }
  // teams under the salary floor spend up to it on the best free agents they can fit
  let fg = 0;
  while(tk!==STATE.userTeam && teamSalaryTotal(tk) < CBA.FLOOR && rosterOf(tk).length < 15 && fg++ < 4){
    const short = CBA.FLOOR - teamSalaryTotal(tk);
    const pick = freeAgentPool().filter(p=>!p.retired).sort((a,b)=>b.ovr-a.ovr)[0];
    if(!pick) break;
    // like real teams near the floor, they overpay on a short deal rather than pay the shortfall
    signFreeAgent(pick, tk, Math.max(estimateFAAsk(pick), Math.min(short, CBA.CAP*0.2)), 1); signed.push(pick.name);
  }
  if(tk===STATE.userTeam && signed.length && !quiet) logNews(`Your roster was below ${ROSTER_TARGET}, so your front office signed ${signed.join(', ')} to minimum deals.`);
  return signed;
}
function fillAllRosters(){ STATE.teams.forEach(t=>fillRoster(t.key)); }

/* ---------- offseason progression on the 2K scale ----------
   The yearly change is set in 2K terms by age (a 20-year-old gains about 4 on average, a
   28-year-old holds, a 33-year-old loses about 2.5, a 36-year-old about 5), scaled by how far a
   young player sits from his potential, with player-to-player spread. It is then converted back
   to the engine scale so box scores follow. */
const AGE_CURVE_2K = {19:2.8,20:2.6,21:2.3,22:1.9,23:1.5,24:1.1,25:0.8,26:0.5,27:0.3,28:0.1,29:-0.3,30:-0.7,31:-1.1,32:-1.6,33:-2.1,34:-2.6,35:-3.1,36:-3.6,37:-4.1,38:-4.6,39:-5.2};
function inv2k(key, k){
  const kn = R2K[key] || R2K.ovr;
  if(k <= kn[0][1]) return kn[0][0] - (kn[0][1]-k)/0.8;
  for(let i=1;i<kn.length;i++){ if(k <= kn[i][1]){ const [e0,k0] = kn[i-1], [e1,k1] = kn[i]; return e0 + (e1-e0)*(k-k0)/((k1-k0)||1); } }
  const [eL,kL] = kn[kn.length-1]; return eL + (k-kL)/0.4;
}
function offseasonOvrChange(p){
  const k = ovr2k(p), kp = pot2k(p);
  let base = AGE_CURVE_2K[clamp(p.age,19,39)];
  if(base<0 && k>=84) base *= 0.7;
  if(typeof mentorBonus==='function') base += mentorBonus(p);   // a veteran mentor helps a young player grow   // great players age more slowly (2K kept a 37-year-old Durant in the high 80s)
  if(base>0) base *= clamp((kp-k)/6, 0.2, 1.15) * (1 + (p._dev||0)*0.08); // development staff speeds growth
  const spread = p.age<=24 ? 2.2 : p.age<=30 ? 1.3 : 1.6;
  let d = base + (Math.random()+Math.random()-1)*spread;
  if(base>0 && k+d > kp+1) d = Math.max(0, kp+1-k);
  const target = clamp(Math.round(k + d), 25, 99);
  return Math.round(inv2k('ovr', target)) - p.ovr;
}

/* ---------- league balance ----------
   2K re-rates the whole league every year, so a 90 always means the same thing relative to the
   league. After each offseason the top 450 players' average overall (and spread) and average
   attributes are pulled back to where the real 2026-27 league started. Individual players still
   rise and fall. Without this, ratings and scoring creep up every season. */
function leagueTop(){ return STATE.players.filter(p=>!p.retired && !p.isProspect).sort((a,b)=>b.ovr-a.ovr).slice(0,420); } // signed or not, so mid-free-agency timing doesn't skew it
function leagueSnapshot(){
  const top = leagueTop();
  const q = {ovr: top.map(p=>p.ovr).sort((a,b)=>b-a)};
  SKILL_ATTRS.concat(PHYSICAL_ATTRS).forEach(k=>{ q[k] = top.map(p=>p[k]).sort((a,b)=>b-a); });
  return {q, n:top.length};
}
function rnd(x){ const f = Math.floor(x); return f + (Math.random() < x-f ? 1 : 0); }
// rank-for-rank re-rating: the Nth best overall (and the Nth best shooter, passer...) in the
// league is given the rating the Nth best had in the real 2026-27 league; everyone below the top
// 450 moves by the same amount as the 450th player
function normalizeLeague(){
  const base = STATE.leagueBase; if(!base || !base.q) return;
  const top = leagueTop(); if(top.length<300) return;
  const all = STATE.players.filter(p=>!p.retired);
  const inTop = new Set(top.map(p=>p.uid));
  ['ovr'].concat(SKILL_ATTRS, PHYSICAL_ATTRS).forEach(k=>{
    const ref = base.q[k]; if(!ref) return;
    const ranked = top.slice().sort((a,b)=>b[k]-a[k] || Math.random()-0.5);
    const n = Math.min(ranked.length, ref.length);
    const tail = ref[n-1] - ranked[n-1][k];
    ranked.forEach((p,i)=>{
      const target = i<n ? ref[i] : p[k] + tail;
      const d = target - p[k];
      p[k] = clamp(Math.round(p[k] + d), 25, 99);
      if(k==='ovr') p.potential = clamp((p.potential||p.ovr) + Math.round(d), p.ovr, 99);
    });
    all.forEach(p=>{ if(inTop.has(p.uid)) return; p[k] = clamp(Math.round(p[k] + tail), 25, 99); if(k==='ovr') p.potential = clamp((p.potential||p.ovr) + Math.round(tail), p.ovr, 99); });
  });
}
/* ---------- money grows with the cap ----------
   Minimum and rookie-scale salaries and free agent asks are tied to the cap, so payrolls keep
   pace as the cap rises about 6% a year. A free agent's ask is a share of the cap set by his
   2K-scale overall, limited by the real max (25% of the cap under 7 years of service, 30% for
   7-9, 35% for 10 or more). */
function capRatio(){ return CBA.CAP / CBA_BASE.CAP; }
// calibrated Dec 25, 2026 to the median real 2026-27 contract (share of the cap) at each 2K rating
const ASK_CURVE = [[68,0],[70,0.032],[72,0.045],[74,0.056],[76,0.064],[78,0.078],[80,0.10],[82,0.145],[84,0.20],[86,0.25],[88,0.285],[90,0.31],[93,0.34],[96,0.35]];
function faAskShare(k){
  if(k<=ASK_CURVE[0][0]) return 0;
  for(let i=1;i<ASK_CURVE.length;i++){ if(k<=ASK_CURVE[i][0]){ const [a0,s0]=ASK_CURVE[i-1],[a1,s1]=ASK_CURVE[i]; return s0+(s1-s0)*(k-a0)/(a1-a0); } }
  return 0.35;
}
function saveSoon(){ saveGame(); }
addEventListener('pagehide', ()=>{ if(STATE) saveGameNow(); });
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden' && STATE) saveGameNow(); });
/* players who sit unsigned leave the league (overseas or retired): a 31-plus free agent usually
   goes after one unsigned summer, anyone after two. Only notable careers stay in the record books. */
function cullFreeAgents(){
  STATE.players.forEach(p=>{
    if(p.team || p.retired) return;
    p.faSeasons = (p.faSeasons||0) + 1;
    if((p.age>=31 && Math.random()<0.7) || p.faSeasons>=2 || (p.age>=27 && ovr2k(p)<66)){
      p.retired = true; p.retiredSeason = STATE.seasonLabel; p.hof = careerValue(p) >= HOF_THRESHOLD;
      if(ovr2k(p)>=76) logNews(`${p.name} goes unsigned and leaves the league.`);
    }
  });
}
