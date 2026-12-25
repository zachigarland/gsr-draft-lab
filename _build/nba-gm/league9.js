/* ---------- Difficulty pass (Dec 25, 2026) ----------
   Easy, Medium and Hard change the same things everywhere, and only for your team: trades, free
   agent and extension prices, the sim (Easy only), ownership's patience and scouting. Business
   between CPU teams always runs at Medium, so the league around you behaves the same on every
   setting. Difficulty can be changed any time in League Settings. */

Object.assign(DIFFICULTY.easy,   {ownerStart:10,  ownerExp:-3, ownerLoss:0.6, ownerWin:1.25, scoutFog:-2, scoutPts:1, jobOffers:4,
  note:'CPU teams take fair trades and part with stars more easily. Free agents ask about 10% less and like your team more. Ownership is patient. Your team gets a small boost in the sim. Scouting reads are sharper.'});
Object.assign(DIFFICULTY.medium, {ownerStart:0,   ownerExp:0,  ownerLoss:1,   ownerWin:1,    scoutFog:0,  scoutPts:0, jobOffers:3,
  note:'CPU teams need to win the trade by their own read. Free agents ask their market price. Ownership judges you on the wins your roster should get. Like 2K\'s default.'});
Object.assign(DIFFICULTY.hard,   {ownerStart:-10, ownerExp:3,  ownerLoss:1.3, ownerWin:0.85, scoutFog:2,  scoutPts:0, jobOffers:2,
  note:'CPU teams want a clear win and guard their stars and their draft picks. Free agents ask about 10% more and are choosier. Ownership expects more wins and runs out of patience faster. Scouting reads are rougher. The sim plays it straight.'});
const DIFF_ORDER = ['easy', 'medium', 'hard'];

/* CPU-to-CPU trades are judged at Medium whatever your setting or trade slider */
let DIFF_NEUTRAL = 0;
const __gameDiff9 = window.gameDiff;
window.gameDiff = function(){ return DIFF_NEUTRAL ? DIFFICULTY.medium : __gameDiff9.apply(this, arguments); };
const __accept9 = window.tradeAcceptMin;
window.tradeAcceptMin = function(){ return DIFF_NEUTRAL ? DIFFICULTY.medium.tradeMin : __accept9.apply(this, arguments); };
const __cpuCpu9 = window.attemptCpuToCpuTrade;
window.attemptCpuToCpuTrade = function(){ DIFF_NEUTRAL++; try { return __cpuCpu9.apply(this, arguments); } finally { DIFF_NEUTRAL--; } };

/* ownership: expectations, starting job security and how hard a season moves it */
function seatExpected(k){ return clamp(Math.round(expectedWinsFor(k) + (gameDiff().ownerExp||0)), 8, 70); }
function seatStart(base){ return clamp(base + (gameDiff().ownerStart||0), 5, 100); }
const __seat9 = window.evaluateGMSeat;
window.evaluateGMSeat = function(){
  const seat = STATE.gmSeat; if(!seat) return __seat9.apply(this, arguments);
  const D = gameDiff(), before = seat.confidence;
  seat.confidence = 50;                       // headroom so the original's change isn't clipped at 0 or 100
  const r = __seat9.apply(this, arguments);
  const raw = seat.confidence - 50;
  seat.confidence = clamp(Math.round(before + raw*(raw<0 ? D.ownerLoss : D.ownerWin)), 0, 100);
  seat.lastChange = seat.confidence - before;
  if(seat.confidence<=0 && !seat.fired){ seat.fired = true; logNews(`Ownership has fired you as GM of the ${teamName(STATE.userTeam)}.`); }
  // ownership's end-of-season message reads the updated job security
  if(STATE.ownerMsgSeason2 !== STATE.seasonYear){
    STATE.ownerMsgSeason2 = STATE.seasonYear;
    STATE.ownerMsg = {season:STATE.seasonLabel, text:ownerMessage()};
    logNews(`A message from ownership: ${STATE.ownerMsg.text}`);
  }
  return r;
};

/* new league: starting job security by difficulty, and the season's difficulty record */
const __newGame9 = window.newGame;
window.newGame = function(){
  const r = __newGame9.apply(this, arguments);
  if(STATE && STATE.gmSeat){ STATE.gmSeat.confidence = seatStart(65); STATE.gmSeat.expectedWins = seatExpected(STATE.userTeam); }
  if(STATE){ STATE.diffSeasonMin = DIFF_ORDER.indexOf(STATE.difficulty||'medium'); enforceCpuRosters(); }
  return r;
};
const __roll9 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){
  const r = __roll9.apply(this, arguments);
  STATE.diffSeasonMin = DIFF_ORDER.indexOf(STATE.difficulty||'medium');
  return r;
};
function setDifficulty(k){
  if(!DIFFICULTY[k] || k===STATE.difficulty) return;
  STATE.difficulty = k;
  STATE.diffSeasonMin = Math.min(STATE.diffSeasonMin ?? 2, DIFF_ORDER.indexOf(k));
  STATE.tradeVersion = (STATE.tradeVersion||0) + 1;
  logNews(`Difficulty changed to ${DIFFICULTY[k].label}.`);
  saveGame(); render();
}

/* scouting: sharper reads on Easy, rougher on Hard */
const __scoutRange9 = window.scoutRangeWidth;
window.scoutRangeWidth = function(){ return clamp(__scoutRange9.apply(this, arguments) + (gameDiff().scoutFog||0), 2, 14); };

/* a title with the whole season on Hard */
ACHIEVEMENTS.push({id:'hardtitle', label:'Hall of Fame GM', desc:'Win the title with the whole season on Hard.'});
const __ach9 = window.checkSeasonAchievements;
window.checkSeasonAchievements = function(){
  const r = __ach9.apply(this, arguments);
  if(STATE.playoffs && STATE.playoffs.champion===STATE.userTeam && (STATE.diffSeasonMin ?? DIFF_ORDER.indexOf(STATE.difficulty||'medium'))===2) earn('hardtitle');
  return r;
};

/* League Settings: pick a difficulty and see what each one changes */
function difficultyCard(){
  const cur = STATE.difficulty || 'medium', E = DIFFICULTY.easy, M = DIFFICULTY.medium, H = DIFFICULTY.hard;
  const pctd = v => v===1 ? 'Market price' : (v<1 ? `${Math.round((1-v)*100)}% less` : `${Math.round((v-1)*100)}% more`);
  const rows = [
    ['Value CPU teams need back in a trade', d=>`${d.tradeMin.toFixed(2)}x`],
    ['Extra price on their top 3 players', d=>`+${Math.round((d.starPremium-1)*100)}%`],
    ['Extra price on draft picks they give up', d=>d.pickPremium>1 ? `+${Math.round((d.pickPremium-1)*100)}%` : 'None'],
    ['Free agent and extension asks', d=>pctd(d.faAsk)],
    ['How much free agents like your team', d=>d.faFit>0 ? 'More' : d.faFit<0 ? 'Less' : 'Even'],
    ['Your team in the sim', d=>d.simEdge>0 ? `+${(d.simEdge*TEAM_PTS_PER_OVR).toFixed(1)} points a game` : 'No boost'],
    ['Ownership expectations', d=>d.ownerExp<0 ? `${-d.ownerExp} fewer wins` : d.ownerExp>0 ? `${d.ownerExp} more wins` : 'Roster level'],
    ['Starting job security', d=>`${65+d.ownerStart}`],
    ['Effect of a bad season on job security', d=>d.ownerLoss===1 ? 'Normal' : d.ownerLoss<1 ? `${Math.round((1-d.ownerLoss)*100)}% softer` : `${Math.round((d.ownerLoss-1)*100)}% harsher`],
    ['Scouting', d=>(d.scoutFog<0 ? 'Sharper reads' : d.scoutFog>0 ? 'Rougher reads' : 'Normal reads') + (d.scoutPts ? `, +${d.scoutPts} point a week` : '')],
    ['Job offers if you are fired', d=>`${d.jobOffers}`],
  ];
  const th = k => `<th class="center" style="white-space:normal;${k===cur?'color:var(--accent)':''}">${DIFFICULTY[k].label}${k===cur?' (yours)':''}</th>`;
  return `<div class="card"><h3>Difficulty</h3>
    <div class="flexrow" style="gap:6px;margin-bottom:8px">${DIFF_ORDER.map(k=>`<button class="small ${k===cur?'primary':''}" data-setdiff="${k}" aria-pressed="${k===cur}">${DIFFICULTY[k].label}</button>`).join('')}</div>
    <p class="small">${DIFFICULTY[cur].note}</p>
    <div class="tablewrap"><table><thead><tr><th></th>${DIFF_ORDER.map(th).join('')}</tr></thead><tbody>
      ${rows.map(([label, f])=>`<tr><td class="small" style="white-space:normal">${label}</td>${[E,M,H].map((d,i)=>`<td class="center small" style="white-space:normal;${DIFF_ORDER[i]===cur?'font-weight:700':''}">${f(d)}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    <p class="tiny muted">Only your team is affected. Trades between CPU teams, player progression, injuries and the lottery are the same on every difficulty. The trade slider below adds on top of this. Changing difficulty mid-season rules out the Hall of Fame GM achievement for that season.</p></div>`;
}
const __renderSettings9 = window.renderSettings;
window.renderSettings = function(){ return difficultyCard() + __renderSettings9.apply(this, arguments); };
AFTER_RENDER_HOOKS.push(function layer9(){
  if(!STATE) return;
  if(NAV==='settings' && !VIEWPLAYER) document.querySelectorAll('[data-setdiff]').forEach(b=>b.onclick=()=>setDifficulty(b.dataset.setdiff));
});

/* roster maximum: 15 standard contracts once the season is on (the real data has a few teams at 16-17) */
function userRosterLong(){ return !!STATE && ['regular','playoffs','freeagency'].includes(STATE.phase) && standardCount(STATE.userTeam) > 15; }
const __short9 = window.userRosterShort;
window.userRosterShort = function(){ return __short9.apply(this, arguments) || userRosterLong(); };
const __shortNote9 = window.rosterShortNotice;
window.rosterShortNotice = function(){
  if(!userRosterLong()) return __shortNote9.apply(this, arguments);
  const n = standardCount(STATE.userTeam), extra = n - 15;
  STATE.flowEvent = {phase:STATE.phase, title:'Too many players', body:`NBA teams can carry at most 15 players on standard contracts. You have ${n}. Waive or trade ${extra===1?'one player':extra+' players'} first. Two-way players don't count.`,
    buttons:[{label:'Go to roster', nav:'roster'}, {label:extra===1?'Waive my lowest-rated player':'Waive my lowest-rated players', custom:()=>{
      let g = 0; while(standardCount(STATE.userTeam) > 15 && g++ < 5){ const cut = rosterOf(STATE.userTeam).filter(p=>!p.two_way).sort((a,b)=>(a.ovr-b.ovr) || (a.salary-b.salary))[0]; if(!cut) break; waivePlayer(cut, 100, false); }
      saveGame(); render(); }}, {label:'Cancel'}]};
  render();
};
