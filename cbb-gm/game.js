/* CBB GM engine. Data: window.CBBDATA (data.js). State lives in G and saves to localStorage. */
(function(){
"use strict";
const D = window.CBBDATA;
const SAVE_KEY = "cbbgmSave1";
let G = null;
let SEED = 1;
function rnd(){ SEED = (SEED * 1664525 + 1013904223) % 4294967296; return SEED / 4294967296; }
function rint(a,b){ return a + Math.floor(rnd()*(b-a+1)); }
function gauss(){ let u=0,v=0; while(!u)u=rnd(); while(!v)v=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
function pick(a){ return a[Math.floor(rnd()*a.length)]; }
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const CLASSES=["FR","SO","JR","SR","GR"];
const MINS=[34,32,30,29,27,20,14,8,4,2];   // minutes by depth chart slot
const GAMES=31;

/* ---------- names for generated players ---------- */
const FN="Jalen Marcus Tyler Jordan Isaiah Caleb Elijah Cameron Josh Malik Darius Andre Jaylen Trey Devin Brandon Chris Nate Kobe Zion Amari Jace Micah Bryce Xavier Terrance Dominic Ethan Owen Luke Grant Cole Reed Miles Jabari Kendall Quincy Tristan Damon Keon Jamal Omari Lance Derrick Myles Avery Rashad Collin Bennett Jaden".split(" ");
const LN="Johnson Williams Brown Jones Davis Miller Wilson Moore Taylor Anderson Thomas Jackson White Harris Martin Thompson Robinson Clark Lewis Walker Hall Allen Young King Wright Scott Green Baker Adams Nelson Hill Mitchell Carter Roberts Turner Phillips Campbell Parker Evans Edwards Collins Stewart Morris Reed Cook Bell Murphy Bailey Cooper Howard Ward Brooks Gray Watson Price Bennett Wood Barnes Ross Henderson Coleman Jenkins Perry Powell Long Patterson Hughes Washington Butler Simmons Foster Bryant Alexander Russell Griffin Hayes Myers Ford Hamilton Graham Sullivan Wallace West Cole Jordan Owens Reynolds Fisher Ellis Harrison Gibson McDonald Cruz Marshall Ortiz Gomez Murray Freeman Wells Webb".split(" ");
const STATES="TX CA FL GA NC IL OH NY PA NJ MD VA IN MI TN AL LA MO MN WI AZ WA KY SC MS OK AR KS CO OR CT MA UT NV".split(" ");
const POS=["PG","SG","SF","PF","C"];

/* ---------- setup ---------- */
function newGame(tid){
  SEED = (Date.now() % 1000000) + 7;
  G = {v:1, seed:SEED, year:2027, user:tid, phase:"pre", day:0, teams:{}, players:{}, nextPid:1, recruits:[], news:[], history:[], hist:{}, polls:[], ncaa:null, ctour:null, sched:[], portal:[], board:[], visits:0, rp:0};
  for(const t of D.teams){
    G.teams[t.id] = {id:t.id, conf:t.conf, loc:t.loc, nick:t.nick, ab:t.ab, sh:t.sh, c1:t.c1, c2:t.c2, coach:t.coach, cs:t.cs,
      pres:t.pres, fac:t.fac, nilBase:t.nil, nil:t.nil, nilsrc:t.nilsrc, tier:t.tier, titles:t.titles, ff:0, apps:0,
      str0:t.str, real:{w:t.w,l:t.l,mov:t.mov}, roster:[], rec:blankRec(), commits:[]};
  }
  D.players.forEach((p,src)=>{
    const id = "p"+(G.nextPid++);
    const P = {id, tid:p.t, n:p.n, pos:normPos(p.pos,p.h), j:p.j, h:p.h, w:p.w, cls:p.cls, home:p.home, ovr:p.ovr, pot:p.pot, a:p.a.slice(), src, st:blankStats(), car:[], nil:0, inj:0};
    G.players[id]=P; G.teams[p.t].roster.push(id);
  });
  for(const T of Object.values(G.teams)) payroll(T, true);
  // 2027 class: real top 100 plus generated recruits
  G.recruits = [];
  for(const r of D.recruits){
    const R=mkRecruit({n:r.n, pos:r.pos, st:r.st, h:r.h, ovr:r.ovr, pot:r.pot, rk:r.rk, real:true, stat:r.t?r.stat:"open", commit:r.t||null});
    if(R.commit){ R.interest[R.commit]=70; G.teams[R.commit].commits.push({id:R.id,pos:R.pos}); R.deal=+(R.ask*0.9).toFixed(3); G.teams[R.commit].pledged=(G.teams[R.commit].pledged||0)+R.deal; }
    G.recruits.push(R);
  }
  genClass(1500, 101);
  assignSuitors();
  makeSchedule();
  G.board = [];
  G.rp = rpWeekly();
  addNews("Welcome to "+tn(tid)+". The 2026-27 season tips off. Your NIL budget is "+money(G.teams[tid].nil)+".");
  save();
}
function blankRec(){ return {w:0,l:0,cw:0,cl:0,pf:0,pa:0,str:0}; }
function blankStats(){ return {gp:0,min:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0}; }
function normPos(p,h){ if(p==="G") return h>=77?"SG":"PG"; if(p==="F") return h>=81?"PF":"SF"; if(p==="C") return "C"; return POS.includes(p)?p:"SF"; }
function tn(id){ const T=G.teams[id]; return T? T.sh : "?"; }
function money(m){ return m>=1? "$"+m.toFixed(m>=10?1:2)+"M" : "$"+Math.round(m*1000)+"K"; }

/* recruit market value in $M by rating */
function marketValue(ovr){ return Math.max(0.02, Math.pow(Math.max(ovr-50,1)/30,3.2)*2.6); }
function playerValue(P){ return Math.max(0.01, Math.pow(Math.max(P.ovr-48,1)/40,3.4)*4.2); }

function mkRecruit(o){
  const h = o.h || (o.pos==="C"?82:o.pos==="PF"?80:o.pos==="SF"?78:o.pos==="SG"?76:74);
  return {id:"r"+(G.nextPid++), n:o.n, pos:o.pos, st:o.st||pick(STATES), h, ovr:o.ovr, pot:o.pot, rk:o.rk, real:!!o.real,
    stat:o.stat||"open", commit:o.commit||null, interest:{}, scouted:0, offer:0, visit:0, ask:marketValue(o.ovr)*(0.8+rnd()*0.4)};
}
function genClass(n, startRank){
  for(let i=0;i<n;i++){
    const rk=startRank+i;
    const ovr = clamp(Math.round(80 - 9*Math.log10(rk) + gauss()*1.5), 42, 82);
    const pot = clamp(ovr + rint(8,20), ovr, 96);
    const pos = pick(POS);
    G.recruits.push(mkRecruit({n:pick(FN)+" "+pick(LN), pos, ovr, pot, rk}));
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
function space(T){ return +(T.nil - payroll(T) - (T.pledged||0)).toFixed(3); }
/* recruiting money is next season's: budget minus returning players' pay minus pledges */
function nextSpace(T){
  const ret=T.roster.map(id=>G.players[id]).filter(p=>p.cls!=="SR"&&p.cls!=="GR").reduce((a,p)=>a+(p.nil||0),0);
  return +(T.nil - ret - (T.pledged||0)).toFixed(3);
}

/* ---------- team rating ---------- */
function depth(T){
  return T.roster.map(id=>G.players[id]).filter(p=>!p.inj).sort((a,b)=>b.ovr-a.ovr);
}
function teamRating(T){
  const d = depth(T); let s=0,m=0;
  d.slice(0,10).forEach((p,i)=>{ s+=p.ovr*MINS[i]; m+=MINS[i]; });
  const r = m? s/m : 40;
  return r + (T.cs-70)*0.06;
}

/* ---------- schedule ---------- */
function makeSchedule(){
  const ids = Object.keys(G.teams);
  const games = []; const cnt = {}; ids.forEach(i=>cnt[i]=0);
  const byConf = {}; ids.forEach(i=>{ (byConf[G.teams[i].conf]=byConf[G.teams[i].conf]||[]).push(i); });
  const pairs = new Set();
  const key=(a,b)=>a<b?a+"|"+b:b+"|"+a;
  // conference: everyone once, then second meetings up to 20 conference games
  for(const c in byConf){
    const L = byConf[c];
    for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++){ const h=rnd()<.5; games.push({h:h?L[i]:L[j], a:h?L[j]:L[i], conf:1}); cnt[L[i]]++; cnt[L[j]]++; }
    const target = Math.min(20, 2*(L.length-1));
    const sh = L.slice().sort(()=>rnd()-.5);
    for(let pass=0;pass<3;pass++){
      for(let i=0;i<sh.length;i++) for(let j=i+1;j<sh.length;j++){
        const a=sh[i], b=sh[j]; if(cnt[a]>=target||cnt[b]>=target) continue;
        const k=key(a,b)+"#2"; if(pairs.has(k)) continue; pairs.add(k);
        const g=games.find(x=>x.conf&&((x.h===a&&x.a===b)||(x.h===b&&x.a===a)));
        games.push({h:g?g.a:a, a:g?g.h:b, conf:1}); cnt[a]++; cnt[b]++;
      }
    }
  }
  // non-conference: fill to 31 with teams of similar level, high-majors host more
  const need = ()=>ids.filter(i=>cnt[i]<GAMES);
  let guard=0;
  while(need().length>1 && guard++<400){
    const loose = guard>250;
    const L = need().sort(()=>rnd()-.5);
    for(const a of L){
      if(cnt[a]>=GAMES) continue;
      const sa=G.teams[a].str0;
      let best=null,bd=1e9;
      for(let t=0;t<60;t++){
        const b=pick(L); if(b===a||cnt[b]>=GAMES||(!loose&&G.teams[b].conf===G.teams[a].conf)) continue;
        const d=Math.abs(G.teams[b].str0-sa+gauss()*7); if(d<bd){bd=d;best=b;}
      }
      if(!best) continue;
      const home = G.teams[a].str0+gauss()*3 > G.teams[best].str0 ? a : best;
      games.push({h:home, a:home===a?best:a, conf:0, nc:1}); cnt[a]++; cnt[best]++;
    }
  }
  // anyone still short plays teams with room for one extra game (max 32)
  for(const a of ids){ let tries=0; while(cnt[a]<GAMES-1 && tries++<200){ const b=pick(ids); if(b===a||cnt[b]>=GAMES+1) continue; games.push({h:a,a:b,conf:0,nc:1}); cnt[a]++; cnt[b]++; } }
  // assign dates: non-conference first, then conference; one game per team per date
  const nc = games.filter(g=>!g.conf).sort(()=>rnd()-.5), cf = games.filter(g=>g.conf).sort(()=>rnd()-.5);
  const days=[];
  function place(list, startDay){
    for(const g of list){
      let d=startDay;
      while(true){
        days[d]=days[d]||{busy:{},g:[]};
        if(!days[d].busy[g.h] && !days[d].busy[g.a]){ days[d].busy[g.h]=days[d].busy[g.a]=1; days[d].g.push(g); break; }
        d++;
      }
    }
  }
  place(nc,0);
  const confStart = days.length;
  place(cf,confStart);
  G.sched = days.map(d=>d.g.map(g=>({h:g.h,a:g.a,conf:g.conf,done:0,hs:0,as:0})));
  G.day = 0;
  G.confStartDay = confStart;
}

/* ---------- game sim ---------- */
function simGame(g, neutral){
  const H=G.teams[g.h], A=G.teams[g.a];
  const rh=teamRating(H), ra=teamRating(A);
  const pace = 67 + gauss()*4;
  let margin = (rh-ra)*1.25 + (neutral?0:3.2) + gauss()*10.5;
  const base = pace*1.04 + (rh+ra-130)*0.35;
  let hs = Math.round(base + margin/2 + gauss()*3), as = Math.round(base - margin/2 + gauss()*3);
  if(hs===as){ if(rnd()<.5+((rh-ra)*.02)) hs+=rint(1,6); else as+=rint(1,6); }
  g.hs=hs; g.as=as; g.done=1;
  box(H,hs,as); box(A,as,hs);
  const rH=H.rec, rA=A.rec;
  rH.pf+=hs; rH.pa+=as; rA.pf+=as; rA.pa+=hs;
  if(hs>as){ rH.w++; rA.l++; if(g.conf){rH.cw++; rA.cl++;} } else { rA.w++; rH.l++; if(g.conf){rA.cw++; rH.cl++;} }
  (H.games=H.games||[]).push({o:g.a, us:hs, them:as, home:neutral?0:1, conf:g.conf, y:G.year, tag:g.tag||""});
  (A.games=A.games||[]).push({o:g.h, us:as, them:hs, home:neutral?0:-1, conf:g.conf, y:G.year, tag:g.tag||""});
  // injuries: rare
  if(rnd()<0.035){ const d=depth(pick([H,A])); const p=d[rint(0,Math.min(7,d.length-1))]; if(p){ p.inj=rint(1,12); if(p.tid===G.user) addNews(p.n+" is out "+p.inj+" games with an injury."); } }
  return g;
}
function box(T, pts, opp){
  const d = depth(T).slice(0,10);
  let use = d.map((p,i)=>Math.pow(p.ovr/60,3)*MINS[i]*(0.6+p.a[0]/250+p.a[1]/250));
  let tot = use.reduce((a,b)=>a+b,0)||1;
  use = use.map(u=>Math.min(u,tot*0.27)); tot = use.reduce((a,b)=>a+b,0)||1;
  d.forEach((p,i)=>{
    const s=p.st; const m=MINS[i]+gauss()*2; if(m<=0) return;
    s.gp++; s.min+=m;
    const sh = pts*use[i]/tot;
    const threeRate = clamp((p.a[1]-35)/110,0.02,0.6);
    const ftPts = sh*0.18;
    const tpm = Math.max(0,Math.round(sh*threeRate/3 + gauss()*0.6));
    const ftm = Math.max(0,Math.round(ftPts));
    const fgm2 = Math.max(0,Math.round((sh - tpm*3 - ftm)/2));
    const tpa = Math.max(tpm, Math.round(tpm/(0.24+p.a[1]/400)));
    const fga2 = Math.max(fgm2, Math.round(fgm2/(0.38+p.a[0]/600)));
    const fta = Math.max(ftm, Math.round(ftm/(0.55+p.a[6]/400)));
    s.tpm+=tpm; s.tpa+=tpa; s.fgm+=tpm+fgm2; s.fga+=tpa+fga2; s.ftm+=ftm; s.fta+=fta;
    s.pts+=tpm*3+fgm2*2+ftm;
    s.reb+=Math.max(0,Math.round(m/40*(2+p.a[3]/9)+gauss()));
    s.ast+=Math.max(0,Math.round(m/40*(0.5+p.a[2]/14)+gauss()*.8));
    s.stl+=Math.max(0,Math.round(m/40*(0.4+p.a[4]/60)+gauss()*.5));
    s.blk+=Math.max(0,Math.round(m/40*((p.pos==="C"||p.pos==="PF"?0.6:0.1)+p.a[4]/90)+gauss()*.5));
    s.tov+=Math.max(0,Math.round(m/40*(1.2+p.a[2]/50)+gauss()*.6));
  });
}

/* ---------- power rating (NET-like) ---------- */
function power(){
  const ids=Object.keys(G.teams);
  const R={}; ids.forEach(i=>R[i]=teamRating(G.teams[i])-65);
  for(let it=0;it<6;it++){
    const N={};
    ids.forEach(i=>{
      const gs=(G.teams[i].games||[]).filter(x=>x.y===G.year);
      if(!gs.length){ N[i]=R[i]; return; }
      let s=0; gs.forEach(x=>{ const m=clamp(x.us-x.them-x.home*3.2,-22,22); s+=m+R[x.o]; });
      const k=gs.length; N[i]=(s/k*k + (teamRating(G.teams[i])-65)*4)/(k+4);
    });
    Object.assign(R,N);
  }
  ids.forEach(i=>G.teams[i].rec.str=+R[i].toFixed(2));
  return R;
}
function poll(){
  const R=power();
  const ids=Object.keys(G.teams);
  const sc=i=>{ const r=G.teams[i].rec; const g=r.w+r.l; return R[i]*1.0 + (g? (r.w/g-0.5)*14:0) - r.l*0.8; };
  return ids.sort((a,b)=>sc(b)-sc(a)).slice(0,25);
}

/* ---------- recruiting ---------- */
function rpWeekly(){ const T=G.teams[G.user]; return Math.round(40 + T.cs/2 + T.fac/4); }
function needAt(T,pos){
  const r=T.roster.map(id=>G.players[id]).filter(p=>!(p.cls==="SR"||p.cls==="GR"));
  const c=r.filter(p=>p.pos===pos).length + T.commits.filter(x=>x.pos===pos).length;
  return clamp(3-c,0,3);
}
function appeal(T, R, offer){
  const nilScore = offer? 32*Math.min(1.6, offer/R.ask) : 0;
  const pt = needAt(T,R.pos)*5 + clamp(80-teamRating(T),-10,15)*0.4*(R.ovr>70?1:0.5);
  const fit = (T.pres - (R.ovr-30)) * 0.35;
  return T.pres*0.45 + T.fac*0.18 + nilScore + pt + fit;
}
function teamLevel(T){ return teamRating(T)+3; }
function openSpots(T){
  const ret=T.roster.filter(id=>{const c=G.players[id].cls; return c!=="SR"&&c!=="GR";}).length;
  return clamp(15-ret-T.commits.length,0,7);
}
function assignSuitors(){
  const lv=Object.values(G.teams).filter(t=>t.id!==G.user).map(t=>[t.id,teamLevel(t)]);
  for(const r of G.recruits){
    if(r.stat==="signed") continue;
    const target=r.ovr+2;
    const near=lv.filter(x=>Math.abs(x[1]-target)<6+(r.ovr<50?8:0));
    const pool=near.length>=4?near:lv.slice().sort((a,b)=>Math.abs(a[1]-target)-Math.abs(b[1]-target)).slice(0,10);
    r.suit=[]; for(let k=0;k<6&&pool.length;k++){ const x=pool.splice(Math.floor(rnd()*pool.length),1)[0]; r.suit.push(x[0]); }
    if(r.commit&&!r.suit.includes(r.commit)) r.suit.push(r.commit);
  }
}
function weeklyRecruiting(){
  const user=G.teams[G.user];
  const tick=G.day;
  for(const r of G.recruits){
    if(r.stat==="signed") continue;
    for(const tid of (r.suit||[])){
      const t=G.teams[tid]; if(!t) continue;
      if(r.commit!==tid && openSpots(t)<=0) continue;
      const aiOffer = nextSpace(t)>r.ask*0.5 ? r.ask*(0.7+rnd()*0.5) : 0;
      r.interest[tid]=(r.interest[tid]||0)+appeal(t,r,aiOffer)*0.05*(0.7+rnd()*0.6);
      if(aiOffer){ r.ai=r.ai||{}; r.ai[tid]=aiOffer; }
    }
    if(G.board.includes(r.id)) r.interest[G.user]=(r.interest[G.user]||0)+appeal(user,r,r.offer)*0.05*(0.8+rnd()*0.4);
  }
  for(const r of G.recruits){
    if(r.stat==="signed") continue;
    const ent=Object.entries(r.interest).sort((a,b)=>b[1]-a[1]);
    if(!ent.length) continue;
    const [lead,v]=ent[0], second=ent[1]?ent[1][1]:0;
    if(r.stat==="committed" && r.commit){
      if(lead!==r.commit && v>(r.interest[r.commit]||0)*1.3+5 && openSpots(G.teams[lead])>0 && rnd()<0.25){ const old=r.commit; dropCommit(r); commitTo(r, lead, true, old); }
    } else if(v>32+r.ovr*0.2 && v-second>4 && openSpots(G.teams[lead])>0 && rnd()<0.22+tick*0.01){
      if(lead===G.user && openSpots(user)<=0) continue;
      commitTo(r, lead);
    }
  }
}
function commitTo(r, tid, flip, from){
  const T=G.teams[tid]; r.stat="committed"; r.commit=tid;
  const amt = tid===G.user ? r.offer : ((r.ai&&r.ai[tid])||Math.min(r.ask*0.6, Math.max(0,nextSpace(T)*0.3)));
  r.deal=+(amt||0).toFixed(3); T.pledged=(T.pledged||0)+r.deal;
  T.commits.push({id:r.id,pos:r.pos});
  if(tid===G.user) addNews((flip?"FLIP: ":"")+r.n+" ("+r.pos+", GFO "+r.ovr+") committed to you"+(r.deal?" for "+money(r.deal):"")+".");
  else if(from===G.user) addNews(r.n+" flipped from you to "+tn(tid)+".");
  else if(r.rk<=50) addNews("No. "+r.rk+" "+r.n+" committed to "+tn(tid)+(flip?" (flipped from "+tn(from)+")":"")+".");
}
function dropCommit(r){
  const T=G.teams[r.commit]; if(!T) return;
  T.commits=T.commits.filter(x=>x.id!==r.id); T.pledged=Math.max(0,(T.pledged||0)-(r.deal||0));
  r.commit=null; r.stat="open"; r.deal=0;
}
function act(rid, kind, amt){
  const r=G.recruits.find(x=>x.id===rid); if(!r) return "Not found";
  const T=G.teams[G.user];
  if(r.stat==="signed") return r.n+" already signed with "+tn(r.commit)+".";
  const cost={scout:10,contact:15,call:25,visit:60}[kind];
  if(kind==="offer"){
    amt=+amt||0; const room=nextSpace(T)+(r.offer||0);
    if(amt>room+1e-6) return "Not enough NIL space. You have "+money(Math.max(0,room))+".";
    r.offer=amt; r.interest[G.user]=(r.interest[G.user]||0)+ (amt? 8:0);
    if(!G.board.includes(rid)) G.board.push(rid);
    return "Offer to "+r.n+" set at "+money(amt)+".";
  }
  if(G.rp<cost) return "Not enough recruiting points this week.";
  if(kind==="visit"){ if(G.visits>=5) return "You have used all 5 official visits."; if(r.visit) return "He already visited."; G.visits++; r.visit=1; }
  G.rp-=cost;
  if(!G.board.includes(rid)) G.board.push(rid);
  if(kind==="scout"){ r.scouted=Math.min(3,r.scouted+1); return "Scouted "+r.n+"."; }
  const T2=G.teams[G.user];
  const gain={contact:9,call:16,visit:40}[kind]*(0.7+appeal(T2,r,r.offer)/120);
  r.interest[G.user]=(r.interest[G.user]||0)+gain;
  return r.n+": interest up "+gain.toFixed(1)+".";
}
function interestRank(r){
  const e=Object.entries(r.interest).sort((a,b)=>b[1]-a[1]);
  return e;
}

/* ---------- conference tournaments ---------- */
function confStandings(conf){
  return Object.values(G.teams).filter(t=>t.conf===conf).sort((a,b)=>{
    const pa=a.rec.cw/Math.max(1,a.rec.cw+a.rec.cl), pb=b.rec.cw/Math.max(1,b.rec.cw+b.rec.cl);
    return pb-pa || (b.rec.w-a.rec.w) || (b.rec.str-a.rec.str);
  });
}
function runConfTourneys(){
  power();
  const res={};
  const confs=[...new Set(Object.values(G.teams).map(t=>t.conf))];
  for(const c of confs){
    let field=confStandings(c).map(t=>t.id);
    if(c==="ivy") field=field.slice(0,4);
    const rounds=[];
    let alive=field.slice();
    // play-in to a power of 2, top seeds get byes
    let p2=1; while(p2*2<=alive.length) p2*=2;
    if(alive.length>p2){
      const extra=alive.length-p2; const top=alive.slice(0,p2-extra), bot=alive.slice(p2-extra);
      const winners=[]; const rr=[];
      for(let i=0;i<extra;i++){ const a=bot[i], b=bot[bot.length-1-i]; const g=simGame({h:a,a:b,conf:0,tag:"Conf T"},true); rr.push(g); winners.push(g.hs>g.as?a:b); }
      rounds.push(rr); alive=top.concat(winners);
    }
    while(alive.length>1){
      const next=[]; const rr=[];
      for(let i=0;i<alive.length/2;i++){ const a=alive[i], b=alive[alive.length-1-i]; const g=simGame({h:a,a:b,conf:0,tag:"Conf T"},true); rr.push(g); next.push(g.hs>g.as?a:b); }
      rounds.push(rr); alive=next;
    }
    res[c]={champ:alive[0], rounds};
  }
  G.ctour=res;
  const u=res[G.teams[G.user].conf]; if(u.champ===G.user) addNews("You won the "+D.confs[G.teams[G.user].conf]+" tournament and the automatic bid!");
}

/* ---------- NCAA tournament, 76 teams ---------- */
function selection(){
  const R=power();
  const aq=Object.values(G.ctour).map(x=>x.champ);
  const aqSet=new Set(aq);
  const nAt = 76-aq.length;
  const at = Object.keys(G.teams).filter(i=>!aqSet.has(i)).sort((a,b)=>selScore(b,R)-selScore(a,R)).slice(0,nAt);
  const field = aq.concat(at).sort((a,b)=>selScore(b,R)-selScore(a,R));   // overall seed list 1..76
  // Opening Round: 12 lowest AQs and 12 lowest at-larges (NCAA format, 2027)
  const lowAQ = field.filter(i=>aqSet.has(i)).slice(-12);
  const lowAL = field.filter(i=>!aqSet.has(i)).slice(-12);
  const orSet=new Set(lowAQ.concat(lowAL));
  const direct = field.filter(i=>!orSet.has(i)); // 52
  // 64 slots: at-large OR winners take 6 slots on the 11/12 lines, AQ OR winners take 6 slots on the 15/16 lines
  const slots=[]; let di=0;
  const alSlots=[41,42,43,44,45,46], aqSlots=[59,60,61,62,63,64];
  const orGames=[];
  for(let k=0;k<6;k++) orGames.push({h:lowAL[k], a:lowAL[11-k], kind:"AL", slot:alSlots[k]});
  for(let k=0;k<6;k++) orGames.push({h:lowAQ[k], a:lowAQ[11-k], kind:"AQ", slot:aqSlots[k]});
  for(let s=1;s<=64;s++){
    if(alSlots.includes(s)||aqSlots.includes(s)) slots[s]={or:orGames.find(g=>g.slot===s)};
    else slots[s]={t:direct[di++]};
  }
  // S-curve into 4 regions
  const regions=[[],[],[],[]];
  for(let s=1;s<=64;s++){ const line=Math.ceil(s/4); const k=(s-1)%4; const reg= line%2? k : 3-k; regions[reg][line]=slots[s]; }
  G.ncaa={field, aq:[...aqSet], orGames:orGames.map(g=>({h:g.h,a:g.a,kind:g.kind,slot:g.slot,w:null,hs:0,as:0})), regions, names:["East","West","South","Midwest"], rounds:[], champ:null, seedOf:{}};
  regions.forEach((r,ri)=>r.forEach((sl,line)=>{ if(!sl) return; if(sl.t) G.ncaa.seedOf[sl.t]=line; else { G.ncaa.seedOf[sl.or.h]=line; G.ncaa.seedOf[sl.or.a]=line; } }));
  for(const t of field){ G.teams[t].apps++; }
  const us=G.user;
  if(field.includes(us)) addNews("Selection Sunday: you are in as a No. "+G.ncaa.seedOf[us]+" seed"+(orSet.has(us)?" in the Opening Round.":"."));
  else addNews("Selection Sunday: you missed the 76-team field.");
}
function selScore(i,R){ const r=G.teams[i].rec; const g=Math.max(1,r.w+r.l); return R[i]*1.0 + (r.w/g-0.5)*8; }
const ORDER=[1,16,8,9,5,12,4,13,6,11,3,14,7,10,2,15];
function playOpeningRound(){
  for(const g of G.ncaa.orGames){ const x=simGame({h:g.h,a:g.a,conf:0,tag:"Opening Round"},true); g.hs=x.hs; g.as=x.as; g.w=x.hs>x.as?g.h:g.a; }
  G.ncaa.rounds=[];
  // build round of 64 entrants per region in bracket order
  G.ncaa.r64 = G.ncaa.regions.map(r=>ORDER.map(line=>{ const sl=r[line]; return sl.t || G.ncaa.orGames.find(g=>g.slot===sl.or.slot).w; }));
}
function playRound(){
  const N=G.ncaa; const k=N.rounds.length;
  const names=["Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","National Championship"];
  let entrants;
  if(k===0) entrants=N.r64; else if(k<4) entrants=N.rounds[k-1].win; else entrants=null;
  const rd={name:names[k], games:[], win:null};
  if(k<4){
    rd.win=entrants.map(reg=>{ const w=[]; for(let i=0;i<reg.length;i+=2){ const a=reg[i], b=reg[i+1]; const g=simGame({h:a,a:b,conf:0,tag:names[k]},true); rd.games.push({a,b,as:g.hs,bs:g.as}); w.push(g.hs>g.as?a:b); } return w; });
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
function userRoundReached(tid){
  const N=G.ncaa; if(!N||!N.field.includes(tid)) return "Missed";
  if(N.champ===tid) return "Champion";
  const orG=N.orGames.find(g=>g.h===tid||g.a===tid); if(orG&&orG.w&&orG.w!==tid) return "Opening Round";
  let last="Round of 64";
  for(const rd of N.rounds){ if(rd.games.some(g=>g.a===tid||g.b===tid)) last=rd.name; }
  if(last==="National Championship") return "Runner-up";
  return last;
}

/* ---------- offseason ---------- */
function offseason(){
  const log=[];
  const us=G.user;
  // records into history
  const ut=G.teams[us];
  G.history.push({y:G.year, team:us, w:ut.rec.w, l:ut.rec.l, cw:ut.rec.cw, cl:ut.rec.cl, ncaa:userRoundReached(us), seed:G.ncaa&&G.ncaa.seedOf[us]||null, champ:G.ncaa&&G.ncaa.champ, conf:G.ctour&&G.ctour[ut.conf].champ===us});
  // prestige and NIL budgets move with results
  for(const T of Object.values(G.teams)){
    const res=userRoundReached(T.id);
    const bump={Champion:6,"Runner-up":4,"Final Four":3,"Elite Eight":2,"Sweet 16":1.5,"Round of 32":1,"Round of 64":0.5,"Opening Round":0.2,Missed:-0.6}[res]||0;
    const g=Math.max(1,T.rec.w+T.rec.l);
    T.pres=clamp(Math.round(T.pres + bump + (T.rec.w/g-0.55)*4), 5, 99);
    T.nil=+(Math.max(0.15, T.nilBase*(1+ (T.pres-50)/600) * (1+bump*0.02))).toFixed(2);
  }
  // departures: graduation and NBA draft
  const leaving=[];
  for(const P of Object.values(G.players)){
    if(!P.tid) continue;
    if(P.cls==="GR" || (P.cls==="SR" && rnd()<0.92)) { leaving.push([P,"graduated"]); continue; }
    if(P.ovr>=89 || (P.ovr>=85 && P.pot>=90 && rnd()<0.5) || (P.cls==="FR"&&P.ovr>=85&&rnd()<0.6)) leaving.push([P,"NBA Draft"]);
  }
  for(const [P,why] of leaving){ if(P.tid===us) log.push(P.n+" ("+P.ovr+") "+(why==="NBA Draft"?"declared for the NBA Draft":"graduated")+"."); removeFromTeam(P); P.gone=why; }
  // transfer portal: unhappy or underpaid players
  G.portal=[];
  for(const P of Object.values(G.players)){
    if(!P.tid||P.gone) continue;
    const T=G.teams[P.tid]; const d=depth(T); const slot=d.indexOf(P);
    const under = playerValue(P)/(P.nil+0.03);
    let pr = 0.04 + (slot>=8?0.25:0) + (under>2.5?0.18:0) + (P.ovr>T.pres*0.6+40?0.08:0);
    if(P.tid===us) pr*=P.keep?0.15:0.8;
    if(rnd()<pr){ if(P.tid===us) log.push(P.n+" entered the transfer portal."); removeFromTeam(P); P.from=T.id; P.ask=playerValue(P)*(0.9+rnd()*0.4); G.portal.push(P.id); }
  }
  // class advance and progression
  for(const P of Object.values(G.players)){
    if(P.gone) continue;
    const i=CLASSES.indexOf(P.cls);
    const room=P.pot-P.ovr;
    const g = Math.round(room*(0.28+rnd()*0.25) + gauss()*1.5 + ({FR:3,SO:2,JR:1}[P.cls]||0.5));
    P.ovr=clamp(P.ovr+g,30,97); P.pot=Math.max(P.ovr,P.pot-rint(0,2));
    P.a=P.a.map(v=>clamp(v+Math.round(g*0.8+gauss()*1.5),25,99));
    P.cls=CLASSES[Math.min(4,i+1)];
    P.car.push({y:G.year, t:P.tid||P.from, ...P.st}); P.st=blankStats(); P.inj=0; P.keep=0;
  }
  // signing day: committed recruits join; leftover open recruits go to teams with room
  const cls=G.recruits;
  for(const r of cls){
    if(r.stat==="open"||!r.commit){
      const opts=interestRank(r).map(e=>e[0]).concat(r.suit||[]).filter(t=>t!==G.user);
      const fits=t=>{ const X=G.teams[t]; if(!X) return false; if(X.roster.length+(X.signed||0)<15) return true; const w=depth(X); const low=w[w.length-1]; return low && low.ovr < r.ovr-6; };
      let dest=opts.find(fits);
      if(!dest){ const lv=Object.values(G.teams).filter(t=>t.id!==G.user&&Math.abs(teamLevel(t)-r.ovr-2)<8); for(let k=0;k<20&&lv.length&&!dest;k++){ const t=pick(lv); if(fits(t.id)) dest=t.id; } }
      if(!dest) continue; commitTo(r, dest);
    }
    const TT=G.teams[r.commit]; TT.signed=(TT.signed||0)+1;
    if(TT.roster.length+TT.signed>15 && TT.id!==G.user){ const w=depth(TT); const low=w[w.length-1]; if(low){ removeFromTeam(low); low.gone="cut"; } }
    const T=G.teams[r.commit]; const P=recruitToPlayer(r); P.nil=r.deal||0;
    T.roster.push(P.id); P.tid=T.id;
    if(T.id===us) log.push("Signed "+r.n+" ("+r.pos+", "+r.ovr+").");
  }
  for(const T of Object.values(G.teams)){ T.commits=[]; T.pledged=0; T.signed=0; }
  // AI portal moves: best players go first to teams with money and need
  aiPortal();
  // fill rosters to 13 with walk-ons, trim to 15
  for(const T of Object.values(G.teams)){
    while(T.roster.length<13){ const P=walkOn(T); T.roster.push(P.id); }
    while(T.roster.length>15){ const d=depth(T); const P=d[d.length-1]; removeFromTeam(P); P.gone="cut"; }
    payroll(T);
    T.rec=blankRec(); T.games=(T.games||[]).filter(g=>g.y>=G.year);
  }
  // remove old gone players to keep the save small
  for(const id in G.players){ const P=G.players[id]; if(P.gone && P.tid==null && !(P.car||[]).some(c=>c.t===us)) delete G.players[id]; }
  G.year++;
  G.recruits=[]; genClass(1600,1);
  G.recruits.sort((a,b)=>b.ovr-a.ovr).forEach((r,i)=>r.rk=i+1);
  assignSuitors();
  makeSchedule(); G.phase="portal"; G.ncaa=null; G.ctour=null; G.board=[]; G.visits=0; G.rp=rpWeekly(); G.polls=[];
  G.lastOff={leave:leaving.length, portal:G.portal.length, signed:cls.filter(r=>r.commit).length, walk:G.nextPid};
  log.forEach(addNews);
  addNews("New season: "+(G.year-1)+"-"+String(G.year).slice(2)+". Transfer portal is open. NIL budget: "+money(G.teams[us].nil)+".");
}
function removeFromTeam(P){ const T=G.teams[P.tid]; if(T) T.roster=T.roster.filter(x=>x!==P.id); P.tid=null; }
function recruitToPlayer(r){
  const id="p"+(G.nextPid++);
  const att=()=>clamp(r.ovr+rint(-10,10),25,95);
  const P={id, tid:null, n:r.n, pos:r.pos, j:String(rint(0,55)), h:r.h, w:180+(r.h-74)*7, cls:"FR", home:r.st, ovr:Math.max(35,r.ovr-rint(2,6)), pot:r.pot, a:[att(),att(),att(),att(),att(),att(),att()], st:blankStats(), car:[], nil:0, inj:0, rec:r.rk};
  G.players[id]=P; return P;
}
function walkOn(T){
  const id="p"+(G.nextPid++); const pos=pick(POS); const base=clamp(Math.round(30+T.pres*0.25+gauss()*3),30,60);
  const P={id, tid:T.id, n:pick(FN)+" "+pick(LN), pos, j:String(rint(0,55)), h:72+POS.indexOf(pos)*2+rint(0,2), w:190, cls:"FR", home:pick(STATES), ovr:base, pot:base+rint(3,12), a:Array.from({length:7},()=>clamp(base+rint(-8,8),25,90)), st:blankStats(), car:[], nil:0, inj:0};
  G.players[id]=P; return P;
}
function aiPortal(){
  const list=G.portal.map(id=>G.players[id]).filter(P=>P&&!P.tid).sort((a,b)=>b.ovr-a.ovr);
  const teams=Object.values(G.teams).filter(t=>t.id!==G.user);
  for(const P of list){
    if(P.userSigned) continue;
    let best=null,bv=-1e9;
    for(let k=0;k<30;k++){
      const T=pick(teams); if(T.roster.length>=15) continue;
      const room=space(T); if(room<P.ask*0.5 && P.ovr>60) continue;
      const v=T.pres*0.5+room*3+needAt(T,P.pos)*6-Math.abs(T.pres*0.5+35-P.ovr)*0.8+rnd()*5;
      if(v>bv){bv=v;best=T;}
    }
    if(best){ P.tid=best.id; P.nil=+Math.min(P.ask, Math.max(0.01,space(best)*0.5)).toFixed(3); best.roster.push(P.id); }
  }
  G.portal=G.portal.filter(id=>G.players[id]&&!G.players[id].tid);
}
function release(pid){
  const P=G.players[pid]; if(!P||P.tid!==G.user) return "Not on your team.";
  const T=G.teams[G.user]; removeFromTeam(P); P.from=T.id; P.ask=playerValue(P); P.nil=0; payroll(T);
  if(G.phase==="portal") G.portal.push(P.id); else { P.gone="released"; }
  addNews("You released "+P.n+"."); return P.n+" released.";
}
function portalOffer(pid, amt){
  const P=G.players[pid]; const T=G.teams[G.user];
  if(!P||P.tid) return "He already signed elsewhere.";
  if(T.roster.length>=15) return "Your roster is full (15).";
  amt=+amt||0; if(amt>space(T)+1e-6) return "Not enough NIL space ("+money(Math.max(0,space(T)))+").";
  const pull = amt/P.ask*55 + T.pres*0.45 + needAt(T,P.pos)*6 + (P.from===G.user?-10:0);
  const rival = 55 + clamp(P.ovr-60,0,30)*0.9 + rnd()*12;
  if(pull>=rival){ P.tid=T.id; P.nil=amt; P.userSigned=1; T.roster.push(P.id); payroll(T); G.portal=G.portal.filter(x=>x!==pid); addNews("Portal: "+P.n+" ("+P.pos+", "+P.ovr+") is transferring to you for "+money(amt)+"."); return "Signed "+P.n+"!"; }
  return P.n+" turned it down. Try more NIL money.";
}

/* ---------- season flow ---------- */
function simDay(){
  if(G.phase==="pre") G.phase="reg";
  if(G.phase!=="reg") return false;
  const day=G.sched[G.day]; if(!day){ G.phase="ctour"; return false; }
  for(const g of day){ if(!g.done) simGame(g); }
  for(const P of Object.values(G.players)) if(P.inj>0 && P.tid && day.some(g=>g.h===P.tid||g.a===P.tid)) P.inj--;
  G.day++;
  weeklyRecruiting(); if(G.day%2===0){ G.rp=rpWeekly(); }
  if(G.day%7===0){ G.polls.push({day:G.day, top:poll()}); }
  if(G.day>=G.sched.length) G.phase="ctour";
  return true;
}
function advance(){
  if(G.phase==="pre"||G.phase==="reg"){ while(simDay()){} }
  else if(G.phase==="ctour"){ runConfTourneys(); G.phase="sel"; }
  else if(G.phase==="sel"){ selection(); G.phase="or"; }
  else if(G.phase==="or"){ playOpeningRound(); G.phase="ncaa"; }
  else if(G.phase==="ncaa"){ playRound(); if(G.ncaa.champ) G.phase="post"; }
  else if(G.phase==="post"){ offseason(); }
  else if(G.phase==="portal"){ aiPortal(); for(const T of Object.values(G.teams)) payroll(T); G.phase="pre"; addNews("Portal closed. Preseason begins."); }
  save();
}
function simWeek(){ for(let i=0;i<7;i++) if(!simDay()) break; save(); }

function addNews(s){ G.news.unshift({y:G.year,d:G.day,s}); if(G.news.length>200) G.news.length=200; }

/* ---------- save ---------- */
/* saves are gzip-compressed (CompressionStream) to stay well under the browser's storage limit */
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
function save(){
  if(!G) return;
  if(saving){ again=true; return saving; }
  saving=(async()=>{
    try{
      const json=JSON.stringify({G,SEED});
      const data= typeof CompressionStream!=="undefined" ? "gz:"+await gz(json) : json;
      localStorage.setItem(SAVE_KEY, data); G.saveErr=0; G.saveKB=Math.round(data.length/1024);
    }catch(e){ if(G) G.saveErr=1; }
    saving=null; if(again){ again=false; return save(); }
  })();
  return saving;
}
async function load(){
  try{
    let s=localStorage.getItem(SAVE_KEY); if(!s) return false;
    if(s.startsWith("gz:")) s=await gunz(s.slice(3));
    const o=JSON.parse(s); G=o.G; SEED=o.SEED; return true;
  }catch(e){ return false; }
}
function reset(){ try{ localStorage.removeItem(SAVE_KEY); }catch(e){} G=null; }

window.CBB = {get G(){return G;}, nextSpace, release, newGame, load, save, reset, advance, simDay, simWeek, act, portalOffer, power, poll, confStandings, teamRating, depth, space, payroll, money, tn, marketValue, playerValue, interestRank, userRoundReached, ORDER, appeal, needAt};
})();
