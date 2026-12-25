/* ---------- Pass 10 (Dec 25, 2026): MyLeague features ----------
   Pace setting, personalities and clashes, player rivalries, contract incentives, max free agent
   pitches in the moratorium, draft interviews and a real Hall of Fame. Personality traits are made
   up for the game, the same for a player in every league. */

/* ===== pace ===== */
const REAL_PACE = 97.9;   // 2026-27 league pace, Basketball Reference, Dec 24
function paceF(){ const s = STATE && STATE.settings; return ((s && s.pace) || REAL_PACE) / REAL_PACE; }
// more or fewer possessions: shots, rebounds, assists and the rest scale before the box is matched to the score
function paceScaleBox(box){
  const f = paceF(); if(Math.abs(f-1) < 0.004) return;
  box.forEach(l=>{
    if(l.dnp || !l.min) return;
    const pl = STATE.players.find(x=>x.uid===l.uid), s = pl && pl.seasonStats;
    const set = (k, v) => { if(l[k]==null) return; const d = v - l[k]; if(!d) return; l[k] = v; if(s && s[k]!=null) s[k] += d; };
    const sc = k => l[k]==null ? 0 : Math.max(0, Math.floor(l[k]*f + Math.random()));
    ['fga','fg3a','fta','reb','ast','stl','blk','tov'].forEach(k=>set(k, sc(k)));
    set('fg', Math.min(l.fga, sc('fg'))); set('fg3', Math.min(l.fg3a, l.fg, sc('fg3'))); set('ft', Math.min(l.fta, sc('ft')));
    set('pts', 2*l.fg + l.fg3 + l.ft);
  });
}

/* ===== personalities ===== */
const TRAITS = {
  alpha:  {label:'Alpha Dog',    desc:'Wants to be the first option. Two Alpha Dogs in one starting group clash.'},
  real:   {label:'Keep It Real', desc:'Says exactly what he thinks. Clashes with Pat My Back teammates.'},
  pat:    {label:'Pat My Back',  desc:'Needs to hear he matters. His mood drops faster in bad stretches. Clashes with Keep It Real teammates.'},
  team:   {label:'Team Player',  desc:'Puts the team first. Helps chemistry build and softens clashes.'},
  laid:   {label:'Laid Back',    desc:'Steady. His mood swings less after wins and losses.'},
  worker: {label:'Hard Worker',  desc:'Puts in extra work. Young Hard Workers improve a little faster.'},
};
function hashStr(s){ let h = 2166136261; for(const c of String(s)){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h>>>0; }
function traitsFor(name, level){
  const h = hashStr(name), r1 = (h % 1000)/1000, r2 = ((h>>>10) % 1000)/1000;
  const alphaP = level>=2 ? 0.45 : level===1 ? 0.18 : 0.06;
  // the rest: Keep It Real 14%, Pat My Back 14%, Team Player 26%, Laid Back 22%, Hard Worker 24%
  const x = (r1-alphaP)/(1-alphaP), cut = [['real',0.14],['pat',0.28],['team',0.54],['laid',0.76],['worker',1.01]];
  const t1 = r1 < alphaP ? 'alpha' : cut.find(c=>x < c[1])[0];
  const out = [t1];
  if(r2 < 0.25){ const opts = ['team','laid','worker'].filter(x=>x!==t1 && !(t1==='alpha' && x==='team')); out.push(opts[(h>>>20) % opts.length]); }
  return out;
}
function ensureTraits(p){
  if(!p.traits){ const known = STATE.knownTraits && STATE.knownTraits[p.name]; p.traits = known ? known.slice() : traitsFor(p.name, ovr2k(p)>=88 ? 2 : ovr2k(p)>=82 ? 1 : 0); }
  return p.traits;
}
function hasTrait(p, t){ return ensureTraits(p).includes(t); }
function traitBadges(p){ return ensureTraits(p).map(t=>`<span class="badge" title="${esc(TRAITS[t].desc)}">${TRAITS[t].label}</span>`).join(' '); }
// clashes inside a rotation: two Alpha Dogs among the starters, Keep It Real next to Pat My Back, old rivals
function teamClashes(tk){
  const rot = depthChartOrder(tk).filter(p=>!p.two_way && !(p.injuryWeeks>0)).slice(0,7); rot.forEach(ensureTraits);
  const out = [], seen = new Set();
  const add = (a, b, why) => { const k = [a.uid,b.uid].sort().join('|'); if(seen.has(k)) return; seen.add(k); out.push({a, b, why}); };
  const alphas = rot.slice(0,5).filter(p=>p.traits.includes('alpha'));
  for(let i=0;i<alphas.length;i++) for(let j=i+1;j<alphas.length;j++) if(!(typeof friendship==='function' && friendship(alphas[i], alphas[j]) >= 50)) add(alphas[i], alphas[j], 'two Alpha Dogs');
  // friends don't clash
  const friends = (a, b) => typeof friendship==='function' && friendship(a, b) >= 50;
  rot.slice(0,5).filter(p=>p.traits.includes('real')).forEach(a=>rot.slice(0,5).filter(p=>p!==a && p.traits.includes('pat') && !friends(a, p)).forEach(b=>add(a, b, 'Keep It Real and Pat My Back')));
  rot.forEach(a=>(a.rivals||[]).forEach(r=>{ const b = rot.find(x=>x.uid===r.uid); if(b) add(a, b, 'old playoff rivals'); }));
  return out.slice(0,3);
}
function teamPlayers(tk){ return depthChartOrder(tk).filter(p=>!p.two_way).slice(0,8).filter(p=>hasTrait(p,'team')).length; }
const __chemTarget10 = window.chemTarget;
window.chemTarget = function(tk){
  let v = __chemTarget10.apply(this, arguments);
  const n = teamClashes(tk).length, tp = teamPlayers(tk);
  v += Math.min(6, tp*2) - n*5*(tp>=2 ? 0.6 : 1);
  return clamp(v, 5, 98);
};
// mismatched groups build chemistry more slowly and lose it faster when the team loses (2K27)
window.updateChemistry = function(){
  ensureTenure(); STATE.chem ||= {};
  STATE.teams.forEach(t=>{
    const c = chemOf(t.key), target = chemTarget(t.key), clash = teamClashes(t.key).length>0, g = t.wins + t.losses, losing = g>=5 && t.wins/g < 0.5;
    const rate = target > c ? (clash ? 0.15 : 0.25) : (clash && losing ? 0.38 : 0.25);
    STATE.chem[t.key] = Math.round((c + (target - c)*rate)*10)/10;
  });
};
const __chemCard10 = window.chemCard;
window.chemCard = function(tk){
  const h = __chemCard10.apply(this, arguments), cl = teamClashes(tk);
  const line = cl.length ? `<p class="small"><b>Clashes:</b> ${cl.map(c=>`<span class="click" data-player="${c.a.uid}">${esc(c.a.name)}</span> and <span class="click" data-player="${c.b.uid}">${esc(c.b.name)}</span> <span class="tiny muted">(${c.why})</span>`).join('<br>')}</p>` : '';
  return line ? h.replace('<p class="tiny muted">', line + '<p class="tiny muted">') : h;
};
function moraleRate(p, delta){ ensureTraits(p); return p.traits.includes('laid') ? 0.6 : (p.traits.includes('pat') && delta < 0) ? 1.4 : 1; }
const __offOvr10 = window.offseasonOvrChange;
window.offseasonOvrChange = function(p){ const r = __offOvr10.apply(this, arguments); return r + (p.age<=27 && hasTrait(p,'worker') && Math.random()<0.5 ? 1 : 0); };

/* ===== rivalries: a player knocked out of the playoffs twice by the same team makes a rival of its star ===== */
let CUR_GAME = null;
const __simGame10 = window.simulateGame;
window.simulateGame = function(home, away){
  const prev = CUR_GAME; CUR_GAME = Object.assign({home, away, elim:false}, prev && prev.home===home && prev.away===away ? {elim:prev.elim} : {});
  try { return __simGame10.apply(this, arguments); } finally { CUR_GAME = null; }
};
function rivalBoost(tk, opp){
  const oppIds = new Set(rosterOf(opp).map(p=>p.uid));
  const n = depthChartOrder(tk).filter(p=>!p.two_way && !(p.injuryWeeks>0)).slice(0,9).filter(p=>(p.rivals||[]).some(r=>oppIds.has(r.uid))).length;
  return Math.min(0.45, n*0.15);
}
const __teamOverall10 = window.teamOverall;
window.teamOverall = function(tk){
  const r = __teamOverall10.apply(this, arguments);
  if(r && CUR_GAME && (tk===CUR_GAME.home || tk===CUR_GAME.away)){
    const b = rivalBoost(tk, tk===CUR_GAME.home ? CUR_GAME.away : CUR_GAME.home) * (CUR_GAME.elim ? 2 : 1);
    if(b){ r.ovr += b; r.rivalAdj = b; }
  }
  return r;
};
function playoffTrack(){ const t = STATE.poTrack; if(!t || t.season!==STATE.seasonLabel) STATE.poTrack = {season:STATE.seasonLabel, wins:{}, teams:{}}; return STATE.poTrack; }
const __series10 = window.simSeriesGame;
window.simSeriesGame = function(series){
  const wasDone = series.done, elim = series.winsA===3 || series.winsB===3;
  CUR_GAME = {home:null, away:null, elim};
  const homeIdx = SERIES_HOME_GAME_INDEXES.includes(series.games.length);
  CUR_GAME.home = homeIdx ? series.a : series.b; CUR_GAME.away = homeIdx ? series.b : series.a;
  let r; try { r = __series10.apply(this, arguments); } finally { CUR_GAME = null; }
  const tr = playoffTrack(); tr.teams[series.a] = 1; tr.teams[series.b] = 1;
  if(series.done && !wasDone && series.winner){
    tr.wins[series.winner] = (tr.wins[series.winner]||0) + 1;
    const loser = series.winner===series.a ? series.b : series.a;
    const star = rosterOf(series.winner).filter(p=>!p.two_way).sort((a,b)=>b.ovr-a.ovr)[0];
    // only rotation players hold a grudge, and only for exits close together (within three seasons)
    const yr = parseInt(STATE.seasonLabel, 10);
    rosterOf(loser).filter(p=>!p.two_way).sort((a,b)=>b.ovr-a.ovr).slice(0, 8).forEach(p=>{
      p.elimBy ||= {}; p.elimYr ||= {};
      const last = p.elimYr[series.winner]; if(last != null && yr - last > 3) p.elimBy[series.winner] = 0;   // older saves have counts without years: keep them
      p.elimBy[series.winner] = (p.elimBy[series.winner]||0) + 1; p.elimYr[series.winner] = yr;
      if(p.elimBy[series.winner] >= 2 && star && !(p.rivals||[]).some(x=>x.uid===star.uid)){
        (p.rivals ||= []).push({uid:star.uid, name:star.name, team:series.winner, since:STATE.seasonLabel});
        if(isHumanTeam(loser) && ovr2k(p)>=80) logNews(`${p.name} now sees ${star.name} as a rival after another playoff exit against the ${teamName(series.winner)}.`);
      }
    });
  }
  return r;
};
function isHumanTeam(k){ return typeof isHuman==='function' ? isHuman(k) : k===STATE.userTeam; }
function rivalryLine(p){
  const r = (p.rivals||[]).map(x=>{ const o = STATE.players.find(q=>q.uid===x.uid); return o ? `<span class="click" data-player="${o.uid}">${esc(o.name)}</span>${o.team?` <span class="tiny muted">(${teamInfo(o.team).abbr})</span>`:''}` : esc(x.name); });
  return r.length ? `<p class="small"><b>Rivals:</b> ${r.join(', ')} <span class="tiny muted">Extra fire when they meet, more in elimination games. He won't sign with a rival's team.</span></p>` : '';
}

/* ===== contract incentives (CBA: likely bonuses count against the cap, judged on last season) ===== */
const INCENTIVES = {
  games:    {label:'Plays 65+ games'},
  allstar:  {label:'All-Star'},
  allnba:   {label:'All-NBA'},
  dpoy:     {label:'Defensive Player of the Year'},
  playoffs: {label:'Team makes the playoffs'},
  conf:     {label:'Team reaches the conference finals'},
};
const INC_MAX = 0.15;   // all bonuses together, as a share of salary (simplified CBA limit)
function lastSeasonLabel(){ const y = 2025 + STATE.seasonYear; return `${y-1}-${String(y).slice(2)}`; }
function incentiveMet(k, p, label, team){
  const a = p.awards||{}, h = (STATE.awardsHistory||[]).find(x=>x.season===label);
  const games = label===STATE.seasonLabel ? (p.seasonStats||{}).g||0 : ((p.seasonsHistory||[]).filter(s=>s.season===label).reduce((t,s)=>t+(s.g||0),0));
  const po = label===STATE.seasonLabel ? STATE.poTrack : STATE.poTrackLast;
  const inPO = po && po.season===label && team && po.teams[team], wins = inPO ? (po.wins[team]||0) : -1;
  switch(k){
    case 'games': return games >= 65;
    case 'allstar': return (a.allStar||[]).includes(label);
    case 'allnba': return (a.allNBA||[]).some(x=>x.season===label);
    case 'dpoy': return !!(h && h.dpoy===p.uid);
    case 'playoffs': return !!inPO;
    case 'conf': return wins >= 2;
  }
  return false;
}
function incentiveOdds(k, p, tk){
  const o = ovr2k(p), rank = STATE.teams.map(t=>t.key).sort((x,y)=>teamOverall(y).ovr-teamOverall(x).ovr).indexOf(tk) + 1;
  switch(k){
    case 'games': return p.age<30 ? 0.75 : 0.55;
    case 'allstar': return o>=88 ? 0.75 : o>=84 ? 0.4 : o>=80 ? 0.12 : 0.03;
    case 'allnba': return o>=92 ? 0.65 : o>=88 ? 0.3 : 0.05;
    case 'dpoy': return (STATE.awardsHistory||[]).some(x=>x.dpoy===p.uid) ? 0.4 : 0.03;
    case 'playoffs': return rank && rank<=12 ? 0.85 : rank<=18 ? 0.5 : 0.2;
    case 'conf': return rank && rank<=4 ? 0.45 : rank<=10 ? 0.18 : 0.05;
  }
  return 0;
}
// a bonus is "likely" if he (or his team) met it last season
function refSeasonLabel(){ return ['regular','playoffs'].includes(STATE.phase) ? lastSeasonLabel() : STATE.seasonLabel; }
function isLikely(k, p, tk){ return incentiveMet(k, p, refSeasonLabel(), tk); }
function incAmount(p, i){ return Math.round((p.salary||0) * i.pct / 50000) * 50000; }
function likelyBonusTotal(tk){
  return (STATE.incPlayers||[]).reduce((s, u)=>{ const p = STATE.players.find(x=>x.uid===u); if(!p || p.team!==tk || !p.inc) return s;
    return s + p.inc.filter(i=>i.likely && (i.from||0) <= STATE.seasonYear).reduce((t,i)=>t+incAmount(p,i), 0); }, 0);
}
const __salTotal10 = window.teamSalaryTotal;
window.teamSalaryTotal = function(tk){ const r = __salTotal10.apply(this, arguments); return (STATE && STATE.incPlayers && STATE.incPlayers.length) ? r + likelyBonusTotal(tk) : r; };
function setIncentives(p, list, tk, from){
  p.inc = (list||[]).filter(i=>INCENTIVES[i.k] && i.pct>0).map(i=>({k:i.k, pct:i.pct, from:from||STATE.seasonYear, likely:isLikely(i.k, p, tk)}));
  if(!p.inc.length){ delete p.inc; STATE.incPlayers = (STATE.incPlayers||[]).filter(u=>u!==p.uid); return; }
  (STATE.incPlayers ||= []).includes(p.uid) || STATE.incPlayers.push(p.uid);
}
function incValue(p, list, tk, salary){
  const persona = p.faPersona;
  return (list||[]).reduce((s,i)=>{ const team = i.k==='playoffs' || i.k==='conf';
    const f = persona==='business' ? 0.75 : (persona==='winner' && team) ? 1.2 : (persona==='fame' && !team) ? 1.15 : 1;
    return s + salary*i.pct*incentiveOdds(i.k, p, tk)*f; }, 0);
}
// bonuses are paid when the season ends, then each one is re-judged likely or unlikely for next season
function settleIncentives(){
  if(STATE.incSettled===STATE.seasonLabel) return; STATE.incSettled = STATE.seasonLabel;
  (STATE.incPlayers||[]).slice().forEach(u=>{
    const p = STATE.players.find(x=>x.uid===u); if(!p || !p.inc){ STATE.incPlayers = STATE.incPlayers.filter(x=>x!==u); return; }
    p.inc.filter(i=>(i.from||0) <= STATE.seasonYear).forEach(i=>{
      const met = incentiveMet(i.k, p, STATE.seasonLabel, p.team), amt = incAmount(p, i);
      (p.incLog ||= []).push({season:STATE.seasonLabel, k:i.k, met, amt});
      if(met && isHumanTeam(p.team)) logNews(`${p.name} earned his ${INCENTIVES[i.k].label} bonus (${fmtM(amt)}).`);
      i.likely = met;
    });
  });
}
function incentivesLine(p){
  if(!p.inc || !p.inc.length) return '';
  return `<p class="small"><b>Bonuses:</b> ${p.inc.map(i=>`${INCENTIVES[i.k].label} ${fmtM(incAmount(p,i))} <span class="tiny muted">(${i.likely?'likely, counts against the cap':'unlikely, off the cap'})</span>`).join(' · ')}</p>`;
}
function incentivePicker(prefix, sel){
  const opt = (k) => `<option value="${k}" ${sel && sel.k===k ? 'selected':''}>${k ? INCENTIVES[k].label : 'No bonus'}</option>`;
  return `<span style="display:block;margin-top:8px" class="small">Performance bonus:
    <select id="${prefix}IncK">${['', ...Object.keys(INCENTIVES)].map(opt).join('')}</select>
    <select id="${prefix}IncP">${[0.05,0.10,0.15].map(v=>`<option value="${v}" ${sel && sel.pct===v ? 'selected':''}>${Math.round(v*100)}% of salary</option>`).join('')}</select>
    <span class="tiny muted" id="${prefix}IncNote"></span></span>`;
}
function readPicker(prefix){
  const k = (document.getElementById(prefix+'IncK')||{}).value, pct = +((document.getElementById(prefix+'IncP')||{}).value||0);
  return k ? [{k, pct: Math.min(INC_MAX, pct)}] : [];
}

/* free agent offers: a bonus counts toward what he thinks the offer is worth */
let OFFER_INC = {};
const __faScore10 = window.faScore;
window.faScore = function(p, offer){
  let o = offer;
  if(offer && offer.inc && offer.inc.length) o = Object.assign({}, offer, {salary: offer.salary + incValue(p, offer.inc, offer.team, offer.salary)});
  let s = __faScore10.call(this, p, o);
  if(s>-999 && offer && isHumanTeam(offer.team)){
    const m = STATE.faMarket, pitch = m && m.pitch && m.pitch[p.uid];
    if(pitch && pitch.team===offer.team) s += pitch.score;
  }
  // he won't sign where his rival plays
  if(s>-999 && offer && (p.rivals||[]).some(r=>{ const o2 = STATE.players.find(x=>x.uid===r.uid); return o2 && o2.team===offer.team; })) s -= 25;
  return s;
};
const __showOffer10 = window.showOfferModal;
window.showOfferModal = function(){
  __showOffer10.apply(this, arguments);
  const e = STATE.flowEvent; if(!e || !e.offerUid || !OFFER_UI) return;
  const p = STATE.players.find(x=>x.uid===OFFER_UI.uid); if(!p) return;
  OFFER_UI.inc = OFFER_UI.inc || ((faOffers(p.uid).find(o=>o.team===STATE.userTeam)||{}).inc) || [];
  e.body += incentivePicker('off', OFFER_UI.inc[0]);
  const pitch = STATE.faMarket && STATE.faMarket.pitch && STATE.faMarket.pitch[p.uid];
  if(pitch && pitch.team===STATE.userTeam) e.body += `<span class="tiny muted" style="display:block;margin-top:6px">Your pitch: ${esc(pitch.result)}</span>`;
  const make = e.buttons && e.buttons[0];
  if(make && make.custom){
    const orig = make.custom;
    make.custom = ()=>{
      const inc = OFFER_UI.inc || [], likelyAmt = inc.filter(i=>isLikely(i.k, p, STATE.userTeam)).reduce((s,i)=>s + OFFER_UI.salary*i.pct, 0);
      if(likelyAmt && !offerRoute(STATE.userTeam, p, OFFER_UI.salary + likelyAmt).ok){ showToast('A likely bonus counts against the cap, and this one puts the offer over what you can spend.'); showOfferModal(); return; }
      orig();
      const mine = faOffers(p.uid).find(o=>o.team===STATE.userTeam); if(mine){ mine.inc = inc.slice(); saveGame(); }
    };
  }
  render();
};
const __bindOffer10 = window.bindOfferModal;
window.bindOfferModal = function(){
  __bindOffer10.apply(this, arguments);
  const e = STATE && STATE.flowEvent; if(!e || !e.offerUid || !OFFER_UI) return;
  const p = STATE.players.find(x=>x.uid===OFFER_UI.uid); if(!p) return;
  const note = ()=>{ const el = document.getElementById('offIncNote'), inc = OFFER_UI.inc||[]; if(!el) return;
    el.textContent = inc.length ? ` ${isLikely(inc[0].k, p, STATE.userTeam) ? 'Likely (he met it last season): counts against your cap.' : 'Unlikely: does not count against your cap unless he earns it.'}` : '';
    const il = interestLabel(p), ie = document.getElementById('offInterest'); if(ie){ ie.textContent = il.label; ie.style.color = il.color; } };
  ['offIncK','offIncP'].forEach(id=>{ const el = document.getElementById(id); if(el) el.onchange = ()=>{ OFFER_UI.inc = readPicker('off'); note(); }; });
  note();
};
const __interest10 = window.interestLabel;
window.interestLabel = function(p){
  if(!OFFER_UI || !OFFER_UI.inc || !OFFER_UI.inc.length) return __interest10.apply(this, arguments);
  const keep = OFFER_UI.salary; OFFER_UI.salary = keep + incValue(p, OFFER_UI.inc, STATE.userTeam, keep);
  try { return __interest10.apply(this, arguments); } finally { OFFER_UI.salary = keep; }
};
const __sign10 = window.signFreeAgent;
window.signFreeAgent = function(p, tk, salary, years){
  const off = STATE.faMarket && (STATE.faMarket.offers[p.uid]||[]).find(o=>o.team===tk && o.salary===salary);
  const pitch = STATE.faMarket && STATE.faMarket.pitch && STATE.faMarket.pitch[p.uid];
  const r = __sign10.apply(this, arguments);
  if(p.team===tk){
    setIncentives(p, off && off.inc, tk);
    if(pitch && pitch.team===tk) applyPitchPromises(p, pitch, years);
  }
  return r;
};
/* extensions can carry a bonus too: he likes the upside a little */
let EXT_INC = {uid:null, list:[]};
const __extChance10 = window.extensionChance;
window.extensionChance = function(p, years){
  const c = __extChance10.apply(this, arguments);
  if(EXT_INC.uid!==p.uid || !EXT_INC.list.length) return c;
  const ask = estimateExtensionAsk(p);
  return clamp(c + Math.min(0.08, incValue(p, EXT_INC.list, p.team, ask)/Math.max(1, ask)*0.6), 0.1, 0.97);
};
const __offerExt10 = window.offerExtension;
window.offerExtension = function(p, years){
  const cur = p.years_remaining||1, r = __offerExt10.apply(this, arguments);
  if(r && r.accepted && EXT_INC.uid===p.uid && EXT_INC.list.length){ setIncentives(p, EXT_INC.list, p.team, STATE.seasonYear + cur); logNews(`${p.name}'s extension includes a ${INCENTIVES[EXT_INC.list[0].k].label} bonus.`); }
  EXT_INC = {uid:null, list:[]};
  return r;
};
const __openExt10 = window.openExtendModal;
window.openExtendModal = function(uidv){
  EXT_INC = {uid:uidv, list:[]};
  __openExt10.apply(this, arguments);
  const e = STATE.flowEvent; if(!e) return;
  // add the bonus picker to the open modal without re-rendering, so the modal's own year picker keeps working
  const picker = incentivePicker('ext', null); e.body += picker;
  const anchor = document.getElementById('extOdds'); if(anchor && anchor.parentElement) anchor.parentElement.insertAdjacentHTML('afterend', picker);
  const p = STATE.players.find(x=>x.uid===uidv);
  const odds = ()=>{ const el = document.getElementById('extOdds'), ys = +((document.getElementById('extYears')||{}).value||1); if(el && p){ const c = extensionChance(p, ys); el.textContent = c>=0.75 ? ' Likely to sign.' : c>=0.5 ? ' Could go either way.' : ' Unlikely to sign.'; } };
  ['extIncK','extIncP'].forEach(id=>{ const el = document.getElementById(id); if(el) el.onchange = ()=>{ EXT_INC = {uid:uidv, list:readPicker('ext')}; odds(); }; });
  const ys = document.getElementById('extYears'); if(ys){ const prev = ys.onchange; ys.onchange = ev=>{ if(prev) prev(ev); odds(); }; }
};

/* ===== the moratorium: pitch meetings with max free agents before decisions start ===== */
const PITCHES = {
  contender: {label:'We are built to win now', likes:p=>p.faPersona==='winner'},
  role:      {label:'You will be our first option', likes:p=>hasTrait(p,'alpha') || p.faPersona==='fame'},
  money:     {label:'The full max, no haggling', likes:p=>p.faPersona==='business'},
  loyalty:   {label:'Lifelong loyalty: we will not trade you', likes:p=>p.faPersona==='loyal'},
  friend:    {label:'We will keep your friend', likes:p=>hasTrait(p,'team') || (typeof friendship==='function')},
  bonuses:   {label:'Performance bonuses for All-NBA and a deep playoff run', likes:p=>p.faPersona==='fame' || hasTrait(p,'alpha')},
  rival:     {label:'We will move his rival', likes:()=>true},
};
// the stars of the class: near-max asks or 85+ overall
function isMaxFA(p){ return !p.team && !p.retired && (faDemand(p, 'NONE') >= CBA.CAP*0.2 || ovr2k(p) >= 85); }
function pitchesAllowed(){ return ({easy:4, medium:3, hard:2})[STATE.difficulty||'medium'] || 3; }
function pitchState(){ const m = STATE.faMarket; m.pitch ||= {}; if(m.pitchLeft==null) m.pitchLeft = pitchesAllowed(); return m; }
function teamRankOf(tk){ return STATE.teams.map(t=>t.key).sort((a,b)=>teamOverall(b).ovr-teamOverall(a).ovr).indexOf(tk) + 1; }
function bestFriendOn(p, tk){ return typeof friendship!=='function' ? null : rosterOf(tk).filter(x=>!x.two_way).map(x=>({x, f:friendship(p,x)})).filter(o=>o.f>=50).sort((a,b)=>b.f-a.f).map(o=>o.x)[0] || null; }
function rivalOn(p, tk){ return (p.rivals||[]).map(r=>STATE.players.find(x=>x.uid===r.uid)).find(o=>o && o.team===tk) || null; }
function pitchPriorities(p){
  ensureTraits(p);
  const pr = [];
  if(rivalOn(p, STATE.userTeam)) pr.push('rival');
  pr.push(({winner:'contender', loyal:'loyalty', fame:'role', business:'money'})[p.faPersona] || 'money');
  if(hasTrait(p,'alpha') && !pr.includes('role')) pr.push('role');
  else if(hasTrait(p,'team') && bestFriendOn(p, STATE.userTeam)) pr.push('friend');
  else pr.push(p.age>=30 ? 'contender' : 'bonuses');
  return [...new Set(pr)].slice(0,2);
}
function openPitchModal(uidv){
  const p = STATE.players.find(x=>x.uid===uidv); if(!p) return;
  const m = pitchState();
  if(m.day!==1){ showToast('Pitch meetings happen in the moratorium, before day 1 ends.'); return; }
  if(m.pitch[p.uid]){ showToast(`You already met with ${p.name}.`); return; }
  if(m.pitchLeft<1){ showToast('No pitch meetings left this offseason.'); return; }
  const pri = pitchPriorities(p), fr = bestFriendOn(p, STATE.userTeam), rv = rivalOn(p, STATE.userTeam);
  const say = {contender:'a real shot at a title', role:'to be the first option', money:'the most money', loyalty:'a long-term home', friend:'to play with people he trusts', bonuses:'a deal that rewards big seasons', rival:`not to share a locker room with ${rv?rv.name:'his rival'}`};
  const opts = Object.keys(PITCHES).filter(k=>(k!=='friend' || fr) && (k!=='rival' || rv));
  STATE.flowEvent = {phase:STATE.phase, title:`Pitch meeting: ${p.name}`, body:`${p.pos} · Age ${p.age} · OVR ${ovr2k(p)} · ${traitBadges(p)}<br>
    <span class="small">His camp says he wants <b>${pri.map(k=>say[k]).join('</b> and <b>')}</b>.</span>
    <span class="small" style="display:block;margin-top:8px">Pick up to two pitches. Promises are binding: break one and you lose GM Trust and his trust.</span>
    ${opts.map(k=>`<label class="small" style="display:block;margin-top:4px"><input type="checkbox" data-pitch="${k}"> ${PITCHES[k].label}${k==='friend'?` (${esc(fr.name)})`:''}${k==='rival'?` (trade or waive ${esc(rv.name)} before opening night)`:''}${k==='contender'?` <span class="tiny muted">(you rank ${teamRankOf(STATE.userTeam)} of ${STATE.teams.length})</span>`:''}</label>`).join('')}
    <span class="tiny muted" style="display:block;margin-top:8px">Meetings left: ${m.pitchLeft}. Your pitch adds to how he rates your offer.</span>`,
    buttons:[{label:'Make the pitch', custom:()=>{
      const picked = [...document.querySelectorAll('[data-pitch]:checked')].map(x=>x.dataset.pitch).slice(0,2);
      if(!picked.length){ showToast('Pick at least one pitch.'); openPitchModal(uidv); return; }
      makePitch(p, picked, fr, rv);
    }}, {label:'Cancel'}]};
  render();
  document.querySelectorAll('[data-pitch]').forEach(cb=>cb.onchange=()=>{ const on = [...document.querySelectorAll('[data-pitch]:checked')]; if(on.length>2) cb.checked = false; });
}
function makePitch(p, picked, fr, rv){
  const m = pitchState(), pri = pitchPriorities(p), rank = teamRankOf(STATE.userTeam);
  let score = 0;
  picked.forEach(k=>{
    const credible = k!=='contender' || rank <= Math.round(STATE.teams.length*0.3);
    if(!credible){ score -= 5; return; }
    score += pri.includes(k) ? 7 : 3;
    if(k==='role'){ const alpha = rosterOf(STATE.userTeam).find(x=>!x.two_way && ovr2k(x)>=ovr2k(p)-2 && hasTrait(x,'alpha')); if(alpha) score -= 3; }
  });
  const result = score>=12 ? 'He loved it.' : score>=7 ? 'He liked what he heard.' : score>=1 ? 'He is listening.' : 'That did not land.';
  m.pitch[p.uid] = {team:STATE.userTeam, score, picked, result, friend: fr && picked.includes('friend') ? fr.uid : null, rival: rv && picked.includes('rival') ? rv.uid : null};
  m.pitchLeft--;
  logNews(`You pitched ${p.name}: ${result}`);
  saveGame(); STATE.flowEvent = null; showToast(`${p.name}: ${result}`);
  OFFER_UI = null; openOfferModal(p.uid);
  if(picked.includes('bonuses') && OFFER_UI){ OFFER_UI.inc = [{k:'allnba', pct:0.10}]; showOfferModal(); }
  if(picked.includes('money') && OFFER_UI){ OFFER_UI.salary = Math.round(CBA.CAP*(p.yos>=10?0.35:p.yos>=7?0.30:0.25)/50000)*50000; showOfferModal(); }
}
function applyPitchPromises(p, pitch, years){
  if(pitch.picked.includes('loyalty')) p.noTrade = {until: STATE.seasonYear + years, team:p.team};
  if(pitch.friend) p.keepFriend = {uid:pitch.friend, until: STATE.seasonYear + 1, team:p.team};
  if(pitch.rival) p.dumpRival = {uid:pitch.rival, by: STATE.seasonYear + 1, team:p.team};
  if(pitch.picked.includes('role')) p.rolePromise = p.rolePromise || 'starter';
}
// max players do not decide on day 1: that is the moratorium
const __faResolve10 = window.faResolveDay;
window.faResolveDay = function(final){
  const m = STATE.faMarket;
  if(m && m.day===1 && !final){
    const hold = {}; Object.keys(m.offers).forEach(u=>{ const p = STATE.players.find(x=>x.uid===u); if(p && isMaxFA(p)){ hold[u] = m.offers[u]; delete m.offers[u]; } });
    const r = __faResolve10.apply(this, arguments); Object.assign(m.offers, hold); return r;
  }
  return __faResolve10.apply(this, arguments);
};
// broken promises cost GM Trust and the player's trust
function breakPromise(p, why){ if(typeof trustChange==='function') trustChange(-8, why); p.morale = clamp((p.morale??70) - 15, 0, 100); logNews(`You broke a promise to ${p.name}: ${why}.`); }
const __exec10 = window.executeTrade;
window.executeTrade = function(teamA, teamB, sendFromA, sendFromB){
  const moving = [...(sendFromA||[]), ...(sendFromB||[])].map(x=>typeof x==='string' ? STATE.players.find(p=>p.uid===x) : x).filter(Boolean);
  const r = __exec10.apply(this, arguments);
  moving.forEach(mp=>{
    if(mp.noTrade && mp.noTrade.until >= STATE.seasonYear && mp.team!==mp.noTrade.team && isHumanTeam(mp.noTrade.team)){ breakPromise(mp, `traded him after promising lifelong loyalty`); mp.noTrade = null; }
    STATE.players.forEach(q=>{ if(q.keepFriend && q.keepFriend.uid===mp.uid && q.keepFriend.until >= STATE.seasonYear && q.team===q.keepFriend.team && mp.team!==q.team){ breakPromise(q, `traded his friend ${mp.name}`); q.keepFriend = null; } });
  });
  return r;
};
function checkRivalPromises(){
  STATE.players.forEach(q=>{ if(!q.dumpRival || q.team!==q.dumpRival.team) return;
    const rv = STATE.players.find(x=>x.uid===q.dumpRival.uid);
    if(rv && rv.team===q.team){ breakPromise(q, `${rv.name} is still on the roster`); }
    q.dumpRival = null; });
}

/* ===== draft interviews ===== */
function interviewState(){ const y = 2026 + STATE.seasonYear; let s = STATE.interviews; if(!s || s.year!==y){ s = STATE.interviews = {year:y, left:interviewsAllowed(), done:{}}; } return s; }
function interviewsAllowed(){ const lvl = (STATE.frontOffice[STATE.userTeam]||{}).scouting || 0; return 3 + Math.floor(lvl/2) + (STATE.difficulty==='easy' ? 1 : 0); }
function interviewGrade(traits, name){
  let g = 2 + (traits.includes('worker') ? 1 : 0) + (traits.includes('team') ? 1 : 0) - (traits.includes('pat') ? 1 : 0) - (traits.includes('real') && traits.includes('pat') ? 1 : 0) + ((hashStr(name+'iv') % 3) - 1)*0.5;
  return ['D','C','C+','B','B+','A','A'][clamp(Math.round(g*1.2), 0, 6)];
}
function interviewProspect(key, name, rank){
  const s = interviewState(); if(s.left<1){ showToast('No interviews left before this draft.'); return; }
  if(STATE.phase==='draft' || STATE.phase==='freeagency'){ showToast('Interviews happen before the draft.'); return; }
  const traits = traitsFor(name, rank<=5 ? 2 : rank<=14 ? 1 : 0);
  s.left--; s.done[key] = {traits, grade: interviewGrade(traits, name), name};
  (STATE.knownTraits ||= {})[name] = traits;
  saveGame(); render();
}
function interviewCell(b){
  const s = interviewState(), d = s.done[b.key];
  if(d) return `<span class="small">${d.traits.map(t=>`<span class="badge" title="${esc(TRAITS[t].desc)}">${TRAITS[t].label}</span>`).join(' ')} <b>${d.grade}</b></span>`;
  return `<button class="small" data-interview="${esc(b.key)}" data-iname="${esc(b.name)}" data-irank="${b.rank}">Interview</button>`;
}
const __scoutCard10 = window.scoutingCard;
window.scoutingCard = function(){
  let h = __scoutCard10.apply(this, arguments); if(!h) return h;
  const s = interviewState(), pros = upcomingProspects();
  h = h.replace('A scouted prospect shows his exact rating and potential in the Draft Room.</p>', `A scouted prospect shows his exact rating and potential in the Draft Room.</p><p class="small">Interviews left: <b>${s.left}</b>. An interview tells you his personality and gives a makeup grade. You get more with a better head scout.</p>`);
  pros.forEach(b=>{ const marker = `<td>${b.pos||''}</td><td class="right">`; const i = h.indexOf(`<td class="num">${b.rank}</td>`); if(i<0) return; const j = h.indexOf(marker, i); if(j<0) return; h = h.slice(0, j) + `<td>${b.pos||''}</td><td>${interviewCell(b)}</td><td class="right">` + h.slice(j + marker.length); });
  return h.replace('<th>Pos</th><th></th>', '<th>Pos</th><th>Interview</th><th></th>');
};

/* ===== Hall of Fame: real careers before 2026-27 count through Basketball Reference's Hall of Fame probability (Dec 25, 2026) ===== */
const HOF_PROB = {"LeBron James":1,"Kevin Durant":1,"Stephen Curry":1,"James Harden":1,"Nikola Jokic":0.999,"Giannis Antetokounmpo":0.9989,"Anthony Davis":0.9988,"Damian Lillard":0.9953,"Paul George":0.9793,"Kyrie Irving":0.9755,"Kawhi Leonard":0.9742,"Karl-Anthony Towns":0.8864,"Shai Gilgeous-Alexander":0.8452,"Draymond Green":0.7682,"Jimmy Butler":0.7569,"Klay Thompson":0.7309,"Luka Doncic":0.7129,"Kevin Love":0.6758,"Joel Embiid":0.6622,"Donovan Mitchell":0.6336,"Jayson Tatum":0.6075,"DeMar DeRozan":0.4834,"Rudy Gobert":0.3288,"Trae Young":0.3116,"Al Horford":0.2645,"Devin Booker":0.2102,"Jalen Brunson":0.1426,"Domantas Sabonis":0.0859,"Jaylen Brown":0.085,"Anthony Edwards":0.0649,"Pascal Siakam":0.0568,"DeAndre Jordan":0.0374,"Bradley Beal":0.0226,"Khris Middleton":0.0173,"Jrue Holiday":0.0167,"Andre Drummond":0.0166,"Nikola Vucevic":0.0106,"Julius Randle":0.0092,"Bam Adebayo":0.0089,"Tyrese Maxey":0.0082,"Fred VanVleet":0.0075,"Mike Conley":0.0069,"Darius Garland":0.0067,"Jamal Murray":0.0065,"Victor Oladipo":0.0056,"De'Aaron Fox":0.0047};
const HOF_CLASS_MAX = 4;
const HOF_WAIT = 2;   // full seasons out of the game (the Hall cut it from three to two in Dec 2024)
function normName(n){ return String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim(); }
function seedLegacy(){ STATE.players.forEach(p=>{ if(p.legacy==null){ const pr = HOF_PROB[normName(p.name)]; p.legacy = pr ? Math.round(pr*HOF_THRESHOLD) : 0; } }); STATE.legacySeeded = true; }
const __careerValue10 = window.careerValue;
window.careerValue = function(p){ return careerStatScore(p)*0.35 + careerAwardScore(p) + (p.legacy||0) + (p.rings||[]).length*400; };
function endYearOf(label){ const m = /^(\d{4})/.exec(label||''); return m ? +m[1] + 1 : null; }
function hofEligibleYear(p){ const e = endYearOf(p.retiredSeason); return e ? e + HOF_WAIT + 1 : null; }
function runHofClass(year){
  STATE.hofClasses ||= [];
  if(STATE.hofClasses.some(c=>c.year===year)) return;
  const pool = (STATE.retiredPlayers||[]).concat(STATE.players.filter(p=>p.retired)).filter((p,i,a)=>a.findIndex(q=>q.uid===p.uid)===i);
  const cands = pool.filter(p=>!p.hofClass && hofEligibleYear(p) && hofEligibleYear(p) <= year && careerValue(p) >= HOF_THRESHOLD).sort((a,b)=>careerValue(b)-careerValue(a)).slice(0, HOF_CLASS_MAX);
  STATE.hofClasses.push({year, uids:cands.map(p=>p.uid)});
  cands.forEach(p=>{ p.hofClass = year; p.hof = true; });
  if(cands.length){
    logNews(`Hall of Fame Class of ${year}: ${cands.map(p=>p.name).join(', ')}.`);
    const ours = cands.filter(p=>(p.seasonsHistory||[]).some(s=>s.team===STATE.userTeam));
    if(ours.length) showToast(`${ours.map(p=>p.name).join(', ')} ${ours.length>1?'go':'goes'} into the Hall of Fame. ${ours.length>1?'They':'He'} played for you.`);
  }
}
function renderHof(){
  if(!STATE.legacySeeded) seedLegacy();
  const pool = (STATE.retiredPlayers||[]).concat(STATE.players.filter(p=>p.retired)).filter((p,i,a)=>a.findIndex(q=>q.uid===p.uid)===i);
  const byUid = u => pool.find(p=>p.uid===u) || STATE.players.find(p=>p.uid===u);
  const classes = (STATE.hofClasses||[]).filter(c=>c.uids.length).slice().reverse();
  const waiting = pool.filter(p=>!p.hofClass && careerValue(p) >= HOF_THRESHOLD).sort((a,b)=>(hofEligibleYear(a)||0)-(hofEligibleYear(b)||0));
  const active = STATE.players.filter(p=>!p.retired).sort((a,b)=>careerValue(b)-careerValue(a)).slice(0,20);
  const line = p => { const t = careerTotals(p); return t.g ? `${(t.pts/t.g).toFixed(1)} pts, ${(t.reb/t.g).toFixed(1)} reb, ${(t.ast/t.g).toFixed(1)} ast in ${t.g} games here` : 'No games in this league'; };
  const honors = p => { const a = p.awards||{}, bits = []; if(a.mvp) bits.push(`${a.mvp}x MVP`); if((p.rings||[]).length) bits.push(`${p.rings.length}x champion`); if((a.allNBA||[]).length) bits.push(`${a.allNBA.length}x All-NBA`); if((a.allStar||[]).length) bits.push(`${a.allStar.length}x All-Star`); if(p.legacy) bits.push('real career before 2026-27'); return bits.join(', '); };
  const track = p => Math.min(100, Math.round(careerValue(p)/HOF_THRESHOLD*100));
  return `<div class="card"><h3>Hall of Fame</h3><p class="small">A class is picked each offseason from players who have been retired for ${HOF_WAIT} full seasons, the Hall's current rule. Up to ${HOF_CLASS_MAX} players a year. Careers count stats and awards in this league, titles, and for players who were already in the NBA, their real careers before 2026-27 (from Basketball Reference's Hall of Fame probability, Dec 25, 2026).</p></div>
    ${classes.length ? classes.map(c=>`<div class="card"><h3>Class of ${c.year}</h3><div class="tablewrap"><table><thead><tr><th>Player</th><th>Career</th><th>Honors</th></tr></thead><tbody>${c.uids.map(byUid).filter(Boolean).map(p=>`<tr><td class="click" data-player="${p.uid}">${esc(p.name)} <span class="tiny muted">${p.pos||''}</span></td><td class="small">${line(p)}</td><td class="small">${honors(p)}</td></tr>`).join('')}</tbody></table></div></div>`).join('') : '<div class="card"><p class="muted small">No classes yet. The first one comes once someone has been retired long enough.</p></div>'}
    <div class="grid cols-2"><div class="card"><h3>Retired and waiting</h3>${waiting.length ? `<div class="tablewrap"><table><thead><tr><th>Player</th><th>Retired</th><th>Eligible</th></tr></thead><tbody>${waiting.map(p=>`<tr><td class="click" data-player="${p.uid}">${esc(p.name)}</td><td>${p.retiredSeason||''}</td><td>${hofEligibleYear(p)||''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Nobody yet.</p>'}</div>
    <div class="card"><h3>On a Hall of Fame track</h3><div class="tablewrap"><table><thead><tr><th>Player</th><th>Age</th><th class="right">Track</th></tr></thead><tbody>${active.map(p=>`<tr><td class="click" data-player="${p.uid}">${esc(p.name)}${p.team?` <span class="tiny muted">${teamInfo(p.team).abbr}</span>`:''}</td><td>${p.age}</td><td class="right">${track(p)}%</td></tr>`).join('')}</tbody></table></div><p class="tiny muted">100% means he already has a Hall of Fame career if he retired today.</p></div></div>`;
}

/* ===== season hooks ===== */
const __advPO10 = window.advancePlayoffRound;
window.advancePlayoffRound = function(){
  const before = STATE.playoffs && STATE.playoffs.champion;
  const r = __advPO10.apply(this, arguments);
  if(STATE.playoffs && STATE.playoffs.champion && !before){
    const ch = STATE.playoffs.champion;
    rosterOf(ch).filter(p=>!p.two_way).forEach(p=>{ (p.rings ||= []).includes(STATE.seasonLabel) || p.rings.push(STATE.seasonLabel); });
    settleIncentives();
  }
  return r;
};
const __roll10 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){
  if(!STATE.legacySeeded) seedLegacy();
  settleIncentives();
  STATE.poTrackLast = STATE.poTrack || null;
  const r = __roll10.apply(this, arguments);
  runHofClass(2025 + STATE.seasonYear);
  // contracts that ended take their bonuses with them; the rest are re-judged on last season
  (STATE.incPlayers||[]).slice().forEach(u=>{ const p = STATE.players.find(x=>x.uid===u); if(!p || !p.team || p.retired){ if(p) delete p.inc; STATE.incPlayers = STATE.incPlayers.filter(x=>x!==u); } });
  STATE.players.forEach(p=>{ if(p.noTrade && p.noTrade.until < STATE.seasonYear) p.noTrade = null; if(p.keepFriend && p.keepFriend.until < STATE.seasonYear) p.keepFriend = null; });
  STATE.players.filter(p=>!p.retired).forEach(p=>{ if(p.legacy==null) p.legacy = 0; ensureTraits(p); });
  return r;
};
const __simDay10 = window.simulateDay;
window.simulateDay = function(){
  const r = __simDay10.apply(this, arguments);
  if(STATE && STATE.phase==='regular' && STATE.day>=1 && STATE.rivalPromiseChecked!==STATE.seasonYear){ STATE.rivalPromiseChecked = STATE.seasonYear; checkRivalPromises(); }
  return r;
};
const __newGame10 = window.newGame;
window.newGame = function(){
  const r = __newGame10.apply(this, arguments);
  if(STATE){
    // the roster data carries 2025-26 ages and years of service (ages as of Feb 1, 2026: Curry 37, Jokic 30, Flagg 0 years).
    // A 2026-27 league needs everyone a year older and a season more, except this year's rookies, who stay at 0 years.
    if(!STATE.ages2627){ STATE.players.forEach(p=>{ if(p.retired) return; p.age = (p.age||0) + 1; if(p.draft_year!==2026 && !((p.yos||0)===0 && !(p.games>0))) p.yos = (p.yos||0) + 1; }); STATE.ages2627 = true; }
    STATE.settings = Object.assign({prog:1, injury:1, trade:1, scoring:0, pace:REAL_PACE}, STATE.settings||{}); seedLegacy(); STATE.players.forEach(ensureTraits);
  }
  return r;
};

/* ===== pages and player card ===== */
const __profile10 = window.profileExtras;
window.profileExtras = function(p){
  ensureTraits(p);
  const promises = [p.noTrade && p.noTrade.until>=STATE.seasonYear ? `Loyalty promise: no trade through ${2025+p.noTrade.until}-${String(2026+p.noTrade.until).slice(2)}` : '', p.keepFriend ? 'Promised to keep his friend' : '', p.dumpRival ? 'Promised to move his rival by opening night' : ''].filter(Boolean);
  const hofT = Math.min(100, Math.round(careerValue(p)/HOF_THRESHOLD*100));
  return __profile10.apply(this, arguments) + `<div class="card"><h3>Personality</h3><p>${traitBadges(p)}</p><p class="tiny muted">${ensureTraits(p).map(t=>TRAITS[t].desc).join(' ')} Traits are made up for the game.</p>
    ${rivalryLine(p)}${incentivesLine(p)}${promises.length ? `<p class="small"><b>Promises:</b> ${promises.join(' · ')}</p>` : ''}
    <p class="small"><b>Hall of Fame track:</b> ${p.hofClass ? `Inducted, Class of ${p.hofClass}` : hofT+'%'}</p></div>`;
};
const __renderPage10 = window.renderPage;
window.renderPage = function(){ if(!VIEWPLAYER && !VIEWBOX && NAV==='hof') return renderHof(); return __renderPage10.apply(this, arguments); };
AFTER_RENDER_HOOKS.push(function layer10(){
  if(!STATE) return;
  const nav = document.querySelector('.sidebar');
  if(nav && !document.getElementById('navHof')){ const it = [...nav.querySelectorAll('.navbtn')].find(n=>/^Franchise History/.test(n.textContent)); if(it){ it.insertAdjacentHTML('afterend', `<div class="navbtn ${NAV==='hof'?'active':''}" id="navHof">Hall of Fame</div>`); document.getElementById('navHof').onclick = ()=>{ NAV='hof'; VIEWPLAYER=null; VIEWBOX=null; SIDEBAR_OPEN=false; render(); }; } }
  document.querySelectorAll('[data-interview]').forEach(b=>b.onclick=()=>interviewProspect(b.dataset.interview, b.dataset.iname, +b.dataset.irank||60));
  // pitch buttons on the free agency market for max players during the moratorium
  if(NAV==='freeagency' && STATE.phase==='freeagency' && STATE.faMarket && STATE.faMarket.day===1 && !VIEWPLAYER){
    const m = pitchState();
    document.querySelectorAll('.main [data-offer]').forEach(b=>{
      const p = STATE.players.find(x=>x.uid===b.dataset.offer); if(!p || !isMaxFA(p) || b.closest('p')) return;
      if(b.parentElement.querySelector('[data-pitchopen]')) return;
      b.insertAdjacentHTML('beforebegin', m.pitch[p.uid] ? `<span class="tiny muted" style="margin-right:6px">Pitched</span>` : `<button class="small" data-pitchopen="${p.uid}" style="margin-right:6px" ${m.pitchLeft<1?'disabled':''}>Pitch</button>`);
    });
    const head = document.querySelector('.main .card h3'); if(head && !document.getElementById('moraNote')) head.insertAdjacentHTML('afterend', `<p class="small" id="moraNote"><b>Moratorium.</b> Max free agents won't sign on day 1. Meet them first: ${m.pitchLeft} pitch meeting${m.pitchLeft===1?'':'s'} left.</p>`);
    document.querySelectorAll('[data-pitchopen]').forEach(b=>b.onclick=()=>openPitchModal(b.dataset.pitchopen));
  }
});
