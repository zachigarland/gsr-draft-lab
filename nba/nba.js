/* NBA section script: sortable and filterable tables, CSV download, live ESPN feeds. */
(function(){
const me=document.currentScript,BASE=me?me.src.replace(/nba\.js.*$/,""):"../nba/";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const nz=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const slug=s=>nz(s).replace(/['.]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const AB={GS:"GSW",NO:"NOP",NY:"NYK",SA:"SAS",UTAH:"UTA",WSH:"WAS",UTA:"UTA",PHO:"PHX",BRK:"BKN",CHO:"CHA"};
const ab=a=>AB[a]||a;
const COL={ATL:"#E03A3E",BOS:"#007A33",BKN:"#111111",CHA:"#1D1160",CHI:"#CE1141",CLE:"#860038",DAL:"#00538C",DEN:"#0E2240",DET:"#C8102E",GSW:"#1D428A",HOU:"#CE1141",IND:"#002D62",LAC:"#C8102E",LAL:"#552583",MEM:"#5D76A9",MIA:"#98002E",MIL:"#00471B",MIN:"#0C2340",NOP:"#0C2340",NYK:"#006BB6",OKC:"#007AC1",ORL:"#0077C0",PHI:"#006BB6",PHX:"#1D1160",POR:"#E03A3E",SAC:"#5A2D81",SAS:"#111111",TOR:"#CE1141",UTA:"#3E2680",WAS:"#002B5C"};
const chip=a=>COL[a]?`<a class="nba" style="background:${COL[a]}" href="${BASE}teams/${a.toLowerCase()}/">${a}</a>`:esc(a||"");
const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
const API="https://site.api.espn.com/apis/site/v2/sports/basketball/nba/";
window.NBA={BASE,esc,nz,slug,ab,COL,chip,get,API,$,$$};

/* ---------- tables ---------- */
const val=td=>{if(!td)return -Infinity;let v=td.dataset.v;if(v===undefined)v=td.textContent.trim();if(v===""||v==="-"||v==="–")return -Infinity;
  if(/^\d{4}-\d\d-\d\d/.test(v))return Date.parse(v);
  let m=v.match(/^(\d+)-(\d+)$/);if(m)return m[1]/((+m[1]+ +m[2])||1);
  m=v.replace(/[$,%\s+]/g,"").match(/^(-?\d*\.?\d+)([MKB]?)/);if(m&&/^[-+$.\d]/.test(v))return m[1]*({M:1e6,K:1e3,B:1e9}[m[2]]||1);
  return nz(v)};
function setup(t){
  if(t.dataset.js)return;t.dataset.js=1;
  const body=t.tBodies[0],ths=$$("thead th",t),rank=t.dataset.rank;let rows=[...body.rows];
  const bar=$(`.nt-bar[data-for="${t.id}"]`),q=bar&&$(".nt-q",bar),fs=bar?$$(".nt-f",bar):[],n=bar&&$(".nt-n",bar);
  let limit=+t.dataset.limit||0,more=null;
  const apply=()=>{const s=q?nz(q.value.trim()):"",f=fs.map(x=>[+x.dataset.c,x.value]).filter(x=>x[1]);let c=0,shown=0;
    const cap=limit&&!s&&!f.length?limit:0;
    for(const r of body.rows){const hit=(!s||nz(r.textContent).includes(s))&&f.every(([i,v])=>{const x=r.cells[i];if(!x)return false;const tx=x.textContent.trim();return tx===v||tx.split(/[\/,·]\s*/).includes(v)});
      if(hit)c++;const show=hit&&(!cap||c<=cap);r.classList.toggle("hid",!show);if(show){shown++;if(rank&&r.cells[0])r.cells[0].textContent=c}}
    if(n)n.textContent=(cap&&c>cap?`${shown} of ${c}`:c)+(c===1?" row":" rows");
    if(more)more.hidden=!(cap&&c>cap)};
  if(limit&&rows.length>limit){more=document.createElement("button");more.type="button";more.className="more";more.textContent=`Show all ${rows.length}`;more.onclick=()=>{limit=0;apply();fit()};t.parentElement.after(more)}
  const sort=(i,dir)=>{rows.sort((a,b)=>{const x=val(a.cells[i]),y=val(b.cells[i]);if(x===-Infinity&&y===-Infinity)return 0;if(x===-Infinity)return 1;if(y===-Infinity)return -1;const c=typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y));return dir*c});
    const fr=document.createDocumentFragment();rows.forEach(r=>fr.appendChild(r));body.appendChild(fr);ths.forEach((h,j)=>{h.classList.toggle("so",j===i);h.classList.toggle("up",j===i&&dir===1);h.setAttribute("aria-sort",j===i?(dir===1?"ascending":"descending"):"none")});apply()};
  if(!t.classList.contains("nosort"))ths.forEach((h,i)=>{if(rank&&i===0)return;h.tabIndex=0;let d=0;const go=()=>{const num=h.classList.contains("n");d=h.classList.contains("so")?(h.classList.contains("up")?-1:1):(num?-1:1);sort(i,d)};h.addEventListener("click",go);h.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}})});
  if(q)q.addEventListener("input",apply);fs.forEach(f=>f.addEventListener("change",apply));
  const cs=bar&&$(".nt-csv",bar);if(cs)cs.onclick=()=>{const c=s=>`"${s.replace(/\s+/g," ").trim().replace(/"/g,'""')}"`;const out=[ths.map(h=>c(h.textContent)).join(",")];for(const r of body.rows)if(!r.classList.contains("hid")||limit)out.push([...r.cells].map(x=>c(x.textContent)).join(","));
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([out.join("\n")],{type:"text/csv"}));a.download=(document.title.split("|")[0].trim()||"table").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".csv";document.body.appendChild(a);a.click();a.remove()};
  if(q){const u=new URLSearchParams(location.search).get("q");if(u)q.value=u}
  fs.forEach(f=>{const u=new URLSearchParams(location.search).get(f.getAttribute("aria-label").toLowerCase().split(" ").pop());if(u&&[...f.options].some(o=>o.value===u))f.value=u});
  apply()}
function fit(){$$(".ntw").forEach(w=>{w.classList.remove("fit");const t=$(".nt",w);if(t&&t.scrollWidth<=w.clientWidth+1)w.classList.add("fit");else if(!w.hasAttribute("tabindex")){w.tabIndex=0;w.setAttribute("role","region");w.setAttribute("aria-label","Scrollable table")}})}
window.NBA.setup=setup;window.NBA.fit=fit;

/* ---------- live scores ---------- */
const etDay=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const nice=(s,o)=>new Date(s+"T12:00:00Z").toLocaleDateString("en-US",Object.assign({timeZone:"UTC"},o||{weekday:"long",month:"long",day:"numeric"}));
const add=(s,n)=>{const d=new Date(s+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function card(e){const c=e.competitions[0],st=e.status||c.status,s=st.type.state,t=[...c.competitors].sort((a,b)=>a.homeAway==="away"?-1:1);
  const when=s==="pre"?new Date(e.date).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):(st.type.shortDetail||st.type.detail);
  const tv=(c.broadcasts||[]).flatMap(b=>b.names||[]).slice(0,2).join(", ");
  const note=(c.notes||[])[0];
  return `<a class="gm" href="${BASE}game/?id=${e.id}"><span class="s${s==="in"?" live":""}"><span>${esc(when)}</span><span>${esc(note&&note.headline?note.headline.replace("NBA Cup - ",""):tv)}</span></span>`+t.map(x=>`<span class="r${x.winner?" w":""}"><span>${esc(ab(x.team.abbreviation))}<em>${esc(((x.records||[])[0]||{}).summary||"")}</em></span><span>${s==="pre"?"":esc(x.score)}</span></span>`).join("")+"</a>"}
async function strip(el){try{const d=await get(API+"scoreboard");el.innerHTML=d.events.length?d.events.map(card).join(""):'<span class="empty">No games today.</span>';if(d.events.some(e=>e.status.type.state==="in"))setTimeout(()=>strip(el),30000)}catch(e){el.innerHTML='<span class="empty">Live scores are not loading right now.</span>'}}
async function scores(el){let day=new URLSearchParams(location.search).get("d");if(!/^\d{4}-\d\d-\d\d$/.test(day||""))day=etDay(new Date(Date.now()-5*36e5));let tm=null;
  el.innerHTML='<div class="dnav"><button type="button" data-n="-1">Previous</button><b></b><button type="button" data-n="1">Next</button><input type="date" aria-label="Pick a date"></div><div class="gms"></div>';
  const load=async quiet=>{clearTimeout(tm);$("b",el).textContent=nice(day);$("input",el).value=day;const g=$(".gms",el);if(!quiet)g.innerHTML='<p class="empty">Loading games.</p>';const want=day;
    try{const d=await get(API+"scoreboard?dates="+day.replace(/-/g,""));if(want!==day)return;g.innerHTML=d.events.length?d.events.map(card).join(""):'<p class="empty">No games on this date.</p>';if(d.events.some(e=>e.status.type.state==="in"))tm=setTimeout(()=>load(true),20000)}catch(e){g.innerHTML='<p class="empty">Scores are not loading right now. Try again in a minute.</p>'}};
  $$("button",el).forEach(b=>b.onclick=()=>{day=add(day,+b.dataset.n);history.replaceState(null,"","?d="+day);load()});$("input",el).onchange=e=>{if(e.target.value){day=e.target.value;history.replaceState(null,"","?d="+day);load()}};load()}

/* ---------- live box score page ---------- */
async function game(el){const id=new URLSearchParams(location.search).get("id");if(!/^\d+$/.test(id||"")){el.innerHTML='<p class="empty">Pick a game from the scores page.</p>';return}
  try{const d=await get(API+"summary?event="+id),c=d.header.competitions[0],st=c.status.type,t=[...c.competitors].sort((a,b)=>a.homeAway==="away"?-1:1);
    const nm=x=>x.team.displayName;document.title=`${nm(t[0])} at ${nm(t[1])} box score | Gar's Front Office`;
    const h=document.querySelector(".nhd h1");if(h)h.textContent=`${t[0].team.name} at ${t[1].team.name}`;
    let o=`<p class="${st.state==="in"?"neg":""}"><b>${esc(st.detail)}</b>. ${nice(etDay(new Date(c.date)),{weekday:"long",month:"long",day:"numeric",year:"numeric"})}${d.gameInfo&&d.gameInfo.venue?". "+esc(d.gameInfo.venue.fullName):""}${d.gameInfo&&d.gameInfo.attendance?". Attendance "+d.gameInfo.attendance.toLocaleString():""}.</p>`;
    const ls=t[0].linescores||[];if(ls.length)o+=`<div class="ntw fit"><table class="nt nosort"><thead><tr><th>Team</th>${ls.map((_,i)=>`<th class="n">${i<4?i+1:"OT"+(i>4?i-3:"")}</th>`).join("")}<th class="n">Total</th></tr></thead><tbody>${t.map(x=>`<tr><td>${chip(ab(x.team.abbreviation))} ${esc(nm(x))}</td>${(x.linescores||[]).map(l=>`<td class="n">${esc(l.displayValue)}</td>`).join("")}<td class="n"><b>${esc(x.score)}</b></td></tr>`).join("")}</tbody></table></div>`;
    else o+=`<h2>${esc(nm(t[0]))} at ${esc(nm(t[1]))}</h2>`;
    for(const b of ((d.boxscore||{}).players||[])){const s=b.statistics[0];if(!s)continue;const keep=s.labels.map((l,i)=>i);
      const row=a=>{const nmz=a.athlete.displayName;return a.didNotPlay||!a.stats.length?`<tr class="sub"><td>${esc(nmz)}</td><td colspan="${keep.length}">${esc(a.reason?a.reason.toLowerCase().replace(/^./,m=>m.toUpperCase()):"Did not play")}</td></tr>`:`<tr><td><a class="pn" href="${BASE}players/${slug(nmz)}/">${esc(nmz)}</a>${a.starter?"":" <span class=\"tg\">Bench</span>"}</td>${keep.map(i=>`<td class="n">${esc(a.stats[i])}</td>`).join("")}</tr>`};
      o+=`<div class="nsec"><h2>${esc(b.team.displayName)}</h2><a href="${BASE}teams/${ab(b.team.abbreviation).toLowerCase()}/">Team page</a></div><div class="ntw"><table class="nt nosort"><thead><tr><th>Player</th>${keep.map(i=>`<th class="n">${esc(s.labels[i])}</th>`).join("")}</tr></thead><tbody>${s.athletes.map(row).join("")}</tbody>${s.totals&&s.totals.length?`<tfoot><tr><td>Team</td>${keep.map(i=>`<td class="n">${esc(s.totals[i]||"")}</td>`).join("")}</tr></tfoot>`:""}</table></div>`}
    const ts=(d.boxscore||{}).teams||[];if(ts.length===2&&ts[0].statistics.length>3){o+='<div class="nsec"><h2>Team stats</h2></div><div class="ntw fit"><table class="nt nosort"><thead><tr><th>Stat</th>'+ts.map(x=>`<th class="n">${esc(ab(x.team.abbreviation))}</th>`).join("")+"</tr></thead><tbody>"+ts[0].statistics.map((s,i)=>`<tr><td>${esc(s.label)}</td><td class="n">${esc(s.displayValue)}</td><td class="n">${esc((ts[1].statistics[i]||{}).displayValue)}</td></tr>`).join("")+"</tbody></table></div>"}
    if(d.officials||((d.gameInfo||{}).officials||[]).length)o+=`<p class="nnote">Officials: ${esc(((d.gameInfo||{}).officials||[]).map(x=>x.displayName).join(", "))}.</p>`;
    el.innerHTML=o;fit();if(st.state==="in")setTimeout(()=>game(el),25000)}catch(e){el.innerHTML='<p class="empty">This box score is not loading right now.</p>'}}

/* ---------- headlines, transactions, injuries ---------- */
const ago=s=>{const m=(Date.now()-new Date(s))/6e4;return m<60?Math.max(1,Math.round(m))+" min ago":m<1440?Math.round(m/60)+" hr ago":new Date(s).toLocaleDateString("en-US",{month:"short",day:"numeric"})};
async function news(el){const n=el.dataset.n||20,t=el.dataset.team;try{const d=await get(API+"news?limit="+n+(t?"&team="+t:""));const a=(d.articles||[]).filter(x=>x.links&&x.links.web&&x.type!=="Media").slice(0,+n);
  el.innerHTML=a.length?a.map(x=>`<li><a href="${esc(x.links.web.href)}" rel="noopener">${esc(x.headline)}</a><span class="m">ESPN, ${ago(x.published)}</span></li>`).join(""):'<li class="empty">No headlines right now.</li>'}catch(e){el.innerHTML='<li class="empty">Headlines are not loading right now.</li>'}}
async function pnews(el){try{const d=await get(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${el.dataset.id}/overview`);const a=(d.news||[]).slice(0,6);if(!a.length){el.closest("section").hidden=true;return}
  el.innerHTML=a.map(x=>`<li><a href="${esc((x.links&&x.links.web&&x.links.web.href)||x.link||"#")}" rel="noopener">${esc(x.headline)}</a><span class="m">ESPN, ${ago(x.published||x.lastModified)}</span></li>`).join("")}catch(e){el.closest("section").hidden=true}}
async function tx(el){try{const d=await get(API+"transactions?limit=60");const since=el.dataset.since,a=(d.transactions||[]).filter(x=>etDay(new Date(x.date))>since);if(!a.length)return;
  const b=el.tBodies[0];a.reverse().forEach(x=>{const r=b.insertRow(0),t=ab((x.team||{}).abbreviation);r.innerHTML=`<td data-v="${etDay(new Date(x.date))}">${nice(etDay(new Date(x.date)),{month:"short",day:"numeric",year:"numeric"})}</td><td>${chip(t)}</td><td class="w">${esc(x.description)}</td>`})}catch(e){}}
async function inj(el){try{const d=await get(API+"injuries");const T={};(d.injuries||[]).forEach(t=>(t.injuries||[]).forEach(x=>{const a=ab(((x.athlete||{}).team||{}).abbreviation||"");(T[t.displayName]=T[t.displayName]||[]).push([a,x])}));
  let o="";for(const k of Object.keys(T).sort()){o+=`<tr class="sep"><td colspan="5">${esc(k)}</td></tr>`+T[k].map(([a,x])=>{const q=x.details||{},p=[q.side&&q.side!=="Not Specified"?q.side:"",q.type||""].join(" ").trim();return `<tr><td><a class="pn" href="${BASE}players/${slug(x.athlete.displayName)}/">${esc(x.athlete.displayName)}</a></td><td>${esc(((x.athlete||{}).position||{}).abbreviation||"")}</td><td>${esc(x.status)}</td><td>${esc(p)}</td><td data-v="${esc(q.returnDate||"")}">${q.returnDate?nice(q.returnDate,{month:"short",day:"numeric"}):"-"}</td></tr>`}).join("")}
  if(o){el.tBodies[0].innerHTML=o;const s=$("#inj-src");if(s)s.textContent="Live from ESPN."}}catch(e){}}
/* ---------- standings: overwrite wins, losses and streaks with the live table ---------- */
async function stand(els){try{const d=await get("https://site.api.espn.com/apis/v2/sports/basketball/nba/standings?season=2027");const S={};(d.children||[]).forEach(c=>c.standings.entries.forEach(e=>{const s={};e.stats.forEach(x=>s[x.name]=x);S[ab(e.team.abbreviation)]=s}));
  els.forEach(t=>{const map={w:"wins",l:"losses",pct:"winPercent",gb:"gamesBehind",strk:"streak"};let ch=false;
    [...t.tBodies[0].rows].forEach(r=>{const s=S[r.dataset.t];if(!s)return;$$("[data-k]",r).forEach(c=>{const v=s[map[c.dataset.k]];if(v&&v.displayValue!==undefined&&c.textContent!==v.displayValue){c.textContent=c.dataset.k==="gb"&&v.displayValue==="-"?"-":v.displayValue;ch=true}})});
    if(ch&&t.dataset.order){const rs=[...t.tBodies[0].rows].sort((a,b)=>{const x=S[a.dataset.t],y=S[b.dataset.t];return (x.playoffSeed?x.playoffSeed.value:99)-(y.playoffSeed?y.playoffSeed.value:99)});rs.forEach((r,i)=>{t.tBodies[0].appendChild(r);if(r.cells[0].dataset.k==="sd")r.cells[0].textContent=i+1;r.classList.toggle("cut",i===5||i===9)})}});
  $$(".live-asof").forEach(x=>x.textContent="Records are live from ESPN.")}catch(e){}}
/* team schedule: fill results that finished after the last build */
async function sched(el){try{const d=await get(API+"teams/"+el.dataset.id+"/schedule");const E={};(d.events||[]).forEach(e=>E[e.id]=e);$$("tr[data-g]",el).forEach(r=>{const e=E[r.dataset.g],c=$("[data-res]",r);if(!e||!c||c.textContent.trim()!=="")return;const k=e.competitions[0];if(!k.status.type.completed)return;const us=k.competitors.find(x=>x.team.id===el.dataset.id),op=k.competitors.find(x=>x.team.id!==el.dataset.id);if(us&&op&&us.score)c.innerHTML=`<a href="${BASE}game/?id=${e.id}"><b class="${us.winner?"pos":"neg"}">${us.winner?"W":"L"}</b> ${us.score.displayValue}-${op.score.displayValue}</a>`})}catch(e){}}

function boot(){$$("table.nt").forEach(setup);fit();addEventListener("resize",fit);setTimeout(fit,900);
  $$("[data-live]").forEach(el=>{const k=el.dataset.live;({strip,scores,game,news,pnews,tx,inj,sched}[k]||(()=>{}))(el)});
  const s=$$("table[data-stand]");if(s.length)stand(s);
  const cur=$(".nnav [aria-current=true]");if(cur)cur.parentElement.scrollLeft=Math.max(0,cur.offsetLeft-40);const c2=$(".nsub [aria-current=page]");if(c2)c2.parentElement.scrollLeft=Math.max(0,c2.offsetLeft-40);
  document.dispatchEvent(new Event("nba-ready"))}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
