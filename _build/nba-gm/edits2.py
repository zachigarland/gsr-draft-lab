# Second round of edits: real pick ledger, 2K ratings and progression, dead money, options,
# saved cap figures, salary raises. Exec'd inside build_gm.py (uses doc, rep, cut, HERE).

# ---------- pick ledger ----------
cut("/* ============================== REAL DRAFT-PICK OWNERSHIP", "// who (if anyone) holds originalTeam's round-R pick",
    (HERE / "ledger.js").read_text() + "const PICK_SWAPS = []; // two-team swaps now live in LEDGER_OPS\n")
rep("""      const pk = {id:uid(), year:relativeYear, round, from:t.key};
      if(res.protection) pk.protection = res.protection;
      if(res.note) pk.note = res.note;""",
    """      const pk = {id:uid(), year:relativeYear, round, from:t.key};
      if(res.protection) pk.protection = res.protection;
      if(res.note) pk.note = res.note;
      if(round===1 && (LEDGER_OPS[yearAbs]||[]).some(op=>(op.swap||op.rank||[]).includes(t.key) || (op.lacPhi && ['LAC','BOS','PHI'].includes(t.key)))){
        pk.cond = true; pk.note = (pk.note?pk.note+'. ':'') + 'Conditional: a swap or "most favorable of" deal settles it on draft night';
      }""")
rep("""  const prot = pk.protection ? ` <span class="badge" title="${pk.note||'Protected'}" style="color:var(--gm-tax);border-color:var(--gm-tax)">PROTECTED</span>` : '';
  return `${year} Round ${pk.round}${via}${prot}`;""",
    """  const prot = pk.protection ? ` <span class="badge" title="${pk.note||'Protected'}" style="color:var(--gm-tax);border-color:var(--gm-tax)">${pk.protection.type==='range' ? (30+pk.protection.lo)+'-'+(30+pk.protection.hi) : pk.round===2 ? '31-'+(30+pk.protection.n) : 'TOP '+pk.protection.n} PROT.</span>` : '';
  const cond = pk.cond ? ` <span class="badge" title="${esc(pk.note||'')}">COND.</span>` : '';
  return `${year} Round ${pk.round}${via}${prot}${cond}`;""")

# ---------- 2K ratings: display layer ----------
rep("""function ratingClass(v){
  if(v>=95) return "rt-elite"; if(v>=88) return "rt-90"; if(v>=78) return "rt-80"; if(v>=68) return "rt-70";
  if(v>=58) return "rt-60"; if(v>=48) return "rt-50"; return "rt-40";
}""", """// colors on the 2K-style scale shown on screen (see map2k)
function ratingClass(v){
  if(v>=95) return "rt-elite"; if(v>=90) return "rt-90"; if(v>=80) return "rt-80"; if(v>=72) return "rt-70";
  if(v>=64) return "rt-60"; if(v>=55) return "rt-50"; return "rt-40";
}""")
rep("<th>Player</th><th>Pos</th><th>Age</th><th>OVR</th><th>3PT</th>", "<th>Player</th><th>Pos</th><th>Age</th><th>OVR</th><th>POT</th><th>3PT</th>")
rep("""    <td>${ratingSpan(p.ovr)}</td>
    <td>${ratingSpan(p.three)}</td>""", """    <td>${ratingSpan(p.ovr)}</td><td class="muted mono" title="Potential">${pot2k(p)}</td>
    <td>${ratingSpan(p.three)}</td>""")
rep("""<td class="center">${p.rookie_scale?'<span class="badge">RC</span>':''} ${p.years_remaining}yr</td>""",
    """<td class="center">${p.rookie_scale?'<span class="badge">RC</span>':''} ${p.years_remaining}yr${(p.options||[]).some(o=>o.y>=1&&o.y<p.years_remaining)?` <span class="badge" title="${optionText(p)}">${(p.options||[]).find(o=>o.y>=1&&o.y<p.years_remaining).t==='t'?'TO':'PO'}</span>`:''}</td>""")
doc = re.sub(r"ratingSpan\(p\.(three|finish|pass_|reb_def|perim_d|int_d)\)", r"ratingSpan(map2k('\1',p.\1))", doc)
doc = doc.replace("ratingSpan(p.ovr)", "ratingSpan(ovr2k(p))")
doc = doc.replace("('OVR '+top.ovr)", "('OVR '+ovr2k(top))")
doc = doc.replace("OVR ${p.ovr}", "OVR ${ovr2k(p)}")
m = re.search(r"  const ratingGroups = \[\n(.*?)\n  \];", doc, re.S); assert m
groups = re.sub(r"\['([^']+)',p\.(\w+)\]", r"['\1',map2k('\2',p.\2)]", m.group(1))
doc = doc[:m.start(1)] + groups + doc[m.end(1):]
# profile: potential, options and rating history
rep("""        ${!p.retired ? `<p>Salary: <b>${fmtM(p.salary)}</b> · ${p.years_remaining} yr(s) remaining ${p.rookie_scale?'· Rookie Scale':''}""",
    """        ${!p.retired ? `<p class="small">Potential: <b>${pot2k(p)}</b> <span class="badge">${potGrade(pot2k(p))}</span>${(p.ovrHist||[]).length>1?` <span class="muted"> · Rating history: ${(p.ovrHist||[]).slice(-6).map(h=>h.v).join(' → ')}</span>`:''}</p>` : ''}
        ${!p.retired ? `<p>Salary: <b>${fmtM(p.salary)}</b> · ${p.years_remaining} yr(s) remaining ${optionText(p)?'· '+optionText(p)+' ':''}${p.rookie_scale?'· Rookie Scale':''}""")

# ---------- progression module, dead money, options, saved cap ----------
rep("""  return clamp(chance, 0, 0.97);
}
</script>""", """  return clamp(chance, 0, 0.97);
}
""" + (HERE / "gm2k.js").read_text() + "\n</script>")
rep("""  games.forEach(g=>{ const sim = simulateGame(g.home,g.away); recordResult(g,sim); dayResults.push({g,sim}); });
  tickInjuries();""", """  games.forEach(g=>{ const sim = simulateGame(g.home,g.away); recordResult(g,sim); dayResults.push({g,sim}); });
  maybeInSeasonProgression();
  tickInjuries();""")
rep("""function rolloverToNextSeason(){
  STATE.players.forEach(p=>{""", """function rolloverToNextSeason(){
  const progBefore = {}; STATE.players.forEach(p=>{ if(!p.retired) progBefore[p.uid] = p.ovr; });
  STATE.players.forEach(p=>{""")
rep("""    if(p.team){
      p.years_remaining = Math.max(0, p.years_remaining-1);""", """    if(p.team){
      // contracts step up each season (rookie scale about 8%, veteran deals about 3%), matching the cap sheet projection
      if(p.years_remaining>1 && !p.two_way){
        const next = projectedSalary(p,1);
        if(p.ladderR && p.ladderSal===p.salary){ const r0 = p.ladderR[0]; p.ladderR = p.ladderR.slice(1).map(r=>r/r0); p.ladderSal = next; if(!p.ladderR.length) delete p.ladderR; }
        p.salary = next;
      }
      p.options = (p.options||[]).map(o=>({y:o.y-1, t:o.t})).filter(o=>o.y>=1);
      p.years_remaining = Math.max(0, p.years_remaining-1);""")
rep("""  const newlyRetired = STATE.players.filter(p=>p.retired);""", """  logProgression('offseason', 'Offseason progression', progBefore);
  rollDeadMoney();
  STATE.progDone = [];
  const newlyRetired = STATE.players.filter(p=>p.retired);""")
rep("""  CBA.BAE = Math.round(CBA.BAE*CBA.CAP_GROWTH);
  STATE.seasonYear += 1;""", """  CBA.BAE = Math.round(CBA.BAE*CBA.CAP_GROWTH);
  snapshotCBA();
  STATE.seasonYear += 1;""")
rep("""  return sum(rosterOf(teamKey).filter(p=>!p.two_way), p=>p.salary);""",
    """  return sum(rosterOf(teamKey).filter(p=>!p.two_way), p=>p.salary) + deadMoneyFor(teamKey, 0);""")
rep("""    const total = sum(held, p=>projectedSalary(p,y));""", """    const total = sum(held, p=>projectedSalary(p,y)) + deadMoneyFor(teamKey, y);""")
rep("""function saveGame(){
  try{""", """let SAVE_TIMER = null;
// saving the whole league is slow once a save gets big, so saves are batched: the real save
// happens a moment after the last change (and right away if the page is closed)
function saveGame(){ clearTimeout(SAVE_TIMER); SAVE_TIMER = setTimeout(saveGameNow, 250); }
function saveGameNow(){
  clearTimeout(SAVE_TIMER);
  snapshotCBA();
  try{""")
rep("""  if(!STATE.awardsHistory) STATE.awardsHistory = [];""", """  restoreCBA();
  if(!STATE.deadMoney) STATE.deadMoney = [];
  if(!STATE.progLog) STATE.progLog = [];
  if(!STATE.awardsHistory) STATE.awardsHistory = [];""")
rep("""function newGame(userTeamKey){
  const players = PLAYERS_SEED.map(p=>freshPlayer(p));""", """function newGame(userTeamKey){
  Object.assign(CBA, JSON.parse(JSON.stringify(CBA_BASE)));
  const players = PLAYERS_SEED.map(p=>freshPlayer(JSON.parse(JSON.stringify(p))));""")
rep("""  STATE.gmSeat.expectedWins = expectedWinsFor(userTeamKey);
  STATE.ownerMandate = issueOwnerMandate();
  buildSchedule();""", """  STATE.deadMoney = DEAD_MONEY_SEED.map(d=>({team:d.team, name:d.name, amounts:Array(d.years).fill(d.amount)}));
  STATE.progLog = []; STATE.progDone = [];
  snapshotCBA();
  STATE.gmSeat.expectedWins = seatExpected(userTeamKey);
  STATE.ownerMandate = issueOwnerMandate();
  buildSchedule();""")
# waiving now leaves dead money on the books
rep("""  p.lastTeam = p.team;
  p.team = null;
  p.salary = 0;
  if(stretch){""", """  const fromTeam = p._waivedFrom || p.team, yrs = Math.max(1, p.years_remaining||1), owed = remaining*yrs*(buyoutPct/100);
  if(stretch){ const n = 2*yrs+1; addDeadMoney(fromTeam, p.name, Array(n).fill(Math.round(owed/n))); }
  else addDeadMoney(fromTeam, p.name, Array(yrs).fill(Math.round(owed/yrs)));
  p.lastTeam = p.team;
  p.team = null;
  p.salary = 0;
  p.years_remaining = 0;
  if(stretch){""")
rep("""    logNews(`${p.name} is waived and stretched: ${fmtM(paid)} spread over ${years} seasons.`);""",
    """    logNews(`${p.name} is waived and stretched: ${fmtM(owed)} owed, spread over ${2*yrs+1} seasons as dead money.`);""")
rep("""    logNews(`${p.name} is waived and bought out for ${fmtM(paid)} (cash savings this year: ${fmtM(savings)}).`);""",
    """    logNews(`${p.name} is waived. His ${fmtM(owed)} stays on the cap as dead money.`);""")
rep("""function beginFreeAgency(){
""", """function beginFreeAgency(){
  STATE.mleUsed = {};
  decideOptions();
""")
rep("""      </tr>`).join('')}</tbody>
    </table>
    </div>
  </div>`;
}
</script>
<script>
/* ---------- TRADE MACHINE ---------- */""", """      </tr>`).join('')}</tbody>
    </table>
    </div>
  </div>
  ${renderDeadMoneyCard(VIEWTEAM)}`;
}
</script>
<script>
/* ---------- TRADE MACHINE ---------- */""")
rep("""const stretch = confirm(`Waive ${p.name}? Click OK to STRETCH the remaining salary over future seasons, or Cancel to pay it out this year.`);""",
    """const stretch = confirm(`Waive ${p.name}? His remaining money stays on your cap as dead money. OK stretches it over ${2*Math.max(1,p.years_remaining||1)+1} seasons. Cancel keeps it on the normal schedule.`);""")

# ---------- progression page ----------
rep("""      ${navItem('news','News Feed')}""", """      ${navItem('progression','Progression')}
      ${navItem('news','News Feed')}""")
rep("""    case 'news': return renderNews();
    case 'about': return renderAbout();""", """    case 'news': return renderNews();
    case 'progression': return renderProgression();
    case 'about': return renderAbout();""")
rep("""  const backBtn = document.getElementById('btnBackFromProfile');""", """  const progPick = document.getElementById('progPick'); if(progPick) progPick.onchange = e=>{ PROG_VIEW = +e.target.value; render(); };
  const backBtn = document.getElementById('btnBackFromProfile');""")

# ---------- rosters never drop below 14 ----------
rep("""    // the real NBA requires at least 12 active players regardless of cap room — a cap-strapped""",
    """    if(!isHuman(tk)) fillRoster(tk);
    // the real NBA requires at least 12 active players regardless of cap room — a cap-strapped""")
rep("""  STATE.gmSeat.expectedWins = expectedWinsFor(STATE.userTeam);
  STATE.ownerMandate = issueOwnerMandate();
  buildSchedule();
  STATE.phase = "regular";""", """  fillAllRosters();
  STATE.gmSeat.expectedWins = seatExpected(STATE.userTeam);
  STATE.ownerMandate = issueOwnerMandate();
  buildSchedule();
  STATE.phase = "regular";""")

# ---------- offseason progression driven on the 2K scale ----------
rep("""  if(growth>0){
    const ovrTarget = clamp(p.potential + randInt(-4,2), 25, 99);
    p.ovr = clamp(Math.round(p.ovr + (ovrTarget-p.ovr)*growth), 25, 99);
  } else {
    p.ovr = clamp(p.ovr + skillAgeDelta(p.age), 25, 99);
  }
  p.age += 1;""", """  // overall follows the 2K-scale age curve (see offseasonOvrChange); skill ratings are re-anchored
  // so they move with it, keeping box scores in line with the new rating
  const before = p.ovr, skillMean = SKILL_ATTRS.reduce((s,k)=>s+p[k],0)/SKILL_ATTRS.length;
  const dOvr = offseasonOvrChange(Object.assign({}, p, {ovr:before, _dev:devLevel}));
  p.ovr = clamp(before + dOvr, 25, 99);
  const shift = Math.round((dOvr) - (SKILL_ATTRS.reduce((s,k)=>s+p[k],0)/SKILL_ATTRS.length - skillMean0));
  if(shift) SKILL_ATTRS.forEach(k=>{ p[k] = clamp(p[k] + shift, 25, 99); });
  p.age += 1;""")
rep("""function progressPlayer(p, devLevel){
  if(p.potential===undefined) p.potential = estimatePotential(p);""", """function progressPlayer(p, devLevel){
  if(p.potential===undefined) p.potential = estimatePotential(p);
  const skillMean0 = SKILL_ATTRS.reduce((s,k)=>s+p[k],0)/SKILL_ATTRS.length;""")

rep("""  logProgression('offseason', 'Offseason progression', progBefore);""", """  normalizeLeague();
  logProgression('offseason', 'Offseason progression', progBefore);""")
rep("""  STATE.progLog = []; STATE.progDone = [];
  snapshotCBA();""", """  STATE.progLog = []; STATE.progDone = [];
  STATE.leagueBase = leagueSnapshot();
  snapshotCBA();""")
rep("""  if(!STATE.progLog) STATE.progLog = [];""", """  if(!STATE.progLog) STATE.progLog = [];
  if(!STATE.leagueBase) STATE.leagueBase = leagueSnapshot();""")
rep("""  cpuOfferTradeToUserTick();
  saveGame();
  return dayResults;""", """  cpuOfferTradeToUserTick();
  saveSoon();
  return dayResults;""")

rep("""  STATE.freeAgents = freeAgentPool().sort((a,b)=>b.ovr-a.ovr);
  logNews(`Free agency has opened. ${STATE.freeAgents.length} players are on the market.`);""",
    """  STATE.freeAgents = []; // was a full copy of every free agent in the save; the pool is always read live
  logNews(`Free agency has opened. ${freeAgentPool().length} players are on the market.`);""")
rep("""  p.team = teamKey; p.salary = salary; p.years_remaining = years; p.yos += 0;""",
    """  p.team = teamKey; p.salary = salary; p.years_remaining = years; p.yos += 0; p.faSeasons = 0; p.two_way = false; p.options = [];""")
rep("""  const newlyRetired = STATE.players.filter(p=>p.retired);
  STATE.retiredPlayers.push(...newlyRetired);""", """  cullFreeAgents();
  const newlyRetired = STATE.players.filter(p=>p.retired);
  // only real careers go in the record books (keeps saves small)
  STATE.retiredPlayers.push(...newlyRetired.filter(p=>p.hof || careerGames(p)>=150));""")

rep("""function estimateFAAsk(p){
  const base = 1500000 + Math.pow(p.ovr/99, 4)*45000000;
  return Math.round(base/50000)*50000;""", """function estimateFAAsk(p){
  const yos = p.yos||0, maxShare = yos>=10 ? 0.35 : yos>=7 ? 0.30 : 0.25;
  let share = Math.min(faAskShare(ovr2k(p)), maxShare);
  // stars keep getting paid into their mid-30s (LeBron, Durant, Curry); role players don't
  // real 31-33 year olds earn about 25% more than a steep discount gives (Basketball Reference 2026-27 contracts)
  const star = ovr2k(p) >= 85, aged = p.age>=35 ? (star ? 0.88 : 0.76) : p.age>=33 ? (star ? 0.95 : 0.88) : p.age>=31 ? (star ? 1 : 0.96) : 1;
  share *= aged;
  const base = Math.max(minSalary(yos), share*CBA.CAP);
  return Math.round(base/50000)*50000;""")
rep("""  return CBA.MIN_SCALE[y] || CBA.MIN_SCALE[10];""", """  return Math.round((CBA.MIN_SCALE[y] || CBA.MIN_SCALE[10]) * (typeof CBA_BASE!=='undefined' ? capRatio() : 1));""")

rep("""  const p1 = 13600000, p30 = 2450000;""", """  const r = typeof CBA_BASE!=='undefined' ? capRatio() : 1;
  const p1 = 14750000*r, p30 = 2600000*r; // 2026-27 No. 1 pick scale (AJ Dybantsa) and No. 30""")

# ---------- CPU teams don't trade conditional picks (the ledger settles those on draft night) ----------
n0 = doc.count(".picks.sort((a,b)=>pickTradeValue(b)-pickTradeValue(a))")
assert n0 == 4, n0
doc = re.sub(r"(\w+)\.picks\.sort\(\(a,b\)=>pickTradeValue\(b\)-pickTradeValue\(a\)\)", r"tradeablePicks(\1).sort((a,b)=>pickTradeValue(b)-pickTradeValue(a))", doc)
rep("  const extraPick = cpuObj.picks.filter(pk=>!giveK.some(g=>g.id===pk.id))", "  const extraPick = tradeablePicks(cpuObj).filter(pk=>!giveK.some(g=>g.id===pk.id))")
rep("function freeAgentPool(){", "function isCondPick(pk){ return !!(pk.cond || /Conditional/.test(pk.note||'')); }\nfunction tradeablePicks(teamObj){ return (teamObj.picks||[]).filter(pk=>!isCondPick(pk)); }\nfunction freeAgentPool(){")

# ---------- 2K-style trade value and trade finder (trade2k.js) ----------
for name in ["playerTradeValue(p)", "pickTradeValue(pk)", "sideValue(players, picks)", "isTeamCornerstone(p, teamKey)", "tradeablePoolFor(teamKey)", "findTrades(offerUids, offerPickIds, needFilter)"]:
    fn = name.split("(")[0]
    rep("function " + name + "{", "function " + fn + "_old(" + name.split("(",1)[1] + "{")
rep("const CPU_TRADE_ACCEPT_MIN = 0.95;", "const CPU_TRADE_ACCEPT_MIN = 1.05; // the CPU has to come out ahead by its own read, like 2K's trade AI")
rep("""  const valueA = sideValue(giveA, picksA), valueB = sideValue(giveB, picksB);
  const gradeA = gradeForSide(valueB, valueA); // what teamA receives vs gives
  const gradeB = gradeForSide(valueA, valueB); // what teamB (CPU) receives vs gives""",
    """  const valueA = sideValue(giveA, picksA, teamA), valueB = sideValue(giveB, picksB, teamA);
  const gradeA = gradeForSide(valueB, valueA); // what you receive vs give, valued for your team
  const cpuR = cpuDealRatio(teamB, giveA, picksA, giveB, picksB); // the CPU's own read
  const gradeB = {ratio:cpuR, label:tradeGradeLabel(cpuR)};""")
rep("""  const valueA = sideValue(giveA, picksA), valueB = sideValue(giveB, picksB);
  const gap = CPU_TRADE_ACCEPT_MIN * valueB - valueA;""", """  const valueA = sideValue(giveA, picksA, teamB), valueB = sideValue(giveB, picksB, teamB);
  const gap = CPU_TRADE_ACCEPT_MIN * valueB - valueA;""")
rep("""      const valueA = sideValue(giveP, giveK), valueB = sideValue(getP, getK);
      const gradeA = gradeForSide(valueB, valueA), gradeB = gradeForSide(valueA, valueB);""",
    """      const gradeA = {ratio: cpuDealRatio(teamA, getP, getK, giveP, giveK)}, gradeB = {ratio: cpuDealRatio(teamB, giveP, giveK, getP, getK)};""")
rep("""      const valueCpuGives = sideValue(giveP, giveK), valueCpuGets = sideValue(getP, getK);
      const gradeCpu = gradeForSide(valueCpuGets, valueCpuGives); // strictly the CPU's own perspective""",
    """      const cpuR = cpuDealRatio(cpuTeam, getP, getK, giveP, giveK);
      const gradeCpu = {ratio:cpuR, label:tradeGradeLabel(cpuR)}; // strictly the CPU's own perspective""")
rep("""  const baseValueGive = sideValue(giveP, giveK), baseValueGet = sideValue(getP, getK);
  const baseGrade = gradeForSide(baseValueGet, baseValueGive);""", """  const baseValueGive = sideValue(giveP, giveK, record.cpuTeam), baseValueGet = sideValue(getP, getK, record.cpuTeam);
  const baseGrade = gradeForSide(baseValueGet, baseValueGive);""")
rep("""    const grade = gradeForSide(sideValue(newGetP, newGetK), sideValue(newGiveP, newGiveK));""",
    """    const grade = gradeForSide(sideValue(newGetP, newGetK, record.cpuTeam), sideValue(newGiveP, newGiveK, record.cpuTeam));""")
rep("""    const valueGive = sideValue(giveP, giveK), valueGet = sideValue(getP, getK);
    const gradeYou = gradeForSide(valueGive, valueGet);""", """    const valueGive = sideValue(giveP, giveK, STATE.userTeam), valueGet = sideValue(getP, getK, STATE.userTeam);
    const gradeYou = gradeForSide(valueGive, valueGet);""")
rep("""      const locked = side==='giveB' && !p.tradeDemand && (p.tradeStatus==='untouchable' || isTeamCornerstone(p, teamKey));""",
    """      const locked = recentlySigned(p) || (side==='giveB' && !p.tradeDemand && (p.tradeStatus==='untouchable' || isTeamCornerstone(p, teamKey)));""")
rep("""  p.team = teamKey; p.salary = salary; p.years_remaining = years; p.yos += 0; p.faSeasons = 0;""",
    """  p.signedFA = STATE.seasonYear + ((STATE.phase==='freeagency'||STATE.phase==='resigning') ? 1 : 0); // can't be traded until mid-December
  p.team = teamKey; p.salary = salary; p.years_remaining = years; p.yos += 0; p.faSeasons = 0;""")
rep("""  const resetMorale = p=>{ p.morale = 70; p.tradeDemand = false; p.lowMoraleStreak = 0; };""",
    """  STATE.tradeVersion = (STATE.tradeVersion||0) + 1; // rosters changed: refresh cached team context
  const resetMorale = p=>{ p.morale = 70; p.tradeDemand = false; p.lowMoraleStreak = 0; };""")
rep("""  return clamp(chance, 0, 0.97);
}
""", """  return clamp(chance, 0, 0.97);
}
""" + (HERE / "trade2k.js").read_text() + "\n")
rep("""      if(gradeA.ratio < CPU_TRADE_ACCEPT_MIN || gradeB.ratio < CPU_TRADE_ACCEPT_MIN) return;
      candidates.push({giveP, giveK, getP, getK});""", """      // two CPU teams can both come out ahead because each values the deal through its own situation
      if(gradeA.ratio < 0.93 || gradeB.ratio < 0.93) return;
      candidates.push({giveP, giveK, getP, getK});""")
rep("""  const tradeablePool = (teamKey)=>rosterOf(teamKey).sort((a,b)=>playerTradeValue(b)-playerTradeValue(a))
    .filter((p,i)=> p.tradeDemand || (i>0 && p.tradeStatus!=='untouchable')).slice(0,6);""", """  const tradeablePool = (teamKey)=>tradeablePoolFor(teamKey).slice(0,6); // same protections as everywhere else""")
rep("""  const baseChance = 0.02 + progress*0.06;
  const attempts = isDeadlineDay ? 5 : (Math.random()<baseChance ? 1 : 0);""", """  const baseChance = 0.05 + progress*0.12;
  const attempts = isDeadlineDay ? 18 : (Math.random()<baseChance ? 3 : 0);""")
rep("""    <p class="muted small">Pick what you're willing to trade away (or leave everything unchecked to search your whole roster), choose what you need, and the front office scans the league for realistic trades the other side would actually accept.</p>""",
    """    <p class="muted small">Pick what you're willing to trade away (or leave everything unchecked to search your whole roster) and what you're looking for. Every result is a deal that team would actually take: it has to come out ahead by its own read, so expect to pay a little more than even. Teams won't move their two best players or a young high-ceiling prospect (unless they're contending), nobody signed in free agency can be traded until mid-December, rebuilding teams want youth and picks, contenders want players who help now, and two average players never add up to one good one. Your grade is the deal valued for your team.</p>""")
rep("    <p>Draft classes for 2027-2031", """    <p><b>Trades.</b> Trade value works like 2K's: talent is steeply non-linear (one 90 is worth far more than two 80s), young players are priced on their potential, value drops fast after 30, and contracts matter (cheap rookie deals add value, overpays and expiring deals cut it). Each team values a deal through its own situation and needs to win it to say yes. Extra pieces in a package count less and less. Teams protect their two best players and young high-ceiling prospects, and CPU teams won't trade conditional picks.</p>
    <p>Draft classes for 2027-2031""") if "    <p>Draft classes for 2027-2031" in doc else None
# potential on the 2K scale: about 1.25 points of growth left per year before 27, a little spread
rep("""  return clamp(ovr + Math.round(room*1.8) + randInt(-4,10), ovr, 99); // right-tailed: most gain modestly, a few break out""",
    """  if(typeof map2k==='function'){ const k = map2k('ovr', ovr), gain = Math.max(0, room*1.25 + randInt(-2,4)); return clamp(Math.round(inv2k('ovr', Math.min(99, k+gain))), ovr, 99); }
  return clamp(ovr + Math.round(room*1.8) + randInt(-4,10), ovr, 99); // right-tailed: most gain modestly, a few break out""")
# per-player tendencies fit to real 2026-27 per-36 (usg = shot volume, astR, rebR); league defaults otherwise
rep("""    const fga36 = 7 + (off/99)*15;""", """    const usg = p.usg ?? 0.71;
    const fga36 = (7 + (off/99)*15)*usg;""")
rep("""    const fta36 = 1.5 + (p.ft/99)*4 + (p.finish/99)*3.5;""", """    const fta36 = (1.5 + (p.ft/99)*4 + (p.finish/99)*3.5)*usg;""")
rep("""    const reb36 = (p.reb_off*0.4 + p.reb_def*0.6)/10;
    const ast36 = p.pass_/9;""", """    const reb36 = (p.reb_off*0.4 + p.reb_def*0.6)/10*(p.rebR ?? 1);
    const ast36 = p.pass_/9*(p.astR ?? 0.55);""")
rep("""    const tov36 = clamp(1.0 + (fga36+ast36)/22 - p.handle/140, 0.4, 5.2);""", """    const tov36 = clamp(0.6 + (fga36+ast36)/16 - p.handle/160, 0.4, 5.2);""")
# opening depth charts follow real 2026-27 minutes as well as rating; 10-man rotations
rep("""  const leftover = Object.values(byUid).sort((a,b)=>b.ovr-a.ovr);""",
    """  const leftover = Object.values(byUid).sort((a,b)=>roleKey(b)-roleKey(a));""")
rep("""  if(!custom || !custom.length) return roster.slice().sort((a,b)=>b.ovr-a.ovr);""",
    """  const roleKey = p => p.ovr + (STATE.seasonLabel==='2026-27' ? clamp(((p.rmpg ?? 8)-20)*0.6, -6, 8) : 0);
  if(!custom || !custom.length) return roster.slice().sort((a,b)=>roleKey(b)-roleKey(a));""")
rep("""  const rotation = byMin.slice(0,9); // top 9""", """  const rotation = byMin.slice(0,10); // top 10""")
rep("""  const weights = [1.15,1.1,1.05,1.0,0.95,0.75,0.65,0.55,0.45];""", """  const weights = [1.15,1.1,1.05,1.0,0.95,0.75,0.65,0.55,0.45,0.35];""")
rep("""  const ROTATION_WEIGHTS = [1.15,1.1,1.05,1.0,0.95,0.75,0.65,0.55,0.45];""", """  const ROTATION_WEIGHTS = [1.15,1.1,1.05,1.0,0.95,0.75,0.65,0.55,0.45,0.35];""")
rep("""    const deepBench = (fullOrder||[]).slice(9, 9+DEEP_BENCH_SIZE);""", """    const deepBench = (fullOrder||[]).slice(10, 10+DEEP_BENCH_SIZE);""")
rep("""    const inRotation = i<9;""", """    const inRotation = i<10;""")
rep("""The top 9, in order, are who actually plays""", """The top 10, in order, are who actually plays""")
doc = doc.replace("CPU teams always run auto-by-OVR", "CPU teams run an automatic order (by OVR, and in 2026-27 also by each player's real minutes this season)", 1)
# 2026-27: bench players who really play get real spot minutes, not just garbage time
rep("""      const playChance = clamp(0.16 - i*0.02 + blowout*0.6, 0.02, 0.95);""",
    """      const realRole = (STATE.seasonLabel==='2026-27' && i<2 && p.rmpg>=10) ? clamp((p.rmpg-8)/16, 0, 0.6) : 0;
      const playChance = Math.max(realRole, clamp(0.16 - i*0.02 + blowout*0.6, 0.02, 0.95));""")
rep("""      const min = clamp(Math.round(noise(2,7) + blowout*noise(3,10) - i*0.7), 1, 18);""",
    """      const min = realRole ? clamp(Math.round(p.rmpg*noise(0.5,0.95) + blowout*noise(0,4)), 2, 20) : clamp(Math.round(noise(2,7) + blowout*noise(3,10) - i*0.7), 1, 18);""")
# salary floor: at the end of the regular season a team under the floor pays the shortfall to its players
rep("""function seedPlayoffs(){""", """function settleSalaryFloor(){
  STATE.floorPaid ||= {};
  if(STATE.floorPaid[STATE.seasonLabel]) return;
  const paid = {};
  STATE.teams.forEach(t=>{ const short = CBA.FLOOR - teamSalaryTotal(t.key); if(short>0) paid[t.key] = Math.round(short); });
  STATE.floorPaid[STATE.seasonLabel] = paid;
  const keys = Object.keys(paid);
  if(keys.length) logNews(`Salary floor: ${keys.map(k=>teamInfo(k).abbr+' '+fmtM(paid[k])).join(', ')} paid the shortfall to their players.`);
  if(paid[STATE.userTeam]) logNews(`Your team finished ${fmtM(paid[STATE.userTeam])} under the salary floor and paid that amount to your players.`);
}
function seedPlayoffs(){
  settleSalaryFloor();""")
rep("""        <p><b>Room to 2nd apron:</b> ${fmtM0(Math.max(0,CBA.APRON2-sal))}</p>""",
    """        <p><b>Room to 2nd apron:</b> ${fmtM0(Math.max(0,CBA.APRON2-sal))}</p>
        <p><b>Salary floor:</b> ${sal>=CBA.FLOOR ? 'met' : fmtM0(CBA.FLOOR-sal)+' short. If the team is still under the floor when the regular season ends, it pays the difference to its players.'}</p>
        ${(()=>{ const hist = Object.entries(STATE.floorPaid||{}).filter(([s,m])=>m[VIEWTEAM]).map(([s,m])=>s+': '+fmtM0(m[VIEWTEAM])); return hist.length?`<p class="muted"><b>Floor shortfall paid:</b> ${hist.join(', ')}</p>`:''; })()}""")

# exact salary ladders from Basketball Reference (Dec 19): later years as ratios of this year's salary
rep("""  const growth = p.rookie_scale ? 1.08 : 1.03;""", """  if(p.ladderR && p.ladderSal===p.salary && p.ladderR.length>=yearOffset) return Math.round(p.salary*p.ladderR[yearOffset-1]/10000)*10000;
  const growth = p.rookie_scale ? 1.08 : 1.05;   // veteran deals rise 5% a year (the real limit for most raises)""")
doc = doc.replace("veteran deals assume a mod", "real contracts follow their actual year-by-year amounts from Basketball Reference; other veteran deals assume a mod", 1)
rep("""        <select id="newTeamSelect" class="teamselect">""", """        <select id="newTeamSelect" class="teamselect" aria-label="Team to run">""")

# ---------- team strength (Dec 19 pass 3) ----------
# The old off/def attribute blend had no relation to real results (Boston rated last, Washington 7th).
# Team strength now comes from player overalls like 2K: minutes-weighted rotation overall plus the
# top three players. In 2026-27 each team also carries how far its real point differential sits
# above or below what its ratings predict, for the share of that rotation still together.
rep("""  return {off, def, ovr:(off+def)/2, roster:rotation, fullOrder:byMin};""",
    """  const sw = rotation.reduce((s,p,i)=>s+(weights[i]||0.3),0) || 1;
  const wavg = rotation.reduce((s,p,i)=>s+p.ovr*(weights[i]||0.3),0)/sw;
  const top3 = roster.map(p=>p.ovr).sort((a,b)=>b-a).slice(0,3);
  let strength = 0.7*wavg + 0.3*(top3.reduce((a,b)=>a+b,0)/Math.max(1,top3.length));
  strength += (moraleEffect + (coach ? ((coach.offense+coach.defense)/2-50)/50*1.2 : 0));
  strength += realFormAdj(teamKey, roster) / TEAM_PTS_PER_OVR;
  if(isHuman(teamKey)) strength += (gameDiff().simEdge||0);
  return {off, def, ovr:strength, roster:rotation, fullOrder:byMin};""")
rep("""function teamOverall(teamKey){""", """const TEAM_PTS_PER_OVR = 2.1;  // points of expected margin per point of team strength
function realFormAdj(teamKey, roster){
  if(STATE.seasonLabel!=='2026-27' || !STATE.teamAdj || !STATE.teamAdj[teamKey]) return 0;
  const ck = STATE.day+':'+(STATE.tradeVersion||0)+':'+STATE.players.length;
  if(!realFormAdj.cache || realFormAdj.cache.k!==ck){
    const tot = {}, kept = {};
    STATE.players.forEach(p=>{ if(!p.t0 || !p.rmpg) return; tot[p.t0] = (tot[p.t0]||0)+p.rmpg; if(p.team===p.t0) kept[p.t0] = (kept[p.t0]||0)+p.rmpg; });
    realFormAdj.cache = {k:ck, tot, kept};
  }
  const c = realFormAdj.cache, tot = c.tot[teamKey]||0;
  if(!tot) return 0;
  return STATE.teamAdj[teamKey] * Math.pow((c.kept[teamKey]||0)/tot, 2);
}
function teamOverall(teamKey){""")
rep("""  const hRating = H.off - A.def + (H.def - A.off)*0.15 + homeCourt;
  const aRating = A.off - H.def + (A.def - H.off)*0.15;
  const pace = 98 + randInt(-4,6);
  const baseScore = pace*1.08;
  let hScore = Math.round(baseScore + hRating*0.9 + (Math.random()*14-7));
  let aScore = Math.round(baseScore + aRating*0.9 + (Math.random()*14-7));""",
    """  // expected margin from team strength, real-NBA spread: about 12 points of game-to-game noise
  const margin = (H.ovr - A.ovr)*TEAM_PTS_PER_OVR + homeCourt;
  const gauss = () => { let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
  const baseScore = 114 + randInt(-6,6);
  let hScore = Math.round(baseScore + margin/2 + gauss()*8.5);
  let aScore = Math.round(baseScore - margin/2 + gauss()*8.5);""")
# 82-game schedule in the real NBA format: 4 vs each division rival, 4 vs six other conference
# teams and 3 vs the other four, 2 vs every team in the other conference
_i = doc.index("function buildSchedule(){"); _j = doc.index("function shuffleArr(")
doc = doc[:_i] + """function buildSchedule(){
  const keys = TEAMS.map(t=>t.key), info = {}; TEAMS.forEach(t=>info[t.key]=t);
  const conf = c => TEAMS.filter(t=>t.conf===c).map(t=>t.key);
  const games = [];
  const series = (a,b,n,flip) => { for(let g=0; g<n; g++){ const homeA = (g%2===0) !== !!flip; games.push(homeA?{home:a,away:b}:{home:b,away:a}); } };
  ['East','West'].forEach(c=>{
    const divs = {}; conf(c).forEach(k=>(divs[info[k].div] ||= []).push(k));
    const D = Object.values(divs);
    D.forEach(d=>{ for(let i=0;i<d.length;i++) for(let j=i+1;j<d.length;j++) series(d[i],d[j],4); });
    for(let a=0;a<D.length;a++) for(let b=a+1;b<D.length;b++){
      D[a].forEach((x,s1)=>D[b].forEach((y,s2)=>{ const off = ((s1-s2)%5+5)%5; series(x,y, (off===0||off===1||off===4) ? 4 : 3, (s1+s2+a)%2); }));
    }
  });
  conf('East').forEach(e=>conf('West').forEach(w=>series(e,w,2)));
  shuffleArr(games);
  // place games day by day, a team plays at most once a day, the league dark around the All-Star break
  const TOTAL_DAYS = 172, last = {}; keys.forEach(k=>last[k]=-9);
  const byDay = []; let pending = games;
  for(let d=1; d<=TOTAL_DAYS && pending.length; d++){
    if(d===ALL_STAR_DAY || d===ALL_STAR_DAY+1 || d===ALL_STAR_DAY-1) continue;
    const busy = new Set(), left = [];
    const daysLeft = TOTAL_DAYS - d + 1, target = Math.ceil(pending.length/Math.max(1,daysLeft));
    let n = 0;
    for(const g of pending){
      const rest = Math.min(d-last[g.home], d-last[g.away]);
      if(n < target+2 && !busy.has(g.home) && !busy.has(g.away) && (rest>1 || daysLeft<12)){
        busy.add(g.home); busy.add(g.away); last[g.home]=d; last[g.away]=d; byDay.push({home:g.home, away:g.away, day:d, played:false}); n++;
      } else left.push(g);
    }
    pending = left;
  }
  let d = TOTAL_DAYS; pending.forEach(g=>{ d++; byDay.push({home:g.home, away:g.away, day:d, played:false}); });
  byDay.sort((a,b)=>a.day-b.day);
  STATE.schedule = byDay;
}
""" + doc[_j:]
# trade salary rules from the 2023 CBA (the rules in force for 2026-27):
#  - a team that ends the trade under the cap can take in anything
#  - below the 1st apron after the trade: outgoing up to ~$8.5M can bring back 200% + $250K,
#    up to ~$33M brings back outgoing + ~$8.5M, above that 125% + $250K (bands scale with the cap)
#  - at or above the 1st apron after the trade: no more than 100% of outgoing salary
#  - at or above the 2nd apron: also no combining two or more outgoing salaries
_i = doc.index("function tradeLegality(teamKey, outgoing, incoming){"); _j = doc.index("function executeTrade(")
doc = doc[:_i] + """function tradeLegality(teamKey, outgoing, incoming){
  const out = outgoing.filter(p=>!p.two_way), inc = incoming.filter(p=>!p.two_way);
  const outSum = sum(out, p=>p.salary), inSum = sum(inc, p=>p.salary);
  const sal = teamSalaryTotal(teamKey), projected = sal - outSum + inSum;
  const reasons = [];
  const scale = CBA.CAP/140588000, T1 = 7500000*scale, T2 = 29000000*scale, PAD = 250000;
  if(projected <= CBA.CAP || inSum <= outSum) {
    // under the cap after the deal, or taking back no more than goes out
  } else if(projected < CBA.APRON1){
    const allowed = outSum<=T1 ? outSum*2+PAD : outSum<=T2 ? outSum+T1 : outSum*1.25+PAD;
    if(inSum > allowed) reasons.push(`Salary matching: sending out ${fmtM(outSum)} lets this team take back up to ${fmtM(allowed)}, not ${fmtM(inSum)}.`);
  } else {
    reasons.push(`Over the 1st apron after this trade (${fmtM(projected)}), so the team can't take back more salary than it sends out (${fmtM(outSum)} out, ${fmtM(inSum)} in).`);
  }
  if(projected >= CBA.APRON2 && out.length>1 && inSum > Math.max(...out.map(p=>p.salary))) reasons.push("2nd-apron teams can't combine two or more salaries to bring back a bigger one.");
  if(rosterOf(teamKey).length - outgoing.length + incoming.length > 15) reasons.push("This would put the roster over 15 players. Waive someone first.");
  return {legal: reasons.length===0, reasons, projected};
}

""" + doc[_j:]

# ---------- Dec 19 pass 3: league layer hooks ----------
_i = doc.index("function tradeLegality(teamKey, outgoing, incoming){"); _j = doc.index("function executeTrade(")
doc = doc[:_i] + """function tradeLegality(teamKey, outgoing, incoming){
  const ctx = tradeContext(teamKey);   // salary and roster size, cached for the day
  const reasons = salaryMatchReasons(ctx.sal, outgoing, incoming);
  if(typeof tradesLocked==='function' && tradesLocked()) reasons.unshift('The trade deadline has passed. Trades reopen after the Finals.');
  if(ctx.size - outgoing.filter(p=>!p.two_way).length + incoming.filter(p=>!p.two_way).length > 15) reasons.push("This would put the roster over 15 players. Waive someone first.");
  const outSum = sum(outgoing.filter(p=>!p.two_way), p=>p.salary), inSum = sum(incoming.filter(p=>!p.two_way), p=>p.salary);
  return {legal: reasons.length===0, reasons, projected: ctx.sal - outSum + inSum};
}

""" + doc[_j:]
import re as _re2
doc = _re2.sub(r"\bCPU_TRADE_ACCEPT_MIN\b(?! =)", "tradeAcceptMin()", doc)
rep("      if(gradeCpu.ratio < tradeAcceptMin() || gradeCpu.ratio > USER_OFFER_MAX_TAKE_RATIO) return;", "      if(gradeCpu.ratio < Math.max(1, tradeAcceptMin()) || gradeCpu.ratio > USER_OFFER_MAX_TAKE_RATIO) return;")
rep("const CPU_TRADE_DEADLINE_DAY = 135;", "const CPU_TRADE_DEADLINE_DAY = 108; // about Feb 4, the real deadline")
rep("const ALL_STAR_DAY = 100;", "const ALL_STAR_DAY = 117;")
rep("""<div class="small muted">${STATE.seasonLabel} · Day ${STATE.day} · ${phaseLabel()}</div>""",
    """<div class="small muted">${STATE.seasonLabel} · ${calendarLabel()} · ${phaseLabel()}${STATE.leagueName ? ' · '+esc(STATE.leagueName) : ''} · ${(DIFFICULTY[STATE.difficulty]||DIFFICULTY.medium).label}</div>""")
rep("""      ${STATE.phase==='freeagency'||STATE.phase==='resigning' ? navItem('freeagency','Free Agency') : ''}""",
    """      ${navItem('freeagency', STATE.phase==='freeagency'||STATE.phase==='resigning' ? 'Free Agency' : 'Free Agents')}""")
rep("""      ${navItem('leaders','Leaders')}""", """      ${navItem('teamstats','Team Stats')}
      ${navItem('leaders','Leaders')}""")
rep("""    case 'leaders': return renderLeaders();""", """    case 'leaders': return renderLeaders();
    case 'teamstats': return renderTeamStats();""")
# the front office no longer signs players for you: you get a prompt instead (see league.js)
rep("""  while(rosterOf(tk).length < ROSTER_TARGET && guard++ < 15){""", """  while(!isHuman(tk) && rosterOf(tk).length < ROSTER_TARGET && guard++ < 15){""")
# rookie-scale team options: real teams keep young players on cheap rookie deals
rep("""      if(ask < next*0.7){""", """      if(ask < next*0.7 && !(p.rookie_scale && (p.age<=23 || ovr2k(p)>=70 || pot2k(p)>=78))){""")
rep("""    const sendList = [...r.giveP.map(p=>p.name), ...r.giveK.map(pk=>pickLabelUI(pk,teamA))].join(', ')||'nothing';
    const getList = [...r.getP.map(p=>p.name), ...r.getK.map(pk=>pickLabelUI(pk,r.teamB))].join(', ')||'nothing';""",
    """    const sendList = [...r.giveP.map(p=>`${p.name} <span class="muted small">(${ovr2k(p)})</span>`), ...r.giveK.map(pk=>pickLabelUI(pk,teamA))].join(', ')||'nothing';
    const getList = [...r.getP.map(p=>`${p.name} <span class="muted small">(${ovr2k(p)})</span>`), ...r.getK.map(pk=>pickLabelUI(pk,r.teamB))].join(', ')||'nothing';""")
rep("""/* ---------- BOOT ---------- */""", (HERE / "league.js").read_text() + """
/* ---------- BOOT ---------- */""")
rep("""  const shuffled = cpuTeams.slice().sort(()=>Math.random()-0.5);
  for(const cpuTeam of shuffled){
    const deal = buildCpuOfferForUser(cpuTeam);""", """  const shuffled = cpuTeams.slice().sort(()=>Math.random()-0.5);
  for(const cpuTeam of shuffled.slice(0, 10)){   // a handful of teams shop you each time, not all 29
    const deal = buildCpuOfferForUser(cpuTeam);""")

# ---------- Dec 20 pass 4 ----------
# contracts signed in the offseason start next season: the rollover at the end of free agency
# used to count their first year as already played (a 2-year deal ran one season, rookies got 3)
rep("""    if(p.team){
      // contracts step up each season""", """    if(p.team && p.newDeal){ delete p.newDeal; }
    else if(p.team){
      // contracts step up each season""")
rep("""  p.team = teamKey; p.salary = salary; p.years_remaining = years; p.yos += 0; p.faSeasons = 0; p.two_way = false; p.options = [];""",
    """  p.team = teamKey; p.salary = salary; p.years_remaining = years; p.yos += 0; p.faSeasons = 0; p.two_way = false; p.options = [];
  if(!['regular','playoffs'].includes(STATE.phase)) p.newDeal = true; else delete p.newDeal;""")
rep("""    rookie_scale: slot.round===1, two_way: slot.round===2, years_remaining: slot.round===1 ? 4 : 2,""",
    """    rookie_scale: slot.round===1, two_way: slot.round===2, years_remaining: slot.round===1 ? 4 : 2, newDeal: true,""")
# morale: rookie-scale players aren't upset about rookie-scale pay until their final year, and
# every player keeps the reasons for his mood so the profile can show them
rep("""  const underpaid = p.salary>0 && estMkt > p.salary*1.5 && p.ovr>=70;
  if(underpaid) target -= 20;""", """  const underpaid = p.salary>0 && estMkt > p.salary*1.5 && p.ovr>=70 && (!p.rookie_scale || p.years_remaining<=1);
  if(underpaid) target -= (p.rookie_scale ? 8 : 15);
  const why = [];
  if(!inRotation && p.ovr>=68) why.push('Wants a bigger role');
  else if(inRotation && rank<5 && !badRecord) why.push('Happy with his role');
  if(games>=15 && wp>=0.60) why.push('Team is winning');
  if(badRecord) why.push('Team is losing');
  if(underpaid) why.push(p.rookie_scale ? 'Wants an extension' : 'Feels underpaid');
  if(p.age>=30 && badRecord) why.push('Wants to win before his career ends');
  if(p.tradeStatus==='block') why.push('Knows he is on the trade block');
  if(p.mentor) why.push('Learning from his mentor');
  if(p.mentee) why.push('Mentoring a young player');
  if(p.mentor || p.mentee) target += 4;
  p.moraleWhy = why;""")
# lottery: the 3-2-1 rules run every year (the league votes on 2030 and later; this keeps the current
# rules), no team's own pick can be top five three drafts in a row, and the first 16 picks of
# round 2 go in reverse order of the lottery
rep("""function lottery321(year){ return year>=2027 && year<=2029 && gsrReady() && !!GSR.classify; }""",
    """function lottery321(year){ return year>=2027 && gsrReady() && !!GSR.classify; }""")
rep("""      cl.lottery.forEach(x=>{ x.bar1 = x.t===prev; x.bar5 = false; });""",
    """      const h = STATE.top5History || {}, y1 = h[year-1] || [], y2 = h[year-2] || [];
      cl.lottery.forEach(x=>{ x.bar1 = x.t===prev; const gm = toGM(x.t); x.bar5 = y1.includes(gm) && y2.includes(gm); });""")
rep("""    STATE.lastLotteryWinner = order[0];
    return order;""", """    STATE.lastLotteryWinner = order[0];
    (STATE.top5History ||= {})[year] = order.slice(0,5);
    STATE.lotteryOrder16 = order.slice(0,16);
    return order;""")
rep("""  if(!STATE.draftOrder2) STATE.draftOrder2 = STATE.teams.slice().sort((a,b)=>winPct(a)-winPct(b) || b.losses-a.losses).map(t=>t.key);""",
    """  if(!STATE.draftOrder2){
    draftOrder();
    const byRecord = STATE.teams.slice().sort((a,b)=>winPct(a)-winPct(b) || b.losses-a.losses).map(t=>t.key);
    const lot = (STATE.lotteryOrder16 && STATE.lotteryInfo && STATE.lotteryInfo.system==='321') ? STATE.lotteryOrder16.slice().reverse() : null;
    STATE.draftOrder2 = lot ? [...lot, ...byRecord.filter(k=>!lot.includes(k))] : byRecord;
  }""")
# coach gameplan: your set minutes drive both the box score and team strength
rep("""  const hBox = [...boxFor(H.roster, 240 - hDeep.minTotal), ...hDeep.box];
  const aBox = [...boxFor(A.roster, 240 - aDeep.minTotal), ...aDeep.box];""", """  function planBox(teamKey){
    const gp = STATE.gameplan && STATE.gameplan[teamKey];
    if(!isHuman(teamKey) || !gp || !gp.on) return null;
    const ros = rosterOf(teamKey).filter(p=>!(p.injuryWeeks>0) && (gp.min[p.uid]||0)>0);
    if(ros.length<5) return null;
    let mins = ros.map(p=>gp.min[p.uid]*noise(0.92,1.08)); const ms = sum(mins)||1;
    mins = mins.map(m=>clamp(Math.round(m*240/ms), 1, 48));
    return ros.map((p,i)=>{ const min = mins[i], line = statLineForMinutes(p, min); persistBoxLine(p, min, line); return {uid:p.uid, name:p.name, min, ...line}; });
  }
  const hBox = planBox(home) || [...boxFor(H.roster, 240 - hDeep.minTotal), ...hDeep.box];
  const aBox = planBox(away) || [...boxFor(A.roster, 240 - aDeep.minTotal), ...aDeep.box];""")
rep("""  const sw = rotation.reduce((s,p,i)=>s+(weights[i]||0.3),0) || 1;
  const wavg = rotation.reduce((s,p,i)=>s+p.ovr*(weights[i]||0.3),0)/sw;""", """  const sw = rotation.reduce((s,p,i)=>s+(weights[i]||0.3),0) || 1;
  let wavg = rotation.reduce((s,p,i)=>s+p.ovr*(weights[i]||0.3),0)/sw;
  const gpl = STATE.gameplan && STATE.gameplan[teamKey];
  if(teamKey===STATE.userTeam && gpl && gpl.on){
    const ros = roster.filter(p=>!(p.injuryWeeks>0) && (gpl.min[p.uid]||0)>0), tm = ros.reduce((s,p)=>s+gpl.min[p.uid],0);
    if(ros.length>=5 && tm>0) wavg = ros.reduce((s,p)=>s + p.ovr*gpl.min[p.uid],0)/tm;   // stars on the bench cost you
  }""")
# trade machine: names open the player page
rep("""      ${playerAvatar(p,20)} ${p.name} <span class="muted small">${p.pos} · OVR ${ovr2k(p)} · ${fmtM(p.salary)}</span>""",
    """      ${playerAvatar(p,20)} <span class="click plink" data-player="${p.uid}" title="Open player page">${p.name}</span> <span class="muted small">${p.pos} · Age ${p.age} · OVR ${ovr2k(p)} · ${fmtM(p.salary)}</span>""")
# the profile's scouting tags become the Badges card (league2.js)
_i = doc.index("""    ${(()=>{ const tags = playerScoutingTags(p); if(!tags.length) return ''; return `<div class="muted small" style="margin-top:10px">Scouting tags</div>""")
_j = doc.index("})()}", _i) + len("})()}")
doc = doc[:_i] + doc[_j:]
rep("""/* ---------- BOOT ---------- */""", (HERE / "league2.js").read_text() + (HERE / "league3.js").read_text() + (HERE / "league4.js").read_text() + (HERE / "league5.js").read_text() + (HERE / "league6.js").read_text() + (HERE / "league7.js").read_text() + (HERE / "league8.js").read_text() + (HERE / "league9.js").read_text() + (HERE / "league10.js").read_text() + (HERE / "league11.js").read_text() + (HERE / "league12.js").read_text() + (HERE / "league13.js").read_text() + (HERE / "league14.js").read_text() + (HERE / "league15.js").read_text() + """
/* ---------- BOOT ---------- */""")
# after year one, stacked teams stop running away: margins past 8 points count half (keeps wins near the real 15-68 range)
rep("""  const margin = (H.ovr - A.ovr)*TEAM_PTS_PER_OVR + homeCourt;""", """  let margin = (H.ovr - A.ovr)*TEAM_PTS_PER_OVR;
  if(STATE.seasonYear>1 && Math.abs(margin)>7) margin = Math.sign(margin)*(7 + (Math.abs(margin)-7)*0.3);   // talent piles up on a few teams over the years; 0.4 gave 73-75 win seasons
  margin += homeCourt;""")

# any league size (expansion): first-round count and "of N" ranks follow the number of teams
rep("rookie_scale:rank<=30, two_way:rank>30", "rookie_scale:rank<=STATE.teams.length, two_way:rank>STATE.teams.length")
rep("years_remaining: rank<=30?4:2", "years_remaining: rank<=STATE.teams.length?4:2")
doc = doc.replace("} of 30</div>", "} of ${STATE.teams.length}</div>")
# team direction: a team that has traded its picks away has no reason to tank (the old sign
# pushed it toward tanking), and a team with a superstar doesn't tank or blow it up
rep("""  const score = clamp((strength*2-1) + pickSurplus*0.15, -1, 1); // -1 full tank .. +1 full contend""",
    """  const score = clamp((strength*2-1) - pickSurplus*0.15, -1, 1); // -1 full tank .. +1 full contend; owing picks away pushes toward competing""")
rep("""  if(tier==='tanking' && games>=10 && recordPct>0.30) tier = 'rebuilding';
  return Object.assign({tier, score}, TEAM_IDENTITY_LABELS[tier]);""", """  if(tier==='tanking' && games>=10 && recordPct>0.30) tier = 'rebuilding';
  const ORDER = ['tanking','rebuilding','retooling','competitive','contending'];
  const best = STATE.players.filter(p=>p.team===teamKey && !p.two_way).reduce((m,p)=>Math.max(m, ovr2k(p)), 0);
  const floor = best>=93 ? 'competitive' : best>=89 ? 'retooling' : null;   // Denver with Jokic is not a tank job
  if(floor && ORDER.indexOf(tier) < ORDER.indexOf(floor) && !(games>=30 && recordPct<0.35)) tier = floor;
  return Object.assign({tier, score}, TEAM_IDENTITY_LABELS[tier]);""")

# ---------- Dec 24 pass 8 (batch 1) ----------
# box scores now add up to the final score: the gap goes into made baskets (and a free throw for an odd point)
rep("""  const aBox = planBox(away) || [...boxFor(A.roster, 240 - aDeep.minTotal), ...aDeep.box];
""", """  const aBox = planBox(away) || [...boxFor(A.roster, 240 - aDeep.minTotal), ...aDeep.box];
  function reconcileBox(box, score){
    const live = box.filter(l=>!l.dnp && l.min>0); if(!live.length) return;
    let diff = score - sum(live, l=>l.pts), guard = 0;
    const byId = {}; live.forEach(l=>{ byId[l.uid] = STATE.players.find(p=>p.uid===l.uid); });
    const bump = (l, f, d) => { l[f] += d; const s = byId[l.uid] && byId[l.uid].seasonStats; if(s) s[f] += d; };
    while(Math.abs(diff)>=2 && guard++<80){
      if(diff>0){ const l = weightedChoice(live, x=>x.fga+1); bump(l,'fg',1); if(l.fg>l.fga) bump(l,'fga',1); bump(l,'pts',2); diff -= 2; }
      else { const c = live.filter(x=>x.fg - x.fg3 > 0); if(!c.length) break; const l = weightedChoice(c, x=>x.fg-x.fg3); bump(l,'fg',-1); bump(l,'pts',-2); diff += 2; }
    }
    if(diff===1){ const l = weightedChoice(live, x=>x.fta+1); bump(l,'ft',1); if(l.ft>l.fta) bump(l,'fta',1); bump(l,'pts',1); }
    else if(diff===-1){ const c = live.filter(x=>x.ft>0); if(c.length){ const l = c[0]; bump(l,'ft',-1); bump(l,'pts',-1); } }
  }
  reconcileBox(hBox, hScore); reconcileBox(aBox, aScore);
""")
# league scoring matches the real 2026-27 average (112.6 points a game, Basketball Reference, Dec 24)
rep("const baseScore = 114 + randInt(-6,6);", "const baseScore = 112.5 + randInt(-6,6);")
# players drafted this summer haven't played a season yet, so their years of service stay at 0
rep("    p.yos = (p.yos||0) + 1;\n    const devLevel", "    if(p.draft_year !== 2026 + STATE.seasonYear) p.yos = (p.yos||0) + 1;\n    const devLevel")
# voter fatigue: voters look for a new story after a player wins an award in back-to-back years
rep("  function mvpScore(p){ return awardsComposite(p)*(0.65+0.7*teamWinPct(p.team))*(0.72+0.056*Math.min(p.yos,5)); }",
    """  function awardStreak(key, uidv){ let n = 0; const h = STATE.awardsHistory||[]; for(let i=h.length-1; i>=0 && h[i][key]===uidv; i--) n++; return n; }
  function awardCount(key, uidv, n){ return (STATE.awardsHistory||[]).slice(-n).filter(h=>h[key]===uidv).length; }
  function mvpScore(p){ return awardsComposite(p)*(0.65+0.7*teamWinPct(p.team))*(0.72+0.056*Math.min(p.yos,5))*(1 - 0.10*Math.min(awardStreak('mvp', p.uid), 3) - 0.04*Math.min(awardCount('mvp', p.uid, 5), 4)); }""")
rep("  const dpoy = qualified.slice().sort((a,b)=>awardsDefComposite(b)-awardsDefComposite(a))[0]||null;",
    "  const dpoyScore = p => awardsDefComposite(p)*(1 - 0.035*Math.min(awardStreak('dpoy', p.uid), 4));\n  const dpoy = qualified.slice().sort((a,b)=>dpoyScore(b)-dpoyScore(a))[0]||null;")
# season and career highs, league records (after the box is reconciled to the final score)
rep("  reconcileBox(hBox, hScore); reconcileBox(aBox, aScore);\n", """  reconcileBox(hBox, hScore); reconcileBox(aBox, aScore);
  if(typeof trackHigh==='function') hBox.concat(aBox).forEach(l=>{ if(l.dnp || !l.min) return; const pl = STATE.players.find(x=>x.uid===l.uid); if(pl) trackHigh(pl, l); });
""")
# G League players and two-way players past their 50 games don't play under a set gameplan either
rep("    const ros = rosterOf(teamKey).filter(p=>!(p.injuryWeeks>0) && (gp.min[p.uid]||0)>0);\n    if(ros.length<5) return null;",
    "    const ros = rosterOf(teamKey).filter(p=>!(p.injuryWeeks>0) && (gp.min[p.uid]||0)>0 && !(typeof unavailable==='function' && unavailable(p)));\n    if(ros.length<5) return null;")
# the draft room shows exact ratings for prospects you scouted
rep("  const scouted = p => {\n    const v = ovr2k(p);\n    if(width<=2) return ratingSpan(v);", "  const scouted = p => {\n    const v = ovr2k(p);\n    if(width<=2 || (typeof isScouted==='function' && isScouted(p))) return ratingSpan(v) + (typeof isScouted==='function' && isScouted(p) && width>2 ? ' <span class=\"tiny\" title=\"Scouted\">✓</span>' : '');")
rep("  const potCell = p => `<span class=\"badge\" title=\"Potential${width>6?' (rough read: more scouting budget sharpens it)':''}\">${width>6?'~':''}${potGrade(pot2k(p))}</span>`;",
    "  const potCell = p => { const rough = width>6 && !(typeof isScouted==='function' && isScouted(p)); return `<span class=\"badge\" title=\"Potential${rough?' (rough read: scout him or raise the scouting budget)':''}\">${rough?'~':''}${potGrade(pot2k(p))}</span>`; };")

# injury risk follows practice intensity, load management, recent injuries and the league setting
rep("const baseChance = 0.0032 * ageRisk * staminaRisk * medicalFactor;", "const baseChance = 0.0032 * ageRisk * staminaRisk * medicalFactor * (typeof injuryRiskMult==='function' ? injuryRiskMult(real) : 1);")
# scoring level setting
rep("const baseScore = 112.5 + randInt(-6,6);", "const baseScore = 112.5 + ((STATE.settings||{}).scoring||0) + randInt(-6,6);")

# ---------- Dec 25 pass 10 ----------
# CPU trades, CPU offers, CPU free agency and CPU coach changes leave every team you run alone
rep("  const cpuTeams = TEAMS.map(t=>t.key).filter(k=>k!==STATE.userTeam);", "  const cpuTeams = TEAMS.map(t=>t.key).filter(k=>!isHuman(k));")
rep("  const cpuTeams = TEAMS.map(t=>t.key).filter(k=>k!==STATE.userTeam && ", "  const cpuTeams = TEAMS.map(t=>t.key).filter(k=>!isHuman(k) && ")
rep("  const order = STATE.teams.map(t=>t.key).filter(k=>k!==STATE.userTeam);\n  shuffleArr(order);", "  const order = STATE.teams.map(t=>t.key).filter(k=>!isHuman(k));\n  shuffleArr(order);")
rep("    if(t.key===STATE.userTeam) return;\n    let coach = STATE.teamCoach[t.key];", "    if(isHuman(t.key)) return;\n    let coach = STATE.teamCoach[t.key];")
# pace: more possessions, more points; shot and rebound counts scale before the box is matched to the score
rep("const baseScore = 112.5 + ((STATE.settings||{}).scoring||0) + randInt(-6,6);", "const baseScore = 112.5*(typeof paceF==='function' ? paceF() : 1) + ((STATE.settings||{}).scoring||0) + randInt(-6,6);")
rep("  reconcileBox(hBox, hScore); reconcileBox(aBox, aScore);\n", "  if(typeof paceScaleBox==='function'){ paceScaleBox(hBox); paceScaleBox(aBox); }\n  reconcileBox(hBox, hScore); reconcileBox(aBox, aScore);\n")
# personality: Laid Back players' moods swing less, Pat My Back players sink faster
rep("  p.morale = clamp(Math.round(cur + (target-cur)*0.25), 0, 100);", "  p.morale = clamp(Math.round(cur + (target-cur)*0.25*(typeof moraleRate==='function' ? moraleRate(p, target-cur) : 1)), 0, 100);")
