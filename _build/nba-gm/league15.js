/* ---------- pass 15: draft-night trading, pick values by slot, gems and busts, 2K depth chart, FA last-day fix ---------- */

/* roster limit: 21 in the offseason and on draft night (the real NBA offseason limit), 15 the rest of the year */
function rosterCap(){ return STATE && ['offseason','draft'].includes(STATE.phase) ? 21 : 15; }
const __tradeLegality15 = window.tradeLegality;
window.tradeLegality = function(tk, out, inc){
  const r = __tradeLegality15.apply(this, arguments);
  if(rosterCap() > 15){
    const n = standardCount(tk) - (out||[]).filter(p=>!p.two_way).length + (inc||[]).filter(p=>!p.two_way).length;
    r.reasons = r.reasons.filter(x=>!/over 15 players/.test(x));
    if(n > rosterCap()) r.reasons.push(`This would put the roster over ${rosterCap()} players. Waive someone first.`);
    r.legal = r.reasons.length===0;
  }
  return r;
};

/* ---------- where a pick lands ---------- */
let SLOT_CACHE = {key:null, slots:null};
function draftSlotsNow(){
  if(STATE.draftLive && STATE.draftLive.slots) return STATE.draftLive.slots;
  if(!STATE.draftOrder) return null;   // the lottery hasn't been drawn
  const key = STATE.seasonYear + '|' + STATE.draftOrder.join();
  if(SLOT_CACHE.key!==key){ SLOT_CACHE = {key, slots: buildDraftSlots()}; }
  return SLOT_CACHE.slots;
}
// exact slot once the order is set, null before that
function pickSlot(pk){
  if(!pk || pk.year!==1) return null;
  const slots = draftSlotsNow(); if(!slots) return null;
  const s = slots.find(x=>x.round===pk.round && x.orig===pk.from);
  return s ? s.pick : null;
}
// where it projects before the lottery: by record, worst first
function pickProjectedSlot(pk){
  if(!pk || pk.year!==1) return null;
  if(STATE.phase==='preseason' || (STATE.phase==='regular' && STATE.day < 10)) return null;
  return (projectedSlots()[pk.from]) || null;
}
// trade value of the prospect a team would likely take at an exact slot
function prospectAtSlotValue(round, pick){
  const cls = STATE.draftClass; if(!cls || !cls.length) return 0;
  const av = cls.filter(p=>!p.drafted).sort((a,b)=>a.boardRank-b.boardRank);
  const overall = round===1 ? pick : 30 + pick;
  const done = STATE.draftLive ? STATE.draftLive.idx : 0;
  const p = av[Math.max(0, overall - 1 - done)]; if(!p) return 0;
  const rookie = Object.assign({}, p, {salary: round===1 ? rookieScaleSalary(pick) : CBA.TWO_WAY, rookie_scale: round===1, years_remaining: round===1 ? 4 : 2, yos:0, team:null});
  try { return playerTradeValue(rookie); } catch(e){ return 0; }
}
const __pickRaw15 = window.pickTradeValueRaw;
window.pickTradeValueRaw = function(pk){
  const slot = pickSlot(pk);
  if(slot){
    const base = pk.round===1 ? slotValue(slot) : 0.25 + 0.25*Math.exp(-(slot-1)/8);
    let v = Math.max(base, Math.min(0.85*prospectAtSlotValue(pk.round, slot), base*1.6));   // a deep class lifts a pick, within reason
    if(pk.round===1 && pk.protection && pk.protection.type==='top' && slot<=pk.protection.n) v = 0.05;   // it stays home
    return v;
  }
  if(pk.round===2 && pk.year===1){   // second-rounders: early ones are worth more
    const proj = pickProjectedSlot(pk);
    if(proj) return 0.25 + 0.25*Math.exp(-(proj-1)/8);
  }
  return __pickRaw15.apply(this, arguments);
};

/* pick labels show the slot: "No. 4" once the order is set, "proj. No. 9" before */
const __pickLabel15 = window.pickLabelUI;
window.pickLabelUI = function(pk, tk){
  const html = __pickLabel15.apply(this, arguments);
  const exact = pickSlot(pk), proj = exact ? null : pickProjectedSlot(pk);
  const n = exact || proj; if(!n) return html;
  const overall = pk.round===1 ? n : 30 + n;
  const tag = exact ? `No. ${overall}` : `proj. No. ${overall}`;
  return html + ` <span class="badge" title="${exact ? 'Draft slot' : 'Where it would land if the season ended today'}" style="${exact ? 'color:var(--accent);border-color:var(--accent)' : ''}">${tag}</span>`;
};

/* ---------- gems and busts: a prospect's real ceiling is hidden on draft night ---------- */
function rollDev(rank){
  const r = Math.random();
  const [gem, bust] = rank<=14 ? [0.08, 0.20] : rank<=30 ? [0.12, 0.14] : [0.10, 0.08];
  if(r < gem) return {dev:'gem', shift: randInt(6, 12)};
  if(r < gem + bust) return {dev:'bust', shift: -randInt(9, 15)};
  return null;
}
const __genClass15 = window.generateDraftClass;
window.generateDraftClass = function(){
  const r = __genClass15.apply(this, arguments);
  (STATE.draftClass||[]).forEach(p=>{ if(p.devHidden===undefined){ const d = rollDev(p.boardRank||30); p.devHidden = d ? d.dev : null; p.devShift = d ? d.shift : 0; p.devApplied = 0; } });
  return r;
};
const __progress15 = window.progressPlayer;
window.progressPlayer = function(p, devLevel){
  if(p.devHidden && p.age<=25 && Math.abs(p.devApplied||0) < Math.abs(p.devShift||0)){
    const left = p.devShift - (p.devApplied||0);
    const step = Math.sign(left) * Math.min(Math.abs(left), p.devHidden==='bust' ? randInt(4, 6) : randInt(3, 5));
    p.potential = clamp((p.potential||p.ovr) + step, Math.max(25, p.devHidden==='bust' ? p.ovr - 2 : p.ovr), 99);
    p.devApplied = (p.devApplied||0) + step;
  }
  const r = __progress15.apply(this, arguments);
  if(p.devHidden==='bust' && !p.devDone && p.age<=24) p.ovr = clamp(p.ovr - randInt(0, 2), 25, 99);   // the jump never comes
  if(p.devHidden==='gem' && !p.devDone && p.age<=24) p.ovr = clamp(p.ovr + randInt(0, 2), 25, 99);
  if(p.devHidden && !p.devRevealed && (p.yos||0) >= 1 && Math.abs(p.devApplied||0) >= 6 && p.draft_pick){
    p.devRevealed = true;
    const yr = p.draftYear || (2026 + STATE.seasonYear - (p.yos||1));
    if(p.devHidden==='gem') logNews(`${p.name} is looking like a steal: the No. ${p.draft_pick} pick has blown past his draft-night scouting report.`);
    else logNews(`${p.name} is trending toward a bust: the No. ${p.draft_pick} pick hasn't developed the way scouts projected.`);
  }
  if(Math.abs(p.devApplied||0) >= Math.abs(p.devShift||0)) p.devDone = true;
  return r;
};
function devBadge(p){
  if(!p || !p.devRevealed) return '';
  return p.devHidden==='gem' ? ` <span class="badge" style="color:var(--gm-good);border-color:var(--gm-good)" title="Developing well past his draft projection">DRAFT GEM</span>`
    : ` <span class="badge" style="color:var(--gm-bad);border-color:var(--gm-bad)" title="Not developing like his draft projection">BUST RISK</span>`;
}
(window.AFTER_RENDER_HOOKS ||= []).push(function(){
  if(!VIEWPLAYER) return;
  const p = STATE.players.find(x=>x.uid===VIEWPLAYER); if(!p || !p.devRevealed) return;
  const h = document.querySelector('.main h1, .main h2'); if(h && !h.querySelector('.devb')) h.insertAdjacentHTML('beforeend', `<span class="devb">${devBadge(p)}</span>`);
});
// draft class page: who turned out to be a gem or a bust in past drafts
(window.AFTER_RENDER_HOOKS ||= []).push(function(){
  if(NAV!=='draft' || VIEWPLAYER || STATE.phase==='draft') return;
  const list = STATE.players.filter(p=>p.devRevealed && !p.retired).sort((a,b)=>(a.draft_pick||99)-(b.draft_pick||99));
  if(!list.length) return;
  const top = document.querySelector('.main .topbar'); if(!top) return;
  top.insertAdjacentHTML('afterend', `<div class="card"><h3>Gems and busts</h3><p class="tiny muted">Every draft has a few. Scouting reports miss on some players, high and low.</p>
    <div class="tablewrap"><table><thead><tr><th>Player</th><th>Pick</th><th>Team</th><th class="num">OVR</th><th>Verdict</th></tr></thead><tbody>
    ${list.slice(0, 12).map(p=>`<tr><td><span class="click plink" data-player="${p.uid}">${p.name}</span></td><td>No. ${p.draft_pick}</td><td>${p.team ? teamInfo(p.team).abbr : 'FA'}</td><td class="num">${ovr2k(p)}</td><td>${devBadge(p)}</td></tr>`).join('')}
    </tbody></table></div></div>`);
  document.querySelectorAll('.main [data-player]').forEach(e=>{ if(!e.onclick) e.onclick = ()=>{ VIEWPLAYER = e.dataset.player; render(); }; });
});

/* ---------- 2K depth chart: five starters by position, then the bench ---------- */
const SLOT_POS = ['PG','SG','SF','PF','C'];
const POS_IDX = {PG:0, SG:1, SF:2, PF:3, C:4, G:0.5, F:2.5, 'G-F':1.5, 'F-C':3.5};
function posFitPenalty(pos, slot){ const d = Math.abs((POS_IDX[pos]!=null ? POS_IDX[pos] : 2) - slot); return d<=0.5 ? d*2 : d<=1 ? 2 : d<=2 ? 6 : d<=3 ? 12 : 18; }
// best five by overall and fit at PG, SG, SF, PF, C (small DP over the top eight)
function bestStarters(cands){
  const n = Math.min(8, cands.length); if(n<5) return cands.slice(0, 5);
  const c = cands.slice(0, n);
  let dp = new Map([[0, {s:0, pick:[]}]]);
  for(let slot=0; slot<5; slot++){
    const nx = new Map();
    dp.forEach((v, mask)=>{ for(let i=0; i<n; i++){ if(mask & (1<<i)) continue; const m2 = mask | (1<<i), s = v.s + c[i].ovr - posFitPenalty(c[i].pos, slot);
      const cur = nx.get(m2); if(!cur || s > cur.s) nx.set(m2, {s, pick:[...v.pick, c[i]]}); } });
    dp = nx;
  }
  let best = null; dp.forEach(v=>{ if(!best || v.s > best.s) best = v; });
  return best.pick;
}
const DEPTH_CACHE = new Map();
const __effOrder15 = window.effectiveRosterOrder;
window.effectiveRosterOrder = function(tk, roster){
  const custom = STATE.depthChart && STATE.depthChart[tk];
  const byOvr = roster.slice().sort((a,b)=>b.ovr-a.ovr);
  if(!custom || !custom.length){
    const key = tk + '|' + roster.map(p=>p.uid+p.ovr+p.pos).join(',');
    let order = DEPTH_CACHE.get(key);
    if(!order){
      const st = bestStarters(byOvr);
      order = [...st, ...byOvr.filter(p=>!st.includes(p))];
      if(DEPTH_CACHE.size > 400) DEPTH_CACHE.clear();
      DEPTH_CACHE.set(key, order);
    }
    return order.filter(p=>roster.includes(p)).length===roster.length ? order.map(p=>roster.find(x=>x.uid===p.uid)) : __effOrder15.apply(this, arguments);
  }
  // your order: the first five hold PG to C; an injured starter's spot goes to the best fit off the bench
  const byUid = {}; roster.forEach(p=>byUid[p.uid] = p);
  const used = new Set(), starters = [];
  for(let s=0; s<5; s++){ const p = byUid[custom[s]]; starters[s] = p || null; if(p) used.add(p.uid); }
  const benchOrder = [...custom.slice(5).map(u=>byUid[u]).filter(Boolean), ...byOvr.filter(p=>!custom.includes(p.uid))].filter(p=>!used.has(p.uid));
  for(let s=0; s<5; s++){
    if(starters[s]) continue;
    const cand = benchOrder.filter(p=>!used.has(p.uid)).slice(0, 6).sort((a,b)=>(b.ovr - posFitPenalty(b.pos, s)) - (a.ovr - posFitPenalty(a.pos, s)))[0];
    if(cand){ starters[s] = cand; used.add(cand.uid); }
  }
  return [...starters.filter(Boolean), ...benchOrder.filter(p=>!used.has(p.uid))];
};
function setDepthSlot(tk, slot, uid){
  const order = depthChartOrder(tk).map(p=>p.uid);
  const from = order.indexOf(uid); if(from<0) return;
  const cur = order[slot]; order[slot] = uid; order[from] = cur;
  STATE.depthChart[tk] = order; saveGame();
}
window.renderDepthChartCard = function(tk){
  const order = depthChartOrder(tk), isCustom = !!(STATE.depthChart[tk] && STATE.depthChart[tk].length);
  const btns = (p,i)=>`<button class="small" data-depthmove="${p.uid}" data-dir="-1" ${i===0?'disabled':''} title="Move up">&#9650;</button>
        <button class="small" data-depthmove="${p.uid}" data-dir="1" ${i===order.length-1?'disabled':''} title="Move down">&#9660;</button>`;
  const starters = order.slice(0, 5).map((p,i)=>{
    const off = p.pos!==SLOT_POS[i] ? ` <span class="tiny" style="color:var(--gm-bad)">plays ${p.pos}</span>` : '';
    return `<tr><td class="mono"><b>${SLOT_POS[i]}</b></td>
      <td><select class="teamselect" data-depthslot="${i}" aria-label="Starting ${SLOT_POS[i]}">${order.map(x=>`<option value="${x.uid}" ${x.uid===p.uid?'selected':''}>${x.name} · ${x.pos} · ${ovr2k(x)}</option>`).join('')}</select>${off}</td>
      <td><span class="badge" style="color:var(--gm-good);border-color:var(--gm-good)">STARTER</span></td><td class="center">${btns(p,i)}</td></tr>`;
  }).join('');
  const bench = order.slice(5).map((p,j)=>{ const i = j+5, inRot = i<9;
    return `<tr style="${inRot?'':'opacity:.6'}"><td class="mono">${i+1}</td>
      <td>${playerAvatar(p,20)} ${p.name} <span class="muted small">${p.pos} · OVR ${ratingSpan(ovr2k(p))}</span>${p.injuryWeeks>0?' <span class="tiny" style="color:var(--gm-bad)">injured</span>':''}</td>
      <td>${inRot?`<span class="badge">BENCH</span>`:'<span class="muted tiny">reserve, rarely plays</span>'}</td><td class="center">${btns(p,i)}</td></tr>`; }).join('');
  return `<div class="card">
    <div class="flexrow"><h3 style="margin:0">Depth Chart</h3><span class="spacer"></span>
      ${isCustom?`<button class="small" id="btnResetDepthChart">Reset to auto</button>`:`<span class="muted small">Auto: best five by position, then bench by overall</span>`}</div>
    <p class="tiny muted">Starters go PG, SG, SF, PF, C. Pick a starter at each spot or use the arrows. Bench players 6 to 9 make the rotation, in order of minutes. If a starter is hurt, the best fit off the bench takes his spot.</p>
    <div class="tablewrap"><table><thead><tr><th>Spot</th><th>Player</th><th>Role</th><th class="center">Reorder</th></tr></thead>
    <tbody>${starters}<tr><td colspan="4" class="tiny muted" style="padding-top:10px"><b>Bench</b></td></tr>${bench}</tbody></table></div>
  </div>`;
};
(window.AFTER_RENDER_HOOKS ||= []).push(function(){
  document.querySelectorAll('[data-depthslot]').forEach(s=>s.onchange = e=>{ setDepthSlot(VIEWTEAM || STATE.userTeam, +s.dataset.depthslot, e.target.value); render(); });
});

/* ---------- free agency: no stars for the minimum on the last day ---------- */
const __faScore15 = window.faScore;
window.faScore = function(p, offer){
  const dem = faDemand(p, offer.team), money = offer.salary / Math.max(1, dem), o = ovr2k(p);
  const floor = o >= 82 ? 0.8 : o >= 76 ? 0.6 : o >= 70 ? 0.4 : 0;
  if(money < floor) return -999;
  return __faScore15.apply(this, arguments);
};
const __faDemand15 = window.faDemand;
window.faDemand = function(p, tk){
  const r = __faDemand15.apply(this, arguments);
  if(STATE.phase!=='regular') return r;
  const o = ovr2k(p), keep = o >= 82 ? 0.75 : o >= 76 ? 0.5 : 0;   // good players don't fall to the minimum in season
  if(!keep) return r;
  const full = estimateFAAsk(p) * (tk && !isHuman(tk) ? 1 : gameDiff().faAsk);
  return Math.max(r, Math.round(full*keep/50000)*50000);
};

/* ---------- CPU offers to you: legal ones only ---------- */
const __buildOffer15 = window.buildCpuOfferForUser;
window.buildCpuOfferForUser = function(cpu){
  const d = __buildOffer15.apply(this, arguments);
  if(!d) return d;
  return tradeGoesThrough(STATE.userTeam, cpu, d.getP, d.getK, d.giveP, d.giveK) ? d : null;
};

/* ---------- draft night: shop your pick, and teams call to move up ---------- */
function userPickOnClock(){
  const s = STATE.phase==='draft' ? currentSlot() : null; if(!s) return null;
  const own = slotOwner(s); if(own.owner!==STATE.userTeam || own.pickIdx<0) return null;
  const t = STATE.teams.find(x=>x.key===own.holderKey); return t ? t.picks[own.pickIdx] : null;
}
function userDraftPicks(){
  const me = STATE.teams.find(t=>t.key===STATE.userTeam);
  return me.picks.filter(pk=>pk.year===1 && pickSlot(pk));
}
// a CPU team with a later pick offers that pick plus a sweetener to move up to yours
function draftNightOffers(){
  if(STATE.phase!=='draft' || !STATE.draftLive || STATE.draftLive.done) return;
  const mine = userPickOnClock(); if(!mine) return;
  STATE.draftOffersFor ||= {};
  const key = STATE.seasonYear + '-' + mine.id; if(STATE.draftOffersFor[key]) return;
  STATE.draftOffersFor[key] = true;
  STATE.tradeOffers ||= [];
  const mySlot = pickSlot(mine), user = STATE.userTeam;
  const teams = STATE.teams.filter(t=>!isHuman(t.key) && t.picks.some(pk=>pk.year===1 && pk.round===1 && (pickSlot(pk)||99) > mySlot)).sort(()=>Math.random()-0.5);
  let made = 0;
  for(const t of teams){
    if(made>=2) break;
    const later = t.picks.filter(pk=>pk.year===1 && pickSlot(pk) && pickSlot(pk) > mySlot && !pk.frozen).sort((a,b)=>pickSlot(a)-pickSlot(b));
    const future = t.picks.filter(pk=>(pk.year>1 || pk.round===2) && !pk.frozen).sort((a,b)=>pickTradeValue(b)-pickTradeValue(a)).slice(0, 6);
    if(!later.length) continue;
    const extra = [...later.slice(1, 2), ...future];
    const combos = [[later[0]], ...extra.map(f=>[later[0], f])];
    extra.forEach((a,i)=>extra.slice(i+1).forEach(b=>combos.push([later[0], a, b])));
    const youGive = sideValue([], [mine], user);
    // the best package they'd still sign off on; you decide if it's enough
    const ok = combos.map(give=>({give, get: sideValue([], give, user)})).filter(x=>x.get >= youGive*0.5).sort((a,b)=>b.get-a.get);
    for(const {give} of ok){
      const ratio = cpuDealRatio(t.key, [], [mine], [], give);
      if(ratio >= 1.0 && tradeGoesThrough(user, t.key, [], [mine], [], give)){   // their own offer: fair to them is enough
        STATE.tradeOffers.push({id: uid(), cpuTeam:t.key, draftNight:true, giveP:[], giveK:give.map(k=>k.id), getP:[], getK:[mine.id], day:STATE.day, expiresDay:STATE.day+1});
        logNews(`📨 Draft night: the ${teamName(t.key)} want to move up to your No. ${mySlot} pick.`);
        made++; break;
      }
    }
  }
}
// draft-night offers go away when the draft ends
const __finishDraft15 = window.finishDraft;
window.finishDraft = function(){
  if(STATE.tradeOffers) STATE.tradeOffers = STATE.tradeOffers.filter(o=>!o.draftNight);
  return __finishDraft15.apply(this, arguments);
};
(window.AFTER_RENDER_HOOKS ||= []).push(function(){
  if(STATE.phase!=='draft' || NAV!=='draft' || VIEWPLAYER) return;
  draftNightOffers();
  const mine = userDraftPicks(), top = document.querySelector('.main .topbar');
  if(!top || !mine.length) return;
  const offers = (STATE.tradeOffers||[]).filter(o=>o.draftNight).length;
  top.insertAdjacentHTML('afterend', `<div class="card"><div class="flexrow" style="gap:8px;flex-wrap:wrap"><b>Trades are open on draft night.</b>
    <span class="small muted">Your picks: ${mine.map(pk=>pickLabelUI(pk, STATE.userTeam)).join(', ')}</span><span class="spacer"></span>
    ${offers ? `<button id="btnDraftOffers">${offers} offer${offers===1?'':'s'} for your pick</button>` : ''}
    <button id="btnShopPick">Shop my picks</button><button id="btnDraftTrade">Trade Machine</button></div></div>`);
  const b = id => document.getElementById(id);
  if(b('btnShopPick')) b('btnShopPick').onclick = ()=>{ TF_UI.offerUids = []; TF_UI.offerPickIds = mine.map(pk=>pk.id); TF_UI.need = 'any'; TF_UI.results = findTrades(TF_UI.offerUids, TF_UI.offerPickIds, TF_UI.need); NAV = 'tradefinder'; render(); };
  if(b('btnDraftTrade')) b('btnDraftTrade').onclick = ()=>{ NAV = 'trade'; render(); };
  if(b('btnDraftOffers')) b('btnDraftOffers').onclick = ()=>{ NAV = 'trade'; render(); };
});

/* ---------- trade finder: target a draft pick ---------- */
function findTradesForPick(pickId){
  const holder = STATE.teams.find(t=>t.picks.some(pk=>pk.id===pickId)); if(!holder || isHuman(holder.key)) return [];
  const target = holder.picks.find(pk=>pk.id===pickId), teamA = STATE.userTeam, teamB = holder.key, A = STATE.teams.find(t=>t.key===teamA);
  if(target.frozen) return [];
  const mine = rosterOf(teamA).filter(p=>!recentlySigned(p) && p.tradeStatus!=='untouchable').sort((a,b)=>playerTradeValue(b)-playerTradeValue(a)).slice(0, 9);
  const picks = A.picks.filter(pk=>!pk.frozen).sort((a,b)=>pickTradeValue(b)-pickTradeValue(a)).slice(0, 6);
  const assets = [...mine.map(p=>({type:'player', item:p})), ...picks.map(k=>({type:'pick', item:k}))];
  // a team over the cap has to send salary back to take a player, so offer their cheap contracts as filler
  const filler = rosterOf(teamB).filter(p=>!p.two_way && !recentlySigned(p) && p.tradeStatus!=='untouchable' && !isTeamCornerstone(p, teamB)).sort((a,b)=>a.salary-b.salary).slice(0, 4);
  const getOptions = [[], ...filler.map(x=>[x])];
  const out = [];
  assetCombos(assets, 3).forEach(combo=>{
    const giveP = combo.filter(a=>a.type==='player').map(a=>a.item), giveK = combo.filter(a=>a.type==='pick').map(a=>a.item);
    for(const getP of (giveP.length ? getOptions : [[]])){
      if(!tradeGoesThrough(teamA, teamB, giveP, giveK, getP, [target])) continue;
      const cpuRatio = cpuDealRatio(teamB, giveP, giveK, getP, [target]);
      if(cpuRatio < tradeAcceptMin()) continue;
      const give = sideValue(giveP, giveK, teamA), get = sideValue(getP, [target], teamA);
      out.push({teamB, giveP, giveK, getP, getK:[target], cost:give, gradeA:{ratio:give>0.05?get/give:2, label:tradeGradeLabel(give>0.05?get/give:2)}, gradeB:{ratio:cpuRatio, label:tradeGradeLabel(cpuRatio)}});
      break;
    }
  });
  return pickFinderResults(out);
}
const __fTarget15 = window.findTradesForTarget;
window.findTradesForTarget = function(id){
  if(typeof id==='string' && id.startsWith('pick:')){ SUGGESTING++; try { return findTradesForPick(id.slice(5)); } finally { SUGGESTING--; } }
  return __fTarget15.apply(this, arguments);
};
const __tfCard15 = window.targetFinderCard;
window.targetFinderCard = function(){
  const html = __tfCard15.apply(this, arguments);
  const picks = [];
  STATE.teams.filter(t=>!isHuman(t.key)).forEach(t=>t.picks.forEach(pk=>{ if(pk.round===1 && pk.year<=3 && !pk.frozen) picks.push({t, pk}); }));
  picks.sort((a,b)=>a.pk.year-b.pk.year || (pickSlot(a.pk)||pickProjectedSlot(a.pk)||15) - (pickSlot(b.pk)||pickProjectedSlot(b.pk)||15) || pickTradeValue(b.pk)-pickTradeValue(a.pk));
  const lab = ({t, pk})=>{ const n = pickSlot(pk) || pickProjectedSlot(pk); const yr = 2026+STATE.seasonYear+pk.year-1;
    return `${t.key} holds ${yr} 1st${pk.from!==t.key ? ' (via '+pk.from+')' : ''}${n ? (pickSlot(pk) ? ' · No. '+n : ' · proj. No. '+n) : ''}${pk.protection ? ' · protected' : ''}`; };
  const group = `<optgroup label="First-round picks">${picks.map(x=>`<option value="pick:${x.pk.id}" ${TF_TARGET.uid==='pick:'+x.pk.id?'selected':''}>${lab(x)}</option>`).join('')}</optgroup>`;
  return html.replace('<option value="">Choose a player</option>', '<option value="">Choose a player or pick</option><optgroup label="Players">')
             .replace('</select>', '</optgroup>' + group + '</select>')
             .replace('Find a deal for a player', 'Find a deal for a player or pick');
};
