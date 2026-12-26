/* Roster manager: one team's cap sheet for six seasons, with waivers, stretches, options, signings and trades. */
(function(){
const M=v=>{const a=Math.abs(v),s=v<0?"-":"";return a>=1e6?`${s}$${(a/1e6).toFixed(1)}M`:a>=1e3?`${s}$${Math.round(a/1e3)}K`:`${s}$${Math.round(a)}`},F=v=>(v<0?"-$":"$")+Math.abs(Math.round(v)).toLocaleString();
const Y=[2027,2028,2029,2030,2031,2032],SE=y=>`${y-1}-${String(y).slice(2)}`,OP={P:"player option",T:"team option",M:"mutual option",E:"early termination"};
const HOW={bird:["Bird rights",5,8],room:["Cap room",4,5],mle:["Mid-level exception",4,5],tax:["Taxpayer mid-level",2,5],rmle:["Room exception",3,5],bae:["Bi-annual exception",2,5],min:["Minimum",2,5],ext:["Extension",5,8]};
let D,P,N,NAMES,S,ed=null;const blank=t=>({t:t||"",w:{},b:{},o:{},n:[],x:[],h:0});
const AMT=(k,y)=>({mle:15044000,tax:6064000,rmle:9366000,bae:5477000}[k]||0)*D.cap[y][0]/D.cap[2027][0];
function dead(p,mode,back){ // cap charges left behind, by season
  const g={};let left=p.gt||0;p.y.forEach((z,i)=>{const v=Math.min(left,z[1]);left-=v;g[z[0]]=i===0?(p.ng?Math.round(z[1]*(D.days-D.left)/D.days):z[1]):p.ng||z[2]==="T"?0:z[2]==="P"||z[2]==="M"?z[1]:v});
  const tot=Object.values(g).reduce((a,b)=>a+b,0);if(back&&tot){const f=Math.max(0,1-back/tot);for(const y in g)g[y]=Math.round(g[y]*f)}
  const o={};if(mode!=="str"){for(const y in g)if(g[y])o[y]=g[y];return{o,end:0}}
  const fut=Object.keys(g).map(Number).filter(y=>y>2027&&g[y]),R=fut.reduce((a,y)=>a+g[y],0),n=fut.length*2+1;o[2027]=g[2027];if(R)for(let i=0;i<n;i++)o[2028+i]=Math.round(R/n);return{o,end:R?2027+n:0,per:R?Math.round(R/n):0}}
function deal(d){const o={};for(let i=0;i<d.y;i++)o[d.s+i]=Math.round(d.a*(1+d.r/100*i));return o}
function sheet(){
  const T=D.T[S.t],rows=[],gone=[],notes=[];
  D.P.filter(p=>p.t===S.t).forEach(p=>{if(p.two){rows.push({p,two:1,c:{}});return}const a=S.w[p.s];
    if(a==="cut"||a==="str"){const x=dead(p,a,S.b[p.s]);gone.push({p,a,c:x.o,x});if(a==="str"){if(!x.per)notes.push(`${p.n} has nothing guaranteed past this season, so stretching him changes nothing.`);else notes.push(`${p.n} counts ${M(x.per)} a year through ${SE(x.end)}.`)}return}
    if(a==="out"){gone.push({p,a,c:{}});return}
    const c={},t={};for(const z of p.y){if(z[2]&&S.o[p.s])  {t[z[0]]="D"+z[2];break}c[z[0]]=z[1];if(z[2])t[z[0]]=z[2]}rows.push({p,c,t})});
  S.x.forEach(s=>{const p=P[s];if(p&&!p.two){const c={},t={};p.y.forEach(z=>{c[z[0]]=z[1];if(z[2])t[z[0]]=z[2]});rows.push({p,c,t,tr:1})}});
  const base={};Y.forEach(y=>base[y]=T.dead[y-2027]||0);
  const pay={},cnt={};Y.forEach(y=>{pay[y]=base[y]+rows.reduce((a,r)=>a+(r.c[y]||0),0)+gone.reduce((a,g)=>a+(g.c[y]||0),0);cnt[y]=rows.filter(r=>r.c[y]).length});
  let hard=T.hc;const used={mle:T.mle[0]==="room"?0:15044000-T.mle[1],bae:T.bae?0:5477000,tax:0,rmle:0};
  const sg=S.n.map((d,i)=>{const c=deal(d),[C,TX,A1,A2]=D.cap[d.s],before=pay[d.s],nm=d.n||"The new player";for(const y in c)if(pay[y]!==undefined){pay[y]+=c[y];cnt[y]++}
    const after=pay[d.s],sn=SE(d.s),L=HOW[d.e];
    if(d.y>L[1])notes.push(`${nm}: ${L[0].toLowerCase()} deals run at most ${L[1]} years.`);if(d.r>L[2])notes.push(`${nm}: raises with ${L[0].toLowerCase()} top out at ${L[2]} percent.`);
    if(d.e==="room"&&after>C)notes.push(`${nm} does not fit in ${sn} cap room. The team would be ${M(after-C)} over the cap.`);
    if(["mle","tax","rmle","bae"].includes(d.e)){const lim=AMT(d.e,d.s)-(d.s===2027?used[d.e==="tax"?"mle":d.e]||0:0);if(d.a>lim+1)notes.push(`${nm}: ${lim>1e5?`only ${M(lim)} of the ${L[0].toLowerCase()} is left`:`the ${L[0].toLowerCase()} is used up`}${d.s===2027?"":` in ${sn}`}.`);if(d.s===2027)used[d.e==="tax"?"mle":d.e]+=d.a;
      const line=d.e==="tax"?A2:d.e==="rmle"?0:A1;if(line){if(after>line)notes.push(`${nm}: the ${L[0].toLowerCase()} hard-caps the team at the ${d.e==="tax"?"second":"first"} apron in ${sn}, and it would be ${M(after-line)} over.`);else if(d.s===2027)hard=hard?Math.min(hard,d.e==="tax"?2:1):d.e==="tax"?2:1}
      if(d.e==="rmle"&&before>C)notes.push(`${nm}: only teams that used cap room have the room exception.`)}
    return{d,i,c}});
  if(hard){const l=D.cap[2027][hard+1];if(pay[2027]>l+1)notes.push(`The team is hard-capped at the ${hard===1?"first":"second"} apron this season and is ${M(pay[2027]-l)} over it.`)}
  Y.slice(1).forEach(y=>{const s=gone.filter(g=>g.a==="str").reduce((a,g)=>a+(g.c[y]||0),0);if(s>.15*D.cap[y][0])notes.push(`Stretched money in ${SE(y)} is more than 15 percent of the cap, which the league does not allow.`)});
  if(cnt[2027]>15)notes.push(`${cnt[2027]} players this season. The limit is 15, so ${cnt[2027]-15} has to go.`);if(cnt[2027]<14)notes.push(`${cnt[2027]} players this season. The team has two weeks to get back to 14.`);
  const holds={};let H=0;if(S.h)rows.forEach(r=>{if(!r.two&&r.p.h&&!r.c[2028]&&!S.n.some(d=>d.n===r.p.n)){holds[r.p.s]=r.p.h;H+=r.p.h}});
  return{T,rows,gone,sg,pay,cnt,notes,hard,holds,H,base}}
const lab=(v,y)=>{const[C,T,A,B]=D.cap[y];return v>B?["Second apron","a2"]:v>A?["First apron","a1"]:v>T?["Tax","tx"]:v>C?["Over cap",""]:["Cap room","k"]};
function form(){if(!ed)return"";const d=ed,L=HOW[d.e];const{esc}=N,tot=Object.values(deal(d)).reduce((a,b)=>a+b,0);
  return `<section class="box" id="ed"><h3>${d.i!=null?"Edit deal":d.own?"Re-sign "+esc(d.n):"Sign a player"}</h3><div class="frow">
  ${d.own?"":`<label class="fld">Player<input id="en" list="fa" value="${esc(d.n)}" placeholder="Name" autocomplete="off"></label>`}
  <label class="fld">Using<select id="ee">${Object.entries(HOW).filter(([k])=>k!=="ext").map(([k,v])=>`<option value="${k}" ${k===d.e?"selected":""}>${v[0]}</option>`).join("")}</select></label>
  <label class="fld">First season<select id="es">${Y.map(y=>`<option value="${y}" ${y===d.s?"selected":""}>${SE(y)}</option>`).join("")}</select></label>
  <label class="fld">First-year salary<input id="ea" type="number" step="100000" min="0" value="${Math.round(d.a)}"></label>
  <label class="fld">Years<select id="ey">${[1,2,3,4,5].map(n=>`<option ${n===d.y?"selected":""}>${n}</option>`).join("")}</select></label>
  <label class="fld">Raises<select id="er">${[8,5,0,-5,-8].map(n=>`<option value="${n}" ${n===d.r?"selected":""}>${n?Math.abs(n)+"% "+(n>0?"up":"down"):"Flat"}</option>`).join("")}</select></label>
  <button class="nbtn p" data-act="ok">${d.i!=null?"Save":"Add"}</button><button class="nbtn" data-act="no">Cancel</button></div><p class="nnote" style="margin:8px 0 0" id="et">${d.y} year${d.y>1?"s":""}, ${M(tot)} total.${d.pr?` My model would pay about ${M(d.pr)} a year.`:""}</p></section>`}
function enc(){const u=new URLSearchParams();if(S.t)u.set("team",S.t);const w=Object.entries(S.w).map(([k,v])=>k+"."+v+(S.b[k]?"."+S.b[k]:""));if(w.length)u.set("w",w.join("_"));const o=Object.keys(S.o);if(o.length)u.set("o",o.join("_"));if(S.x.length)u.set("x",S.x.join("_"));if(S.n.length)u.set("n",S.n.map(d=>[d.n.replace(/[~_]/g," "),d.s,Math.round(d.a),d.y,d.r,d.e].join("~")).join("_"));if(S.h)u.set("h","1");return u.toString()}
function dec(q){const u=new URLSearchParams(q),t=(u.get("team")||"").toUpperCase();const s=blank(D.T[t]?t:"");if(!s.t)return s;(u.get("w")||"").split("_").forEach(x=>{const[k,v,b]=x.split(".");if(P[k]&&P[k].t===s.t&&["cut","str","out"].includes(v)){s.w[k]=v;if(+b>0)s.b[k]=+b}});(u.get("o")||"").split("_").forEach(k=>{if(P[k])s.o[k]=1});(u.get("x")||"").split("_").forEach(k=>{if(P[k]&&P[k].t!==s.t)s.x.push(k)});
  (u.get("n")||"").split("_").forEach(x=>{const[n,a,b,c,r,e]=x.split("~");if(HOW[e]&&Y.includes(+a))s.n.push({n,s:+a,a:+b||0,y:Math.min(5,Math.max(1,+c||1)),r:[8,5,0,-5,-8].includes(+r)?+r:0,e})});s.h=u.get("h")==="1"?1:0;return s}
function save(){const q=enc();history.replaceState(null,"",q?"?"+q:location.pathname);try{localStorage.setItem("gfoRoster",q)}catch(e){}}
function render(){const app=document.getElementById("app"),{esc,chip,BASE}=N;save();
  let o=`<div class="frow"><label class="fld">Team<select id="tm"><option value="">Pick a team</option>${Object.keys(D.T).sort((a,b)=>D.T[a].n.localeCompare(D.T[b].n)).map(a=>`<option value="${a}" ${a===S.t?"selected":""}>${D.T[a].n}</option>`).join("")}</select></label>`;
  if(!S.t){app.innerHTML=o+`</div><p class="empty">Pick a team to load its cap sheet.</p>`;return}
  const X=sheet(),T=X.T,ch=Object.keys(S.w).length+Object.keys(S.o).length+S.n.length+S.x.length;
  o+=`<button class="nbtn p" data-act="add">Sign a player</button><label class="fld">Trade for<input id="tf" list="nba" placeholder="Any NBA player" autocomplete="off"></label><label class="fld" style="flex-direction:row;align-items:center;gap:7px;min-height:38px"><input type="checkbox" id="hd" ${S.h?"checked":""} style="min-height:0"> Count cap holds in 2027-28</label>${ch?`<button class="nbtn" data-act="cp">Copy link</button><button class="nbtn" data-act="ct">Copy as text</button><button class="nbtn" data-act="rs">Start over</button>`:""}</div>${form()}`;
  const y0=X.pay[2027],[C,TX,A1,A2]=D.cap[2027],b0=N.bill(T.pay,T.rep),b1=N.bill(y0,T.rep);
  o+=`<div class="tiles"><div class="tile"><span>2026-27 payroll</span><b>${M(y0)}</b><i>${y0===T.pay?lab(y0,2027)[0]:(y0>T.pay?"+":"")+M(y0-T.pay)+" from today"}</i></div><div class="tile"><span>Tax bill</span><b>${b1?M(b1):"None"}</b><i>${b1!==b0?(b1>b0?"+":"")+M(b1-b0)+" from today":T.rep?"Repeater rates":"Standard rates"}</i></div><div class="tile"><span>Under the first apron</span><b>${M(A1-y0)}</b><i>${X.hard===1?"Hard-capped here":"&nbsp;"}</i></div><div class="tile"><span>Under the second apron</span><b>${M(A2-y0)}</b><i>${X.hard===2?"Hard-capped here":"&nbsp;"}</i></div><div class="tile"><span>2027-28 cap room</span><b>${(r=>r>0?M(r):"None")(D.cap[2028][0]-X.pay[2028]-X.H-Math.max(0,12-X.cnt[2028])*D.min[0]*D.cap[2028][0]/C)}</b><i>${X.cnt[2028]} under contract${S.h?", holds counted":""}</i></div></div>`;
  if(X.notes.length)o+=`<div class="bad" aria-live="polite"><b>Check this</b><ul>${X.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul></div>`;
  const cell=(r,y)=>{const v=r.c[y],t=r.t&&r.t[y];if(t&&t[0]==="D")return`<td class="n"><button class="nbtn" style="min-height:26px;padding:1px 7px;font-weight:500" data-o="${r.p.s}" title="Put the ${OP[t[1]]} back">Declined</button></td>`;
    if(v)return`<td class="n">${t&&!r.tr?`<button class="nbtn" style="min-height:26px;padding:1px 7px;font-weight:500" data-o="${r.p.s}" title="Decline the ${OP[t]}"><span class="${t}">${F(v)}</span></button>`:`<span class="${t||""}">${F(v)}</span>`}</td>`;
    if(!r.tr&&!r.two&&!r.c[y]&&(r.c[y-1]||(r.t&&r.t[y]&&0))&&!S.n.some(d=>d.n===r.p.n))return`<td class="n">${X.holds[r.p.s]&&y===2028?`<span style="color:var(--muted)" title="Cap hold">${M(X.holds[r.p.s])} hold</span> `:""}<button class="nbtn" style="min-height:26px;padding:1px 7px" data-re="${r.p.s}" data-y="${y}" aria-label="Re-sign ${esc(r.p.n)} for ${SE(y)}">Re-sign</button></td>`;return'<td class="n">-</td>'};
  const std=X.rows.filter(r=>!r.two).sort((a,b)=>(b.c[2027]||0)-(a.c[2027]||0));
  o+=`<div class="ntw"><table class="nt nosort"><thead><tr><th>Player</th><th class="n">GFO</th>${Y.map(y=>`<th class="n">${SE(y)}</th>`).join("")}<th>Move</th></tr></thead><tbody>${std.map(r=>`<tr><td><a class="pn" href="${BASE}players/${r.p.s}/">${esc(r.p.n)}</a> <span style="color:var(--muted)">${r.p.p}${r.p.a?", "+r.p.a:""}</span>${r.tr?` <span class="tg k">From ${r.p.t}</span>`:""}</td><td class="n">${r.p.g??"-"}</td>${Y.map(y=>r.t&&r.t[y]&&r.t[y][0]==="D"&&!S.n.some(d=>d.n===r.p.n)?cell(r,y).replace("</td>",` <button class="nbtn" style="min-height:26px;padding:1px 7px" data-re="${r.p.s}" data-y="${y}">Re-sign</button></td>`):cell(r,y)).join("")}<td>${r.tr?`<button class="nbtn" style="min-height:30px;padding:2px 9px" data-xr="${r.p.s}">Undo</button>`:`<select data-w="${r.p.s}" aria-label="Move for ${esc(r.p.n)}" style="min-height:30px;padding:2px 6px;border:1px solid var(--line);background:var(--ink);color:var(--fg)"><option value="">Keep</option><option value="out">Trade away</option><option value="cut">Waive</option><option value="str">Waive and stretch</option></select>`}</td></tr>`).join("")}
  ${X.sg.map(({d,i,c})=>`<tr><td><span class="pn">${esc(d.n||"New player")}</span> <span class="tg k">${HOW[d.e][0]}</span></td><td class="n">${(q=>q?q.g??"-":"-")(NAMES[N.nz(d.n)])}</td>${Y.map(y=>`<td class="n">${c[y]?F(c[y]):"-"}</td>`).join("")}<td><button class="nbtn" style="min-height:30px;padding:2px 9px" data-ed="${i}">Edit</button> <button class="nbtn" style="min-height:30px;padding:2px 9px" data-dl="${i}">Undo</button></td></tr>`).join("")}
  ${X.gone.length||T.dl.length?`<tr class="sep"><td colspan="9">Off the roster</td></tr>`:""}
  ${X.gone.map(g=>`<tr class="sub"><td>${esc(g.p.n)} <span class="tg">${{out:"Traded away",cut:"Waived",str:"Stretched"}[g.a]}</span></td><td></td>${Y.map(y=>`<td class="n">${g.c[y]?F(g.c[y]):"-"}</td>`).join("")}<td>${g.a!=="out"?`<label style="font-size:12.5px">Buyout <input type="number" min="0" step="100000" data-b="${g.p.s}" value="${S.b[g.p.s]||""}" placeholder="0" aria-label="Money ${esc(g.p.n)} gives back" style="width:104px;min-height:30px;border:1px solid var(--line);background:var(--ink);color:var(--fg);padding:2px 6px"></label> `:""}<button class="nbtn" style="min-height:30px;padding:2px 9px" data-wx="${g.p.s}">Undo</button></td></tr>`).join("")}
  ${T.dl.map(([n,a])=>`<tr class="sub"><td>${esc(n)} <span class="tg">Dead money</span></td><td></td>${a.map(v=>`<td class="n">${v?F(v):"-"}</td>`).join("")}<td></td></tr>`).join("")}
  </tbody><tfoot><tr><td>Payroll</td><td></td>${Y.map(y=>`<td class="n">${F(X.pay[y])}</td>`).join("")}<td></td></tr></tfoot></table></div>
  <div class="ntw"><table class="nt nosort"><thead><tr><th>Line</th>${Y.map(y=>`<th class="n">${SE(y)}</th>`).join("")}</tr></thead><tbody>
  <tr><td>Where it lands</td>${Y.map(y=>{const l=lab(X.pay[y]+(y===2028?X.H:0),y);return`<td class="n"><span class="tg ${l[1]}">${l[0]}</span></td>`}).join("")}</tr>
  <tr><td>Players signed</td>${Y.map(y=>`<td class="n">${X.cnt[y]}</td>`).join("")}</tr>
  ${S.h?`<tr><td>Cap holds</td>${Y.map(y=>`<td class="n">${y===2028&&X.H?F(X.H):"-"}</td>`).join("")}</tr>`:""}
  ${[["Room under the cap",0],["Room under the tax",1],["Room under the first apron",2],["Room under the second apron",3]].map(([n,i])=>`<tr><td>${n}</td>${Y.map(y=>{const v=D.cap[y][i]-X.pay[y]-(i===0&&y===2028?X.H:0);return`<td class="n"><span class="${v<0?"neg":""}">${F(v)}</span></td>`}).join("")}</tr>`).join("")}
  <tr><td>Tax bill</td>${Y.map(y=>{const v=N.bill(X.pay[y],T.rep,y);return`<td class="n">${v?F(v):"-"}</td>`}).join("")}</tr></tbody></table></div>
  ${X.rows.some(r=>r.two)?`<p class="nnote">Two-way deals do not count: ${X.rows.filter(r=>r.two).map(r=>`<a href="${BASE}players/${r.p.s}/">${esc(r.p.n)}</a>`).join(", ")}.</p>`:""}
  <p class="nnote">Blue is a player option, green a team option, gold a mutual option. Click one to decline it. A waived player keeps his guaranteed money on the books, and stretching spreads the seasons after this one over twice the years left plus one. Likely bonuses can move a payroll a little. The cap for 2027-28 is the league's projection of ${M(D.cap[2028][0])}, and later seasons assume 5 percent growth.</p>
  <datalist id="fa">${N.fa.map(f=>`<option value="${esc(f[1])}">`).join("")}</datalist><datalist id="nba">${D.P.filter(p=>p.t!==S.t&&!p.two).map(p=>`<option value="${esc(p.n)}">${p.t}, ${M(p.y[0][1])}</option>`).join("")}</datalist>`;
  const sc=app.querySelector(".ntw"),sx=sc?sc.scrollLeft:0,y=scrollY;app.innerHTML=o;const s2=app.querySelector(".ntw");if(s2)s2.scrollLeft=sx;scrollTo(0,y);N.fit()}
const read=()=>{const g=i=>document.getElementById(i);if(!ed||!g("ee"))return;if(g("en"))ed.n=g("en").value.trim();ed.s=+g("es").value;ed.a=Math.max(0,+g("ea").value||0);ed.y=+g("ey").value;ed.r=+g("er").value;ed.e=g("ee").value};
function text(){const X=sheet(),T=X.T,l=[`${T.n} cap sheet`];X.gone.forEach(g=>l.push(`${{out:"Traded away",cut:"Waived",str:"Waived and stretched"}[g.a]}: ${g.p.n}`));S.x.forEach(s=>l.push(`Traded for: ${P[s].n}`));Object.keys(S.o).forEach(s=>l.push(`Option declined: ${P[s].n}`));S.n.forEach(d=>l.push(`Signed: ${d.n}, ${d.y} year${d.y>1?"s":""}, ${M(Object.values(deal(d)).reduce((a,b)=>a+b,0))}, starting ${SE(d.s)}`));Y.slice(0,3).forEach(y=>l.push(`${SE(y)}: ${M(X.pay[y])}, ${lab(X.pay[y],y)[0].toLowerCase()}`));return l.join("\n")+"\n"+location.href}
async function start(){N=window.NBA;const[d,f]=await Promise.all(["tool","fa27"].map(x=>fetch(N.BASE+"data/"+x+".json").then(r=>r.json())));D=d;N.fa=f.fa;P=Object.fromEntries(D.P.map(p=>[p.s,p]));NAMES=Object.fromEntries(D.P.map(p=>[N.nz(p.n),p]));
  N.bill=(pay,rep,y)=>{y=y||2027;let o=pay-D.cap[y][1];if(o<=0)return 0;const r=rep?[3,3.25,5.5,6.75]:[1,1.25,3.5,4.75],br=D.br*D.cap[y][0]/D.cap[2027][0];let t=0,i=0;while(o>0){const a=Math.min(o,br);t+=a*(i<4?r[i]:r[3]+.5*(i-3));o-=a;i++}return t};
  let q=location.search;if(!q)try{q=localStorage.getItem("gfoRoster")||""}catch(e){}S=dec(q);const app=document.getElementById("app");render();
  app.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
    if(d.o){if(S.o[d.o])delete S.o[d.o];else S.o[d.o]=1}
    else if(d.re){const p=P[d.re],y=+d.y,fa=N.fa.find(f=>f[0]===p.s),pr=fa?fa[6]:p.pr;ed={n:p.n,s:y,a:Math.round(pr*Math.pow(1.05,Math.max(0,y-2028))/1e5)*1e5,y:3,r:8,e:"bird",own:1,pr}}
    else if(d.wx){delete S.w[d.wx];delete S.b[d.wx]}else if(d.xr)S.x=S.x.filter(s=>s!==d.xr);else if(d.dl)S.n.splice(+d.dl,1);else if(d.ed){ed=Object.assign({i:+d.ed},S.n[+d.ed])}
    else if(d.act==="add")ed={n:"",s:2027,a:D.min[2],y:1,r:5,e:"min"};else if(d.act==="no")ed=null;
    else if(d.act==="ok"){read();if(!ed.n)ed.n="New player";const x={n:ed.n,s:ed.s,a:ed.a,y:ed.y,r:ed.r,e:ed.e};if(ed.i!=null)S.n[ed.i]=x;else S.n.push(x);ed=null}
    else if(d.act==="rs"){S=blank(S.t);ed=null}
    else if(d.act==="cp"||d.act==="ct"){const w=b.textContent;navigator.clipboard.writeText(d.act==="cp"?location.href:text()).then(()=>{b.textContent="Copied";setTimeout(()=>b.textContent=w,1500)});return}else return;
    render();if(ed)document.getElementById("ed").scrollIntoView({block:"nearest"})});
  app.addEventListener("change",e=>{const x=e.target,d=x.dataset;
    if(x.id==="tm"){S=blank(x.value);ed=null}else if(d.w){if(x.value)S.w[d.w]=x.value;else delete S.w[d.w]}else if(d.b){const v=+x.value;if(v>0)S.b[d.b]=v;else delete S.b[d.b]}else if(x.id==="hd")S.h=x.checked?1:0;
    else if(x.id==="tf"){const p=NAMES[N.nz(x.value.trim())];if(!p||p.t===S.t||p.two||S.x.includes(p.s))return;S.x.push(p.s)}
    else if(x.id==="en"){read();const f=N.fa.find(z=>N.nz(z[1])===N.nz(ed.n)),p=NAMES[N.nz(ed.n)];if(f||p){ed.pr=f?f[6]:p.pr;if(p&&!p.two){ed.s=Math.max(2028,p.fa?p.fa[0]+1:2028);if(ed.s>2032)ed.s=2032}if(ed.e==="min"&&ed.pr>5e6){ed.e="room";ed.a=Math.round(ed.pr/1e5)*1e5;ed.y=3;ed.r=5}}}
    else if(x.id==="ee"){read();const L=HOW[ed.e];ed.y=Math.min(ed.y,L[1]);ed.r=Math.min(ed.r,L[2]);if(AMT(ed.e,ed.s))ed.a=Math.round(ed.e==="mle"&&ed.s===2027&&D.T[S.t].mle[0]==="mle"&&D.T[S.t].mle[1]>0?D.T[S.t].mle[1]:AMT(ed.e,ed.s));else if(ed.e==="min"){const p=NAMES[N.nz(ed.n)];ed.a=Math.round(D.min[Math.min(10,p?p.x+1:2)]*D.cap[ed.s][0]/D.cap[2027][0])}else if(ed.pr)ed.a=Math.round(ed.pr/1e5)*1e5}
    else if(["es","ea","ey","er"].includes(x.id))read();else return;render()})}
if(window.NBA)start();else document.addEventListener("DOMContentLoaded",start);
})();
