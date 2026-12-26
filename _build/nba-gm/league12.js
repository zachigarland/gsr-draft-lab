/* ---------- Pass 11 (Dec 25, 2026): money and contract rules ----------
   Luxury tax bills with the real 2026-27 brackets and repeater rates (salaryswish), restricted
   free agency (qualifying offers, offer sheets, matching), designated extensions (the Rose Rule and
   the supermax), CPU two-way signings, an award watch, and fixes from a 10-season audit. */

/* ===== luxury tax ===== */
const TAX_SPAN_2627 = 6064000;                 // bracket size in 2026-27; grows with the cap
const TAX_RATES = [1.00, 1.25, 3.50, 4.75];    // standard rates; each later bracket adds $0.50
const REPEATER_EXTRA = 2.00;                   // repeaters pay $2 more per dollar in every bracket
const REAL_REPEATERS_2627 = ['BOS','DEN','GSW','LAC','LAL','MIL','PHX'];
function taxRate(i, rep){ const b = i < TAX_RATES.length ? TAX_RATES[i] : TAX_RATES[TAX_RATES.length-1] + 0.5*(i - TAX_RATES.length + 1); return b + (rep ? REPEATER_EXTRA : 0); }
function taxBillFor(payroll, rep){
  let over = payroll - CBA.TAX; if(over <= 0) return 0;
  const span = TAX_SPAN_2627 * capRatio(); let bill = 0, i = 0;
  while(over > 0 && i < 60){ const c = Math.min(over, span); bill += c * taxRate(i, rep); over -= c; i++; }
  return Math.round(bill);
}
function seasonLabelOf(y){ return `${y}-${String(y+1).slice(2)}`; }
function prevLabels(n){ const y0 = 2025 + STATE.seasonYear; const out = []; for(let i=1;i<=n;i++) out.push(seasonLabelOf(y0 - i)); return out; }
function taxYears(tk){
  STATE.taxYears ||= {};
  if(!STATE.taxYearsSeeded){ REAL_REPEATERS_2627.forEach(k=>{ STATE.taxYears[k] = ['2023-24','2024-25','2025-26']; }); STATE.taxYearsSeeded = true; }
  return STATE.taxYears[tk] ||= [];
}
// a repeater paid tax in at least three of the four seasons before this one
function isRepeater(tk){ const ys = taxYears(tk); return prevLabels(4).filter(l=>ys.includes(l)).length >= 3; }
// tax payroll: players signed during the season count only for the part of the season left when they signed
// (their contracts are prorated), everyone else at full salary
function seasonLastDay(){ if(!STATE._lastDay || STATE._lastDay.s!==STATE.seasonLabel) STATE._lastDay = {s:STATE.seasonLabel, d:Math.max(1, ...(STATE.schedule||[]).map(g=>g.day||0))}; return STATE._lastDay.d; }
function taxPayroll(tk){
  const last = seasonLastDay();
  return teamSalaryTotal(tk) - rosterOf(tk).filter(p=>!p.two_way && p.midSign && p.midSign.s===STATE.seasonLabel).reduce((s,p)=>s + p.salary*Math.min(1, Math.max(0, p.midSign.d-1)/last), 0);
}
function projectedTax(tk){ return taxBillFor(taxPayroll(tk), isRepeater(tk)); }
function assessTax(){
  if(STATE.taxAssessed===STATE.seasonLabel) return; STATE.taxAssessed = STATE.seasonLabel;
  const rows = STATE.teams.map(t=>{ const pay = Math.round(taxPayroll(t.key)), rep = isRepeater(t.key); return {tk:t.key, pay, rep, bill:taxBillFor(pay, rep)}; });
  const payers = rows.filter(r=>r.bill>0), pot = payers.reduce((s,r)=>s+r.bill,0);
  const share = rows.length>payers.length ? Math.round(pot*0.5/(rows.length-payers.length)) : 0;   // half the money goes to teams under the tax
  payers.forEach(r=>taxYears(r.tk).push(STATE.seasonLabel));
  rows.forEach(r=>{ r.share = r.bill>0 ? 0 : share; });
  (STATE.taxLog ||= {})[STATE.seasonLabel] = rows;
  if(payers.length) logNews(`Luxury tax bills for ${STATE.seasonLabel}: ${payers.slice().sort((a,b)=>b.bill-a.bill).slice(0,5).map(r=>`${teamInfo(r.tk).abbr} ${fmtM(r.bill)}${r.rep?' (repeater)':''}`).join(', ')}${payers.length>5?` and ${payers.length-5} more`:''}. Teams under the tax get ${fmtM(share)} each.`);
}
const __awards12 = window.computeSeasonAwards;
window.computeSeasonAwards = function(){ const r = __awards12.apply(this, arguments); assessTax(); return r; };   // the bill uses payroll at the end of the regular season
// ownership doesn't like a big tax bill without a deep playoff run
const __seat12 = window.evaluateGMSeat;
window.evaluateGMSeat = function(){
  const r = __seat12.apply(this, arguments);
  withMain(()=>{
    const seat = STATE.gmSeat, log = (STATE.taxLog||{})[STATE.seasonLabel], mine = log && log.find(x=>x.tk===STATE.userTeam);
    if(!seat || seat.fired || !mine || mine.bill<=0 || STATE.taxReviewed===STATE.seasonLabel) return;
    STATE.taxReviewed = STATE.seasonLabel;
    const wins = STATE.poTrack && STATE.poTrack.season===STATE.seasonLabel ? (STATE.poTrack.wins[STATE.userTeam]||0) : 0;
    if(wins>=4) return;   // a title pays for itself
    const pen = Math.round(Math.min(12, mine.bill/1e7*2) * (wins>=2 ? 0.5 : 1) * (gameDiff().ownerLoss||1));
    if(pen<1) return;
    seat.confidence = clamp(seat.confidence - pen, 0, 100);
    logNews(`Ownership on the ${fmtM(mine.bill)} tax bill: ${wins>=2 ? 'expensive, but the team went deep' : 'too much money for an early exit'}. Job security -${pen}.`);
    if(seat.confidence<=0){ seat.fired = true; logNews(`Ownership has fired you as GM of the ${teamName(STATE.userTeam)}.`); }
  });
  return r;
};
function taxCard(){
  const tk = STATE.userTeam, pay = Math.round(taxPayroll(tk)), rep = isRepeater(tk), bill = taxBillFor(pay, rep);
  const last = (STATE.taxLog||{})[prevLabels(1)[0]] || (STATE.taxLog||{})[STATE.seasonLabel];
  const myLast = last && last.find(r=>r.tk===tk);
  const proj = STATE.teams.map(t=>({tk:t.key, bill:projectedTax(t.key), rep:isRepeater(t.key)})).filter(x=>x.bill>0).sort((a,b)=>b.bill-a.bill);
  const rows = TAX_RATES.map((_,i)=>i).concat([4,5]).map(i=>`<tr><td class="small">${fmtM(TAX_SPAN_2627*capRatio()*i)} to ${fmtM(TAX_SPAN_2627*capRatio()*(i+1))} over</td><td class="center">$${taxRate(i,false).toFixed(2)}</td><td class="center">$${taxRate(i,true).toFixed(2)}</td></tr>`).join('');
  return `<div class="grid cols-2"><div class="card"><h3>Luxury tax</h3>
      <p>Tax line <b>${fmtM(CBA.TAX)}</b> · Your payroll <b>${fmtM(pay)}</b></p>
      <p>${bill>0 ? `If the season ended today you'd owe <b>${fmtM(bill)}</b>${rep?' at <b>repeater</b> rates':''}.` : `You're <b>${fmtM(CBA.TAX-pay)}</b> under the tax.`}${rep && bill<=0 ? ' You would pay repeater rates if you go over.' : ''}</p>
      ${myLast ? `<p class="small">Last season's bill: ${myLast.bill>0 ? fmtM(myLast.bill) : `none, you received ${fmtM(myLast.share)} from the tax pool`}.</p>` : ''}
      <p class="tiny muted">The bill is figured on payroll at the end of the regular season. A repeater paid tax in three of the four seasons before. Half the money is split among teams under the tax. Ownership docks job security for a big bill unless the team goes deep in the playoffs.</p>
      <div class="tablewrap"><table><thead><tr><th>Amount over the tax</th><th class="center">Rate</th><th class="center">Repeater</th></tr></thead><tbody>${rows}</tbody></table></div><p class="tiny muted">Each further bracket adds $0.50. 2026-27 brackets are $6.064M wide and grow with the cap.</p></div>
    <div class="card"><h3>Projected tax bills</h3>${proj.length ? `<div class="tablewrap"><table><thead><tr><th>Team</th><th class="right">Payroll</th><th class="right">Bill</th></tr></thead><tbody>${proj.map(x=>`<tr><td>${teamCrest(x.tk,16)} ${esc(teamName(x.tk))}${x.rep?' <span class="badge">repeater</span>':''}${x.tk===tk?' <span class="badge">you</span>':''}</td><td class="right">${fmtM(teamSalaryTotal(x.tk))}</td><td class="right">${fmtM(x.bill)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Nobody is over the tax right now.</p>'}</div></div>`;
}

/* ===== restricted free agency ===== */
let RFA_BYPASS = 0;
function qoAmount(p){
  const floor = minSalary(Math.min((p.yos||0)+1, 10)) + Math.round(200000*capRatio());
  if(p.rookie_scale){ const pk = Math.min(30, Math.max(1, p.draft_pick || 15)); return Math.round(Math.max(floor, p.salary*(1.40 + 0.20*(pk-1)/29))/50000)*50000; }
  return Math.round(Math.max(floor, p.salary*1.35)/50000)*50000;
}
// first-round picks finishing their rookie deals, and players with three or fewer seasons
function rfaEligible(p){ return !p.two_way && (p.years_remaining||0)<=1 && (p.rookie_scale || (p.yos||0) <= 2); }
function activeRFA(p){ return p.rfa && p.rfa.season===STATE.seasonLabel && !p.team ? p.rfa : null; }
const __beginFA12 = window.beginFreeAgency;
window.beginFreeAgency = function(){
  const cands = STATE.players.filter(p=>p.team && rfaEligible(p)).map(p=>({p, team:p.team, qo:qoAmount(p)}));
  const r = __beginFA12.apply(this, arguments);
  const human = [];
  cands.forEach(c=>{ const p = c.p; if(p.team) return;
    const keep = isHuman(c.team) ? ovr2k(p) >= 70 : (ovr2k(p) >= 72 || faDemand(p, c.team) >= c.qo*0.9);
    if(keep) p.rfa = {team:c.team, qo:c.qo, season:STATE.seasonLabel};
    if(isHuman(c.team)) human.push({p, qo:c.qo, team:c.team}); });
  fixSheetYears();
  const n = STATE.players.filter(p=>activeRFA(p)).length;
  if(n) logNews(`${n} players are restricted free agents: their teams made qualifying offers and can match any offer sheet.`);
  if(human.length) showQOModal(human);
  return r;
};
function showQOModal(list){
  STATE.flowEvent = {phase:STATE.phase, title:'Qualifying offers', body:`These players can be restricted free agents. A qualifying offer lets you match any offer sheet they sign, and if nobody signs them, they can take it as a one-year deal.<br>
    ${list.map(x=>`<label class="small" style="display:block;margin-top:6px"><input type="checkbox" data-qo="${x.p.uid}" ${x.p.rfa?'checked':''}> ${esc(x.p.name)} <span class="tiny muted">${x.p.pos} · OVR ${ovr2k(x.p)} · ${teamInfo(x.team).abbr} · qualifying offer ${fmtM(x.qo)}</span></label>`).join('')}`,
    buttons:[{label:'Confirm', custom:()=>{
      list.forEach(x=>{ const cb = document.querySelector(`[data-qo="${x.p.uid}"]`); if(!cb) return;
        if(cb.checked) x.p.rfa = {team:x.team, qo:x.qo, season:STATE.seasonLabel}; else { x.p.rfa = null; } });
      fixSheetYears(); saveGame(); }}]};
  render();
}
// offer sheets must be for at least two seasons
function fixSheetYears(){ const m = STATE.faMarket; if(!m) return; Object.entries(m.offers).forEach(([u,l])=>{ const p = STATE.players.find(x=>x.uid===u), rf = p && activeRFA(p); if(rf) l.forEach(o=>{ if(o.team!==rf.team && o.years<2) o.years = 2; }); }); }
const __cpuOffers12 = window.cpuMakeOffers;
window.cpuMakeOffers = function(){ const r = __cpuOffers12.apply(this, arguments); fixSheetYears(); return r; };
function cpuMatches(p, orig, salary){
  if(standardCount(orig) >= 15) return false;
  if(!cpuTaxOK(orig, p, salary)) return false;
  const worth = faDemand(p, orig), o = ovr2k(p);
  return Math.random() < clamp(0.35 + (o-74)*0.08 - (salary/Math.max(1,worth) - 1)*1.2 + (p.age<=23 ? 0.1 : 0), 0.05, 0.95);
}
const __sign12 = window.signFreeAgent;
window.signFreeAgent = function(p, tk, salary, years){
  const rf = !RFA_BYPASS && STATE.phase==='freeagency' ? activeRFA(p) : null;
  if(rf && tk !== rf.team){
    if(isHuman(rf.team) && !isHuman(tk) && !STATE.faMarket){ p.rfa = null; return __sign12.apply(this, arguments); }   // market closed: rights lapse
    if(isHuman(rf.team) && !isHuman(tk)){
      (STATE.faMarket.sheets ||= []).push({uid:p.uid, team:tk, salary, years, orig:rf.team});
      logNews(`${p.name} signs an offer sheet with the ${teamName(tk)}: ${years} years, ${fmtM(salary)} a year. The ${teamName(rf.team)} can match.`);
      showSheetModal(); return;
    }
    if(!isHuman(rf.team) && cpuMatches(p, rf.team, salary)){
      p.rfa = null; logNews(`The ${teamName(rf.team)} match ${p.name}'s offer sheet from the ${teamName(tk)} (${years} years, ${fmtM(salary)} a year).`);
      RFA_BYPASS++; try { return __sign12.call(this, p, rf.team, salary, years); } finally { RFA_BYPASS--; }
    }
    if(!isHuman(rf.team)) logNews(`The ${teamName(rf.team)} decline to match ${p.name}'s offer sheet. He joins the ${teamName(tk)}.`);
  }
  p.rfa = null;
  return __sign12.apply(this, arguments);
};
function showSheetModal(){
  const m = STATE.faMarket, s = m && (m.sheets||[])[0]; if(!s) return;
  const p = STATE.players.find(x=>x.uid===s.uid); if(!p){ m.sheets.shift(); return showSheetModal(); }
  const after = teamSalaryTotal(s.orig) + s.salary;
  STATE.flowEvent = {phase:STATE.phase, title:`Offer sheet: ${p.name}`, body:`${p.pos} · Age ${p.age} · OVR ${ovr2k(p)}${p.age<27?` · POT ${pot2k(p)}`:''}<br>
    The <b>${teamName(s.team)}</b> signed him to an offer sheet: <b>${s.years} years, ${fmtM(s.salary)} a year</b>.<br>
    <span class="small">Match it and he stays with the ${teamName(s.orig)} on the same terms (Bird rights let you go over the cap). Payroll after matching: ${fmtM(after)}${after>CBA.TAX?`, over the tax (projected bill ${fmtM(taxBillFor(after, isRepeater(s.orig)))})`:''}. You have to decide before the next day.</span>`,
    buttons:[{label:'Match', custom:()=>resolveSheet(true)}, {label:'Let him go', custom:()=>resolveSheet(false)}]};
  render();
}
function resolveSheet(match){
  const m = STATE.faMarket; if(!m || !m.sheets || !m.sheets.length) return;
  const s = m.sheets.shift(), p = STATE.players.find(x=>x.uid===s.uid);
  if(p && !p.team){
    p.rfa = null; RFA_BYPASS++;
    try {
      if(match && standardCount(s.orig) < 15){ signFreeAgent(p, s.orig, s.salary, s.years); logNews(`The ${teamName(s.orig)} match the offer sheet. ${p.name} stays.`); }
      else { if(match) showToast('Your roster is full, so you can\'t match.'); signFreeAgent(p, s.team, s.salary, s.years); logNews(`The ${teamName(s.orig)} let ${p.name} go to the ${teamName(s.team)}.`); }
    } finally { RFA_BYPASS--; }
  }
  saveGame();
  if(m.sheets.length) showSheetModal(); else render();
}
['faNextDay','faSimAll'].forEach(fn=>{ const orig = window[fn]; window[fn] = function(){ const m = STATE.faMarket; if(m && m.sheets && m.sheets.length){ showToast('Decide on the offer sheet first.'); showSheetModal(); return; } return orig.apply(this, arguments); }; });
// nobody signed him: he takes the qualifying offer for one year and is unrestricted next summer
const __faResolve12 = window.faResolveDay;
window.faResolveDay = function(final){
  const r = __faResolve12.apply(this, arguments);
  if(final){
    const pending = new Set((STATE.faMarket && STATE.faMarket.sheets || []).map(s=>s.uid));
    STATE.players.filter(p=>activeRFA(p) && !pending.has(p.uid)).forEach(p=>{
      const o = p.rfa; p.rfa = null;
      if(standardCount(o.team) < 15){ RFA_BYPASS++; try { signFreeAgent(p, o.team, o.qo, 1); } finally { RFA_BYPASS--; } logNews(`${p.name} takes his qualifying offer from the ${teamName(o.team)}: one year at ${fmtM(o.qo)}. He'll be unrestricted next summer.`); }
    });
  }
  return r;
};

/* ===== designated extensions: the Rose Rule and the supermax ===== */
// All-NBA (or DPOY) in the latest season or two of the last three, or an MVP in the last three
function designatedCriteria(p){
  const labs = ['regular','playoffs'].includes(STATE.phase) ? prevLabels(3) : [STATE.seasonLabel, ...prevLabels(2)];
  const a = p.awards||{}, hist = STATE.awardsHistory||[], h = l => hist.find(x=>x.season===l)||{};
  const nba = labs.map(l=>(a.allNBA||[]).some(x=>x.season===l)), dp = labs.map(l=>h(l).dpoy===p.uid), mvp = labs.some(l=>h(l).mvp===p.uid);
  const two = arr => arr.filter(Boolean).length >= 2;
  return mvp || nba[0] || two(nba) || dp[0] || two(dp);
}
// with his own team only: 30% for a rookie-scale player (Rose Rule), 35% at 7 to 9 years (supermax)
function designatedShare(p, tk){
  if(!tk || (tk!==p.team && tk!==p.lastTeam) || !designatedCriteria(p)) return null;
  const yos = p.yos||0;
  if(p.rookie_scale && yos<=3) return 0.30;
  if(yos>=7 && yos<=9) return 0.35;
  return null;
}
function standardMaxShare(p){ const y = p.yos||0; return y>=10 ? 0.35 : y>=7 ? 0.30 : 0.25; }
function maxSalaryFor(p, tk){ return Math.round(CBA.CAP*(designatedShare(p, tk) || standardMaxShare(p))/50000)*50000; }
function designatedAsk(p, tk, mult){
  const d = designatedShare(p, tk); if(!d) return null;
  let share = Math.min(faAskShare(ovr2k(p)), d);
  if(share <= standardMaxShare(p)) return null;   // not good enough to need the bigger max
  return Math.round(share*CBA.CAP*mult/50000)*50000;
}
const __faDemand12 = window.faDemand;
window.faDemand = function(p, tk){ const r = __faDemand12.apply(this, arguments); const d = designatedAsk(p, tk || STATE.userTeam, 1); return d && d > r ? d : r; };
const __extAsk12 = window.estimateExtensionAsk;
window.estimateExtensionAsk = function(p){ const r = __extAsk12.apply(this, arguments); const d = designatedAsk(p, p.team, 0.97); return d && d > r ? d : r; };
function designatedLine(p){
  const tk = p.team || p.lastTeam, d = designatedShare(p, tk);
  if(!d) return '';
  return `<p class="small"><b>${d===0.35 ? 'Supermax eligible' : 'Rose Rule eligible'}:</b> the ${teamName(tk)} can pay him up to ${Math.round(d*100)}% of the cap (${fmtM(CBA.CAP*d)}). Other teams can offer ${Math.round(standardMaxShare(p)*100)}%.</p>`;
}

/* ===== CPU teams fill their three two-way spots with young free agents ===== */
// undrafted free agents: the real league fills most two-way spots with players nobody drafted
function undraftedFA(i){
  const base = genProspect(61 + i, null);
  const p = freshPlayer(Object.assign(base, {uid:uid(), age:randInt(21,23), isProspect:false, rookie_scale:false, two_way:false, draft_pick:null, undrafted:true, salary:0, years_remaining:0}));
  STATE.players.push(p);
  return p;
}
function cpuFillTwoWays(){
  const pool = freeAgentPool().filter(p=>!p.retired && (p.yos||0)<=3 && p.age<=25).sort((a,b)=>((b.potential||b.ovr)+b.ovr)-((a.potential||a.ovr)+a.ovr));
  const need = STATE.teams.filter(t=>!isHuman(t.key)).reduce((s,t)=>s + Math.max(0, 3 - twoWayCount(t.key)), 0);
  for(let i = 0; pool.length < need && i < 25; i++) pool.push(undraftedFA(i));
  STATE.teams.forEach(t=>{ if(isHuman(t.key)) return; let n = twoWayCount(t.key);
    while(n < 3 && pool.length){ const p = pool.shift(); p.team = t.key; p.two_way = true; p.salary = Math.round(TWO_WAY_SAL*capRatio()); p.years_remaining = Math.random()<0.5 ? 2 : 1; p.rookie_scale = false; p.lastTeam = t.key; p.rfa = null; n++; } });
}

/* ===== award watch ===== */
function awardWatch(){
  if(!['regular','playoffs'].includes(STATE.phase)) return '';
  const pl = STATE.players.filter(p=>p.team && !p.retired && p.seasonStats && p.seasonStats.g >= Math.max(5, 0.5*Math.max(...STATE.teams.map(t=>t.wins+t.losses))));
  if(pl.length < 20) return '';
  const pgv = (p,k) => p.seasonStats[k]/Math.max(1,p.seasonStats.g);
  const mvp = pl.slice().sort((a,b)=>awardsComposite(b)*(0.65+0.7*teamWinPct(b.team)) - awardsComposite(a)*(0.65+0.7*teamWinPct(a.team))).slice(0,5);
  const dpoy = pl.slice().sort((a,b)=>awardsDefComposite(b)-awardsDefComposite(a)).slice(0,5);
  const roy = pl.filter(p=>(p.yos||0)===0).sort((a,b)=>awardsComposite(b)-awardsComposite(a)).slice(0,5);
  const smoy = pl.filter(p=>pgv(p,'min') < 27 && depthChartOrder(p.team).indexOf(p) >= 5).sort((a,b)=>awardsComposite(b)-awardsComposite(a)).slice(0,5);
  const col = (title, list, stat) => `<div><b class="small">${title}</b>${list.map((p,i)=>`<div class="small">${i+1}. <span class="click" data-player="${p.uid}">${esc(p.name)}</span> <span class="tiny muted">${teamInfo(p.team).abbr} · ${stat(p)}</span></div>`).join('') || '<div class="tiny muted">Not enough games yet</div>'}</div>`;
  const line = p => `${pgv(p,'pts').toFixed(1)} pts, ${pgv(p,'reb').toFixed(1)} reb, ${pgv(p,'ast').toFixed(1)} ast`;
  return `<div class="card" id="awardWatch"><h3>Award watch</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">
    ${col('MVP', mvp, p=>line(p)+` · ${Math.round(teamWinPct(p.team)*100)}% wins`)}${col('Defensive Player', dpoy, p=>`${pgv(p,'stl').toFixed(1)} stl, ${pgv(p,'blk').toFixed(1)} blk`)}${col('Rookie of the Year', roy, line)}${col('Sixth Man', smoy, line)}</div>
    <p class="tiny muted">Where the races stand today, using the same measures the voters use at the end of the season.</p></div>`;
}

/* ===== season hooks ===== */
const __roll12 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){ const r = __roll12.apply(this, arguments); STATE.players.forEach(p=>{ if(p.rfa) p.rfa = null; }); cpuFillTwoWays(); return r; };
const __newGame12 = window.newGame;
window.newGame = function(){
  const r = __newGame12.apply(this, arguments);
  if(STATE){
    // the roster data kept 2025-26 rookie-scale flags: the 2022 class and anyone with an extension already signed are on second contracts
    fixRookieFlags(); STATE.fix11 = 1;
    taxYears('BOS');
    // teams can carry three two-way players; the data guesses a few extra, so the lowest-rated extras go to free agency
    STATE.teams.forEach(t=>{ const tw = rosterOf(t.key).filter(p=>p.two_way).sort((a,b)=>b.ovr-a.ovr); tw.slice(3).forEach(p=>{ p.team = null; p.two_way = false; p.lastTeam = t.key; p.salary = minSalary(p.yos||0); p.years_remaining = 0; }); });
    cpuFillTwoWays();
  }
  return r;
};
const __profile12 = window.profileExtras;
window.profileExtras = function(p){ const extra = designatedLine(p) + (activeRFA(p) ? `<p class="small"><b>Restricted free agent:</b> the ${teamName(p.rfa.team)} can match any offer sheet (qualifying offer ${fmtM(p.rfa.qo)}).</p>` : ''); return __profile12.apply(this, arguments) + (extra ? `<div class="card">${extra}</div>` : ''); };
AFTER_RENDER_HOOKS.push(function layer12(){
  if(!STATE || VIEWPLAYER || VIEWBOX) return;
  const main = document.querySelector('.main');
  if(NAV==='capsheet' && main && !document.getElementById('taxMark')){ const last = [...main.querySelectorAll(':scope > .card, :scope > .grid')].pop(); if(last) last.insertAdjacentHTML('afterend', `<span id="taxMark"></span>${taxCard()}`); }
  if(NAV==='leaders' && main && !document.getElementById('awardWatch')){ const tb = main.querySelector('.topbar'); const html = awardWatch(); if(tb && html) tb.insertAdjacentHTML('afterend', html); }
  if(NAV==='dashboard' && main && !document.getElementById('staffOpen') && STATE.staff){
    const open = (typeof controlled==='function' ? controlled() : [STATE.userTeam]).flatMap(k=>STAFF_ORDER.filter(r=>!staffOf(k)[r]).map(r=>({k, r})));
    const tb = main.querySelector('.topbar');
    if(open.length && tb){ tb.insertAdjacentHTML('afterend', `<div class="card" id="staffOpen"><p class="small"><b>Open staff jobs:</b> ${open.map(o=>`${STAFF_ROLES[o.r].label}${controlled().length>1?` (${teamInfo(o.k).abbr})`:''}`).join(', ')}. An empty job costs you. <span class="click" id="toStaff2">Go to Staff</span></p></div>`); const b = document.getElementById('toStaff2'); if(b) b.onclick = ()=>{ NAV='staff'; render(); }; }
  }
  if(NAV==='freeagency' && STATE.phase==='freeagency'){
    document.querySelectorAll('.main td.click[data-player]').forEach(td=>{ const p = STATE.players.find(x=>x.uid===td.dataset.player), rf = p && activeRFA(p); if(rf && !td.querySelector('.rfaB')) td.insertAdjacentHTML('beforeend', ` <span class="badge rfaB" title="Restricted: the ${esc(teamName(rf.team))} can match. Offer sheets must be 2+ years.">RFA ${teamInfo(rf.team).abbr}</span>`); });
    const end = document.getElementById('btnEndFA'); if(end && !end.dataset.rfa){ end.dataset.rfa = 1; const orig = end.onclick; end.onclick = ev=>{ const m = STATE.faMarket, sheet = () => m.sheets && m.sheets.length; if(m){ if(!sheet()) faSimAll(); if(sheet()){ showToast('Decide on the offer sheet first.'); showSheetModal(); return; } } if(orig) orig(ev); }; }
  }
});
// offer sheets to another team's restricted free agent must be at least two years
const __showOffer12 = window.showOfferModal;
window.showOfferModal = function(){
  __showOffer12.apply(this, arguments);
  const e = STATE.flowEvent; if(!e || !e.offerUid || !OFFER_UI) return;
  const p = STATE.players.find(x=>x.uid===OFFER_UI.uid), rf = p && activeRFA(p);
  const d = p && designatedShare(p, STATE.userTeam);
  if(rf && rf.team!==STATE.userTeam){
    e.body += `<span class="small" style="display:block;margin-top:8px"><b>Restricted free agent.</b> This is an offer sheet: the ${teamName(rf.team)} can match it, and it must be for at least two years.</span>`;
    const make = e.buttons && e.buttons[0];
    if(make && make.custom){ const orig = make.custom; make.custom = ()=>{ if((OFFER_UI.years||1) < 2){ showToast('Offer sheets must be at least two years.'); showOfferModal(); return; } orig(); }; }
  }
  if(d) e.body += `<span class="small" style="display:block;margin-top:8px"><b>${d===0.35?'Supermax':'Rose Rule'} eligible:</b> you can pay him up to ${Math.round(d*100)}% of the cap.</span>`;
  render();
};


/* ---------- CPU teams watch the tax ----------
   Real front offices pay deep into the tax only to keep a contender together. Below the tax line nothing changes.
   Above it, a CPU team re-signs or adds a player only if he would be a core piece or the team is built to win now.
   After free agency, CPU teams over the tax that aren't contending (and contenders over the second apron) send
   salary to teams with cap room, with second-round picks attached when the contract is a bad one. */
let CPU_TIER = null;
function cpuTier(tk){ return (CPU_TIER && CPU_TIER[tk]) || teamIdentity(tk).tier; }
function withTiers(fn){
  const had = CPU_TIER;
  if(!had){ CPU_TIER = {}; STATE.teams.forEach(t=>{ CPU_TIER[t.key] = teamIdentity(t.key).tier; }); }
  try { return fn(); } finally { if(!had) CPU_TIER = null; }
}
function slotRank(tk, p){ const v = ovr2k(p); return rosterOf(tk).filter(x=>!x.two_way && x.uid!==p.uid && ovr2k(x) > v).length + 1; }
function cpuTaxOK(tk, p, salary){
  if(!STATE || isHuman(tk) || salary <= minSalary(p.yos||0)*1.001) return true;
  const after = teamSalaryTotal(tk) + pendingOfferSum(tk, p.uid) + salary;
  if(after <= CBA.TAX) return true;
  const rank = slotRank(tk, p), o = ovr2k(p);
  if(rank <= 2 && o >= 85 && after <= CBA.APRON2 + (cpuTier(tk)==='contending' ? CBA.CAP*0.03 : 0)) return true;   // every team pays to keep a franchise player, but only contenders go past the second apron
  return taxRoomOK(cpuTier(tk), rank, o, after, {tax:CBA.TAX, a1:CBA.APRON1, a2:CBA.APRON2, cap:CBA.CAP});
}
// who a CPU team pays past the tax line: contenders keep their rotation, others only a real star
function taxRoomOK(tier, rank, ovr, after, L){
  if(after <= L.tax) return true;
  const win = tier==='contending', comp = tier==='competitive';
  if(after > L.a2) return win && rank <= 2 && after - L.a2 < L.cap*0.03;   // real teams treat the second apron as a near hard cap
  if(after > L.a1) return (win && rank <= 4) || (comp && rank <= 1 && ovr >= 86);
  return (win && rank <= 8) || (comp && rank <= 3) || (rank <= 1 && ovr >= 88);
}
let CPU_OFFERING = false;
const __route12 = window.offerRoute;
window.offerRoute = function(tk, p, salary){
  const r = __route12.apply(this, arguments);
  if(CPU_OFFERING && r.ok && r.kind!=='min' && !cpuTaxOK(tk, p, salary)) return {kind:null, ok:false, why:'Too far into the tax for this team.'};
  return r;
};
const __cpuOffers12b = window.cpuMakeOffers;
window.cpuMakeOffers = function(){
  const self = this, args = arguments;
  CPU_OFFERING = true;
  try { return withTiers(()=>__cpuOffers12b.apply(self, args)); } finally { CPU_OFFERING = false; }
};
function cpuSalaryDumps(mode){
  // mode 'deadline': teams a little over the tax try to duck under before the deadline, like real ones do
  const done = [], dl = mode==='deadline';
  if(!STATE || !STATE.teams) return done;
  withTiers(()=>{
    const givers = STATE.teams.map(t=>t.key).filter(k=>{
      if(isHuman(k)) return false;
      const over = teamSalaryTotal(k) - CBA.TAX, win = cpuTier(k)==='contending';
      return dl ? over > 0 && over <= CBA.CAP*(win ? 0.02 : 0.10) : over > 0;
    }).sort((a,b)=>teamSalaryTotal(b)-teamSalaryTotal(a));
    givers.forEach(g=>{
      for(let n=0; n<(dl ? 2 : 3); n++){
        const pay = teamSalaryTotal(g), win = cpuTier(g)==='contending', over = pay - CBA.TAX;
        if(pay <= CBA.TAX || (!dl && win && pay <= CBA.APRON2)) break;
        const ro = rosterOf(g).filter(p=>!p.two_way).sort((a,b)=>ovr2k(b)-ovr2k(a));
        const keep = new Set(ro.slice(0, win ? 5 : dl ? 3 : 2).map(p=>p.uid));
        const fresh = p => p.signedFA!=null && p.signedFA>=STATE.seasonYear;
        let cands = ro.filter(p=>!keep.has(p.uid) && p.salary > minSalary(p.yos||0)*1.5 && !fresh(p) && p.tradeStatus!=='untouchable' && !(p.rookie_scale && (p.yos||0) <= 2))
          .map(p=>({p, waste: p.salary - estimateFAAsk(p) - (p.age <= 24 ? CBA.CAP*0.04 : 0)})).sort((a,b)=>b.waste-a.waste);
        // at the deadline, one contract that gets them under beats two smaller ones
        if(dl) cands = cands.filter(c=>c.p.salary >= over).sort((a,b)=>a.p.salary-b.p.salary);   // a move that doesn't get them under isn't worth a pick
        let moved = false;
        for(const c of cands){
          // the other team needs cap room or a trade exception; a full roster sends back a minimum player
          const backOf = k => standardCount(k) < 15 ? null : rosterOf(k).filter(x=>!x.two_way && x.salary <= minSalary(x.yos||0)*1.2 && (x.years_remaining||0) <= 1 && !fresh(x)).sort((a,b)=>a.ovr-b.ovr)[0] || false;
          const opts = STATE.teams.map(t=>t.key).filter(k=>k!==g && !isHuman(k)).map(k=>({k, back:backOf(k)}))
            .filter(o=>o.back!==false && !givers.includes(o.k) && teamSalaryTotal(o.k) + c.p.salary - (o.back ? o.back.salary : 0) <= CBA.TAX   // nobody takes on salary into the tax
              && (capSpace(o.k) + (o.back ? o.back.salary : 0) >= c.p.salary || tradeLegality(o.k, o.back ? [o.back] : [], [c.p]).legal));
          const pick = opts.sort((a,b)=>capSpace(b.k)-capSpace(a.k))[0];
          if(!pick) continue;
          const recv = pick.k;
          const bad = c.waste*Math.max(1, c.p.years_remaining||1);
          const seconds = (STATE.teams.find(t=>t.key===g).picks||[]).filter(pk=>pk.round===2).sort((a,b)=>b.year-a.year);
          const picks = seconds.slice(0, bad > CBA.CAP*0.15 ? 2 : bad > CBA.CAP*0.03 || dl ? 1 : 0);
          executeTrade(g, recv, [c.p], pick.back ? [pick.back] : [], picks, []);
          done.push({from:g, to:recv, name:c.p.name, salary:c.p.salary, picks:picks.length});
          moved = true; break;
        }
        if(!moved) break;
      }
      let k = 0;
      while(standardCount(g) < 14 && k++ < 3){
        const f = freeAgentPool().filter(x=>!x.retired).sort((a,b)=>b.ovr-a.ovr)[0];
        if(!f) break;
        signFreeAgent(f, g, minSalary(f.yos||0), 1);
      }
    });
  });
  return done;
}
// rivalries fade: five seasons after they start, or when the other player retires
function fadeRivalries(){
  const yr = parseInt(STATE.seasonLabel, 10), live = new Set(STATE.players.filter(p=>!p.retired).map(p=>p.uid));
  STATE.players.forEach(p=>{ if(p.rivals && p.rivals.length){ p.rivals = p.rivals.filter(r=>live.has(r.uid) && yr - parseInt(r.since, 10) <= 5); if(!p.rivals.length) delete p.rivals; } });
}
// retired records keep the career, not the week-by-week rating log (it made up about a third of each record)
function trimRetired(){
  (STATE.retiredPlayers||[]).forEach(p=>{
    if(p.ovrHist){ if(p.peakOvr==null) p.peakOvr = Math.max(ovr2k(p), ...p.ovrHist.map(h=>h.v||0)); delete p.ovrHist; }
    delete p._faR; delete p.moraleWhy; delete p.elimBy; delete p.elimYr;
  });
}
const __roll12b = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){
  const r = __roll12b.apply(this, arguments);
  try { STATE.lastDumps = cpuSalaryDumps(); fadeRivalries(); trimRetired(); } catch(e){ console.warn('offseason cleanup', e); }
  return r;
};

// Bird rights raises: re-signing your own free agent allows raises of up to 8% a year (5% for everyone else)
const __sign12c = window.signFreeAgent;
window.signFreeAgent = function(p, tk, salary, years){
  const bird = p && tk && !p.team && (years||1) > 1 && offerRoute(tk, p, salary).kind === 'bird';
  const r = __sign12c.apply(this, arguments);
  if(bird && p.team === tk){ p.ladderR = Array.from({length: years-1}, (_, k)=>Math.round(Math.pow(1.08, k+1)*10000)/10000); p.ladderSal = p.salary; }
  return r;
};

// CPU teams keep a good share of their own free agents before the market opens (about half of real free agents
// re-sign where they played). Without this, most CPU free agents hit an open market with too little cap room and
// MLE money to go around, and players worth $20M+ were signing for the minimum.
function cpuReSignOwn(){
  if(!STATE || STATE.phase!=='freeagency') return 0;
  let n = 0;
  withTiers(()=>{
    STATE.teams.map(t=>t.key).filter(k=>!isHuman(k)).forEach(tk=>{
      freeAgentPool().filter(p=>p.lastTeam===tk && !p.retired && !p.two_way && !activeRFA(p) && !(p.age>=36 && ovr2k(p)<80))
        .sort((a,b)=>ovr2k(b)-ovr2k(a)).forEach(p=>{
          if(standardCount(tk) >= 14) return;
          const ask = Math.round(faDemand(p, tk)/50000)*50000, rank = slotRank(tk, p);
          if(ask <= minSalary(p.yos||0)*1.05) return;   // minimum guys go to the market
          const r = offerRoute(tk, p, ask); if(!r.ok || r.kind!=='bird' || !cpuTaxOK(tk, p, ask)) return;
          const want = rank <= 3 ? 0.8 : rank <= 6 ? 0.6 : rank <= 9 ? 0.35 : 0.15;
          // franchise players mostly stay (only cap room could pry them loose); a few test the market
          const stay = rank <= 2 && ovr2k(p) >= 85 ? clamp(0.85 + ((p.morale ?? 60) - 60)/200, 0.5, 0.95)
            : clamp(want + ((p.morale ?? 60) - 60)/200 - (isMaxFA(p) ? 0.25 : 0), 0.05, 0.9);
          if(Math.random() > stay) return;
          const maxY = typeof rules==='function' ? rules().maxYears : 5;
          const years = Math.min(p.age<=26 ? randInt(3,5) : p.age<=30 ? randInt(3,4) : p.age<=33 ? randInt(2,3) : randInt(1,2), maxY);
          // teams pay a premium to keep their own: over the cap they can't replace him in free agency
          const prem = rank <= 6 ? 1.05 + Math.random()*0.12 : 1 + Math.random()*0.08;
          signFreeAgent(p, tk, Math.min(Math.round(ask*prem/50000)*50000, maxSalaryFor(p, tk)), years);
          if(p.team===tk) n++;
        });
    });
  });
  if(n) logNews(`${n} free agents re-signed with their own teams before the market opened.`);
  return n;
}
const __beginFA12c = window.beginFreeAgency;
window.beginFreeAgency = function(){ const r = __beginFA12c.apply(this, arguments); try { STATE.lastReSigned = cpuReSignOwn(); } catch(e){ console.warn('re-sign pass', e); } return r; };

// Toasts used to clear with a full redraw 3-4 seconds later, which could wipe whatever you had open by then
// (a signing window, a half-typed offer). Now the toast just disappears.
function hideToast(){ TOAST = null; document.querySelectorAll('.toast').forEach(t=>t.remove()); }
window.showToast = function(msg){ TOAST = msg; render(); setTimeout(()=>{ if(TOAST===msg) hideToast(); }, 3200); };

// older saves: clear the stale rookie-scale flags once (same rule as new leagues)
function fixRookieFlags(){ STATE.players.forEach(p=>{ if(p.rookie_scale && ((p.yos||0) >= 4 || (p.yos||0) + (p.years_remaining||0) > 4)) p.rookie_scale = false; }); }
(window.AFTER_RENDER_HOOKS ||= []).push(()=>{ if(STATE && STATE.players && !STATE.fix11){ STATE.fix11 = 1; fixRookieFlags(); } });
