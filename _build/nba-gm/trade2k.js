/* ============================== TRADE VALUE (2K-STYLE) ==============================
   How real front offices (and 2K's trade AI) price a player:
   - Talent is steeply non-linear. A 90 is worth several 80s, and two 76s never add up to an 85.
   - Youth is priced on what he will become: a 21-year-old's value leans on his potential.
   - Age cuts value fast after 30.
   - The contract matters: a good player on a cheap deal (above all a rookie scale deal) is worth
     more, an overpaid one is a burden, an expiring deal is a rental.
   - The team receiving him matters: rebuilders pay for youth and picks and won't pay for vets,
     contenders pay for proven players and need, and every team wants to win the deal it makes.
   Values below are in "trade points" (a 70 overall on a fair deal is about 1). */
const TRADE_K = 6.5;
function effectiveTalent2k(p){
  const k = ovr2k(p), pot = pot2k(p);
  const w = p.age<=21 ? 0.6 : p.age<=23 ? 0.45 : p.age<=24 ? 0.3 : p.age<=26 ? 0.15 : 0;
  return k + Math.max(0, pot-k)*w;
}
function tradeAgeMult(p){ return p.age<=24 ? 1.1 : p.age<=28 ? 1 : p.age<=30 ? 0.85 : p.age<=32 ? 0.65 : p.age<=34 ? 0.42 : 0.25; }
function tradeContractMult(p){
  if(p.two_way) return 0.5;
  const yrs = Math.max(1, p.years_remaining||1);
  const surplus = (estimateFAAsk(p) - Math.max(p.salary,1)) / CBA.CAP; // per season, as a share of the cap
  let m = 1 + clamp(surplus*2.2, -0.55, 0.45) * Math.min(yrs,4)/2.5;
  if(p.rookie_scale && p.age<=24) m += 0.15;            // cheap years, then restricted free agency
  if(yrs<=1 && !p.rookie_scale) m *= 0.85;              // an expiring deal is a rental
  return clamp(m, 0.3, 1.8);
}
function playerTradeValue(p){
  let v = Math.exp((effectiveTalent2k(p)-70)/TRADE_K) * tradeAgeMult(p) * tradeContractMult(p);
  v *= 0.85 + 0.15*experienceConfidence(p);
  v *= scoutingTagValueMult(p);
  if(p.tradeDemand) v *= 0.8;                            // everyone knows the team has to move him
  if(p.injuryWeeks>8) v *= 0.75;
  return Math.max(0.05, v);
}

/* ---------- picks: priced on where the pick projects to land ---------- */
function slotValue(slot){ return 0.5 + 11*Math.exp(-(slot-1)/6); } // No. 1 about 11.5, No. 5 about 6, No. 15 about 1.6, No. 30 about 0.6
function projectedSlots(){
  const key = tradeCacheKey();
  if(TRADE_CACHE.slotsKey===key) return TRADE_CACHE.slots;
  const rows = STATE.teams.map(t=>{
    const g = t.wins+t.losses, ovr = teamOverall(t.key).ovr;
    return {k:t.key, s: (g ? t.wins/g : 0.5)*clamp(g/40,0,0.85) + (ovr/100)*(1-clamp(g/40,0,0.85))};
  }).sort((a,b)=>a.s-b.s);
  const out = {}; rows.forEach((r,i)=>out[r.k] = i+1);
  TRADE_CACHE.slotsKey = key; TRADE_CACHE.slots = out;
  return out;
}
function pickTradeValue(pk){
  const ck = tradeCacheKey();
  if(TRADE_CACHE.pvKey!==ck){ TRADE_CACHE.pvKey = ck; TRADE_CACHE.pv = {}; }
  const mk = pk.id || (pk.year+'-'+pk.round+'-'+pk.from);
  if(TRADE_CACHE.pv[mk]!==undefined) return TRADE_CACHE.pv[mk];
  return (TRADE_CACHE.pv[mk] = pickTradeValueRaw(pk));
}
function pickTradeValueRaw(pk){
  const out = Math.max(0, pk.year-1);
  if(pk.round===2) return 0.35*Math.pow(0.92, out);
  const proj = projectedSlots()[pk.from] || 15.5;
  const reg = Math.min(1, out*0.35);                     // the further out, the more it regresses to an average pick
  const mean = proj*(1-reg) + 15.5*reg;
  // a pick is a lottery ticket: price the spread of where it could land, not just its average,
  // so an unprotected pick a few years out keeps real value (it could be No. 1)
  const sd = 3 + 4*out;
  let tot = 0, wsum = 0;
  for(let s=1; s<=30; s++){
    const w = Math.exp(-((s-mean)**2)/(2*sd*sd));
    let v = slotValue(s);
    if(pk.protection && pk.protection.type==='top' && s<=pk.protection.n) v = 0;   // protected: it stays home
    tot += v*w; wsum += w;
  }
  let v = (tot/wsum) * Math.pow(0.93, out);
  if(pk.cond) v *= 0.8;
  return v;
}

/* ---------- team context (cached per day) ---------- */
let TRADE_CACHE = {};
function tradeCacheKey(){ return `${STATE.seasonYear}-${STATE.phase}-${STATE.day}-${STATE.tradeVersion||0}`; }
function tradeContext(teamKey){
  const key = tradeCacheKey();
  if(TRADE_CACHE.ctxKey!==key){ TRADE_CACHE.ctxKey = key; TRADE_CACHE.ctx = {}; }
  if(!TRADE_CACHE.ctx[teamKey]){ const ro = rosterOf(teamKey); TRADE_CACHE.ctx[teamKey] = {tier: teamIdentity(teamKey).tier, counts: positionCounts(teamKey), sal: teamSalaryTotal(teamKey), size: ro.filter(p=>!p.two_way).length, top3: ro.slice().sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0,3).map(p=>p.uid)}; }
  return TRADE_CACHE.ctx[teamKey];
}
function contextPlayerMult(p, receiver){
  if(!receiver) return 1;
  const c = tradeContext(receiver), k = ovr2k(p);
  let m = 1;
  if(c.tier==='contending' || c.tier==='competitive'){
    if(p.age>=26 && k>=78) m *= c.tier==='contending' ? 1.15 : 1.07; // ready to help now
    if(k<74 && p.age<=23) m *= 0.85;                                   // a project doesn't help a contender
  } else if(c.tier==='rebuilding' || c.tier==='tanking'){
    if(p.age>=29) m *= c.tier==='tanking' ? 0.45 : 0.6;                // no use for a vet
    else if(p.age<=24) m *= 1.2;
  }
  m *= 1 + 0.12*positionNeedScore(c.counts, p.pos);
  return m;
}
function contextPickMult(receiver){
  if(!receiver) return 1;
  const t = tradeContext(receiver).tier;
  return t==='tanking' ? 1.35 : t==='rebuilding' ? 1.25 : t==='contending' ? 0.8 : t==='competitive' ? 0.9 : 1;
}
// Value of a package to the team receiving it. Stacking pieces has diminishing returns: the second
// asset counts 75%, the third 55%, and so on, so quantity never buys quality.
function sideValue(players, picks, receiver, giving){
  // a team giving up its own first-round picks holds them dear whatever its timeline (and more so
  // on harder difficulty); a team receiving picks values them by where it is
  const pickMult = pk => giving
    ? Math.max(1, contextPickMult(receiver)) * (pk.from===receiver && pk.round===1 ? (pk.year - STATE.seasonYear <= 1 && ['rebuilding','tanking'].includes(tradeContext(receiver).tier) ? 1.6 : 1.25) : 1) * (typeof gameDiff==='function' ? gameDiff().pickPremium : 1.2)
    : contextPickMult(receiver);
  const vals = [...(players||[]).map(p=>playerTradeValue(p)*contextPlayerMult(p, receiver)),
                ...(picks||[]).map(pk=>pickTradeValue(pk)*pickMult(pk))].sort((a,b)=>b-a);
  const w = [1, 0.75, 0.55, 0.4, 0.3];
  return vals.reduce((s,v,i)=>s + v*(w[i]===undefined ? 0.25 : w[i]), 0);
}
// A CPU team's read on a deal: what it gets over what it gives, both valued through its own
// situation. It needs to come out ahead (CPU_TRADE_ACCEPT_MIN), and pays for extra roster spots.
function cpuDealRatio(cpu, cpuGetsP, cpuGetsK, cpuGivesP, cpuGivesK){
  const gets = sideValue(cpuGetsP, cpuGetsK, cpu);
  let gives = sideValue(cpuGivesP, cpuGivesK, cpu, true);
  // giving up one of its three best players costs more: teams don't move stars for value alone
  const top3 = tradeContext(cpu).top3;
  if((cpuGivesP||[]).some(p=>top3.includes(p.uid))) gives *= (typeof gameDiff==='function' ? gameDiff().starPremium : 1.15);
  const extra = Math.max(0, tradeContext(cpu).size - (cpuGivesP||[]).length + (cpuGetsP||[]).length - 15);
  const net = gets - extra*0.6;
  return gives>0.05 ? net/gives : (net>0.05 ? 2 : 1);
}

/* ---------- who a CPU team won't move ----------
   Its two most valuable players, any young high-ceiling prospect on a team that isn't contending,
   and anyone it signed in free agency until mid-December (the real NBA rule). A public trade
   demand overrides all of it. */
function recentlySigned(p){
  if(p.signedFA==null) return false;
  if(p.signedFA > STATE.seasonYear) return true;                        // signed this offseason, season not started
  return p.signedFA===STATE.seasonYear && STATE.phase==='regular' && STATE.day<55;
}
function isTeamCornerstone(p, teamKey){
  if(p.tradeDemand) return false;
  const roster = rosterOf(teamKey);
  if(roster.length<2) return false;
  const top2 = roster.slice().sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0,2).map(x=>x.uid);
  if(top2.includes(p.uid)) return true;
  const tier = tradeContext(teamKey).tier;
  return p.age<=23 && pot2k(p)>=86 && tier!=='contending';
}
function tradeablePoolFor(teamKey){
  return rosterOf(teamKey).filter(p=>!recentlySigned(p) && p.tradeStatus!=='untouchable' && !isTeamCornerstone(p, teamKey))
    .sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0,7);
}

/* ============================== TRADE FINDER ==============================
   Works like 2K's: for every team it looks for a package that team would actually say yes to
   (it has to win the deal by its own read), that is legal under the cap and apron rules, and
   that makes sense for where it is (a rebuilder won't take on vets, a contender won't sell its
   rotation for picks). Deals are ranked by how good they are for you, but the CPU always comes
   out a little ahead, the way real trades work. */
// 2023 CBA salary matching (see tradeLegality): under the cap after the trade, anything goes;
// below the 1st apron, 200%+$250K / +$7.5M / 125%+$250K bands (scaled to the cap); at or above
// the 1st apron, no more than 100% back; at or above the 2nd apron, no combining salaries.
function salaryMatchReasons(sal, outgoing, incoming){
  const out = outgoing.filter(p=>!p.two_way), inc = incoming.filter(p=>!p.two_way);
  const outSum = sum(out, p=>p.salary), inSum = sum(inc, p=>p.salary), projected = sal - outSum + inSum;
  const scale = CBA.CAP/140588000, T1 = 7500000*scale, T2 = 29000000*scale, PAD = 250000, reasons = [];
  if(!(projected <= CBA.CAP || inSum <= outSum)){
    if(projected < CBA.APRON1){
      const allowed = outSum<=T1 ? outSum*2+PAD : outSum<=T2 ? outSum+T1 : outSum*1.25+PAD;
      if(inSum > allowed) reasons.push(`Salary matching: sending out ${fmtM(outSum)} allows taking back up to ${fmtM(allowed)}, not ${fmtM(inSum)}.`);
    } else reasons.push(`Over the 1st apron after this trade (${fmtM(projected)}), so the team can't take back more salary than it sends out (${fmtM(outSum)} out, ${fmtM(inSum)} in).`);
  }
  if(projected >= CBA.APRON2 && out.length>1 && inSum > Math.max(...out.map(p=>p.salary))) reasons.push("2nd-apron teams can't combine two or more salaries to bring back a bigger one.");
  return reasons;
}
function legalCached(sal, outgoing, incoming){ return salaryMatchReasons(sal, outgoing, incoming).length===0; }
function findTrades(offerUids, offerPickIds, needFilter){
  const teamA = STATE.userTeam, teamAObj = STATE.teams.find(t=>t.key===teamA);
  let offerPlayers = rosterOf(teamA).filter(p=>(offerUids||[]).includes(p.uid));
  let offerPicks = teamAObj.picks.filter(pk=>(offerPickIds||[]).includes(pk.id));
  const picked = offerPlayers.length + offerPicks.length > 0;
  if(!picked){
    offerPlayers = rosterOf(teamA).filter(p=>p.tradeStatus!=='untouchable' && !recentlySigned(p));
    offerPicks = teamAObj.picks.slice();
  }
  offerPlayers = offerPlayers.filter(p=>!recentlySigned(p)).sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0,8);
  offerPicks = offerPicks.slice().sort((a,b)=>pickTradeValue(b)-pickTradeValue(a)).slice(0,4);
  const offerAssets = [...offerPlayers.map(p=>({type:'player',item:p})), ...offerPicks.map(pk=>({type:'pick',item:pk}))];
  if(!offerAssets.length) return [];
  // when you picked what to offer, every deal has to include all of it (plus up to one more piece)
  const must = picked ? offerAssets.slice() : [];
  const extras = picked ? [...rosterOf(teamA).filter(p=>!must.some(a=>a.item===p) && p.tradeStatus!=='untouchable' && !recentlySigned(p))
      .sort((a,b)=>playerTradeValue(a)-playerTradeValue(b)).slice(0,6).map(p=>({type:'player',item:p})),
      ...teamAObj.picks.filter(pk=>!must.some(a=>a.item===pk)).slice(0,3).map(pk=>({type:'pick',item:pk}))] : [];
  const offerCombos = picked ? [must, ...extras.map(e=>[...must, e])] : assetCombos(offerAssets, 2);
  const salA = teamSalaryTotal(teamA);
  const results = [], fallbacks = [];
  TEAMS.filter(t=>t.key!==teamA).forEach(t=>{
    const teamB = t.key, teamBObj = STATE.teams.find(x=>x.key===teamB), ctxB = tradeContext(teamB);
    let incomingPlayers = tradeablePoolFor(teamB);
    let incomingPicks = tradeablePicks(teamBObj).sort((a,b)=>pickTradeValue(b)-pickTradeValue(a)).slice(0, needFilter==='picks' ? 5 : 3);
    if(needFilter==='picks') incomingPlayers = [];
    else if(needFilter && needFilter!=='any'){ incomingPlayers = incomingPlayers.filter(p=>p.pos===needFilter); incomingPicks = []; }
    const incomingAssets = [...incomingPlayers.map(p=>({type:'player',item:p})), ...incomingPicks.map(pk=>({type:'pick',item:pk}))];
    if(!incomingAssets.length) return;
    const incomingCombos = assetCombos(incomingAssets, 2);
    let best = null, worse = null;
    offerCombos.forEach(giveCombo=>{
      const giveP = giveCombo.filter(a=>a.type==='player').map(a=>a.item), giveK = giveCombo.filter(a=>a.type==='pick').map(a=>a.item);
      incomingCombos.forEach(getCombo=>{
        const getP = getCombo.filter(a=>a.type==='player').map(a=>a.item), getK = getCombo.filter(a=>a.type==='pick').map(a=>a.item);
        if(needFilter!=='picks' && getP.length===0) return;
        if(!legalCached(salA, giveP, getP) || !legalCached(ctxB.sal, getP, giveP)) return;
        const cpuRatio = cpuDealRatio(teamB, giveP, giveK, getP, getK);
        if(cpuRatio < CPU_TRADE_ACCEPT_MIN) return;           // they say no
        const youGet = sideValue(getP, getK, teamA), youGive = sideValue(giveP, giveK, teamA);
        const userRatio = youGive>0.05 ? youGet/youGive : 2;
        if(userRatio < 0.8){                                   // not in your favor: keep the closest one as a fallback
          if(userRatio >= 0.45 && (!worse || userRatio > worse.gradeA.ratio)) worse = {teamB, giveP, giveK, getP, getK, valueA:youGive, valueB:youGet, overpay:true,
            gradeA:{ratio:userRatio, label:tradeGradeLabel(userRatio)}, gradeB:{ratio:cpuRatio, label:tradeGradeLabel(cpuRatio)}, score:userRatio-1};
          return;
        }
        const score = userRatio - Math.max(0, cpuRatio-1.6)*0.2;
        if(!best || score>best.score){
          best = {teamB, giveP, giveK, getP, getK, valueA:youGive, valueB:youGet,
            gradeA:{ratio:userRatio, label:tradeGradeLabel(userRatio)}, gradeB:{ratio:cpuRatio, label:tradeGradeLabel(cpuRatio)}, score};
        }
      });
    });
    if(best) results.push(best); else if(worse) fallbacks.push(worse);
  });
  results.sort((a,b)=>b.score-a.score);
  fallbacks.sort((a,b)=>b.score-a.score);
  return [...results.slice(0,13), ...fallbacks.slice(0, results.length ? 2 : 4)].slice(0, 15);
}
