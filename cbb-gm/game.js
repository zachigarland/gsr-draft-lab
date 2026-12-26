/* CBB GM engine. Data: window.CBBDATA (data.js). State lives in G and saves to localStorage (gzip). */
(function(){
"use strict";
const D = window.CBBDATA;
const SAVE_KEY = "cbbgmSave3";
const VERSION = 3;
let G = null;
let SEED = 1;
function rnd(){ SEED = (SEED * 1664525 + 1013904223) % 4294967296; return SEED / 4294967296; }
function rint(a,b){ return a + Math.floor(rnd()*(b-a+1)); }
function gauss(){ let u=0,v=0; while(!u)u=rnd(); while(!v)v=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
function pick(a){ return a[Math.floor(rnd()*a.length)]; }
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const CLASSES=["FR","SO","JR","SR","GR"];
const POS=["PG","SG","SF","PF","C"];
const GAMES=31;

/* ---------- attributes, archetypes, badges, dev traits ---------- */
// order matches build_data.py
const AT=["Close shot","Mid-range","Three-point","Free throw","Passing","Ball handle","Perimeter D","Interior D","Steal","Block","Off. rebound","Def. rebound","Speed","Strength","Stamina"];
const A={close:0,mid:1,three:2,ft:3,pass:4,handle:5,perd:6,intd:7,stl:8,blk:9,oreb:10,dreb:11,spd:12,str:13,sta:14};
const DEV=["Normal","Impact","Star","Elite"];
const DEVMULT=((typeof process!=="undefined"&&process.env&&process.env.DEVM)||"0.8,1.0,1.25,1.55").split(",").map(Number);
function genAttrs(pos,h,ovr){
  const t=D.tmpl[pos]||D.tmpl.SF;
  return t.map((v,i)=>{
    let x=v+(ovr-58)*0.6+gauss()*5;
    if(i===12) x=96-(h-72)*3.2+(ovr-58)*0.3+gauss()*4;
    if(i===13) x=40+(h-74)*3+(ovr-58)*0.3+gauss()*5;
    if(i===0||i===7||i===9||i===10||i===11) x+=(h-(pos==="C"?83:pos==="PF"?80:pos==="SF"?78:pos==="SG"?76:74))*1.2;
    return clamp(Math.round(x),25,99);
  });
}
function archetype(P){
  const a=P.a, p=P.pos;
  if(p==="PG"){ if(a[A.pass]>=78&&a[A.pass]>=a[A.three]) return "Floor General"; if(a[A.perd]>=72&&a[A.stl]>=70) return "Two-Way Guard"; return a[A.three]>=72?"Scoring Guard":"Slashing Guard"; }
  if(p==="SG"){ if(a[A.three]>=78) return "Sharpshooter"; if(a[A.perd]>=72) return "3-and-D Wing"; return a[A.close]>=70?"Slasher":"Shot Creator"; }
  if(p==="SF"){ if(a[A.perd]>=70&&a[A.three]>=66) return "3-and-D Wing"; if(a[A.pass]>=66) return "Point Forward"; return a[A.three]>=70?"Stretch Wing":"Slasher"; }
  if(p==="PF"){ if(a[A.three]>=66) return "Stretch Four"; if(a[A.oreb]>=74||a[A.dreb]>=76) return "Glass Cleaner"; return a[A.intd]>=70?"Rim Protector":"Post Scorer"; }
  if(a[A.blk]>=76||a[A.intd]>=78) return "Rim Protector"; if(a[A.three]>=60) return "Stretch Big"; return a[A.oreb]>=74?"Glass Cleaner":"Post Scorer";
}
// badges: [name, attribute test]; tiers by value: 72 Bronze, 80 Silver, 87 Gold, 93 Hall of Fame
const BADGES=[
  ["Deadeye",a=>a[A.three]],["Limitless Range",a=>a[A.three]-4],["Mid-Range Maestro",a=>a[A.mid]],["Free Throw Ace",a=>a[A.ft]],
  ["Floor General",a=>a[A.pass]],["Ankle Breaker",a=>(a[A.handle]+a[A.spd])/2],["Rim Finisher",a=>a[A.close]],["Post Powerhouse",a=>(a[A.close]+a[A.str])/2-2],
  ["Clamps",a=>a[A.perd]],["Interceptor",a=>a[A.stl]],["Rim Protector",a=>(a[A.blk]+a[A.intd])/2],["Glass Cleaner",a=>(a[A.dreb]+a[A.oreb])/2],
  ["Putback Boss",a=>a[A.oreb]-2],["Tireless Motor",a=>a[A.sta]-3],["Fast Twitch",a=>a[A.spd]-4]
];
const TIERS=[[93,"HOF"],[87,"Gold"],[80,"Silver"],[72,"Bronze"]];
function badges(P){
  const out=[];
  for(const [n,f] of BADGES){ const v=f(P.a); const t=TIERS.find(x=>v>=x[0]); if(t) out.push([n,t[1]]); }
  return out.sort((a,b)=>TIERS.findIndex(x=>x[1]===a[1])-TIERS.findIndex(x=>x[1]===b[1])).slice(0,6);
}
function badgePts(P){ if(P._bk!==P.ovr){ P._bp=badges(P).reduce((s,b)=>s+({HOF:1.6,Gold:1.1,Silver:0.6,Bronze:0.3}[b[1]]),0); P._bk=P.ovr; } return P._bp; }

/* ---------- names ---------- */
const FN="Jalen Marcus Tyler Jordan Isaiah Caleb Elijah Cameron Josh Malik Darius Andre Jaylen Trey Devin Brandon Chris Nate Kobe Zion Amari Jace Micah Bryce Xavier Terrance Dominic Ethan Owen Luke Grant Cole Reed Miles Jabari Kendall Quincy Tristan Damon Keon Jamal Omari Lance Derrick Myles Avery Rashad Collin Bennett Jaden Kam Tre Javon DJ Mason Bryson Isaac Noah Ayden Kyrie Josiah Zaire Carter Desmond".split(" ");
const LN="Johnson Williams Brown Jones Davis Miller Wilson Moore Taylor Anderson Thomas Jackson White Harris Martin Thompson Robinson Clark Lewis Walker Hall Allen Young King Wright Scott Green Baker Adams Nelson Hill Mitchell Carter Roberts Turner Phillips Campbell Parker Evans Edwards Collins Stewart Morris Reed Cook Bell Murphy Bailey Cooper Howard Ward Brooks Gray Watson Price Bennett Wood Barnes Ross Henderson Coleman Jenkins Perry Powell Long Patterson Hughes Washington Butler Simmons Foster Bryant Alexander Russell Griffin Hayes Myers Ford Hamilton Graham Sullivan Wallace West Cole Jordan Owens Reynolds Fisher Ellis Harrison Gibson McDonald Cruz Marshall Ortiz Gomez Murray Freeman Wells Webb Diallo Okafor Nwosu Traore Petrovic Jovanovic".split(" ");
const STATES="TX TX TX TX CA CA CA CA FL FL FL FL GA GA GA NC NC NC IL IL OH OH NY NY PA PA NJ NJ MD MD VA VA IN IN MI MI TN TN AL LA LA MO MN WI AZ WA KY SC MS OK AR KS CO OR CT MA UT NV DC".split(" ");

/* ---------- setup ---------- */
function newGame(tid, diff){
  SEED = (Date.now() % 1000000) + 7;
  G = {v:VERSION, autoRec:1, year:2027, user:tid, phase:"pre", day:0, teams:{}, players:{}, nextPid:1, recruits:[], future:{}, news:[], history:[], polls:[], ncaa:null, ctour:null, sched:[], portal:[], board:[], visits:0, rp:0, practice:"normal", awards:[], bud:budNew(), job:{sec:70, goals:[], fired:0, offers:[]}, coachPres:0, diff:DIFF[diff]?diff:"medium"};
  G.job.sec=DF().sec0;
  for(const t of D.teams){
    G.teams[t.id] = {id:t.id, conf:t.conf, loc:t.loc, nick:t.nick, ab:t.ab, sh:t.sh, c1:t.c1, c2:t.c2, coach:t.coach, cs:t.cs,
      pres:t.pres, fac:t.fac, nilBase:t.nil, nil:t.nil, nilsrc:t.nilsrc, tier:t.tier, titles:t.titles, ff:0, apps:0, pros:0,
      str0:t.str, real:{w:t.w,l:t.l,mov:t.mov}, roster:[], rec:blankRec(), commits:[], state:t.state, proReal:t.proReal||0, drafted:[]};
  }
  D.players.forEach((p,src)=>{
    const id = "p"+(G.nextPid++);
    G.players[id] = {id, tid:p.t, n:p.n, pos:p.pos, j:p.j, h:p.h, w:p.w, cls:p.cls, home:p.home, ovr:p.ovr, pot:p.pot, dev:p.dev||0, a:p.a.slice(), src, st:blankStats(), car:[], nil:0, inj:0, fat:0};
    G.teams[p.t].roster.push(id);
  });
  for(const T of Object.values(G.teams)) payroll(T, true);
  G.lgA0=leagueAttr(); G.lgA=G.lgA0.slice(); G.salt=Math.floor(rnd()*1e9);
  G.recruits = [];
  for(const r of D.recruits){
    const ro=Math.round(recOvr(r.rk));   // real recruits get the same rating for their rank as generated ones
    const R=mkRecruit({n:r.n, pos:r.pos, st:r.st, h:r.h, ovr:ro, pot:r.pot+ro-r.ovr, rk:r.rk, real:true, stat:r.t?r.stat:"open", commit:r.t||null, yr:2027});
    if(R.commit){ R.interest[R.commit]=70; G.teams[R.commit].commits.push({id:R.id,pos:R.pos,ovr:R.ovr,rk:R.rk}); R.deal=+(R.ask*0.9).toFixed(3); G.teams[R.commit].pledged=(G.teams[R.commit].pledged||0)+R.deal; }
    G.recruits.push(R);
  }
  genClass(G.recruits, 1500, 101, 2027); addJuco(G.recruits, 2027);
  for(const yr of [2028,2029,2030]){
    const L=[];
    for(const r of ((D.future||{})[yr]||[])){ const ro=Math.round(recOvr(r.rk)); L.push(mkRecruit({n:r.n,pos:r.pos,st:r.st,h:r.h,ovr:ro,pot:r.pot+ro-r.ovr,rk:r.rk,real:true,yr})); }
    genClass(L, 1600-L.length, L.length+1, yr);
    G.future[yr]=L;
  }
  assignSuitors();
  makeSchedule();
  setGoals();
  G.rp = rpWeekly();
  addNews("Welcome to "+tn(tid)+". The 2026-27 season tips off. Your NIL budget is "+money(budgetOf(G.teams[tid]))+".");
  save();
}
function blankRec(){ return {w:0,l:0,cw:0,cl:0,pf:0,pa:0,str:0}; }
function blankStats(){ return {gp:0,gs:0,min:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0}; }
function tn(id){ const T=G.teams[id]; return T? T.sh : "?"; }
function money(m){ return m>=1? "$"+m.toFixed(m>=10?1:2)+"M" : "$"+Math.round(m*1000)+"K"; }
function marketValue(ovr){ return Math.max(0.02, Math.pow(Math.max(ovr-50,1)/30,3.2)*2.6); }
function playerValue(P){ return Math.max(0.01, Math.pow(Math.max(P.ovr-48,1)/40,3.4)*4.2); }

/* recruit priorities and dealbreakers (inspired by College Football 26/27 pitch grades) */
const PRI=["Playing time","NIL money","Program prestige","Title contender","Coach prestige","Facilities","Pro potential","Conference prestige","Close to home"];
/* "close to home": same state counts most, then the same region (College Football style pipelines) */
const REGION={NE:"ME NH VT MA RI CT NY NJ PA DE MD DC",SE:"VA WV NC SC GA FL TN KY AL MS",MW:"OH MI IN IL WI MN IA MO KS NE SD ND",SW:"TX OK AR LA NM AZ",W:"CA NV UT CO WY MT ID OR WA AK HI"};
const REG={}; for(const k in REGION) REGION[k].split(" ").forEach(x=>REG[x]=k);
function homeFit(T,R){ if(!T.state||!R.st) return 0.35; if(T.state===R.st) return 1; return REG[T.state]&&REG[T.state]===REG[R.st]?0.65:0.2; }
function mkRecruit(o){
  const h = o.h || (o.pos==="C"?82:o.pos==="PF"?80:o.pos==="SF"?78:o.pos==="SG"?76:74);
  // rankings miss more the deeper you go: some low-ranked recruits turn out much better (or worse) than their rank
  const tru = clamp(Math.round(o.ovr + gauss()*(o.real?2.5:o.rk<=100?3.8:o.rk<=400?5:6.5)), 35, 96);
  const dev = rnd() < 0.015+Math.max(0,o.ovr-66)*0.02 ? 3 : rnd() < 0.09+Math.max(0,o.ovr-60)*0.013 ? 2 : rnd()<0.3 ? 1 : 0;
  const p1=rint(0,8); let p2=rint(0,8); if(p2===p1) p2=(p1+3)%9;
  // about 7% of generated recruits are international prospects (College Hoops 2K8 had overseas recruiting)
  let st=o.st, ctry=null; if(!st){ if(!o.real&&rnd()<0.07){ st="INTL"; ctry=pick(["Australia","Canada","France","Serbia","Nigeria","Senegal","Spain","Lithuania","Germany","Cameroon","Latvia","Turkey","Greece","Brazil","Finland","Croatia"]); } else st=pick(STATES); }
  return {id:"r"+(G.nextPid++), n:o.n, pos:o.pos, st, ctry, h, ovr:o.ovr, tru, pot:Math.max(o.pot, tru+4), dev, rk:o.rk, real:!!o.real, yr:o.yr,
    stat:o.stat||"open", commit:o.commit||null, interest:{}, scouted:0, offer:0, visit:0, ask:marketValue(Math.min(o.ovr,89))*(0.8+rnd()*0.4),
    pri:[p1,p2], db: rnd()<0.3? p1 : -1, juco:o.juco?1:0};
}
/* junior college transfers (College Hoops 2K8 let you recruit JUCO players): older, ready sooner, lower ceiling, 2 years left */
function addJuco(L, yr, n){
  for(let i=0;i<(n||40);i++){
    const ovr=clamp(Math.round(64+gauss()*5),50,78), rk=Math.max(1,Math.round(recRank(ovr)));
    L.push(mkRecruit({n:pick(FN)+" "+pick(LN), pos:pick(POS), ovr, pot:ovr+rint(2,8), rk, yr, juco:1}));
  }
}
/* recruit rating by class rank: No. 1 about 88, No. 10 about 80, No. 100 about 72, No. 1,000 about 60.
   Tuned so the league's talent level holds steady over a long dynasty (backtest: the 60th-best player stays in the mid 80s). */
// real 2026-27 freshmen by class rank (ESPN rosters and stats), +1 because a signee loses 0 to 3 points of rating when he arrives
const RECT=[[1,94],[2,90],[3,88],[5,86],[10,82],[20,80],[30,78],[50,74],[100,70],[200,66],[300,63],[500,59],[800,53],[1000,51],[1200,48],[1600,44],[3000,38]];
function recOvr(rk){ rk=Math.max(1,rk); for(let i=1;i<RECT.length;i++){ const [r0,o0]=RECT[i-1],[r1,o1]=RECT[i]; if(rk<=r1){ const f=(Math.log(rk)-Math.log(r0))/(Math.log(r1)-Math.log(r0)); return o0+(o1-o0)*f; } } return RECT[RECT.length-1][1]; }
function recRank(ovr){ if(ovr>=RECT[0][1]) return 1; for(let i=1;i<RECT.length;i++){ const [r0,o0]=RECT[i-1],[r1,o1]=RECT[i]; if(ovr>=o1){ const f=(o0-ovr)/(o0-o1); return Math.exp(Math.log(r0)+(Math.log(r1)-Math.log(r0))*f); } } return RECT[RECT.length-1][0]; }
function genClass(L, n, startRank, yr){
  for(let i=0;i<n;i++){
    const rk=startRank+i;
    const ovr = clamp(Math.round(recOvr(rk) + gauss()*1.5), 36, 95);
    const pot = clamp(ovr + rint(8,20), ovr, 96);
    L.push(mkRecruit({n:pick(FN)+" "+pick(LN), pos:pick(POS), ovr, pot, rk, yr}));
  }
}

/* ---------- NIL payroll ---------- */
function payroll(T, init){
  const ps = T.roster.map(id=>G.players[id]);
  if(init){
    const w = ps.map(p=>Math.pow(Math.max(p.ovr-35,1),3));
    const tot = w.reduce((a,b)=>a+b,0)||1;
    ps.forEach((p,i)=>{ p.nil = +(T.nilBase*0.92*w[i]/tot).toFixed(3); });
  }
  T.pay = +ps.reduce((a,p)=>a+(p.nil||0),0).toFixed(3);
  return T.pay;
}
/* NIL money is counted by season. This season: budget minus the current roster's pay (in the portal the roster already is next season's team).
   Next season: budget minus pay for players coming back, recruits who committed, and (for you) offers still out to uncommitted recruits,
   so the offers you make can never add up to more than the budget. */
function userOffersOut(excl){ let s=0; for(const r of G.recruits) if(r.id!==excl&&r.offer>0&&r.stat!=="signed"&&r.commit!==G.user) s+=r.offer; return +s.toFixed(3); }   // includes offers to recruits committed elsewhere, in case one flips to you
function returningPay(T){ return +T.roster.map(id=>G.players[id]).filter(p=>p&&(G._sd||(p.cls!=="SR"&&p.cls!=="GR"))).reduce((a,p)=>a+(p.nil||0),0).toFixed(3); }   // on signing day the leavers are gone and classes have moved up, so everyone left is coming back
function space(T){ return +(budgetOf(T) - payroll(T)).toFixed(3); }
function nextSpace(T){ return +(budgetOf(T) - returningPay(T) - (T.pledged||0) - (T.id===G.user?userOffersOut():0)).toFixed(3); }
function nilBooks(){ const T=G.teams[G.user]; return {budget:budgetOf(T), pay:payroll(T), now:space(T), ret:returningPay(T), pledged:+(T.pledged||0).toFixed(3), offers:userOffersOut(), next:nextSpace(T)}; }
function raise(pid, amt){
  const P=G.players[pid], T=G.teams[G.user]; if(!P||P.tid!==G.user) return "Not your player.";
  amt=Math.max(0,+amt||0); const d=amt-(P.nil||0);
  if(d>space(T)+1e-6) return "Not enough NIL money this season. You have "+money(Math.max(0,space(T)))+" left.";
  if(d>0 && P.cls!=="SR" && P.cls!=="GR" && G.phase!=="portal" && d>nextSpace(T)+1e-6) return P.n+" is back next season too, and you only have "+money(Math.max(0,nextSpace(T)))+" left for next season after returning players, commits and offers.";
  P.nil=+amt.toFixed(3); payroll(T); return P.n+"'s NIL pay is now "+money(amt)+".";
}

/* ---------- rotation and minutes ---------- */
function healthy(T){ const ps=T.roster.map(id=>G.players[id]).filter(p=>!p.inj); const av=ps.filter(p=>!p.rs); return av.length>=8?av:ps; }   // injured and redshirting players don't play (a team down to 7 burns its redshirts)
/* redshirts: a player who has not played this season can sit it out, keep his year of eligibility and grow a little extra (once a career) */
function canRedshirt(P){ const T=G.teams[P.tid]; return !!T && (G.phase==="pre"||G.phase==="reg") && !P.st.gp && !P.rsUsed && P.cls!=="GR"; }
function redshirt(pid, on){
  const P=G.players[pid]; if(!P||P.tid!==G.user) return "Not your player.";
  if(!on){ if(!P.rs) return ""; if(P.st.gp) return "He has already played this season."; P.rs=0; return ""; }
  if(!canRedshirt(P)) return P.rsUsed?"He has already used his redshirt year.":P.st.gp?"He has already played this season, so it's too late to redshirt him.":"Redshirts are set before or during the regular season.";
  const T=G.teams[G.user]; const rsN=T.roster.filter(id=>G.players[id]&&G.players[id].rs).length;
  if(rsN>=3) return "Most programs redshirt at most 3 players a year.";
  if(healthy(T).length<=9) return "You need at least 9 players available to play.";
  P.rs=1; return "";
}
function aiRedshirts(){
  for(const T of Object.values(G.teams)){
    if(T.id===G.user||T.roster.length<14) continue;
    const ps=T.roster.map(id=>G.players[id]).filter(Boolean).sort((a,b)=>b.ovr-a.ovr);
    const c=ps.slice(11).filter(p=>p.cls==="FR"&&!p.rsUsed&&p.pot-p.ovr>=8);
    if(c.length&&rnd()<0.3) pick(c).rs=1;
  }
}
function depth(T){ return T.roster.map(id=>G.players[id]).sort((a,b)=>(a.inj?1:0)-(b.inj?1:0) || b.ovr-a.ovr); }
const GUARD=p=>p.pos==="PG"||p.pos==="SG", WING=p=>p.pos==="SG"||p.pos==="SF"||p.pos==="PF", BIG=p=>p.pos==="C"||p.pos==="PF";
function rotation(T){
  const hs=healthy(T).sort((a,b)=>b.ovr-a.ovr);
  if(!hs.length) return [];
  const user = T.id===G.user && G.rot && G.rot.on;
  let starters=[];
  if(T.id===G.user && G.depth){
    const ok=id=>{ const p=G.players[id]; return p&&p.tid===T.id&&!p.inj&&!p.rs; };
    const used=new Set();
    for(const pos of POS){ const c=(G.depth[pos]||[]).find(id=>ok(id)&&!used.has(id)); if(c){ used.add(c); starters.push(G.players[c]); } }
    const benchOrder=[];
    for(const lvl of [1,2]) for(const pos of POS){ const id=(G.depth[pos]||[])[lvl]; if(id&&ok(id)&&!used.has(id)){ used.add(id); benchOrder.push(G.players[id]); } }
    starters=starters.slice(0,5);
    hs.sort((a,b)=>(benchOrder.indexOf(a)<0?99:benchOrder.indexOf(a))-(benchOrder.indexOf(b)<0?99:benchOrder.indexOf(b))||b.ovr-a.ovr);
  }
  else if(user){ starters=hs.filter(p=>G.rot.st.includes(p.id)).slice(0,5); }
  if(starters.length<5){
    // two guards, one big and two wings/forwards, unless that costs more than 8 rating points
    const take=(f)=>{ const left=hs.filter(p=>!starters.includes(p)); const c=left.find(f); if(c&&c.ovr>=left[0].ovr-8) starters.push(c); };
    if(starters.length<5) take(GUARD); if(starters.length<5) take(GUARD);
    if(starters.length<5) take(BIG); if(starters.length<5) take(WING); if(starters.length<5) take(WING);
    for(const p of hs){ if(starters.length>=5) break; if(!starters.includes(p)) starters.push(p); }
  }
  const bench=hs.filter(p=>!starters.includes(p));
  const order=starters.concat(bench).slice(0,11);
  const benchMin=[22,17,12,7,3,1];
  let mins=order.map((p,i)=>{
    if(T.id===G.user && G.rot && G.rot.min && G.rot.min[p.id]!=null) return G.rot.min[p.id];
    if(i<5) return clamp(29+(p.ovr-hs[0].ovr+8)*0.4+(p.a[A.sta]-70)*0.08,24,36);
    return (benchMin[i-5]||0)*clamp(1+(p.ovr-order[4].ovr)/40,0.6,1.3);
  });
  const tot=mins.reduce((a,b)=>a+b,0)||1;
  mins=mins.map(m=>m*200/tot);
  for(let k=0;k<3;k++){ let extra=0; mins=mins.map(m=>{ if(m>38){ extra+=m-38; return 38; } return m; }); if(!extra) break; const room=mins.map(m=>m<38?38-m:0); const rt=room.reduce((a,b)=>a+b,0)||1; mins=mins.map((m,i)=>m+extra*room[i]/rt); }
  return order.map((p,i)=>({p, m:mins[i], st:i<5}));
}
function teamRating(T){
  const r = rotation(T); let s=0,m=0,b=0,f=0;
  for(const x of r){ s+=x.p.ovr*x.m; m+=x.m; b+=badgePts(x.p)*x.m; f+=(x.p.fat||0)*x.m; }
  if(!m) return 40;
  return s/m + (b/m)*0.25 + (T.cs-70)*0.06 - (f/m)*0.03;
}

/* ---------- schedule ----------
   2026-27 is ESPN's real schedule (every D1 vs D1 game, by date). Later seasons reuse those matchups with home and
   away flipped each year, since real future schedules don't exist yet. Games against non-D1 schools are left out. */
function makeSchedule(){
  const flip=(G.year-2027)%2===1, dy=G.year-2027;
  const days=[]; G.dates=D.dates.map(d=>(+d.slice(0,4)+dy)+d.slice(4));
  // guarantee games stay at the bigger school every year; conference games and home-and-home series between similar programs swap
  D.sched.forEach((g,i)=>{ const [d,h,a,neu,conf]=g; const sw=flip&&!neu&&(conf||Math.abs((G.teams[h]?G.teams[h].pres:0)-(G.teams[a]?G.teams[a].pres:0))<=12);
    (days[d]=days[d]||[]).push({id:G.year+"-"+i, h:sw?a:h, a:sw?h:a, neutral:neu, conf, done:0, hs:0, as:0}); });
  realign(days); applyNC(days);
  G.sched=Array.from({length:D.dates.length},(_,i)=>days[i]||[]);
  G.day=0;
  G.lgA=leagueAttr(); if(!G.lgA0) G.lgA0=G.lgA.slice();
  const TT=Object.values(G.teams), tbl={sp:[],pz:[],zn:[],sh:[],cr:[]};
  for(const T of TT){ const p=teamProfile(T); tbl.sp.push(p.spd+p.sta); tbl.pz.push(p.perd+p.spd*0.5+p.sta*0.5); tbl.zn.push(p.intd-p.perd); tbl.sh.push(p.three-p.close); tbl.cr.push(p.oreb-p.dreb); }
  G.tacTbl=tbl;
  for(const T of TT) T.tac=aiTactics(T,tbl);
}

/* ---------- your non-conference schedule ----------
   During the transfer portal you can swap the opponent in any of your non-conference games for next season. The date stays.
   Anyone will host you. To bring a team to your gym, its prestige can be at most 10 above yours (big programs don't make return trips to small gyms).
   Neutral-site games stay neutral. The plan is kept in G.ncPlan and re-applied whenever the schedule is rebuilt. */
function ncWindow(){ return G.phase==="portal"; }
function applyNC(days){
  const P=G.ncPlan, U=G.user; if(!P||P.y!==G.year||P.t!==U) return;
  for(const [i,v] of Object.entries(P.s)){
    const g=D.sched[+i]; if(!g) continue; const d=g[0], L=days[d]||[], x=L.find(q=>q.id===G.year+"-"+i);
    if(!x||x.conf||(x.h!==U&&x.a!==U)) continue;
    const o=v.o, O=G.teams[o]; if(!O||o===U||O.conf===G.teams[U].conf) continue;
    if(L.some(q=>q!==x&&(q.h===o||q.a===o))) continue;   // he picked up another game that day
    x.h=v.site==="away"?o:U; x.a=v.site==="away"?U:o; x.neutral=v.site==="neutral"?1:0; x.nc=1;
  }
}
function ncWinP(o, site){ const U=G.teams[G.user], O=G.teams[o]; const edge=em(U.id)-em(o)+(site==="home"?homeEdge(U):site==="away"?-homeEdge(O):0); return normCdf(edge/SD_REG); }
function ncGames(){ const U=G.user, L=[]; G.sched.forEach((day,d)=>day.forEach(x=>{ if(!x.conf&&(x.h===U||x.a===U)){ const o=x.h===U?x.a:x.h, site=x.neutral?"neutral":x.h===U?"home":"away"; L.push({i:String(x.id).split("-")[1], d, date:G.dates[d], o, site, p:ncWinP(o,site), mine:!!x.nc}); } })); return L; }
function strengthRanks(){ const ids=Object.keys(G.teams).sort((a,b)=>em(b)-em(a)); const r={}; ids.forEach((id,k)=>r[id]=k+1); return r; }
function ncOptions(i, site){
  const U=G.teams[G.user], g=D.sched[+i]; if(!g) return [];
  const d=g[0], L=G.sched[d]||[], x=L.find(q=>q.id===G.year+"-"+i); if(!x) return [];
  const cur=x.h===U.id?x.a:x.h, R=strengthRanks();
  return Object.values(G.teams).filter(T=>T.id!==U.id&&T.conf!==U.conf&&(T.id===cur||!L.some(q=>q.h===T.id||q.a===T.id))).map(T=>{
    let why=null; if(site==="home"&&T.pres>U.pres+10) why="Won't come to your gym"; if(site==="neutral"&&!g[3]) why="Not a neutral-site date";
    return {id:T.id, rk:R[T.id], pres:T.pres, p:ncWinP(T.id,site), cur:T.id===cur, why};
  }).sort((a,b)=>a.rk-b.rk);
}
function ncSet(i, o, site){
  if(!ncWindow()) return "You can set your non-conference schedule during the transfer portal.";
  const U=G.teams[G.user], g=D.sched[+i]; if(!g) return "Unknown game.";
  if(!["home","away","neutral"].includes(site)) return "Pick home, away or neutral.";
  const opt=ncOptions(i, site).find(x=>x.id===o); if(!opt) return "That team already has a game that day."; if(opt.why) return opt.why+".";
  if(!G.ncPlan||G.ncPlan.y!==G.year||G.ncPlan.t!==U.id) G.ncPlan={y:G.year, t:U.id, s:{}};
  G.ncPlan.s[i]={o, site}; makeSchedule(); save();
  return (site==="away"?"At ":"Vs ")+G.teams[o].loc+" on "+fmtD(G.dates[g[0]])+" is set. "+Math.round(ncWinP(o,site)*100)+"% chance to win right now.";
}
function ncReset(){ if(!ncWindow()) return "You can change it during the transfer portal."; G.ncPlan=null; makeSchedule(); save(); return "Back to the original schedule."; }
function ncSummary(){ const L=ncGames(), R=strengthRanks(); const avg=L.length?L.reduce((a,x)=>a+R[x.o],0)/L.length:0; return {n:L.length, w:L.reduce((a,x)=>a+x.p,0), avgRk:Math.round(avg), home:L.filter(x=>x.site==="home").length}; }
function fmtD(iso){ const m=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; return m[+iso.slice(5,7)-1]+" "+(+iso.slice(8,10)); }

/* ---------- conference moves ----------
   A school that changed leagues drops its old league games from the real 2026-27 schedule and gets a new league slate:
   as many league games as its new league plays (median of the real schedule), each league mate once before any rematch,
   spread across that league's real conference window on days both teams are free. */
let conf0Map=null, tmplConf=null;
function conf0(id){ if(!conf0Map){ conf0Map={}; for(const t of D.teams) conf0Map[t.id]=t.conf; } return conf0Map[id]; }
function tmplInfo(){
  if(tmplConf) return tmplConf;
  const cg={}, cdays={};
  for(const [d,h,a,neu,conf] of D.sched){ if(!conf) continue; cg[h]=(cg[h]||0)+1; cg[a]=(cg[a]||0)+1; const c=conf0(h); (cdays[c]=cdays[c]||[]).push(d); }
  const info={};
  for(const c of Object.keys(D.confs)){
    const ds=(cdays[c]||[]).slice().sort((x,y)=>x-y), mem=D.teams.filter(t=>t.conf===c).map(t=>cg[t.id]||0).sort((x,y)=>x-y);
    info[c]={start:ds.length?ds[Math.floor(ds.length*0.05)]:56, end:ds.length?ds[ds.length-1]:122, k:mem.length?mem[Math.floor(mem.length/2)]:18};
  }
  return tmplConf=info;
}
function realign(days){
  const moved=Object.values(G.teams).filter(T=>T.conf!==conf0(T.id)); if(!moved.length) return;
  const mv=new Set(moved.map(T=>T.id));
  for(let d=0; d<days.length; d++) if(days[d]) days[d]=days[d].filter(g=>!(g.conf&&(mv.has(g.h)||mv.has(g.a))));
  const busy={}; const mark=(id,d)=>{ (busy[id]=busy[id]||new Set()).add(d); }; const free=(id,d)=>!(busy[id]&&busy[id].has(d));
  days.forEach((L,d)=>(L||[]).forEach(g=>{ mark(g.h,d); mark(g.a,d); }));
  const info=tmplInfo(), made=new Set(); let k=0;
  for(const U of moved){
    const inf=info[U.conf]||{start:56,end:122,k:18};
    const mates=Object.values(G.teams).filter(t=>t.conf===U.conf&&t.id!==U.id).sort((a,b)=>hashU(U.id+"|"+a.id+"|"+G.year)-hashU(U.id+"|"+b.id+"|"+G.year));
    const opp=mates.slice(0,inf.k); for(let i=0; opp.length<inf.k&&i<mates.length; i++) opp.push(mates[i]);   // rematches with the first few once everyone is on the slate
    const list=[], seen={};
    for(const t of opp){ const key=[U.id,t.id].sort().join("|"), n=seen[key]||0; seen[key]=n+1; if(made.has(key+"#"+n)) continue; made.add(key+"#"+n); list.push([t,n]); }
    const span=Math.max(1,inf.end-inf.start), step=span/Math.max(1,list.length);
    list.forEach(([t,n],i)=>{
      const target=Math.round(inf.start+step*(i+0.5)); let day=-1;
      const tryDays=(lo,rest)=>{ for(let off=0; off<=span+12&&day<0; off++) for(const dd of [target+off,target-off]){ if(dd>=lo&&dd<=inf.end&&dd>=0&&dd<days.length&&free(U.id,dd)&&free(t.id,dd)&&(!rest||(free(U.id,dd-1)&&free(U.id,dd+1)&&free(t.id,dd-1)&&free(t.id,dd+1)))){ day=dd; break; } } };
      tryDays(inf.start,true); if(day<0) tryDays(inf.start-10,false);
      if(day<0) return;
      const uh=((i+n+G.year)%2)===0;
      (days[day]=days[day]||[]).push({id:G.year+"-m"+(k++), h:uh?U.id:t.id, a:uh?t.id:U.id, neutral:0, conf:1, done:0, hs:0, as:0});
      mark(U.id,day); mark(t.id,day);
    });
  }
}
const CONF_MAX=20, CONF_MIN=7, MOVE_FEE=15, POWER=["sec","big10","big12","acc","bige"];
function cap(x){ return x.charAt(0).toUpperCase()+x.slice(1); }
function confThe(c){ return c==="usa"?"Conference USA":c==="ivy"?"the Ivy League":({summ:"the Summit League",pat:"the Patriot League",hor:"the Horizon League",UAC:"the United Athletic Conference"})[c]||"the "+D.confs[c]; }   // how the league reads in a sentence
function confMembers(c){ return Object.values(G.teams).filter(t=>t.conf===c); }
function nextSeason(){ return G.phase==="portal"?G.year:G.year+1; }   // the season a move counts for: in the portal the year has already rolled over
function moveWindow(){ return ["post","draft","portal"].includes(G.phase); }
function confNil(c, U){ const nb=confMembers(c).filter(t=>t.id!==U.id).map(t=>t.nil).sort((x,y)=>x-y); return nb.length?nb[Math.floor(nb.length/2)]:U.nil; }
function applyMove(T, c){   // any school: new league, NIL effect, grades refresh
  const from=T.conf, after=nilAfter(c,T);
  T.nilBase=+(T.nilBase*after/Math.max(0.01,T.nil)).toFixed(2); T.nil=+after.toFixed(2); T.conf=c; gradeCache=null;
  (G.moves=G.moves||[]).push({y:nextSeason(), t:T.id, from, to:c});
  return from;
}
/* realignment around the league: in about one offseason in three, a power league with room invites the most prestigious school outside
   the power leagues that clears its lowest member by 3 (13 schools joined the SEC, Big Ten, Big 12 and ACC in 2024). If that school is yours, you get the invite. */
function realignAI(){
  if(rnd()>0.35) return;
  const powers=POWER.filter(c=>confMembers(c).length<18).sort(()=>rnd()-0.5);
  for(const c of powers){
    const bar=Math.min(...confMembers(c).map(t=>t.pres));
    const pick=Object.values(G.teams).filter(t=>!POWER.includes(t.conf)&&t.pres>=bar+3&&confMembers(t.conf).length-1>=CONF_MIN).sort((a,b)=>b.pres-a.pres)[0];
    if(!pick) continue;
    if(pick.id===G.user){ G.invite={c, y:nextSeason()}; addNews(cap(confThe(c))+" invited you to join for the "+(nextSeason()-1)+"-"+String(nextSeason()).slice(2)+" season. Accept on the Home or Program tab before the transfer portal closes. The league covers your exit fee."); return; }
    const from=applyMove(pick, c);
    addNews("Realignment: "+pick.loc+" leaves "+confThe(from)+" for "+confThe(c)+", starting in "+(nextSeason()-1)+"-"+String(nextSeason()).slice(2)+".");
    backfill(from);
    return;
  }
}
// a league left with fewer than 9 schools adds the most prestigious school it can get from a weaker league that has 9 or more (no chain reaction past that)
function backfill(L){
  const mem=confMembers(L); if(mem.length>=9) return;
  const bar=Math.min(...mem.map(t=>t.pres));
  const pick=Object.values(G.teams).filter(t=>t.conf!==L&&D.cstr[t.conf]<D.cstr[L]&&confMembers(t.conf).length>=9&&t.pres>=bar).sort((a,b)=>b.pres-a.pres)[0];
  if(!pick) return;
  if(pick.id===G.user){ if(!G.invite){ G.invite={c:L, y:nextSeason()}; addNews(cap(confThe(L))+" invited you to join for the "+(nextSeason()-1)+"-"+String(nextSeason()).slice(2)+" season. Accept on the Home or Program tab before the transfer portal closes. The league covers your exit fee."); } return; }
  const from=applyMove(pick, L);
  addNews("Realignment: "+pick.loc+" leaves "+confThe(from)+" for "+confThe(L)+", starting in "+(nextSeason()-1)+"-"+String(nextSeason()).slice(2)+".");
}
/* league TV money and exposure: moving to a richer league moves your collective 30% of the way to its typical budget (if you're below it);
   moving to a poorer league shrinks it 15% of the way down (if you're above it). Our model, not a published number. */
function nilAfter(c, U){
  const cur=U.nil, oldMed=confNil(U.conf,U), med=confNil(c,U);
  if(med>oldMed&&cur<med) return cur+(med-cur)*0.3;
  if(med<oldMed&&cur>med) return cur-(cur-med)*0.15;
  return cur;
}
function confOptions(){
  const U=G.teams[G.user];
  return Object.keys(D.confs).map(c=>{
    const m=confMembers(c).filter(t=>t.id!==U.id), bar=m.length?Math.min(...m.map(t=>t.pres)):0;
    const nil=confNil(c,U);
    let why=null;
    if(c===U.conf) why="Your league";
    else if(c==="ivy") why="The Ivy League doesn't add members";
    else if(m.length>=CONF_MAX) why="Full at "+m.length+" schools";
    else if(U.pres<bar) why="Needs program prestige "+bar+" (yours is "+U.pres+")";
    const after=c===U.conf?U.nil:nilAfter(c,U), mult=budgetOf(U)/Math.max(0.01,U.nil);
    return {c, name:D.confs[c], n:m.length, bar, str:D.cstr[c], nil, newBase:+(U.nilBase*after/Math.max(0.01,U.nil)).toFixed(2), budAfter:+(after*mult).toFixed(2), ok:!why, why};
  }).sort((a,b)=>b.str-a.str||b.bar-a.bar);
}
function moveConf(c){
  const U=G.teams[G.user];
  if(!moveWindow()) return "You can switch conferences after the season, through the end of the transfer portal.";
  if(G.lastMove===nextSeason()) return "You already switched conferences this offseason.";
  const o=confOptions().find(x=>x.c===c); if(!o) return "Unknown conference.";
  const inv=G.invite&&G.invite.c===c&&G.invite.y===nextSeason();
  if(!o.ok&&!inv) return o.why+".";
  if(confMembers(U.conf).length-1<CONF_MIN) return cap(confThe(U.conf))+" would drop below "+CONF_MIN+" schools and lose its automatic bid, so it won't let you leave.";
  G.bud=G.bud||budNew(); if(!inv&&G.bud.pts<MOVE_FEE) return "The exit fee is "+MOVE_FEE+" budget points. You have "+G.bud.pts+".";
  if(!inv) G.bud.pts-=MOVE_FEE;
  const oldBase=U.nilBase, oldBud=budgetOf(U);
  const from=applyMove(U, c); G.lastMove=nextSeason(); G.invite=null;
  if(G.phase==="portal") makeSchedule();
  if(POWER.includes(c)&&!POWER.includes(from)){ G.ach=G.ach||{}; if(!G.ach.power){ G.ach.power=G.year; addNews("Achievement: "+ACH.power+"."); } }
  addNews("You left "+confThe(from)+" for "+confThe(c)+", starting in "+(nextSeason()-1)+"-"+String(nextSeason()).slice(2)+(inv?". The league covered your exit fee. ":". Exit fee: "+MOVE_FEE+" budget points. ")+(U.nilBase>oldBase+0.004?"League TV money grows your NIL collective: "+money(oldBud)+" to "+money(budgetOf(U))+" a season.":U.nilBase<oldBase-0.004?"Your NIL collective shrinks a little: "+money(oldBud)+" to "+money(budgetOf(U))+" a season.":"Your NIL budget stays at "+money(oldBud)+"."));
  save(); return "Welcome to "+confThe(c)+". Your new league schedule starts next season.";
}

/* ---------- game sim ----------
   margin = rating gap * K + home court + noise. K and SD are tuned so the NCAA Tournament seed results
   match 1985-2026 history (_build/cbb-gm/calibrate.js). */
let REBP=+((typeof process!=="undefined"&&process.env&&process.env.REBP)||1.3), STLP=+((typeof process!=="undefined"&&process.env&&process.env.STLP)||2.1), BLKP=+((typeof process!=="undefined"&&process.env&&process.env.BLKP)||2.1);
let USEP=+((typeof process!=="undefined"&&process.env&&process.env.USEP)||3.5), UCAP=+((typeof process!=="undefined"&&process.env&&process.env.UCAP)||0.30);
let GROWA=+((typeof process!=="undefined"&&process.env&&process.env.GROWA)||0.16), GROWB=+((typeof process!=="undefined"&&process.env&&process.env.GROWB)||0.12), GROWC=+((typeof process!=="undefined"&&process.env&&process.env.GROWC)||1);
let HOME=3.2, SD_GAME=10.4, SD_REG=11.2, TIE_PULL=+((typeof process!=="undefined"&&process.env&&process.env.TIE_PULL)||0.25);   // regular season: real 2026-27 results fit 11-12 best (backtest_real.js); the postseason keeps the 10.4 calibrated to seed history
/* team strength in points per game vs an average D1 team, set from where a team's rating ranks that day.
   The curve follows the usual spread of adjusted efficiency margins in D1 (best team about +34, No. 50 about +14,
   No. 180 about -1, worst about -24). Tuned with calibrate.js against NCAA Tournament seed history. */
let EMC=[[1,38],[3,33],[9,27.5],[18,21.5],[31,17.5],[40,15.5],[58,13.5],[80,12],[117,9.5],[142,7],[196,1],[236,-5],[280,-9],[320,-12],[365,-26]];
const PACE=0.68;   // efficiency margins are per 100 possessions; about 68 possessions a game
let emCache=null;
function emTable(){
  const key=G.year+"|"+G.day+"|"+G.phase+"|"+(G.ncaa?G.ncaa.rounds.length:0);
  if(emCache&&emCache.key===key) return emCache;
  const rs=Object.values(G.teams).map(t=>[t.id,teamRating(t)]).sort((a,b)=>b[1]-a[1]);
  const n=rs.length; const em={};
  const curve=r=>{ for(let i=1;i<EMC.length;i++){ if(r<=EMC[i][0]){ const [r0,v0]=EMC[i-1],[r1,v1]=EMC[i]; return v0+(v1-v0)*(r-r0)/(r1-r0); } } return EMC[EMC.length-1][1]; };
  rs.forEach(([id],i)=>{ em[id]=curve((i+1)*365/n)*PACE; });
  emCache={key, em, rs}; return emCache;
}
function em(id){ return emTable().em[id]; }
/* ---------- game plans (tactics) ----------
   pace: slow / normal / fast. offense: balanced / inside / three. defense: man / zone / press. boards: balanced / crash / getback.
   Effects are small on purpose (about +-2 points) so the calibrated results hold; they reward fitting the plan to the roster. */
const TAC_DEF={pace:"normal",off:"balanced",def:"man",reb:"balanced"};
function teamProfile(T){
  const r=rotation(T).slice(0,8); let w=0; const p={three:0,close:0,handle:0,perd:0,intd:0,oreb:0,dreb:0,sta:0,spd:0};
  for(const x of r){ w+=x.m; p.three+=x.p.a[A.three]*x.m; p.close+=x.p.a[A.close]*x.m; p.handle+=x.p.a[A.handle]*x.m; p.perd+=x.p.a[A.perd]*x.m; p.intd+=x.p.a[A.intd]*x.m; p.oreb+=x.p.a[A.oreb]*x.m; p.dreb+=x.p.a[A.dreb]*x.m; p.sta+=x.p.a[A.sta]*x.m; p.spd+=x.p.a[A.spd]*x.m; }
  for(const k in p) p[k]=w?p[k]/w:55; return p;
}
/* AI game plans: each team's profile is ranked against D1, so roughly 15% play fast, 15% slow, 12% press,
   20% zone, 25% hunt threes, 15% pound inside and 10% crash the glass. aiTactics(T) without a table gives the same idea for one team. */
function aiTactics(T, tbl){
  const p=teamProfile(T); const pr=(k,v)=>tbl? tbl[k].filter(x=>x<v).length/tbl[k].length : 0.5;
  const sp=p.spd+p.sta, pz=p.perd+p.spd*0.5+p.sta*0.5, zn=p.intd-p.perd, sh=p.three-p.close, cr=p.oreb-p.dreb;
  if(!tbl){ return {pace:"normal", off: sh>-2?"three":sh<-12?"inside":"balanced", def: zn>-6?"zone":"man", reb: cr>-6?"crash":"balanced"}; }
  return {pace: pr("sp",sp)>0.85?"fast":pr("sp",sp)<0.15?"slow":"normal",
    off: pr("sh",sh)>0.75?"three":pr("sh",sh)<0.15?"inside":"balanced",
    def: pr("pz",pz)>0.88?"press":pr("zn",zn)>0.8?"zone":"man",
    reb: pr("cr",cr)>0.9?"crash":"balanced"};
}
/* your plan is your staff's suggestion (the same way the computer picks for every school) until you change it */
function tacOf(T){ return T.id===G.user? (G.tac? Object.assign({},TAC_DEF,G.tac) : (T.tac||TAC_DEF)) : (T.tac||TAC_DEF); }
function planEdge(T, O){   // points per game from the matchup of game plans
  const t=tacOf(T), o=tacOf(O), p=T._prof||(T._prof=teamProfile(T)), q=O._prof||(O._prof=teamProfile(O));
  let e=0;
  if(t.off==="three") e+=(p.three-62)*0.09 + (o.def==="zone"?0.8:0);
  if(t.off==="inside") e+=(p.close-62)*0.09 - (o.def==="zone"?0.8:0) + (o.def==="press"?0.3:0);
  if(t.def==="press") e+=(60-q.handle)*0.07 + 0.3;
  if(t.def==="zone") e+=(60-q.three)*0.05 + (q.intd>0?0:0);
  if(t.def==="man") e+=(p.perd-60)*0.03;
  if(t.reb==="crash") e+=(p.oreb-q.dreb)*0.06 - 0.4;
  if(t.reb==="getback") e+=-0.2 + (o.pace==="fast"?0.6:0);
  return clamp(e,-2.5,2.5);
}
/* home court is worth more in some buildings (2K8's sixth man idea): prestige and facilities move it around the D1 average */
function homeEdge(T){ return clamp(HOME + 0.6 + (T.pres-50)/50*0.7 + (T.fac-60)/40*0.4, 2.0, 4.8); }
function simGame(g, neutral){
  if(neutral==null) neutral=!!g.neutral;
  const H=G.teams[g.h], A_=G.teams[g.a];
  H._prof=null; A_._prof=null;
  const eh=em(g.h), ea=em(g.a);
  const th=tacOf(H), ta=tacOf(A_);
  const pm=({slow:0.92,normal:1,fast:1.08}[th.pace]+{slow:0.92,normal:1,fast:1.08}[ta.pace])/2;   // possessions this game
  const pace = 68*pm + gauss()*4;
  const ue = g.h===G.user ? DF().game : g.a===G.user ? -DF().game : 0;   // difficulty edge, your games only
  const sd = (G.phase==="reg"||G.phase==="pre") ? SD_REG : SD_GAME;
  const edge = ((eh-ea) + planEdge(H,A_) - planEdge(A_,H))*pm + (neutral?0:homeEdge(H)) + ue;
  let margin = edge + gauss()*sd*Math.sqrt(pm);
  const base = pace*1.06 + (eh+ea)*0.08 + 1.5;   // two good teams don't score more: good defenses cancel good offenses
  let hs = Math.round(base + margin/2 + gauss()*3), as = Math.round(base - margin/2 + gauss()*3);
  // end of regulation: some one-possession games get tied up late (threes, fouling); about 6% of real games go to overtime
  const d0=hs-as; if(d0!==0 && Math.abs(d0)<=3 && rnd()<TIE_PULL){ if(d0>0) hs-=d0; else as+=d0; }
  const per=[[hs,as]]; let ot=0;
  while(hs===as){   // overtime: five minutes, one eighth of a game
    ot++; const ob=base*0.125, om=edge*0.125+gauss()*sd*Math.sqrt(pm*0.125);
    const oh=Math.max(0,Math.round(ob+om/2+gauss()*1.2)), oa=Math.max(0,Math.round(ob-om/2+gauss()*1.2));
    per.push([oh,oa]); hs+=oh; as+=oa;
    if(ot>=5 && hs===as){ hs++; per[ot][0]++; }
  }
  g.hs=hs; g.as=as; g.done=1; g.ot=ot;
  if(!g.id) g.id=G.year+"-x"+(G.boxN=(G.boxN||0)+1);
  G.box=G.box||{};
  G.box[g.id]={h:g.h,a:g.a,hs,as,tag:g.tag||"",y:G.year,d:(G.phase==="reg"||G.phase==="pre")?(G.dates?G.dates[Math.min(G.day,G.dates.length-1)]:""):(G._pd?((G._pdi++)%2?G._pd2:G._pd):""), nt:neutral?1:0,ph:box(H,hs,th,ta,ot),pa:box(A_,as,ta,th,ot)}; if(ot){ G.box[g.id].ot=ot; G.box[g.id].per=per; }
  const rH=H.rec, rA=A_.rec;
  rH.pf+=hs; rH.pa+=as; rA.pf+=as; rA.pa+=hs;
  if(hs>as){ rH.w++; rA.l++; if(g.conf){rH.cw++; rA.cl++;} } else { rA.w++; rH.l++; if(g.conf){rA.cw++; rH.cl++;} }
  (H.games=H.games||[]).push({o:g.a, us:hs, them:as, home:neutral?0:1, conf:g.conf, y:G.year, tag:g.tag||"", id:g.id, ot});
  (A_.games=A_.games||[]).push({o:g.h, us:as, them:hs, home:neutral?0:-1, conf:g.conf, y:G.year, tag:g.tag||"", id:g.id, ot});
  return g;
}
/* box score: shot mix and makes come from each player's attributes */
/* the box score reads attributes against the league as it was in 2026-27, so the stat environment holds steady as players develop */
function leagueAttr(){ const s=new Array(15).fill(0); let n=0; for(const T of Object.values(G.teams)) for(const id of T.roster){ const p=G.players[id]; if(!p) continue; p.a.forEach((v,k)=>s[k]+=v); n++; } return s.map(v=>+(v/Math.max(1,n)).toFixed(2)); }
let aaOff=null, aaKey="";
function AA(p){ const key=G.year+"|"+(G.lgA?G.lgA.join(","):""); if(key!==aaKey){ aaKey=key; aaOff=(G.lgA&&G.lgA0)?G.lgA.map((v,k)=>v-G.lgA0[k]):null; } return aaOff? p.a.map((v,k)=>v-aaOff[k]) : p.a; }
function box(T, pts, tac, opp, ot){
  tac=tac||TAC_DEF; opp=opp||TAC_DEF; const fm=1+(ot||0)*0.125;   // overtime adds five minutes a period
  const r = rotation(T);
  const PU={PG:0.98,SG:1,SF:1.05,PF:1,C:0.98};   // usage by position, tuned to D1 top-scorer mix
  let use = r.map(x=>{ const q=AA(x.p); return Math.pow(x.p.ovr/60,USEP)*x.m*PU[x.p.pos]*(0.55+q[A.close]/300+q[A.three]/300+q[A.mid]/500); });
  let tot = use.reduce((a,b)=>a+b,0)||1;
  use = use.map(u=>Math.min(u,tot*UCAP)); tot = use.reduce((a,b)=>a+b,0)||1;
  const rows=[];
  r.forEach((x,i)=>{
    const p=x.p, s=p.st; const m=Math.max(0,x.m*fm+gauss()*2.5); if(m<=0.5) return; const pa=AA(p);
    const b0=[s.pts,s.reb,s.ast,s.stl,s.blk,s.tov,s.fgm,s.fga,s.tpm,s.tpa,s.ftm,s.fta];
    s.gp++; if(x.st) s.gs++; s.min+=m; if(p.rs) p.rs=0;   // playing in a game uses up the redshirt
    const tf=(tac.def==="press"?1.35:1)*(tac.pace==="fast"?1.15:tac.pace==="slow"?0.9:1)*(tac.reb==="crash"?1.08:1);
    p.fat=clamp((p.fat||0)+Math.max(0,m-28)*0.6*(1.15-p.a[A.sta]/400)*tf+(tf>1.1?m*0.05:0),0,100);   // wear and tear
    const sh = pts*use[i]/tot;
    const tRate = clamp((pa[A.three]-25)/95*(tac.off==="three"?1.18:tac.off==="inside"?0.82:1)*(opp.def==="zone"?1.1:1),0.03,0.7);
    const ftShare = clamp(0.155+(pa[A.close]+pa[A.str]-110)/550,0.08,0.32);
    const tp = clamp(0.20+pa[A.three]/430,0.18,0.45), ftp=clamp(0.43+pa[A.ft]/250,0.48,0.94);
    const twop = clamp(0.345+pa[A.close]/600+pa[A.mid]/1200,0.37,0.67);
    const fta = Math.max(0,Math.round(sh*ftShare/ftp+gauss()*0.8));
    const ftm = Math.min(fta,Math.max(0,Math.round(fta*ftp+gauss()*0.5)));
    const rest = Math.max(0,sh-ftm);
    const tpm = Math.max(0,Math.round(rest*tRate/3+gauss()*0.6));
    const fgm2 = Math.max(0,Math.round((rest-tpm*3)/2));
    const tpa = Math.max(tpm, Math.round(tpm/tp + (tRate>0.2?gauss()*0.7:0)));
    const fga2 = Math.max(fgm2, Math.round(fgm2/twop));
    s.tpm+=tpm; s.tpa+=tpa; s.fgm+=tpm+fgm2; s.fga+=tpa+fga2; s.ftm+=ftm; s.fta+=fta;
    s.pts+=tpm*3+fgm2*2+ftm;
    s.reb+=Math.max(0,Math.round(m/40*(0.6+pa[A.oreb]/40+0.8+pa[A.dreb]/14)*1.08*(tac.reb==="crash"?1.05:1)+gauss()));
    s.stl+=Math.max(0,Math.round(m/40*(0.11+pa[A.stl]/55)+gauss()*.5));
    s.blk+=Math.max(0,Math.round(m/40*Math.max(0,(pa[A.blk]-30)/26)+gauss()*.4));
    s.tov+=Math.max(0,Math.round(m/40*(1.0+(pa[A.pass]+(100-pa[A.handle]))/80)*(opp.def==="press"?1.15:1)+gauss()*.6));
    if(tac.def==="press") s.stl+=rnd()<m/40*0.25?1:0;
    injuryCheck(p, m, T);
    const b1=[s.pts,s.reb,s.ast,s.stl,s.blk,s.tov,s.fgm,s.fga,s.tpm,s.tpa,s.ftm,s.fta];
    rows.push([p.id,p.n,p.pos,x.st?1:0,Math.round(m),...b1.map((v,k)=>v-b0[k])]);
  });
  // assists: about 53% of made shots are assisted, and the best passers get most of them
  const fgmT=rows.reduce((a,r)=>a+r[11],0); let astT=Math.max(0,Math.round(fgmT*0.53+gauss()*1.5));
  const aw=rows.map(r=>{ const p=G.players[r[0]]; return r[4]*Math.pow(Math.max(5,AA(p)[A.pass]-22),2.0); }); const awT=aw.reduce((a,b)=>a+b,0)||1;
  rows.forEach((r,i)=>{ const v=Math.max(0,Math.round(astT*aw[i]/awT+gauss()*0.6)); r[7]=v; G.players[r[0]].st.ast+=v; });
  // rebounds, steals and blocks keep their team totals but go mostly to the players built for them (real D1 leaders: about 12 rpg, 3 spg, 4 bpg)
  const spread=(col,key,wfn,nz)=>{ const tot=rows.reduce((t,r)=>t+r[col],0); const w=rows.map(r=>wfn(G.players[r[0]],r[4])); const wt=w.reduce((t,v)=>t+v,0)||1;
    rows.forEach((r,i)=>{ const v=Math.max(0,Math.round(tot*w[i]/wt+gauss()*nz)); G.players[r[0]].st[key]+=v-r[col]; r[col]=v; }); };
  spread(6,"reb",(p,m)=>{ const q=AA(p); return m*Math.pow((0.35*q[A.oreb]+0.65*q[A.dreb])/50,REBP); },1);
  spread(8,"stl",(p,m)=>m*Math.pow(AA(p)[A.stl]/50,STLP),0.45);
  spread(9,"blk",(p,m)=>m*Math.pow(Math.max(5,AA(p)[A.blk]-20)/50,BLKP),0.4);
  // make the box score add up to the final score: the difference goes to free throws (or twos) of the top scorers
  let diff=pts-rows.reduce((a,r)=>a+r[5],0);
  // in very low-scoring games the extra points can be all threes, so after a full pass with no change a three comes off (or a two becomes a free throw)
  let stall=0;
  for(let k=0;diff!==0&&k<600&&rows.length;k++){
    const r=rows[k%rows.length], s=G.players[r[0]].st, d0=diff;
    if(diff>=2){ r[5]+=2; r[11]++; r[12]++; s.pts+=2; s.fgm++; s.fga++; diff-=2; }
    else if(diff===1){ r[5]++; r[15]++; r[16]++; s.pts++; s.ftm++; s.fta++; diff--; }
    else if(diff<=-2 && r[11]-r[13]>0){ r[5]-=2; r[11]--; r[12]--; s.pts-=2; s.fgm--; s.fga--; diff+=2; }
    else if(diff<0 && r[15]>0){ r[5]--; r[15]--; r[16]--; s.pts--; s.ftm--; s.fta--; diff++; }
    else if(diff<0 && stall>=rows.length && r[13]>0){ r[5]-=3; r[11]--; r[12]--; r[13]--; r[14]--; s.pts-=3; s.fgm--; s.fga--; s.tpm--; s.tpa--; diff+=3; }
    else if(diff===-1 && stall>=rows.length && r[11]-r[13]>0){ r[5]--; r[11]--; r[12]--; r[15]++; r[16]++; s.pts--; s.fgm--; s.fga--; s.ftm++; s.fta++; diff++; }
    stall = diff===d0 ? stall+1 : 0;
  }
  return rows;
}

/* ---------- injuries ----------
   NCAA Injury Surveillance: men's basketball game injuries about 8-10 per 1,000 athlete exposures, practice about half,
   most cost under a day; ankle sprains are the most common, then knee and head. */
const INJ=[ // name, weight, min games, max games
  ["Ankle sprain",30,1,3],["Knee sprain",11,2,6],["Concussion",11,1,3],["Hand/finger injury",9,1,3],["Hamstring strain",8,1,4],
  ["Groin strain",5,1,4],["Back spasms",6,1,3],["Illness",7,1,2],["Shoulder injury",4,2,6],["Foot stress fracture",5,6,14],
  ["Torn meniscus",2.5,5,10],["Broken wrist",1.5,6,12],["Torn ACL",1.5,99,99]];
const INJW=INJ.reduce((a,x)=>a+x[1],0);
function practiceMult(){ return {full:1.25, normal:1, light:0.7}[G.practice]||1; }
function injuryCheck(p, mins, T){
  if(p.inj) return;
  const fat=1+(p.fat||0)/60;
  const pm = T.id===G.user? practiceMult():1;
  if(rnd() < 0.0034*(mins/30)*fat*pm) injure(p);
}
function injure(p){
  let r=rnd()*INJW, t=INJ[0]; for(const x of INJ){ r-=x[1]; if(r<=0){ t=x; break; } }
  const g = t[3]>=99 ? 60 : rint(t[2],t[3]);
  p.inj=g; p.injType=t[0];
  G.injLog=(G.injLog||0)+1;
  if(p.tid===G.user) addNews(p.n+" ("+t[0]+") is out "+(g>=60?"for the season":g+" game"+(g>1?"s":""))+".");
}
function practiceDay(){
  const pm=practiceMult();
  for(const T of Object.values(G.teams)){
    const u=T.id===G.user;
    for(const id of T.roster){ const p=G.players[id]; if(p.inj) continue;
      if(rnd()<0.0009*(u?pm:1)) injure(p);
      p.fat=Math.max(0,(p.fat||0)-(u? {full:2,normal:3,light:4.5}[G.practice] : 3));
      if(u) p.xp=(p.xp||0)+({full:1.4,normal:1,light:0.6}[G.practice])*0.36;
    }
  }
}

/* ---------- power rating (NET-like) ---------- */
function power(){
  const ids=Object.keys(G.teams);
  const R={}; ids.forEach(i=>R[i]=em(i));
  const base={}; ids.forEach(i=>base[i]=R[i]);
  for(let it=0;it<6;it++){
    const N={};
    ids.forEach(i=>{
      const gs=(G.teams[i].games||[]).filter(x=>x.y===G.year);
      if(!gs.length){ N[i]=R[i]; return; }
      let s=0; gs.forEach(x=>{ const m=clamp(x.us-x.them-x.home*HOME,-22,22); s+=m+R[x.o]; });
      N[i]=(s + base[i]*4)/(gs.length+4);
    });
    Object.assign(R,N);
  }
  ids.forEach(i=>G.teams[i].rec.str=+R[i].toFixed(2));
  return R;
}
function poll(){
  const R=power();
  const ids=Object.keys(G.teams);
  const sc=i=>{ const r=G.teams[i].rec; const g=r.w+r.l; return R[i] + (g? (r.w/g-0.5)*14:0) - r.l*0.8; };
  return ids.sort((a,b)=>sc(b)-sc(a)).slice(0,25);
}

/* ---------- program grades (pitch grades) ---------- */
function pctRank(val, arr){ let c=0; for(const v of arr) if(v<val) c++; return c/arr.length; }
let gradeCache=null;
function gradeTables(){
  if(gradeCache && gradeCache.day===G.day && gradeCache.y===G.year && gradeCache.u===G.user) return gradeCache;
  const T=Object.values(G.teams);
  gradeCache={day:G.day,y:G.year,u:G.user, nil:T.map(budgetOf), pres:T.map(t=>t.pres), fac:T.map(t=>t.fac), cs:T.map(t=>t.cs), str:T.map(t=>t.rec.str||t.str0), pro:T.map(t=>proScore(t)), conf:T.map(t=>D.cstr[t.conf]), tg:{}};
  return gradeCache;
}
function grades(T, R){
  const g=gradeTables();
  let base=g.tg[T.id];
  if(!base){ base=[0, pctRank(budgetOf(T),g.nil), pctRank(T.pres,g.pres), pctRank(T.rec.str||T.str0,g.str), pctRank(T.cs+(T.id===G.user?G.coachPres:0),g.cs), pctRank(T.fac,g.fac), clamp(pctRank(proScore(T),g.pro)*0.8+pctRank(T.pres,g.pres)*0.2,0,1), pctRank(D.cstr[T.conf],g.conf), 0.5]; g.tg[T.id]=base; }
  const out=base.slice(); out[0]= R ? playTime(T,R) : 0.6; out[8]= R ? homeFit(T,R) : 0.5; return out;
}
function proScore(T){ return (T.proReal||0) + (T.pros||0)*0.8; }
function playTime(T,R){
  const back=T.roster.map(id=>G.players[id]).filter(p=>p.cls!=="SR" && p.cls!=="GR");
  const ahead = back.filter(p=>p.pos===R.pos && p.ovr>=R.ovr-4).length;
  // shots and touches: other players as good as him, coming back or signed, at any spot (real top recruits spread out: ESPN 2027 top 25 went to 17 schools)
  const stars = back.filter(p=>p.pos!==R.pos && p.ovr>=R.ovr-2).length + T.commits.filter(c=>c.pos!==R.pos && (c.ovr||0)>=R.ovr-2).length;
  return clamp(1-ahead*0.28-(T.commits.filter(c=>c.pos===R.pos).length)*0.2-stars*0.12,0,1);
}
function letter(x){ const L=[[0.93,"A+"],[0.85,"A"],[0.77,"A-"],[0.69,"B+"],[0.6,"B"],[0.52,"B-"],[0.44,"C+"],[0.36,"C"],[0.28,"C-"],[0.18,"D"],[0,"F"]]; return L.find(l=>x>=l[0])[1]; }
function dealbreakerFails(T,R){ return R.db>=0 && grades(T,R)[R.db] < 0.52; }

/* ---------- recruiting ---------- */
function rpWeekly(){ const T=G.teams[G.user]; return Math.round((40 + T.cs/2 + T.fac/4 + 8*((G.bud&&G.bud.rec)||0))*DF().rp); }
function needAt(T,pos){
  const r=T.roster.map(id=>G.players[id]).filter(p=>!(p.cls==="SR"||p.cls==="GR"));
  const c=r.filter(p=>p.pos===pos).length + T.commits.filter(x=>x.pos===pos).length;
  return clamp(3-c,0,3);
}
let AFF=+((typeof process!=="undefined"&&process.env&&process.env.AFF)||24), APR=+((typeof process!=="undefined"&&process.env&&process.env.APR)||0.3);
function affinity(tid, rid){ let h=2166136261; const k=tid+"|"+rid; for(let i=0;i<k.length;i++){ h^=k.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return ((h%2001)/1000-1)*AFF; }
function appeal(T, R, offer){
  if(dealbreakerFails(T,R)) return 0;
  const gr=grades(T,R);
  const nilScore = offer? 26*Math.min(1.6, offer/R.ask) : 0;
  let s = T.pres*0.30 + T.fac*0.12 + nilScore + gr[0]*14 + (T.pres-(R.ovr-30))*APR;
  s += gr[R.pri[0]]*18 + gr[R.pri[1]]*9;
  s += homeFit(T,R)*10;   // every recruit leans toward home a little
  s += affinity(T.id,R.id);   // relationships, family ties, a coach he clicks with: the reasons recruits spread out (ESPN 2027 top 100: 67 schools)
  if(R.pri[0]===1) s += nilScore*0.4;
  return Math.max(0,s);
}
function teamLevel(T){ return teamRating(T)+3; }
/* spots for next year: seniors leave, players rated 85+ usually turn pro, and about one player a year transfers */
function openSpots(T){
  const ret=T.roster.filter(id=>{const p=G.players[id]; return p.cls!=="SR"&&p.cls!=="GR"&&p.ovr<85;}).length;
  return clamp(Math.min(16-ret, classCap(T))-T.commits.length,0,5);   // most rosters are built in the portal now: high school classes run 2-5
}
// the 12 most prestigious programs keep high school classes to 4 and fill the rest from the portal, so top recruits spread out
let eliteKey=-1, eliteIds=null;
function classCap(T){ if(eliteKey!==G.year||!eliteIds){ eliteKey=G.year; eliteIds=new Set(Object.values(G.teams).sort((a,b)=>b.pres-a.pres).slice(0,12).map(t=>t.id)); } return eliteIds.has(T.id)?4:5;
}
/* suitors: a recruit's rank in his class maps to a range of team ranks (No. 1 recruit: the top few programs;
   No. 1,000: low-majors), with closer ranks more likely. Six suitors each. */
function assignSuitors(){
  const ranked=Object.values(G.teams).map(t=>[t.id,teamLevel(t)+t.pres*0.08]).sort((a,b)=>b[1]-a[1]);   // you stay on lists even with auto-recruiting off, so turning it back on works right away
  const n=ranked.length;
  for(const r of G.recruits){
    if(r.stat==="signed") continue;
    // recruit rank to team rank: below the top 300 it is proportional; above it the curve flattens, so top-100 recruits spread over about 70 schools (ESPN 2027 class: 67)
    const tr=r.rk>=300 ? r.rk*365/1500*0.85 : 5+57*Math.pow(r.rk/300,0.45);
    const pool=[];
    const wd=r.rk<=300?0.45:0.18, lo=r.rk<=300?-1.6:-0.9, hi=r.rk<=300?1.6:1.2;   // top-300 recruits draw a wider range of schools
    ranked.forEach((x,i)=>{ const d=Math.log((i+1)/tr); if(d>lo&&d<hi) pool.push([x[0], Math.exp(-d*d/wd)]); });
    if(pool.length<4) ranked.slice(Math.max(0,Math.round(tr)-4), Math.round(tr)+4).forEach(x=>pool.push([x[0],1]));
    // top recruits hear from schools across the country, not only the few at the very top
    if(r.rk<=120){ const wide=Math.round(14+r.rk*0.4); ranked.slice(0,wide).forEach((x,i)=>{ if(!pool.some(p=>p[0]===x[0])) pool.push([x[0], 0.3/Math.sqrt(1+i*0.5)]); }); }
    r.suit=[];
    const ns=r.rk<=60?10:r.rk<=200?8:6;   // the best recruits draw more schools
    for(let k=0;k<ns&&pool.length;k++){ let tot=pool.reduce((a,x)=>a+x[1],0), x=rnd()*tot, i=0; for(;i<pool.length-1;i++){ x-=pool[i][1]; if(x<=0) break; } r.suit.push(pool.splice(i,1)[0][0]); }
    if(r.commit&&!r.suit.includes(r.commit)) r.suit.push(r.commit);
  }
  // every school works a board of prospects near its level (real programs recruit a few dozen a class), so even the very top programs, and your staff, always have targets
  fillBoards(ranked); G.boards=1;
}
function fillBoards(ranked, only){
  ranked=ranked||Object.values(G.teams).map(t=>[t.id,teamLevel(t)+t.pres*0.08]).sort((a,b)=>b[1]-a[1]);
  const cnt={}; for(const r of G.recruits) for(const t of (r.suit||[])) cnt[t]=(cnt[t]||0)+1;
  const open=G.recruits.filter(r=>r.stat!=="signed"&&!r.juco);
  ranked.forEach(([tid],i)=>{
    if(only&&tid!==only) return;
    const need=MINL-(cnt[tid]||0); if(need<=0) return; const T=G.teams[tid];
    open.filter(r=>!(r.suit||[]).includes(tid)).map(r=>{ const tr=r.rk>=300 ? r.rk*365/1500*0.85 : 5+57*Math.pow(r.rk/300,0.45); return [r, Math.abs(Math.log((i+1)/tr))-homeFit(T,r)*0.3+rnd()*0.3]; })
      .sort((a,b)=>a[1]-b[1]).slice(0,need).forEach(([r])=>{ (r.suit=r.suit||[]).push(tid); });
  });
}
let MINL=+((typeof process!=="undefined"&&process.env&&process.env.MINL)||24);
/* stages from College Football 27: Open, Top 5, Top 3, Verbal (a Top 3 school can flip him), Signed */
function stage(r){
  if(r.stat==="signed") return "Signed";
  if(r.stat==="committed") return "Verbal";
  const n=Object.keys(r.interest).length;
  const prog=G.phase==="reg"||G.phase==="pre"? G.day/Math.max(1,G.sched.length) : 1;
  if(prog>=0.53 && n>=3) return "Top 3";
  if(prog>=0.27 && n>=5) return "Top 5";
  return "Open";
}
function inList(r,tid){
  const st=stage(r); if(st==="Open") return true;
  const ranked=Object.entries(r.interest).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  if(st==="Top 5") return ranked.slice(0,5).includes(tid);
  return ranked.slice(0,3).includes(tid)||r.commit===tid;
}
function weeklyRecruiting(){
  const user=G.teams[G.user]; let staffN=0;
  for(const r of G.recruits){
    if(r.stat==="signed") continue;
    for(const tid of (r.suit||[])){
      const t=G.teams[tid]; if(!t) continue;
      if(r.commit!==tid && openSpots(t)<=0) continue;
      if(!inList(r,tid)) continue;
      if(tid===G.user){ if(!G.autoRec) continue; staffN++; }
      const aiOffer = nextSpace(t)>r.ask*0.5 ? r.ask*(0.7+rnd()*0.5) : 0;
      r.interest[tid]=(r.interest[tid]||0)+appeal(t,r,aiOffer)*(r.rk<=150?0.06:0.05)*(0.7+rnd()*0.6)*(tid===G.user?DF().rec:staffFocus(t,r));
      if(aiOffer){ r.ai=r.ai||{}; r.ai[tid]=aiOffer; }
    }
    if(G.board.includes(r.id) && inList(r,G.user)) r.interest[G.user]=(r.interest[G.user]||0)+appeal(user,r,r.offer)*0.035*(0.8+rnd()*0.4)*DF().rec;
  }
  for(const r of G.recruits){
    if(r.stat==="signed") continue;
    const ent=Object.entries(r.interest).sort((a,b)=>b[1]-a[1]);
    if(!ent.length) continue;
    const [lead,v]=ent[0], second=ent[1]?ent[1][1]:0;
    if(r.stat==="committed" && r.commit){
      if(lead!==r.commit && v>(r.interest[r.commit]||0)*1.3+5 && openSpots(G.teams[lead])>0 && rnd()<0.25){ const old=r.commit; dropCommit(r); commitTo(r, lead, true, old); }
      else if(G.day>=G.sched.length-24 && rnd()<0.08){ r.stat="signed"; if(r.commit===G.user) addNews(r.n+" signed with you."); }
    } else if(v>32+r.ovr*0.2 && v-second>4 && openSpots(G.teams[lead])>0 && rnd()<0.22+G.day*0.0035){
      if(lead===G.user && openSpots(user)<=0) continue;
      if(lead===G.user && G.autoRec && !r.offer){ r.offer=+Math.min(r.ai&&r.ai[lead]||r.ask*0.8, Math.max(0,nextSpace(user))).toFixed(3); }
      commitTo(r, lead);
    }
  }
  G.staffN=G.autoRec?staffN:0;   // shown on the Recruiting tab so you can see the staff working while you sim
}
// a staff that already has two or three top-100 commits moves its time to other targets (ESPN 2027: no school has more than 4 of the top 100)
function topCommits(T){ return T.commits.filter(c=>(c.rk||999)<=100).length; }
function staffFocus(T,r){ return r.rk<=100 ? [1,0.85,0.6,0.35,0.2][Math.min(4,topCommits(T))] : 1; }
function commitTo(r, tid, flip, from){
  const T=G.teams[tid]; r.stat="committed"; r.commit=tid;
  const amt = tid===G.user ? r.offer : Math.min((r.ai&&r.ai[tid])||r.ask*0.6, Math.max(0,nextSpace(T)*(r.ai&&r.ai[tid]?1:0.3)));   // other schools can't promise more than they have left either
  r.deal=+(amt||0).toFixed(3); T.pledged=(T.pledged||0)+r.deal;
  T.commits.push({id:r.id,pos:r.pos,ovr:r.ovr,rk:r.rk});
  if(tid===G.user) addNews((flip?"FLIP: ":"")+r.n+" ("+r.pos+", GFO "+r.ovr+") committed to you"+(r.deal?" for "+money(r.deal):"")+".");
  else if(from===G.user) addNews(r.n+" flipped from you to "+tn(tid)+".");
  else {
    const fin=Object.entries(r.interest||{}).filter(x=>x[0]!==tid).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]);
    if(fin.includes(G.user)) addNews(r.n+" ("+r.pos+", No. "+r.rk+") picked "+tn(tid)+" over you"+(flip?" (flipped from "+tn(from)+")":"")+".");
    else if(r.rk<=50) addNews("Decision day: No. "+r.rk+" "+r.n+" picks "+tn(tid)+(fin.length?" over "+fin.map(tn).join(" and "):"")+(flip?" (flipped from "+tn(from)+")":"")+".");
  }
}
function dropCommit(r){
  const T=G.teams[r.commit]; if(!T) return;
  T.commits=T.commits.filter(x=>x.id!==r.id); T.pledged=Math.max(0,(T.pledged||0)-(r.deal||0));
  r.commit=null; r.stat="open"; r.deal=0;
}
function findRecruit(rid){ let r=G.recruits.find(x=>x.id===rid); if(r) return [r,true]; for(const y in G.future){ r=G.future[y].find(x=>x.id===rid); if(r) return [r,false]; } return [null,false]; }
function act(rid, kind, amt){
  const [r,active]=findRecruit(rid); if(!r) return "Not found";
  const T=G.teams[G.user];
  if(r.stat==="signed") return r.n+" already signed with "+tn(r.commit)+".";
  if(!active && (kind==="offer"||kind==="visit")) return r.n+" is in the "+r.yr+" class. NIL offers and official visits open when his class is up.";
  if(active && !inList(r,G.user)) return r.n+" cut you from his list ("+stage(r)+").";
  if(dealbreakerFails(T,r)) return r.n+"'s dealbreaker is "+PRI[r.db]+". Your grade there is too low.";
  const cost={scout:10,contact:15,call:25,visit:60}[kind];
  if(kind==="offer"){
    amt=+amt||0; const room=nextSpace(T)+(r.offer||0);
    if(amt>room+1e-6) return "Not enough NIL space. You have "+money(Math.max(0,room))+".";
    r.offer=amt; r.interest[G.user]=(r.interest[G.user]||0)+(amt?8:0);
    if(!G.board.includes(rid)) G.board.push(rid);
    return "Offer to "+r.n+" set at "+money(amt)+".";
  }
  if(G.rp<cost) return "Not enough recruiting points this week.";
  if(kind==="visit"){ if(G.visits>=5) return "You have used all 5 official visits."; if(r.visit) return "He already visited."; G.visits++; r.visit=1; r.scouted=3; }
  G.rp-=cost;
  if(!G.board.includes(rid)) G.board.push(rid);
  if(kind==="scout"){ r.scouted=Math.min(3,r.scouted+1); return "Scouted "+r.n+"."+(r.scouted>=2?(r.tru-r.ovr>=4?" He looks like a GEM.":r.tru-r.ovr<=-4?" He looks like a BUST.":" He is about what his ranking says."):""); }
  // each repeat of the same pitch to the same recruit is worth less than the last
  r.acts=r.acts||{}; const n=r.acts[kind]=(r.acts[kind]||0)+1;
  const gain={contact:8,call:13,visit:34}[kind]*(0.6+appeal(T,r,r.offer)/140)*(active?1:0.5)/(1+0.3*(n-1))*DF().rec;
  r.interest[G.user]=(r.interest[G.user]||0)+gain;
  return r.n+": interest up "+gain.toFixed(1)+".";
}
function interestRank(r){ return Object.entries(r.interest).sort((a,b)=>b[1]-a[1]); }
// stars by class rank, the usual cutoffs: 5 for the top 25, 4 for 26-125, 3 for 126-400, 2 for 401-900, 1 below that
function stars(rk){ return rk<=25?5:rk<=125?4:rk<=400?3:rk<=900?2:1; }
/* recommended targets: recruits you can realistically land who would help, with the reasons.
   Fit is how you stack up in his eyes against the other schools on his list (same pitch the game uses for every school). */
function recommend(n){
  const T=G.teams[G.user], room=Math.max(0,nextSpace(T)), out=[];
  const d=depth(T), repl=(d[9]||d[d.length-1]||{ovr:50}).ovr;
  for(const r of G.recruits){
    if(r.stat==="signed"||r.commit) continue;
    if(!inList(r,G.user)) continue;
    if(dealbreakerFails(T,r)) continue;
    const est=r.scouted>=2||r.visit?r.tru:r.ovr;
    if(est<repl-6) continue;
    const offer=Math.min(r.ask,room+(r.offer||0)), mine=appeal(T,r,r.offer||offer);
    let best=0; for(const tid of (r.suit||[])) if(tid!==G.user&&G.teams[tid]) best=Math.max(best,appeal(G.teams[tid],r,(r.ai&&r.ai[tid])||r.ask*0.9));
    const ent=interestRank(r), myI=r.interest[G.user]||0, topO=(ent.find(e=>e[0]!==G.user)||[null,0])[1];
    const chance=1/(1+Math.exp(-((mine-best)/9+(myI-topO)/14)));
    if(chance<0.25) continue;
    const gr=grades(T,r), why=[], hf=homeFit(T,r);
    if(hf>=1) why.push("In-state"); else if(hf>=0.65) why.push("Close to home");
    if(gr[0]>=0.75) why.push("Playing time at "+r.pos);
    for(const k of r.pri.slice(0,2)) if(k!==0&&k!==8&&gr[k]>=0.69) why.push("Wants "+["","NIL money","program prestige","a title contender","coach prestige","facilities","pro potential","conference prestige",""][k]+": you're "+letter(gr[k]));
    if(r.ask<=room+(r.offer||0)) why.push("His ask fits your NIL"); else why.push("Asks "+money(r.ask)+", more than you have left");
    if((r.scouted>=2||r.visit)&&r.tru-r.ovr>=4) why.push("Scouting says gem");
    const rank=ent.findIndex(e=>e[0]===G.user); if(rank>=0&&rank<3&&myI>0) why.push("You're in his top 3");
    out.push({r, chance, why, score:est+gr[0]*4+hf*3+chance*8});
  }
  return out.sort((a,b)=>b.score-a.score).slice(0,n||8);
}

/* ---------- conference tournaments ---------- */
function confStandings(conf){
  return Object.values(G.teams).filter(t=>t.conf===conf).sort((a,b)=>{
    const pa=a.rec.cw/Math.max(1,a.rec.cw+a.rec.cl), pb=b.rec.cw/Math.max(1,b.rec.cw+b.rec.cl);
    return pb-pa || (b.rec.w-a.rec.w) || (b.rec.str-a.rec.str);
  });
}
function initConfT(){
  power(); G.ctour={};
  const confs=[...new Set(Object.values(G.teams).map(t=>t.conf))];
  for(const c of confs){ let field=confStandings(c).map(t=>t.id); if(c==="ivy") field=field.slice(0,4); G.ctour[c]={field, alive:field.slice(), rounds:[], champ:null}; }
  { const c=G.teams[G.user].conf; if(G.ctour[c]&&G.ctour[c].field[0]===G.user) rewards([["creg",D.confs[c]]],"Reward"); }
}
/* plays the next round in every conference tournament; returns true when every champion is set */
function confRound(){
  if(!G.ctour){ initConfT(); G.ctRmax=Math.max(1,...Object.values(G.ctour).map(x=>Math.ceil(Math.log2(Math.max(2,x.field.length))))); }
  let done=true;
  { const S=selSunday(G.year), k=Math.max(0,...Object.values(G.ctour).map(x=>x.rounds.length)); setPostDate(isoPlus(S,-1-(ctRmax()-1-Math.min(k,ctRmax()-1)))); }
  const cs=Object.entries(D.cstr).sort((a,b)=>a[1]-b[1]); const lowConf=new Set(cs.slice(0,Math.floor(cs.length/2)).map(x=>x[0]));
  for(const c in G.ctour){
    const X=G.ctour[c]; if(X.champ) continue;
    const alive=X.alive; let p2=1; while(p2*2<=alive.length) p2*=2;
    const seedIdx={}; X.field.forEach((t,i)=>seedIdx[t]=i);
    const site = lowConf.has(c);   // smaller leagues play their tournament games at the higher seed's gym (America East, Patriot, NEC style)
    const rr=[]; let next;
    const play=(a,b)=>{ const g=simGame({h:a,a:b,conf:0,tag:D.confs[c]+" tournament"},!site); rr.push({id:g.id,h:a,a:b,hs:g.hs,as:g.as}); return g.hs>g.as?a:b; };
    if(alive.length>8){
      // the top four seeds start in the quarterfinals; everyone else plays down to four first (like the SEC, ACC and Big Ten formats)
      const top=alive.slice(0,4), rest=alive.slice(4); let p=1; while(p*2<=rest.length) p*=2; if(p===rest.length) p=rest.length/2;
      const extra=rest.length-p, safe=rest.slice(0,rest.length-2*extra), bot=rest.slice(rest.length-2*extra);
      const w=[]; for(let i=0;i<extra;i++) w.push(play(bot[i], bot[bot.length-1-i]));
      next=top.concat(safe, w);
    } else if(alive.length>p2){
      const extra=alive.length-p2; const top=alive.slice(0,p2-extra), bot=alive.slice(p2-extra); const w=[];
      for(let i=0;i<extra;i++) w.push(play(bot[i], bot[bot.length-1-i]));
      next=top.concat(w);
    } else {
      next=[]; for(let i=0;i<alive.length/2;i++) next.push(play(alive[i], alive[alive.length-1-i]));
    }
    next.sort((a,b)=>seedIdx[a]-seedIdx[b]);   // the top seed left always gets the lowest seed left
    X.rounds.push(rr); X.alive=next;
    if(next.length===1){ X.champ=next[0]; if(c===G.teams[G.user].conf) addNews(X.champ===G.user?"You won the "+D.confs[c]+" tournament and the automatic bid!":tn(X.champ)+" won the "+D.confs[c]+" tournament."); if(X.champ===G.user) rewards([["ctour",D.confs[c]]],"Reward"); }
    else done=false;
  }
  return done;
}

/* ---------- NCAA tournament, 76 teams ---------- */
// the committee does not see true strength: its seed list misses by a few points either way (a fixed draw per team and season)
let SELNZ=+((typeof process!=="undefined"&&process.env&&process.env.SELNZ)||3);   // calibrate.js: 3 points puts 12 seeds at about 33% against 5s (1985-2026: 35%), 1 seeds still win about 61% of titles
function hashU(k){ let h=2166136261; for(let i=0;i<k.length;i++){ h^=k.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return (h+0.5)/4294967296; }
// it knows the best teams well (no miss for the top 8 by power), and misses more on teams it sees less of (full size from about the 38th team down)
const RK_CACHE=new WeakMap();
function powerRank(R){ let m=RK_CACHE.get(R); if(!m){ m={}; Object.keys(R).sort((a,b)=>R[b]-R[a]).forEach((id,i)=>m[id]=i+1); RK_CACHE.set(R,m); } return m; }
function selNoise(i,R){ const f=clamp(((powerRank(R)[i]||365)-8)/30,0,1); if(!f) return 0; const k=i+"|"+G.year+"|"+(G.salt||0), u=hashU(k+"a"), v=hashU(k+"b"); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)*SELNZ*f; }
function selScore(i,R){ const r=G.teams[i].rec; const g=Math.max(1,r.w+r.l); const wp=r.w/g; return R[i] + (wp-0.5)*4 - Math.max(0,0.56-wp)*45 + selNoise(i,R); }   // the committee almost never takes a team near .500
const ORDER=[1,16,8,9,5,12,4,13,6,11,3,14,7,10,2,15];
/* the committee's field: automatic bids plus the best at-large teams, the 12 lowest of each kind in the Opening Round */
function buildField(aq, R){
  const aqSet=new Set(aq);
  const nAt = 76-aq.length;
  const atAll = Object.keys(G.teams).filter(i=>!aqSet.has(i)).sort((a,b)=>selScore(b,R)-selScore(a,R));
  const at = atAll.slice(0,nAt), out = atAll.slice(nAt,nAt+4);
  const field = aq.concat(at).sort((a,b)=>selScore(b,R)-selScore(a,R));
  const lowAQ = field.filter(i=>aqSet.has(i)).slice(-12);
  const lowAL = field.filter(i=>!aqSet.has(i)).slice(-12);
  const orSet=new Set(lowAQ.concat(lowAL));
  const direct = field.filter(i=>!orSet.has(i));
  const slots=[]; let di=0;
  const alSlots=[41,42,43,44,45,46], aqSlots=[59,60,61,62,63,64];
  const orGames=[];
  for(let k=0;k<6;k++) orGames.push({h:lowAL[k], a:lowAL[11-k], kind:"AL", slot:alSlots[k]});
  for(let k=0;k<6;k++) orGames.push({h:lowAQ[k], a:lowAQ[11-k], kind:"AQ", slot:aqSlots[k]});
  const seed={};
  for(let s=1;s<=64;s++){
    if(alSlots.includes(s)||aqSlots.includes(s)){ const g=orGames.find(x=>x.slot===s); slots[s]={or:g}; seed[g.h]=seed[g.a]=Math.ceil(s/4); }
    else { slots[s]={t:direct[di++]}; seed[slots[s].t]=Math.ceil(s/4); }
  }
  return {field, aqSet, orSet, orGames, slots, seed, lastIn:lowAL.slice(-4), out};
}
/* bracketology: today's projected field (conference leaders stand in for champions not yet crowned) */
function projectField(){
  const R=power();
  const aq=Object.keys(D.confs).filter(c=>Object.values(G.teams).some(t=>t.conf===c)).map(c=>{ const X=G.ctour&&G.ctour[c]; if(X&&X.champ) return X.champ; if(X&&X.alive.length) return X.alive.slice().sort((a,b)=>R[b]-R[a])[0]; return confStandings(c)[0].id; });
  const F=buildField(aq, R); return {seed:F.seed, field:F.field, orSet:[...F.orSet], aq:[...F.aqSet], lastIn:F.lastIn, out:F.out};
}
function selection(){
  const R=power();
  const aq=Object.values(G.ctour).map(x=>x.champ);
  const F=buildField(aq, R);
  const {field, aqSet, orSet, orGames, slots}=F;
  const regions=[[],[],[],[]];
  for(let s=1;s<=64;s++){ const line=Math.ceil(s/4); const k=(s-1)%4; const reg= line%2? k : 3-k; regions[reg][line]=slots[s]; }
  G.ncaa={field, aq:[...aqSet], orGames:orGames.map(g=>({h:g.h,a:g.a,kind:g.kind,slot:g.slot,w:null,hs:0,as:0})), regions, names:["East","West","South","Midwest"], rounds:[], champ:null, seedOf:{}};
  regions.forEach(r=>r.forEach((sl,line)=>{ if(!sl) return; if(sl.t) G.ncaa.seedOf[sl.t]=line; else { G.ncaa.seedOf[sl.or.h]=line; G.ncaa.seedOf[sl.or.a]=line; } }));
  for(const t of field){ G.teams[t].apps++; }
  postFields(R, F);
  const us=G.user;
  if(field.includes(us)) addNews("Selection Sunday: you are in as a No. "+G.ncaa.seedOf[us]+" seed"+(orSet.has(us)?" in the Opening Round.":"."));
  else addNews("Selection Sunday: you missed the 76-team field.");
  G.ncaa.odds=tourneyOdds(2000);
}
function playOpeningRound(){
  { const S=selSunday(G.year); setPostDate(isoPlus(S,2),isoPlus(S,3)); }
  for(const g of G.ncaa.orGames){ const x=simGame({h:g.h,a:g.a,conf:0,tag:"Opening Round"},true); g.hs=x.hs; g.as=x.as; g.w=x.hs>x.as?g.h:g.a; }
  G.ncaa.rounds=[];
  G.ncaa.r64 = G.ncaa.regions.map(r=>ORDER.map(line=>{ const sl=r[line]; return sl.t || G.ncaa.orGames.find(g=>g.slot===sl.or.slot).w; }));
}
const RNAMES=["Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","National Championship"];
/* postseason calendar: Selection Sunday is the Sunday between March 11 and 17 (March 14 in 2027).
   2027 per NCAA.com: Opening Round Mar 16-17, first round 18-19, second round 20-21, Sweet 16 25-26, Elite Eight 27-28, Final Four Apr 3, title Apr 5. */
function selSunday(y){ for(let d=11; d<=17; d++){ const dt=new Date(Date.UTC(y,2,d)); if(dt.getUTCDay()===0) return dt; } return new Date(Date.UTC(y,2,14)); }
function isoPlus(dt,n){ return new Date(dt.getTime()+n*86400000).toISOString().slice(0,10); }
const POFF={"Opening Round":[2,3],"Round of 64":[4,5],"Round of 32":[6,7],"Sweet 16":[11,12],"Elite Eight":[13,14],"Final Four":[20,20],"National Championship":[22,22]};
function setPostDate(a,b){ G._pd=a; G._pd2=b||a; G._pdi=0; }
function ctRmax(){ return G.ctRmax || 5; }
function phaseDate(){
  const S=selSunday(G.year);
  if(G.phase==="pre"||G.phase==="reg") return G.dates? G.dates[Math.min(G.day,G.dates.length-1)] : "";
  if(G.phase==="ctour"){ const k=G.ctour? Math.max(0,...Object.values(G.ctour).map(x=>x.rounds.length)) : 0; return isoPlus(S,-1-(ctRmax()-1-Math.min(k,ctRmax()-1))); }
  if(G.phase==="sel") return isoPlus(S,0);
  if(G.phase==="or") return isoPlus(S,2);
  if(G.phase==="ncaa"){ const k=G.ncaa?G.ncaa.rounds.length:0; return isoPlus(S,POFF[RNAMES[Math.min(k,5)]][0]); }
  return "";
}
function playRound(){
  const N=G.ncaa; const k=N.rounds.length;
  const rd={name:RNAMES[k], games:[], win:null};
  { const S=selSunday(G.year), o=POFF[RNAMES[k]]; setPostDate(isoPlus(S,o[0]),isoPlus(S,o[1])); }
  if(k<4){
    const entrants = k===0? N.r64 : N.rounds[k-1].win;
    rd.win=entrants.map(reg=>{ const w=[]; for(let i=0;i<reg.length;i+=2){ const a=reg[i], b=reg[i+1]; const g=simGame({h:a,a:b,conf:0,tag:RNAMES[k]},true); rd.games.push({a,b,as:g.hs,bs:g.as}); w.push(g.hs>g.as?a:b); } return w; });
  } else if(k===4){
    const champs=N.rounds[3].win.map(w=>w[0]);
    const w=[]; for(const [x,y] of [[0,1],[2,3]]){ const a=champs[x], b=champs[y]; const g=simGame({h:a,a:b,conf:0,tag:"Final Four"},true); rd.games.push({a,b,as:g.hs,bs:g.as}); w.push(g.hs>g.as?a:b); G.teams[a].ff++; G.teams[b].ff++; }
    rd.win=[w];
  } else {
    const [a,b]=N.rounds[4].win[0]; const g=simGame({h:a,a:b,conf:0,tag:"Title game"},true);
    rd.games.push({a,b,as:g.hs,bs:g.as}); rd.win=[[g.hs>g.as?a:b]]; N.champ=rd.win[0][0]; N.runner=N.champ===a?b:a;
    G.teams[N.champ].titles++;
    addNews(tn(N.champ)+" won the "+G.year+" national championship over "+tn(N.runner)+", "+Math.max(g.hs,g.as)+"-"+Math.min(g.hs,g.as)+".");
  }
  N.rounds.push(rd);
  const us=G.user; const lost=rd.games.find(g=>(g.a===us&&g.as<g.bs)||(g.b===us&&g.bs<g.as));
  if(lost) addNews("Your season ended in the "+rd.name+".");
}
/* tournament odds: replay the bracket with the same game model (no stats, no side effects) */
function normCdf(z){ const t=1/(1+0.2316419*Math.abs(z)); const d=0.3989423*Math.exp(-z*z/2); const p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274)))); return z>0?1-p:p; }
function winP(a,b){ return normCdf((em(a)-em(b)+planEdge(G.teams[a],G.teams[b])-planEdge(G.teams[b],G.teams[a]))/SD_GAME); }
function tourneyOdds(n){
  const N=G.ncaa; const ids=N.field; const cnt={}; ids.forEach(i=>cnt[i]=[0,0,0,0,0,0,0]);
  const rt={}; ids.forEach(i=>rt[i]=em(i));
  const P=(a,b)=>normCdf((rt[a]-rt[b])/SD_GAME);
  for(let t=0;t<n;t++){
    const orW={}; N.orGames.forEach(g=>{ orW[g.slot]= g.w || (Math.random()<P(g.h,g.a)?g.h:g.a); });
    let regs=N.regions.map(r=>ORDER.map(line=>{ const sl=r[line]; return sl.t || orW[sl.or.slot]; }));
    regs.flat().forEach(i=>cnt[i][0]++);
    for(let k=0;k<4;k++){ regs=regs.map(reg=>{ const w=[]; for(let i=0;i<reg.length;i+=2){ const x=Math.random()<P(reg[i],reg[i+1])?reg[i]:reg[i+1]; w.push(x); cnt[x][k+1]++; } return w; }); }
    const f=regs.map(r=>r[0]); const s1=Math.random()<P(f[0],f[1])?f[0]:f[1], s2=Math.random()<P(f[2],f[3])?f[2]:f[3];
    cnt[s1][5]++; cnt[s2][5]++; const ch=Math.random()<P(s1,s2)?s1:s2; cnt[ch][6]++;
  }
  const out={}; ids.forEach(i=>out[i]=cnt[i].map(c=>+(c/n).toFixed(3))); return out;
}
function userRoundReached(tid){
  const N=G.ncaa; if(!N||!N.field.includes(tid)) return "Missed";
  if(N.champ===tid) return "Champion";
  const orG=N.orGames.find(g=>g.h===tid||g.a===tid); if(orG&&orG.w&&orG.w!==tid) return "Opening Round";
  let last="Round of 64";
  for(const rd of N.rounds){ if(rd.games.some(g=>g.a===tid||g.b===tid)) last=rd.name; }
  if(last==="National Championship") return "Runner-up";
  return last;
}

/* ---------- NBA Draft: two rounds, 60 picks ----------
   2027 uses Gar's Scouting Report big board (data/board.js) for the order, with some team-by-team variance.
   Later years rank players by a draft score (rating, potential, age, dev trait), plus a few international picks. */
const NBA=["ATL","BOS","BKN","CHA","CHI","CLE","DAL","DEN","DET","GSW","HOU","IND","LAC","LAL","MEM","MIA","MIL","MIN","NOP","NYK","OKC","ORL","PHI","PHX","POR","SAC","SAS","TOR","UTA","WAS"];
const CAGE={FR:19,SO:20,JR:21,SR:22,GR:23};
let DSR=+((typeof process!=="undefined"&&process.env&&process.env.DSR)||0.25), DSA=+((typeof process!=="undefined"&&process.env&&process.env.DSA)||1.0);
function dscore(P){ return P.ovr + (P.pot-P.ovr)*DSR - ((CAGE[P.cls]||21)-19)*DSA + (P.dev||0)*1.5; }
function nrm(x){ return String(x).toLowerCase().replace(/[^a-z]/g,"").replace(/(jr|sr|ii|iii|iv)$/,""); }
function draftBoard(){
  const ps=Object.values(G.players).filter(p=>p.tid);
  const list=[];
  if(G.year===2027 && D.board && D.board.length){
    const byName={}; ps.forEach(p=>{ (byName[nrm(p.n)]=byName[nrm(p.n)]||[]).push(p); });
    const used=new Set();
    D.board.forEach(([rk,name,team,tier,age])=>{ const m=(byName[nrm(name)]||[])[0]; if(m){ used.add(m.id); list.push({rank:rk,pid:m.id,name:m.n,tid:m.tid,board:1}); } else list.push({rank:rk,name,team,board:1}); });
    // college players the board doesn't list slot in by draft score after the board's range
    const rest=ps.filter(p=>!used.has(p.id)).sort((a,b)=>dscore(b)-dscore(a)).slice(0,40);
    rest.forEach((p,i)=>list.push({rank:D.board.length+1+i*2,pid:p.id,name:p.n,tid:p.tid}));
  } else {
    const top=ps.sort((a,b)=>dscore(b)-dscore(a)).slice(0,110);
    top.forEach((p,i)=>list.push({rank:i+1,pid:p.id,name:p.n,tid:p.tid}));
    for(let k=0;k<15;k++) list.push({rank:rint(2,70),name:pick(FN)+" "+pick(["Petrovic","Diallo","Sarr","Kovac","Moreau","Fernandez","Silva","Okoro","Nakamura","Jensen"]),team:pick(["France","Spain","Serbia","Australia","Germany","G League Ignite","Overtime Elite"])});
  }
  return list;
}
function runDraft(){
  const list=draftBoard();
  // who declares: anyone projected in the top 70, and every senior or grad who is projected in it
  const pool=list.filter(x=>x.rank<=72).map(x=>({...x, v:x.rank+gauss()*Math.min(5,0.6+x.rank*0.2)}));
  pool.sort((a,b)=>a.v-b.v);
  const order=NBA.slice().sort(()=>rnd()-.5);
  const picks=[];
  for(let i=0;i<60&&i<pool.length;i++){
    const x=pool[i]; const rd=i<30?1:2, pk=i+1, team=order[i%30];
    picks.push({rd,pk,nba:team,name:x.name,pid:x.pid||null,school:x.tid||null,other:x.team||null,rank:x.rank});
    if(x.pid){ const P=G.players[x.pid]; const T=G.teams[P.tid]; T.pros++; T.drafted.push([G.year,P.n,rd,pk,team]); if(P.tid===G.user) addNews(P.n+" was drafted No. "+pk+" by "+team+"."); P.draftFrom=P.tid; removeFromTeam(P); P.gone="Drafted No. "+pk+" ("+team+")"; P.draft=[G.year,rd,pk,team]; }
  }
  G.draft={y:G.year, picks};
  (G.drafts=G.drafts||{})[G.year]=picks.map(p=>[p.pk,p.name,p.nba,p.school,p.other]);
  rewards(picks.filter(p=>p.pid&&G.players[p.pid]&&G.players[p.pid].draftFrom===G.user).map(p=>[p.pk<=5?"pk5":p.pk<=10?"pk10":p.pk<=14?"pk14":p.pk<=30?"pk30":"pk60","No. "+p.pk+" "+p.name]), "NBA Draft rewards");
  achCheck(); exportDraft(picks);
  const top=picks[0]; addNews("NBA Draft: "+top.name+" went No. 1 to "+top.nba+".");
}

/* send this draft class to NBA GM (same site, so it reads the same browser storage) */
function exportDraft(picks){
  try{
    const AGE={FR:19,SO:20,JR:21,SR:22,GR:23}; const yr=G.year;
    const list=picks.map(p=>{ const P=p.pid&&G.players[p.pid]; const c=P&&P.car.length?P.car[P.car.length-1]:null;
      return {pk:p.pk, name:p.name, pos:P?P.pos:(p.pos||"SF"), age:P?(AGE[P.cls]||21):20, college:p.school?tn(p.school):(p.other||"International"), ovr:P?P.ovr:null, pot:P?P.pot:null,
        note:P&&c&&c.gp?("CBB GM "+(yr-1)+"-"+String(yr).slice(2)+": "+(c.pts/c.gp).toFixed(1)+" ppg, "+(c.reb/c.gp).toFixed(1)+" rpg, "+(c.ast/c.gp).toFixed(1)+" apg at "+tn(p.school)+"."):"CBB GM draft pick."}; });
    let all={}; try{ all=JSON.parse(localStorage.getItem("gfoCBBDraft")||"{}"); }catch(e){}
    all[yr]={saved:new Date().toISOString().slice(0,10), coach:tn(G.user), picks:list};
    const ks=Object.keys(all).sort(); while(ks.length>8) delete all[ks.shift()];
    localStorage.setItem("gfoCBBDraft", JSON.stringify(all));
  }catch(e){}
}
/* chance a player enters the portal. Real D1 men's portal: about 2,700 entrants in 2025 and 2026, 35-40% of players.
   Bench players lead it, then players who have outgrown their program, then the underpaid. */
function portalRate(T, P, slot, under){
  return Math.min(0.85, 0.12 + (slot>=8?0.45:slot>=5?0.12:0) + (under>2.5?0.15:0) + (P.ovr>T.pres*0.6+40?0.22:0));
}
/* odds a player leaves after this season: graduation, NBA Draft, transfer portal */
let dsCache=null;
function leaveOdds(P){
  if(!dsCache||dsCache.k!==G.year+"|"+G.day){ const arr=Object.values(G.players).filter(p=>p.tid).map(dscore).sort((a,b)=>b-a); dsCache={k:G.year+"|"+G.day, cut:arr[55]||80}; }
  const grad = P.cls==="GR"?1 : P.cls==="SR"?0.92 : 0;
  const nba = grad===1?0 : clamp(1/(1+Math.exp(-(dscore(P)-dsCache.cut)/2.2)),0,0.97);
  const T=G.teams[P.tid]; let portal=0;
  if(T){ const d=depth(T); const slot=d.indexOf(P); const under=playerValue(P)/(P.nil+0.03); portal=portalRate(T, P, slot, under); if(P.tid===G.user) portal*=(P.keep?0.25:1)*DF().leave; }
  const total=1-(1-grad)*(1-nba)*(1-portal);
  return {grad,nba,portal:Math.min(portal,0.9),total};
}

/* recruiting class rankings, 247-style: each commit's rating counts less the deeper into the class it falls */
function classRankings(list){
  const by={}; for(const r of (list||G.recruits)){ if(!r.commit) continue; (by[r.commit]=by[r.commit]||[]).push(r); }
  return Object.entries(by).map(([t,a])=>{ a.sort((x,y)=>y.ovr-x.ovr); const pts=a.reduce((s,r,i)=>s+(r.ovr*1.25)*Math.pow(0.8,i),0); return {t, pts:+pts.toFixed(1), n:a.length, avg:+(a.reduce((s,r)=>s+r.ovr,0)/a.length).toFixed(1), top:a[0].n, topR:a[0].rk}; }).sort((a,b)=>b.pts-a.pts);
}

/* ---------- awards ---------- */
function awardScore(p){ const s=p.st, g=Math.max(1,s.gp); const T=G.teams[p.tid]; return (s.pts+1.2*s.reb+1.5*s.ast+2*s.stl+2*s.blk-s.tov-0.4*(s.fga-s.fgm))/g + (T.rec.str||0)*0.25 + T.rec.w/Math.max(1,T.rec.w+T.rec.l)*6; }
// the award races as they stand today: same score as the season awards, among players in at least half of their team's games
function awardRace(n){
  const ps=Object.values(G.players).filter(p=>{ if(!p.tid||!p.st.gp) return false; const T=G.teams[p.tid]; return p.st.gp>=Math.max(1,Math.floor((T.rec.w+T.rec.l)*0.5)); });
  ps.sort((a,b)=>awardScore(b)-awardScore(a));
  return {poy:ps.slice(0,n||10), froy:ps.filter(p=>p.cls==="FR").slice(0,Math.max(5,Math.round((n||10)/2)))};
}
function awards(){
  const ps=Object.values(G.players).filter(p=>p.tid&&p.st.gp>=15);
  const score=awardScore;
  ps.sort((a,b)=>score(b)-score(a));
  const fr=ps.filter(p=>p.cls==="FR");
  const aw={y:G.year, poy:ps[0]&&ps[0].id, aa1:ps.slice(0,5).map(p=>p.id), aa2:ps.slice(5,10).map(p=>p.id), froy:fr[0]&&fr[0].id, names:{}};
  [aw.poy,aw.froy,...aw.aa1,...aw.aa2].forEach(id=>{ const p=G.players[id]; if(p) aw.names[id]=[p.n,p.tid,p.pos,+(p.st.pts/p.st.gp).toFixed(1)]; });
  G.awards.push(aw);
  if(ps[0]) addNews("National Player of the Year: "+ps[0].n+" ("+tn(ps[0].tid)+").");
  { const mine=id=>id&&G.players[id]&&G.players[id].tid===G.user, nm=id=>G.players[id].n, R=[];
    if(mine(aw.poy)) R.push(["poy",nm(aw.poy)]); if(mine(aw.froy)) R.push(["froy",nm(aw.froy)]);
    aw.aa1.filter(mine).forEach(id=>R.push(["aa1",nm(id)])); aw.aa2.filter(mine).forEach(id=>R.push(["aa2",nm(id)]));
    rewards(R,"Award rewards"); }
  return aw;
}

/* ---------- athletic director goals and job security (College Football 27 idea) ---------- */
/* what this roster should do on this schedule (the game's own formulas without the luck): AD goals are set against it */
function expSeason(tid, confOnly){
  const r={w:0,g:0,homeW:0,pts:0,opp:0}; const PM={slow:0.92,normal:1,fast:1.08};
  for(const day of G.sched) for(const x of day){
    if(x.h!==tid && x.a!==tid) continue; if(confOnly && !x.conf) continue;
    const H=G.teams[x.h], A=G.teams[x.a]; const th=tacOf(H), ta=tacOf(A); const pm=(PM[th.pace]+PM[ta.pace])/2;
    const eh=em(x.h), ea=em(x.a);
    const edge=((eh-ea)+planEdge(H,A)-planEdge(A,H))*pm + (x.neutral?0:homeEdge(H));
    const base=68*pm*1.06+(eh+ea)*0.08+1.5, ph=normCdf(edge/(SD_REG*Math.sqrt(pm)));
    const home=x.h===tid, p=home?ph:1-ph;
    r.w+=p; r.g++; if(home&&!x.neutral) r.homeW+=p;
    r.pts+=home?base+edge/2:base-edge/2; r.opp+=home?base-edge/2:base+edge/2;
  }
  r.ppg=r.pts/Math.max(1,r.g); r.oppg=r.opp/Math.max(1,r.g); return r;
}
function expWins(tid, confOnly){ return expSeason(tid, confOnly).w; }
function setGoals(){
  const T=G.teams[G.user]; const pr=T.pres;
  for(const t of Object.values(G.teams)) t._prof=null;
  const tr=Object.values(G.teams).map(t=>[t.id,teamRating(t)]).sort((a,b)=>b[1]-a[1]).findIndex(x=>x[0]===T.id)+1;   // roster rank today
  const presRank=Object.values(G.teams).filter(t=>t.pres>pr).length+1;
  const E=expSeason(T.id);
  const goals=[];
  // each goal is set near what this roster should do, so meeting about half of them is a normal year
  // calib_goals.js: computer-run schools meet each of these about 55-60% of the time
  if(tr<=3) goals.push({k:"round",v:"Final Four",t:"Reach the Final Four"});
  else if(tr<=6) goals.push({k:"round",v:"Elite Eight",t:"Reach the Elite Eight"});
  else if(tr<=16) goals.push({k:"round",v:"Sweet 16",t:"Reach the Sweet 16"});
  else if(tr<=24) goals.push({k:"round",v:"Round of 32",t:"Win an NCAA Tournament game"});
  else { const v=Math.max(5,Math.round(E.w+(tr<=40?1.2:0.8))); goals.push({k:"wins",v,t:"Win "+v+" games"}); }   // regular season plus postseason wins
  const conf=confStandings(T.conf).map(t=>[t.id,expWins(t.id,true)]).sort((a,b)=>b[1]-a[1]);
  const tgt=Math.min(conf.length, conf.findIndex(x=>x[0]===T.id)+1);
  goals.push({k:"conf",v:tgt,t:"Finish top "+tgt+" in "+confThe(T.conf)});
  const cg=Math.max(5,Math.min(320,Math.round(presRank+20)));
  goals.push({k:"class",v:cg,t:"Sign a top "+cg+" recruiting class"});
  // program identity (College Football 27 idea): what this school's fans expect to see
  const id=tacOf(T);
  if(id.pace==="fast"||id.off==="three"){ const v=Math.round(E.ppg+0.3); goals.push({k:"ppg",v,t:"Score "+v+"+ points a game in the regular season"}); }
  else if(id.pace==="slow"||id.def!=="man"){ const v=Math.round(E.oppg+0.8); goals.push({k:"opp",v,t:"Allow "+v+" or fewer points a game in the regular season"}); }
  else { const v=Math.max(3,Math.round(E.homeW+0.1)); goals.push({k:"home",v,t:"Win "+v+"+ home games in the regular season"}); }
  G.job.goals=goals;
}
const RORDER=["Missed","Opening Round","Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","Runner-up","Champion"];
function classRank(tid){ const i=classRankings().findIndex(x=>x.t===tid); return i<0?365:i+1; }
function gradeGoals(){
  const T=G.teams[G.user]; const res=userRoundReached(G.user);
  const pos=confStandings(T.conf).findIndex(t=>t.id===G.user)+1; const cr=classRank(G.user);
  const out=G.job.goals.map(g=>{
    let ok=false;
    if(g.k==="round") ok=RORDER.indexOf(res)>=RORDER.indexOf(g.v==="Round of 64"?"Opening Round":g.v);   // an Opening Round team made the field
    if(g.k==="wins") ok=T.rec.w>=g.v;
    if(g.k==="conf") ok=pos<=g.v;
    if(g.k==="class") ok=cr<=g.v;
    const rg=(T.games||[]).filter(x=>x.y===G.year&&!x.tag), rn=rg.length||1;   // identity goals count regular-season games, the ones they were set from
    if(g.k==="ppg") ok=rg.reduce((a,x)=>a+x.us,0)/rn>=g.v;
    if(g.k==="opp") ok=rg.reduce((a,x)=>a+x.them,0)/rn<=g.v;
    if(g.k==="home") ok=rg.filter(x=>x.home===1&&x.us>x.them).length>=g.v;
    return {...g, ok};
  });
  const met=out.filter(x=>x.ok).length, n=out.length;
  const sc=met/n;   // share of goals met
  let dSec=Math.round(-22+sc*36); if(dSec<0) dSec=Math.round(dSec*DF().secHit);
  G.job.sec=clamp(G.job.sec + dSec + (res==="Champion"?20:0), 0, 100);
  G.coachPres=clamp(G.coachPres + (sc-0.5)*9 + (RORDER.indexOf(res)-2), -20, 30);
  G.job.last=out;
  // program budget points for next year (College Football 27 Dynasty Points idea)
  const earn=Math.round((15+met*7+Math.max(0,RORDER.indexOf(res))*4+T.pres/8)*DF().bud);
  G.bud=G.bud||budNew(); G.bud.pts+=earn;
  achCheck(); addNews("AD review: you met "+met+" of "+n+" goals. Job security "+G.job.sec+"/100. The AD gave you "+earn+" budget points.");
  const cp=T.pres + G.coachPres + (sc*3-1)*5;
  G.job.offers = Object.values(G.teams).filter(t=>t.id!==G.user && t.pres<=cp+4 && t.pres>=cp-25 && rnd()<0.04).slice(0,5).map(t=>t.id);
  if(G.job.sec<=15){ G.job.fired=1; G.job.offers = Object.values(G.teams).filter(t=>t.id!==G.user && t.pres<=T.pres-8 && t.pres>=T.pres-35).sort(()=>rnd()-.5).slice(0,5).map(t=>t.id);
    if(G.job.offers.length<3) G.job.offers=G.job.offers.concat(Object.values(G.teams).filter(t=>t.id!==G.user&&!G.job.offers.includes(t.id)).sort((a,b)=>a.pres-b.pres).slice(0,12).sort(()=>rnd()-.5).slice(0,3-G.job.offers.length).map(t=>t.id));
    addNews("You were fired. Pick a new job from the schools that called."); }
}
/* ---------- difficulty ----------
   Easy and Hard only change things for your program. The other 364 schools play the same game on every level. */
const DIFF={
  easy:  {t:"Easy",   rec:1.2,  rp:1.25, portal:6,  game:2.2,  nil:1.15, sec0:80, secHit:0.6,  grow:0.3,  leave:0.7,  bud:1.3,
          d:"Recruits and transfers like you more, your NIL budget is 15% bigger, you get 25% more recruiting points, your AD is patient, fewer of your players transfer, they grow a bit faster, and your team plays about 2 points better than its ratings."},
  medium:{t:"Medium", rec:1,    rp:1,    portal:0,  game:0,    nil:1,    sec0:70, secHit:1,    grow:0,    leave:1,    bud:1,
          d:"The game as built: real budgets and ratings, no edge either way."},
  hard:  {t:"Hard",   rec:0.84, rp:0.85, portal:-5, game:-2.6,   nil:0.9,  sec0:62, secHit:1.25, grow:-0.25, leave:1.25, bud:0.8,
          d:"Recruits and transfers are harder to land, your NIL budget is 10% smaller, you get 15% fewer recruiting points, your AD fires faster, more of your players transfer, they grow a bit slower, and your team plays about 2.5 points worse than its ratings."}
};
function DF(){ return DIFF[G&&G.diff]||DIFF.medium; }
function setDiff(k){ if(!DIFF[k]) return "Unknown difficulty."; G.diff=k; gradeCache=null; save(); return "Difficulty set to "+DIFF[k].t+"."; }
/* the NIL money a school can spend: your difficulty scales your own budget */
function budgetOf(T){ return +(T.nil*(T.id===G.user?DF().nil:1)).toFixed(2); }
/* ---------- program budget ---------- */
function budNew(){ return {pts:25, rec:0, dev:0, nil:0, clinic:0}; }
const BUD={
  brand:{t:"Brand push", d:"+2 program prestige: national TV games, marketing and recruiting travel. Twice a season.", cost:b=>10+Math.floor(G.teams[G.user].pres/6), max:b=>G.teams[G.user].pres>=99||(b.brandY===G.year&&(b.brandN||0)>=2), why:b=>G.teams[G.user].pres>=99?"Your prestige is maxed out.":"Twice a season. Try again next season."},
  fac:{t:"Facilities upgrade", d:"+4 facilities rating. Recruits and player growth both use it.", cost:b=>12+Math.floor(G.teams[G.user].fac/8), max:()=>G.teams[G.user].fac>=99},
  rec:{t:"Recruiting staff", d:"+8 recruiting points every week per level (max 5).", cost:b=>10*(b.rec+1), max:b=>b.rec>=5},
  dev:{t:"Player development staff", d:"Your players grow a bit more each offseason (max 5).", cost:b=>10*(b.dev+1), max:b=>b.dev>=5},
  nil:{t:"NIL collective drive", d:"+$600K to your yearly NIL budget for good.", cost:b=>15*(b.nil+1), max:b=>b.nil>=6},
  clinic:{t:"Coaching clinic", d:"+2 coach prestige, which recruits and transfers weigh.", cost:b=>8+4*b.clinic, max:b=>G.coachPres>=30}
};
function budBuy(k){
  G.bud=G.bud||budNew(); const b=G.bud, x=BUD[k]; if(!x) return "Unknown.";
  if(x.max(b)) return x.why?x.why(b):"That's maxed out."; const c=x.cost(b); if(b.pts<c) return "You need "+c+" points. You have "+b.pts+".";
  b.pts-=c; const T=G.teams[G.user];
  if(k==="fac") T.fac=Math.min(99,T.fac+4);
  else if(k==="brand"){ if(b.brandY!==G.year){ b.brandY=G.year; b.brandN=0; } b.brandN++; T.pres=Math.min(99,T.pres+2); }
  else if(k==="nil"){ b.nil++; T.nilBase=+(T.nilBase+0.6).toFixed(2); T.nil=+(T.nil+0.6).toFixed(2); }
  else if(k==="clinic"){ b.clinic++; G.coachPres=Math.min(30,G.coachPres+2); }
  else b[k]++;
  gradeCache=null; save(); return x.t+" done. "+b.pts+" points left.";
}
/* coach achievements (March Madness 08 had recruiting and alumni challenges, 2K8 had legacy goals) */
const ACH={win20:"Win 20 games in a season", dance:"Make the NCAA Tournament", s16:"Reach the Sweet 16", f4:"Reach the Final Four", title:"Win the national title", conf:"Win a conference tournament",
  top25:"Sign a top-25 recruit", intl:"Sign an international prospect", juco:"Sign a JUCO transfer", class10:"Sign a top-10 class", rd1:"Have a player drafted in the first round", top5:"Have a top-5 NBA Draft pick",
  w100:"Win 100 games as a head coach", newjob:"Get hired by another school", portal4:"Land 4 transfers in one portal", nit:"Win the NIT", crown:"Win the College Basketball Crown", power:"Move up to a power conference"};
/* rewards: budget points for big moments, paid when they happen (Zach's list: top recruits, gems, draft picks by tier) */
const RWD={
  rec1:["No. 1 recruit",25], rec5:["Top-5 recruit",16], rec10:["Top-10 recruit",11], rec25:["5-star recruit",7], rec4:["4-star recruit",3], gem:["Gem",5],
  cls1:["No. 1 class",18], cls5:["Top-5 class",12], cls10:["Top-10 class",8], cls25:["Top-25 class",4],
  pk5:["Top-5 pick",22], pk10:["Top-10 pick",16], pk14:["Lottery pick (11-14)",12], pk30:["First-round pick (15-30)",8], pk60:["Second-round pick",4],
  poy:["Player of the Year",12], froy:["Freshman of the Year",7], aa1:["First-team All-American",6], aa2:["Second-team All-American",3],
  creg:["Regular-season conference title",6], ctour:["Conference tournament title",6], ach:["Achievement",8]
};
const RWD_GROUPS=[["Recruiting",["rec1","rec5","rec10","rec25","rec4","gem"]],["Class rank",["cls1","cls5","cls10","cls25"]],["NBA Draft",["pk5","pk10","pk14","pk30","pk60"]],["Awards and titles",["poy","froy","aa1","aa2","creg","ctour","ach"]]];
function rwdPts(k){ return Math.max(1,Math.round(RWD[k][1]*DF().bud)); }
function rewards(list, title, quiet){
  list=list.filter(x=>RWD[x[0]]); if(!list.length) return 0;
  G.bud=G.bud||budNew(); G.rwd=G.rwd||[]; let tot=0; const parts=[];
  for(const [k,who] of list){ const pts=rwdPts(k); tot+=pts; G.bud.pts+=pts; G.rwd.push({y:G.year,k,n:who||"",pts}); parts.push(RWD[k][0]+(who?" ("+who+")":"")+" +"+pts); }
  if(G.rwd.length>300) G.rwd=G.rwd.slice(-300);
  if(!quiet) addNews(list.length===1?title+": "+parts[0].replace(/ \+(\d+)$/,", +$1 budget points."):title+": "+parts.join(", ")+". "+tot+" budget points in all.");
  return tot;
}
function achCheck(){
  G.ach=G.ach||{}; const a=G.ach, y=G.year, H=G.history||[]; const set=k=>{ if(!a[k]){ a[k]=y; const pts=rewards([["ach",ACH[k]]],"",true); addNews("Achievement: "+ACH[k]+" (+"+pts+" budget points)."); } };
  const last=H[H.length-1];
  if(last&&last.y===y){ const ri=RORDER.indexOf(last.ncaa); if(last.w>=20) set("win20"); if(ri>=1) set("dance"); if(ri>=RORDER.indexOf("Sweet 16")) set("s16"); if(ri>=RORDER.indexOf("Final Four")) set("f4"); if(last.ncaa==="Champion") set("title"); if(last.conf) set("conf"); if(last.cr&&last.cr<=10) set("class10"); }
  if(last&&last.y===y){ if(last.post==="NIT champion") set("nit"); if(last.post==="Crown champion") set("crown"); }
  if(H.reduce((s,h)=>s+h.w,0)>=100) set("w100");
  if(new Set(H.map(h=>h.team)).size>1) set("newjob");
  const rh=G.recHist&&G.recHist[y]; if(rh){ if(rh.signed.some(r=>r.rk<=25&&!r.juco)) set("top25"); if(rh.signed.some(r=>r.st&&r.st.length>2)) set("intl"); if(rh.signed.some(r=>r.juco)) set("juco"); }
  if(G.draft&&G.draft.picks.some(p=>p.pid&&G.players[p.pid]&&G.players[p.pid].draftFrom===G.user&&p.rd===1)) set("rd1");
  if(G.draft&&G.draft.picks.some(p=>p.pid&&G.players[p.pid]&&G.players[p.pid].draftFrom===G.user&&p.pk<=5)) set("top5");
}
function takeJob(tid){
  const old=G.user; G.user=tid; G.bud=Object.assign(budNew(),{pts:G.bud?G.bud.pts:25}); G.job.fired=0; G.job.sec=DF().sec0-10; G.job.offers=[]; G.board=[]; G.rot=null; gradeCache=null;
  G.ncPlan=null; addNews("You left "+tn(old)+" and took the "+tn(tid)+" job."); setGoals(); save();
}

/* ---------- offseason ---------- */
function offseason(){
  const log=[];
  const us=G.user;
  const ut=G.teams[us];
  awards();
  gradeGoals();
  G.history.push({y:G.year, team:us, cf:ut.conf, w:ut.rec.w, l:ut.rec.l, cw:ut.rec.cw, cl:ut.rec.cl, ncaa:userRoundReached(us), post:postResult(us), seed:G.ncaa&&G.ncaa.seedOf[us]||null, champ:G.ncaa&&G.ncaa.champ, conf:G.ctour&&G.ctour[ut.conf].champ===us, goals:(G.job.last||[]).filter(x=>x.ok).length, gn:(G.job.last||[]).length||3, cr:classRank(us), diff:G.diff||"medium"});
  for(const T of Object.values(G.teams)){
    const res=userRoundReached(T.id);
    const bump={Champion:6,"Runner-up":4,"Final Four":3,"Elite Eight":2,"Sweet 16":1.5,"Round of 32":1,"Round of 64":0.5,"Opening Round":0.2,Missed:-0.6}[res]||0;
    const g=Math.max(1,T.rec.w+T.rec.l);
    T.pres=clamp(Math.round(T.pres + bump + (T.rec.w/g-0.55)*4), 5, 99);
    T.nil=+(Math.max(0.15, T.nilBase*(1+ (T.pres-50)/600) * (1+bump*0.02))).toFixed(2);
  }
  // dynamic dev traits: big seasons can raise a trait, poor ones can drop it (College Football 26 idea)
  for(const P of Object.values(G.players)){
    if(!P.tid||P.st.gp<12||!P.st.min) continue;
    const s=P.st, gsc=(s.pts+0.4*s.fgm-0.7*s.fga-0.4*(s.fta-s.ftm)+0.3*s.reb+s.stl+0.7*s.ast+0.7*s.blk-s.tov)/s.min*40;
    const exp=(P.ovr-40)*0.32;
    if(gsc>exp+4 && P.dev<3 && rnd()<[0.35,0.22,0.12][P.dev]){ P.dev++; if(P.tid===us) log.push(P.n+"'s dev trait rose to "+DEV[P.dev]+"."); }
    else if(gsc<exp-5 && P.dev>0 && rnd()<0.12){ P.dev--; }
  }
  const leaving=[];
  for(const P of Object.values(G.players)){
    if(!P.tid) continue;
    // medical redshirt (NCAA rule): hurt for the rest of the year after playing in 30% of games or fewer
    { const TT=G.teams[P.tid]; const tg=Math.max(1,TT.rec.w+TT.rec.l); if(!P.rs&&!P.rsUsed&&P.inj>=20&&P.st.gp<=tg*0.3&&P.cls!=="GR"){ P.rs=1; P.med=1; } }
    if(P.rs) continue;   // a redshirt year keeps him in school
    if(P.cls==="GR" || (P.cls==="SR" && rnd()<0.92)) { leaving.push([P,"graduated"]); continue; }
  }
  for(const [P,why] of leaving){ if(why==="NBA Draft") G.teams[P.tid].pros++; if(P.tid===us) log.push(P.n+" ("+P.ovr+") "+(why==="NBA Draft"?"declared for the NBA Draft":"graduated")+"."); removeFromTeam(P); P.gone=why; }
  G.portal=[];
  for(const P of Object.values(G.players)){
    if(!P.tid||P.gone) continue;
    const T=G.teams[P.tid]; const d=depth(T); const slot=d.indexOf(P);
    const under = playerValue(P)/(P.nil+0.03);
    let pr = portalRate(T, P, slot, under);
    if(P.tid===us){
      pr*=DF().leave;   // Medium: same as every other school
      if(P.prom===G.year){   // he was promised a bigger role this season: did he get it?
        delete P.prom;
        if(slot>=7){ pr=Math.min(0.9,pr*2.5+0.15); G.coachPres=Math.max(-20,G.coachPres-1); log.push(P.n+" says you broke your promise of a bigger role. Word gets around (coach prestige -1)."); }
      }
      if(P.keep){ pr*=0.25; P.prom=G.year+1; }
    }
    if(rnd()<pr){ if(P.tid===us) log.push(P.n+" entered the transfer portal."); removeFromTeam(P); P.from=T.id; P.ask=playerValue(P)*(0.9+rnd()*0.4); G.portal.push(P.id); }
  }
  // progression: dev trait and potential drive growth; facilities and practice XP help
  for(const P of Object.values(G.players)){
    if(P.gone) continue;
    const i=CLASSES.indexOf(P.cls);
    const room=P.pot-P.ovr;
    const T=G.teams[P.tid||P.from]||{fac:50};
    const xp = (P.xp? clamp((P.xp-40)/40,-0.5,0.6) : 0) + (P.tid===us&&G.bud? G.bud.dev*0.35 : 0) + (P.tid===us? DF().grow : 0);
    const g = Math.round(room*(GROWA+rnd()*GROWB)*DEVMULT[P.dev||0] + gauss()*1.5 + ({FR:2,SO:1.5,JR:0.8}[P.cls]||0.3)*GROWC + (T.fac-50)/60 + xp);
    const o0=P.ovr; P.ovr=clamp(P.ovr+g,30,97); P.pot=Math.max(P.ovr,P.pot-rint(0,2));
    const t=D.tmpl[P.pos];
    P.a=P.a.map((v,k)=>clamp(v+Math.round(g*(0.5+(t[k]-45)/60)+gauss()*1.5),25,99));
    if(P.rs){ P.rsUsed=1; if(P.tid===us) log.push(P.n+(P.med?" gets a medical redshirt and keeps his year.":" finished his redshirt year and keeps his eligibility.")); P.rs=0; P.med=0; P.ovr=clamp(P.ovr+1,30,97); }
    else P.cls=CLASSES[Math.min(4,i+1)];
    P.dOvr=P.ovr-o0;   // shown on the roster: how much he grew this offseason
    P.car.push({y:G.year, t:P.tid||P.from, ...P.st}); P.st=blankStats(); P.inj=0; P.injType=null; P.keep=0; P.fat=0; P.xp=0;
  }
  const cls=G.recruits;
  // signing day: recruits still open go to the next school on their list with room in its class (classes top out at 6, so the very top programs can't take every leftover star)
  G._sd=1;
  const ccount={}, tcount={}; for(const r of cls) if(r.stat!=="open"&&r.commit){ ccount[r.commit]=(ccount[r.commit]||0)+1; if(r.rk<=100) tcount[r.commit]=(tcount[r.commit]||0)+1; }
  for(const r of cls){
    if(r.stat==="open"||!r.commit){
      const opts=interestRank(r).map(e=>e[0]).concat(r.suit||[]).filter(t=>t!==G.user||G.autoRec);
      const fits=t=>{ const X=G.teams[t]; if(!X) return false; if((ccount[t]||0)>=classCap(X)+1) return false; if(r.rk<=100 && (tcount[t]||0)>=3) return false; if(X.roster.length<15) return true; const w=depth(X); const low=w[w.length-1]; return low && low.ovr < r.ovr-6; };   // signees join the roster as they sign
      let dest=opts.find(fits);
      if(!dest){ const lv=Object.values(G.teams).filter(t=>(t.id!==G.user||G.autoRec)&&Math.abs(teamLevel(t)-r.ovr-2)<8); for(let k=0;k<20&&lv.length&&!dest;k++){ const t=pick(lv); if(fits(t.id)) dest=t.id; } }
      if(!dest) continue; commitTo(r, dest); ccount[dest]=(ccount[dest]||0)+1; if(r.rk<=100) tcount[dest]=(tcount[dest]||0)+1;
    }
    const TT=G.teams[r.commit]; TT.signed=(TT.signed||0)+1;
    // make room for signees the way every program does; with staff auto-recruiting off, your roster waits for you until the portal closes
    if(TT.roster.length>=15 && (TT.id!==G.user||G.autoRec)){ const w=depth(TT); const low=w[w.length-1]; if(low){ removeFromTeam(low); low.gone="cut"; if(TT.id===us) log.push("Your staff released "+low.n+" ("+low.pos+", "+low.ovr+") to make room for the new class."); } }
    const P=recruitToPlayer(r); P.nil=r.deal||0; r._pid=P.id;
    TT.roster.push(P.id); P.tid=TT.id; TT.pledged=Math.max(0,(TT.pledged||0)-(r.deal||0));   // his deal moves from promised to roster pay
    if(TT.id===us) log.push("Signed "+r.n+" ("+r.pos+", "+P.ovr+", "+DEV[P.dev]+(r.tru-r.ovr>=4?", gem":r.tru-r.ovr<=-4?", bust":"")+").");
  }
  delete G._sd;
  for(const T of Object.values(G.teams)){ T.commits=[]; T.pledged=0; T.signed=0; }
  const cr=classRankings(cls); (G.classHist=G.classHist||{})[G.year]=cr.slice(0,100).map(x=>[x.t,x.pts,x.n,x.avg,x.top]);
  { const R=[];
    for(const r of cls) if(r.commit===us){ const t=r.juco?null:r.rk===1?"rec1":r.rk<=5?"rec5":r.rk<=10?"rec10":r.rk<=25?"rec25":r.rk<=125?"rec4":null; if(t) R.push([t,"No. "+r.rk+" "+r.n]); if(r.tru-r.ovr>=4) R.push(["gem",r.n]); }
    const ci=cr.findIndex(x=>x.t===us); if(ci>=0&&ci<25) R.push([ci===0?"cls1":ci<5?"cls5":ci<10?"cls10":"cls25","No. "+(ci+1)]);
    rewards(R,"Signing day rewards"); }
  // your recruiting history: who signed, and the targets who went somewhere else
  { const mine=cls.filter(r=>r.commit===us).sort((a,b)=>a.rk-b.rk); const i=cr.findIndex(x=>x.t===us);
    const lost=cls.filter(r=>r.commit&&r.commit!==us&&(G.board.includes(r.id)||(r.interest&&r.interest[us]>20))).sort((a,b)=>a.rk-b.rk).slice(0,10).map(r=>[r.n,r.pos,r.rk,r.commit,r.ovr]);
    (G.recHist=G.recHist||{})[G.year]={rank:i>=0?i+1:null, pts:i>=0?cr[i].pts:0, team:us, signed:mine.map(r=>({n:r.n,pos:r.pos,rk:r.rk,ovr:r.ovr,st:r.ctry||r.st,juco:r.juco,pid:r._pid||null})), lost}; }
  for(const T of Object.values(G.teams)){ payroll(T); T.rec=blankRec(); T.games=(T.games||[]).filter(g=>g.y>=G.year); }
  // box scores: keep only your games from the season that just ended
  const keepBox={}; for(const k in (G.box||{})){ const b=G.box[k]; if(b.y===G.year&&(b.h===us||b.a===us)) keepBox[k]=b; } G.box=keepBox;
  const keep=new Set(); G.awards.forEach(a=>[a.poy,a.froy,...a.aa1,...a.aa2].forEach(x=>keep.add(x)));
  for(const id in G.players){ const P=G.players[id]; if(P.gone && P.tid==null && !keep.has(id) && !(P.car||[]).some(c=>c.t===us)) delete G.players[id]; }
  G.lastOff={leave:leaving.length, signed:cls.filter(r=>r.commit).length};
  G.year++;
  // next class comes up from the future board (your interest carries over); a new class is added 3 years out
  G.recruits = G.future[G.year] || [];
  delete G.future[G.year];
  for(const r of G.recruits){ for(const k in r.interest) if(k!==us) delete r.interest[k]; }
  const L=[]; genClass(L,1600,1,G.year+3); G.future[G.year+3]=L;
  G.recruits.sort((a,b)=>b.ovr-a.ovr).forEach((r,i)=>r.rk=i+1);
  if(G.recruits.length<1500) genClass(G.recruits,1500-G.recruits.length,G.recruits.length+1,G.year);
  addJuco(G.recruits, G.year);
  assignSuitors();
  G.invite=null; G.phase="portal"; realignAI();   // the year has rolled over, so moves and invites count for the coming season
  makeSchedule(); G.phase="portal"; G.prd=0; G.pvis=3; G.portalN=0; lowerTransfers(260); G.portal.forEach(id=>portalInit(G.players[id])); aiBids(); G.ncaa=null; G.nit=null; G.crown=null; G.ctour=null; G.visits=0; G.rp=rpWeekly(); G.polls=[];
  const live=new Set(G.recruits.map(r=>r.id)); Object.values(G.future).forEach(L2=>L2.forEach(r=>live.add(r.id))); G.board=G.board.filter(id=>live.has(id));
  G.job.goals=[];   // the AD sets this season's goals when the portal closes and the roster is set
  log.forEach(addNews); G.year--; achCheck(); G.year++;
  addNews("New season: "+(G.year-1)+"-"+String(G.year).slice(2)+". Transfer portal is open. NIL budget: "+money(budgetOf(G.teams[G.user]))+".");
}
function removeFromTeam(P){ const T=G.teams[P.tid]; if(T) T.roster=T.roster.filter(x=>x!==P.id); P.tid=null; }
function recruitToPlayer(r){
  const id="p"+(G.nextPid++);
  const ovr=Math.max(35,r.tru-rint(0,3));
  const P={id, tid:null, n:r.n, pos:r.pos, j:String(rint(0,55)), h:r.h, w:Math.round(175+(r.h-74)*7+rnd()*15), cls:r.juco?"JR":"FR", home:r.ctry||r.st, ovr, pot:r.pot, dev:r.dev, a:genAttrs(r.pos,r.h,ovr), st:blankStats(), car:[], nil:0, inj:0, fat:0, rec:r.rk};
  G.players[id]=P; return P;
}
function walkOn(T){
  const id="p"+(G.nextPid++); const pos=pick(POS); const base=clamp(Math.round(30+T.pres*0.25+gauss()*3),30,60);
  const h=72+POS.indexOf(pos)*2+rint(0,2);
  const P={id, tid:T.id, n:pick(FN)+" "+pick(LN), pos, j:String(rint(0,55)), h, w:Math.round(175+(h-74)*7), cls:"FR", home:pick(STATES), ovr:base, pot:base+rint(3,12), dev:0, a:genAttrs(pos,h,base), st:blankStats(), car:[], nil:0, inj:0, fat:0, walk:1};
  G.players[id]=P; return P;
}
function closePortal(){
  if(G.invite){ addNews("You passed on the invite from "+confThe(G.invite.c)+"."); G.invite=null; }
  portalRound(true); aiPortal();
  for(const id of G.portal){ const P=G.players[id]; if(P&&!P.tid){ P.gone=P.lvl?"Stayed at his level":"Left Division I"; } }
  G.portal=[];
  for(const T of Object.values(G.teams)){
    while(T.roster.length<13){ const P=walkOn(T); T.roster.push(P.id); }
    while(T.roster.length>15){ const d=depth(T); const P=d[d.length-1]; removeFromTeam(P); P.gone="cut"; if(T.id===G.user) addNews("Roster limit: "+P.n+" ("+P.pos+", "+P.ovr+") was cut to get to 15."); }
    payroll(T);
  }
  // game plans and depth charts are rebuilt for the new rosters
  makeSchedule(); if(G.depth) G.depth=null; aiRedshirts();
  if(!G.job.fired){ setGoals(); addNews("The AD set this season's goals: "+G.job.goals.map(x=>x.t).join(", ")+"."); }
}
function aiPortal(){
  const list=G.portal.map(id=>G.players[id]).filter(P=>P&&!P.tid).sort((a,b)=>b.ovr-a.ovr);
  const teams=Object.values(G.teams).filter(t=>t.id!==G.user||G.autoRec);
  for(const P of list){
    if(P.userSigned) continue;
    let best=null,bv=-1e9;
    for(let k=0;k<30;k++){
      const T=pick(teams); if(T.roster.length>=15) continue;
      const room=space(T); if(room<P.ask*0.5 && P.ovr>60) continue;
      const v=T.pres*0.5+room*3+needAt(T,P.pos)*6-Math.abs(T.pres*0.5+35-P.ovr)*0.8+rnd()*5;
      if(v>bv){bv=v;best=T;}
    }
    if(best){ P.tid=best.id; P.nil=+Math.min(P.ask, Math.max(0,space(best)*0.5)).toFixed(3); best.roster.push(P.id); }   // a school with nothing left signs him for nothing, never past its budget
  }
  // anyone still short of 13 signs the best leftover transfer he can afford, then the best cheap one, before walk-ons
  const left=G.portal.map(id=>G.players[id]).filter(P=>P&&!P.tid&&!P.userSigned).sort((a,b)=>b.ovr-a.ovr);
  for(const T of teams.slice().sort(()=>rnd()-0.5)){
    while(T.roster.length<13 && left.length){
      let i=left.findIndex(P=>P.ask<=Math.max(0.05,space(T))); if(i<0) i=left.length-1;
      const P=left.splice(i,1)[0]; P.tid=T.id; P.nil=+Math.min(P.ask,Math.max(0,space(T)*0.5)).toFixed(3); T.roster.push(P.id);
    }
  }
  G.portal=G.portal.filter(id=>G.players[id]&&!G.players[id].tid);
}
function release(pid){
  const P=G.players[pid]; if(!P||P.tid!==G.user) return "Not on your team.";
  const T=G.teams[G.user]; removeFromTeam(P); P.from=T.id; P.ask=playerValue(P); P.nil=0; payroll(T);
  if(G.rot){ G.rot.st=G.rot.st.filter(x=>x!==pid); delete G.rot.min[pid]; }
  if(G.phase==="portal"){ portalInit(P); G.portal.push(P.id); } else { P.gone="released"; }
  addNews("You released "+P.n+"."); return P.n+" released.";
}
/* ---------- live transfer portal ----------
   Five rounds. Every school bids NIL money at the same time. Each player weighs the money against
   what he cares about most (his top 3 priorities) and commits when he is ready; most wait for the later rounds. */
const PPRI=["NIL money","Playing time","Scheme fit","Close to home","Pro potential","Program prestige","Title contender"];
const PROUNDS=5;
function lowerTransfers(n){
  for(let i=0;i<n;i++){
    const id="p"+(G.nextPid++), pos=pick(POS), h=72+POS.indexOf(pos)*2+rint(0,3), ovr=clamp(Math.round(57+gauss()*6),42,74);
    const P={id, tid:null, n:pick(FN)+" "+pick(LN), pos, j:String(rint(0,55)), h, w:Math.round(175+(h-74)*7+rnd()*15), cls:pick(["SO","JR","JR","SR","SR"]), home:pick(STATES), ovr, pot:ovr+rint(1,6), dev:rnd()<0.1?1:0, a:genAttrs(pos,h,ovr), st:blankStats(), car:[], nil:0, inj:0, fat:0, from:null, lvl:pick(["Division II","Division II","NAIA","Junior college"])};
    P.ask=playerValue(P)*(0.8+rnd()*0.4); G.players[id]=P; G.portal.push(id);
  }
}
function portalInit(P){
  const w=[3,3,1.6,1.6,1.4,1.4,1.2]; const pp=[]; const pool=PPRI.map((_,i)=>i);
  while(pp.length<3){ let tot=pool.reduce((s,i)=>s+w[i],0), x=rnd()*tot, k=0; for(;k<pool.length-1;k++){ x-=w[pool[k]]; if(x<=0) break; } pp.push(pool.splice(k,1)[0]); }
  P.pp=pp; P.bids={}; P.seed=rnd()*1e6|0; delete P.tried;
}
function schemeFit(T,P){
  const t=tacOf(T), ar=archetype(P), a=P.a; let f=0.5;
  const shoot=/Sharpshooter|Stretch|3-and-D|Scoring Guard/.test(ar), inside=/Post|Rim|Glass|Slash/.test(ar);
  if(t.off==="three") f+=shoot?0.3:inside?-0.15:0; if(t.off==="inside") f+=inside?0.3:shoot?-0.1:0;
  if(t.pace==="fast") f+=(a[A.spd]-65)/60; if(t.pace==="slow") f+=(65-a[A.spd])/120;
  if(t.def==="press") f+=(a[A.stl]+a[A.perd]-130)/80; if(t.def==="zone") f+=(P.pos==="C"||P.pos==="PF"?0.1:0)+(a[A.blk]-60)/120;
  f+=needAt(T,P.pos)*0.06;
  return clamp(f,0,1);
}
function pPlay(T,P){ return clamp(1-T.roster.map(id=>G.players[id]).filter(p=>p.pos===P.pos&&p.ovr>=P.ovr-3).length*0.3,0,1); }
/* what one school's offer is worth to this player */
function portalScore(T,P,amt){
  const R={pos:P.pos,ovr:P.ovr,st:(P.home||"").slice(-2)}; const g=grades(T,R);
  const val=[Math.min(1.7,amt/(P.ask||0.05))/1.7, pPlay(T,P), schemeFit(T,P), homeFit(T,R), g[6], g[2], g[3]];
  const w=[34,12,8,6,8,10,8]; [26,16,10].forEach((x,i)=>{ w[P.pp[i]]+=x; });
  let s=0; for(let i=0;i<7;i++) s+=w[i]*val[i];
  if(amt<(P.ask||0)*0.6) s-=15;
  if(T.id===G.user) s+=DF().portal;                   // difficulty
  if(P.vis&&P.vis[T.id]) s+=5;                        // an official visit                       // a lowball offer is close to an insult
  if(P.from===T.id) s-=12;                            // he left for a reason
  const h=((P.seed^(+T.id*2654435761))>>>0)%1000/1000; // his own taste for each school
  return s+(h-0.5)*10;
}
function portalBoard(P){
  const L=Object.entries(P.bids||{}).filter(x=>x[1]>0).map(([tid,amt])=>({tid,amt,s:portalScore(G.teams[tid],P,amt)})).sort((a,b)=>b.s-a.s);
  if(!L.length) return L;
  const e=L.map(x=>Math.exp((x.s-L[0].s)/6)); const tot=e.reduce((a,b)=>a+b,0);
  L.forEach((x,i)=>x.share=e[i]/tot); return L;
}
function bidLoad(){ const m={}; for(const id of G.portal){ const P=G.players[id]; if(!P||P.tid) continue; for(const [t,a] of Object.entries(P.bids||{})){ if(!(a>0)) continue; m[t]=m[t]||{amt:0,n:0}; m[t].amt+=a; m[t].n++; } } return m; }
function aiBids(){
  const list=G.portal.map(id=>G.players[id]).filter(P=>P&&!P.tid);
  const load=bidLoad(); const teams=Object.values(G.teams).filter(t=>t.id!==G.user);
  const lvl={}; teams.forEach(T=>{ const d=depth(T); lvl[T.id]=[d[0]?d[0].ovr:50, d[6]?d[6].ovr:40]; });
  list.sort((a,b)=>b.ovr-a.ovr);
  for(const P of list){
    const want=P.ovr>=75?6:P.ovr>=65?4:P.ovr>=55?2:1;
    let have=Object.values(P.bids).filter(a=>a>0).length;
    const board=portalBoard(P), lead=board[0];
    // schools already bidding raise when they are behind
    for(const x of board){ if(x.tid===lead.tid||x.tid===G.user) continue; const T=G.teams[x.tid]; const room=space(T)-(load[T.id]?load[T.id].amt:0);
      if(rnd()<0.6 && room>x.amt*0.15){ const add=Math.min(room, x.amt*(0.1+rnd()*0.2)); P.bids[x.tid]=+(x.amt+add).toFixed(3); load[T.id].amt+=add; } }
    if(G.prd>=1 && P.ovr>=68) for(const x of board.slice(0,2)){ if(x.tid!==G.user && rnd()<0.4){ P.vis=P.vis||{}; P.vis[x.tid]=1; } }
    for(let k=0;k<25&&have<want;k++){
      const T=pick(teams); if(P.bids[T.id]!==undefined||T.id===P.from) continue;
      const open=15-T.roster.length-(load[T.id]?load[T.id].n:0); if(open<=0) continue;
      const [top,sixth]=lvl[T.id]; if(P.ovr<sixth-2||P.ovr>top+6) continue;   // he has to help and the school has to be a step he would take
      const room=space(T)-(load[T.id]?load[T.id].amt:0); const amt=+((P.ask||0.02)*(0.75+rnd()*0.45)).toFixed(3);
      if(amt>room) continue;
      P.bids[T.id]=amt; load[T.id]=load[T.id]||{amt:0,n:0}; load[T.id].amt+=amt; load[T.id].n++; have++;
    }
  }
  staffBids(list, load);
}
function staffBids(list, load){
  const U=G.teams[G.user]; if(!G.autoRec || (G.prd||0)<1) return;
  const mine=load[U.id]||(load[U.id]={amt:0,n:0});
  // raise the staff's own offers when behind, like every other school
  for(const P of list){ if(!(P.staff&&P.staff[U.id]&&P.bids[U.id]>0)) continue; const b=portalBoard(P);
    if(b[0]&&b[0].tid!==U.id&&rnd()<0.6){ const add=Math.min(space(U)-mine.amt, P.bids[U.id]*(0.1+rnd()*0.2)); if(add>0.001){ P.bids[U.id]=+(P.bids[U.id]+add).toFixed(3); mine.amt+=add; } } }
  let open=15-U.roster.length-mine.n; if(open<=0) return;
  const d=depth(U), top=d[0]?d[0].ovr:50, sixth=d[6]?d[6].ovr:40;
  const cands=list.filter(P=>!P.tid&&!(P.bids[U.id]>0)&&!(P.nostaff&&P.nostaff[U.id])&&P.from!==U.id&&P.ovr>=sixth-2&&P.ovr<=top+6).sort((a,b)=>b.ovr-a.ovr);
  for(const P of cands){
    if(open<=0) break; if(rnd()<0.5) continue;
    const amt=+((P.ask||0.02)*(0.8+rnd()*0.4)).toFixed(3); if(amt>space(U)-mine.amt) continue;
    P.bids[U.id]=amt; (P.staff=P.staff||{})[U.id]=1; mine.amt+=amt; mine.n++; open--;
  }
}
function portalSign(P,tid,amt){
  const T=G.teams[tid]; P.tid=T.id; P.nil=+amt.toFixed(3); T.roster.push(P.id); payroll(T);
  if(tid===G.user){ P.userSigned=1; G.portalN=(G.portalN||0)+1; if(G.portalN>=4){ G.ach=G.ach||{}; if(!G.ach.portal4){ G.ach.portal4=G.year; addNews("Achievement: "+ACH.portal4+"."); } } addNews("Portal: "+P.n+" ("+P.pos+", "+P.ovr+") committed to you for "+money(amt)+"."); }
  else if(P.bids[G.user]>0) addNews("Portal: "+P.n+" picked "+T.n+" ("+money(amt)+") over your offer.");
}
/* end of a round: players who are ready commit to the best offer they have */
function portalRound(final){
  G.prd=(G.prd||0)+1;
  const ready=[0.1,0.2,0.35,0.55,1][Math.min(G.prd,PROUNDS)-1];
  const list=G.portal.map(id=>G.players[id]).filter(P=>P&&!P.tid);
  for(const P of list){
    let board=portalBoard(P).filter(x=>G.teams[x.tid].roster.length<15 && x.amt<=space(G.teams[x.tid])+1e-6);
    if(!board.length) continue;
    const sure=board[0].share>0.6 ? 0.15 : 0;
    if(final || rnd()<ready+sure){ const x=board[0]; portalSign(P,x.tid,x.amt); }
  }
  G.portal=G.portal.filter(id=>G.players[id]&&!G.players[id].tid);
  if(!final) aiBids();
}
function portalBid(pid, amt){
  const P=G.players[pid]; const T=G.teams[G.user];
  if(G.phase!=="portal") return "The portal is closed.";
  if(!P||P.tid) return "He already committed.";
  amt=+amt||0;
  if(amt<=0){ const wasStaff=P.staff&&P.staff[G.user]; delete P.bids[G.user]; if(P.staff) delete P.staff[G.user]; if(wasStaff) (P.nostaff=P.nostaff||{})[G.user]=1; return "Offer to "+P.n+" pulled."; }
  const load=bidLoad(); const mine=load[G.user]||{amt:0,n:0}; const cur=P.bids[G.user]||0;
  const open=15-T.roster.length;
  if(!cur && open<=0) return "Your roster is full ("+T.roster.length+"/15). Release a player first.";
  if(!cur && mine.n>=open) return "You have "+mine.n+" offers out and "+open+" open roster spot"+(open===1?"":"s")+". Pull an offer or release a player first.";
  const room=space(T)-(mine.amt-cur);
  if(amt>room+1e-6) return "Not enough NIL space. You can still offer "+money(Math.max(0,room))+" in total.";
  if(cur && amt<cur) return "You can raise an offer but not lower it. Pull it instead.";
  P.bids[G.user]=+amt.toFixed(3); if(P.staff) delete P.staff[G.user];
  const b=portalBoard(P); const i=b.findIndex(x=>x.tid===G.user);
  return "Offer to "+P.n+": "+money(amt)+". "+(i===0?"You're leading":"You're No. "+(i+1)+" of "+b.length)+" ("+Math.round(b[i].share*100)+"% chance if he picked today).";
}
function portalOffer(pid,amt){ return portalBid(pid,amt); }
/* official visits: the real window opens with a 3-day dead period, then visits are allowed */
const PDATES=["Apr 7-9 (dead period)","Apr 10-12","Apr 13-15","Apr 16-18","Apr 19-21"];
function portalVisit(pid){
  const P=G.players[pid]; if(G.phase!=="portal"||!P||P.tid) return "He's not available.";
  if((G.prd||0)<1) return "Dead period: no visits until April 10.";
  if(!(P.bids&&P.bids[G.user]>0)) return "Make him an offer before you bring him in.";
  if(P.vis&&P.vis[G.user]) return "He already visited.";
  if((G.pvis||0)<=0) return "You're out of portal visits.";
  G.pvis--; P.vis=P.vis||{}; P.vis[G.user]=1;
  const b=portalBoard(P); const i=b.findIndex(x=>x.tid===G.user);
  return P.n+" visited campus. You're now "+(i===0?"leading":"No. "+(i+1))+" ("+Math.round(b[i].share*100)+"%). "+G.pvis+" visit"+(G.pvis===1?"":"s")+" left.";
}
const MAXPROM=3;
function promise(pid){
  const P=G.players[pid]; if(!P||P.tid!==G.user) return "Not your player.";
  if(P.keep){ P.keep=0; return "Promise to "+P.n+" taken back."; }
  const n=G.teams[G.user].roster.filter(id=>G.players[id].keep).length;
  if(n>=MAXPROM) return "You can only promise "+MAXPROM+" players a bigger role.";
  P.keep=1; return "You promised "+P.n+" a bigger role. If he isn't in your top 7 next season, he'll be much more likely to leave.";
}
function setRotation(on, st, min){ G.rot={on:!!on, st:st||[], min:min||{}}; save(); }
function setDepth(dc, min){ G.depth=dc; G.rot={on:false, st:[], min:min||{}}; save(); }
function autoDepth(T){ const r=rotation(T); const dc={PG:[],SG:[],SF:[],PF:[],C:[]}; const used=new Set();
  // starters by the auto rotation, then fill each position by rating
  r.filter(x=>x.st).forEach(x=>{ const pos=POS.find(p=>p===x.p.pos&&!dc[p].length)||POS.find(p=>!dc[p].length); dc[pos].push(x.p.id); used.add(x.p.id); });
  const rest=depth(T).filter(p=>!used.has(p.id));
  for(const lvl of [1,2]) for(const pos of POS){ if(dc[pos].length>lvl) continue; const c=rest.find(p=>p.pos===pos&&!used.has(p.id))||rest.find(p=>!used.has(p.id)); if(c){ dc[pos].push(c.id); used.add(c.id); } }
  return dc; }

/* ---------- season flow ---------- */
function simDay(){
  if(G.phase==="pre") G.phase="reg";
  if(G.phase!=="reg") return false;
  const day=G.sched[G.day]; if(!day){ G.phase="ctour"; return false; }
  practiceDay();
  for(const g of day){ if(!g.done) simGame(g); }
  for(const g of day){ for(const tid of [g.h,g.a]) for(const id of G.teams[tid].roster){ const P=G.players[id]; if(P.inj>0){ P.inj--; if(!P.inj) P.injType=null; } } }
  G.day++;
  if(G.day%3===0) weeklyRecruiting();
  if(G.day%7===0){ G.rp=rpWeekly(); G.polls.push({day:G.day, top:poll()}); }
  if(G.day>=G.sched.length) G.phase="ctour";
  return true;
}
/* ---------- NIT and College Basketball Crown ----------
   2027 NIT (NCAA, Oct 1 2026): 24 teams, down from 32 now that the NCAA field is 76. The NCAA's First Four Out are the No. 1 seeds.
   Exempt bids go to the top 10 conferences (one each, two for the ACC and SEC), automatic bids to regular-season champions ranked
   125th or better, the rest are at-large. Eight first-round games, the top eight seeds wait in the second round, campus sites
   through the semifinals (March 30), title game April 4 at Detroit Mercy. College Basketball Crown (FOX Sports and AEG): eight
   teams in Las Vegas, April 1-4, the top two non-NCAA teams from the Big Ten, Big 12 and Big East plus two wild cards. Those
   three leagues' teams go to the Crown, so their NIT exempt bids go unused (no Big East or Big Ten school took one in 2026). */
const NIT_RD=["NIT First Round","NIT Second Round","NIT Quarterfinals","NIT Semifinals","NIT Championship"];
const CROWN_RD=["Crown Quarterfinals","Crown Semifinals","Crown Championship"];
const NIT_OFF=[[2,3],[6,7],[9,10],[16,16],[21,21]], CROWN_OFF=[[18,18],[19,19],[21,21]];   // days after Selection Sunday
const CROWN_CONFS=["big10","big12","bige"];
function postFields(R, F){
  const inN=new Set(F.field), sc=i=>selScore(i,R), pr=powerRank(R);
  const wp=i=>{ const r=G.teams[i].rec; return r.w/Math.max(1,r.w+r.l); };
  const avail=Object.keys(G.teams).filter(i=>!inN.has(i)&&wp(i)>=0.5);   // NCAA postseason events take teams at .500 or better
  const ffo=(F.out||[]).filter(i=>!inN.has(i)).slice(0,4), used=new Set(ffo);
  const best=(L,n)=>L.filter(i=>!used.has(i)).sort((a,b)=>sc(b)-sc(a)).slice(0,Math.max(0,n));
  const crown=[];
  for(const c of CROWN_CONFS) best(avail.filter(i=>G.teams[i].conf===c),2).forEach(i=>{ crown.push(i); used.add(i); });
  best(avail.filter(i=>G.teams[i].conf==="acc"||G.teams[i].conf==="sec"),8-crown.length).forEach(i=>{ crown.push(i); used.add(i); });   // 2026's wild cards: Oklahoma and Stanford
  const nit=ffo.slice(), exempt=new Set();
  const top10=Object.keys(D.confs).sort((a,b)=>(D.cstr[b]||0)-(D.cstr[a]||0)).slice(0,10).filter(c=>!CROWN_CONFS.includes(c));
  for(const c of top10) best(avail.filter(i=>G.teams[i].conf===c),(c==="acc"||c==="sec")?2:1).forEach(i=>{ nit.push(i); used.add(i); exempt.add(i); });
  for(const c of Object.keys(D.confs)){ const st=confStandings(c), ch=st[0]&&st[0].id; if(ch&&!inN.has(ch)&&!used.has(ch)&&wp(ch)>=0.5&&(pr[ch]||999)<=125&&nit.length<24){ nit.push(ch); used.add(ch); } }
  best(avail.filter(i=>!CROWN_CONFS.includes(G.teams[i].conf)),24-nit.length).forEach(i=>{ nit.push(i); used.add(i); });   // Big Ten, Big 12 and Big East teams play in the Crown or stay home (none of them took an NIT bid in 2026)
  const rest=nit.filter(i=>!ffo.includes(i)).sort((a,b)=>sc(b)-sc(a));
  for(let k=12;k<rest.length;k++) if(exempt.has(rest[k])){ let j=11; while(j>=0&&exempt.has(rest[j])) j--; if(j>=0){ const t=rest[j]; rest[j]=rest[k]; rest[k]=t; } }   // exempt teams host their first game
  const order=ffo.concat(rest), quads=[[],[],[],[]], seedOf={};
  order.forEach((t,i)=>{ const line=Math.floor(i/4)+1, k=i%4, q=line%2?k:3-k; quads[q][line]=t; seedOf[t]=line; });
  G.nit=order.length>=24?{field:order, seedOf, quads, exempt:[...exempt], names:quads.map(q=>G.teams[q[1]].sh), rounds:[], champ:null}:null;
  const cs=crown.slice().sort((a,b)=>sc(b)-sc(a)), cseed={}; cs.forEach((t,i)=>cseed[t]=i+1);
  G.crown=cs.length===8?{field:cs, seedOf:cseed, rounds:[], champ:null}:null;
  const us=G.user;
  if(G.nit&&G.nit.field.includes(us)) addNews("You're in the NIT as a No. "+G.nit.seedOf[us]+" seed"+(seedOf[us]<=2?", with a first-round bye":"")+". You can decline the bid on the Home tab before the first round.");
  else if(G.crown&&G.crown.field.includes(us)) addNews("You're in the College Basketball Crown in Las Vegas as the No. "+cseed[us]+" seed. You can decline the bid on the Home tab before the first round.");
}
function nitMatchups(k){ const N=G.nit, W=(r,i)=>N.rounds[r].games[i].w;
  if(k===0) return N.quads.flatMap(q=>[[q[4],q[5]],[q[3],q[6]]]);
  if(k===1) return N.quads.flatMap((q,qi)=>[[q[1],W(0,qi*2)],[q[2],W(0,qi*2+1)]]);
  if(k===2) return [0,1,2,3].map(qi=>[W(1,qi*2),W(1,qi*2+1)]);
  if(k===3) return [[W(2,0),W(2,3)],[W(2,1),W(2,2)]];
  return [[W(3,0),W(3,1)]]; }
function crownMatchups(k){ const Cr=G.crown, s=Cr.field, W=(r,i)=>Cr.rounds[r].games[i].w;
  if(k===0) return [[s[0],s[7]],[s[3],s[4]],[s[1],s[6]],[s[2],s[5]]];
  if(k===1) return [[W(0,0),W(0,1)],[W(0,2),W(0,3)]];
  return [[W(1,0),W(1,1)]]; }
function playPostRound(ev){
  const E=ev==="nit"?G.nit:G.crown; if(!E||E.champ) return;
  const k=E.rounds.length, names=ev==="nit"?NIT_RD:CROWN_RD, off=(ev==="nit"?NIT_OFF:CROWN_OFF)[k], S=selSunday(G.year);
  setPostDate(isoPlus(S,off[0]),isoPlus(S,off[1]));
  const rd={name:names[k], games:[]}, last=k===names.length-1;
  for(const [x,y] of (ev==="nit"?nitMatchups(k):crownMatchups(k))){
    const xf=E.seedOf[x]<E.seedOf[y]||(E.seedOf[x]===E.seedOf[y]&&E.field.indexOf(x)<E.field.indexOf(y)), hi=xf?x:y, lo=xf?y:x;
    const g=simGame({h:hi,a:lo,conf:0,tag:names[k]}, ev==="crown"||last);   // NIT games are on campus until the title game in Detroit
    rd.games.push({a:hi,b:lo,as:g.hs,bs:g.as,w:g.hs>g.as?hi:lo,id:g.id});
  }
  E.rounds.push(rd);
  const us=G.user, mine=rd.games.find(x=>x.a===us||x.b===us);
  if(mine) addNews((mine.w===us?"You beat ":"You lost to ")+G.teams[mine.w===us?(mine.a===us?mine.b:mine.a):mine.w].sh+" "+Math.max(mine.as,mine.bs)+"-"+Math.min(mine.as,mine.bs)+" in the "+names[k]+".");
  if(last){ E.champ=rd.games[0].w; const ru=rd.games[0].w===rd.games[0].a?rd.games[0].b:rd.games[0].a;
    addNews(G.teams[E.champ].sh+(ev==="nit"?" won the NIT, beating "+G.teams[ru].sh+" at Detroit Mercy.":" won the College Basketball Crown in Las Vegas, beating "+G.teams[ru].sh+".")); }
}
// which NIT and Crown rounds are played along with each NCAA step: Opening Round, then NCAA round index
const POST_AT={or:[["nit",0]], 1:[["nit",1]], 2:[["nit",2]], 4:[["nit",3],["crown",0],["crown",1]], 5:[["nit",4],["crown",2]]};
function postDue(key){ return (POST_AT[key]||[]).filter(([ev,k])=>{ const E=ev==="nit"?G.nit:G.crown; return E&&!E.champ&&E.rounds.length===k; }); }
function userInPost(ev,k){ const E=ev==="nit"?G.nit:G.crown; if(!E||E.rounds.length!==k) return false; return (ev==="nit"?nitMatchups(k):crownMatchups(k)).some(m=>m.includes(G.user)); }
// plays the NIT and Crown rounds due before this NCAA step; stops after one of your games if more of your games come later in the same step, so each one can be watched live
function playPostAt(key){
  for(const [ev,k] of (POST_AT[key]||[])){
    const E=ev==="nit"?G.nit:G.crown; if(!E||E.champ||E.rounds.length!==k) continue;
    const mine=userInPost(ev,k); playPostRound(ev);
    if(mine&&(POST_AT[key]||[]).some(([e2,k2])=>userInPost(e2,k2))) return false;
  }
  return true;
}
function userPostNext(){ const key=G.phase==="or"?"or":(G.phase==="ncaa"&&G.ncaa?G.ncaa.rounds.length:null); if(key==null) return null; for(const [ev,k] of postDue(key)) if(userInPost(ev,k)) return (ev==="nit"?NIT_RD:CROWN_RD)[k]; return null; }
function postResult(tid){
  for(const [E,lab,nm] of [[G.nit,"NIT",["first round","second round","quarterfinals","semifinals","runner-up"]],[G.crown,"Crown",["quarterfinals","semifinals","runner-up"]]]){
    if(!E||!E.field.includes(tid)) continue; if(E.champ===tid) return lab+" champion";
    let last=-1; E.rounds.forEach((rd,k)=>{ if(rd.games.some(x=>x.a===tid||x.b===tid)) last=k; });
    return last<0?lab:lab+" "+nm[last];
  }
  return null;
}
function canDeclinePost(){ const us=G.user; for(const E of [G.nit,G.crown]) if(E&&E.field.includes(us)&&!E.rounds.length) return true; return false; }
function declinePost(){
  const us=G.user;
  for(const ev of ["nit","crown"]){ const E=ev==="nit"?G.nit:G.crown; if(!E||!E.field.includes(us)||E.rounds.length) continue;
    const R=power(), wp=i=>{ const r=G.teams[i].rec; return r.w/Math.max(1,r.w+r.l); };
    const taken=new Set([...(G.ncaa?G.ncaa.field:[]),...(G.nit?G.nit.field:[]),...(G.crown?G.crown.field:[])]);
    const sub=Object.keys(G.teams).filter(i=>!taken.has(i)&&wp(i)>=0.5&&(ev==="nit"||CROWN_CONFS.includes(G.teams[i].conf)||G.teams[i].conf==="acc"||G.teams[i].conf==="sec")).sort((a,b)=>selScore(b,R)-selScore(a,R))[0];
    if(!sub) return "No team is left to take your place.";
    E.field[E.field.indexOf(us)]=sub; E.seedOf[sub]=E.seedOf[us]; delete E.seedOf[us];
    if(E.quads) E.quads.forEach(q=>q.forEach((t,l)=>{ if(t===us) q[l]=sub; })); if(E.names) E.names=E.quads.map(q=>G.teams[q[1]].sh);
    addNews("You declined the "+(ev==="nit"?"NIT":"College Basketball Crown")+" bid. "+G.teams[sub].sh+" takes your place."); save(); return "";
  }
  return "You don't have a bid to decline.";
}
function advance(){
  if(G.phase==="pre"||G.phase==="reg"){ while(simDay()){} }
  else if(G.phase==="ctour"){ if(confRound()) G.phase="sel"; }
  else if(G.phase==="sel"){ selection(); G.phase="or"; }
  else if(G.phase==="or"){ if(playPostAt("or")){ playOpeningRound(); G.phase="ncaa"; } }
  else if(G.phase==="ncaa"){ if(playPostAt(G.ncaa.rounds.length)){ playRound(); if(G.ncaa.champ) G.phase="post"; } }
  else if(G.phase==="post"){ runDraft(); G.phase="draft"; }
  else if(G.phase==="draft"){ offseason(); }
  else if(G.phase==="portal"){ if(G.job.fired) return; if((G.prd||0)<PROUNDS-1){ portalRound(); } else { closePortal(); G.phase="pre"; addNews("Portal closed. Preseason begins."); } }
  save();
}
/* play forward to your next game and return its id, so the UI can show it live */
function userGameCount(){ return (G.teams[G.user].games||[]).length; }
function userHasNext(){
  if(G.phase==="pre"||G.phase==="reg"){ for(let d=G.day; d<G.sched.length; d++) if(G.sched[d].some(q=>q.h===G.user||q.a===G.user)) return true; return false; }
  const post=(G.teams[G.user].games||[]).filter(x=>x.y===G.year&&x.tag);
  const lostConf=post.some(x=>/tournament/.test(x.tag)&&x.us<x.them), lostN=post.some(x=>!/tournament/.test(x.tag)&&x.us<x.them);
  if(G.phase==="ctour") return !lostConf && (!G.ctour || !!(G.ctour[G.teams[G.user].conf]&&G.ctour[G.teams[G.user].conf].alive.includes(G.user)));
  if(G.phase==="or") return !!(G.ncaa&&G.ncaa.orGames.some(q=>q.h===G.user||q.a===G.user)) || postDue("or").some(([e,k])=>userInPost(e,k));
  if(G.phase==="ncaa") return (!!(G.ncaa&&JSON.stringify(G.ncaa.field).includes('"'+G.user+'"')) && !lostN) || postDue(G.ncaa.rounds.length).some(([e,k])=>userInPost(e,k));
  return false;
}
function playToNextGame(){
  const n0=userGameCount();
  if(G.phase==="pre"||G.phase==="reg"){ while(userGameCount()===n0 && simDay()){} save(); }
  else if(["ctour","or","ncaa"].includes(G.phase)){ advance(); }
  const L=G.teams[G.user].games||[]; return L.length>n0 ? L[L.length-1].id : null;
}
function simWeek(){ for(let i=0;i<7;i++) if(!simDay()) break; save(); }
function addNews(s){ G.news.unshift({y:G.year,d:G.day,s}); if(G.news.length>200) G.news.length=200; }

/* ---------- save (gzip in localStorage) ---------- */
let saving=null, again=false;
async function gz(str){
  const cs=new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"));
  const buf=new Uint8Array(await new Response(cs).arrayBuffer());
  let bin=""; for(let i=0;i<buf.length;i+=32768) bin+=String.fromCharCode.apply(null,buf.subarray(i,i+32768));
  return btoa(bin);
}
async function gunz(b64){
  const bin=atob(b64); const buf=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) buf[i]=bin.charCodeAt(i);
  const ds=new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(ds).text();
}
let lastData=null, loadErr="";
function save(){
  if(!G) return;
  try{ if(navigator.storage&&navigator.storage.persist&&!save._p){ save._p=1; navigator.storage.persist(); } }catch(e){}   // ask the browser not to clear the save when space runs low
  if(saving){ again=true; return saving; }
  saving=(async()=>{
    try{
      const json=JSON.stringify({G,SEED},(k,v)=>k[0]==="_"?undefined:v);
      const data= typeof CompressionStream!=="undefined" ? "gz:"+await gz(json) : json;
      await idbSet(SAVE_KEY, data); G.saveErr=0; G.saveKB=Math.round(data.length/1024); G.savedAt=Date.now(); lastData=data;
    }catch(e){ if(G) G.saveErr=1; }
    saving=null; if(again){ again=false; return save(); }
  })();
  return saving;
}
/* saves from earlier versions of v3: fill in anything added since */
function migrate(){
  if(!DIFF[G.diff]) G.diff="medium";
  G.bud=G.bud||budNew(); G.ach=G.ach||{}; G.recHist=G.recHist||{}; G.drafts=G.drafts||{}; G.box=G.box||{}; G.classHist=G.classHist||{}; G.history=G.history||[];
  if(!G.boards){ if(G.recruits&&G.recruits.length) fillBoards(); G.boards=1; } delete G._sd;   // saves from before Dec 25: every school (yours too) gets a full board of about 24 recruits
  if(G.phase==="portal"){ if(G.prd==null) G.prd=0; if(G.pvis==null) G.pvis=3; for(const id of G.portal){ const P=G.players[id]; if(P&&!P.pp) portalInit(P); } }
  for(const r of G.recruits||[]) if(r.juco==null) r.juco=0;
}
async function load(){
  try{
    let s=await idbGet(SAVE_KEY); if(!s) return false;
    if(s.startsWith("gz:")) s=await gunz(s.slice(3));
    const o=JSON.parse(s); if(!o.G||o.G.v!==VERSION){ loadErr="old"; await idbSet("cbbgmBroken", s); return false; } G=o.G; SEED=o.SEED; gradeCache=null; migrate(); return true;
  }catch(e){ loadErr="bad"; try{ const raw=await idbGet(SAVE_KEY); if(raw) await idbSet("cbbgmBroken", raw); }catch(_){} return false; }
}
/* save slots and save files: a slot is a copy in this browser, a file is a copy you keep (and can open in another browser or on another device) */
async function packSave(){ const json=JSON.stringify({G,SEED},(k,v)=>k[0]==="_"?undefined:v); return typeof CompressionStream!=="undefined" ? "gz:"+await gz(json) : json; }
async function unpack(s){ s=String(s||"").trim(); if(s.startsWith("gz:")) s=await gunz(s.slice(3)); const o=JSON.parse(s); if(!o.G||!o.G.teams||!o.G.user) throw new Error("not a CBB GM save"); if(o.G.v!==VERSION) throw new Error("save from another version"); return o; }
function saveMeta(g){ const T=g.teams[g.user]; return {team:T.loc+" "+T.nick, sh:T.sh, year:g.year, phase:g.phase, rec:T.rec.w+"-"+T.rec.l, diff:g.diff, at:Date.now()}; }
async function slotSave(n){ if(!G) return "No game to save."; await save(); const data=await packSave(); await idbSet("cbbgmSlot"+n, JSON.stringify({m:saveMeta(G), d:data})); return "Saved to slot "+n+"."; }
async function slotInfo(){ const out=[]; for(let n=1;n<=3;n++){ try{ const v=await idbGet("cbbgmSlot"+n); out.push(v?JSON.parse(v).m:null); }catch(e){ out.push(null); } } return out; }
async function slotLoad(n){ try{ const v=await idbGet("cbbgmSlot"+n); if(!v) return "Slot "+n+" is empty."; const o=await unpack(JSON.parse(v).d); G=o.G; SEED=o.SEED; gradeCache=null; emCache=null; migrate(); await save(); return ""; }catch(e){ return "Couldn't load slot "+n+": "+e.message+"."; } }
async function exportSave(){ if(!G) return null; await save(); return {name:"cbb-gm-"+G.teams[G.user].sh.replace(/[^A-Za-z0-9]+/g,"-")+"-"+(G.year-1)+"-"+String(G.year).slice(2)+".cbbgm", data:await packSave()}; }
async function importSave(text){ try{ const o=await unpack(text); G=o.G; SEED=o.SEED; gradeCache=null; emCache=null; migrate(); await save(); return ""; }catch(e){ return "That file didn't load: "+(e instanceof SyntaxError||/JSON|atob|base64|gzip|decod/i.test(e.message)?"it isn't a CBB GM save file":e.message)+"."; } }
async function brokenSave(){ try{ return await idbGet("cbbgmBroken")||null; }catch(e){ return null; } }
function reset(){ try{ idbSet(SAVE_KEY,""); localStorage.removeItem("cbbgmSave1"); localStorage.removeItem("cbbgmSave2"); }catch(e){} G=null; gradeCache=null; }
/* saves live in IndexedDB (room for every box score); falls back to localStorage */
function idb(){ return new Promise((res,rej)=>{ if(typeof indexedDB==="undefined") return rej(new Error("no idb")); const r=indexedDB.open("cbbgm",1); r.onupgradeneeded=()=>r.result.createObjectStore("s"); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
async function idbSet(k,v){ try{ const db=await idb(); await new Promise((res,rej)=>{ const tx=db.transaction("s","readwrite"); tx.objectStore("s").put(v,k); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); }catch(e){ localStorage.setItem(k,v); } }
async function idbGet(k){ try{ const db=await idb(); const v=await new Promise((res,rej)=>{ const r=db.transaction("s").objectStore("s").get(k); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); if(v) return v; }catch(e){} try{ return localStorage.getItem(k); }catch(e){ return null; } }
function tune(curve,sd){ if(curve) EMC=curve; if(sd) SD_GAME=sd; emCache=null; }

window.CBB = {get loadErr(){return loadErr;}, slotSave, slotInfo, slotLoad, exportSave, importSave, brokenSave, ncWindow, ncGames, ncOptions, ncSet, ncReset, ncSummary, strengthRanks, get invite(){return G.invite||null;}, confThe, cap, RWD, RWD_GROUPS, rwdPts, confOptions, moveConf, moveWindow, nextSeason, MOVE_FEE, POWER, confMembers, conf0, nilBooks, raise, userOffersOut, returningPay, stars, recommend, awardRace, awardScore, redshirt, canRedshirt, userPostNext, postResult, declinePost, canDeclinePost, nitMatchups, crownMatchups, get G(){return G;}, projectField, phaseDate, DIFF, DF, setDiff, budgetOf, openSpots, playToNextGame, userHasNext, budBuy, BUD, budNew, ACH, homeEdge, setDepth, autoDepth, POS, leaveOdds, classRankings, portalVisit, promise, PDATES, MAXPROM, portalBid, portalBoard, bidLoad, schemeFit, pPlay, PPRI, PROUNDS, get prd(){return G.prd||0;}, dscore, NBA, confRound, homeFit, AT, A, DEV, PRI, INJ, RNAMES, RORDER, newGame, load, save, reset, advance, simDay, simWeek, act, portalOffer, release, takeJob, setRotation, rotation,
  power, poll, confStandings, teamRating, depth, space, nextSpace, payroll, money, tn, marketValue, playerValue, interestRank, userRoundReached, ORDER,
  appeal, needAt, em, grades, letter, stage, inList, dealbreakerFails, archetype, badges, classRank, tourneyOdds, winP, findRecruit, tune,
  setPractice:(p)=>{ G.practice=p; save(); }, setTac:(k,v)=>{ G.tac=Object.assign({},tacOf(G.teams[G.user])); G.tac[k]=v; save(); }, staffPlan:()=>{ G.tac=null; save(); }, tacOf, teamProfile, aiTactics:(T)=>aiTactics(T,G.tacTbl), planEdge, setAuto:(v)=>{ G.autoRec=v?1:0; assignSuitors(); save(); }};
})();
