/* CBB GM interface */
(function(){
"use strict";
const C=window.CBB, D=window.CBBDATA;
const $=s=>document.querySelector(s);
const app=$("#app");
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const G=()=>C.G;
let tab="home", sortKey=null, sortDir=-1, teamFilter="all", rFilter={pos:"",q:"",show:"open"}, pickConf="all", pickQ="";
const PH={pre:"Preseason",reg:"Regular season",ctour:"Conference tournaments",sel:"Selection Sunday",or:"Opening Round",ncaa:"NCAA Tournament",post:"Season over",portal:"Transfer portal"};
const ATTR=["Inside scoring","Outside shooting","Playmaking","Rebounding","Defense","Athleticism","Free throws"];

/* ---------- helpers ---------- */
function lum(hex){ const h=hex.replace("#",""); const r=parseInt(h.substr(0,2),16),g=parseInt(h.substr(2,2),16),b=parseInt(h.substr(4,2),16); return (0.299*r+0.587*g+0.114*b)/255; }
function tcol(T){ let c=T.c1||"#333"; if(lum(c)>0.85) c=T.c2&&lum(T.c2)<0.85?T.c2:"#333"; return c; }
function chip(id){ const T=G().teams[id]; if(!T) return ""; return `<span class="chip" style="background:${tcol(T)}">${esc(T.ab)}</span>`; }
function tlink(id){ const T=G().teams[id]; if(!T) return "?"; return `<button class="lnk" data-team="${id}">${esc(T.sh)}</button>`; }
function plink(P){ return `<button class="lnk" data-player="${P.id}">${esc(P.n)}</button>`; }
function ovrc(v){ const c=v>=85?"#D71920":v>=75?"#0E0E0E":v>=65?"#3B3D42":v>=55?"#66696F":"#8A8D91"; return `<span class="ovr" style="background:${c}">${v}</span>`; }
function ht(h){ return Math.floor(h/12)+"-"+(h%12); }
function rec(T){ return T.rec.w+"-"+T.rec.l; }
function rank(id){ const p=G().polls; if(!p.length) return ""; const i=p[p.length-1].top.indexOf(id); return i>=0?"#"+(i+1)+" ":""; }
function toast(s){ document.querySelectorAll(".toast2").forEach(x=>x.remove()); const t=document.createElement("div"); t.className="toast2"; t.textContent=s; document.body.appendChild(t); setTimeout(()=>t.remove(),3200); }
function pg(P,k){ const s=P.st; return s.gp? (s[k]/s.gp).toFixed(1):"-"; }
function pct(m,a){ return a? (m/a*100).toFixed(1):"-"; }

/* jersey: school colors and number only, no logos or wordmarks */
function jersey(T, num, away){
  const body= away? tcol(T) : "#FFFFFF";
  const trim= away? (T.c2&&T.c2.toLowerCase()!==tcol(T).toLowerCase()?T.c2:"#FFFFFF") : tcol(T);
  const numc= away? "#FFFFFF" : tcol(T);
  return `<svg viewBox="0 0 120 140" width="110" height="128" role="img" aria-label="${away?"Road":"Home"} jersey number ${esc(num)}">
  <path d="M30 6 L48 6 Q60 22 72 6 L90 6 L92 30 Q100 40 108 42 L104 134 L16 134 L12 42 Q20 40 28 30 Z" fill="${body}" stroke="${trim}" stroke-width="5"/>
  <path d="M48 6 Q60 22 72 6" fill="none" stroke="${trim}" stroke-width="7"/>
  <rect x="16" y="124" width="88" height="6" fill="${trim}"/>
  <text x="60" y="96" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-style="italic" font-weight="800" font-size="52" fill="${numc}" stroke="${trim}" stroke-width="1.5">${esc(num)}</text></svg>`;
}

/* ---------- start ---------- */
async function boot(){
  if(await C.load()) render(); else pickScreen();
}
function pickScreen(){
  const confs=Object.entries(D.confs).sort((a,b)=>D.cstr[b[0]]-D.cstr[a[0]]);
  let list=D.teams.slice().sort((a,b)=>b.pres-a.pres);
  if(pickConf!=="all") list=list.filter(t=>t.conf===pickConf);
  if(pickQ) list=list.filter(t=>(t.loc+" "+t.nick+" "+t.sh).toLowerCase().includes(pickQ.toLowerCase()));
  app.innerHTML=`<div class="kick">Gar's Front Office</div><h1>CBB GM</h1>
  <p class="muted" style="max-width:760px;font-size:17px">Pick any of the 365 Division I programs. Rosters, coaches and 2026-27 stats are real (ESPN, pulled ${D.pulled}). Recruit the real 2027 class, spend your NIL budget, work the transfer portal and chase a title in the new 76-team NCAA Tournament.</p>
  <div class="row" style="margin:14px 0">
    <select id="pc" aria-label="Conference"><option value="all">All conferences</option>${confs.map(([k,v])=>`<option value="${k}" ${k===pickConf?"selected":""}>${esc(v)}</option>`).join("")}</select>
    <input id="pq" placeholder="Search schools" value="${esc(pickQ)}" aria-label="Search schools">
    <span class="muted small">${list.length} teams</span>
  </div>
  <div class="pick">${list.map(t=>`<button class="tcard" data-start="${t.id}">
    <span class="chip" style="background:${tcolD(t)};font-size:15px;padding:6px 8px">${esc(t.ab)}</span>
    <span><span class="nm">${esc(t.sh)}</span><br><span class="small muted">${esc(D.confs[t.conf])} · ${t.w}-${t.l} now · NIL ${C.money(t.nil)}${t.nilsrc==="est."?" est.":""} · Prestige ${t.pres}</span></span></button>`).join("")}</div>
  <div class="flag" style="margin-top:20px">About the data: NIL budgets come from CBS Sports' Oct 2026 spending tiers where a school was tiered, and are estimates everywhere else (marked "est."). Player ratings are Gar's Front Office ratings built from 2026-27 box scores and level of competition. Recruits are ESPN's 2027 top 100 with our own ratings. Prestige, facilities and coach ratings are our estimates.</div>`;
  $("#pc").onchange=e=>{pickConf=e.target.value;pickScreen();};
  $("#pq").oninput=e=>{pickQ=e.target.value; const pos=e.target.selectionStart; pickScreen(); const q=$("#pq"); q.focus(); q.setSelectionRange(pos,pos);};
  app.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>{ const t=D.teams.find(x=>x.id===b.dataset.start); if(confirm("Take over "+t.loc+" "+t.nick+"?")){ C.newGame(t.id); tab="home"; render(); }});
}
function tcolD(t){ let c=t.c1; if(lum(c)>0.85) c=t.c2&&lum(t.c2)<0.85?t.c2:"#333"; return c; }

/* ---------- main ---------- */
function advLabel(){
  const g=G();
  return {pre:"Sim to end of season",reg:"Sim to end of season",ctour:"Play conference tournaments",sel:"Selection Sunday",or:"Play Opening Round",ncaa:(g.ncaa&&g.ncaa.rounds.length<6?"Play "+["Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","Title game"][g.ncaa.rounds.length]:"Next"),post:"Start offseason",portal:"Close portal, start season"}[g.phase];
}
function render(){
  const g=G(); const U=g.teams[g.user];
  const tabs=[["home","Home"],["roster","Roster"],["sched","Schedule"],["rank","Rankings"],["conf","Conference"],["recruit","Recruiting"],["portal","Portal"],["nil","NIL"],["bracket","Bracket"],["teams","Teams"],["hist","History"]];
  app.innerHTML=`<div class="bar">
    <span class="chip" style="background:${tcol(U)};font-size:16px;padding:6px 8px">${esc(U.ab)}</span>
    <span class="tm">${esc(rank(U.id))}${esc(U.sh)}</span><span class="rec">${rec(U)} (${U.rec.cw}-${U.rec.cl} ${esc(D.confs[U.conf])})</span>
    <span class="ph">${g.year-1}-${String(g.year).slice(2)} · ${PH[g.phase]}${g.phase==="reg"?" · day "+g.day+"/"+g.sched.length:""}</span><span class="sp"></span>
    ${g.phase==="pre"||g.phase==="reg"?`<button class="b sm" id="sd">Sim day</button><button class="b sm" id="sw">Sim week</button>`:""}
    <button class="b red sm" id="adv">${esc(advLabel())}</button></div>
  <nav class="tabs" role="tablist">${tabs.map(([k,v])=>`<button class="tab" role="tab" aria-selected="${tab===k}" data-tab="${k}">${v}</button>`).join("")}</nav>
  <div id="view"></div>`;
  app.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab; sortKey=null; render();});
  const busy=fn=>async()=>{ document.body.style.cursor="wait"; await new Promise(r=>setTimeout(r,20)); fn(); document.body.style.cursor=""; render(); };
  if($("#sd")) $("#sd").onclick=busy(()=>{C.simDay(); C.save();});
  if($("#sw")) $("#sw").onclick=busy(()=>C.simWeek());
  $("#adv").onclick=busy(()=>{ const was=g.phase; C.advance(); if(was==="sel"||was==="or"||was==="ncaa") tab="bracket"; if(was==="post") tab="portal"; });
  ({home,roster,sched,rank:rankings,conf,recruit,portal,nil,bracket,teams,hist})[tab]();
  wire();
}
function wire(){
  app.querySelectorAll("[data-team]").forEach(b=>b.onclick=()=>teamModal(b.dataset.team));
  app.querySelectorAll("[data-player]").forEach(b=>b.onclick=()=>playerModal(b.dataset.player));
}
const V=()=>$("#view");

function home(){
  const g=G(), U=g.teams[g.user];
  const next=g.phase==="reg"||g.phase==="pre"? findNext(U.id):null;
  const last=(U.games||[]).filter(x=>x.y===g.year).slice(-5).reverse();
  const r=C.teamRating(U);
  V().innerHTML=`<div class="grid g4">
   <div class="card"><div class="hd">Record</div><div class="big">${rec(U)}</div><div class="small muted">Conf ${U.rec.cw}-${U.rec.cl}</div></div>
   <div class="card"><div class="hd">Team rating</div><div class="big">${r.toFixed(1)}</div><div class="small muted">Power ${U.rec.str>0?"+":""}${U.rec.str}</div></div>
   <div class="card"><div class="hd">NIL space</div><div class="big">${C.money(Math.max(0,C.space(U)))}</div><div class="small muted">Budget ${C.money(U.nil)}${U.nilsrc==="est."?' <span class="est">EST.</span>':' <span class="est">'+esc(U.nilsrc)+'</span>'}</div></div>
   <div class="card"><div class="hd">Program</div><div class="big">${U.pres}</div><div class="small muted">Prestige · Facilities ${U.fac} · Coach ${esc(U.coach)} (${U.cs})</div></div></div>
  <div class="grid g2"><div>
   <h2>Next up</h2>${next?`<p>${next.h===U.id?"vs":"at"} ${chip(next.h===U.id?next.a:next.h)} ${tlink(next.h===U.id?next.a:next.h)} ${next.conf?'<span class="muted small">conference</span>':""}</p>`:`<p class="muted">${esc(PH[g.phase])}. Use the red button to move on.</p>`}
   <h2>Last games</h2>${last.length?`<div class="tw"><table class="t">${last.map(x=>`<tr><td>${x.us>x.them?"<b>W</b>":"L"}</td><td>${x.home>0?"vs":x.home<0?"at":"N"} ${tlink(x.o)}</td><td class="n">${x.us}-${x.them}</td><td class="muted small">${esc(x.tag)}</td></tr>`).join("")}</table></div>`:'<p class="muted">No games yet.</p>'}
   <h2>Top players</h2><div class="tw"><table class="t">${C.depth(U).slice(0,5).map(P=>`<tr><td>${ovrc(P.ovr)}</td><td>${plink(P)}</td><td>${P.pos}</td><td>${P.cls}</td><td class="n">${pg(P,"pts")} ppg</td></tr>`).join("")}</table></div>
  </div><div><h2>News</h2><ul class="news">${g.news.slice(0,18).map(n=>`<li>${esc(n.s)}</li>`).join("")}</ul>
   ${g.saveErr?'<div class="flag">Your browser would not save the game. It will reset if you leave.</div>':""}
   <p class="small muted" style="margin-top:14px"><button class="b sm" id="newg">New game</button> Saved in this browser${g.saveKB?" ("+g.saveKB+" KB)":""}.</p></div></div>`;
  $("#newg").onclick=()=>{ if(confirm("Start over? This deletes your save.")){ C.reset(); pickScreen(); } };
}
function findNext(id){ const g=G(); for(let d=g.day; d<g.sched.length; d++){ const x=g.sched[d].find(q=>q.h===id||q.a===id); if(x) return x; } return null; }

function sortable(rows, cols, keyfn){
  if(sortKey!=null){ rows.sort((a,b)=>{ const x=keyfn(a,sortKey), y=keyfn(b,sortKey); return (x>y?1:x<y?-1:0)*sortDir; }); }
  return `<div class="tw"><table class="t"><thead><tr>${cols.map((c,i)=>`<th class="${c[2]||""}" data-sort="${i}">${c[0]}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td class="${c[2]||""}">${c[1](r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function wireSort(fn){ V().querySelectorAll("[data-sort]").forEach(th=>th.onclick=()=>{ const k=+th.dataset.sort; if(sortKey===k) sortDir*=-1; else {sortKey=k; sortDir=-1;} fn(); wire(); }); }

function rosterTable(T, mine){
  const ps=C.depth(T);
  const cols=[["OVR",P=>ovrc(P.ovr),""],["Player",P=>plink(P)+(P.inj?' <span class="est">INJ '+P.inj+'</span>':""),""],["#",P=>esc(P.j),"n"],["Pos",P=>P.pos,""],["Cl",P=>P.cls,""],["Ht",P=>ht(P.h),"n"],["POT",P=>mine||P.cls!=="FR"?P.pot:"?","n"],["GP",P=>P.st.gp,"n"],["MIN",P=>pg(P,"min"),"n"],["PTS",P=>pg(P,"pts"),"n"],["REB",P=>pg(P,"reb"),"n"],["AST",P=>pg(P,"ast"),"n"],["FG%",P=>pct(P.st.fgm,P.st.fga),"n"],["3P%",P=>pct(P.st.tpm,P.st.tpa),"n"],["NIL",P=>C.money(P.nil||0),"n"]];
  if(mine) cols.push(["",P=>`<button class="b sm" data-rel="${P.id}">Release</button>`,""]);
  const kf=(P,k)=>[P.ovr,P.n,+P.j,P.pos,P.cls,P.h,P.pot,P.st.gp,P.st.min/(P.st.gp||1),P.st.pts/(P.st.gp||1),P.st.reb/(P.st.gp||1),P.st.ast/(P.st.gp||1),P.st.fgm/(P.st.fga||1),P.st.tpm/(P.st.tpa||1),P.nil][k];
  return sortable(ps, cols, kf);
}
function roster(){
  const g=G(), U=g.teams[g.user];
  const draw=()=>{ V().innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="flex:1">${esc(U.loc)} ${esc(U.nick)} roster</h2><div class="row">${jersey(U,"1",false)}${jersey(U,"1",true)}</div></div>
   <p class="small muted">Depth chart is by rating: the top 10 play (34, 32, 30, 29, 27, 20, 14, 8, 4, 2 minutes). Click a name for ratings and stats. Coach: ${esc(U.coach)}. Rosters max out at 15, so releasing a player opens a spot for a recruit or transfer.</p>${rosterTable(U,true)}`; wireSort(draw);
   V().querySelectorAll("[data-rel]").forEach(b=>b.onclick=()=>{ const P=G().players[b.dataset.rel]; if(!confirm("Release "+P.n+"? This can't be undone.")) return; toast(C.release(P.id)); C.save(); render(); }); };
  draw();
}
function sched(){
  const g=G(), U=g.teams[g.user];
  const rows=[]; g.sched.forEach((day,d)=>{ const x=day.find(q=>q.h===U.id||q.a===U.id); if(x) rows.push([d,x]); });
  V().innerHTML=`<h2>${g.year-1}-${String(g.year).slice(2)} schedule</h2><div class="tw"><table class="t"><thead><tr><th>Day</th><th>Opponent</th><th></th><th class="n">Result</th></tr></thead><tbody>${rows.map(([d,x])=>{ const home=x.h===U.id, o=home?x.a:x.h; const us=home?x.hs:x.as, th=home?x.as:x.hs;
    return `<tr><td class="n">${d+1}</td><td>${home?"vs":"at"} ${chip(o)} ${rank(o)}${tlink(o)} <span class="muted small">${G().teams[o].rec.w}-${G().teams[o].rec.l}</span></td><td class="small muted">${x.conf?"Conf":""}</td><td class="n">${x.done?(us>th?"<b>W</b> ":"L ")+us+"-"+th:""}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function rankings(){
  const g=G(); const top=C.poll(); const R=C.power();
  const net=Object.keys(g.teams).sort((a,b)=>R[b]-R[a]).slice(0,75);
  V().innerHTML=`<div class="grid g2"><div><h2>GFO Top 25</h2><div class="tw"><table class="t">${top.map((id,i)=>`<tr><td class="n"><b>${i+1}</b></td><td>${chip(id)} ${tlink(id)}</td><td class="n">${rec(g.teams[id])}</td><td class="small muted">${esc(D.confs[g.teams[id].conf])}</td></tr>`).join("")}</table></div></div>
  <div><h2>Power ratings (NET style)</h2><p class="small muted">Margin of victory adjusted for opponent and site. This is what the selection committee uses here.</p><div class="tw" style="max-height:640px"><table class="t">${net.map((id,i)=>`<tr><td class="n">${i+1}</td><td>${chip(id)} ${tlink(id)}</td><td class="n">${rec(g.teams[id])}</td><td class="n">${R[id]>0?"+":""}${R[id].toFixed(1)}</td></tr>`).join("")}</table></div></div></div>`;
}
let confSel=null;
function conf(){
  const g=G(); confSel=confSel||g.teams[g.user].conf;
  const L=C.confStandings(confSel);
  const ct=g.ctour&&g.ctour[confSel];
  V().innerHTML=`<div class="row"><h2 style="flex:1">${esc(D.confs[confSel])}</h2><select id="cs" aria-label="Conference">${Object.entries(D.confs).map(([k,v])=>`<option value="${k}" ${k===confSel?"selected":""}>${esc(v)}</option>`).join("")}</select></div>
  ${ct?`<p><b>Tournament champion:</b> ${chip(ct.champ)} ${tlink(ct.champ)} (automatic bid)</p>`:""}
  <div class="tw"><table class="t"><thead><tr><th>#</th><th>Team</th><th class="n">Conf</th><th class="n">Overall</th><th class="n">PPG</th><th class="n">Opp</th><th>Coach</th><th class="n">NIL</th></tr></thead><tbody>${L.map((T,i)=>{ const gp=Math.max(1,T.rec.w+T.rec.l); return `<tr><td class="n">${i+1}</td><td>${chip(T.id)} ${tlink(T.id)}</td><td class="n">${T.rec.cw}-${T.rec.cl}</td><td class="n">${rec(T)}</td><td class="n">${(T.rec.pf/gp).toFixed(1)}</td><td class="n">${(T.rec.pa/gp).toFixed(1)}</td><td>${esc(T.coach)}</td><td class="n">${C.money(T.nil)}</td></tr>`; }).join("")}</tbody></table></div>`;
  $("#cs").onchange=e=>{confSel=e.target.value; conf(); wire();};
}

/* ---------- recruiting ---------- */
function recruit(){
  const g=G(), U=g.teams[g.user];
  const closed=g.phase==="post"||g.phase==="portal";
  let list=g.recruits.slice();
  if(rFilter.show==="board") list=list.filter(r=>g.board.includes(r.id));
  else if(rFilter.show==="open") list=list.filter(r=>r.stat!=="signed");
  if(rFilter.pos) list=list.filter(r=>r.pos===rFilter.pos);
  if(rFilter.q) list=list.filter(r=>r.n.toLowerCase().includes(rFilter.q.toLowerCase()));
  list.sort((a,b)=>a.rk-b.rk);
  const shown=list.slice(0,150);
  const needs=["PG","SG","SF","PF","C"].map(p=>p+" "+C.needAt(U,p)).join(" · ");
  V().innerHTML=`<h2>${g.year} recruiting class</h2>
   <div class="grid g4"><div class="card"><div class="hd">Recruiting points</div><div class="big">${g.rp}</div><div class="small muted">Refills every 2 game days</div></div>
   <div class="card"><div class="hd">Official visits left</div><div class="big">${5-g.visits}</div></div>
   <div class="card"><div class="hd">Next year's NIL space</div><div class="big">${C.money(Math.max(0,C.nextSpace(U)))}</div><div class="small muted">Budget minus returning players and pledges. Offers are pledged when a player commits.</div></div>
   <div class="card"><div class="hd">Commits</div><div class="big">${U.commits.length}</div><div class="small muted">Open spots ${Math.max(0,15-U.roster.filter(id=>!["SR","GR"].includes(g.players[id].cls)).length-U.commits.length)} · Need: ${needs}</div></div></div>
   ${closed?'<div class="flag">Recruiting for this class is closed. The next class opens when the new season starts.</div>':""}
   <div class="row" style="margin:12px 0"><select id="rs"><option value="open">Not signed</option><option value="all">Everyone</option><option value="board">My board</option></select>
   <select id="rp"><option value="">All positions</option>${["PG","SG","SF","PF","C"].map(p=>`<option ${rFilter.pos===p?"selected":""}>${p}</option>`).join("")}</select>
   <input id="rq" placeholder="Search recruits" value="${esc(rFilter.q)}"><span class="small muted">${list.length} recruits${list.length>150?", showing 150":""}</span></div>
   <p class="small muted">Scout (10 pts) narrows the rating. Contact (15), Call (25) and Visit (60, max 5) raise interest. NIL offers count in their pitch. "Signed" players can't be flipped. Committed players can. Ratings are Gar's Front Office ratings, not ESPN's or 247Sports'.</p>
   <div class="tw"><table class="t"><thead><tr><th class="n">Rk</th><th>Recruit</th><th>Pos</th><th class="n">Ht</th><th>From</th><th class="n">GFO</th><th class="n">Ask</th><th>Status</th><th>Leaders</th><th class="n">You</th><th></th></tr></thead><tbody>
   ${shown.map(r=>{ const lead=C.interestRank(r).slice(0,3); const mine=r.interest[g.user]||0; const rng=r.scouted>=2||r.rk<=100? r.ovr : r.scouted? (r.ovr-3)+"-"+(r.ovr+3) : (r.ovr-6)+"-"+(r.ovr+6);
     return `<tr><td class="n">${r.rk}</td><td><b>${esc(r.n)}</b>${r.real?' <span class="est">REAL</span>':""}</td><td>${r.pos}</td><td class="n">${ht(r.h)}</td><td>${esc(r.st)}</td><td class="n">${rng}</td><td class="n">${C.money(r.ask)}</td>
     <td>${r.stat==="open"?"Open":(r.stat==="signed"?"Signed ":"Committed ")+chip(r.commit)}</td>
     <td class="small">${lead.map(([t,v])=>`${chip(t)}`).join(" ")}</td><td class="n">${mine?mine.toFixed(0):""}${r.offer?" · "+C.money(r.offer):""}</td>
     <td>${closed||r.stat==="signed"||r.commit===g.user?"":`<button class="b sm" data-ra="scout" data-r="${r.id}">Scout</button> <button class="b sm" data-ra="contact" data-r="${r.id}">Contact</button> <button class="b sm" data-ra="call" data-r="${r.id}">Call</button> <button class="b sm" data-ra="visit" data-r="${r.id}">Visit</button> <button class="b sm red" data-ra="offer" data-r="${r.id}">NIL</button>`}</td></tr>`; }).join("")}</tbody></table></div>`;
  $("#rs").value=rFilter.show;
  $("#rs").onchange=e=>{rFilter.show=e.target.value; recruit(); wire();};
  $("#rp").onchange=e=>{rFilter.pos=e.target.value; recruit(); wire();};
  $("#rq").onchange=e=>{rFilter.q=e.target.value; recruit(); wire();};
  V().querySelectorAll("[data-ra]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.ra, id=b.dataset.r; let msg;
    if(k==="offer"){ const r=g.recruits.find(x=>x.id===id); const v=prompt("NIL offer for "+r.n+" in $ millions (he is asking about "+r.ask.toFixed(2)+"). Enter 0 to pull it.", r.offer||r.ask.toFixed(2)); if(v===null) return; msg=C.act(id,"offer",parseFloat(v)); }
    else msg=C.act(id,k);
    C.save(); toast(msg); render();
  });
}

/* ---------- portal ---------- */
function portal(){
  const g=G(), U=g.teams[g.user];
  const list=g.portal.map(id=>g.players[id]).filter(P=>P&&!P.tid).sort((a,b)=>b.ovr-a.ovr);
  V().innerHTML=`<h2>Transfer portal</h2>
  ${g.phase!=="portal"?'<p class="muted">The portal opens after the national championship. Players with low minutes or low NIL pay are the most likely to leave.</p>':`<p>Roster ${U.roster.length}/15 · NIL space ${C.money(Math.max(0,C.space(U)))}. Make an offer: a player takes it if your NIL money, prestige and playing time beat his other options. Closing the portal lets every other team sign who is left.</p>`}
  <div class="tw"><table class="t"><thead><tr><th>OVR</th><th>Player</th><th>Pos</th><th>Cl</th><th>From</th><th class="n">PPG</th><th class="n">Ask</th><th></th></tr></thead><tbody>${list.slice(0,200).map(P=>`<tr><td>${ovrc(P.ovr)}</td><td>${plink(P)}</td><td>${P.pos}</td><td>${P.cls}</td><td>${chip(P.from)} ${tlink(P.from)}</td><td class="n">${P.car.length?(P.car[P.car.length-1].pts/Math.max(1,P.car[P.car.length-1].gp)).toFixed(1):"-"}</td><td class="n">${C.money(P.ask||0)}</td><td>${g.phase==="portal"?`<button class="b sm red" data-po="${P.id}">Offer</button>`:""}</td></tr>`).join("")||'<tr><td colspan="8" class="muted">Nobody in the portal right now.</td></tr>'}</tbody></table></div>`;
  V().querySelectorAll("[data-po]").forEach(b=>b.onclick=()=>{ const P=g.players[b.dataset.po]; const v=prompt("NIL offer for "+P.n+" in $ millions (asking about "+(P.ask||0).toFixed(2)+")", (P.ask||0).toFixed(2)); if(v===null) return; toast(C.portalOffer(P.id, parseFloat(v))); C.save(); render(); });
}

/* ---------- NIL ---------- */
function nil(){
  const g=G(), U=g.teams[g.user];
  const ps=C.depth(U).sort((a,b)=>(b.nil||0)-(a.nil||0));
  const top=Object.values(g.teams).sort((a,b)=>b.nil-a.nil).slice(0,40);
  V().innerHTML=`<div class="grid g2"><div><h2>Your NIL payroll</h2>
   <p>Budget ${C.money(U.nil)} ${U.nilsrc==="est."?'<span class="est">EST.</span>':'<span class="est">'+esc(U.nilsrc)+'</span>'} · Payroll ${C.money(C.payroll(U))} · Pledged to recruits ${C.money(U.pledged||0)} · Space <b>${C.money(Math.max(0,C.space(U)))}</b></p>
   <p class="small muted">Underpaid players are more likely to enter the portal. Give a raise to keep someone; "Keep" also tells him he's in your plans.</p>
   <div class="tw"><table class="t"><thead><tr><th>OVR</th><th>Player</th><th>Cl</th><th class="n">NIL</th><th class="n">Value</th><th></th></tr></thead><tbody>${ps.map(P=>`<tr><td>${ovrc(P.ovr)}</td><td>${plink(P)}</td><td>${P.cls}</td><td class="n">${C.money(P.nil||0)}</td><td class="n">${C.money(C.playerValue(P))}</td><td><button class="b sm" data-raise="${P.id}">Pay</button> <button class="b sm" data-keep="${P.id}">${P.keep?"Kept":"Keep"}</button></td></tr>`).join("")}</tbody></table></div></div>
   <div><h2>Biggest budgets</h2><p class="small muted">CBS Sports tiers (Oct 2026) where reported. "est." means our estimate.</p><div class="tw" style="max-height:640px"><table class="t">${top.map((T,i)=>`<tr><td class="n">${i+1}</td><td>${chip(T.id)} ${tlink(T.id)}</td><td class="n">${C.money(T.nil)}</td><td class="small muted">${esc(T.nilsrc)}</td></tr>`).join("")}</table></div></div></div>`;
  V().querySelectorAll("[data-raise]").forEach(b=>b.onclick=()=>{ const P=g.players[b.dataset.raise]; const v=prompt("New NIL pay for "+P.n+" ($M). Now "+(P.nil||0).toFixed(2)+", value about "+C.playerValue(P).toFixed(2), (P.nil||0).toFixed(2)); if(v===null) return; const n=Math.max(0,parseFloat(v)||0); if(n-(P.nil||0)>C.space(U)+1e-6){ toast("Not enough NIL space."); return; } P.nil=n; C.payroll(U); C.save(); render(); });
  V().querySelectorAll("[data-keep]").forEach(b=>b.onclick=()=>{ const P=g.players[b.dataset.keep]; P.keep=P.keep?0:1; C.save(); render(); });
}

/* ---------- bracket ---------- */
function bracket(){
  const g=G(), N=g.ncaa;
  if(!N){ V().innerHTML=`<h2>NCAA Tournament</h2><p>76 teams starting in 2027: every conference champion plus at-large picks. The 12 lowest-seeded automatic qualifiers and the 12 lowest-seeded at-large teams play 12 Opening Round games. The 12 winners join the 52 other teams in the 64-team bracket.</p><p class="muted">The field is picked on Selection Sunday, after the conference tournaments.</p>${g.history.length?'<p>Last champion: '+tlink(g.history[g.history.length-1].champ)+'</p>':""}`; return; }
  const res={}; N.rounds.forEach((rd,k)=>rd.games.forEach(x=>{ res[k+"|"+x.a+"|"+x.b]=x; }));
  const game=(k,a,b)=>{ const x=res[k+"|"+a+"|"+b]; const row=(t,s,w)=>`<div class="${x?(w?"w":"l"):""}"><span class="sd">${N.seedOf[t]||""}</span>${chip(t)} ${tlink(t)}<span class="sc">${x?s:""}</span></div>`;
    return `<div class="bg">${row(a,x&&x.as,x&&x.as>x.bs)}${row(b,x&&x.bs,x&&x.bs>x.as)}</div>`; };
  const regionHTML=ri=>{ if(!N.r64) return N.regions[ri].map((sl,line)=>sl?`<div class="small">${line}: ${sl.t?tlink(sl.t):"Opening Round: "+tlink(sl.or.h)+" / "+tlink(sl.or.a)}</div>`:"").join("");
    let out=`<div class="small muted hd">Round of 64</div>`; const e=N.r64[ri]; for(let i=0;i<16;i+=2) out+=game(0,e[i],e[i+1]);
    for(let k=1;k<4;k++){ if(!N.rounds[k-1]) break; const w=N.rounds[k-1].win[ri]; out+=`<div class="small muted hd">${["","Round of 32","Sweet 16","Elite Eight"][k]}</div>`; for(let i=0;i<w.length;i+=2) out+=game(k,w[i],w[i+1]); }
    if(N.rounds[3]) out+=`<div class="small"><b>Region champion:</b> ${tlink(N.rounds[3].win[ri][0])}</div>`; return out; };
  const ff=N.rounds[4]? N.rounds[4].games.map(x=>game(4,x.a,x.b)).join(""):"";
  const fin=N.rounds[5]? N.rounds[5].games.map(x=>game(5,x.a,x.b)).join(""):"";
  V().innerHTML=`<div class="row"><h2 style="flex:1">${g.year} NCAA Tournament</h2><button class="b red sm" id="shareB">Download bracket graphic</button></div>
   ${N.champ?`<p class="big">${chip(N.champ)} ${esc(G().teams[N.champ].sh)} national champions</p>`:""}
   <h3>Opening Round</h3><div class="grid g4">${N.orGames.map(x=>{ const r={as:x.hs,bs:x.as}; return `<div class="bg"><div class="${x.w?(x.w===x.h?"w":"l"):""}"><span class="sd">${N.seedOf[x.h]}</span>${chip(x.h)} ${tlink(x.h)}<span class="sc">${x.w?x.hs:""}</span></div><div class="${x.w?(x.w===x.a?"w":"l"):""}"><span class="sd">${N.seedOf[x.a]}</span>${chip(x.a)} ${tlink(x.a)}<span class="sc">${x.w?x.as:""}</span></div><div class="small muted">${x.kind==="AQ"?"Automatic qualifiers":"At-large"} · for a ${N.seedOf[x.h]} seed</div></div>`; }).join("")}</div>
   ${ff||fin?`<h3>Final Four</h3><div class="grid g3"><div>${ff}</div><div>${fin}</div></div>`:""}
   <div class="brk">${N.names.map((nm,ri)=>`<div><h3>${nm}</h3>${regionHTML(ri)}</div>`).join("")}</div>
   <p class="small muted">The NCAA has not said exactly which seed lines Opening Round winners fill. Here, at-large winners fill spots on the 11 and 12 lines and automatic-qualifier winners fill the 15 and 16 lines.</p>`;
  $("#shareB").onclick=()=>shareBracket();
}

/* bracket share graphic, 1600x1000, brand black and red */
function shareBracket(){
  const g=G(), N=g.ncaa; const W=1600,H=1050;
  const c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d");
  const font=(w,s)=>`italic ${w} ${s}px "GFO Cond","Barlow Condensed","Arial Narrow",sans-serif`;
  x.fillStyle="#0E0E0E"; x.fillRect(0,0,W,H);
  x.fillStyle="#D71920"; x.fillRect(0,96,W,6);
  x.fillStyle="#fff"; x.font=font(800,58); x.textBaseline="middle"; x.fillText((g.year)+" NCAA TOURNAMENT",40,52);
  x.font=font(700,26); x.fillStyle="#8A8D91"; x.textAlign="right"; x.fillText("CBB GM · GAR'S FRONT OFFICE",W-40,52); x.textAlign="left";
  const team=id=>G().teams[id];
  const box=(id,X,Y,w,win,score)=>{ const T=team(id); if(!T) return; x.fillStyle=win?"#1E1E21":"#151517"; x.fillRect(X,Y,w,26); x.fillStyle=tcol(T); x.fillRect(X,Y,6,26);
    x.fillStyle=win?"#fff":"#9A9DA2"; const label=(N.seedOf[id]||"")+" "+T.sh.toUpperCase(); let fs=19; x.font=font(win?800:600,fs); while(x.measureText(label).width>w-46&&fs>12){ fs--; x.font=font(win?800:600,fs); } x.fillText(label,X+10,Y+14);
    if(score!=null){ x.textAlign="right"; x.font="600 14px 'IBM Plex Mono',monospace"; x.fillText(score,X+w-6,Y+14); x.textAlign="left"; } };
  const colW=140, regH=404;
  const res={}; N.rounds.forEach((rd,k)=>rd.games.forEach(q=>{res[k+"|"+q.a+"|"+q.b]=q;}));
  N.names.forEach((nm,ri)=>{
    const left=ri<2, top=ri%2===0;
    const ox=left?30:W-30-colW, oy=top?146:612, dir=left?1:-1;
    x.fillStyle="#D71920"; x.font=font(800,22); x.textAlign=left?"left":"right"; x.fillText(nm.toUpperCase(), left?ox:ox+colW, oy-18); x.textAlign="left";
    if(!N.r64) return;
    let ent=N.r64[ri];
    for(let k=0;k<4;k++){
      const n=ent.length, X=ox+dir*k*(colW+12), gap=regH/(n/2);
      for(let i=0;i<n;i+=2){
        const a=ent[i], b=ent[i+1]; const q=res[k+"|"+a+"|"+b];
        const Y=oy+(i/2+0.5)*gap-26;
        box(a,X,Y,colW,q&&q.as>q.bs,q?q.as:null); box(b,X,Y+26,colW,q&&q.bs>q.as,q?q.bs:null);
      }
      if(!N.rounds[k]) break; ent=N.rounds[k].win[ri];
    }
  });
  // center: Final Four and champion
  const cx=W/2; x.textAlign="center"; x.fillStyle="#fff"; x.font=font(800,30); x.fillText("FINAL FOUR",cx,440);
  x.textAlign="left";
  if(N.rounds[4]) N.rounds[4].games.forEach((q,i)=>{ box(q.a,cx-155,470+i*70,150,q.as>q.bs,q.as); box(q.b,cx-155,496+i*70,150,q.bs>q.as,q.bs); });
  if(N.rounds[5]){ const q=N.rounds[5].games[0]; box(q.a,cx+5,505,150,q.as>q.bs,q.as); box(q.b,cx+5,531,150,q.bs>q.as,q.bs); }
  x.textAlign="center";
  if(N.champ){ const T=team(N.champ); x.fillStyle=tcol(T); x.fillRect(cx-210,630,420,90); x.fillStyle="#fff"; x.font=font(700,22); x.fillText("NATIONAL CHAMPION",cx,654); x.font=font(800,46); x.fillText(T.sh.toUpperCase(),cx,694); }
  x.fillStyle="#8A8D91"; x.font="500 15px 'IBM Plex Mono',monospace"; x.fillText("76-team field · simulated in CBB GM · zachigarland.github.io/gsr-draft-lab/cbb-gm",cx,H-16);
  const a=document.createElement("a"); a.download="cbb-gm-bracket-"+g.year+".png"; a.href=c.toDataURL("image/png"); a.click();
}

/* ---------- teams ---------- */
function teams(){
  const g=G();
  let L=Object.values(g.teams); if(teamFilter!=="all") L=L.filter(t=>t.conf===teamFilter);
  const draw=()=>{ V().innerHTML=`<div class="row"><h2 style="flex:1">All 365 teams</h2><select id="tf"><option value="all">All conferences</option>${Object.entries(D.confs).map(([k,v])=>`<option value="${k}" ${k===teamFilter?"selected":""}>${esc(v)}</option>`).join("")}</select></div>
   ${sortable(L.slice(),[["Team",T=>chip(T.id)+" "+tlink(T.id),""],["Conf",T=>esc(D.confs[T.conf]),""],["Rec",T=>rec(T),"n"],["Rating",T=>C.teamRating(T).toFixed(1),"n"],["NIL",T=>C.money(T.nil)+(T.nilsrc==="est."?'<span class="est">EST</span>':""),"n"],["Prestige",T=>T.pres,"n"],["Facilities",T=>T.fac,"n"],["Coach",T=>esc(T.coach),""],["Titles",T=>T.titles||"","n"]],
     (T,k)=>[T.sh,T.conf,T.rec.w,C.teamRating(T),T.nil,T.pres,T.fac,T.coach,T.titles][k])}`;
   $("#tf").onchange=e=>{teamFilter=e.target.value; teams(); wire();}; wireSort(draw); };
  draw();
}
function hist(){
  const g=G();
  V().innerHTML=`<h2>Your seasons</h2>${g.history.length?`<div class="tw"><table class="t"><thead><tr><th>Season</th><th>Team</th><th class="n">Record</th><th class="n">Conf</th><th>NCAA</th><th>Champion</th></tr></thead><tbody>${g.history.slice().reverse().map(h=>`<tr><td>${h.y-1}-${String(h.y).slice(2)}</td><td>${tlink(h.team)}</td><td class="n">${h.w}-${h.l}</td><td class="n">${h.cw}-${h.cl}${h.conf?" (tourney champ)":""}</td><td>${esc(h.ncaa)}${h.seed?" ("+h.seed+" seed)":""}</td><td>${h.champ?tlink(h.champ):""}</td></tr>`).join("")}</tbody></table></div>`:'<p class="muted">Finish a season to start your history.</p>'}
  <h2>About the data</h2><div class="small" style="max-width:820px;line-height:1.6">
  <p><b>Rosters, coaches, 2026-27 stats, team colors:</b> ESPN, pulled ${D.pulled}. All 365 Division I teams and ${D.players.length.toLocaleString()} players.</p>
  <p><b>Player ratings:</b> Gar's Front Office ratings from 2026-27 box scores (game score per 40 minutes, shrunk toward average for low-minute players), adjusted for team and conference strength. Potential is an estimate by class.</p>
  <p><b>NIL budgets:</b> CBS Sports (Matt Norlander and Isaac Trotter, Oct 2026) seven spending tiers for 82 high-major programs, set at the middle of each tier. Every other school is an estimate from its conference and results, marked "est." No school publishes its real number.</p>
  <p><b>Recruits:</b> ESPN's 2027 top 100, with their commitments and signings as of ${D.pulled}. Ratings shown are ours. The rest of each class is generated.</p>
  <p><b>Prestige, facilities, coach ratings:</b> our estimates. National title counts are hand entered through Michigan's 2026 title.</p>
  <p><b>Tournament:</b> the NCAA's 76-team format starting in 2027 (12 Opening Round games).</p></div>`;
}

/* ---------- modals ---------- */
function modal(html){ const m=document.createElement("div"); m.className="modal"; m.innerHTML=`<div class="box" role="dialog" aria-modal="true"><button class="b sm x">Close</button>${html}</div>`; m.onclick=e=>{ if(e.target===m) m.remove(); }; m.querySelector(".x").onclick=()=>m.remove(); document.body.appendChild(m);
  m.querySelectorAll("[data-team]").forEach(b=>b.onclick=()=>{m.remove(); teamModal(b.dataset.team);});
  m.querySelectorAll("[data-player]").forEach(b=>b.onclick=()=>{m.remove(); playerModal(b.dataset.player);});
  const onk=e=>{ if(e.key==="Escape"){ m.remove(); document.removeEventListener("keydown",onk);} }; document.addEventListener("keydown",onk); m.querySelector(".x").focus(); }
function teamModal(id){
  const g=G(), T=g.teams[id];
  const real=T.real;
  modal(`<div class="row"><div style="flex:1"><div class="kick">${esc(D.confs[T.conf])}</div><h1 style="margin-top:4px">${esc(T.loc)} ${esc(T.nick)}</h1>
   <p>${rec(T)} this sim season · Real 2026-27 so far: ${real.w}-${real.l} (margin ${real.mov>0?"+":""}${real.mov})</p>
   <p>Coach <b>${esc(T.coach)}</b> (${T.cs}) · NIL ${C.money(T.nil)} <span class="est">${esc(T.nilsrc)}</span> · Prestige ${T.pres} · Facilities ${T.fac} · Titles ${T.titles} · Tournament trips (sim) ${T.apps}</p>
   <p class="row"><span class="sw" style="background:${T.c1}"></span> ${esc(T.c1)} <span class="sw" style="background:${T.c2}"></span> ${esc(T.c2)}</p></div>
   <div class="row">${jersey(T,"0",false)}${jersey(T,"0",true)}</div></div>${rosterTable(T,id===g.user)}`);
}
function playerModal(id){
  const g=G(), P=g.players[id]; const T=g.teams[P.tid]||g.teams[P.from];
  const real=P.src!=null? D.players[P.src].s : null;
  const s=P.st;
  modal(`<div class="row"><div style="flex:1"><div class="kick">${T?esc(T.sh):"Free agent"} · ${P.pos} · ${P.cls}</div><h1 style="margin-top:4px">${esc(P.n)}</h1>
   <p>${ovrc(P.ovr)} overall · Potential ${P.tid===g.user||P.cls!=="FR"?P.pot:"?"} · ${ht(P.h)}${P.w?", "+P.w+" lbs":""} · ${esc(P.home)} · NIL ${C.money(P.nil||0)}</p></div>${T?jersey(T,P.j||"0",false):""}</div>
   <div class="grid g2"><div><h3>Ratings</h3>${P.a.map((v,i)=>`<div class="attr"><span>${ATTR[i]}</span><span class="meter"><i style="width:${v}%"></i></span><b>${v}</b></div>`).join("")}</div>
   <div><h3>This sim season</h3><p class="small">${s.gp} GP · ${pg(P,"min")} MIN · ${pg(P,"pts")} PTS · ${pg(P,"reb")} REB · ${pg(P,"ast")} AST · ${pg(P,"stl")} STL · ${pg(P,"blk")} BLK · FG ${pct(s.fgm,s.fga)}% · 3P ${pct(s.tpm,s.tpa)}% · FT ${pct(s.ftm,s.fta)}%</p>
   ${real?`<h3>Real 2026-27 (ESPN)</h3><p class="small">${real[0]} GP · ${real[1]} MIN · ${real[2]} PTS · ${real[3]} REB · ${real[4]} AST · ${real[5]} STL · ${real[6]} BLK · FG ${pct(real[8],real[9])}% · 3P ${pct(real[10],real[11])}% · FT ${pct(real[12],real[13])}%</p>`:""}
   ${P.car.length?`<h3>Career (sim)</h3><div class="tw"><table class="t"><tr><th>Yr</th><th>Team</th><th class="n">GP</th><th class="n">PTS</th><th class="n">REB</th><th class="n">AST</th></tr>${P.car.map(c=>`<tr><td>${c.y}</td><td>${g.teams[c.t]?esc(g.teams[c.t].sh):""}</td><td class="n">${c.gp}</td><td class="n">${c.gp?(c.pts/c.gp).toFixed(1):"-"}</td><td class="n">${c.gp?(c.reb/c.gp).toFixed(1):"-"}</td><td class="n">${c.gp?(c.ast/c.gp).toFixed(1):"-"}</td></tr>`).join("")}</table></div>`:""}</div></div>`);
}

window.CBBUI={render, pickScreen};
boot();
})();
