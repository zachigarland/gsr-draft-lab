/* ============================== GAR'S SCOUTING REPORT LINK ==============================
   The 2027 draft class is the live Gar's Scouting Report big board (read from the site's main
   page with GSR.loadBoard() in tools/tools.js). The 2027-2029 lotteries use the site's 3-2-1
   rules (GSR.classify / GSR.drawLottery), and 2027 pick ownership follows the site's pick
   ledger (GSR.resolveOwners / GSR.resolveOwners2). The site uses BKN/CHA/PHX, the game uses
   BRK/CHO/PHO, so keys are mapped both ways. */
let GSR_BOARD = null, GSR_BOARD_DATE = '', GSR_BOARD_STATE = 'loading';
const GSR_KEY = {BRK:'BKN', CHO:'CHA', PHO:'PHX'}, GM_KEY = {BKN:'BRK', CHA:'CHO', PHX:'PHO'};
const toGSR = k => GSR_KEY[k]||k, toGM = k => GM_KEY[k]||k;
const gsrReady = () => typeof window.GSR!=='undefined' && !!window.GSR.loadBoard;
const gsrBase = () => gsrReady() ? GSR.BASE : '../';
const DRAFT_CLASS_SIZE = 75; // 60 picks plus some depth, so late picks still have a real choice

async function loadGsrBoard(){
  if(!gsrReady()){ GSR_BOARD_STATE = 'failed'; return; }
  try{
    const b = await GSR.loadBoard();
    if(b && b.length){ GSR_BOARD = b; GSR_BOARD_DATE = GSR.boardDate || ''; GSR_BOARD_STATE = 'ready'; }
    else GSR_BOARD_STATE = 'failed';
  }catch(e){ console.warn('board load failed', e); GSR_BOARD_STATE = 'failed'; }
  if(STATE && NAV==='draft') render();
}
document.addEventListener('DOMContentLoaded', loadGsrBoard);

function gsrStatLine(bp){
  try{ return gsrReady() ? GSR.statLine(bp) : ''; }catch(e){ return ''; }
}
function genProspectFromBoard(rank, bp){
  const pos = String(bp.pos||'SF').split('/')[0];
  const p = genProspect(rank, {name:bp.name, pos:['PG','SG','SF','PF','C'].includes(pos)?pos:'SF',
    age: Math.round((+bp.age||19.5)+0.5), note: bp.note||'', college: bp.team||null});
  // nudge the generated skill ratings toward what his real stat line says
  const s = bp.sl || {};
  if(s.g>=3){
    const nudge = (k,v)=>{ if(v==null||!isFinite(v)) return; p[k] = clamp(Math.round(p[k] + clamp(v,-8,8)), 30, 90); };
    nudge('three',   s.tp!=null ? (s.tp-33)*0.9 : null);
    nudge('ft',      s.ft!=null ? (s.ft-70)*0.7 : null);
    nudge('finish',  s.fg!=null ? (s.fg-46)*0.7 : null);
    nudge('pass_',   s.ast!=null ? (s.ast-2.4)*4 : null);
    nudge('reb_def', s.reb!=null ? (s.reb-5)*2.5 : null);
    nudge('reb_off', s.reb!=null ? (s.reb-5)*2 : null);
    nudge('perim_d', s.stl!=null ? (s.stl-1.1)*7 : null);
    nudge('int_d',   s.blk!=null ? (s.blk-0.7)*7 : null);
  }
  const h = /(\d+)'\s*(\d+)/.exec(bp.ht||''); if(h) p.height_in = (+h[1])*12 + (+h[2]);
  if(+bp.wt) p.weight = +bp.wt;
  p.gsr = {rank:bp.rank, tier:bp.tier||'', id:bp.id || (gsrReady()?GSR.slug(bp.name):''), cls:bp.cls||'',
    line: gsrStatLine(bp), boom:bp.boom||'', proj:bp.proj||'', bust:bp.bust||'', swing:bp.swing||'', ret:!!bp.ret};
  return p;
}
/* CBB GM writes each simulated draft class to localStorage under gfoCBBDraft: {year: {saved, coach, picks:[{pk,name,pos,age,college,ovr,pot,note}]}} */
function cbbClass(year){
  try{ const all = JSON.parse(localStorage.getItem('gfoCBBDraft')||'{}'); const c = all[String(year)]; return c && c.picks && c.picks.length>=30 ? c : null; }catch(e){ return null; }
}
function generateDraftClass(){
  const draftYear = 2026 + STATE.seasonYear;
  if(draftYear===2027 && GSR_BOARD && GSR_BOARD.length>=60){
    STATE.draftClass = GSR_BOARD.slice(0, DRAFT_CLASS_SIZE).map((bp,i)=>genProspectFromBoard(i+1, bp));
    STATE.draftSource = {type:'gsr', date:GSR_BOARD_DATE};
  } else if(cbbClass(draftYear)){
    // the class your CBB GM dynasty drafted for this year (same site, same browser storage)
    const c = cbbClass(draftYear);
    STATE.draftClass = c.picks.slice(0, DRAFT_CLASS_SIZE).map((p,i)=>{ const x = genProspect(i+1, {name:p.name, pos:p.pos, age:p.age, college:p.college, note:p.note});
      if(p.pot){ x.potential = Math.max(x.potential, Math.min(99, Math.round(x.ovr + (p.pot - (p.ovr||p.pot))*0.8))); } return x; });
    STATE.draftSource = {type:'cbb', date:c.saved, coach:c.coach};
  } else {
    const realList = (typeof REAL_DRAFT_PROSPECTS!=='undefined' && REAL_DRAFT_PROSPECTS[String(draftYear)]) || [];
    STATE.draftClass = Array.from({length:60},(_,i)=>genProspect(i+1, realList[i] || null));
    STATE.draftSource = {type: realList.length ? 'research' : 'generated'};
  }
  STATE.draftClass.forEach((p,i)=>{ p.boardRank = i+1; p.drafted = false; });
  STATE.draftLive = null;
}

/* ---------- draft order: 3-2-1 lottery for 2027-2029, the classic lottery after that ---------- */
function lottery321(year){ return year>=2027 && year<=2029 && gsrReady() && !!GSR.classify; }
function computeDraftOrder(){
  const year = 2026 + STATE.seasonYear;
  const east = standingsFor('East'), west = standingsFor('West');
  if(lottery321(year)){
    const rows = [], loser78 = {East:8, West:8};
    [['East',east,'east'],['West',west,'west']].forEach(([conf,list,k])=>{
      list.forEach((t,i)=>rows.push({t:toGSR(t.key), conf, w:t.wins, l:t.losses, seed:i+1}));
      const pi = STATE.playoffs && STATE.playoffs.playIn && STATE.playoffs.playIn[k];
      if(pi && pi.gameA){ const s = pi.seeds; loser78[conf] = pi.gameA.winner===s[6] ? 8 : 7; }
    });
    const cl = GSR.classify(rows, loser78);
    if(year>2027){ // the No. 1 bar follows whoever won the last lottery; Utah's top-five bar is 2027 only
      const prev = STATE.lastLotteryWinner ? toGSR(STATE.lastLotteryWinner) : null;
      cl.lottery.forEach(x=>{ x.bar1 = x.t===prev; x.bar5 = false; });
    }
    const drawn = GSR.drawLottery(cl.lottery);
    const order = GSR.fullOrder(drawn, cl.playoff).map(toGM);
    STATE.lotteryInfo = {system:'321', teams: cl.lottery.map(x=>({key:toGM(x.t), status:x.status, balls:x.balls}))};
    STATE.lastLotteryWinner = order[0];
    return order;
  }
  const playoffKeys = new Set([...east.slice(0,8), ...west.slice(0,8)].map(t=>t.key));
  const lotteryTeams = STATE.teams.filter(t=>!playoffKeys.has(t.key)).slice().sort((a,b)=>winPct(a)-winPct(b));
  const top4 = drawLotteryTop4(lotteryTeams);
  const top4Keys = new Set(top4.map(t=>t.key));
  const restLottery = lotteryTeams.filter(t=>!top4Keys.has(t.key));
  const lotteryOrder = [...top4.map(t=>t.key), ...restLottery.map(t=>t.key)];
  const playoffOrder = [...east.slice(0,8), ...west.slice(0,8)].slice().sort((a,b)=>winPct(a)-winPct(b)).map(t=>t.key);
  STATE.lotteryInfo = {system:'classic'};
  STATE.lastLotteryWinner = lotteryOrder[0];
  return [...lotteryOrder, ...playoffOrder];
}
// The lottery is a one-time random draw: draw it once when the draft phase begins and
// cache it, so re-renders don't redraw it.
function draftOrder(){
  if(!STATE.draftOrder) STATE.draftOrder = computeDraftOrder();
  return STATE.draftOrder;
}
// Round 2 goes by regular-season record, worst first, for all 30 teams.
function draftOrder2(){
  if(!STATE.draftOrder2) STATE.draftOrder2 = STATE.teams.slice().sort((a,b)=>winPct(a)-winPct(b) || b.losses-a.losses).map(t=>t.key);
  return STATE.draftOrder2;
}

/* ---------- 2027 pick ledger (site data) ---------- */
// Picks that move to a set team no matter where they land are handed over when a new game starts.
const LEDGER_2027_FIXED = {1:{ATL:'SAS', PHO:'HOU'}, 2:{CLE:'CHI', CHI:'OKC', DEN:'UTA', LAC:'UTA', MEM:'CHO', MIN:'POR', UTA:'IND', WAS:'NYK'}};
function applyLedger2027(teams){
  [1,2].forEach(round=>{
    Object.entries(LEDGER_2027_FIXED[round]).forEach(([from,to])=>{
      const holder = teams.find(t=>t.picks.some(pk=>pk.year===1 && pk.round===round && pk.from===from));
      if(!holder || holder.key===to) return;
      const pk = holder.picks.find(x=>x.year===1 && x.round===round && x.from===from);
      holder.picks = holder.picks.filter(x=>x!==pk);
      pk.note = pk.note || 'Owed under a real trade (Gar\'s Scouting Report pick tracker)';
      teams.find(t=>t.key===to).picks.push(pk);
    });
  });
  // conditional picks stay with their team until draft night, when the ledger settles them
  if(gsrReady() && GSR.OWN_NOTES){
    teams.forEach(t=>t.picks.forEach(pk=>{
      if(pk.year===1 && pk.round===1 && !pk.note){ const n = GSR.OWN_NOTES[toGSR(pk.from)]; if(n) pk.note = 'Conditional: '+n; }
    }));
  }
}

/* ---------- live draft ---------- */
function buildDraftSlots(){
  const year = 2026 + STATE.seasonYear;
  const r1 = applySwaps(draftOrder(), year), r2 = draftOrder2();
  let led1 = null, led2 = null;
  if(year===2027 && gsrReady() && GSR.resolveOwners){
    try{ led1 = GSR.resolveOwners(r1.map(toGSR)); led2 = GSR.resolveOwners2(r2.map(toGSR), led1); }catch(e){ led1 = led2 = null; }
  }
  const slots = [];
  const ledN = year!==2027 && typeof resolveLedger==='function' ? resolveLedger(year, r1) : null;
  r1.forEach((orig,i)=>slots.push({round:1, pick:i+1, overall:i+1, orig, ledger: led1 ? toGM(led1[i].owner) : (ledN && ledN[orig] ? ledN[orig] : null)}));
  r2.forEach((orig,i)=>slots.push({round:2, pick:i+1, overall:31+i, orig, ledger: led2 ? toGM(led2[i].owner) : null}));
  return slots;
}
// Who makes this pick right now. Reads live, so a pick traded mid-draft moves with the trade.
function slotOwner(slot){
  const year = 2026 + STATE.seasonYear;
  if(isForfeitedPick(slot.orig, slot.round, year)) return {forfeited:true};
  const {ownerKey, pickIdx} = findPickOwner(slot.orig, slot.round);
  const holder = pickIdx>=0 ? STATE.teams.find(t=>t.key===ownerKey) : null;
  const held = holder ? holder.picks[pickIdx] : null;
  let owner = ownerKey;
  if(held && held.protection && ownerKey!==slot.orig){
    const prot = held.protection;
    if(prot.type==='top' && slot.pick<=prot.n) owner = slot.orig;
    if(prot.type==='range' && slot.pick>=prot.lo && slot.pick<=prot.hi) owner = slot.orig;
  }
  // the real ledger decides 2027 picks, unless the pick has been traded inside this game
  if(slot.ledger && !(held && held.movedInGame)) owner = slot.ledger;
  return {owner, holderKey: holder ? holder.key : null, pickIdx};
}
function startLiveDraft(){
  if(!STATE.draftClass) generateDraftClass();
  STATE.draftLive = {slots: buildDraftSlots(), idx:0, picks:[], done:false};
  skipForfeits();
}
function skipForfeits(){
  const d = STATE.draftLive;
  while(d.idx<d.slots.length && slotOwner(d.slots[d.idx]).forfeited){
    const s = d.slots[d.idx];
    d.picks.push({round:s.round, pick:s.pick, overall:s.overall, originalTeam:s.orig, team:null, name:null, forfeited:true});
    d.idx++;
  }
  if(d.idx>=d.slots.length) d.done = true;
}
function currentSlot(){ const d = STATE.draftLive; return d && !d.done ? d.slots[d.idx] : null; }
function availableProspects(){ return (STATE.draftClass||[]).filter(p=>!p.drafted).sort((a,b)=>a.boardRank-b.boardRank); }
function makeDraftPick(prospectUid){
  const d = STATE.draftLive; if(!d || d.done) return false;
  const slot = d.slots[d.idx], res = slotOwner(slot);
  const prospect = STATE.draftClass.find(p=>p.uid===prospectUid && !p.drafted);
  if(!prospect || res.forfeited) return false;
  prospect.drafted = true;
  const rookie = Object.assign({}, prospect, {
    team: res.owner, draft_pick: slot.overall,
    salary: slot.round===1 ? rookieScaleSalary(slot.pick) : CBA.TWO_WAY,
    rookie_scale: slot.round===1, two_way: slot.round===2, years_remaining: slot.round===1 ? 4 : 2,
    isProspect: false, drafted: undefined,
  });
  STATE.players.push(freshPlayer(rookie));
  if(res.holderKey && res.pickIdx>=0){ const h = STATE.teams.find(t=>t.key===res.holderKey); h.picks.splice(res.pickIdx,1); }
  d.picks.push({round:slot.round, pick:slot.pick, overall:slot.overall, team:res.owner, originalTeam:slot.orig,
    name:prospect.name, uid:prospect.uid, boardRank:prospect.boardRank});
  d.idx++;
  skipForfeits();
  return true;
}
function teamThinnestPos(teamKey){
  const counts = {PG:0,SG:0,SF:0,PF:0,C:0};
  rosterOf(teamKey).forEach(p=>{ if(counts[p.pos]!=null) counts[p.pos]++; });
  return Object.keys(counts).sort((a,b)=>counts[a]-counts[b])[0];
}
// CPU teams draft close to the board: best available most of the time, with the odd reach
// toward a thin position.
function cpuChooseProspect(teamKey){
  const av = availableProspects(); if(!av.length) return null;
  const need = teamThinnestPos(teamKey);
  let best = null, bestScore = -1e9;
  av.slice(0,4).forEach((p,i)=>{
    const s = -i*1.15 + Math.random()*1.5 + (p.pos===need ? 0.6 : 0);
    if(s>bestScore){ bestScore = s; best = p; }
  });
  return best;
}
function simDraftPicks(stopAtUser){
  const d = STATE.draftLive; let guard = 0;
  while(d && !d.done && guard++<200){
    const res = slotOwner(d.slots[d.idx]);
    if(stopAtUser && (typeof isHuman==='function' ? isHuman(res.owner) : res.owner===STATE.userTeam)){ if(res.owner!==STATE.userTeam && typeof switchActive==='function') switchActive(res.owner, true); break; }
    const p = cpuChooseProspect(res.owner);
    if(!p){ d.done = true; break; }
    makeDraftPick(p.uid);
  }
  saveGame();
}
function finishDraft(){
  const d = STATE.draftLive; if(!d) return [];
  const year = 2026 + STATE.seasonYear;
  enforceRosterLimits();
  const picks = d.picks;
  const tradedAway = picks.filter(p=>!p.forfeited && p.team!==p.originalTeam);
  const forfeited = picks.filter(p=>p.forfeited);
  if(tradedAway.length) logNews(`Picks used by another team: ${tradedAway.map(p=>`${teamName(p.originalTeam)}'s R${p.round} pick (No. ${p.pick}) used by ${teamName(p.team)} on ${p.name}`).join('; ')}.`);
  if(forfeited.length) logNews(`Forfeited picks went unused: ${forfeited.map(p=>`${teamName(p.originalTeam)}'s R${p.round} pick (No. ${p.pick})`).join('; ')}.`);
  const mine = picks.filter(p=>p.team===STATE.userTeam);
  if(mine.length) logNews(`Your draft: ${mine.map(p=>`No. ${p.overall} ${p.name}`).join(', ')}.`);
  const top = picks.find(p=>!p.forfeited);
  logNews(top ? `The ${year} Draft is complete. ${top.name} went No. 1 to the ${teamName(top.team)}.` : `The ${year} Draft is complete.`);
  saveGame();
  return picks;
}
// Kept for anything that still runs the whole draft in one go.
function runDraft(){
  if(!STATE.draftLive) startLiveDraft();
  simDraftPicks(false);
  return finishDraft();
}

/* ---------- draft page ---------- */
function tierTag(t){ return t ? `<span class="gm-tier gm-t${t}">${t}</span>` : ''; }
function prospectReportLink(p){
  return p.gsr && p.gsr.id ? `<a class="gm-rep" href="${gsrBase()}players/${p.gsr.id}/" target="_blank" rel="noopener">Report</a>` : '';
}
function fmtHt(inches){ return inches ? `${Math.floor(inches/12)}'${inches%12}"` : ''; }
function draftSourceNote(){
  const src = STATE.draftSource || {};
  if(src.type==='gsr') return `This class is the Gar's Scouting Report 2027 big board${src.date?` (up to date ${src.date})`:''}, top ${(STATE.draftClass||[]).length} prospects. Ratings are a model built from board rank and each player's stat line, not a scouting grade.`;
  const year = 2026 + STATE.seasonYear;
  if(year===2027) return `The live big board could not be loaded, so this class uses the backup prospect list. Reload the page before the draft to use the current board.`;
  if(src.type==='cbb') return `This class comes from your CBB GM dynasty: the players it sent to the ${2026+STATE.seasonYear} NBA Draft (saved ${src.date||''}${src.coach?`, coaching ${src.coach}`:''}), in the order they went there. Ratings here are NBA GM's own.`;
  if(src.type==='research') return `Real names from research fill the top of this class. The rest is generated.`;
  return `Generated class. No real scouting data reaches this far out.`;
}
function lotteryNote(){
  const li = STATE.lotteryInfo || {};
  if(li.system==='321') return `3-2-1 lottery: all 16 lottery picks are drawn. Teams that missed the play-in get 3 balls, the three worst records get 2 (and can fall no lower than No. 12), the 9 and 10 seeds get 2, and the 7 vs 8 losers get 1. Round 2 goes by record.`;
  return `Picks 1-4 come from the lottery among the 14 non-playoff teams, 5-14 follow record, and 15-30 go by record among playoff teams. Round 2 goes by record.`;
}
function renderDraftPreview(){
  const year = 2026 + STATE.seasonYear;
  if(year!==2027) return `<div class="card"><h3>${year} Draft</h3><p class="muted">The draft class is set when the draft opens after the playoffs.</p></div>`;
  if(!GSR_BOARD) return `<div class="card"><h3>2027 Draft Class</h3><p class="muted">${GSR_BOARD_STATE==='loading'?'Loading the big board...':'The big board could not be loaded right now.'}</p></div>`;
  const rows = GSR_BOARD.slice(0, 30).map(bp=>`<tr><td class="num">${bp.rank}</td><td><a href="${gsrBase()}players/${bp.id}/" target="_blank" rel="noopener"><b>${esc(bp.name)}</b></a> ${tierTag(bp.tier)}</td><td>${esc(bp.pos||'')}</td><td>${esc(bp.team||'')}</td><td class="num">${bp.age!=null?(+bp.age).toFixed(1):''}</td><td class="small muted">${esc(gsrStatLine(bp))}</td></tr>`).join('');
  return `<div class="card">
    <h3>2027 Draft Class: Gar's Scouting Report Top 30</h3>
    <p class="small muted">The draft opens after the playoffs. The class is the live big board${GSR_BOARD_DATE?` (up to date ${GSR_BOARD_DATE})`:''}, read when the draft starts. <a href="${gsrBase()}" target="_blank" rel="noopener">Full board</a></p>
    <div class="tablewrap"><table><thead><tr><th class="num">Rk</th><th>Prospect</th><th>Pos</th><th>School</th><th class="num">Age</th><th>Stats</th></tr></thead><tbody>${rows}</tbody></table></div>
  </div>`;
}
function renderDraft(){
  if(STATE.phase!=='draft') return renderDraftPreview();
  if(!STATE.draftClass) generateDraftClass();
  if(!STATE.draftLive) startLiveDraft();
  const year = 2026 + STATE.seasonYear;
  const d = STATE.draftLive, slot = currentSlot(), res = slot ? slotOwner(slot) : null;
  const userOn = !!(res && res.owner===STATE.userTeam);
  const scoutLevel = (STATE.frontOffice[STATE.userTeam]||{}).scouting || 0;
  const width = scoutRangeWidth(scoutLevel);
  const scouted = p => {
    const v = ovr2k(p);
    if(width<=2) return ratingSpan(v);
    const h = Math.round(width/2);
    return `<span class="muted mono">${clamp(v-h,25,99)}-${clamp(v+h,25,99)}</span>`;
  };
  const potCell = p => `<span class="badge" title="Potential${width>6?' (rough read: more scouting budget sharpens it)':''}">${width>6?'~':''}${potGrade(pot2k(p))}</span>`;
  const via = s => { const r = slotOwner(s); return r.forfeited ? '' : (r.owner!==s.orig ? ` <span class="tiny muted">via ${teamInfo(s.orig).abbr}</span>` : ''); };
  const clock = d.done
    ? `<div class="gm-clock done"><b>The ${year} Draft is complete.</b> <span>Review the picks, then continue to free agency.</span></div>`
    : `<div class="gm-clock ${userOn?'you':''}"><span class="gm-pk">R${slot.round} · No. ${slot.pick}</span> ${teamCrest(res.owner,24)} <b>${teamName(res.owner)}</b>${via(slot)} <span>${userOn?'You are on the clock. Pick a player below.':'is on the clock.'}</span></div>`;
  const av = availableProspects();
  const showGsr = (STATE.draftSource||{}).type==='gsr';
  const board = av.map(p=>`<tr${p.gsr&&p.gsr.ret?' class="gm-ret"':''}>
      <td class="num">${p.gsr?p.gsr.rank:p.boardRank}</td>
      <td class="nm"><span class="click" data-player="${p.uid}"><b>${p.name}</b></span> ${p.gsr?tierTag(p.gsr.tier):''}${p.gsr&&p.gsr.ret?' <span class="badge" title="Zach\'s take: should go back for another year">ANOTHER YEAR</span>':''}
        <span class="sub">${p.college?esc(p.college):''}${p.height_in?` · ${fmtHt(p.height_in)}`:''}${p.gsr&&p.gsr.line?` · ${esc(p.gsr.line)}`:''}</span></td>
      <td>${p.pos}</td><td class="num">${p.age}</td>
      <td class="num" style="white-space:nowrap">${scouted(p)}</td><td class="num" style="white-space:nowrap">${potCell(p)}</td>
      <td class="act">${userOn?`<button class="small primary" data-draftpick="${p.uid}">Draft</button>`:''} ${prospectReportLink(p)}</td>
    </tr>`).join('');
  const orderRows = d.slots.map((s,i)=>{
    const made = d.picks.find(x=>x.overall===s.overall);
    const cur = !d.done && i===d.idx;
    const team = made ? made.team : slotOwner(s).owner;
    const pick = made ? (made.forfeited ? '<span class="muted">Forfeited</span>' : `<span class="click" data-player="${made.uid}">${made.name}</span> <span class="tiny muted">#${made.boardRank}</span>`) : (cur ? '<b>On the clock</b>' : '');
    return `<tr class="${cur?'gm-cur':''} ${team===STATE.userTeam?'gm-mine':''}"><td class="num">${s.overall}</td><td>${team?`${teamCrest(team,16)} ${teamInfo(team).abbr}`:'-'}${made&&!made.forfeited&&made.team!==s.orig?` <span class="tiny muted">via ${teamInfo(s.orig).abbr}</span>`:''}</td><td>${pick}</td></tr>`;
  }).join('');
  const lot = (STATE.lotteryInfo||{}).system==='321' && STATE.lotteryInfo.teams ? (()=>{
    const order = draftOrder(); const lab = {releg:'3 worst', out:'Missed play-in', pi910:'9/10 seed', pi78:'Lost 7 vs 8'};
    return `<details class="gm-lot"><summary>Lottery results</summary><table><thead><tr><th class="num">Pick</th><th>Team</th><th>Status</th><th class="num">Balls</th></tr></thead><tbody>${
      order.slice(0,16).map((k,i)=>{ const x = STATE.lotteryInfo.teams.find(t=>t.key===k)||{}; return `<tr><td class="num">${i+1}</td><td>${teamCrest(k,16)} ${teamInfo(k).abbr}</td><td class="small">${lab[x.status]||''}</td><td class="num">${x.balls||''}</td></tr>`; }).join('')
    }</tbody></table></details>`; })() : '';
  return `${clock}
  <div class="gm-draft">
    <div class="card">
      <div class="flexrow" style="justify-content:space-between"><h3 style="margin:0">Available prospects</h3>${showGsr?`<a class="small" href="${gsrBase()}" target="_blank" rel="noopener">Open the big board</a>`:''}</div>
      <p class="tiny muted">${draftSourceNote()} Your scouting staff (level ${scoutLevel}/5, see Front Office) ${width<=2?'reads exact ratings.':'reads ratings as a range. More scouting budget tightens it.'}</p>
      <div class="tablewrap gm-avail"><table><thead><tr><th class="num">Rk</th><th>Prospect</th><th>Pos</th><th class="num">Age</th><th class="num">OVR</th><th class="num">POT</th><th></th></tr></thead>
      <tbody>${board || '<tr><td colspan="7" class="muted">No prospects left.</td></tr>'}</tbody></table></div>
    </div>
    <div class="card">
      <h3>Draft order</h3>
      <p class="tiny muted">${lotteryNote()}${year===2027&&gsrReady()?' 2027 pick ownership follows the site\'s pick tracker, unless a pick was traded in this game.':''}</p>
      ${lot}
      <div class="tablewrap gm-order"><table><thead><tr><th class="num">No.</th><th>Team</th><th>Pick</th></tr></thead><tbody>${orderRows}</tbody></table></div>
    </div>
  </div>`;
}
function prospectBlurb(p){
  if(p.gsr){
    const g = p.gsr;
    return `<div class="gm-gsr">
      <div class="gm-gsr-hd"><b>Gar's Scouting Report</b> <span>No. ${g.rank} on the 2027 board</span> ${tierTag(g.tier)} ${g.ret?'<span class="badge">ANOTHER YEAR</span>':''}</div>
      <p class="small">${p.college?`<b>${esc(p.college)}</b>${g.cls?` · ${esc(g.cls)}`:''}. `:''}${g.line?esc(g.line):''}</p>
      ${p.scoutNote?`<p class="small muted">${esc(p.scoutNote)}</p>`:''}
      ${g.boom||g.proj||g.bust?`<p class="small"><b>Comps:</b> Boom ${esc(g.boom)} · Projection ${esc(g.proj)} · Bust ${esc(g.bust)}</p>`:''}
      ${g.swing?`<p class="small"><b>Swing factor:</b> ${esc(g.swing)}</p>`:''}
      ${g.id?`<p class="small"><a href="${gsrBase()}players/${g.id}/" target="_blank" rel="noopener">Full scouting report</a></p>`:''}
    </div>`;
  }
  if(p.real) return `<p class="small"><span class="badge">Real prospect</span> <span class="muted">${p.college?p.college+'. ':''}${p.scoutNote||'Real draft prospect.'}</span></p>`;
  return p.isProspect ? `<p class="small muted">Generated prospect, not a real player.</p>` : '';
}
