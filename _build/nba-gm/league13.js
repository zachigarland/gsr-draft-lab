
/* ===================== NBA GM pass 12: CPU extensions ===================== */
/* Real teams lock up most of their good players before free agency (rookie-scale extensions, veteran
   extensions, supermaxes). CPU teams never did, so every expiring CPU contract hit the open market each
   summer, and with only a few teams under the cap and one mid-level each, many players worth $15M+ ended
   up on mid-level or minimum deals. League payrolls then sank to about 1.1x the cap (real is 1.2x).
   CPU teams now offer extensions twice a season: when the season starts and in late January.
   The player decides by mood, team success and personality, like yours do. Teams you run are never touched. */
function nextYearBook(tk){
  const nx = teamCapProjection(tk, 2)[1], g = CBA.CAP_GROWTH || 1.06;
  return {pay: nx.total, cap: nx.cap, tax: nx.tax, a1: Math.round(CBA.APRON1*g), a2: Math.round(CBA.APRON2*g)};
}
function cpuExtTaxOK(tk, p, ask){
  const b = nextYearBook(tk), rank = slotRank(tk, p), o = ovr2k(p);
  if(rank <= 2 && o >= 85 && b.pay + ask <= b.a2 + (cpuTier(tk)==='contending' ? b.cap*0.03 : 0)) return true;   // franchise players get paid
  return taxRoomOK(cpuTier(tk), rank, o, b.pay + ask, b);
}
function cpuExtensionChance(p){
  let c = 0.72 + ((p.morale==null ? 70 : p.morale) - 70)/100;
  const w = STATE.teams.find(t=>t.key===p.team), g = w.wins + w.losses;
  if(g > 10) c += (w.wins/g - 0.5)*0.4;
  if(p.faPersona==='loyal') c += 0.15; if(p.faPersona==='business') c -= 0.1;
  if(p.faPersona==='winner' && g > 10 && w.wins/g < 0.45) c -= 0.2;
  if(p.rookie_scale) c += 0.1;                                    // most first-round picks take the security
  else if(p.age<=25 && ovr2k(p)>=84) c -= 0.15;                   // young stars like to keep their options open
  if(designatedShare && designatedShare(p, p.team)) c += 0.15;   // nobody else can pay him the supermax
  return clamp(c, 0.1, 0.95);
}
// market price for CPU extensions: the user's extension price moves with difficulty, a CPU team's never does
function cpuExtAsk(p){ const base = Math.round(estimateFAAsk(p)*0.95/50000)*50000, d = designatedAsk(p, p.team, 0.97); return d && d > base ? d : base; }
function cpuExtend(p, ask, years){
  const cur = p.years_remaining||1, base = p.salary||ask, ratios = [];
  for(let y=1; y<cur; y++) ratios.push(projectedSalary(p, y)/base);
  for(let k=0; k<years; k++) ratios.push(ask*Math.pow(1.08, k)/base);   // Bird raises
  p.ladderR = ratios.map(r=>Math.round(r*10000)/10000); p.ladderSal = p.salary;
  p.years_remaining = cur + years;
  p.options = (p.options||[]).filter(o=>o.y<cur);
  p.bird = 'full'; p.extendedSeason = STATE.seasonYear;
  if(cur<=1) p.rookie_scale = false;
}
function cpuExtensions(when){
  if(!STATE || !STATE.teams || STATE.phase!=='regular') return [];
  const done = [];
  withTiers(()=>{
    STATE.teams.map(t=>t.key).filter(k=>!isHuman(k)).forEach(tk=>{
      rosterOf(tk).filter(p=>!p.two_way && (p.years_remaining||0)===1 && p.cpuExtNo!==STATE.seasonYear && p.cpuExtTried!==STATE.seasonYear+':'+when)
        .sort((a,b)=>ovr2k(b)-ovr2k(a)).forEach(p=>{
          p.cpuExtTried = STATE.seasonYear+':'+when;
          const o = ovr2k(p), rank = slotRank(tk, p);
          if(o < 72 || p.age >= 34) return;                           // role players and old vets go year to year
          const want = rank <= 3 ? 0.95 : rank <= 6 ? 0.75 : rank <= 9 ? 0.45 : 0.15;
          if(Math.random() > want) return;
          const ask = cpuExtAsk(p);
          if(ask > estimateFAAsk(p)*1.15 && rank > 3) return;         // won't pay a role player well over his market
          if(!cpuExtTaxOK(tk, p, ask)) return;
          if(Math.random() > cpuExtensionChance(p)){ p.cpuExtNo = STATE.seasonYear; return; }   // own flag, so a later trade to you still lets you ask
          const years = Math.min(extensionYearsOffered(p), typeof rules==='function' ? rules().maxYears : 5);
          cpuExtend(p, ask, years);
          done.push({name:p.name, team:tk, ask, years, rookie: o});
        });
    });
  });
  if(done.length){
    const top = done.slice().sort((a,b)=>b.ask-a.ask).slice(0, 3).map(d=>`${d.name} (${teamInfo(d.team).abbr}, ${d.years} yr, ${fmtM(d.ask)})`).join(', ');
    logNews(`${done.length} players signed extensions with CPU teams${when==='pre' ? ' before the season' : ' this month'}. Biggest: ${top}.`);
  }
  (STATE.cpuExtLog ||= {})[STATE.seasonLabel + ':' + when] = done.length;
  return done;
}
const CPU_EXT_DAY = 95;   // late January, before the deadline rush
const __roll13 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){
  const r = __roll13.apply(this, arguments);
  try { if(STATE && STATE.phase==='regular'){ STATE.lastPreDodges = cpuDeadlineDodges(); cpuExtensions('pre'); } } catch(e){ console.warn('cpu extensions', e); }   // teams just over the tax also try to duck under before opening night
  return r;
};
const __simDay13 = window.simulateDay;
window.simulateDay = function(){
  const r = __simDay13.apply(this, arguments);
  try { if(STATE && STATE.phase==='regular' && STATE.day===CPU_EXT_DAY) cpuExtensions('mid'); } catch(e){ console.warn('cpu extensions', e); }
  return r;
};

// deadline: teams a little over the tax try to get under before it's too late
const CPU_DODGE_DAY = 104, CPU_DODGE_DAY_EARLY = 60;   // late January and mid-December (summer signings become tradeable Dec 15)
const __simDay13b = window.simulateDay;
window.simulateDay = function(){
  const r = __simDay13b.apply(this, arguments);
  try { if(STATE && STATE.phase==='regular' && STATE.day===CPU_DODGE_DAY_EARLY){ const e = cpuDeadlineDodges(); STATE.lastEarlyDodges = e; if(e.length) logNews(`Money moves: ${e.slice(0,3).map(x=>`the ${teamName(x.from)} send ${x.name} to the ${teamName(x.to)}`).join(', ')}${e.length>3 ? ` and ${e.length-3} more` : ''}, mostly to get under the tax.`); }
    if(STATE && STATE.phase==='regular' && STATE.day===CPU_DODGE_DAY && STATE.day < TRADE_DEADLINE_DAY){ const d = cpuDeadlineDodges(); STATE.lastDodges = d;
    if(d.length) logNews(`Deadline money moves: ${d.slice(0,3).map(x=>`the ${teamName(x.from)} send ${x.name} to the ${teamName(x.to)}`).join(', ')}${d.length>3 ? ` and ${d.length-3} more` : ''}, mostly to get under the tax.`); } } catch(e){ console.warn('deadline dodge', e); }
  return r;
};

// Most real deadline tax dodges are swaps: the taxpayer sends out a bigger salary and takes back a smaller one,
// usually with a second-round pick attached. The other side has to stay under the tax and pass salary matching.
// Who tries: rebuilding teams up to 20% of the cap over the tax, competitive teams 12%, contenders 5% (8% for
// repeaters, who pay the most). Teams over the second apron by a little try to get back under it. A team can make
// two moves when no single contract is big enough, but only when both are lined up before either goes through.
function dodgeTarget(k){
  const pay = teamSalaryTotal(k), t = cpuTier(k), over = pay - CBA.TAX;
  const lim = CBA.CAP*(t==='contending' ? (isRepeater(k) ? 0.08 : 0.05) : t==='competitive' ? 0.12 : 0.20);
  if(over > 0 && over <= lim) return CBA.TAX;
  if(pay > CBA.APRON2 && pay - CBA.APRON2 <= CBA.CAP*0.06) return CBA.APRON2;
  return null;
}
function cpuDeadlineDodges(){
  const done = [];
  if(!STATE || !STATE.teams) return done;
  withTiers(()=>{
    const fresh = p => p.signedFA!=null && p.signedFA>=STATE.seasonYear;
    const all = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k));
    const givers = all.filter(k=>dodgeTarget(k)!=null).sort((a,b)=>(teamSalaryTotal(a)-dodgeTarget(a))-(teamSalaryTotal(b)-dodgeTarget(b)));
    const giverSet = new Set(givers);
    const recvs = () => all.filter(k=>!giverSet.has(k) && CBA.TAX - teamSalaryTotal(k) > 0).sort((a,b)=>teamSalaryTotal(a)-teamSalaryTotal(b)).slice(0, 16);
    // best deal for one contract: the receiver stays under the tax, both sides pass the trade rules, net savings >= need
    const findDeal = (g, c, need, skip) => {
      let best = null;
      for(const k of recvs()){
        if(skip && skip.has(k)) continue;
        const room = CBA.TAX - teamSalaryTotal(k) - (skip && skip.get ? (skip.get(k)||0) : 0);
        if(room <= 0) continue;
        const top = new Set(rosterOf(k).filter(x=>!x.two_way).sort((a,b)=>ovr2k(b)-ovr2k(a)).slice(0, 6).map(x=>x.uid));
        const backs = [null, ...rosterOf(k).filter(x=>!x.two_way && !top.has(x.uid) && !fresh(x) && x.salary <= c.salary - need && !(x.rookie_scale && (x.yos||0) <= 1)).sort((a,b)=>a.salary-b.salary).slice(0, 4)];
        for(const back of backs){
          const net = c.salary - (back ? back.salary : 0);
          if(net < need || net > room) continue;
          if(!back && standardCount(k) >= 15) continue;
          if(!tradeLegality(k, back ? [back] : [], [c]).legal || !tradeLegality(g, [c], back ? [back] : []).legal) continue;
          if(!best || net > best.net) best = {k, back, net, c};
          break;
        }
      }
      return best;
    };
    const run = (g, d) => {
      const seconds = (STATE.teams.find(t=>t.key===g).picks||[]).filter(pk=>pk.round===2).sort((a,b)=>b.year-a.year).slice(0, 1);
      executeTrade(g, d.k, [d.c], d.back ? [d.back] : [], seconds, []);
      done.push({from:g, to:d.k, name:d.c.name, back: d.back ? d.back.name : null, salary:d.c.salary, picks:seconds.length});
    };
    givers.forEach(g=>{
      const target = dodgeTarget(g); if(target==null) return;
      const over = teamSalaryTotal(g) - target; if(over <= 0) return;
      const tier = cpuTier(g), ro = rosterOf(g).filter(p=>!p.two_way).sort((a,b)=>ovr2k(b)-ovr2k(a));
      const keep = new Set(ro.slice(0, tier==='contending' ? 6 : tier==='competitive' ? 4 : 3).map(p=>p.uid));
      const cands = ro.filter(p=>!keep.has(p.uid) && !fresh(p) && p.tradeStatus!=='untouchable' && !(p.rookie_scale && (p.yos||0) <= 2));
      // one contract that clears it, smallest first
      for(const c of cands.filter(c=>c.salary >= over).sort((a,b)=>a.salary-b.salary).slice(0, 8)){ const d = findDeal(g, c, over); if(d){ run(g, d); return; } }
      // two contracts: the biggest workable move first, then one that covers the rest
      const big = cands.slice().sort((a,b)=>b.salary-a.salary).slice(0, 6);
      for(const c1 of big){
        const d1 = findDeal(g, c1, Math.min(over, CBA.CAP*0.01)); if(!d1) continue;
        const rest = over - d1.net; if(rest <= 0){ run(g, d1); return; }
        const used = new Map([[d1.k, d1.net]]);
        let d2 = null;
        for(const c2 of cands.filter(x=>x.uid!==c1.uid && x.uid!==(d1.back && d1.back.uid) && x.salary >= rest).sort((a,b)=>a.salary-b.salary).slice(0, 6)){ d2 = findDeal(g, c2, rest, used); if(d2) break; }
        if(d2){ run(g, d1); if(tradeLegality(d2.k, d2.back ? [d2.back] : [], [d2.c]).legal && CBA.TAX - teamSalaryTotal(d2.k) >= d2.net) run(g, d2); return; }
      }
    });
  });
  return done;
}

// mark in-season signings so the tax counts only the prorated part of their deal
const __sign13 = window.signFreeAgent;
window.signFreeAgent = function(p, tk){
  const r = __sign13.apply(this, arguments);
  if(p && p.team===tk && STATE.phase==='regular') p.midSign = {s:STATE.seasonLabel, d:STATE.day||1}; else if(p && p.team===tk) delete p.midSign;
  return r;
};
// CPU teams price the tax into trades: added tax has to be paid for in value (contenders mind it least)
let TIER_DAY = null;
function tierToday(tk){ if(CPU_TIER) return cpuTier(tk); if(!TIER_DAY || TIER_DAY.day!==STATE.day || TIER_DAY.s!==STATE.seasonLabel){ TIER_DAY = {day:STATE.day, s:STATE.seasonLabel, t:{}}; } return TIER_DAY.t[tk] ||= teamIdentity(tk).tier; }
const __cdr13 = window.cpuDealRatio;
window.cpuDealRatio = function(cpu, getsP, getsK, givesP){
  const r = __cdr13.apply(this, arguments);
  if(!STATE || isHuman(cpu)) return r;   // teams you run already return their own sentinel
  const val = a => (a||[]).map(x=>typeof x==='string' ? STATE.players.find(p=>p.uid===x) : x).filter(p=>p && !p.two_way).reduce((s,p)=>s+p.salary, 0);
  const net = val(getsP) - val(givesP); if(net <= 0) return r;
  const pay = teamSalaryTotal(cpu), rep = isRepeater(cpu), added = taxBillFor(pay + net, rep) - taxBillFor(pay, rep);
  if(added <= 0) return r;
  const tier = tierToday(cpu), k = tier==='contending' ? 0.8 : tier==='competitive' ? 1.4 : 2.2;
  // between two CPU teams: nobody but a contender takes a deal that puts them into the tax, and nobody crosses the second apron
  const other = (getsP||[]).map(x=>typeof x==='string' ? STATE.players.find(p=>p.uid===x) : x).find(p=>p && p.team);
  if(other && !isHuman(other.team)){
    if(pay <= CBA.TAX && tier!=='contending') return 0;
    if(pay <= CBA.APRON2 && pay + net > CBA.APRON2) return 0;
  }
  return r / (1 + k*added/CBA.CAP);
};

// Late market: when free agency closes, good players nobody could fit don't sit around for someone to grab at the
// minimum later. Each one takes the best deal a CPU team can still offer: cap room up to his ask, or the mid-level.
function lateMarket(){
  const done = [];
  if(!STATE || !STATE.teams) return done;
  withTiers(()=>{
    freeAgentPool().filter(p=>!p.retired && !p.two_way && ovr2k(p)>=76).sort((a,b)=>ovr2k(b)-ovr2k(a)).forEach(p=>{
      const ask = estimateFAAsk(p), minS = minSalary(p.yos||0);
      // a star nobody else could fit goes back to his old team on Bird rights
      const home = p.lastTeam;
      if(ovr2k(p) >= 84 && home && !isHuman(home) && standardCount(home) < 15){
        const own = Math.round(faDemand(p, home)/50000)*50000, r = offerRoute(home, p, own);
        if(r.ok && r.kind==='bird'){ signFreeAgent(p, home, own, p.age<=30 ? 3 : p.age<=33 ? 2 : 1); if(p.team===home){ done.push({name:p.name, team:home, amt:own, ask, home:true}); return; } }
      }
      let best = null;
      STATE.teams.map(t=>t.key).filter(k=>!isHuman(k) && standardCount(k) < 15).forEach(k=>{
        const sal = teamSalaryTotal(k), space = Math.max(0, CBA.CAP - sal);
        const mle = (STATE.mleUsed||{})[k] ? 0 : (sal + CBA.NTMLE < CBA.APRON1 ? CBA.NTMLE : CBA.TMLE);
        const viaSpace = Math.min(ask, space), viaMle = sal + Math.min(ask, mle) < CBA.APRON2 ? Math.min(ask, mle) : 0;
        const amt = Math.max(viaSpace, viaMle);
        if(amt < minS*1.5 || !cpuTaxOK(k, p, amt)) return;
        const score = amt/CBA.CAP*100 + faFitScore(p, k)*0.4 + teamWinPct(k)*12;
        if(!best || score > best.score) best = {k, amt, kind: viaSpace >= viaMle ? 'space' : 'mle', score};
      });
      if(!best) return;
      const years = best.amt >= ask*0.95 ? Math.min(p.age<=27 ? 4 : p.age<=31 ? 3 : 2, 4) : (p.age<=30 ? 2 : 1);   // short "prove it" deals when he took less
      signFreeAgent(p, best.k, Math.round(best.amt/50000)*50000, years);
      if(p.team===best.k){ if(best.kind==='mle') (STATE.mleUsed ||= {})[best.k] = true; done.push({name:p.name, team:best.k, amt:best.amt, ask}); }
    });
  });
  if(done.length) logNews(`Late signings as free agency closed: ${done.slice(0,4).map(d=>`${d.name} (${teamInfo(d.team).abbr}, ${fmtM(d.amt)})`).join(', ')}${done.length>4 ? ` and ${done.length-4} more` : ''}.`);
  STATE.lastLate = done;
  return done;
}
const __cfap13 = window.cpuFreeAgencyPass;
window.cpuFreeAgencyPass = function(){
  if(STATE && STATE.phase==='freeagency' && (!STATE.faMarket || STATE.faMarket.day >= STATE.faMarket.maxDays)) try { lateMarket(); } catch(e){ console.warn('late market', e); }
  return __cfap13.apply(this, arguments);
};

// a two-way converted in the season gets a prorated deal, like any other in-season signing
const __conv13 = window.convertTwoWay;
window.convertTwoWay = function(p){ const was = p && p.two_way; const r = __conv13.apply(this, arguments); if(was && p && !p.two_way && STATE.phase==='regular') p.midSign = {s:STATE.seasonLabel, d:STATE.day||1}; return r; };
