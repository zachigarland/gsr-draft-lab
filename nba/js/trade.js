/* Trade machine. Rules follow the 2026-27 CBA: matching bands, both aprons, hard caps, exceptions, kickers, restrictions, roster size, Stepien. */
(function(){
const M=v=>{const a=Math.abs(v),s=v<0?"-":"";return a>=1e6?`${s}$${(a/1e6).toFixed(1)}M`:a>=1e3?`${s}$${Math.round(a/1e3)}K`:`${s}$${Math.round(a)}`},F=v=>(v<0?"-$":"$")+Math.abs(Math.round(v)).toLocaleString();
const FROZEN={"20321BOS":1,"20321MIN":1,"20321PHX":1,"20331CLE":1},DAY={now:"",jan:"2027-01-16",dl:"2027-02-11"};
let D,T,P,CAP,TAX,A1,A2,S={t:[],m:{},k:{},c:{},w:0,d:"now"},open={};
const TR=window.TRADE={load(d){D=d;T=d.T;P=Object.fromEntries(d.P.map(p=>[p.s,p]));[CAP,TAX,A1,A2]=d.cap["2027"]},check,bill,get P(){return P},get T(){return T}};
function bill(pay,rep){let o=pay-TAX;if(o<=0)return 0;const r=rep?[3,3.25,5.5,6.75]:[1,1.25,3.5,4.75];let t=0,i=0;while(o>0){const a=Math.min(o,D.br);t+=a*(i<4?r[i]:r[3]+.5*(i-3));o-=a;i++}return t}
const sal=p=>p.two?0:p.y[0][1];
function kick(p,st){if(!p.k||st.w||p.two)return 0;const yr=p.y.filter(z=>z[2]!=="P"&&z[2]!=="T"&&z[2]!=="M"),tot=p.y[0][1]*D.left/D.days+yr.slice(1).reduce((a,z)=>a+z[1],0);return Math.max(0,Math.min(p.k/100*tot/yr.length,Math.max(0,(p.mx||0)-p.y[0][1])))}
const inc=(p,st)=>p.two?0:(p.pp||p.y[0][1])+kick(p,st);
const label=v=>v>A2?"second apron":v>A1?"first apron":v>TAX?"tax":v>CAP?"over the cap":"under the cap";
function single(ins,bins){ // each incoming salary has to sit under one outgoing salary
  const L=ins.slice().sort((a,b)=>b-a),B=bins.slice();const go=i=>{if(i===L.length)return true;const seen=new Set();for(let j=0;j<B.length;j++){if(B[j]+1>=L[i]&&!seen.has(B[j])){seen.add(B[j]);B[j]-=L[i];if(go(i+1)){B[j]+=L[i];return true}B[j]+=L[i]}}return false};return go(0)}
function check(st){
  const R={ok:true,teams:{}},date=DAY[st.d]||D.asof;
  for(const a of st.t){
    const t=T[a],out=Object.keys(st.m).filter(s=>P[s].t===a),inn=Object.keys(st.m).filter(s=>st.m[s]===a),r=R.teams[a]={bad:[],warn:[],how:[],out,in:inn,hc:t.hc};
    const O=out.map(s=>P[s]),I=inn.map(s=>P[s]),so=O.reduce((x,p)=>x+sal(p),0),si=I.reduce((x,p)=>x+inc(p,st),0);
    const cs=st.c[a]&&st.c[a].amt>0?st.c[a].amt:0,cr=Object.values(st.c).filter(c=>c.to===a).reduce((x,c)=>x+(+c.amt||0),0);
    const pko=Object.keys(st.k).filter(k=>owner(k)===a),pki=Object.keys(st.k).filter(k=>st.k[k]===a);
    r.so=so;r.si=si;r.pay0=t.pay;r.pay1=t.pay-so+si;r.tax0=bill(t.pay,t.rep);r.tax1=bill(r.pay1,t.rep);r.pko=pko;r.pki=pki;r.cs=cs;r.cr=cr;const post=r.pay1;
    if(!out.length&&!pko.length&&!cs)r.bad.push("Has to send something.");
    if(!inn.length&&!pki.length&&!cr&&(out.length||pko.length||cs))r.bad.push("Has to get something back.");
    // players who cannot move
    for(const p of O){
      if(p.r&&!p.r[2]&&(p.r[0]==="season"||p.r[0]>date))r.bad.push(`${p.n} cannot be traded ${p.r[0]==="season"?"this season":"until "+nice(p.r[0])}.`);
      if(p.nt)r.warn.push(`${p.n} has to agree to the trade.`);
      if(p.k&&!st.w&&kick(p,st)>0)r.warn.push(`${p.n}'s ${p.k}% trade kicker adds about ${M(kick(p,st))} to his cap number.`);
      if(p.pp)r.warn.push(`${p.n} counts as ${M(sal(p))} going out and ${M(p.pp)} coming in because his extension has not started.`)}
    // salary matching
    const need=I.filter(p=>!p.two&&!p.mn),ins=need.map(p=>inc(p,st)),trig=[];let level=0;
    const free=I.filter(p=>p.mn);
    if(ins.length){
      if(post<=CAP+25e4){r.how.push(`Fits in cap room.`)}
      else{
        const lim=o=>post<=A1?Math.max(Math.min(2*o+25e4,o+D.exp),1.25*o+25e4):o,stuck=p=>p.r&&p.r[2]&&(p.r[0]==="season"||p.r[0]>date);
        const OP=O.filter(p=>!p.two&&sal(p)>0).sort((x,y)=>sal(y)-sal(x)),slots=[];
        t.tpe.forEach(([amt,n,exp])=>{const prior=exp<"2027-07-01";if(date&&exp<date)return;if(post>A1&&prior)return;slots.push({t:"tpe",cap:amt+(post<=A1?25e4:0),n,prior})});
        if(t.mle[1]>0&&t.mle[0]==="mle"&&post<=A1)slots.push({t:"mle",cap:t.mle[1],n:"mid-level exception"});if(t.mle[1]>0&&t.mle[0]==="room")slots.push({t:"room",cap:t.mle[1],n:"room exception"});if(t.bae&&post<=A1)slots.push({t:"bae",cap:t.bae,n:"bi-annual exception"});
        // outgoing players can be split into separate matching groups, so try every way of grouping them
        const parts=[];(function grp(i,g){if(parts.length>400)return;if(i===OP.length){parts.push(g.map(x=>x.slice()));return}
          if(!stuck(OP[i])&&post<=A2)for(const x of g)if(!stuck(x[0])){x.push(OP[i]);grp(i+1,g);x.pop()}
          g.push([OP[i]]);grp(i+1,g);g.pop()})(0,[]);parts.sort((x,y)=>x.length-y.length);
        const ord=ins.map((v,i)=>i).sort((x,y)=>ins[y]-ins[x]);let best=null,cnt=0;
        const ev=(gs,got,use)=>{let cost=0;const tr=[],how=[];gs.forEach((g,b)=>{if(!got[b].length)return;const o=g.reduce((x,p)=>x+sal(p),0),v=got[b].reduce((x,i)=>x+ins[i],0);if(v>o+1){tr.push([1,"takes back more salary than it sends"]);cost+=1}else if(g.length>1&&!single(got[b].map(i=>ins[i]),g.map(sal))){tr.push([2,"combines salaries"]);cost+=.5}});
            slots.forEach((s,j)=>{if(!use[j].length)return;const nm=use[j].map(i=>need[i].n).join(" and ");cost+=2+(s.prior||s.t!=="tpe"?1:0);how.push(s.t==="tpe"?`Uses the ${M(s.cap-(post<=A1?25e4:0))} ${s.n} trade exception on ${nm}.`:`Uses its ${s.n} on ${nm}.`);if(s.t==="tpe"&&s.prior)tr.push([1,"uses a trade exception from last season"]);if(s.t==="mle"||s.t==="bae")tr.push([1,`uses its ${s.n}`])});return{cost,tr,how}};
        for(const gs of parts){const left=[...gs.map(g=>lim(g.reduce((x,p)=>x+sal(p),0))),...slots.map(s=>s.cap)],B=gs.length,at=left.map(()=>[]);
          (function go(n){if(cnt++>150000||(best&&best.cost===0))return;if(n===ord.length){const e=ev(gs,at.slice(0,B),at.slice(B));if(!best||e.cost<best.cost)best=e;return}const i=ord[n],seen=new Set();
            for(let b=0;b<left.length;b++){if(left[b]+1<ins[i]||(b<B&&seen.has(left[b])))continue;if(b<B)seen.add(left[b]);left[b]-=ins[i];at[b].push(i);go(n+1);at[b].pop();left[b]+=ins[i]}})(0);
          if(best&&best.cost===0)break}
        if(best){best.how.forEach(h=>r.how.push(h));best.tr.forEach(x=>trig.push(x));if(!best.how.length&&!best.tr.length)r.how.push("Takes back no more than it sends.");else if(!best.how.length)r.how.push(best.tr.some(x=>x[0]===1)?"Fits the matching rules. It takes back more salary than it sends, which uses the first apron hard cap.":"Fits the matching rules by adding salaries together, which uses the second apron hard cap.")}
        else{const g=ins.reduce((x,y)=>x+y,0),o=O.reduce((x,p)=>x+sal(p),0),mx=lim(o);
          r.bad.push(post>A2?(g>o?`Would be over the second apron, so it cannot take back more than it sends. It is ${M(g-o)} too high.`:`Would be over the second apron, so each player coming in has to fit under one player going out.`):post>A1?`Would be over the first apron, so it can take back at most ${M(o)}. It is ${M(g-o)} over.`:`Can take back at most ${M(mx)} for ${M(o)} going out. It is ${M(g-mx)} over.`)}}}
    if(free.length&&!ins.length)r.how.push(`${free.map(p=>p.n).join(" and ")} can come in on a minimum deal with no matching.`);
    // cash
    if(cs){if(t.pay>A2)r.bad.push("Is over the second apron and cannot send cash.");else{trig.push([2,"sends cash"]);if(cs>t.cs)r.bad.push(`Can only send ${M(t.cs)} more in cash this season.`)}}
    if(cr>t.cr)r.bad.push(`Can only receive ${M(t.cr)} more in cash this season.`);
    trig.forEach(([l,w])=>{if(!level||l<level){level=l;r.trw=w}});
    let hc=t.hc;if(level&&(!hc||level<hc)){hc=level;r.newhc=true}r.hc=hc;
    const line=hc===1?A1:hc===2?A2:0;if(line&&post>line+1){r.bad.push(r.newhc?`${cap1(r.trw)}, which hard-caps it at the ${hc===1?"first":"second"} apron. It would finish ${M(post-line)} over.`:`Is hard-capped at the ${hc===1?"first":"second"} apron and would finish ${M(post-line)} over.`)}
    else if(r.newhc)r.warn.push(`${cap1(r.trw)}, so it is hard-capped at the ${hc===1?"first":"second"} apron the rest of the season.`);
    // roster
    const std=D.P.filter(p=>p.t===a&&!p.two).length-O.filter(p=>!p.two).length+I.filter(p=>!p.two).length,tw=D.P.filter(p=>p.t===a&&p.two).length-O.filter(p=>p.two).length+I.filter(p=>p.two).length;r.std=std;r.tw=tw;
    if(std>15)r.warn.push(`Has ${std} players, so it has to cut ${std-15}.`);if(std<14)r.warn.push(`Has ${std} players and has two weeks to get back to 14.`);if(tw>3)r.warn.push(`Has ${tw} two-way players. The limit is three.`);
    // picks
    for(const k of pko)if(FROZEN[k])r.bad.push(`Its ${k.slice(0,4)} first is frozen and cannot be traded.`);
    if(pko.some(k=>k[4]==="1")){const n=y=>t.pk.filter(k=>k[1]===y&&k[2]===1&&!st.k[k[0]]).length+pki.filter(k=>+k.slice(0,4)===y&&k[4]==="1").length,n0=y=>t.pk.filter(k=>k[1]===y&&k[2]===1).length;for(let y=2027;y<2033;y++)if(!n(y)&&!n(y+1)&&(n0(y)||n0(y+1))){r.bad.push(`Would have no first-round pick in ${y} or ${y+1}, which breaks the Stepien rule.`);break}}
    r.wins=I.reduce((x,p)=>x+Math.max(0,p.w||0),0)-O.reduce((x,p)=>x+Math.max(0,p.w||0),0);r.val=I.reduce((x,p)=>x+asset(p),0)-O.reduce((x,p)=>x+asset(p),0)+pki.reduce((x,k)=>x+pval(k),0)-pko.reduce((x,k)=>x+pval(k),0)+cr-cs;
    if(r.bad.length)R.ok=false}
  return R}
const asset=p=>p.av||0;
const pval=k=>k[4]==="1"?Math.round(13e6*Math.pow(.97,+k.slice(0,4)-2027)):22e5;
const owner=k=>Object.keys(T).find(a=>T[a].pk.some(x=>x[0]===k)),nice=s=>new Date(s+"T12:00:00Z").toLocaleDateString("en-US",{month:"long",day:"numeric",timeZone:"UTC"}),cap1=s=>s?s[0].toUpperCase()+s.slice(1):"";
if(!document.getElementById("app"))return;
/* ---------- page ---------- */
let N;
const pk=k=>{const x=T[owner(k)];return `${k.slice(0,4)} ${k[4]==="1"?"first":"second"}${x&&k.slice(5)!==owner(k)?" from "+k.slice(5):""}`};
function save(){const q=[];if(S.t.length)q.push("t="+S.t.join("-"));const m=Object.entries(S.m).map(([a,b])=>a+"."+b);if(m.length)q.push("m="+m.join("_"));const k=Object.entries(S.k).map(([a,b])=>a+"."+b);if(k.length)q.push("k="+k.join("_"));const c=Object.entries(S.c).filter(([a,b])=>b.amt>0).map(([a,b])=>[a,b.to,b.amt].join("."));if(c.length)q.push("c="+c.join("_"));if(S.w)q.push("w=1");if(S.d!=="now")q.push("d="+S.d);history.replaceState(null,"",q.length?"?"+q.join("&"):location.pathname)}
function load(){const u=new URLSearchParams(location.search);S.t=(u.get("t")||"").split("-").filter(a=>T[a]).slice(0,5);const one=u.get("p");if(one&&P[one]&&!S.t.length){S.t=[P[one].t];open[P[one].t]=1}
  (u.get("m")||"").split("_").forEach(x=>{const i=x.lastIndexOf("."),s=x.slice(0,i),b=x.slice(i+1);if(P[s]&&S.t.includes(P[s].t)&&S.t.includes(b)&&b!==P[s].t)S.m[s]=b});
  (u.get("k")||"").split("_").forEach(x=>{const[k,b]=x.split(".");if(k&&owner(k)&&S.t.includes(b)&&owner(k)!==b)S.k[k]=b});(u.get("c")||"").split("_").forEach(x=>{const[a,b,n]=x.split(".");if(T[a]&&T[b])S.c[a]={to:b,amt:+n||0}});S.w=u.get("w")==="1"?1:0;if(DAY[u.get("d")]!==undefined)S.d=u.get("d")}
const others=a=>S.t.filter(b=>b!==a);
function destSel(a,cur,attr){const o=others(a);return o.length<2?"":`<select ${attr} aria-label="Send to">${o.map(b=>`<option ${b===cur?"selected":""}>${b}</option>`).join("")}</select>`}
function panel(a,r){const t=T[a],{esc,chip,BASE}=N,ros=D.P.filter(p=>p.t===a),mv=ros.filter(p=>S.m[p.s]),dis=others(a).length?"":" disabled";
  return `<section class="box" style="border-top:4px solid ${t.c}"><h3 style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span>${chip(a)} ${esc(t.n)}</span><button class="nbtn" data-rm="${a}">Remove</button></h3>
  <p class="nnote" style="margin:4px 0 8px">Payroll ${M(t.pay)}, ${label(t.pay)}. ${t.hc?`Hard-capped at the ${t.hc===1?"first":"second"} apron, ${M((t.hc===1?A1:A2)-t.pay)} under.`:"No hard cap."}</p>
  <div><b style="font-size:13.5px">Sends</b><ul class="feed">${mv.map(p=>`<li style="padding:6px 0"><button class="nbtn" style="min-height:28px;padding:2px 9px" data-x="${p.s}" aria-label="Take ${esc(p.n)} out">Undo</button> ${esc(p.n)} <span class="tg">${p.two?"Two-way":M(sal(p))}</span> ${destSel(a,S.m[p.s],`data-d="${p.s}"`)}${others(a).length===1?" to "+S.m[p.s]:""}</li>`).join("")}${Object.keys(S.k).filter(k=>owner(k)===a).map(k=>`<li style="padding:6px 0"><button class="nbtn" style="min-height:28px;padding:2px 9px" data-kx="${k}">Undo</button> ${pk(k)} ${destSel(a,S.k[k],`data-kd="${k}"`)}</li>`).join("")}${S.c[a]&&S.c[a].amt>0?`<li style="padding:6px 0">${F(S.c[a].amt)} cash to ${S.c[a].to}</li>`:""}${!mv.length&&!Object.keys(S.k).some(k=>owner(k)===a)&&!(S.c[a]&&S.c[a].amt>0)?'<li class="empty" style="padding:6px 0">Nothing yet.</li>':""}</ul></div>
  <details ${open[a]!==0?"open":""} data-o="${a}"><summary style="cursor:pointer;font-weight:600;padding:8px 0">Players</summary><div class="ntw" style="max-height:430px;overflow:auto"><table class="nt nosort"><thead><tr><th></th><th>Player</th><th class="n">2026-27</th><th>Through</th><th class="n">GFO</th></tr></thead><tbody>${ros.filter(p=>!S.m[p.s]).map(p=>`<tr><td><button class="nbtn" style="min-height:28px;padding:2px 9px" data-a="${p.s}"${dis}>Trade</button></td><td><a class="pn" href="${BASE}players/${p.s}/">${esc(p.n)}</a> <span style="color:var(--muted)">${p.p}${p.a?", "+p.a:""}</span>${p.r?` <span class="tg r" title="${esc(p.r[1])}">${p.r[2]?"No combining":p.r[0]==="season"?"Not this season":nice(p.r[0]).replace("January","Jan").replace("February","Feb").replace("March","Mar")}</span>`:""}${p.nt?' <span class="tg" title="'+esc(p.nt)+'">Veto</span>':""}${p.k?` <span class="tg">${p.k}% kicker</span>`:""}</td><td class="n">${p.two?"Two-way":F(sal(p))}</td><td>${p.two?"-":(p.y[p.y.length-1][0]-1)+"-"+String(p.y[p.y.length-1][0]).slice(2)+(p.y[p.y.length-1][2]?` <span class="${p.y[p.y.length-1][2]}" title="${{P:"Player",T:"Team",M:"Mutual"}[p.y[p.y.length-1][2]]} option">${p.y[p.y.length-1][2]}O</span>`:"")}</td><td class="n">${p.g??"-"}</td></tr>`).join("")}</tbody></table></div></details>
  <details data-op="${a}" ${open["k"+a]?"open":""}><summary style="cursor:pointer;font-weight:600;padding:8px 0">Draft picks (${t.pk.filter(k=>k[2]===1).length} firsts, ${t.pk.filter(k=>k[2]===2).length} seconds)</summary><div style="max-height:300px;overflow:auto">${t.pk.filter(k=>!S.k[k[0]]).map(k=>`<div style="padding:5px 0;border-bottom:1px solid var(--line);font-size:14px"><button class="nbtn" style="min-height:28px;padding:2px 9px" data-k="${k[0]}"${dis}${FROZEN[k[0]]?" disabled":""}>Trade</button> ${k[1]} ${k[2]===1?"first":"second"}${k[3]!==a?" from "+k[3]:""}${FROZEN[k[0]]?' <span class="tg r">Frozen</span>':""}${k[4]?`<span class="m" style="display:block;color:var(--muted);font-size:12.5px;margin-top:2px">${esc(k[4])}</span>`:""}</div>`).join("")}</div></details>
  <label class="fld" style="margin-top:8px;max-width:260px">Cash to send (up to ${M(t.pay>A2?0:t.cs)})<input type="number" min="0" max="${t.cs}" step="50000" data-c="${a}" value="${S.c[a]?S.c[a].amt||"":""}" placeholder="0"${dis}></label></section>`}
function render(){const app=document.getElementById("app"),{esc,chip}=N,R=S.t.length>1?check(S):null,any=Object.keys(S.m).length||Object.keys(S.k).length||Object.values(S.c).some(c=>c.amt>0);save();
  let o=`<div class="frow">${[0,1,2,3,4].slice(0,Math.min(5,Math.max(2,S.t.length+(S.t.length<5?1:0)))).map(i=>`<label class="fld">${i<2?"Team "+(i+1):"Add a team"}<select data-t="${i}"><option value="">Pick a team</option>${Object.keys(T).sort((a,b)=>T[a].n.localeCompare(T[b].n)).map(a=>`<option value="${a}" ${S.t[i]===a?"selected":S.t.includes(a)?"disabled":""}>${T[a].n}</option>`).join("")}</select></label>`).join("")}
  <label class="fld">Trade date<select id="dt"><option value="now">Today</option><option value="jan" ${S.d==="jan"?"selected":""}>After January 15</option><option value="dl" ${S.d==="dl"?"selected":""}>Deadline day</option></select></label><label class="fld" style="flex-direction:row;align-items:center;gap:7px;min-height:38px"><input type="checkbox" id="wk" ${S.w?"checked":""} style="min-height:0"> Players waive trade kickers</label></div>`;
  if(R&&any){o+=`<div class="${R.ok?"ok":"bad"}" aria-live="polite"><b>${R.ok?"This trade works":"This trade does not work"}</b><ul>${S.t.flatMap(a=>R.teams[a].bad.map(b=>`<li>${chip(a)} ${esc(b)}</li>`)).join("")}${S.t.flatMap(a=>R.teams[a].how.map(b=>`<li>${chip(a)} ${esc(b)}</li>`)).join("")}${S.t.flatMap(a=>R.teams[a].warn.map(b=>`<li>${chip(a)} ${esc(b)}</li>`)).join("")}</ul><p style="margin:10px 0 0"><button class="nbtn p" id="cp">Copy link</button> <button class="nbtn" id="ct">Copy as text</button> <button class="nbtn" id="rs">Start over</button></p></div>
  <div class="ntw"><table class="nt nosort"><thead><tr><th>Team</th><th>Gets</th><th class="n">Sends</th><th class="n">Takes in</th><th class="n">Payroll after</th><th class="n">Tax bill after</th><th class="n">Bill change</th><th class="n">Players</th><th class="n">Wins next year</th><th class="n">Contract value</th></tr></thead><tbody>${S.t.map(a=>{const r=R.teams[a],g=[...r.in.map(s=>P[s].n),...r.pki.map(pk),...(r.cr?[M(r.cr)+" cash"]:[])];const d=r.tax1-r.tax0;return`<tr><td>${chip(a)}</td><td class="w">${esc(g.join(", ")||"Nothing")}</td><td class="n">${M(r.so)}</td><td class="n">${M(r.si)}</td><td class="n">${M(r.pay1)}<br><span style="color:var(--muted);font-size:12px">${label(r.pay1)}</span></td><td class="n">${r.tax1?M(r.tax1):"None"}</td><td class="n"><span class="${d>0?"neg":d<0?"pos":""}">${d?(d>0?"+":"")+M(d):"-"}</span></td><td class="n">${r.std}</td><td class="n"><span class="${r.wins>.05?"pos":r.wins<-.05?"neg":""}">${r.wins>0?"+":""}${r.wins.toFixed(1)}</span></td><td class="n"><span class="${r.val>0?"pos":"neg"}">${r.val>0?"+":""}${M(r.val)}</span></td></tr>`}).join("")}</tbody></table></div><p class="nnote">Wins is the change in projected wins added for 2027-28. Contract value is what my model thinks each player is worth over his deal minus what he is paid, plus about $13 million for a first and $2 million for a second. It does not know fit, health or how a front office feels about somebody.</p>`}
  else o+=`<p class="empty">${S.t.length<2?"Pick at least two teams to start.":"Hit Trade next to a player or a pick to add it to the deal."}</p>`;
  o+=`<div class="grid2">${S.t.map(a=>panel(a,R&&R.teams[a])).join("")}</div>`;const y=scrollY,sc={};app.querySelectorAll("details .ntw").forEach(e=>sc[e.closest("details").dataset.o]=e.scrollTop);app.innerHTML=o;app.querySelectorAll("details .ntw").forEach(e=>e.scrollTop=sc[e.closest("details").dataset.o]||0);scrollTo(0,y)}
function text(){const R=check(S);return S.t.map(a=>{const r=R.teams[a];return `${T[a].n} get: ${[...r.in.map(s=>P[s].n),...r.pki.map(pk),...(r.cr?[M(r.cr)+" cash"]:[])].join(", ")||"nothing"}`}).join("\n")+`\n${R.ok?"Works under the cap rules":"Does not work under the cap rules"}\n${location.href}`}
async function start(){N=window.NBA;TR.load(await fetch(N.BASE+"data/tool.json").then(r=>r.json()));load();const app=document.getElementById("app");render();
  app.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;if(d.a)S.m[d.a]=others(P[d.a].t)[0];else if(d.x)delete S.m[d.x];else if(d.k)S.k[d.k]=others(owner(d.k))[0];else if(d.kx)delete S.k[d.kx];else if(d.rm){const a=d.rm;for(const s in S.m)if(P[s].t===a||S.m[s]===a)delete S.m[s];for(const k in S.k)if(owner(k)===a||S.k[k]===a)delete S.k[k];for(const c in S.c)if(c===a||S.c[c].to===a)delete S.c[c];S.t=S.t.filter(x=>x!==a)}
    else if(b.id==="cp"||b.id==="ct"){navigator.clipboard.writeText(b.id==="cp"?location.href:text()).then(()=>{b.textContent="Copied";setTimeout(()=>b.textContent=b.id==="cp"?"Copy link":"Copy as text",1500)});return}else if(b.id==="rs"){S.m={};S.k={};S.c={}}else return;render()});
  app.addEventListener("change",e=>{const x=e.target,d=x.dataset;if(d.t!==undefined){const i=+d.t,old=S.t[i];if(old){for(const s in S.m)if(P[s].t===old||S.m[s]===old)delete S.m[s];for(const k in S.k)if(owner(k)===old||S.k[k]===old)delete S.k[k];for(const c in S.c)if(c===old||S.c[c].to===old)delete S.c[c]}if(x.value)S.t[i]=x.value;else S.t.splice(i,1);S.t=S.t.filter(Boolean);const q=new URLSearchParams(location.search).get("p");if(q&&P[q]&&S.t.length===2&&!Object.keys(S.m).length&&S.t.includes(P[q].t))S.m[q]=others(P[q].t)[0]}
    else if(d.d)S.m[d.d]=x.value;else if(d.kd)S.k[d.kd]=x.value;else if(d.c){S.c[d.c]={to:others(d.c)[0],amt:Math.max(0,+x.value||0)}}else if(x.id==="wk")S.w=x.checked?1:0;else if(x.id==="dt")S.d=x.value;else return;render()});
  app.addEventListener("toggle",e=>{const d=e.target.dataset;if(d.o)open[d.o]=e.target.open?1:0;if(d.op)open["k"+d.op]=e.target.open?1:0},true)}
if(window.NBA)start();else document.addEventListener("DOMContentLoaded",start);
})();
