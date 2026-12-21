/* ============================== LEAGUE LAYER 4 (Dec 21, 2026) ==============================
   NBA Cup, league meetings (rule votes), mentorship badges, a playoff bracket tree, and a
   2K-style roster ratings view with letter grades, trend arrows and archetypes. */

/* ---------- NBA Cup ----------
   Real format (NBA, 2026): six groups of five, one game against each group opponent on Cup
   nights, the six group winners plus one wild card per conference reach the quarterfinals
   (higher seed hosts), semifinals at home sites, and the final on a neutral floor.
   Group games count in the standings. Here the knockout games are extra games that don't
   count in the standings or season stats. */
const CUP_GROUPS_2026 = {
  'East A':['DET','TOR','ORL','MIL','BRK'], 'East B':['NYK','CLE','PHI','MIA','IND'], 'East C':['BOS','ATL','CHO','CHI','WAS'],
  'West A':['DEN','HOU','PHO','DAL','UTA'], 'West B':['OKC','MIN','LAC','NOP','MEM'], 'West C':['SAS','LAL','POR','GSW','SAC']};
const CUP_DAYS = {qf:46, sf:50, final:53};   // Dec 4, Dec 8, Dec 11
function cupOn(){ return !(STATE.rules && STATE.rules.cup===false); }
function teamKeyFix(k){ return teamInfo(k) ? k : ({BRK:'BKN',BKN:'BRK',CHO:'CHA',CHA:'CHO',PHO:'PHX',PHX:'PHO'})[k] || k; }
function drawCupGroups(){
  if(STATE.seasonYear===1) return JSON.parse(JSON.stringify(CUP_GROUPS_2026));
  // later years: drawn from four pots by last season's record, one team per pot per group (fifth from pot 5)
  const out = {};
  ['East','West'].forEach(c=>{
    const teams = STATE.teams.filter(t=>teamInfo(t.key).conf===c).sort((a,b)=>winPct(b)-winPct(a)).map(t=>t.key);
    const names = ['A','B','C'].map(x=>`${c} ${x}`); names.forEach(n=>out[n]=[]);
    for(let pot=0; pot<5; pot++){ const pt = teams.slice(pot*3, pot*3+3); shuffleArr(pt); pt.forEach((k,i)=>out[names[i]].push(k)); }
  });
  return out;
}
function setupCup(){
  if(!cupOn() || !STATE.schedule){ STATE.cup = null; return; }
  const groups = drawCupGroups();
  Object.keys(groups).forEach(g=>groups[g] = groups[g].map(teamKeyFix));
  STATE.schedule.forEach(g=>{ delete g.cup; });
  Object.entries(groups).forEach(([name, keys])=>{
    for(let i=0;i<keys.length;i++) for(let j=i+1;j<keys.length;j++){
      const a = keys[i], b = keys[j];
      const games = STATE.schedule.filter(g=>!g.played && ((g.home===a&&g.away===b)||(g.home===b&&g.away===a)) && g.day>=11).sort((x,y)=>x.day-y.day);
      let pick = games.find(g=>g.day<=42 && !g.cup);
      if(!pick && games.length){
        // move their first meeting onto a Cup night (or another November day) when both teams are free
        pick = games[0];
        const busy = d => STATE.schedule.some(g=>g!==pick && g.day===d && [g.home,g.away].some(k=>k===a||k===b));
        const nights = [11,18,25,32,36,37,39].concat(Array.from({length:32},(_,i)=>i+11));
        let d = nights.find(x=>!busy(x));
        if(d) pick.day = d;
        else {
          // swap with one non-Cup game on a November day whose teams are free on this game's day
          const freeOn = (keys, day, skip) => !STATE.schedule.some(g=>!skip.includes(g) && g.day===day && [g.home,g.away].some(k=>keys.includes(k)));
          for(const x of nights){
            const conf = STATE.schedule.filter(g=>g!==pick && g.day===x && [g.home,g.away].some(k=>k===a||k===b));
            if(conf.length!==1 || conf[0].cup || conf[0].played) continue;
            const c = conf[0];
            if(freeOn([c.home,c.away], pick.day, [pick, c]) && freeOn([a,b], x, [pick, c])){ const old = pick.day; pick.day = x; c.day = old; break; }
          }
        }
      }
      if(pick){ pick.cup = name; }
    }
  });
  STATE.schedule.sort((x,y)=>x.day-y.day);
  STATE.cup = {season:STATE.seasonLabel, groups, ko:null, champion:null};
}
function cupTable(name){
  const keys = STATE.cup.groups[name], rows = {};
  keys.forEach(k=>rows[k] = {k, w:0, l:0, pd:0, pts:0, beat:[]});
  STATE.schedule.filter(g=>g.cup===name && g.played && g.result).forEach(g=>{
    const h = rows[g.home], a = rows[g.away]; if(!h||!a) return;
    const hs = g.result.hScore, as = g.result.aScore;
    if(hs>as){ h.w++; a.l++; h.beat.push(g.away); } else { a.w++; h.l++; a.beat.push(g.home); }
    h.pd += hs-as; a.pd += as-hs; h.pts += hs; a.pts += as;
  });
  const list = Object.values(rows);
  return list.sort((x,y)=> (y.w-x.w) || (x.w===y.w && list.filter(r=>r.w===x.w).length===2 ? (y.beat.includes(x.k)?1:x.beat.includes(y.k)?-1:0) : 0) || (y.pd-x.pd) || (y.pts-x.pts));
}
function cupGroupsDone(){ return STATE.cup && Object.keys(STATE.cup.groups).every(n=>STATE.schedule.filter(g=>g.cup===n).every(g=>g.played)); }
function cupSeeds(){
  const out = {};
  ['East','West'].forEach(c=>{
    const names = Object.keys(STATE.cup.groups).filter(n=>n.startsWith(c));
    const winners = names.map(n=>cupTable(n)[0]);
    const rest = names.flatMap(n=>cupTable(n).slice(1)).sort((x,y)=>(y.w-x.w)||(y.pd-x.pd)||(y.pts-x.pts));
    const seeds = winners.sort((x,y)=>(y.w-x.w)||(y.pd-x.pd)||(y.pts-x.pts)).concat([rest[0]]);
    out[c] = seeds.map(r=>r.k);
  });
  return out;
}
function cupGame(home, away, neutral){
  const H = teamOverall(home), A = teamOverall(away);
  const gauss = () => { let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
  const margin = (H.ovr - A.ovr)*TEAM_PTS_PER_OVR + (neutral ? 0 : 2.2);
  const base = 112 + randInt(-6,6);
  let hs = Math.round(base + margin/2 + gauss()*8.5), as = Math.round(base - margin/2 + gauss()*8.5);
  if(hs===as) (Math.random()<0.5 ? hs += randInt(2,8) : as += randInt(2,8));
  return {home, away, hs, as, winner: hs>as ? home : away};
}
function cupTick(){
  const c = STATE.cup; if(!c || c.champion || STATE.phase!=='regular') return;
  if(!c.ko && STATE.day >= CUP_DAYS.qf && cupGroupsDone()){
    const s = cupSeeds();
    c.ko = {seeds:s, qf:[], sf:[], final:null};
    ['East','West'].forEach(conf=>{ const k = s[conf]; c.ko.qf.push(cupGame(k[0],k[3]), cupGame(k[1],k[2])); });
    const userIn = [...s.East, ...s.West].includes(STATE.userTeam);
    logNews(`NBA Cup quarterfinals: ${c.ko.qf.map(g=>`${teamInfo(g.winner).abbr} beat ${teamInfo(g.winner===g.home?g.away:g.home).abbr}`).join(', ')}.`);
    if(userIn){ const lost = c.ko.qf.find(g=>(g.home===STATE.userTeam||g.away===STATE.userTeam) && g.winner!==STATE.userTeam); cupToast(lost ? 'Your NBA Cup run ends in the quarterfinals.' : 'You won your NBA Cup quarterfinal.'); }
  }
  if(c.ko && !c.ko.sf.length && STATE.day >= CUP_DAYS.sf){
    const w = c.ko.qf.map(g=>g.winner); const seedOf = k => { const conf = teamInfo(k).conf; return c.ko.seeds[conf].indexOf(k); };
    const pair = (a,b) => seedOf(a) <= seedOf(b) ? cupGame(a,b) : cupGame(b,a);
    c.ko.sf.push(pair(w[0],w[1]), pair(w[2],w[3]));
    logNews(`NBA Cup semifinals: ${c.ko.sf.map(g=>`${teamInfo(g.winner).abbr} ${Math.max(g.hs,g.as)}-${Math.min(g.hs,g.as)} ${teamInfo(g.winner===g.home?g.away:g.home).abbr}`).join(', ')}.`);
  }
  if(c.ko && c.ko.sf.length && !c.ko.final && STATE.day >= CUP_DAYS.final){
    const f = cupGame(c.ko.sf[0].winner, c.ko.sf[1].winner, true);
    c.ko.final = f; c.champion = f.winner;
    const mvp = rosterOf(f.winner).filter(p=>!p.two_way).sort((a,b)=>b.ovr-a.ovr)[0];
    c.mvp = mvp ? mvp.uid : null;
    (STATE.cupHistory ||= []).push({season:STATE.seasonLabel, champ:f.winner, runner: f.winner===f.home?f.away:f.home, score:`${Math.max(f.hs,f.as)}-${Math.min(f.hs,f.as)}`, mvp: mvp ? mvp.name : ''});
    logNews(`The ${teamName(f.winner)} win the NBA Cup, ${Math.max(f.hs,f.as)}-${Math.min(f.hs,f.as)}. ${mvp ? mvp.name+' is Cup MVP.' : ''}`);
    if(f.winner===STATE.userTeam){ cupToast('You won the NBA Cup.'); rosterOf(STATE.userTeam).forEach(p=>p.morale = clamp((p.morale??70)+5,0,100)); }
  }
}
function cupToast(msg){ TOAST = msg; setTimeout(()=>{ if(TOAST===msg){ TOAST = null; render(); } }, 4000); }
function renderCup(){
  const c = STATE.cup;
  const hist = (STATE.cupHistory||[]).slice().reverse();
  if(!c) return `<div class="card"><h3>NBA Cup</h3><p>${cupOn() ? 'The Cup starts with the next regular season.' : 'The league voted to drop the NBA Cup. It can be voted back in at the league meetings.'}</p></div>`;
  const ko = c.ko;
  const gameRow = g => `<div class="logline">${teamCrest(g.home,18)} <b>${teamInfo(g.home).abbr}</b> ${g.hs} - ${g.as} <b>${teamInfo(g.away).abbr}</b> ${teamCrest(g.away,18)}</div>`;
  const groups = Object.keys(c.groups).map(n=>`<div class="card"><h3 style="margin-top:0">${n}</h3><div class="tablewrap"><table>
    <thead><tr><th>Team</th><th class="num">W</th><th class="num">L</th><th class="num">PD</th></tr></thead>
    <tbody>${cupTable(n).map((r,i)=>`<tr ${r.k===STATE.userTeam?'style="font-weight:700"':''}><td>${teamCrest(r.k,18)} ${teamName(r.k)}</td><td class="num">${r.w}</td><td class="num">${r.l}</td><td class="num">${r.pd>0?'+':''}${r.pd}</td></tr>`).join('')}</tbody></table></div></div>`).join('');
  return `<div class="card"><h3>NBA Cup ${esc(c.season)}</h3>
      <p class="small">Group play on Cup nights in November: each team plays its four group opponents. Group winners and one wild card per conference reach the quarterfinals (Dec. 4-5). Semifinals Dec. 8, final Dec. 11 on a neutral floor. Group games count in the standings. The knockout games here are extra and don't count.</p>
      ${c.champion ? `<p><b>Champion: ${teamCrest(c.champion,20)} ${teamName(c.champion)}</b>${c.mvp ? ` · Cup MVP <span class="click" data-player="${c.mvp}">${esc((STATE.players.find(p=>p.uid===c.mvp)||{}).name||'')}</span>` : ''}</p>` : ''}</div>
    ${ko ? `<div class="grid cols-3"><div class="card"><h3 style="margin-top:0">Quarterfinals</h3>${ko.qf.map(gameRow).join('')}</div>
      <div class="card"><h3 style="margin-top:0">Semifinals</h3>${ko.sf.length ? ko.sf.map(gameRow).join('') : '<p class="muted small">Dec. 8</p>'}</div>
      <div class="card"><h3 style="margin-top:0">Final</h3>${ko.final ? gameRow(ko.final) : '<p class="muted small">Dec. 11</p>'}</div></div>` : ''}
    <div class="grid cols-3">${groups}</div>
    ${hist.length ? `<div class="card"><h3>Cup champions</h3>${hist.map(h=>`<div class="small">${h.season}: <b>${teamName(h.champ)}</b> over ${teamName(h.runner)}, ${h.score}${h.mvp?` · MVP ${esc(h.mvp)}`:''}</div>`).join('')}</div>` : ''}`;
}

/* ---------- league meetings ----------
   Every offseason the owners vote on a few rule changes. A change needs 23 of 30 votes, as in
   MyLeague. Only rules the sim actually uses are on the table. */
function rules(){ STATE.rules ||= {lottery:'321', cup:true, maxYears:5}; return STATE.rules; }
function lotteryYear(){ return 2026 + STATE.seasonYear; }
function meetingProposals(){
  const r = rules(), out = [], y = lotteryYear();
  if(y===2029 && r.lottery==='321') out.push({id:'lot-keep', text:'Keep the 3-2-1 lottery after 2029 (it was approved for 2027-2029 only)', apply:yes=>{ r.pendingLottery = yes ? '321' : 'classic'; }, lean:0.82});
  else if(r.lottery==='321') out.push({id:'lot-old', text:'Go back to the 2019 lottery: 14 non-playoff teams, the three worst at 14% for No. 1', apply:yes=>{ if(yes) r.pendingLottery = 'classic'; }, lean:0.45});
  else out.push({id:'lot-new', text:'Adopt the 3-2-1 lottery: 16 teams, all picks drawn, worst teams protected to No. 12', apply:yes=>{ if(yes) r.pendingLottery = '321'; }, lean:0.7});
  out.push(r.cup ? {id:'cup-off', text:'Drop the NBA Cup in-season tournament', apply:yes=>{ if(yes) r.cup = false; }, lean:0.15}
                 : {id:'cup-on', text:'Bring back the NBA Cup in-season tournament', apply:yes=>{ if(yes) r.cup = true; }, lean:0.8});
  out.push(r.maxYears===5 ? {id:'yrs4', text:'Limit new contracts to 4 years (now 5 with Bird rights)', apply:yes=>{ if(yes) r.maxYears = 4; }, lean:0.4}
                          : {id:'yrs5', text:'Allow 5-year contracts again', apply:yes=>{ if(yes) r.maxYears = 5; }, lean:0.6});
  return out;
}
function openMeeting(){
  STATE.meeting = {season:STATE.seasonLabel, year:lotteryYear(), props: meetingProposals().map(p=>({id:p.id, text:p.text, lean:p.lean, vote:null})), done:false};
}
function teamVote(tk, prop){
  // self-interest: bad teams like lottery protection, small markets and rebuilders like shorter deals
  const tier = teamIdentity(tk).tier, bad = ['rebuilding','tanking'].includes(tier);
  let p = prop.lean;
  if(prop.id==='lot-old') p += bad ? -0.2 : 0.1;
  if(prop.id==='lot-new' || prop.id==='lot-keep') p += bad ? 0.1 : -0.05;
  if(prop.id==='yrs4') p += bad ? 0.1 : -0.1;
  return Math.random() < clamp(p, 0.02, 0.98);
}
function resolveMeeting(){
  const m = STATE.meeting; if(!m || m.done) return;
  const defs = meetingProposals();
  m.props.forEach(pr=>{
    let yes = 0;
    STATE.teams.forEach(t=>{ if(t.key===STATE.userTeam){ if(pr.vote===true) yes++; } else if(teamVote(t.key, pr)) yes++; });
    pr.yes = yes; pr.no = 30 - yes; pr.passed = yes >= 23;
    const d = defs.find(x=>x.id===pr.id); if(d) d.apply(pr.passed);
    logNews(`League meetings: "${pr.text}" ${pr.passed ? 'PASSED' : 'was rejected'}, ${yes}-${30-yes}.`);
  });
  m.done = true;
}
function renderMeetings(){
  const m = STATE.meeting, r = rules();
  const current = `<p class="small">Rules now: ${r.lottery==='321' ? '3-2-1 lottery' : '2019 lottery'} · NBA Cup ${r.cup ? 'on' : 'off'} · Contracts up to ${r.maxYears} years</p>`;
  if(!m) return `<div class="card"><h3>League meetings</h3><p>The owners meet each offseason, between the Finals and the draft. Proposals need 23 of 30 votes.</p>${current}</div>`;
  const open = !m.done;
  return `<div class="card"><h3>League meetings · ${esc(m.season)} offseason</h3>
    <p class="small">Each rule change needs <b>23 of 30</b> votes. ${open ? 'Cast your vote. The owners vote when the draft starts.' : 'Voting is closed.'}</p>${current}
    <div class="tablewrap"><table><thead><tr><th>Rule change</th><th>Your vote</th><th class="num">Yes</th><th class="num">No</th><th>Result</th></tr></thead>
    <tbody>${m.props.map((p,i)=>`<tr><td>${esc(p.text)}</td>
      <td>${open ? `<button class="small ${p.vote===true?'primary':''}" data-vote="${i}:y">Yes</button> <button class="small ${p.vote===false?'primary':''}" data-vote="${i}:n">No</button>` : (p.vote===true?'Yes':p.vote===false?'No':'-')}</td>
      <td class="num">${p.yes ?? ''}</td><td class="num">${p.no ?? ''}</td><td>${m.done ? `<b style="color:${p.passed?'var(--gm-good)':'var(--gm-bad)'}">${p.passed?'Passed':'Rejected'}</b>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* ---------- mentorship badges ----------
   Like MyLeague's mentor screen: pick up to three of the mentor's badges for the young player to
   learn. Each offseason the mentee gains in the skill behind each badge if the mentor is still
   on the team. */
const BADGE_ATTRS = {sharpshooter:['three'], deadeye:['ft'], finisher:['finish'], floorgeneral:['pass_','handle'], lockdown:['perim_d'], rimprotector:['int_d'], glasscleaner:['reb_def','reb_off'], athlete:['speed','vertical']};
const TIER_RANK = {Notable:1, Strong:2, Elite:3, Signature:4};
function teachableBadges(mentee, mentor){
  const mine = {}; playerScoutingTags(mentee).forEach(t=>mine[t.key] = TIER_RANK[t.tier]);
  return playerScoutingTags(mentor).filter(t=>TIER_RANK[t.tier] > (mine[t.key]||0));
}
function applyMentorBadges(){
  STATE.players.forEach(p=>{
    if(!p.mentor || !(p.mentorBadges||[]).length) return;
    const m = STATE.players.find(x=>x.uid===p.mentor); if(!m || m.team!==p.team || m.retired) return;
    p.mentorBadges.forEach(k=>(BADGE_ATTRS[k]||[]).forEach(a=>{ p[a] = clamp((p[a]||50) + randInt(2,4), 25, 99); }));
    if(p.team===STATE.userTeam) logNews(`${p.name} picked up skills from ${m.name} this season.`);
  });
}
function mentorBadgeCard(p){
  if(p.team!==STATE.userTeam || !p.mentor) return '';
  const m = STATE.players.find(x=>x.uid===p.mentor); if(!m) return '';
  const opts = teachableBadges(p, m), sel = p.mentorBadges||[];
  const mineT = {}; playerScoutingTags(p).forEach(t=>mineT[t.key] = BADGE_TIER[t.tier]);
  return `<div class="card"><h3>Mentorship: learning from ${esc(m.name)}</h3>
    <p class="small">Pick up to 3 of his badges. ${esc(p.name)} works on the skill behind each one and grows in it every offseason while ${esc(m.name.split(' ').slice(-1)[0])} is on the team.</p>
    ${opts.length ? `<div class="tablewrap"><table><thead><tr><th></th><th>Badge</th><th>${esc(p.name.split(' ').slice(-1)[0])}</th><th>Mentor</th></tr></thead><tbody>
      ${opts.map(t=>`<tr><td><input type="checkbox" data-mbadge="${t.key}" ${sel.includes(t.key)?'checked':''} aria-label="Learn ${esc(t.label)}"></td><td>${esc(t.label)}</td><td>${mineT[t.key]||'-'}</td><td><b>${BADGE_TIER[t.tier]}</b></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="small muted">He already matches or beats his mentor on every badge.</p>'}</div>`;
}

/* ---------- playoff bracket tree ---------- */
function bracketTree(){
  const p = STATE.playoffs; if(!p || p.round<1) return '';
  const rounds = {};
  (p.history||[]).forEach(h=>{ rounds[h.round] = {east:h.east, west:h.west}; });
  if(p.round>=1 && p.round<=3 && p.east && p.west) rounds[p.round] = {east:p.east, west:p.west};
  const box = s => {
    if(!s || !s.a) return `<div class="bt-box bt-empty"><div>&nbsp;</div><div>&nbsp;</div></div>`;
    const row = (k, w, win) => `<div class="bt-row ${s.done && !win ? 'bt-out' : ''}">${teamCrest(k,16)} <span>${teamInfo(k).abbr}</span><b>${w}</b></div>`;
    return `<div class="bt-box">${row(s.a, s.winsA, s.winner===s.a)}${row(s.b, s.winsB, s.winner===s.b)}</div>`;
  };
  const col = (side, r, n) => { const list = (rounds[r]||{})[side] || []; let cells = ''; for(let i=0;i<n;i++) cells += box(list[i]); return `<div class="bt-col">${cells}</div>`; };
  return `<style>.bt{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;align-items:stretch}.bt-col{display:flex;flex-direction:column;justify-content:space-around;gap:8px}
    .bt-box{border:1px solid var(--gm-border);background:var(--gm-panel,#fff)}.bt-row{display:flex;align-items:center;gap:6px;padding:4px 6px;font-size:13px}.bt-row span{flex:1}.bt-out{opacity:.45}.bt-empty{opacity:.35}
    .bt-head{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--gm-muted,#777);margin-bottom:6px;text-align:center}
    @media(max-width:800px){.bt,.bt-head{grid-template-columns:repeat(7,minmax(70px,1fr))}.bt-wrap{overflow-x:auto}}</style>
  <div class="card"><h3>Playoff bracket</h3><div class="bt-wrap"><div class="bt-head"><div>West R1</div><div>West semis</div><div>West finals</div><div>NBA Finals</div><div>East finals</div><div>East semis</div><div>East R1</div></div>
    <div class="bt">${col('west',1,4)}${col('west',2,2)}${col('west',3,1)}<div class="bt-col">${box(p.finals)}${p.champion?`<div class="small" style="text-align:center"><b>${teamName(p.champion)}</b><br>Champions</div>`:''}</div>${col('east',3,1)}${col('east',2,2)}${col('east',1,4)}</div></div></div>`;
}

/* ---------- roster ratings view: letter grades, trend arrows, archetypes ---------- */
function grade(v){ return v>=90?'A+':v>=85?'A':v>=80?'A-':v>=76?'B+':v>=72?'B':v>=68?'B-':v>=64?'C+':v>=60?'C':v>=55?'C-':v>=50?'D+':'D'; }
function d2k(p, a){ try { return map2k(a, p[a]); } catch(e){ return p[a]; } }
const ARCH = {sharpshooter:['3PT Sniping','Sniper'], finisher:['Slashing','Finisher'], floorgeneral:['Playmaking','Playmaker'], lockdown:['Lockdown','Stopper'], rimprotector:['Rim-Protecting','Anchor'], glasscleaner:['Board-Crashing','Cleaner'], athlete:['Athletic','Athlete'], deadeye:['Sure-Shooting','Shooter']};
function archetype(p){
  const t = playerScoutingTags(p).filter(x=>ARCH[x.key] && x.key!=='deadeye').sort((a,b)=>TIER_RANK[b.tier]-TIER_RANK[a.tier]);
  if(!t.length) return 'Role Player';
  if(t.length===1) return `${ARCH[t[0].key][0]} ${p.pos==='C'||p.pos==='PF' ? 'Big' : 'Wing'}`;
  return `${ARCH[t[0].key][0]} ${ARCH[t[1].key][1]}`;
}
function snapshotOvr(){ STATE.ovrStart = {}; STATE.players.forEach(p=>{ if(!p.retired) STATE.ovrStart[p.uid] = ovr2k(p); }); }
function trendArrow(p){
  const s = (STATE.ovrStart||{})[p.uid]; if(s==null) return '';
  const d = ovr2k(p) - s; if(!d) return '';
  return `<span style="color:${d>0?'var(--gm-good)':'var(--gm-bad)'};font-size:11px">${d>0?'▲':'▼'}${Math.abs(d)}</span>`;
}
let RATINGS_VIEW = false;
function ratingsTable(tk){
  const ro = rosterOf(tk).slice().sort((a,b)=>b.ovr-a.ovr);
  const cats = [['IN', p=>d2k(p,'finish')], ['3PT', p=>d2k(p,'three')], ['FT', p=>d2k(p,'ft')], ['PLAY', p=>(d2k(p,'pass_')*0.65+d2k(p,'handle')*0.35)],
    ['PER D', p=>d2k(p,'perim_d')], ['INT D', p=>d2k(p,'int_d')], ['REB', p=>(d2k(p,'reb_def')*0.6+d2k(p,'reb_off')*0.4)], ['ATHL', p=>(d2k(p,'speed')*0.4+d2k(p,'vertical')*0.35+d2k(p,'stamina')*0.25)]];
  return `<div class="card"><div class="flexrow"><h3 style="margin:0">Ratings</h3><span class="spacer"></span><button class="small" id="toggleRatings">${RATINGS_VIEW?'Hide ratings':'Show ratings'}</button></div>
    ${RATINGS_VIEW ? `<div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>Player</th><th>Archetype</th><th>Pos</th><th>Age</th><th>OVR</th>${cats.map(c=>`<th class="center">${c[0]}</th>`).join('')}<th class="center">POT</th></tr></thead>
    <tbody>${ro.map(p=>`<tr><td class="click" data-player="${p.uid}">${esc(p.name)}</td><td class="small muted">${archetype(p)}</td><td>${p.pos}</td><td>${p.age}</td><td>${ratingSpan(ovr2k(p))} ${trendArrow(p)}</td>
      ${cats.map(c=>`<td class="center">${grade(c[1](p))}</td>`).join('')}<td class="center">${p.age<27 ? potGrade(pot2k(p)) : '-'}</td></tr>`).join('')}</tbody></table></div>
    <p class="tiny muted">Arrows show the change since the season started.</p>` : ''}</div>`;
}

/* ---------- hooks ---------- */
const __roll4 = window.rolloverToNextSeason;
window.rolloverToNextSeason = function(){
  applyMentorBadges();
  if(STATE.meeting && !STATE.meeting.done) resolveMeeting();
  const r = __roll4.apply(this, arguments);
  const ru = rules(); if(ru.pendingLottery){ ru.lottery = ru.pendingLottery; delete ru.pendingLottery; }
  STATE.meeting = null; setupCup(); snapshotOvr();
  return r;
};
const __newGame4 = window.newGame;
window.newGame = function(){ const r = __newGame4.apply(this, arguments); rules(); setupCup(); snapshotOvr(); return r; };
const __simDay4 = window.simulateDay;
window.simulateDay = function(){ const r = __simDay4.apply(this, arguments); if(STATE && STATE.phase==='regular' && STATE.cup) cupTick(); return r; };
// the meeting opens with the offseason, votes are counted when the draft starts
const __lot4 = window.lottery321;
window.lottery321 = function(year){ return rules().lottery==='321' && __lot4.apply(this, arguments); };
const __startDraft4 = window.startLiveDraft;
window.startLiveDraft = function(){ if(STATE.meeting && !STATE.meeting.done) resolveMeeting(); return __startDraft4.apply(this, arguments); };
const __renderPage4 = window.renderPage;
window.renderPage = function(){
  if(!VIEWPLAYER && !VIEWBOX){
    if(NAV==='cup') return renderCup();
    if(NAV==='meetings') return renderMeetings();
  }
  return __renderPage4.apply(this, arguments);
};
const __renderPO4 = window.renderPlayoffs;
window.renderPlayoffs = function(){ const p = STATE.playoffs; return (p && p.round>=1 ? bracketTree() : '') + __renderPO4.apply(this, arguments); };
const __profile4 = window.profileExtras;
window.profileExtras = function(p){ return __profile4.apply(this, arguments) + mentorBadgeCard(p); };
// contract length rule
const __showOffer4 = window.showOfferModal;
window.showOfferModal = function(){
  const max = rules().maxYears; if(OFFER_UI && OFFER_UI.years > max) OFFER_UI.years = max;
  __showOffer4.apply(this, arguments);
  const e = STATE.flowEvent; if(e && e.offerUid && max<5){ e.body = e.body.replace(/<option( selected)?>5<\/option>/, ''); render(); }
};
function afterRender4(){
  if(!STATE) return;
  // sidebar: NBA Cup and League Meetings
  const nav = document.querySelector('.sidebar');
  const leagueItem = nav && [...nav.querySelectorAll('.navbtn')].find(n=>/Standings/.test(n.textContent));
  if(leagueItem && !document.getElementById('navCup')){
    leagueItem.insertAdjacentHTML('afterend', `<div class="navbtn ${NAV==='cup'?'active':''}" id="navCup">NBA Cup</div><div class="navbtn ${NAV==='meetings'?'active':''}" id="navMeet">League Meetings${STATE.meeting && !STATE.meeting.done ? ' •' : ''}</div>`);
    document.getElementById('navCup').onclick = ()=>{ NAV='cup'; VIEWPLAYER=null; VIEWBOX=null; SIDEBAR_OPEN=false; render(); };
    document.getElementById('navMeet').onclick = ()=>{ NAV='meetings'; VIEWPLAYER=null; VIEWBOX=null; SIDEBAR_OPEN=false; render(); };
  }
  document.querySelectorAll('[data-vote]').forEach(b=>b.onclick=()=>{ const [i,v] = b.dataset.vote.split(':'); STATE.meeting.props[+i].vote = v==='y'; saveGame(); render(); });
  document.querySelectorAll('[data-mbadge]').forEach(cb=>cb.onchange=()=>{
    const p = STATE.players.find(x=>x.uid===VIEWPLAYER); if(!p) return;
    let sel = new Set(p.mentorBadges||[]); cb.checked ? sel.add(cb.dataset.mbadge) : sel.delete(cb.dataset.mbadge);
    if(sel.size>3){ sel.delete(cb.dataset.mbadge); showToast('Pick up to 3 badges.'); }
    p.mentorBadges = [...sel]; saveGame(); render(); });
  if(NAV==='roster' && !VIEWPLAYER && !VIEWBOX){
    const tb = document.querySelector('.main .topbar');
    if(tb){ const after = tb.nextElementSibling && /Chemistry/.test(tb.nextElementSibling.textContent) ? tb.nextElementSibling : tb; after.insertAdjacentHTML('afterend', ratingsTable(VIEWTEAM || STATE.userTeam));
      const t = document.getElementById('toggleRatings'); if(t) t.onclick = ()=>{ RATINGS_VIEW = !RATINGS_VIEW; render(); }; }
  }
  if(NAV==='dashboard' && !VIEWPLAYER && STATE.phase==='offseason' && STATE.meeting && !STATE.meeting.done){
    const tb = document.querySelector('.main .topbar');
    if(tb) tb.insertAdjacentHTML('afterend', `<div class="card" style="border-left:4px solid var(--accent)"><b>League meetings:</b> the owners are voting on rule changes. <button class="small" id="goMeet">Cast your votes</button></div>`);
    const g = document.getElementById('goMeet'); if(g) g.onclick = ()=>{ NAV='meetings'; render(); };
  }
  if(VIEWPLAYER){
    const p = findPlayerAnywhere(VIEWPLAYER);
    const nameEl = p && [...document.querySelectorAll('.main h2, .main h1')].find(e=>e.textContent.trim().toUpperCase()===p.name.toUpperCase());
    if(p && nameEl && !document.getElementById('archTag')) nameEl.insertAdjacentHTML('afterend', `<div id="archTag" class="small muted" style="margin-top:2px">${archetype(p)}</div>`);
  }
  document.querySelectorAll('.main [data-player]').forEach(e=>{ if(!e.onclick) e.onclick = ()=>{ VIEWPLAYER = e.dataset.player; render(); }; });
}
// open the meeting when the season moves to the offseason
const __goOff4 = window.advancePlayoffRound;
window.advancePlayoffRound = function(){ const r = __goOff4.apply(this, arguments); if(STATE.playoffs && STATE.playoffs.champion && !STATE.meeting) openMeeting(); return r; };
