/* CBB GM interface */
(function(){
"use strict";
const C=window.CBB, D=window.CBBDATA;
const $=s=>document.querySelector(s);
const app=$("#app");
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const G=()=>C.G;
let tab="home", sortKey=null, sortDir=-1, teamFilter="all", rFilter={pos:"",q:"",show:"open"}, pickConf="all", pickQ="", pickCareer=false, pickDiff="medium";
const PH={pre:"Preseason",reg:"Regular season",ctour:"Conference tournaments",sel:"Selection Sunday",or:"Opening Round",ncaa:"NCAA Tournament",post:"Season over",draft:"NBA Draft",portal:"Transfer portal"};
const ATTR=C.AT;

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

/* ---------- saving: autosave, 3 slots, save files ---------- */
function download(name, text){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type:"application/octet-stream"})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); }
function pickFile(cb){ const i=document.createElement("input"); i.type="file"; i.accept=".cbbgm,.txt,.json"; i.onchange=()=>{ const f=i.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>cb(String(r.result)); r.readAsText(f); }; i.click(); }
function whenStr(t){ if(!t) return "never"; const d=new Date(t); return d.toLocaleDateString([], {month:"short", day:"numeric"})+" "+d.toLocaleTimeString([], {hour:"numeric", minute:"2-digit"}); }
const PHASE_NM={pre:"Preseason",reg:"Regular season",ctour:"Conference tournaments",sel:"Selection Sunday",ncaa:"NCAA Tournament",post:"Season over",draft:"NBA Draft",portal:"Transfer portal"};
async function fillSlots(box, inGame){
  if(!box) return; const info=await C.slotInfo();
  box.innerHTML=info.map((m,k)=>{ const n=k+1; return `<div class="row" style="align-items:center;gap:8px;margin:4px 0"><b class="small" style="width:52px">Slot ${n}</b><span class="small" style="flex:1">${m?esc(m.team)+" · "+(m.year-1)+"-"+String(m.year).slice(2)+" · "+esc(PHASE_NM[m.phase]||m.phase)+" · "+esc(m.rec)+' <span class="muted">saved '+whenStr(m.at)+"</span>":'<span class="muted">Empty</span>'}</span>${inGame?`<button class="b sm" data-ssave="${n}">Save here</button>`:""}${m?`<button class="b sm" data-sload="${n}">Load</button>`:""}</div>`; }).join("");
  box.querySelectorAll("[data-ssave]").forEach(b=>b.onclick=async()=>{ const n=b.dataset.ssave; if(info[n-1]&&!confirm("Replace what's in slot "+n+"?")) return; toast(await C.slotSave(n)); fillSlots(box, inGame); });
  box.querySelectorAll("[data-sload]").forEach(b=>b.onclick=async()=>{ const n=b.dataset.sload; if(inGame&&!confirm("Load slot "+n+"? Your current game is replaced, so save it to a slot or a file first if you want to keep it.")) return; const err=await C.slotLoad(n); if(err) return toast(err); tab="home"; render(); toast("Loaded slot "+n+"."); });
}
async function loadFile(inGame){ pickFile(async text=>{ if(inGame&&!confirm("Load this save file? Your current game is replaced.")) return; const err=await C.importSave(text); if(err) return toast(err); tab="home"; render(); toast("Save file loaded."); }); }
function saveCard(g){
  return `<div class="card" style="margin-top:14px"><div class="hd">Save</div>
   <p class="small" style="margin:4px 0 8px">The game saves itself in this browser after everything you do. <b>Last saved ${whenStr(g.savedAt)}</b>${g.saveKB?" ("+g.saveKB+" KB)":""}. Browsers can clear site data (Safari does after 7 days without a visit), so download a save file now and then. A save file also moves your game to another browser or device.</p>
   ${g.saveErr?'<div class="flag">Your browser would not save the game. Download a save file so you don\'t lose it.</div>':""}
   <div class="row" style="gap:6px;margin-bottom:6px"><button class="b sm red" id="svNow">Save now</button><button class="b sm" id="svDl">Download save file</button><button class="b sm" id="svUp">Load save file</button><button class="b sm" id="newg">New game</button></div>
   <div id="slots" class="small muted">Loading slots…</div></div>`;
}
function wireSave(){
  if($("#svNow")) $("#svNow").onclick=async()=>{ await C.save(); toast(C.G.saveErr?"Couldn't save in this browser. Download a save file.":"Saved."); render(); };
  if($("#svDl")) $("#svDl").onclick=async()=>{ const f=await C.exportSave(); if(f){ download(f.name, f.data); toast("Downloaded "+f.name+"."); } };
  if($("#svUp")) $("#svUp").onclick=()=>loadFile(true);
  fillSlots($("#slots"), true);
}
window.addEventListener("pagehide",()=>{ try{ if(C.G) C.save(); }catch(e){} });
document.addEventListener("visibilitychange",()=>{ try{ if(document.visibilityState==="hidden"&&C.G) C.save(); }catch(e){} });

/* ---------- start ---------- */
async function boot(){
  if(await C.load()) render(); else pickScreen();
}
function pickScreen(){
  const confs=Object.entries(D.confs).sort((a,b)=>D.cstr[b[0]]-D.cstr[a[0]]);
  let list=D.teams.slice().sort((a,b)=>b.pres-a.pres);
  if(pickConf!=="all") list=list.filter(t=>t.conf===pickConf);
  if(pickQ) list=list.filter(t=>(t.loc+" "+t.nick+" "+t.sh).toLowerCase().includes(pickQ.toLowerCase()));
  if(pickCareer){ const bottom=new Set(); const by={}; D.teams.forEach(t=>(by[t.conf]=by[t.conf]||[]).push(t)); Object.values(by).forEach(L=>L.sort((a,b)=>a.pres-b.pres).slice(0,3).forEach(t=>bottom.add(t.id))); list=list.filter(t=>bottom.has(t.id)); }
  app.innerHTML=`<div class="kick">Gar's Front Office</div><h1>CBB GM</h1>
  <p class="muted" style="max-width:760px;font-size:17px">Pick any of the 365 Division I programs. Rosters, coaches and 2026-27 stats are real (ESPN, pulled ${D.pulled}). Recruit the real 2027 class, spend your NIL budget, work the transfer portal and chase a title in the new 76-team NCAA Tournament.</p>
  <div class="row" style="margin:14px 0 6px;gap:6px" role="radiogroup" aria-label="Difficulty"><b class="small" style="margin-right:4px">Difficulty</b>${Object.entries(C.DIFF).map(([k,x])=>`<button class="b sm${pickDiff===k?" red":""}" role="radio" aria-checked="${pickDiff===k}" data-diff="${k}">${x.t}</button>`).join("")}</div>
  <p class="small muted" style="max-width:760px;margin:0 0 8px">${esc(C.DIFF[pickDiff].d)} Only your program changes. You can switch later on the Program tab.</p>
  <div class="card" style="margin:14px 0;max-width:760px"><div class="hd">Continue a saved game</div>
   ${C.loadErr?`<div class="flag">Your last save couldn't be opened${C.loadErr==="old"?" (it's from an older version of the game)":""}. It's still kept in this browser. <button class="b sm" id="brokenDl">Download it</button></div>`:""}
   <div id="slots" class="small muted">Loading slots…</div>
   <div class="row" style="gap:6px;margin-top:6px"><button class="b sm" id="svUp">Load save file</button></div></div>
  <div class="row" style="margin:14px 0">
    <select id="pc" aria-label="Conference"><option value="all">All conferences</option>${confs.map(([k,v])=>`<option value="${k}" ${k===pickConf?"selected":""}>${esc(v)}</option>`).join("")}</select>
    <input id="pq" placeholder="Search schools" value="${esc(pickQ)}" aria-label="Search schools">
    <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pcar" ${pickCareer?"checked":""}> Career mode (start at a bottom-3 school in its conference, like College Hoops 2K8's Career Legacy)</label>
    <span class="muted small">${list.length} team${list.length===1?"":"s"}</span>
  </div>
  <div class="pick">${list.map(t=>`<button class="tcard" data-start="${t.id}">
    <span class="chip" style="background:${tcolD(t)};font-size:15px;padding:6px 8px">${esc(t.ab)}</span>
    <span><span class="nm">${esc(t.sh)}</span><br><span class="small muted">${esc(D.confs[t.conf])} · ${t.w}-${t.l} now · NIL ${C.money(t.nil)}${t.nilsrc==="est."?" est.":""} · Prestige ${t.pres}</span></span></button>`).join("")}</div>
  <div class="flag" style="margin-top:20px">About the data: NIL budgets come from CBS Sports' Oct 2026 spending tiers where a school was tiered, and are estimates everywhere else (marked "est."). Player ratings are Gar's Front Office ratings built from 2026-27 box scores and level of competition. Recruits are ESPN's 2027 top 100 with our own ratings. Prestige, facilities and coach ratings are our estimates.</div>`;
  $("#pc").onchange=e=>{pickConf=e.target.value;pickScreen();};
  fillSlots($("#slots"), false); $("#svUp").onclick=()=>loadFile(false);
  if($("#brokenDl")) $("#brokenDl").onclick=async()=>{ const b=await C.brokenSave(); if(b) download("cbb-gm-old-save.cbbgm", b); };
  $("#pcar").onchange=e=>{pickCareer=e.target.checked;pickScreen();};
  app.querySelectorAll("[data-diff]").forEach(b=>b.onclick=()=>{ pickDiff=b.dataset.diff; pickScreen(); });
  $("#pq").oninput=e=>{pickQ=e.target.value; const pos=e.target.selectionStart; pickScreen(); const q=$("#pq"); q.focus(); q.setSelectionRange(pos,pos);};
  app.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>{ const t=D.teams.find(x=>x.id===b.dataset.start); if(confirm("Take over "+t.loc+" "+t.nick+" on "+C.DIFF[pickDiff].t+"?")){ C.newGame(t.id, pickDiff); if(pickCareer){ C.G.career=1; C.save(); } tab="home"; render(); }});
}
function tcolD(t){ let c=t.c1; if(lum(c)>0.85) c=t.c2&&lum(t.c2)<0.85?t.c2:"#333"; return c; }

/* ---------- main ---------- */
function advLabel(){
  const g=G();
  const ctr=g.ctour?Math.max(...Object.values(g.ctour).map(x=>x.rounds.length))+1:1;
  const pn=(g.phase==="or"||g.phase==="ncaa")&&C.userPostNext(); if(pn) return "Play "+pn;
  return {pre:"Sim to end of season",reg:"Sim to end of season",ctour:"Conference tournaments: round "+ctr,sel:"Selection Sunday",or:"Play Opening Round",ncaa:(g.ncaa&&g.ncaa.rounds.length<6?"Play "+["Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","Title game"][g.ncaa.rounds.length]:"Next"),post:"Run the NBA Draft",draft:"Start offseason",portal:(C.prd<C.PROUNDS-1?"End portal round "+(C.prd+1)+" of "+C.PROUNDS:"Final round, start season")}[g.phase];
}
function render(){
  const g=G(); const U=g.teams[g.user];
  const tabs=[["home","Home"],["roster","Roster"],["sched","Schedule"],["rank","Rankings"],["stats","Stats"],["conf","Conference"],["recruit","Recruiting"],["portal","Portal"],["nil","NIL"],["bracket","Bracket"],["draft","Draft"],["teams","Teams"],["program","Program"],["hist","History"]];
  app.innerHTML=`<div class="bar">
    <span class="chip" style="background:${tcol(U)};font-size:16px;padding:6px 8px">${esc(U.ab)}</span>
    <span class="tm">${esc(rank(U.id))}${esc(U.sh)}</span><span class="rec">${rec(U)} (${U.rec.cw}-${U.rec.cl} ${esc(D.confs[U.conf])})</span>
    <span class="ph">${g.year-1}-${String(g.year).slice(2)} · ${PH[g.phase]}${C.phaseDate()?" · "+fmtDate(C.phaseDate()):""}</span><span class="sp"></span>
    ${g.phase==="pre"||g.phase==="reg"?`<button class="b sm" id="sd">Sim day</button><button class="b sm" id="sw">Sim week</button>`:""}
    ${C.userHasNext()?`<button class="b sm" id="watch">Play next game live</button>`:""}<button class="b red sm" id="adv">${esc(advLabel())}</button></div>
  <nav class="tabs" role="tablist">${tabs.map(([k,v])=>`<button class="tab" role="tab" aria-selected="${tab===k}" data-tab="${k}">${v}</button>`).join("")}</nav>
  <div id="view"></div>`;
  app.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab; sortKey=null; render();});
  const busy=fn=>async()=>{ document.body.style.cursor="wait"; const ov=document.createElement("div"); ov.className="simov"; ov.textContent="Simulating"; document.body.appendChild(ov);
    await new Promise(r=>setTimeout(r,30)); try{ fn(); } finally { ov.remove(); document.body.style.cursor=""; } render(); };
  if($("#sd")) $("#sd").onclick=busy(()=>{C.simDay(); C.save();});
  if($("#sw")) $("#sw").onclick=busy(()=>C.simWeek());
  if($("#watch")) $("#watch").onclick=()=>watchNext();
  $("#adv").onclick=busy(()=>{ const was=g.phase; C.advance(); if(was==="reg"||was==="pre"||was==="ctour") tab="conf"; if(was==="sel"||was==="or"||was==="ncaa") tab="bracket"; if(was==="post") tab="draft"; if(was==="draft"||(was==="portal"&&g.phase==="portal")) tab="portal"; });
  ({home,roster,sched,rank:rankings,stats,conf,recruit,portal,nil,bracket,draft,teams,program,hist})[tab]();
  wire();
}
function fmtDate(d){ if(!d) return ""; const [y,m,dd]=d.split("-"); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m-1]+" "+(+dd)+", "+y; }
function otTag(id){ const b=(G().box||{})[id]; return b&&b.ot?(b.ot>1?" ("+b.ot+"OT)":" (OT)"):""; }
function score(id,us,them,mineFirst){ if(!id||us==null) return ""; return `<button class="lnk" data-box="${id}">${us>them?"<b>W</b> ":"L "}${us}-${them}${otTag(id)}</button>`; }
function wire(){
  app.querySelectorAll("[data-box]").forEach(b=>b.onclick=()=>boxModal(b.dataset.box));
  app.querySelectorAll("[data-team]").forEach(b=>b.onclick=()=>teamModal(b.dataset.team));
  app.querySelectorAll("[data-player]").forEach(b=>b.onclick=()=>playerModal(b.dataset.player));
}
const V=()=>$("#view");

function postCard(g){
  const us=g.user, res=C.postResult(us); if(!res) return "";
  const E=g.nit&&g.nit.field.includes(us)?g.nit:g.crown, nit=E===g.nit;
  const st=E.champ?(E.champ===us?"Champions!":res.replace(/^(NIT|Crown) /,"Out in the ")):E.rounds.length?"Still alive":"First game "+(nit?(E.seedOf[us]<=2?"in the second round (bye)":"on March 16 or 17"):"April 1 in Las Vegas");
  return `<div class="card" style="margin:12px 0"><div class="hd">${nit?"NIT":"College Basketball Crown"}</div><div class="row" style="align-items:center"><div style="flex:1"><b>No. ${E.seedOf[us]} seed</b>${nit?" in the "+esc(E.names[E.quads.findIndex(q=>q.includes(us))])+" quadrant":""}. ${esc(st)}.</div>${C.canDeclinePost()?`<button class="b sm" id="declB">Decline the bid</button>`:""}<button class="b sm" data-tab="bracket">See the bracket</button></div></div>`;
}
function home(){
  const g=G(), U=g.teams[g.user];
  if(g.job.fired){ jobScreen(true); return; }
  const next=g.phase==="reg"||g.phase==="pre"? findNext(U.id):null;
  const last=(U.games||[]).filter(x=>x.y===g.year).slice(-5).reverse();
  const r=C.teamRating(U);
  const inj=C.depth(U).filter(p=>p.inj);
  V().innerHTML=`<div class="grid g4">
   <div class="card"><div class="hd">Record</div><div class="big">${rec(U)}</div><div class="small muted">Conf ${U.rec.cw}-${U.rec.cl}</div></div>
   <div class="card"><div class="hd">Team rating</div><div class="big">${r.toFixed(1)}</div><div class="small muted">Strength ${C.em(U.id)>0?"+":""}${C.em(U.id).toFixed(1)} pts vs avg D1</div></div>
   <div class="card"><div class="hd">NIL left this season</div><div class="big">${C.money(Math.max(0,C.space(U)))}</div><div class="small muted">Budget ${C.money(C.budgetOf(U))} <span class="est">${U.nilsrc==="est."?"EST.":esc(U.nilsrc)}</span>${g.diff&&g.diff!=="medium"?` <span class="est">${esc(C.DF().t)}</span>`:""}${g.phase!=="portal"?`<br>Next season: ${C.money(Math.max(0,C.nextSpace(U)))} left for offers`:""}</div></div>
   <div class="card"><div class="hd">Job security</div><div class="big">${g.job.sec}</div><div class="meter" style="margin-top:6px"><i style="width:${g.job.sec}%"></i></div><div class="small muted" style="margin-top:4px">${esc(C.DF().t)} difficulty</div></div></div>
  ${postCard(g)}
  ${(()=>{ if(!C.moveWindow()||g.lastMove===C.nextSeason()) return ""; const inv=C.invite;
    if(inv&&inv.y===C.nextSeason()) return `<div class="card" style="margin:12px 0;border-left:4px solid #D71920"><div class="hd">Conference invite</div><div class="row" style="align-items:center"><div style="flex:1">${esc(C.cap(C.confThe(inv.c)))} invited you to join for the ${inv.y-1}-${String(inv.y).slice(2)} season, and the league covers your exit fee. The invite runs out when the transfer portal closes.</div><button class="b sm red" data-accept="${inv.c}">Accept the invite</button></div></div>`;
    const L=C.confOptions(), cur=L.find(o=>o.c===U.conf), up=L.filter(o=>o.ok&&cur&&o.str>cur.str); if(!up.length) return "";
    return `<div class="card" style="margin:12px 0"><div class="hd">Conference invite</div><div class="row" style="align-items:center"><div style="flex:1">${(()=>{ const nm=up.slice(0,3).map(o=>C.confThe(o.c)), more=up.length-3; return esc(C.cap(more>0?nm.join(", ")+" and "+more+" more":nm.length>1?nm.slice(0,-1).join(", ")+" and "+nm[nm.length-1]:nm[0])); })()} would take you for next season. You can switch on the Program tab until the portal closes.</div><button class="b sm" data-tab="program">Program tab</button></div></div>`; })()}
  ${!g.history.length&&g.phase==="pre"&&g.day===0?`<div class="card" style="margin:12px 0"><div class="hd">Getting started</div><ol class="small" style="margin:6px 0 0 18px;line-height:1.7">
    <li><b>Roster:</b> set your depth chart and game plan, or leave them on auto. A player who hasn't played yet can be redshirted to save a year.</li>
    <li><b>Recruiting:</b> scout, call and visit the class of ${g.year}, and offer NIL money. Your staff recruits for you if you leave auto-recruiting on.</li>
    <li><b>Season:</b> sim a day, a week or the whole season, or play your next game live. The Stats tab has the national leaders, team stats and the award races.</li>
    <li><b>March:</b> conference tournament round by round, then Selection Sunday and the 76-team NCAA Tournament. Miss it and you can still make the 24-team NIT or the 8-team College Basketball Crown in Las Vegas.</li>
    <li><b>Offseason:</b> NBA Draft, then the transfer portal, where every school bids NIL money at once. Spend budget points on the Program tab, where you can also switch conferences. Big moments like a top recruit or a lottery pick pay extra points right away.</li></ol></div>`:""}
  <div class="grid g2"><div>
   <h2>Athletic director goals</h2>${g.job.goals.length?`<ul class="news">${g.job.goals.map(x=>`<li>${esc(x.t)}</li>`).join("")}</ul><p class="small muted">Set against what this roster should do on this schedule.</p>`:'<p class="muted small">The AD sets this season\'s goals when the transfer portal closes and your roster is set.</p>'}
   ${g.job.last?`<p class="small muted">Last season: ${g.job.last.map(x=>(x.ok?"✓ ":"✗ ")+esc(x.t)).join(" · ")}</p>`:""}
   ${g.job.offers&&g.job.offers.length&&g.phase==="portal"?`<div class="flag">Schools interested in you: ${g.job.offers.map(t=>chip(t)+" "+tlink(t)+` <button class="b sm" data-take="${t}">Take job</button>`).join(" ")}</div>`:""}
   <h2>Next up</h2>${next?`<p>${next.neutral?"vs (N)":next.h===U.id?"vs":"at"} ${chip(next.h===U.id?next.a:next.h)} ${tlink(next.h===U.id?next.a:next.h)} ${next.conf?'<span class="muted small">conference</span>':""} <span class="muted small">${esc(fmtDate(nextDate(next)))}</span></p>`:`<p class="muted">${esc(PH[g.phase])}. Use the red button to move on.</p>`}
   <h2>Last games</h2>${last.length?`<div class="tw"><table class="t">${last.map(x=>`<tr><td>${x.us>x.them?"<b>W</b>":"L"}</td><td>${x.home>0?"vs":x.home<0?"at":"N"} ${tlink(x.o)}</td><td class="n">${score(x.id,x.us,x.them)}</td><td class="muted small">${esc(x.tag)}</td></tr>`).join("")}</table></div>`:'<p class="muted">No games yet.</p>'}
   ${inj.length?`<h2>Injuries</h2><div class="tw"><table class="t">${inj.map(P=>`<tr><td>${plink(P)}</td><td>${esc(P.injType||"")}</td><td class="n">${P.inj>=60?"Season":P.inj+" g"}</td></tr>`).join("")}</table></div>`:""}
  </div><div><h2>News</h2><ul class="news">${g.news.slice(0,18).map(n=>`<li>${esc(n.s)}</li>`).join("")}</ul>
   ${saveCard(g)}</div></div>`;
  $("#newg").onclick=()=>{ if(confirm("Start over? This deletes the autosave. Games in save slots and save files are kept.")){ C.reset(); pickScreen(); } };
  wireSave();
  V().querySelectorAll("[data-take]").forEach(b=>b.onclick=()=>{ if(confirm("Leave for "+G().teams[b.dataset.take].sh+"?")){ C.takeJob(b.dataset.take); render(); } });
  if($("#declB")) $("#declB").onclick=()=>{ if(!confirm("Decline the bid? The next team in line takes your place.")) return; const r=C.declinePost(); if(r) toast(r); render(); };
  V().querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{ tab=b.dataset.tab; sortKey=null; render(); });
  V().querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>{ if(!confirm("Join "+C.confThe(b.dataset.accept)+" for next season?")) return; toast(C.moveConf(b.dataset.accept)); render(); });
}
function jobScreen(){
  const g=G();
  V().innerHTML=`<h2>You were fired</h2><p>${esc(g.teams[g.user].sh)}'s athletic director made a change. These schools want to talk:</p>
  <div class="pick">${g.job.offers.map(id=>{ const T=g.teams[id]; return `<button class="tcard" data-take="${id}"><span class="chip" style="background:${tcol(T)}">${esc(T.ab)}</span><span><span class="nm">${esc(T.sh)}</span><br><span class="small muted">${esc(D.confs[T.conf])} · Prestige ${T.pres} · NIL ${C.money(T.nil)}</span></span></button>`; }).join("")}</div>`;
  V().querySelectorAll("[data-take]").forEach(b=>b.onclick=()=>{ C.takeJob(b.dataset.take); render(); });
}
function presRank(U){ return Object.values(G().teams).filter(t=>t.pres>U.pres).length+1; }
function rewardsSec(g){
  const R=(g.rwd||[]), yr=y=>(y-1)+"-"+String(y).slice(2);
  const byY={}; R.forEach(x=>{ byY[x.y]=(byY[x.y]||0)+x.pts; });
  return `<h2>Rewards</h2><p class="small muted">Budget points paid the moment they happen${g.diff&&g.diff!=="medium"?" ("+esc(C.DF().t)+" level: "+(g.diff==="easy"?"30% more":"20% fewer")+")":""}. Recruits count when they sign. Draft picks count for players drafted out of your program. One player can earn more than one reward.</p>
  <div class="grid g4">${C.RWD_GROUPS.map(([t,ks])=>`<div class="card"><div class="hd">${esc(t)}</div><table class="t" style="margin-top:4px"><tbody>${ks.map(k=>`<tr><td class="small">${esc(C.RWD[k][0])}</td><td class="n"><b>+${C.rwdPts(k)}</b></td></tr>`).join("")}</tbody></table></div>`).join("")}</div>
  ${R.length?`<div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>Season</th><th>Reward</th><th>Who</th><th class="n">Points</th></tr></thead><tbody>${R.slice(-12).reverse().map(x=>`<tr><td>${yr(x.y)}</td><td>${esc((C.RWD[x.k]||[x.k])[0])}</td><td class="small">${esc(x.n||"")}</td><td class="n">+${x.pts}</td></tr>`).join("")}</tbody></table></div><p class="small muted">Reward points by season: ${Object.entries(byY).sort((a,b)=>b[0]-a[0]).map(([y,p])=>yr(+y)+" "+p).join(" · ")}</p>`:'<p class="small muted">No rewards yet. Sign a top recruit, find a gem, win your league or send a player to the NBA.</p>'}`;
}
function confSec(g,U){
  const open=C.moveWindow(), moved=g.lastMove===C.nextSeason(), L=C.confOptions(), pts=(g.bud||C.budNew()).pts, inv=C.invite&&C.invite.y===C.nextSeason()?C.invite:null;
  const yr=y=>(y-1)+"-"+String(y).slice(2);
  return `<h2>Conference</h2><p class="small muted">You're in <b>${esc(C.confThe(U.conf))}</b>${C.conf0(U.id)!==U.conf?" (moved from "+esc(C.confThe(C.conf0(U.id)))+")":""}. ${open?(moved?"You already switched this offseason.":"You can switch leagues now, for the "+yr(C.nextSeason())+" season."):"You can switch leagues after the season, through the end of the transfer portal."} A league takes you if your program prestige is at least its lowest member's. The exit fee is ${C.MOVE_FEE} budget points. A richer league grows your NIL collective 30% of the way to its typical budget (if you're below it), a poorer one shrinks it a little, and your league schedule is rebuilt against your new league mates. The NIL effect is our model, not a published number.${inv?` <b>${esc(C.cap(C.confThe(inv.c)))} invited you</b> and covers the exit fee.`:""} Around the country, a power league with room adds a school in about one offseason in three.</p>
  ${(g.moves||[]).length?`<p class="small"><b>Realignment so far:</b> ${(g.moves||[]).map(m=>yr(m.y)+": "+esc(m.t?G().teams[m.t].sh:U.sh)+", "+esc(D.confs[m.from])+" to "+esc(D.confs[m.to])).join(" · ")}</p>`:""}
  <div class="tw"><table class="t"><thead><tr><th>Conference</th><th class="n">Schools</th><th class="n">Lowest prestige</th><th class="n">Typical NIL budget</th><th class="n">Your NIL budget after</th><th></th></tr></thead><tbody>${L.map(o=>`<tr${o.c===U.conf?' style="background:var(--soft,#f6f6f6)"':""}><td><b>${esc(o.name)}</b></td><td class="n">${o.n+(o.c===U.conf?1:0)}</td><td class="n">${o.bar}</td><td class="n">${C.money(o.nil)}</td><td class="n">${o.c===U.conf?C.money(C.budgetOf(U)):C.money(o.budAfter)}</td><td class="small">${inv&&inv.c===o.c&&open&&!moved?`<button class="b sm red" data-move="${o.c}" data-free="1">Accept invite · free</button>`:o.ok?(open&&!moved?`<button class="b sm${pts>=C.MOVE_FEE?" red":""}" data-move="${o.c}" ${pts>=C.MOVE_FEE?"":"disabled"}>Join · ${C.MOVE_FEE} pts</button>`:"Would take you"):esc(o.why)}</td></tr>`).join("")}</tbody></table></div>`;
}
function program(){
  const g=G(), U=g.teams[g.user]; const gr=C.grades(U);
  const names=C.PRI;
  V().innerHTML=`<h2>${esc(U.sh)} program grades</h2><p class="small muted">Recruits weigh these when they pick a school. Each recruit has two priorities, and some have a dealbreaker: if your grade there is below B-, he won't consider you. Playing time is judged per recruit by who is ahead of him at his position. Grades rank you against all 365 schools.</p>
  <div class="grid g4">${names.map((n,i)=>`<div class="card"><div class="hd">${esc(n)}</div><div class="big">${i===0?"Varies":C.letter(gr[i])}</div></div>`).join("")}</div>
  <h2>Program budget <span class="muted" style="font-size:18px">${(g.bud||C.budNew()).pts} points</span></h2><p class="small muted">The AD gives you points after each season for goals met, tournament wins and prestige, and you earn more right away for big moments (see Rewards below). Spend them on the program. Staff upgrades stay with the school if you leave. Program prestige: <b>${U.pres}</b> (No. ${presRank(U)} of 365).</p>
  <div class="grid g4">${Object.entries(C.BUD).map(([k,x])=>{ const b=g.bud||C.budNew(); const lvl=k==="fac"?"Rating "+U.fac:k==="clinic"?"Coach prestige "+(g.coachPres>0?"+":"")+Math.round(g.coachPres):k==="brand"?"Prestige "+U.pres+" · used "+(b.brandY===g.year?(b.brandN||0):0)+" of 2 this season":"Level "+b[k]; const mx=x.max(b); const c=x.cost(b);
    return `<div class="card"><div class="hd">${esc(x.t)}</div><div class="small">${esc(x.d)}</div><div class="small" style="margin:6px 0"><b>${lvl}</b></div><button class="b sm ${!mx&&b.pts>=c?"red":""}" data-bud="${k}" ${mx||b.pts<c?"disabled":""}>${mx?(k==="brand"&&U.pres<99?"Done this season":"Maxed"):"Buy · "+c+" pts"}</button></div>`; }).join("")}</div>
  ${rewardsSec(g)}
  ${confSec(g,U)}
  <h2>Difficulty</h2><div class="row" style="gap:6px">${Object.entries(C.DIFF).map(([k,x])=>`<button class="b sm${(g.diff||"medium")===k?" red":""}" data-setdiff="${k}">${x.t}</button>`).join("")}</div>
  <p class="small muted" style="max-width:820px">${esc(C.DF().d)} Only your program changes. You can switch any time, and your seasons table shows the level each season was played on.</p>
  <h2>Practice plan</h2><p class="small muted">Full practice builds more offseason growth but adds wear and tear and injury risk. Light practice does the opposite.</p>
  <div class="row">${["light","normal","full"].map(p=>`<button class="b ${g.practice===p?"red":""}" data-prac="${p}">${p}</button>`).join("")}</div>
  <h2>Trophy room</h2><div class="grid g4">
   <div class="card"><div class="hd">National titles</div><div class="big">${U.titles}</div></div>
   <div class="card"><div class="hd">Final Fours (sim)</div><div class="big">${U.ff}</div></div>
   <div class="card"><div class="hd">NCAA trips (sim)</div><div class="big">${U.apps}</div></div>
   <div class="card"><div class="hd">NBA departures (sim)</div><div class="big">${U.pros}</div></div></div>`;
  V().querySelectorAll("[data-bud]").forEach(b=>b.onclick=()=>{ toast(C.budBuy(b.dataset.bud)); render(); });
  V().querySelectorAll("[data-move]").forEach(b=>b.onclick=()=>{ const o=C.confOptions().find(x=>x.c===b.dataset.move); if(!o) return; if(!confirm("Move "+U.sh+" to "+C.confThe(o.c)+" for next season?"+(b.dataset.free?" The league covers the exit fee.":" The exit fee is "+C.MOVE_FEE+" budget points."))) return; toast(C.moveConf(o.c)); render(); });
  V().querySelectorAll("[data-setdiff]").forEach(b=>b.onclick=()=>{ toast(C.setDiff(b.dataset.setdiff)); render(); });
  V().querySelectorAll("[data-prac]").forEach(b=>b.onclick=()=>{ C.setPractice(b.dataset.prac); render(); });
}
function nextDate(x){ const g=G(); for(let d=g.day; d<g.sched.length; d++) if(g.sched[d].includes(x)) return g.dates[Math.min(d,g.dates.length-1)]; return ""; }
function findNext(id){ const g=G(); for(let d=g.day; d<g.sched.length; d++){ const x=g.sched[d].find(q=>q.h===id||q.a===id); if(x) return x; } return null; }

function sortable(rows, cols, keyfn){
  if(sortKey!=null){ rows.sort((a,b)=>{ const x=keyfn(a,sortKey), y=keyfn(b,sortKey); return (x>y?1:x<y?-1:0)*sortDir; }); }
  return `<div class="tw"><table class="t"><thead><tr>${cols.map((c,i)=>`<th class="${c[2]||""}" data-sort="${i}">${c[0]}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td class="${c[2]||""}">${c[1](r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function wireSort(fn){ V().querySelectorAll("[data-sort]").forEach(th=>th.onclick=()=>{ const k=+th.dataset.sort; if(sortKey===k) sortDir*=-1; else {sortKey=k; sortDir=-1;} fn(); wire(); }); }

function potLetter(p){ return p>=90?"A+":p>=86?"A":p>=82?"A-":p>=78?"B+":p>=74?"B":p>=70?"B-":p>=66?"C+":p>=62?"C":p>=58?"C-":"D"; }
function potCell(P,mine){ if(!mine&&P.cls==="FR") return "?"; return `<span title="Potential ${P.pot}" style="display:inline-flex;align-items:center;gap:4px"><b style="min-width:20px">${potLetter(P.pot)}</b><span class="meter" style="width:44px"><i style="width:${Math.max(0,Math.min(100,(P.pot-40)*1.7))}%;background:#0E0E0E"></i></span></span>`; }
function leaveCell(P){ const o=C.leaveOdds(P); const pc=Math.round(o.total*100); const why=[o.grad?"Graduating "+Math.round(o.grad*100)+"%":"",o.nba>0.02?"NBA Draft "+Math.round(o.nba*100)+"%":"",o.portal>0.02?"Transfer "+Math.round(o.portal*100)+"%":""].filter(Boolean).join(", ");
  return `<span title="${esc(why)}" style="display:inline-flex;align-items:center;gap:4px"><span class="meter" style="width:50px"><i style="width:${pc}%;background:${pc>=60?"#D71920":pc>=30?"#b8860b":"#2e7d32"}"></i></span><span class="small">${pc}%</span></span>`; }
function rosterTable(T, mine){
  const ps=C.depth(T);
  const rot=C.rotation(T); const mm={}; rot.forEach(x=>mm[x.p.id]=x);
  const cols=[["OVR",P=>ovrc(P.ovr),""],["+/-",P=>P.dOvr==null?"":`<span class="small" title="Rating change last offseason" style="color:${P.dOvr>0?"#2e7d32":P.dOvr<0?"#D71920":"inherit"}">${P.dOvr>0?"+":""}${P.dOvr}</span>`,"n"],["Player",P=>plink(P)+(P.inj?' <span class="est">'+esc(P.injType||"INJ")+" "+(P.inj>=60?"OUT":P.inj)+'</span>':""),""],["#",P=>esc(P.j),"n"],["Pos",P=>P.pos,""],["Archetype",P=>esc(C.archetype(P)),"small"],["Cl",P=>(P.rsUsed?"RS ":"")+P.cls+(P.rs?' <span class="est" title="Sitting out this season to keep a year of eligibility">REDSHIRT</span>':""),""],["Ht",P=>ht(P.h),"n"],["POT",P=>potCell(P,mine),""],["Dev",P=>mine||P.cls!=="FR"?C.DEV[P.dev||0]:"?",""],["Leave odds",P=>leaveCell(P),""],["Role",P=>mm[P.id]?(mm[P.id].st?"Starter":"Bench")+" "+Math.round(mm[P.id].m):"DNP","small"],["Fatigue",P=>Math.round(P.fat||0),"n"],["GP",P=>P.st.gp,"n"],["MIN",P=>pg(P,"min"),"n"],["PTS",P=>pg(P,"pts"),"n"],["REB",P=>pg(P,"reb"),"n"],["AST",P=>pg(P,"ast"),"n"],["FG%",P=>pct(P.st.fgm,P.st.fga),"n"],["3P%",P=>pct(P.st.tpm,P.st.tpa),"n"],["NIL",P=>C.money(P.nil||0),"n"]];
  if(mine) cols.push(["",P=>(P.rs&&!P.st.gp?`<button class="b sm" data-rs="${P.id}" data-on="0" title="He plays this season and uses this year">Undo redshirt</button> `:C.canRedshirt(P)&&!P.rs&&(P.cls==="FR"||P.cls==="SO")?`<button class="b sm" data-rs="${P.id}" data-on="1" title="Sit him out this season: he keeps the year and grows a little extra (once a career)">Redshirt</button> `:"")+`<button class="b sm" data-rel="${P.id}">Release</button>`,""]);
  const kf=(P,k)=>[P.ovr,P.dOvr||0,P.n,+P.j,P.pos,C.archetype(P),P.cls,P.h,P.pot,P.dev,C.leaveOdds(P).total,mm[P.id]?mm[P.id].m:0,P.fat||0,P.st.gp,P.st.min/(P.st.gp||1),P.st.pts/(P.st.gp||1),P.st.reb/(P.st.gp||1),P.st.ast/(P.st.gp||1),P.st.fgm/(P.st.fga||1),P.st.tpm/(P.st.tpa||1),P.nil,0][k];
  return sortable(ps, cols, kf);
}
function roster(){
  const g=G(), U=g.teams[g.user];
  const draw=()=>{ V().innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="flex:1">${esc(U.loc)} ${esc(U.nick)} roster</h2><div class="row">${jersey(U,"1",false)}${jersey(U,"1",true)}</div></div>
   <p class="small muted">Coach: ${esc(U.coach)}. The auto rotation starts two guards, a big and two wings when the talent is close, then plays the bench 22, 17, 12, 7 and 3 minutes. Heavy minutes add fatigue, which raises injury risk and lowers the team rating. Rosters max out at 15.</p>
   ${gamePlan(U)}
   <div class="row" style="margin:8px 0"><button class="b sm" id="rotEdit">Depth chart</button>${g.depth?'<span class="est">YOUR DEPTH CHART</span>':'<span class="small muted">Auto rotation</span>'}</div>
   ${rosterTable(U,true)}`; wireSort(draw);
   V().querySelectorAll("[data-rs]").forEach(b=>b.onclick=()=>{ const r=C.redshirt(b.dataset.rs, b.dataset.on==="1"); if(r) toast(r); C.save(); render(); });
   V().querySelectorAll("[data-rel]").forEach(b=>b.onclick=()=>{ const P=G().players[b.dataset.rel]; if(!confirm("Release "+P.n+"? This can't be undone.")) return; toast(C.release(P.id)); C.save(); render(); });
   V().querySelectorAll("[data-tac]").forEach(sel=>sel.onchange=()=>{ C.setTac(sel.dataset.tac, sel.value); toast("Game plan saved."); render(); });
   if($("#staffPlan")) $("#staffPlan").onclick=()=>{ C.staffPlan(); toast("Back on the staff plan."); render(); };
   $("#rotEdit").onclick=rotEditor; if($("#rotOff")) $("#rotOff").onclick=()=>{ C.setRotation(false); render(); }; };
  draw();
}
const g0=()=>C.G;
function gamePlan(U){
  const t=C.tacOf(U), s=C.aiTactics(U), p=C.teamProfile(U);
  const opt={pace:[["slow","Slow"],["normal","Normal"],["fast","Fast"]],off:[["balanced","Balanced"],["inside","Attack inside"],["three","Bomb threes"]],def:[["man","Man"],["zone","Zone"],["press","Full-court press"]],reb:[["balanced","Balanced"],["crash","Crash the glass"],["getback","Get back"]]};
  const lab={pace:"Pace",off:"Offense",def:"Defense",reb:"Boards"};
  return `<h3>Game plan</h3><p class="small muted">Your staff suggests: ${esc(Object.keys(lab).map(k=>opt[k].find(o=>o[0]===s[k])[1]).join(", "))}. Slowing down cuts the number of possessions, which helps an underdog. Threes and zone, inside and man, and pressing weak ball handlers pay off when they fit your roster. The press and a fast pace tire players faster. Rotation shooting ${Math.round(p.three)} three, ${Math.round(p.close)} close, ${Math.round(p.handle)} handle, ${Math.round(p.perd)} perimeter D.</p>
  ${g0().tac?`<p class="small"><button class="b sm" id="staffPlan">Use the staff plan</button> You're running your own plan.</p>`:`<p class="small muted">You're running the staff plan. Change anything below to take over.</p>`}
  <div class="grid g4">${Object.keys(lab).map(k=>`<div><div class="small muted">${lab[k]}</div><select data-tac="${k}">${opt[k].map(o=>`<option value="${o[0]}" ${t[k]===o[0]?"selected":""}>${o[1]}</option>`).join("")}</select></div>`).join("")}</div>`;
}
function rotEditor(){
  const g=G(), U=g.teams[g.user]; const dc=g.depth||C.autoDepth(U); const ps=C.depth(U); const rot=C.rotation(U); const mm={}; rot.forEach(x=>mm[x.p.id]=x);
  const sel=(pos,lvl)=>`<select data-dc="${pos}|${lvl}"><option value="">-</option>${ps.map(P=>`<option value="${P.id}" ${(dc[pos]||[])[lvl]===P.id?"selected":""}>${esc(P.n)} (${P.pos} ${P.ovr}${P.inj?", inj":""})</option>`).join("")}</select>`;
  modal(`<h2>Depth chart</h2><p class="small">Set a starter, second string and third string at every position, like NBA 2K. Starters play about 30 minutes, then the bench goes second string first. You can also set minutes, which get scaled to 200 a game. An injured player is skipped and the next man at that spot moves up.</p>
   <div class="tw"><table class="t"><thead><tr><th></th>${C.POS.map(p=>`<th>${p}</th>`).join("")}</tr></thead><tbody>${["Starter","Second","Third"].map((l,lvl)=>`<tr><td><b>${l}</b></td>${C.POS.map(p=>`<td>${sel(p,lvl)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
   <h3>Minutes</h3><div class="grid g4">${ps.map(P=>`<label class="small">${esc(P.n)}<br><input type="number" min="0" max="40" style="width:80px" data-mn="${P.id}" value="${mm[P.id]?Math.round(mm[P.id].m):0}"></label>`).join("")}</div>
   <p style="margin-top:12px"><button class="b red" id="dcSave">Save depth chart</button> <button class="b" id="dcAuto">Reset to auto</button> <span id="rotMsg" class="small muted"></span></p>`);
  $("#dcSave").onclick=()=>{ const out={PG:[],SG:[],SF:[],PF:[],C:[]}; document.querySelectorAll("[data-dc]").forEach(s=>{ const [p,l]=s.dataset.dc.split("|"); out[p][+l]=s.value||null; });
    const st=C.POS.map(p=>out[p][0]).filter(Boolean); if(new Set(st).size!==st.length||st.length<5){ $("#rotMsg").textContent="Pick five different starters."; return; }
    const mn={}; document.querySelectorAll("[data-mn]").forEach(x=>mn[x.dataset.mn]=Math.max(0,Math.min(40,+x.value||0)));
    C.setDepth(out, mn); document.querySelector(".modal").remove(); toast("Depth chart saved."); render(); };
  $("#dcAuto").onclick=()=>{ C.setDepth(null,{}); document.querySelector(".modal").remove(); toast("Back to the auto rotation."); render(); };
}
let ncSlot=null, ncSite="home", ncSort="rk", ncQ="";
function ncCard(g,U){
  if(!C.ncWindow()) return "";
  const L=C.ncGames(), S=C.ncSummary(), R=C.strengthRanks(), pct=p=>Math.round(p*100)+"%";
  let ed="";
  if(ncSlot!=null){ const cur=L.find(x=>x.i===ncSlot); if(cur){
    let O=C.ncOptions(ncSlot, ncSite); if(ncQ) O=O.filter(o=>(g.teams[o.id].loc+" "+g.teams[o.id].sh).toLowerCase().includes(ncQ.toLowerCase()));
    O.sort(ncSort==="easy"?(a,b)=>b.p-a.p:ncSort==="even"?(a,b)=>Math.abs(a.p-0.5)-Math.abs(b.p-0.5):(a,b)=>a.rk-b.rk);
    const neutralOK=cur.site==="neutral";
    ed=`<div class="card" style="margin-top:10px;border-left:4px solid #D71920"><div class="hd">Change ${fmtDate(cur.date)}: now ${cur.site==="away"?"at":"vs"} ${esc(g.teams[cur.o].sh)}</div>
    <div class="row" style="gap:6px;margin:6px 0;align-items:center"><b class="small">Site</b>${(neutralOK?["neutral"]:["home","away"]).map(k=>`<button class="b sm${ncSite===k?" red":""}" data-ncsite="${k}">${k==="home"?"Home":k==="away"?"Away":"Neutral"}</button>`).join("")}
     <b class="small" style="margin-left:10px">Sort</b>${[["rk","Toughest"],["even","Closest to even"],["easy","Easiest"]].map(([k,v])=>`<button class="b sm${ncSort===k?" red":""}" data-ncsort="${k}">${v}</button>`).join("")}
     <input id="ncq" placeholder="Search schools" value="${esc(ncQ)}" style="margin-left:10px"><button class="b sm" id="ncx">Close</button></div>
    <div class="tw" style="max-height:420px"><table class="t"><thead><tr><th class="n">Rating rank</th><th>Team</th><th class="n">Prestige</th><th class="n">Your win chance</th><th></th></tr></thead><tbody>${O.slice(0,60).map(o=>`<tr><td class="n">${o.rk}</td><td>${chip(o.id)} ${esc(g.teams[o.id].sh)} <span class="small muted">${esc(D.confs[g.teams[o.id].conf])}</span></td><td class="n">${o.pres}</td><td class="n">${pct(o.p)}</td><td class="small">${o.cur?"Current":o.why?esc(o.why):`<button class="b sm red" data-ncpick="${o.id}">Schedule</button>`}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted">Teams that already play that day aren't listed. Showing ${Math.min(60,O.length)} of ${O.length}.</p></div>`; } }
  return `<div class="card" style="margin-bottom:14px"><div class="hd">Set your non-conference schedule</div>
   <p class="small" style="margin:4px 0 8px">Until the transfer portal closes you can swap the opponent in any non-conference game. Dates stay the same. Anyone will host you, but a team will only come to your gym if its prestige is no more than 10 above yours. Tough games help your power rating when you win them, easy ones pad your record. Your AD's wins goal is set from this schedule when the portal closes, so a tougher slate means a lower target.</p>
   <p class="small"><b>${S.n} games · ${S.home} at home · about ${S.w.toFixed(1)} expected wins · average opponent rating rank ${S.avgRk}</b></p>
   <div class="tw"><table class="t"><thead><tr><th>Date</th><th>Opponent</th><th class="n">Rating rank</th><th class="n">Your win chance</th><th></th></tr></thead><tbody>${L.map(x=>`<tr${ncSlot===x.i?' style="background:var(--soft,#f6f6f6)"':""}><td>${fmtDate(x.date)}</td><td>${x.site==="neutral"?"vs (N)":x.site==="home"?"vs":"at"} ${chip(x.o)} ${esc(g.teams[x.o].sh)}${x.mine?' <span class="small muted">your pick</span>':""}</td><td class="n">${R[x.o]}</td><td class="n">${pct(x.p)}</td><td><button class="b sm" data-ncslot="${x.i}">Change</button></td></tr>`).join("")}</tbody></table></div>
   <div class="row" style="margin-top:6px"><button class="b sm" id="ncreset">Back to the original schedule</button></div>
   ${ed}</div>`;
}
function wireNC(){
  V().querySelectorAll("[data-ncslot]").forEach(b=>b.onclick=()=>{ ncSlot=b.dataset.ncslot; const cur=C.ncGames().find(x=>x.i===ncSlot); ncSite=cur&&cur.site==="neutral"?"neutral":"home"; ncQ=""; render(); });
  V().querySelectorAll("[data-ncsite]").forEach(b=>b.onclick=()=>{ ncSite=b.dataset.ncsite; render(); });
  V().querySelectorAll("[data-ncsort]").forEach(b=>b.onclick=()=>{ ncSort=b.dataset.ncsort; render(); });
  V().querySelectorAll("[data-ncpick]").forEach(b=>b.onclick=()=>{ toast(C.ncSet(ncSlot, b.dataset.ncpick, ncSite)); ncSlot=null; render(); });
  if($("#ncx")) $("#ncx").onclick=()=>{ ncSlot=null; render(); };
  if($("#ncreset")) $("#ncreset").onclick=()=>{ if(confirm("Undo all your non-conference changes?")){ toast(C.ncReset()); ncSlot=null; render(); } };
  if($("#ncq")) $("#ncq").oninput=e=>{ ncQ=e.target.value; const pos=e.target.selectionStart; render(); const q=$("#ncq"); q.focus(); q.setSelectionRange(pos,pos); };
}
function sched(){
  const g=G(), U=g.teams[g.user];
  const rows=[]; g.sched.forEach((day,d)=>{ const x=day.find(q=>q.h===U.id||q.a===U.id); if(x) rows.push([d,x]); });
  V().innerHTML=ncCard(g,U)+`<h2>${g.year-1}-${String(g.year).slice(2)} schedule</h2><p class="small muted">${g.year===2027?"The real 2026-27 schedule from ESPN (games against non-Division I schools are left out).":"Future schedules don't exist yet, so this season reuses the 2026-27 matchups with home and away flipped."} Click a result for the box score.</p>
  <div class="tw"><table class="t"><thead><tr><th>Date</th><th>Opponent</th><th></th><th class="n">Result</th></tr></thead><tbody>${rows.map(([d,x])=>{ const home=x.h===U.id, o=home?x.a:x.h; const us=home?x.hs:x.as, th=home?x.as:x.hs;
    return `<tr><td>${fmtDate(g.dates[d])}</td><td>${x.neutral?"vs (N)":home?"vs":"at"} ${chip(o)} ${rank(o)}${tlink(o)} <span class="muted small">${G().teams[o].rec.w}-${G().teams[o].rec.l}</span></td><td class="small muted">${x.conf?"Conf":""}</td><td class="n">${x.done?score(x.id,us,th):""}</td></tr>`; }).join("")}
  ${(U.games||[]).filter(x=>x.y===g.year&&x.tag).map(x=>`<tr><td class="small muted">Postseason</td><td>${x.home>0?"vs":x.home<0?"at":"vs (N)"} ${chip(x.o)} ${tlink(x.o)}</td><td class="small muted">${esc(x.tag)}</td><td class="n">${score(x.id,x.us,x.them)}</td></tr>`).join("")}</tbody></table></div>`;
  wireNC();
}
function rankings(){
  const g=G(); const top=C.poll(); const R=C.power();
  const net=Object.keys(g.teams).sort((a,b)=>R[b]-R[a]).slice(0,75);
  V().innerHTML=`<div class="grid g2"><div><h2>GFO Top 25</h2><div class="tw"><table class="t">${top.map((id,i)=>`<tr><td class="n"><b>${i+1}</b></td><td>${chip(id)} ${tlink(id)}</td><td class="n">${rec(g.teams[id])}</td><td class="small muted">${esc(D.confs[g.teams[id].conf])}</td></tr>`).join("")}</table></div></div>
  <div><h2>Power ratings (NET style)</h2><p class="small muted">Margin of victory adjusted for opponent and site. This is what the selection committee uses here.</p><div class="tw" style="max-height:640px"><table class="t">${net.map((id,i)=>`<tr><td class="n">${i+1}</td><td>${chip(id)} ${tlink(id)}</td><td class="n">${rec(g.teams[id])}</td><td class="n">${R[id]>0?"+":""}${R[id].toFixed(1)}</td></tr>`).join("")}</table></div></div></div>`;
}
/* ---------- stats: national leaders, team stats, award races ---------- */
let statView="lead", statCat="pts", statConf="all", statPos="all", statCls="all";
const STATCATS={pts:["Points",s=>s.pts/s.gp],reb:["Rebounds",s=>s.reb/s.gp],ast:["Assists",s=>s.ast/s.gp],stl:["Steals",s=>s.stl/s.gp],blk:["Blocks",s=>s.blk/s.gp],
  fg:["FG%",s=>s.fgm/s.fga,s=>s.fga/s.gp>=6],tp:["3P%",s=>s.tpm/s.tpa,s=>s.tpa/s.gp>=4],ft:["FT%",s=>s.ftm/s.fta,s=>s.fta/s.gp>=3],min:["Minutes",s=>s.min/s.gp]};
function stats(){
  const g=G(); const pg=(P,k)=>(P.st[k]/Math.max(1,P.st.gp)).toFixed(1);
  const played=Object.values(g.teams).some(T=>T.rec.w+T.rec.l>0);
  const sel=(id,cur,opts)=>`<select id="${id}">${opts.map(([k,v])=>`<option value="${k}" ${k===cur?"selected":""}>${esc(v)}</option>`).join("")}</select>`;
  const head=`<div class="row"><h2 style="flex:1">Stats</h2>${[["lead","National leaders"],["team","Team stats"],["award","Award watch"]].map(([k,v])=>`<button class="b sm ${statView===k?"red":""}" data-sv="${k}">${v}</button>`).join(" ")}</div>`;
  if(!played){ V().innerHTML=head+`<p class="muted">Stats start after the first games of the season.</p>`; wireSv(); return; }
  const confOpts=[["all","All conferences"],...Object.entries(D.confs)];
  if(statView==="lead"){
    const [lab,fn,qual]=STATCATS[statCat];
    let L=Object.values(g.players).filter(P=>{ if(!P.tid||!P.st.gp) return false; const T=g.teams[P.tid]; if(P.st.gp<Math.max(1,Math.ceil((T.rec.w+T.rec.l)*0.75))) return false;
      if(statConf!=="all"&&T.conf!==statConf) return false; if(statPos!=="all"&&P.pos!==statPos) return false; if(statCls!=="all"&&P.cls!==statCls) return false; return !qual||qual(P.st); });
    L.sort((a,b)=>fn(b.st)-fn(a.st)); L=L.slice(0,50);
    const fmt=v=>statCat==="fg"||statCat==="tp"||statCat==="ft"?(v*100).toFixed(1):v.toFixed(1);
    V().innerHTML=head+`<div class="row" style="gap:8px;flex-wrap:wrap">${sel("scat",statCat,Object.entries(STATCATS).map(([k,v])=>[k,v[0]]))}${sel("sconf",statConf,confOpts)}${sel("spos",statPos,[["all","All positions"],...["PG","SG","SF","PF","C"].map(x=>[x,x])])}${sel("scls",statCls,[["all","All classes"],...["FR","SO","JR","SR","GR"].map(x=>[x,x])])}</div>
      <p class="small muted">Per game, among players in at least 75% of their team's games (the NCAA's rule). Shooting leaders need 6 field goal tries, 4 threes or 3 free throws a game.</p>
      <div class="tw"><table class="t"><thead><tr><th class="n">#</th><th>Player</th><th>Team</th><th>Pos</th><th>Cl</th><th class="n">GP</th><th class="n">${esc(lab)}</th><th class="n">PPG</th><th class="n">RPG</th><th class="n">APG</th></tr></thead><tbody>${L.map((P,i)=>`<tr${P.tid===g.user?' style="background:rgba(215,25,32,.08)"':""}><td class="n">${i+1}</td><td>${plink(P)}</td><td>${chip(P.tid)} ${tlink(P.tid)}</td><td>${P.pos}</td><td>${P.cls}</td><td class="n">${P.st.gp}</td><td class="n"><b>${fmt(fn(P.st))}</b></td><td class="n">${pg(P,"pts")}</td><td class="n">${pg(P,"reb")}</td><td class="n">${pg(P,"ast")}</td></tr>`).join("")||`<tr><td colspan="10" class="muted">No players qualify yet.</td></tr>`}</tbody></table></div>`;
    $("#scat").onchange=e=>{statCat=e.target.value; stats(); wire();}; $("#sconf").onchange=e=>{statConf=e.target.value; stats(); wire();};
    $("#spos").onchange=e=>{statPos=e.target.value; stats(); wire();}; $("#scls").onchange=e=>{statCls=e.target.value; stats(); wire();};
  } else if(statView==="team"){
    let L=Object.values(g.teams).filter(T=>T.rec.w+T.rec.l>0&&(statConf==="all"||T.conf===statConf)).map(T=>{ const n=T.rec.w+T.rec.l, s={fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0,reb:0,ast:0,tov:0,stl:0,blk:0};
      for(const id of T.roster){ const P=g.players[id]; if(P) for(const k in s) s[k]+=P.st[k]||0; }
      return {T, n, ppg:T.rec.pf/n, opp:T.rec.pa/n, mar:(T.rec.pf-T.rec.pa)/n, fg:s.fgm/Math.max(1,s.fga), tp:s.tpm/Math.max(1,s.tpa), ft:s.ftm/Math.max(1,s.fta), reb:s.reb/n, ast:s.ast/n, tov:s.tov/n, stl:s.stl/n, blk:s.blk/n}; });
    if(sortKey==null) L.sort((a,b)=>b.mar-a.mar);
    const f1=v=>v.toFixed(1), pc=v=>(v*100).toFixed(1);
    const draw=()=>{ V().innerHTML=head+`<div class="row">${sel("sconf",statConf,confOpts)}</div><p class="small muted">Per game. Shooting, rebounds, assists, steals, blocks and turnovers add up the current roster. Click a column to sort.</p>`+
      sortable(L,[["Team",x=>chip(x.T.id)+" "+tlink(x.T.id),""],["Rec",x=>rec(x.T),"n"],["PPG",x=>f1(x.ppg),"n"],["Opp",x=>f1(x.opp),"n"],["Margin",x=>(x.mar>0?"+":"")+f1(x.mar),"n"],["FG%",x=>pc(x.fg),"n"],["3P%",x=>pc(x.tp),"n"],["FT%",x=>pc(x.ft),"n"],["RPG",x=>f1(x.reb),"n"],["APG",x=>f1(x.ast),"n"],["TOV",x=>f1(x.tov),"n"],["STL",x=>f1(x.stl),"n"],["BLK",x=>f1(x.blk),"n"]],
        (x,k)=>[x.T.sh,x.T.rec.w/x.n,x.ppg,-x.opp,x.mar,x.fg,x.tp,x.ft,x.reb,x.ast,-x.tov,x.stl,x.blk][k]);
      $("#sconf").onchange=e=>{statConf=e.target.value; sortKey=null; stats(); wire();}; wireSort(draw); wireSv(); };
    draw(); return;
  } else {
    const R=C.awardRace(10);
    const tb=(L,title,note)=>`<h3>${title}</h3><div class="tw"><table class="t"><thead><tr><th class="n">#</th><th>Player</th><th>Team</th><th>Pos</th><th>Cl</th><th class="n">PPG</th><th class="n">RPG</th><th class="n">APG</th><th class="n">FG%</th><th class="n">Team</th></tr></thead><tbody>${L.map((P,i)=>`<tr${P.tid===g.user?' style="background:rgba(215,25,32,.08)"':""}><td class="n">${i+1}</td><td>${plink(P)}</td><td>${chip(P.tid)} ${tlink(P.tid)}</td><td>${P.pos}</td><td>${P.cls}</td><td class="n">${pg(P,"pts")}</td><td class="n">${pg(P,"reb")}</td><td class="n">${pg(P,"ast")}</td><td class="n">${(P.st.fgm/Math.max(1,P.st.fga)*100).toFixed(1)}</td><td class="n">${rec(g.teams[P.tid])}</td></tr>`).join("")}</tbody></table></div>`;
    V().innerHTML=head+`<p class="small muted">If the season ended today. The voters weigh points, rebounds, assists, steals and blocks, take off turnovers and missed shots, and give credit for playing on a good team. Awards are handed out after the national title game.</p>`+tb(R.poy,"Player of the Year")+tb(R.froy,"Freshman of the Year");
  }
  wireSv();
}
function wireSv(){ V().querySelectorAll("[data-sv]").forEach(b=>b.onclick=()=>{ statView=b.dataset.sv; sortKey=null; stats(); wire(); }); }
let confSel=null;
function confBracket(ct){
  const seed={}; ct.field.forEach((t,i)=>seed[t]=i+1);
  const names=n=>{ const left=ct.rounds.length; return n; };
  return `<h3>${ct.champ?"Tournament champion: "+chip(ct.champ)+" "+tlink(ct.champ)+" (automatic bid)":"Conference tournament"}</h3>
  <div class="brk" style="grid-template-columns:repeat(${Math.max(1,ct.rounds.length+(ct.champ?0:1))},minmax(0,1fr))">${ct.rounds.map((rr,i)=>`<div><div class="small muted hd">Round ${i+1}</div>${rr.map(x=>`<div class="bg"><div class="${x.hs>x.as?"w":"l"}"><span class="sd">${seed[x.h]}</span>${chip(x.h)} ${tlink(x.h)}<span class="sc"><button class="lnk" data-box="${x.id}">${x.hs}</button></span></div><div class="${x.as>x.hs?"w":"l"}"><span class="sd">${seed[x.a]}</span>${chip(x.a)} ${tlink(x.a)}<span class="sc"><button class="lnk" data-box="${x.id}">${x.as}</button></span></div></div>`).join("")}</div>`).join("")}
  ${ct.champ?"":`<div><div class="small muted hd">Still alive</div>${ct.alive.map(t=>`<div class="small">${seed[t]} ${chip(t)} ${tlink(t)}</div>`).join("")}</div>`}</div>`;
}
function conf(){
  const g=G(); confSel=confSel||g.teams[g.user].conf;
  const L=C.confStandings(confSel);
  const ct=g.ctour&&g.ctour[confSel];
  V().innerHTML=`<div class="row"><h2 style="flex:1">${esc(D.confs[confSel])}</h2><select id="cs" aria-label="Conference">${Object.entries(D.confs).map(([k,v])=>`<option value="${k}" ${k===confSel?"selected":""}>${esc(v)}</option>`).join("")}</select></div>
  ${ct?confBracket(ct):""}
  <div class="tw"><table class="t"><thead><tr><th>#</th><th>Team</th><th class="n">Conf</th><th class="n">Overall</th><th class="n">PPG</th><th class="n">Opp</th><th>Coach</th><th class="n">NIL</th></tr></thead><tbody>${L.map((T,i)=>{ const gp=Math.max(1,T.rec.w+T.rec.l); return `<tr><td class="n">${i+1}</td><td>${chip(T.id)} ${tlink(T.id)}</td><td class="n">${T.rec.cw}-${T.rec.cl}</td><td class="n">${rec(T)}</td><td class="n">${(T.rec.pf/gp).toFixed(1)}</td><td class="n">${(T.rec.pa/gp).toFixed(1)}</td><td>${esc(T.coach)}</td><td class="n">${C.money(T.nil)}</td></tr>`; }).join("")}</tbody></table></div>`;
  $("#cs").onchange=e=>{confSel=e.target.value; conf(); wire();};
}

/* ---------- recruiting ---------- */
let rYear=null, rView="players", rHistYear=null;
function recruitTeams(){
  const g=G(); const yrs=Object.keys(g.classHist||{}).map(Number).sort((a,b)=>b-a);
  const y=rHistYear||g.year;
  const rows = y===g.year? C.classRankings().slice(0,100).map(x=>[x.t,x.pts,x.n,x.avg,x.top]) : (g.classHist[y]||[]);
  V().innerHTML=`<div class="row"><h2 style="flex:1">Team class rankings</h2><button class="b sm" id="rBack">Back to recruits</button></div>
  <div class="row" style="margin:8px 0">${[g.year].concat(yrs).map(yy=>`<button class="b sm ${yy===y?"red":""}" data-hy="${yy}">${yy}${yy===g.year?" (live)":""}</button>`).join(" ")}</div>
  <p class="small muted">Scored like 247Sports' team rankings: every commit's rating counts, but each one counts a bit less than the one before it, so a deep class and a top-heavy class can both rank high. Uses Gar's Front Office ratings.</p>
  <div class="tw"><table class="t"><thead><tr><th class="n">Rk</th><th>Team</th><th class="n">Points</th><th class="n">Commits</th><th class="n" title="Commits by star rating">5★ / 4★ / 3★</th><th class="n">Avg rating</th><th>Top commit</th></tr></thead><tbody>${rows.map((x,i)=>`<tr${x[0]===g.user?' style="font-weight:700"':""}><td class="n">${i+1}</td><td>${chip(x[0])} ${tlink(x[0])}</td><td class="n">${x[1]}</td><td class="n">${x[2]}</td><td class="n">${y===g.year?(c=>[5,4,3].map(k=>c.filter(m=>m.rk&&C.stars(m.rk)===k).length).join(" / "))(g.teams[x[0]].commits):""}</td><td class="n">${x[3]}</td><td>${esc(x[4]||"")}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">No commits yet.</td></tr>'}</tbody></table></div>`;
  $("#rBack").onclick=()=>{ rView="players"; recruit(); wire(); };
  V().querySelectorAll("[data-hy]").forEach(b=>b.onclick=()=>{ rHistYear=+b.dataset.hy; recruitTeams(); wire(); });
}
const starsH=rk=>{ const n=C.stars(rk); return `<span class="stars" title="${n}-star recruit">${"★".repeat(n)}<span class="off">${"★".repeat(5-n)}</span></span>`; };
const recRng=r=>r.scouted>=2||r.visit? r.tru : r.scouted? (r.ovr-3)+"-"+(r.ovr+3) : r.rk<=100&&r.real? r.ovr : (r.ovr-5)+"-"+(r.ovr+5);
function recCard(){
  const g=G(), L=C.recommend(10);
  const head=`<div class="card" style="margin:12px 0"><div class="hd">Recommended for you</div>`;
  if(!L.length){ const bk=C.nilBooks(), full=C.openSpots(g.teams[g.user])<=0;
    return head+`<p class="small muted">${full?"Your class is full, so there's nobody left to recommend. Release a commit or a player to open a spot."
      : bk.next<0.05?"No realistic targets right now: you have no NIL left for next season, and recruits won't pick you over schools that pay. Pull an offer or wait for money to free up (see the NIL tab)."
      : "No realistic targets right now. Scout and call a few recruits to get on more lists, then check back."}</p></div>`; }
  return head+`<p class="small muted">Recruits you have a real shot at who would help: how your school stacks up against the others on his list, open minutes at his spot, how close he lives and what he wants most.</p>
   <div class="tw"><table class="t"><thead><tr><th class="n">Rk</th><th>Stars</th><th>Recruit</th><th>Pos</th><th>From</th><th class="n">GFO</th><th class="n">Ask</th><th>Your shot</th><th>Why</th><th></th></tr></thead><tbody>${L.map(({r,chance,why})=>`<tr><td class="n">${r.rk}</td><td>${starsH(r.rk)}</td><td><b>${esc(r.n)}</b>${g.board.includes(r.id)?' <span class="est">BOARD</span>':""}</td><td>${r.pos}</td><td class="small">${esc(r.st||"")}</td><td class="n">${recRng(r)}</td><td class="n">${C.money(r.ask)}</td><td class="small"><b>${chance>=0.65?"Good shot":chance>=0.45?"Toss-up":"Long shot"}</b></td><td class="small" style="white-space:normal;min-width:260px">${why.map(esc).join(" · ")}</td><td style="white-space:nowrap"><button class="b sm" data-ra="call" data-r="${r.id}" title="25 recruiting points">Call · 25</button> <button class="b sm" data-ra="offer" data-r="${r.id}">Offer NIL</button></td></tr>`).join("")}</tbody></table></div></div>`;
}
function recruit(){
  const g=G(), U=g.teams[g.user];
  const years=[g.year].concat(Object.keys(g.future).map(Number).sort());
  if(!rYear||!years.includes(rYear)) rYear=g.year;
  const active=rYear===g.year;
  const closed=active&&(g.phase==="post"||g.phase==="portal");
  let list=(active?g.recruits:g.future[rYear]).slice();
  if(rFilter.show==="board") list=list.filter(r=>g.board.includes(r.id));
  else if(rFilter.show==="open") list=list.filter(r=>r.stat!=="signed");
  if(rFilter.pos) list=list.filter(r=>r.pos===rFilter.pos);
  if(rFilter.q) list=list.filter(r=>r.n.toLowerCase().includes(rFilter.q.toLowerCase()));
  list.sort((a,b)=>a.rk-b.rk);
  const shown=list.slice(0,150);
  const needs=["PG","SG","SF","PF","C"].map(p=>p+" "+C.needAt(U,p)).join(" · ");
  const gem=r=>r.scouted>=2?(r.tru-r.ovr>=4?' <span class="est" style="color:#0a7d32">GEM</span>':r.tru-r.ovr<=-4?' <span class="est" style="color:#D71920">BUST</span>':""):"";
  if(rView==="teams"){ recruitTeams(); return; }
  if(rView==="hist"){ recruitHist(); return; }
  V().innerHTML=`<div class="row"><h2 style="flex:1">Recruiting</h2>${years.map(y=>`<button class="b sm ${y===rYear?"red":""}" data-yr="${y}">Class of ${y}${y===g.year?" (now)":""}</button>`).join(" ")} <button class="b sm" id="rTeams">Team class rankings</button> <button class="b sm" id="rHist">Your history</button></div>
   <p class="small muted">Costs: Scout 10 points, Contact 15, Call 25, Visit 60 points plus one of your 5 official visits. NIL offers cost money from next year's budget, not points. In-state recruits lean toward home schools, and a recruit who lists "Close to home" leans even harder. ${U.state?"You recruit from "+U.state+".":""}</p>
   <div class="grid g4"><div class="card"><div class="hd">Recruiting points</div><div class="big">${g.rp}</div><div class="small muted">Refills every 7 days</div></div>
   <div class="card"><div class="hd">Official visits left</div><div class="big">${5-g.visits}</div><div class="small muted">A visit also reveals his true rating and dev trait</div></div>
   <div class="card"><div class="hd">Next year's NIL space</div><div class="big">${C.money(Math.max(0,C.nextSpace(U)))}</div><div class="small muted">After returning players, commits and the offers you have out. Offers can't go past it.</div></div>
   <div class="card"><div class="hd">Commits · class rank</div><div class="big">${U.commits.length} · #${C.classRank(U.id)}</div><div class="small muted">Need: ${needs}</div></div></div>
   ${closed?`<div class="flag">${g.phase==="portal"?"Recruiting for the class of "+g.year+" opens when the season starts. Work the transfer portal first. You can still scout and plan ahead.":"Signing day has passed for this class. The next class opens when the new season starts."}</div>`:""}
   ${!active?`<div class="flag">The class of ${rYear} can't sign yet. You can scout, contact and call now to build interest that carries over. NIL offers and official visits open in ${rYear-1}-${String(rYear).slice(2)}.</div>`:""}
   <div class="flag"><label><input type="checkbox" id="autoRec" ${g.autoRec?"checked":""}> Staff auto-recruiting</label>${g.autoRec?` <b>(on: your staff is working ${g.staffN||0} recruits right now, and keeps going while you sim)</b>`:""}: your staff recruits high school players for you the way every other school does, including anyone on your board. Your own calls, visits and offers add to what they do. In the transfer portal it starts bidding in round 2 for open spots you haven't filled with your own offers (marked "staff"; pull one and they leave him alone), and signs leftover transfers when the portal closes. If the staff lands a recruit you haven't offered, it offers what's left of next season's NIL money, never more.</div>
   ${active&&!closed?recCard():""}
   <div class="row" style="margin:12px 0"><select id="rs"><option value="open">Not signed</option><option value="all">Everyone</option><option value="board">My board</option></select>
   <select id="rp"><option value="">All positions</option>${["PG","SG","SF","PF","C"].map(p=>`<option ${rFilter.pos===p?"selected":""}>${p}</option>`).join("")}</select>
   <input id="rq" placeholder="Search recruits" value="${esc(rFilter.q)}"><span class="small muted">${list.length} recruits${list.length>150?", showing 150":""}</span></div>
   <p class="small muted">Stages follow College Football 27: Open, Top 5, Top 3, Verbal, Signed. Once a recruit cuts to a Top 5 or Top 3, only those schools can gain ground. A Top 3 school can flip a verbal commit. Scout twice to find gems and busts. GFO ratings are ours, not ESPN's or 247Sports'. Stars go by class rank: 5 stars for the top 25, 4 for 26-125, 3 for 126-400, 2 for 401-900, 1 after that.</p>
   <div class="tw"><table class="t"><thead><tr><th class="n">Rk</th><th>Stars</th><th>Recruit</th><th>Pos</th><th class="n">Ht</th><th>From</th><th class="n">GFO</th><th class="n">Ask</th><th>Wants</th><th>Stage</th><th>Leaders</th><th class="n">You</th><th></th></tr></thead><tbody>
   ${shown.map(r=>{ const lead=C.interestRank(r).slice(0,3); const mine=r.interest[g.user]||0; const rng=r.scouted>=2||r.visit? r.tru : r.scouted? (r.ovr-3)+"-"+(r.ovr+3) : r.rk<=100&&r.real? r.ovr : (r.ovr-5)+"-"+(r.ovr+5);
     const db=r.db>=0&&C.dealbreakerFails(U,r); const st=active?C.stage(r):"Future";
     return `<tr><td class="n">${r.rk}</td><td>${starsH(r.rk)}</td><td><b>${esc(r.n)}</b>${r.real?' <span class="est">REAL</span>':""}${r.juco?' <span class="est" title="Junior college transfer: arrives as a junior with 2 years left">JUCO</span>':""}${gem(r)}${r.visit?' <span class="est">'+C.DEV[r.dev]+'</span>':""}</td><td>${r.pos}</td><td class="n">${ht(r.h)}</td><td>${esc(r.ctry||r.st)}${U.state&&r.st===U.state?' <span class="est" style="color:#2e7d32">IN-STATE</span>':""}</td><td class="n">${rng}</td><td class="n">${C.money(r.ask)}</td>
     <td class="small">${esc(C.PRI[r.pri[0]])}${r.db>=0?' <span class="est" style="'+(db?"color:#D71920":"")+'">DEALBREAKER</span>':""}<br><span class="muted">${esc(C.PRI[r.pri[1]])}</span></td>
     <td class="small">${st==="Verbal"||st==="Signed"?st+" "+chip(r.commit):st}</td>
     <td class="small">${lead.map(([t])=>chip(t)).join(" ")}</td><td class="n">${mine?mine.toFixed(0):""}${r.offer?" · "+C.money(r.offer):""}</td>
     <td>${closed||r.stat==="signed"||r.commit===g.user?"":`<button class="b sm" data-ra="scout" data-r="${r.id}" title="10 recruiting points">Scout · 10</button> <button class="b sm" data-ra="contact" data-r="${r.id}" title="15 recruiting points">Contact · 15</button> <button class="b sm" data-ra="call" data-r="${r.id}" title="25 recruiting points">Call · 25</button>${active?` <button class="b sm" data-ra="visit" data-r="${r.id}" title="60 recruiting points and 1 of 5 official visits">Visit · 60</button> <button class="b sm red" data-ra="offer" data-r="${r.id}" title="NIL money from next year's budget, no points">NIL · ${C.money(r.ask)}</button>`:""}`}</td></tr>`; }).join("")}</tbody></table></div>`;
  $("#rs").value=rFilter.show;
  $("#rTeams").onclick=()=>{ rView="teams"; recruit(); wire(); };
  $("#rHist").onclick=()=>{ rView="hist"; recruit(); wire(); };
  $("#autoRec").onchange=e=>{ C.setAuto(e.target.checked); toast(e.target.checked?"Staff auto-recruiting is on.":"Staff auto-recruiting is off."); };
  V().querySelectorAll("[data-yr]").forEach(b=>b.onclick=()=>{ rYear=+b.dataset.yr; recruit(); wire(); });
  $("#rs").onchange=e=>{rFilter.show=e.target.value; recruit(); wire();};
  $("#rp").onchange=e=>{rFilter.pos=e.target.value; recruit(); wire();};
  $("#rq").onchange=e=>{rFilter.q=e.target.value; recruit(); wire();};
  V().querySelectorAll("[data-ra]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.ra, id=b.dataset.r; let msg;
    if(k==="offer"){ const [r]=C.findRecruit(id); const v=prompt("NIL offer for "+r.n+" in $ millions (he is asking about "+r.ask.toFixed(2)+"). Enter 0 to pull it.", r.offer||r.ask.toFixed(2)); if(v===null) return; msg=C.act(id,"offer",parseFloat(v)); }
    else msg=C.act(id,k);
    C.save(); toast(msg); render();
  });
}

/* ---------- portal ---------- */
let pFilter="all";
function portal(){
  const g=C.G, U=g.teams[g.user]; const sp=C.space(U); const full=U.roster.length>=15;
  const live=g.phase==="portal"; const rd=Math.min(C.prd+1,C.PROUNDS);
  let list=g.portal.map(id=>g.players[id]).filter(P=>P&&!P.tid).sort((a,b)=>b.ovr-a.ovr);
  if(pFilter==="mine") list=list.filter(P=>P.bids&&P.bids[g.user]>0);
  else if(pFilter!=="all") list=list.filter(P=>P.pos===pFilter);
  const load=live?(C.bidLoad()[g.user]||{amt:0,n:0}):{amt:0,n:0};
  const signed=Object.values(g.players).filter(P=>P.userSigned&&P.tid===g.user&&g.phase==="portal");
  const pri=P=>(P.pp||[]).map((k,i)=>`<div class="small" style="white-space:nowrap">${i===0?"<b>"+C.PPRI[k]+"</b>":C.PPRI[k]}</div>`).join("");
  const standing=P=>{ const b=C.portalBoard(P); if(!b.length) return '<span class="small muted">No offers yet</span>';
    return b.slice(0,3).map((x,i)=>`<div class="small" style="white-space:nowrap">${i+1}. ${chip(x.tid)} ${x.tid===g.user?"<b>You</b>"+(P.staff&&P.staff[g.user]?" (staff)":""):esc(g.teams[x.tid].sh)} ${C.money(x.amt)} <span class="meter" style="width:46px;display:inline-block"><i style="width:${Math.round(x.share*100)}%"></i></span> ${Math.round(x.share*100)}%</div>`).join("")
      +(b.length>3?`<div class="small muted">+${b.length-3} more${b.slice(3).some(x=>x.tid===g.user)?" (incl. you, No. "+(b.findIndex(x=>x.tid===g.user)+1)+")":""}</div>`:""); };
  V().innerHTML=`<h2>Transfer portal${live?` <span class="muted" style="font-size:18px">Round ${rd} of ${C.PROUNDS} · ${C.PDATES[rd-1]}</span>`:""}</h2>
  ${!live?'<p class="muted">The portal opens after the NBA Draft. Players with low minutes or low NIL pay are the most likely to leave.</p>':`<div class="grid g4">
   <div class="card"><div class="hd">Roster</div><div class="big">${U.roster.length}/15</div><div class="small">${U.roster.length>15?(U.roster.length-15)+" over the limit. Release players, or the lowest rated get cut when the portal closes.":(15-U.roster.length)+" open spot"+(15-U.roster.length===1?"":"s")}</div></div>
   <div class="card"><div class="hd">NIL space</div><div class="big">${C.money(Math.max(0,sp))}</div><div class="small">${C.money(load.amt)} tied up in ${load.n} offer${load.n===1?"":"s"}</div></div>
   <div class="card"><div class="hd">Official visits left</div><div class="big">${g.pvis||0}</div><div class="small">${C.prd<1?"Dead period until Apr 10. ":""}A visit is a big boost with that player.</div></div>
   <div class="card"><div class="hd">Signed this portal</div><div class="big">${signed.length}</div><div class="small">${signed.map(P=>esc(P.n)).join(", ")||"Nobody yet"}</div></div>
   <div class="card" style="grid-column:1/-1"><div class="hd">How it works</div><div class="small">The real window is 15 days, Apr 7-21, starting the day after the title game. Every school bids at the same time. Each player weighs the money against his top 3 priorities (bold is No. 1). At the end of each round some players commit to the best offer. Most wait for rounds 4 and 5. You can raise an offer any time.</div></div></div>`}
  <div class="row" style="margin:10px 0;gap:6px">${["all","mine","PG","SG","SF","PF","C"].map(f=>`<button class="b sm${pFilter===f?" red":""}" data-pf="${f}">${f==="all"?"All":f==="mine"?"My offers":f}</button>`).join("")}</div>
  <div class="tw"><table class="t"><thead><tr><th>OVR</th><th>Player</th><th>POT</th><th>From</th><th class="n">Ask</th><th>Wants most</th><th>Fit with you</th><th>Top offers</th><th></th></tr></thead><tbody>${list.slice(0,250).map(P=>{ const last=P.car.length?P.car[P.car.length-1]:null; const mine=P.bids&&P.bids[g.user];
    const lv=x=>C.letter(x);
    const fit=`<div class="small" style="white-space:nowrap">Scheme ${lv(C.schemeFit(U,P))}</div><div class="small" style="white-space:nowrap">Minutes ${lv(C.pPlay(U,P))}</div><div class="small" style="white-space:nowrap">Home ${lv(C.homeFit(U,{st:(P.home||"").slice(-2)}))}</div>`;
    return `<tr><td>${ovrc(P.ovr)}</td><td>${plink(P)}<div class="small muted">${P.pos} · ${P.cls} · ${last&&last.gp?(last.pts/last.gp).toFixed(1)+" ppg · ":""}${esc(P.home||"")}</div></td><td>${potCell(P,true)}</td><td>${P.from?chip(P.from):`<span class="small">${esc(P.lvl||"")}</span>`}</td><td class="n">${C.money(P.ask||0)}</td><td>${pri(P)}</td><td>${fit}</td><td>${standing(P)}</td><td>${live?`<button class="b sm red" data-po="${P.id}">${mine?"Raise":"Offer"}</button>${mine?` <button class="b sm" data-pull="${P.id}">Pull</button>`:""}${mine&&!(P.vis&&P.vis[g.user])&&C.prd>=1&&g.pvis>0?` <button class="b sm" data-pvis="${P.id}">Visit</button>`:""}${P.vis&&P.vis[g.user]?' <span class="small">Visited</span>':""}`:""}</td></tr>`; }).join("")||'<tr><td colspan="9" class="muted">Nobody here.</td></tr>'}</tbody></table></div>`;
  V().querySelectorAll("[data-pf]").forEach(b=>b.onclick=()=>{ pFilter=b.dataset.pf; render(); });
  V().querySelectorAll("[data-pvis]").forEach(b=>b.onclick=()=>{ toast(C.portalVisit(b.dataset.pvis)); C.save(); render(); });
  V().querySelectorAll("[data-pull]").forEach(b=>b.onclick=()=>{ toast(C.portalBid(b.dataset.pull,0)); C.save(); render(); });
  V().querySelectorAll("[data-po]").forEach(b=>b.onclick=()=>{ const P=g.players[b.dataset.po]; const cur=(P.bids&&P.bids[g.user])||0; const top=C.portalBoard(P)[0];
    const sug=Math.max(cur*1.15, P.ask||0, top&&top.tid!==g.user?top.amt*1.1:0);
    const v=prompt(`NIL offer for ${P.n} in $ millions.\nHe's asking ${(P.ask||0).toFixed(2)}.${top?` Best offer now: ${top.tid===g.user?"yours":g.teams[top.tid].sh} at ${top.amt.toFixed(2)}.`:""}\nMost you can offer him: ${(Math.max(0,sp-load.amt+cur)).toFixed(2)}.`, sug.toFixed(2)); if(v===null) return; toast(C.portalBid(P.id, parseFloat(v))); C.save(); render(); });
}

/* ---------- NIL ---------- */
function nil(){
  const g=G(), U=g.teams[g.user];
  const ps=C.depth(U).sort((a,b)=>(b.nil||0)-(a.nil||0));
  const top=Object.values(g.teams).sort((a,b)=>b.nil-a.nil).slice(0,40);
  V().innerHTML=`<div class="grid g2"><div><h2>Your NIL payroll</h2>
   ${(()=>{ const b=C.nilBooks(), por=g.phase==="portal", yr=(y=>(y-1)+"-"+String(y).slice(2)); return `<p>Budget ${C.money(b.budget)} a season${g.diff&&g.diff!=="medium"?" ("+esc(C.DF().t)+" level, school budget "+C.money(U.nil)+")":""} ${U.nilsrc==="est."?'<span class="est">EST.</span>':'<span class="est">'+esc(U.nilsrc)+'</span>'}</p>
   <table class="t" style="max-width:460px"><tbody>
    <tr><td colspan="2"><b>${por?"Coming season ("+yr(g.year+1)+")":"This season ("+yr(g.year)+")"}</b></td></tr>
    <tr><td>Roster pay</td><td class="n">${C.money(b.pay)}</td></tr>
    <tr><td><b>Left</b></td><td class="n"><b>${C.money(Math.max(0,b.now))}</b></td></tr>
    ${por?"":`<tr><td colspan="2"><b>Next season (${yr(g.year+1)})</b></td></tr>
    <tr><td>Players coming back</td><td class="n">${C.money(b.ret)}</td></tr>
    <tr><td>Recruits committed</td><td class="n">${C.money(b.pledged)}</td></tr>
    <tr><td>Offers out to recruits</td><td class="n">${C.money(b.offers)}</td></tr>
    <tr><td><b>Left for new offers</b></td><td class="n"><b>${C.money(Math.max(0,b.next))}</b></td></tr>`}
   </tbody></table>
   <p class="small muted">Raises come out of this season's money (and next season's, if the player is coming back). Recruit offers come out of next season's money, and every offer you have out counts against it until the recruit decides, so offers can never add up to more than your budget.</p>
   ${b.now<-0.005||(!por&&b.next<-0.005)?`<div class="flag">You're over budget ${b.now<-0.005?"this season by "+C.money(-b.now):"next season by "+C.money(-b.next)}. That happens when the budget shrinks after money was promised (a lower difficulty budget or a smaller collective). Saves started before the NIL fix can also start over, because offers weren't capped then. You can't give raises or make new offers until money frees up: pull an offer, or wait for seniors, transfers and draft picks to leave.</div>`:""}`; })()}
   <p class="small muted">Underpaid players are more likely to enter the portal, so a raise helps keep someone. You can also promise up to ${C.MAXPROM} players a bigger role, which cuts their chance of leaving this offseason. If a promised player isn't in your top 7 next season, he gets much more likely to leave and your coach prestige drops.</p>
   <div class="tw"><table class="t"><thead><tr><th>OVR</th><th>Player</th><th>Cl</th><th class="n">NIL</th><th class="n">Value</th><th></th></tr></thead><tbody>${ps.map(P=>`<tr><td>${ovrc(P.ovr)}</td><td>${plink(P)}</td><td>${P.cls}</td><td class="n">${C.money(P.nil||0)}</td><td class="n">${C.money(C.playerValue(P))}</td><td><button class="b sm" data-raise="${P.id}">Pay</button> <button class="b sm${P.keep?" red":""}" data-keep="${P.id}">${P.keep?"Promised":"Promise role"}</button></td></tr>`).join("")}</tbody></table></div></div>
   <div><h2>Biggest budgets</h2><p class="small muted">CBS Sports tiers (Oct 2026) where reported. "est." means our estimate.</p><div class="tw" style="max-height:640px"><table class="t">${top.map((T,i)=>`<tr><td class="n">${i+1}</td><td>${chip(T.id)} ${tlink(T.id)}</td><td class="n">${C.money(T.nil)}</td><td class="small muted">${esc(T.nilsrc)}</td></tr>`).join("")}</table></div></div></div>`;
  V().querySelectorAll("[data-raise]").forEach(b=>b.onclick=()=>{ const P=g.players[b.dataset.raise]; const v=prompt("New NIL pay for "+P.n+" ($M). Now "+(P.nil||0).toFixed(2)+", value about "+C.playerValue(P).toFixed(2), (P.nil||0).toFixed(2)); if(v===null) return; toast(C.raise(P.id, parseFloat(v))); C.save(); render(); });
  V().querySelectorAll("[data-keep]").forEach(b=>b.onclick=()=>{ toast(C.promise(b.dataset.keep)); C.save(); render(); });
}

/* ---------- bracket ---------- */
function bracket(){
  const g=G(), N=g.ncaa;
  if(!N){ V().innerHTML=`<h2>NCAA Tournament</h2><p>76 teams starting in 2027: every conference champion plus at-large picks. The 12 lowest-seeded automatic qualifiers and the 12 lowest-seeded at-large teams play 12 Opening Round games. The 12 winners join the 52 other teams in the 64-team bracket.</p><p class="muted">The field is picked on Selection Sunday, after the conference tournaments.</p>${g.history.length?'<p>Last champion: '+tlink(g.history[g.history.length-1].champ)+'</p>':""}${bracketology()}<h2>NIT and College Basketball Crown</h2><p>Teams that miss the NCAA field can still play on. The NIT takes 24 teams, with the NCAA's First Four Out as its No. 1 seeds and the title game in Detroit on April 4. The College Basketball Crown takes eight teams to Las Vegas, April 1 to 4: the top two from the Big Ten, Big 12 and Big East that missed the field, plus two wild cards. Both fields come out on Selection Sunday.</p>`; return; }
  const res={}; N.rounds.forEach((rd,k)=>rd.games.forEach(x=>{ res[k+"|"+x.a+"|"+x.b]=x; }));
  const game=(k,a,b)=>{ const x=res[k+"|"+a+"|"+b]; const row=(t,s,w)=>`<div class="${x?(w?"w":"l"):""}"><span class="sd">${N.seedOf[t]||""}</span>${chip(t)} ${tlink(t)}<span class="sc">${x?(x.id?`<button class="lnk" data-box="${x.id}">${s}</button>`:s):""}</span></div>`;
    return `<div class="bg">${row(a,x&&x.as,x&&x.as>x.bs)}${row(b,x&&x.bs,x&&x.bs>x.as)}</div>`; };
  const regionHTML=ri=>{ if(!N.r64) return N.regions[ri].map((sl,line)=>sl?`<div class="small">${line}: ${sl.t?tlink(sl.t):"Opening Round: "+tlink(sl.or.h)+" / "+tlink(sl.or.a)}</div>`:"").join("");
    let out=`<div class="small muted hd">Round of 64</div>`; const e=N.r64[ri]; for(let i=0;i<16;i+=2) out+=game(0,e[i],e[i+1]);
    for(let k=1;k<4;k++){ if(!N.rounds[k-1]) break; const w=N.rounds[k-1].win[ri]; out+=`<div class="small muted hd">${["","Round of 32","Sweet 16","Elite Eight"][k]}</div>`; for(let i=0;i<w.length;i+=2) out+=game(k,w[i],w[i+1]); }
    if(N.rounds[3]) out+=`<div class="small"><b>Region champion:</b> ${tlink(N.rounds[3].win[ri][0])}</div>`; return out; };
  const ff=N.rounds[4]? N.rounds[4].games.map(x=>game(4,x.a,x.b)).join(""):"";
  const fin=N.rounds[5]? N.rounds[5].games.map(x=>game(5,x.a,x.b)).join(""):"";
  V().innerHTML=`<div class="row"><h2 style="flex:1">${g.year} NCAA Tournament</h2><button class="b red sm" id="shareB">Download bracket graphic</button></div>
   ${N.champ?`<p class="big">${chip(N.champ)} ${esc(G().teams[N.champ].sh)} national champions</p>`:""}
   <div id="brkImg" style="margin:10px 0;overflow-x:auto"></div>
   ${N.odds?oddsTable(N):""}
   <h3>Opening Round</h3><div class="grid g4">${N.orGames.map(x=>{ const r={as:x.hs,bs:x.as}; return `<div class="bg"><div class="${x.w?(x.w===x.h?"w":"l"):""}"><span class="sd">${N.seedOf[x.h]}</span>${chip(x.h)} ${tlink(x.h)}<span class="sc">${x.w?x.hs:""}</span></div><div class="${x.w?(x.w===x.a?"w":"l"):""}"><span class="sd">${N.seedOf[x.a]}</span>${chip(x.a)} ${tlink(x.a)}<span class="sc">${x.w?x.as:""}</span></div><div class="small muted">${x.kind==="AQ"?"Automatic qualifiers":"At-large"} · for a ${N.seedOf[x.h]} seed</div></div>`; }).join("")}</div>
   ${ff||fin?`<h3>Final Four</h3><div class="grid g3"><div>${ff}</div><div>${fin}</div></div>`:""}
   <div class="brk">${N.names.map((nm,ri)=>`<div><h3>${nm}</h3>${regionHTML(ri)}</div>`).join("")}</div>
   <p class="small muted">The NCAA has not said exactly which seed lines Opening Round winners fill. Here, at-large winners fill spots on the 11 and 12 lines and automatic-qualifier winners fill the 15 and 16 lines.</p>
   ${postBrackets(g)}`;
  $("#shareB").onclick=()=>shareBracket();
  const cv=drawBracket(); cv.style.width="100%"; cv.style.minWidth="900px"; cv.style.height="auto"; $("#brkImg").appendChild(cv);
}

function postBrackets(g){
  const N=g.nit, Cr=g.crown; if(!N&&!Cr) return "";
  const gm=(E,x)=>{ const row=(t,sc,w)=>`<div class="${x.w?(w?"w":"l"):""}"><span class="sd">${E.seedOf[t]||""}</span>${chip(t)} ${tlink(t)}<span class="sc">${x.w?(x.id?`<button class="lnk" data-box="${x.id}">${sc}</button>`:sc):""}</span></div>`;
    return `<div class="bg">${row(x.a,x.as,x.w===x.a)}${row(x.b,x.bs,x.w===x.b)}</div>`; };
  let h="";
  if(N){
    const quad=qi=>{ const Q=N.quads[qi];
      let o=`<h3>${esc(N.names[qi])} quadrant</h3><div class="small muted hd">First round</div>`+(N.rounds[0]?N.rounds[0].games.slice(qi*2,qi*2+2):[[Q[4],Q[5]],[Q[3],Q[6]]].map(([a,b])=>({a,b,w:null}))).map(x=>gm(N,x)).join("");
      o+=`<div class="small muted hd">Second round</div>`+(N.rounds[1]?N.rounds[1].games.slice(qi*2,qi*2+2).map(x=>gm(N,x)).join(""):`<div class="small">${tlink(Q[1])} and ${tlink(Q[2])} have byes</div>`);
      if(N.rounds[2]) o+=`<div class="small muted hd">Quarterfinal</div>`+gm(N,N.rounds[2].games[qi]);
      return o; };
    h+=`<h2>NIT</h2><p class="small muted">24 teams. The NCAA's First Four Out are the No. 1 seeds, the top 10 conferences get exempt bids (two for the ACC and SEC), regular-season champions ranked in the top 125 get in automatically, and the rest are at-large picks. The top eight seeds skip the first round. Games are on campus at the better seed through the semifinals on March 30, and the title game is April 4 at Detroit Mercy.</p>`;
    if(N.champ) h+=`<p class="big">${chip(N.champ)} ${esc(g.teams[N.champ].sh)} NIT champions</p>`;
    h+=`<div class="brk">${[0,1,2,3].map(qi=>`<div>${quad(qi)}</div>`).join("")}</div>`;
    if(N.rounds[3]) h+=`<h3>Semifinals and championship</h3><div class="grid g3"><div>${N.rounds[3].games.map(x=>gm(N,x)).join("")}</div><div>${N.rounds[4]?gm(N,N.rounds[4].games[0]):""}</div></div>`;
  }
  if(Cr){
    const qf=Cr.rounds[0]?Cr.rounds[0].games:[[0,7],[3,4],[1,6],[2,5]].map(([i,j])=>({a:Cr.field[i],b:Cr.field[j],w:null}));
    h+=`<h2>College Basketball Crown</h2><p class="small muted">Eight teams in Las Vegas, April 1 to 4: the top two teams from the Big Ten, Big 12 and Big East that missed the NCAA field, plus two wild cards. Teams from those three leagues play here or stay home, unless they are among the NCAA's First Four Out, who go to the NIT as No. 1 seeds.</p>`;
    if(Cr.champ) h+=`<p class="big">${chip(Cr.champ)} ${esc(g.teams[Cr.champ].sh)} Crown champions</p>`;
    h+=`<div class="grid g3"><div><div class="small muted hd">Quarterfinals, April 1</div>${qf.map(x=>gm(Cr,x)).join("")}</div><div><div class="small muted hd">Semifinals, April 2</div>${Cr.rounds[1]?Cr.rounds[1].games.map(x=>gm(Cr,x)).join(""):""}</div><div><div class="small muted hd">Final, April 4</div>${Cr.rounds[2]?gm(Cr,Cr.rounds[2].games[0]):""}</div></div>`;
  }
  return h;
}
function oddsTable(N){
  const g=G(); const ids=N.field.slice().sort((a,b)=>N.odds[b][6]-N.odds[a][6]);
  const top=ids.slice(0,16); if(N.field.includes(g.user)&&!top.includes(g.user)) top.push(g.user);
  const p=x=>x>=0.995?">99%":x<0.005?"<1%":Math.round(x*100)+"%";
  return `<h3>Odds at Selection Sunday</h3><p class="small muted">From 2,000 replays of this bracket with the game model. The model was checked against NCAA seed results from 1985 to 2026.</p>
  <div class="tw"><table class="t"><thead><tr><th>Seed</th><th>Team</th><th class="n">R32</th><th class="n">Sweet 16</th><th class="n">Elite 8</th><th class="n">Final 4</th><th class="n">Title game</th><th class="n">Champ</th></tr></thead><tbody>${top.map(i=>`<tr${i===g.user?' style="font-weight:700"':""}><td class="n">${N.seedOf[i]}</td><td>${chip(i)} ${tlink(i)}</td>${N.odds[i].slice(1).map(x=>`<td class="n">${p(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
/* bracket share graphic, 1600x1000, brand black and red */
function shareBracket(){ const c=drawBracket(); const a=document.createElement("a"); a.download="cbb-gm-bracket-"+G().year+".png"; a.href=c.toDataURL("image/png"); a.click(); }
/* the bracket drawn like the real one: two regions on each side flowing to the Final Four in the middle,
   with the Opening Round games along the bottom */
function drawBracket(){
  const g=G(), N=g.ncaa; const W=1600,H=1180;
  const c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d");
  const font=(w,s)=>`italic ${w} ${s}px "GFO Cond","Barlow Condensed","Arial Narrow",sans-serif`;
  x.fillStyle="#0E0E0E"; x.fillRect(0,0,W,H);
  x.fillStyle="#D71920"; x.fillRect(0,96,W,6);
  x.fillStyle="#fff"; x.font=font(800,58); x.textBaseline="middle"; x.fillText((g.year)+" NCAA TOURNAMENT",40,52);
  x.font=font(700,26); x.fillStyle="#8A8D91"; x.textAlign="right"; x.fillText("CBB GM · GAR'S FRONT OFFICE",W-40,52); x.textAlign="left";
  const team=id=>G().teams[id];
  const box=(id,X,Y,w,win,score)=>{ const T=team(id); if(!T){ if(String(id).startsWith("OR:")){ x.fillStyle="#151517"; x.fillRect(X,Y,w,26); x.fillStyle="#9A9DA2"; x.font=font(600,16); x.textAlign="left"; x.fillText("OPENING ROUND WINNER",X+10,Y+14); } return; } x.fillStyle=win?"#1E1E21":"#151517"; x.fillRect(X,Y,w,26); x.fillStyle=tcol(T); x.fillRect(X,Y,6,26);
    x.fillStyle=win?"#fff":"#9A9DA2"; const label=(N.seedOf[id]||"")+" "+T.sh.toUpperCase(); let fs=19; x.font=font(win?800:600,fs); while(x.measureText(label).width>w-46&&fs>12){ fs--; x.font=font(win?800:600,fs); } x.fillText(label,X+10,Y+14);
    if(score!=null){ x.textAlign="right"; x.font="600 14px 'IBM Plex Mono',monospace"; x.fillText(score,X+w-6,Y+14); x.textAlign="left"; } };
  const colW=140, regH=404;
  const res={}; N.rounds.forEach((rd,k)=>rd.games.forEach(q=>{res[k+"|"+q.a+"|"+q.b]=q;}));
  N.names.forEach((nm,ri)=>{
    const left=ri<2, top=ri%2===0;
    const ox=left?30:W-30-colW, oy=top?146:612, dir=left?1:-1;
    x.fillStyle="#D71920"; x.font=font(800,22); x.textAlign=left?"left":"right"; x.fillText(nm.toUpperCase(), left?ox:ox+colW, oy-18); x.textAlign="left";
    let ent=N.r64? N.r64[ri] : C.ORDER.map(l=>{ const sl=N.regions[ri][l]; return sl.t||("OR:"+sl.or.slot); });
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
  // Opening Round along the bottom
  x.textAlign="left"; x.fillStyle="#D71920"; x.font=font(800,22); x.fillText("OPENING ROUND",30,1048);
  N.orGames.forEach((q,i)=>{ const X=30+(i%6)*258+(i>=6?0:0), Y=i<6?1062:1062+56; box(q.h,X,Y,124,q.w===q.h,q.w?q.hs:null); box(q.a,X+128,Y,124,q.w===q.a,q.w?q.as:null); });
  x.textAlign="center"; x.fillStyle="#8A8D91"; x.font="500 15px 'IBM Plex Mono',monospace"; x.fillText("76-team field · simulated in CBB GM · zachigarland.github.io/gsr-draft-lab/cbb-gm",cx,H-12);
  return c;
}

/* ---------- NBA Draft ---------- */
function draft(){
  const g=G(), Dr=g.draft;
  if(!Dr){ V().innerHTML=`<h2>NBA Draft</h2><p>Two rounds, 60 picks, right after the national championship. In 2027 the order follows the Gar's Scouting Report big board, with some team-to-team variance. Later years rank players by rating, potential, age and dev trait, with a few international picks mixed in. Drafted players leave your roster. Underclassmen who aren't picked come back.</p>`; return; }
  const pastY=Object.keys(g.drafts||{}).map(Number).filter(y=>y!==Dr.y).sort((a,b)=>b-a);
  V().innerHTML=`<h2>${Dr.y} NBA Draft</h2><p class="small">This class is saved to your browser for <a href="../nba-gm/">NBA GM</a>: when an NBA GM season reaches the ${Dr.y} draft, these are the prospects on its board, in this order. (2027 uses the Gar's Scouting Report big board in both games.)</p>${pastY.length?`<p class="small">Earlier drafts: ${pastY.map(y=>`<button class="lnk" data-pd="${y}">${y}</button>`).join(" · ")}</p><div id="pdView"></div>`:""}<p class="small muted">${Dr.y===2027?"Order built from the Gar's Scouting Report 2027 big board.":"Order built from draft scores."} NBA team order is random (no lottery is simulated).</p>
  <div class="grid g2">${[1,2].map(rd=>`<div><h3>Round ${rd}</h3><div class="tw"><table class="t"><thead><tr><th class="n">Pick</th><th>Team</th><th>Player</th><th>From</th><th class="n">Board</th></tr></thead><tbody>${Dr.picks.filter(p=>p.rd===rd).map(p=>`<tr${p.school===g.user?' style="font-weight:700"':""}><td class="n">${p.pk}</td><td>${p.nba}</td><td>${p.pid&&g.players[p.pid]?plink(g.players[p.pid]):esc(p.name)}</td><td>${p.school?chip(p.school)+" "+tlink(p.school):esc(p.other||"")}</td><td class="n">${p.rank<=200?p.rank:""}</td></tr>`).join("")}</tbody></table></div></div>`).join("")}</div>`;
  V().querySelectorAll("[data-pd]").forEach(b=>b.onclick=()=>{ const y=+b.dataset.pd, L=(g.drafts||{})[y]||[];
    $("#pdView").innerHTML=`<h3>${y} NBA Draft</h3><div class="tw"><table class="t"><thead><tr><th class="n">Pick</th><th>Team</th><th>Player</th><th>From</th></tr></thead><tbody>${L.map(p=>`<tr${p[3]===g.user?' style="font-weight:700"':""}><td class="n">${p[0]}</td><td>${p[2]}</td><td>${esc(p[1])}</td><td>${p[3]?chip(p[3])+" "+tlink(p[3]):esc(p[4]||"")}</td></tr>`).join("")}</tbody></table></div>`; wire(); });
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
  const ach=g.ach||{};
  V().innerHTML=`<h2>Coach achievements <span class="muted" style="font-size:18px">${Object.keys(ach).length} of ${Object.keys(C.ACH).length}</span></h2>${g.career?'<p class="small muted">Career mode: you started at a bottom-of-the-conference school.</p>':""}
  <div class="grid g4" style="margin-bottom:14px">${Object.entries(C.ACH).map(([k,t])=>`<div class="card" style="${ach[k]?"border-left:4px solid #D71920":"opacity:.55"}"><div class="small"><b>${esc(t)}</b></div><div class="small muted">${ach[k]?"Done in "+(ach[k]-1)+"-"+String(ach[k]).slice(2):"Not yet"}</div></div>`).join("")}</div>
  <h2>Your seasons</h2>${g.history.length?`<div class="tw"><table class="t"><thead><tr><th>Season</th><th>Team</th><th class="n">Record</th><th class="n">Conf</th><th>Postseason</th><th class="n">Goals met</th><th class="n">Class rank</th><th>Level</th><th>Champion</th></tr></thead><tbody>${g.history.slice().reverse().map(h=>`<tr><td>${h.y-1}-${String(h.y).slice(2)}</td><td>${tlink(h.team)}</td><td class="n">${h.w}-${h.l}</td><td class="n">${h.cw}-${h.cl}${h.conf?" (tourney champ)":""}${h.cf?' <span class="small muted">'+esc(D.confs[h.cf])+'</span>':""}</td><td>${h.ncaa&&h.ncaa!=="Missed"?esc(h.ncaa)+(h.seed?" ("+h.seed+" seed)":""):h.post?esc(h.post):"Missed"}</td><td class="n">${h.goals!=null?h.goals+"/"+(h.gn||3):""}</td><td class="n">${h.cr||""}</td><td class="small">${h.diff?esc((C.DIFF[h.diff]||{}).t||""):""}</td><td>${h.champ?tlink(h.champ):""}</td></tr>`).join("")}</tbody></table></div>`:'<p class="muted">Finish a season to start your history.</p>'}
  ${g.awards.length?`<h2>Awards</h2><div class="tw"><table class="t"><thead><tr><th>Season</th><th>Player of the Year</th><th>Freshman of the Year</th><th>First-team All-America</th></tr></thead><tbody>${g.awards.slice().reverse().map(a=>{ const n=id=>a.names&&a.names[id]?esc(a.names[id][0])+" ("+esc(G().teams[a.names[id][1]]?G().teams[a.names[id][1]].sh:"")+", "+a.names[id][3]+" ppg)":""; return `<tr><td>${a.y}</td><td>${n(a.poy)}</td><td>${n(a.froy)}</td><td class="small">${a.aa1.map(n).join("<br>")}</td></tr>`; }).join("")}</tbody></table></div>`:""}
  <h2>About the data</h2><div class="small" style="max-width:820px;line-height:1.6">
  <p><b>Rosters, coaches, 2026-27 stats, team colors:</b> ESPN, pulled ${D.pulled}. All 365 Division I teams and ${D.players.length.toLocaleString()} players.</p>
  <p><b>Ratings:</b> overall comes from 2026-27 box scores (game score per 40 minutes, pulled toward average for low-minute players) and team and conference strength. The 15 attributes come from each player's own stats (shooting splits, assist, steal, block and rebound rates, minutes) plus height and weight, blended toward a position template when the sample is small. Archetypes, badges and dev traits are built from those.</p>
  <p><b>Game results:</b> team strength is set on the usual D1 efficiency-margin curve. It was checked by replaying thousands of brackets against NCAA Tournament seed records from 1985 to 2026 (University of Illinois Bracket Odds). The simulated first round lands within a few points of history for every seed pair.</p>
  <p><b>Injuries:</b> rates and types follow the NCAA Injury Surveillance Program for men's basketball, where ankle sprains are the most common injury.</p>
  <p><b>NIL budgets:</b> CBS Sports (Matt Norlander and Isaac Trotter, Oct 2026) seven spending tiers for 82 high-major programs, set at the middle of each tier. Every other school is an estimate, marked "est." No school publishes its real number.</p>
  <p><b>Recruits:</b> ESPN's 2027 top 100, 2028 top 60 and 2029 top 25 as of ${D.pulled}, with our own ratings. The rest of each class, and the class of 2030, is generated.</p>
  <p><b>Ideas borrowed from EA Sports College Football 26 and 27:</b> recruit stages and verbal flips, dealbreakers and program grades, dynamic dev traits, wear and tear, practice plans, athletic director goals, job security and the coaching carousel.</p>
  <p><b>Ideas borrowed from older college basketball games:</b> Career Legacy, JUCO and international recruiting, and a home crowd that matters (College Hoops 2K8); coach challenges (NCAA March Madness 08); player retention and decision-day reveals (Draft Day Sports: College Basketball).</p>
  <p><b>Difficulty:</b> Easy and Hard change only your program: recruiting pull, transfer pull, NIL budget, recruiting points, AD patience, player growth and retention, and a small edge in your games (about +2 points on Easy, -2.5 on Hard). The other 364 schools play the same game on every level, so the national results stay realistic. Backtested over 300+ simulated seasons at seven schools from Kentucky to Chicago State, with your staff running the program: Medium matches how the computer does with the same school, Easy wins about 3 more games a season, Hard about 2 to 3 fewer. AD goals are set against what your roster should do on your schedule, so a normal year meets a little over half of them. Computer-run schools meet each kind of goal 55-60% of the time.</p>
  <p><b>Backtests against real results:</b> on the 2,228 Division I games played this season through Dec 22, the game's model wins and loses at the same rates as the real teams (home teams 74.5% vs 74.2% real, one-possession and blowout rates within a point or two). Across full simulated seasons: about 6% of games go to overtime (about 6% in real life since 1993, per ESPN), No. 1 seeds win about 40% of conference tournaments (41% since 2010), the national champion wins about 80-85% of its games (85% since 2010), about a third of players enter the transfer portal each spring (35-40% in 2025 and 2026), statistical leaders land near real ones (about 24 ppg, 11.5 rpg, 8 apg, 3 spg, 3 bpg; 2025-26 leaders: 25.5, 11.8, 9.4, 3.0, 3.3), about 30 players average 20+ points (about 30 in 2025-26), and 2 to 6 freshmen finish among the top 100 scorers (8 so far this season). In the NCAA Tournament, 12 seeds beat 5 seeds about 33-35% of the time (35% since 1985) and 1 seeds win about 60% of titles (65%). The committee seeds the top 8 teams by strength and misses by a few points on everyone below them, the way real seed lists do.</p>
  <p><b>Recruits:</b> a recruit's rating comes from his class rank and matches real 2026-27 freshmen at the same rank (No. 1 about 94, No. 100 about 70, No. 1,000 about 51). Rankings miss more the deeper you go, so some low-ranked recruits turn into real players. Top recruits spread out like real ones: the top 10 go to about 8 schools and the top 25 to about 16 (ESPN's 2027 class: 9 and 17). The 12 most prestigious programs keep high school classes to 4 and fill the rest from the portal.</p>
  <p><b>Stars:</b> 5 stars for the top 25, 4 for 26-125, 3 for 126-400, 2 for 401-900 and 1 after that. These are our cutoffs, set between the services: ESPN has 18 five-stars in its 2027 class and the Rivals Industry Ranking had 32 in May.</p>
  <p><b>Recommended recruits and NIL:</b> the Recommended list weighs your appeal against the other schools on his list, open minutes at his spot, how close he lives and what he wants most. NIL money is counted by season: raises come out of this season's money, and recruit offers come out of next season's, after returning players and commits. Every offer out counts until the recruit decides, so offers can't add up past the budget. Other schools follow the same limits.</p>
  <p><b>Program budget and rewards:</b> after each season the AD pays 15 points, plus 7 for each goal met, 4 for each NCAA round reached and prestige divided by 8 (Easy x1.3, Hard x0.8). Rewards pay the moment they happen: the No. 1 recruit +25, a top-5 recruit +16, top-10 +11, a 5-star +7, a 4-star +3, a gem +5, a top-25 class +4 to +18, draft picks by tier (top 5 +22, top 10 +16, lottery +12, first round +8, second round +4), national awards, league titles and achievements. Brand push adds 2 prestige, twice a season. These values are our design.</p>
  <p><b>Conference moves:</b> after the season, through the end of the transfer portal, you can join any league whose lowest member's prestige you match, for a 15-point exit fee. Leagues top out at 20 schools, the Ivy League doesn't add members, and a league can't drop below 7, the NCAA's minimum for an automatic bid in basketball (Bylaw 31.3.4.4). Your league schedule is rebuilt with as many league games as your new league plays, spread over its real conference window. Around the country, a power league with room adds a school in about one offseason in three, and a league left with fewer than 9 schools adds one from a weaker league. In 2024 alone, 13 schools joined the SEC, Big Ten, Big 12 and ACC. The NIL effect of a move and the realignment odds are our model.</p>
  <p><b>Saving:</b> the game saves in this browser (IndexedDB) after every action and when you leave the page, and asks the browser to keep the data. Home has Save now, three save slots and save files you can download and load in any browser. Browsers can still clear site data (Safari does after 7 days without a visit), so a save file is the safe copy.</p>
  <p><b>Non-conference schedule:</b> during the transfer portal you can swap the opponent in any non-conference game for the coming season on the Schedule tab. Dates stay the same, anyone will host you, and a team only visits your gym if its prestige is at most 10 above yours. That rule is our model of buy games, not a published one.</p>
  <p><b>NIT and College Basketball Crown:</b> the NIT follows the 2027 format the NCAA announced on Oct 1, 2026: 24 teams, the NCAA's First Four Out as No. 1 seeds, exempt bids for the top 10 conferences (two for the ACC and SEC), automatic bids for regular-season champions ranked in the top 125, at-large picks for the rest, campus sites through the March 30 semifinals and the title game April 4 at Detroit Mercy. The NCAA didn't give dates for the first three rounds, so the game uses the 2026 pattern (March 16-17, 20-21 and 23-24). Conference strength stands in for KenPom's league rankings and the game's power rating stands in for the NIT's averaged metrics. The College Basketball Crown (FOX Sports and AEG) runs April 1-4, 2027 in Las Vegas with eight teams: the top two non-NCAA teams from the Big Ten, Big 12 and Big East plus two wild cards, which the game takes from the ACC and SEC as in 2026. Real teams sometimes turn down these bids. In the game, only you can.</p>
  <p><b>Calendar:</b> 2026-27 game dates are ESPN's. Postseason dates follow the NCAA's 2027 schedule (Selection Sunday March 14, Opening Round March 16-17, Final Four April 3 and 5 in Detroit); later years use the same weekdays. The transfer portal runs on the NCAA's 15-day window that opens the day after the title game, with its three-day dead period.</p>
  <p><b>NBA GM link:</b> each simulated NBA Draft is saved in your browser, and NBA GM uses that class when its season reaches the same draft. 2027 uses the Gar's Scouting Report big board in both games.</p>
  <p><b>Prestige, facilities, coach ratings:</b> our estimates. National title counts are hand entered through Michigan's 2026 title.</p></div>`;
}

/* ---------- modals ---------- */
function modal(html){ const m=document.createElement("div"); m.className="modal"; m.innerHTML=`<div class="box" role="dialog" aria-modal="true"><button class="b sm x">Close</button>${html}</div>`; m.onclick=e=>{ if(e.target===m) m.remove(); }; m.querySelector(".x").onclick=()=>m.remove(); document.body.appendChild(m);
  m.querySelectorAll("[data-team]").forEach(b=>b.onclick=()=>{m.remove(); teamModal(b.dataset.team);});
  m.querySelectorAll("[data-player]").forEach(b=>b.onclick=()=>{m.remove(); playerModal(b.dataset.player);});
  m.querySelectorAll("[data-box]").forEach(b=>b.onclick=()=>{m.remove(); boxModal(b.dataset.box);});
  const onk=e=>{ if(e.key==="Escape"){ m.remove(); document.removeEventListener("keydown",onk);} }; document.addEventListener("keydown",onk); m.querySelector(".x").focus(); }
function progHist(T){
  const h=(D.teams.find(t=>t.id===T.id)||{}).hist; if(!h) return '<p class="small muted">No program history on file.</p>';
  const [fy,w,l,ap,rc,ct,ncaa,ff,ti]=h;
  return `<h3>Program history</h3><div class="grid g4" style="grid-template-columns:repeat(8,minmax(0,1fr))">${[["Since",fy],["All-time",w+"-"+l],["NCAA trips",ncaa],["Final Fours",ff],["Titles",ti],["Reg. season conf titles",rc],["Conf tourney titles",ct],["Final AP top 25",ap]].map(([k,v])=>`<div class="card"><div class="hd">${k}</div><div style="font:800 22px var(--display);font-style:italic">${v}</div></div>`).join("")}</div>
   <p class="small muted">Real history through 2025-26 (Sports Reference). Sim seasons add: ${T.apps} NCAA trips, ${T.ff} Final Fours.</p>`;
}
function alumniHTML(T){
  const al=(D.alumni||{})[T.id]||[]; const sim=T.drafted||[];
  if(!al.length&&!sim.length) return `<h3>NBA alumni</h3><p class="small muted">No NBA players on file for ${esc(T.sh)}.</p>`;
  return `<h3>NBA alumni (${al.length})</h3><p class="small muted">Everyone from ${esc(T.sh)} who played in the NBA or ABA (Basketball Reference), best to worst by a career score built from games, points, rebounds, assists, steals and blocks. This feeds the Pro potential grade recruits see.</p>
  ${sim.length?`<p class="small"><b>Drafted in your dynasty:</b> ${sim.map(d=>esc(d[1])+" ("+d[0]+", No. "+d[3]+" "+d[4]+")").join(", ")}</p>`:""}
  <div class="tw" style="max-height:360px"><table class="t"><thead><tr><th class="n">#</th><th>Player</th><th>NBA years</th><th class="n">G</th><th class="n">PPG</th><th>Draft</th></tr></thead><tbody>${al.map((a,i)=>`<tr><td class="n">${i+1}</td><td>${esc(a[0])}</td><td>${a[1]}-${a[2]}</td><td class="n">${a[3]}</td><td class="n">${a[4]}</td><td class="small">${a[5]?a[5]+(a[6]?", No. "+a[6]:""):"Undrafted"}</td></tr>`).join("")}</tbody></table></div>`;
}
function boxModal(id){
  const g=G(), b=(g.box||{})[id]; if(!b){ toast("That box score isn't saved anymore."); return; }
  const side=(tid,rows,pts)=>{ const T=g.teams[tid]; const tot=rows.reduce((a,r)=>r.map((v,i)=>i<5?0:(a[i]||0)+v),[]);
    return `<h3>${chip(tid)} ${esc(T?T.sh:"")} ${pts}</h3><div class="tw"><table class="t"><thead><tr><th>Player</th><th>Pos</th><th class="n">MIN</th><th class="n">PTS</th><th class="n">REB</th><th class="n">AST</th><th class="n">STL</th><th class="n">BLK</th><th class="n">TO</th><th class="n">FG</th><th class="n">3PT</th><th class="n">FT</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${g.players[r[0]]?plink(g.players[r[0]]):esc(r[1])}${r[3]?"":' <span class="muted small">bench</span>'}</td><td>${r[2]}</td><td class="n">${r[4]}</td><td class="n"><b>${r[5]}</b></td><td class="n">${r[6]}</td><td class="n">${r[7]}</td><td class="n">${r[8]}</td><td class="n">${r[9]}</td><td class="n">${r[10]}</td><td class="n">${r[11]}-${r[12]}</td><td class="n">${r[13]}-${r[14]}</td><td class="n">${r[15]}-${r[16]}</td></tr>`).join("")}
    <tr style="font-weight:700"><td>Team</td><td></td><td></td><td class="n">${tot[5]||0}</td><td class="n">${tot[6]||0}</td><td class="n">${tot[7]||0}</td><td class="n">${tot[8]||0}</td><td class="n">${tot[9]||0}</td><td class="n">${tot[10]||0}</td><td class="n">${tot[11]||0}-${tot[12]||0}</td><td class="n">${tot[13]||0}-${tot[14]||0}</td><td class="n">${tot[15]||0}-${tot[16]||0}</td></tr></tbody></table></div>`; };
  modal(`<div class="kick">${esc(b.tag||"Regular season")} · ${esc(fmtDate(b.d))}</div><button class="b sm" id="bxReplay" style="float:right;margin-right:80px">Watch replay</button><h2>${esc(g.teams[b.a]?g.teams[b.a].sh:"")} ${b.as} ${(b.nt!=null?b.nt:b.tag)?"vs":"at"} ${esc(g.teams[b.h]?g.teams[b.h].sh:"")} ${b.hs}${otTag(id)}</h2>${side(b.a,b.pa,b.as)}${side(b.h,b.ph,b.hs)}`);
  const rb=document.querySelector(".modal:last-child #bxReplay"); if(rb) rb.onclick=()=>{ rb.closest(".modal").remove(); liveView(id); };
}
function teamModal(id){
  const g=G(), T=g.teams[id];
  const real=T.real;
  modal(`<div class="row"><div style="flex:1"><div class="kick">${esc(D.confs[T.conf])}</div><h1 style="margin-top:4px">${esc(T.loc)} ${esc(T.nick)}</h1>
   <p>${rec(T)} this sim season · Real 2026-27 so far: ${real.w}-${real.l} (margin ${real.mov>0?"+":""}${real.mov})</p>
   <p>Coach <b>${esc(T.coach)}</b> (${T.cs}) · NIL ${C.money(T.nil)} <span class="est">${esc(T.nilsrc)}</span> · Prestige ${T.pres} · Facilities ${T.fac} · Home court +${C.homeEdge(T).toFixed(1)} pts · Titles ${T.titles} · Tournament trips (sim) ${T.apps}</p>
   <p class="row"><span class="sw" style="background:${T.c1}"></span> ${esc(T.c1)} <span class="sw" style="background:${T.c2}"></span> ${esc(T.c2)}</p></div>
   <div class="row">${jersey(T,"0",false)}${jersey(T,"0",true)}</div></div>
   ${progHist(T)}
   <h3>Roster</h3>${rosterTable(T,id===g.user)}
   ${alumniHTML(T)}`);
}
function playerModal(id){
  const g=G(), P=g.players[id]; const T=g.teams[P.tid]||g.teams[P.from];
  const real=P.src!=null? D.players[P.src].s : null;
  const s=P.st;
  modal(`<div class="row"><div style="flex:1"><div class="kick">${T?esc(T.sh):"Free agent"} · ${P.pos} · ${P.cls}</div><h1 style="margin-top:4px">${esc(P.n)}</h1>
   <p>${ovrc(P.ovr)} overall · Potential ${P.tid===g.user||P.cls!=="FR"?P.pot:"?"} · ${ht(P.h)}${P.w?", "+P.w+" lbs":""} · ${esc(P.home)} · NIL ${C.money(P.nil||0)}</p>
   <p><b>${esc(C.archetype(P))}</b> · Dev trait <b>${C.DEV[P.dev||0]}</b> · Fatigue ${Math.round(P.fat||0)}${P.inj?' · <span style="color:#D71920">'+esc(P.injType||"Injured")+", out "+(P.inj>=60?"for the season":P.inj+" games")+"</span>":""}</p>
   <p class="row">${C.badges(P).map(b=>`<span class="est" style="font-size:12px;padding:3px 6px;${b[1]==="HOF"?"background:#D71920;color:#fff;border-color:#D71920":b[1]==="Gold"?"border-color:#b8860b;color:#8a6508":""}">${esc(b[0])} · ${b[1]}</span>`).join("")||'<span class="small muted">No badges yet</span>'}</p></div>${T?jersey(T,P.j||"0",false):""}</div>
   <div class="grid g2"><div><h3>Ratings</h3>${P.a.map((v,i)=>`<div class="attr"><span>${ATTR[i]}</span><span class="meter"><i style="width:${v}%"></i></span><b>${v}</b></div>`).join("")}</div>
   <div><h3>This sim season</h3><p class="small">${s.gp} GP · ${pg(P,"min")} MIN · ${pg(P,"pts")} PTS · ${pg(P,"reb")} REB · ${pg(P,"ast")} AST · ${pg(P,"stl")} STL · ${pg(P,"blk")} BLK · FG ${pct(s.fgm,s.fga)}% · 3P ${pct(s.tpm,s.tpa)}% · FT ${pct(s.ftm,s.fta)}%</p>
   ${real?`<h3>Real 2026-27 (ESPN)</h3><p class="small">${real[0]} GP · ${real[1]} MIN · ${real[2]} PTS · ${real[3]} REB · ${real[4]} AST · ${real[5]} STL · ${real[6]} BLK · FG ${pct(real[8],real[9])}% · 3P ${pct(real[10],real[11])}% · FT ${pct(real[12],real[13])}%</p>`:""}
   ${P.car.length?`<h3>Career (sim)</h3><div class="tw"><table class="t"><tr><th>Yr</th><th>Team</th><th class="n">GP</th><th class="n">PTS</th><th class="n">REB</th><th class="n">AST</th></tr>${P.car.map(c=>`<tr><td>${c.y}</td><td>${g.teams[c.t]?esc(g.teams[c.t].sh):""}</td><td class="n">${c.gp}</td><td class="n">${c.gp?(c.pts/c.gp).toFixed(1):"-"}</td><td class="n">${c.gp?(c.reb/c.gp).toFixed(1):"-"}</td><td class="n">${c.gp?(c.ast/c.gp).toFixed(1):"-"}</td></tr>`).join("")}</table></div>`:""}</div></div>`);
}

/* bracketology: the field if it were picked today */
function bracketology(){
  const g=G(); if(!(g.phase==="reg"||g.phase==="ctour"||g.phase==="sel") || g.day<14) return "";
  const P=C.projectField(); const us=g.user; const s=P.seed[us];
  const mine = s ? `You're projected as a No. ${s} seed${P.orSet.includes(us)?" in the Opening Round":""}${P.lastIn.includes(us)?" (one of the last four in)":""}${P.aq.includes(us)?" (as your conference's leader)":""}.` : P.out.includes(us) ? "You're one of the first four teams out." : "You're not in the projected field.";
  const line=n=>P.field.filter(t=>P.seed[t]===n).map(t=>`${chip(t)} ${tlink(t)}`).join(" ");
  return `<h2>Bracketology</h2><p class="small muted">The field if it were picked today, using the same rules as Selection Sunday. Conference leaders stand in for champions until the tournaments are over.</p>
  <div class="flag" style="margin:8px 0"><b>${esc(mine)}</b></div>
  <div class="tw"><table class="t"><tbody>${[1,2,3,4,5,6,7,8].map(n=>`<tr><td class="n" style="width:60px"><b>${n} seeds</b></td><td>${line(n)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small" style="margin-top:8px"><b>Last four in:</b> ${P.lastIn.map(t=>chip(t)+" "+tlink(t)).join(" · ")}<br><b>First four out:</b> ${P.out.map(t=>chip(t)+" "+tlink(t)).join(" · ")}</p>`;
}
/* ---------- live game: play-by-play rebuilt from the box score, so it always matches the final ---------- */
function seeded(str){ let h=1779033703^str.length; for(let i=0;i<str.length;i++){ h=Math.imul(h^str.charCodeAt(i),3432918353); h=h<<13|h>>>19; } return ()=>{ h=Math.imul(h^h>>>16,2246822507); h=Math.imul(h^h>>>13,3266489909); h^=h>>>16; return (h>>>0)/4294967296; }; }
function buildPBP(id){
  const g=G(), b=(g.box||{})[id]; if(!b) return null;
  const R=seeded(String(id)); const last=n=>{ const p=String(n).split(" "); return p.length>1?p.slice(1).join(" "):n; };
  const ot=b.ot||0, per=b.per||[[b.hs,b.as]], D=2400+300*ot;
  const sides=[["a",b.a,b.pa,1],["h",b.h,b.ph,0]];
  const ev=[];
  // exact subset of scoring plays that adds up to a period's points (small dynamic program, random order for variety)
  const pickExact=(items,target)=>{
    const idx=items.map((_,i)=>i); for(let j=idx.length-1;j>0;j--){ const x=Math.floor(R()*(j+1)); [idx[j],idx[x]]=[idx[x],idx[j]]; }
    const reach=new Array(target+1).fill(null); reach[0]=[];
    for(const i of idx){ const v=items[i].pts; for(let s2=target; s2>=v; s2--) if(!reach[s2]&&reach[s2-v]) reach[s2]=reach[s2-v].concat(i); }
    return reach[target];
  };
  for(const [k,tid,rows,col] of sides){
    const poss=[];
    rows.forEach((r,i)=>{ const tov=r[10], fgm=r[11], fga=r[12], tpm=r[13], tpa=r[14], ftm=r[15], fta=r[16];
      for(let j=0;j<tpm;j++) poss.push({t:"3m",i,pts:3}); for(let j=0;j<tpa-tpm;j++) poss.push({t:"3x",i,pts:0});
      for(let j=0;j<fgm-tpm;j++) poss.push({t:"2m",i,pts:2}); for(let j=0;j<(fga-fgm)-(tpa-tpm);j++) poss.push({t:"2x",i,pts:0});
      for(let j=0;j<tov;j++) poss.push({t:"to",i,pts:0});
      let made=ftm, att=fta; while(att>0){ const n2=att>=2?2:1; const mm=Math.max(0,Math.min(n2,made,Math.round(made/att*n2+(R()-0.5)*0.6))); poss.push({t:"ft",i,n:n2,m:mm,pts:mm}); made-=mm; att-=n2; }
      if(made>0){ for(const p of poss.filter(p=>p.t==="ft"&&p.i===i&&p.m<p.n)){ while(made>0&&p.m<p.n){ p.m++; p.pts++; made--; } } }
    });
    // overtime periods take plays whose points match each period exactly; everything else is regulation
    let pool=poss.slice(); const periodOf=new Map();
    for(let j=ot;j>=1;j--){
      const target=per[j][col]; const scoring=pool.filter(p=>p.pts>0);
      const pickI=target>0?pickExact(scoring,target):[]; const chosen=new Set((pickI||[]).map(i=>scoring[i]));
      const misc=pool.filter(p=>p.pts===0); const nm=Math.max(1,Math.round(misc.length*0.1));
      for(let q=0;q<nm&&misc.length;q++) chosen.add(misc.splice(Math.floor(R()*misc.length),1)[0]);
      chosen.forEach(p=>periodOf.set(p,j)); pool=pool.filter(p=>!chosen.has(p));
    }
    const byPeriod=[pool]; for(let j=1;j<=ot;j++) byPeriod.push(poss.filter(p=>periodOf.get(p)===j));
    byPeriod.forEach((L,j)=>{ for(let q=L.length-1;q>0;q--){ const x=Math.floor(R()*(q+1)); [L[q],L[x]]=[L[x],L[q]]; }
      const t0=j===0?0:2400+300*(j-1), len=j===0?2400:300;
      L.forEach((p,q)=>{ p.time=Math.min(t0+len-0.5,Math.max(t0+0.5,t0+((q+R()*0.9)/L.length)*len)); p.side=k; p.tid=tid; p.rows=rows; }); ev.push(...L); });
  }
  ev.sort((x,y)=>x.time-y.time);
  const rem={}; for(const [k,,rows] of sides) rem[k]={ast:rows.map(r=>r[7]), reb:rows.map(r=>r[6]), stl:rows.map(r=>r[8]), blk:rows.map(r=>r[9])};
  const pickW=(arr,excl)=>{ let tot=0; arr.forEach((v,i)=>{ if(i!==excl&&v>0) tot+=v; }); if(!tot) return -1; let x=R()*tot; for(let i=0;i<arr.length;i++){ if(i===excl||arr[i]<=0) continue; x-=arr[i]; if(x<=0) return i; } return -1; };
  let hs=0, as=0; const out=[];
  for(const e of ev){
    const me=e.side, op=me==="h"?"a":"h", rows=e.rows, orows=me==="h"?b.pa:b.ph, nm=last(rows[e.i][1]);
    let txt="", pts=0;
    if(e.t==="3m"||e.t==="2m"){ pts=e.t==="3m"?3:2; const ai=R()<0.55?pickW(rem[me].ast,e.i):-1; if(ai>=0) rem[me].ast[ai]--; txt=nm+(e.t==="3m"?[" hits a three"," buries a three"," drills it from deep"][Math.floor(R()*3)]:[" scores inside"," hits a jumper"," finishes at the rim"," knocks down a pull-up"][Math.floor(R()*4)])+(ai>=0?" ("+last(rows[ai][1])+" assist)":""); }
    else if(e.t==="3x"||e.t==="2x"){ let bl=""; if(e.t==="2x"&&R()<0.25){ const bi=pickW(rem[op].blk); if(bi>=0){ rem[op].blk[bi]--; bl=", blocked by "+last(orows[bi][1]); } }
      const off=R()<0.3; const ri=off?pickW(rem[me].reb):pickW(rem[op].reb); if(ri>=0) (off?rem[me]:rem[op]).reb[ri]--;
      txt=nm+(e.t==="3x"?" misses a three":" misses a shot")+bl+(ri>=0?". Rebound "+last((off?rows:orows)[ri][1])+(off?" (offensive)":""):""); }
    else if(e.t==="to"){ const si=R()<0.6?pickW(rem[op].stl):-1; if(si>=0) rem[op].stl[si]--; txt=nm+(si>=0?" is stripped by "+last(orows[si][1]):[" throws it away"," travels"," steps out of bounds"," is called for an offensive foul"][Math.floor(R()*4)]); }
    else if(e.t==="ft"){ pts=e.m; txt=nm+" makes "+e.m+" of "+e.n+" free throw"+(e.n>1?"s":""); }
    if(me==="h") hs+=pts; else as+=pts;
    out.push({time:e.time, side:me, i:e.i, pts, t:e.t, txt, hs, as});
  }
  return {b, ev:out, D, ot};
}
/* game clock: two 20-minute halves, then 5-minute overtimes */
function clock(t){ if(t<1200) return ["1st",1200-t]; if(t<2400) return ["2nd",2400-t]; const j=Math.floor((t-2400)/300)+1; return [j>1?j+"OT":"OT", 300-((t-2400)%300)]; }
function clockTxt(t){ const [p,r]=clock(Math.min(t,2400+299.99*9)); const c=Math.max(0,r); return p+" "+Math.floor(c/60)+":"+String(Math.floor(c%60)).padStart(2,"0"); }
let liveTimer=null;
function liveView(id){
  const g=G(), P=buildPBP(id); if(!P){ toast("No box score for that game."); return; }
  const b=P.b, TA=g.teams[b.a], TH=g.teams[b.h], D=P.D;
  modal(`<div class="kick" id="lvTag">${esc(b.tag||"Regular season")} · ${esc(fmtDate(b.d))}</div>
   <div class="lvbug"><div class="lvt">${chip(b.a)} <span class="lvn">${esc(TA.sh)}</span> <span class="lvs" id="lvA">0</span></div><div class="lvc"><div id="lvClock">1st 20:00</div><div class="small muted" id="lvState">1st half</div></div><div class="lvt" style="justify-content:flex-end"><span class="lvs" id="lvH">0</span> <span class="lvn">${esc(TH.sh)}</span> ${chip(b.h)}</div></div>
   <div class="small" style="margin:4px 0 2px">Win probability</div><div class="lvwp"><i id="lvWP" style="background:${tcol(TA)}"></i><b style="background:${tcol(TH)}"></b></div><div class="row small" style="justify-content:space-between"><span id="lvWPa"></span><span id="lvWPh"></span></div>
   <div class="row" style="gap:6px;margin:10px 0"><button class="b sm red" id="lvPlay">Pause</button><button class="b sm" data-sp="1">1x</button><button class="b sm" data-sp="3">3x</button><button class="b sm" data-sp="8">8x</button><button class="b sm" id="lvEnd">Skip to final</button><button class="b sm" id="lvBox" style="display:none">Box score</button></div>
   <div class="grid g2"><div><h3>Play by play</h3><div id="lvFeed" class="lvfeed"></div></div><div><h3>Leaders</h3><div id="lvLead"></div><h3>Team stats</h3><div id="lvStats"></div></div></div>`);
  const m=document.querySelector(".modal:last-child"); const box=m.querySelector(".box"); box.style.maxWidth="980px";
  let t=0, k=0, sp=1, paused=false; const stops=[1200]; for(let j=0;j<P.ot;j++) stops.push(2400+300*j); const done=new Set(); const N=P.ev.length;
  const neutral = b.nt!=null ? !!b.nt : !!b.tag;
  const pre = neutral ? 0 : C.homeEdge(TH);
  const Phi=x=>1/(1+Math.exp(-1.702*x));
  const draw=()=>{
    const e=k>0?P.ev[k-1]:{hs:0,as:0};
    m.querySelector("#lvA").textContent=e.as; m.querySelector("#lvH").textContent=e.hs;
    m.querySelector("#lvClock").textContent=k>=N&&t>=D?"Final"+(P.ot?(P.ot>1?" ("+P.ot+"OT)":" (OT)"):""):clockTxt(t);
    const end=t<2400?2400:2400+300*(Math.floor((t-2400)/300)+1); const left=Math.max(0,end-t), r=left/2400, sd=11*Math.sqrt(r)+0.05;
    const p=(k>=N&&t>=D)?(e.hs>e.as?1:0):Phi((e.hs-e.as+pre*r)/sd);
    m.querySelector("#lvWP").style.width=Math.round((1-p)*100)+"%"; m.querySelector("#lvWPa").textContent=TA.sh+" "+Math.round((1-p)*100)+"%"; m.querySelector("#lvWPh").textContent=TH.sh+" "+Math.round(p*100)+"%";
    const feed=P.ev.slice(Math.max(0,k-14),k).reverse().map(x=>{ const T=x.side==="h"?TH:TA; return `<div class="lvrow${x.pts?" sc":""}"><span class="small muted">${clockTxt(x.time)}</span> ${chip(T.id)} ${esc(x.txt)}${x.pts?` <b>${x.as}-${x.hs}</b>`:""}</div>`; }).join("");
    m.querySelector("#lvFeed").innerHTML=feed||'<div class="muted small">Tip-off.</div>';
    const S={a:{pts:{},fgm:0,fga:0,tpm:0,tpa:0,to:0},h:{pts:{},fgm:0,fga:0,tpm:0,tpa:0,to:0}};
    for(let j=0;j<k;j++){ const x=P.ev[j], s=S[x.side]; if(x.pts) s.pts[x.i]=(s.pts[x.i]||0)+x.pts; if(x.t==="3m"||x.t==="2m"){ s.fgm++; s.fga++; } if(x.t==="3x"||x.t==="2x") s.fga++; if(x.t==="3m"){ s.tpm++; s.tpa++; } if(x.t==="3x") s.tpa++; if(x.t==="to") s.to++; }
    const lead=(sd2,rows,T)=>{ const L=Object.entries(S[sd2].pts).sort((x,y)=>y[1]-x[1]).slice(0,3); return `<div class="small" style="margin-bottom:6px">${chip(T.id)} ${L.map(([i,v])=>esc(rows[i][1])+" "+v).join(" · ")||"-"}</div>`; };
    m.querySelector("#lvLead").innerHTML=lead("a",b.pa,TA)+lead("h",b.ph,TH);
    const row=(l,f)=>`<tr><td>${l}</td><td class="n">${f(S.a)}</td><td class="n">${f(S.h)}</td></tr>`;
    m.querySelector("#lvStats").innerHTML=`<table class="t"><thead><tr><th></th><th class="n">${esc(TA.ab)}</th><th class="n">${esc(TH.ab)}</th></tr></thead><tbody>${row("FG",s=>s.fgm+"-"+s.fga)}${row("3PT",s=>s.tpm+"-"+s.tpa)}${row("Turnovers",s=>s.to)}</tbody></table>`;
    if(k>=N&&t>=D){ m.querySelector("#lvState").textContent=(e.hs>e.as?TH.sh:TA.sh)+" wins"; m.querySelector("#lvBox").style.display=""; m.querySelector("#lvPlay").style.display="none"; }
  };
  const stop=()=>{ if(liveTimer){ clearInterval(liveTimer); liveTimer=null; } };
  const tick=()=>{ if(paused) return; t+=2*sp;
    for(const s0 of stops){ if(!done.has(s0) && t>=s0){ t=s0; done.add(s0); paused=true;
      const e=k>0?P.ev[k-1]:{hs:0,as:0}; while(k<N && P.ev[k].time<=t) k++;
      m.querySelector("#lvState").textContent = s0===1200 ? "Halftime" : s0===2400 ? "Tied at the end of regulation" : "Tied after overtime";
      m.querySelector("#lvPlay").textContent = s0===1200 ? "Start 2nd half" : "Start overtime"; draw(); return; } }
    while(k<N && P.ev[k].time<=t) k++; if(t>=D){ t=D; k=N; stop(); } draw(); };
  m.querySelector("#lvPlay").onclick=()=>{ paused=!paused; m.querySelector("#lvPlay").textContent=paused?"Resume":"Pause"; if(!paused) m.querySelector("#lvState").textContent=t>=2400?"Overtime":t>=1200?"2nd half":"1st half"; };
  m.querySelectorAll("[data-sp]").forEach(x=>x.onclick=()=>{ sp=+x.dataset.sp; m.querySelectorAll("[data-sp]").forEach(y=>y.classList.toggle("red",y===x)); });
  m.querySelector("[data-sp='1']").classList.add("red");
  m.querySelector("#lvEnd").onclick=()=>{ t=D; k=N; stop(); draw(); };
  m.querySelector("#lvBox").onclick=()=>{ m.remove(); stop(); boxModal(id); };
  const close=()=>{ stop(); render(); };
  m.querySelector(".x").addEventListener("click",close); m.addEventListener("click",e=>{ if(e.target===m) close(); });
  stop(); draw(); liveTimer=setInterval(tick,50);
}
function watchNext(){
  const g=G(); if(!C.userHasNext()){ toast("You don't have another game this round."); return; }
  const id=C.playToNextGame(); render();
  if(id) liveView(id); else toast("No game for you this round (a bye, or you're out).");
}

/* ---------- recruiting history ---------- */
function recruitHist(){
  const g=G(); const yrs=Object.keys(g.recHist||{}).map(Number).sort((a,b)=>b-a);
  const status=pid=>{ const P=pid&&g.players[pid]; if(!P) return '<span class="muted">Left the program</span>';
    if(P.tid===g.user) return "On your roster · "+ovrc(P.ovr)+" "+P.cls; if(P.gone) return esc(P.gone[0].toUpperCase()+P.gone.slice(1)); if(P.tid) return "Transferred to "+chip(P.tid)+" "+tlink(P.tid); return "In the portal"; };
  V().innerHTML=`<div class="row"><h2 style="flex:1">Your recruiting history</h2><button class="b sm" id="rBack">Back to recruits</button></div>
  <p class="small muted">Every class you signed, how each player turned out, and the targets who picked someone else. A class is saved on signing day.</p>
  ${yrs.length?yrs.map(y=>{ const h=g.recHist[y]; return `<div class="card" style="margin:10px 0"><div class="row"><h3 style="flex:1;margin:0">Class of ${y} · ${tlink(h.team)}</h3><b>${h.rank?"No. "+h.rank+" class":"Unranked"}</b>${h.pts?`<span class="small muted">${h.pts} pts</span>`:""}</div>
    <div class="tw"><table class="t"><thead><tr><th class="n">Rk</th><th>Stars</th><th>Signee</th><th>Pos</th><th>From</th><th class="n">Rating then</th><th>Now</th></tr></thead><tbody>${h.signed.map(r=>`<tr><td class="n">${r.juco?"JUCO":r.rk}</td><td>${r.rk?starsH(r.rk):""}</td><td>${r.pid&&g.players[r.pid]?plink(g.players[r.pid]):esc(r.n)}</td><td>${r.pos}</td><td class="small">${esc(r.st||"")}</td><td class="n">${r.ovr}</td><td class="small">${status(r.pid)}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">Nobody signed.</td></tr>'}</tbody></table></div>
    ${h.lost.length?`<div class="small" style="margin-top:6px"><b>Got away:</b> ${h.lost.map(x=>`No. ${x[2]} ${esc(x[0])} (${x[1]}) to ${chip(x[3])} ${esc(g.teams[x[3]]?g.teams[x[3]].sh:"")}`).join(" · ")}</div>`:""}</div>`; }).join(""):'<p class="muted">Your first class is saved after signing day at the end of this season.</p>'}`;
  $("#rBack").onclick=()=>{ rView="players"; recruit(); wire(); };
}

window.CBBUI={render, pickScreen, liveView, buildPBP};
boot();
})();
