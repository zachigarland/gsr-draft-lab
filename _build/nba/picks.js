// Resolves every first and second-round pick from 2027 to 2033 with the site's own pick rules. Output: work/picks.json and work/picks27.json
const fs=require("fs"),vm=require("vm"),path=require("path");const ROOT=path.resolve(__dirname,"../.."),W=process.env.NBA_WORK||"/home/claude/work";
const lg=JSON.parse(fs.readFileSync(W+"/nba_league.json")),T=lg.teams;
const el=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>"":el(),apply:()=>el(),set:()=>true});
const ctx={window:{},document:{currentScript:null,scripts:[],querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({style:{},dataset:{}}),head:{appendChild(){}},body:{appendChild(){}}},location:{href:"http://x/",search:""},localStorage:{getItem:()=>null,setItem(){}},console,addEventListener(){},fetch:()=>Promise.reject(),URLSearchParams,setTimeout,Math,Date};ctx.window=ctx;vm.createContext(ctx);
ctx.URL=URL;ctx.URLSearchParams=URLSearchParams;ctx.Image=function(){return {};};vm.runInContext(fs.readFileSync(ROOT+"/tools/tools.js","utf8"),ctx);const GSR=ctx.GSR;
// teams_meta.json: {TEAM: {conf: "East"/"West"}}, made from nba/data/tool.json if missing
if(!fs.existsSync(W+"/teams_meta.json")){const t=JSON.parse(fs.readFileSync(ROOT+"/nba/data/tool.json")).T;const m={};Object.keys(t).forEach(k=>m[k]={conf:t[k].cf});fs.writeFileSync(W+"/teams_meta.json",JSON.stringify(m));}
const conf=JSON.parse(fs.readFileSync(W+"/teams_meta.json"));
const teams=Object.keys(T).map(t=>({t,w:T[t].w,l:T[t].l,pct:T[t].pct,conf:conf[t].conf,seed:T[t].seed}));
const c=GSR.classify(teams);const order=[...c.lottery.map(x=>x.t),...c.playoff.map(x=>x.t)];
const r1=GSR.resolveOwners(order),o2=GSR.round2Order(teams),r2=GSR.resolveOwners2(o2,r1);
const FIX={BRK:"BKN",CHO:"CHA",PHO:"PHX"},f=x=>x==null?null:(FIX[x]||x);
const src=fs.readFileSync(ROOT+"/_build/nba-gm/ledger.js","utf8");const c2={};vm.createContext(c2);vm.runInContext(src+";this.PO=PICK_OBLIGATIONS;this.LO=LEDGER_OPS;this.RL=resolveLedger;",c2);
const EXTRA=[{year:2031,round:1,from:"MIL",to:null,note:"Forfeited to the league (Gary Trent Jr. ruling, December 2026)"},{year:2032,round:1,from:"MIL",to:null,note:"Forfeited to the league (Gary Trent Jr. ruling, December 2026)"}];
const PO=c2.PO.concat(EXTRA.filter(e=>!c2.PO.some(o=>o.year===e.year&&o.round===1&&o.from==="MIL"&&o.to===null)));
const inv={BKN:"BRK",CHA:"CHO",PHX:"PHO"},led=order.map(t=>inv[t]||t);
c2.PO.length=0;PO.forEach(o=>c2.PO.push(o));
const nth=["best","second","third","fourth","fifth"];const out={order,asof:lg.through};
out[2027]={r1:r1.map(p=>({pick:p.pick,orig:p.orig,owner:p.owner,note:(GSR.OWN_NOTES||{})[p.orig]||""})),r2:r2.map(p=>({pick:p.pick,orig:p.orig,owner:p.owner,note:p.note||""}))};
for(let y=2028;y<=2033;y++){const own=c2.RL(y,led),N={};led.forEach(t=>N[t]=[]);
  PO.filter(o=>o.year===y&&o.round===1).forEach(o=>N[o.from].push(o.note+(o.protection&&!/protect/i.test(o.note)?`, top-${o.protection.n} protected`:"")));
  const sw={};(c2.LO[y]||[]).forEach(op=>{if(op.swap){const[a,b]=op.swap;N[a].push(`Can swap for ${f(b)}'s pick`+(op.noTop?` unless it lands top ${op.noTop}`:""));N[b].push(`${f(a)} can swap for it`+(op.noTop?` outside the top ${op.noTop}`:""));sw[a]=sw[b]=1}
    else if(op.rank){const t=op.rank.map(f).join(", ").replace(/, ([^,]*)$/," and $1")+" pool: "+op.owners.map((o,i)=>`${nth[i]} to ${f(o)}`).join(", ")+(op.excl?`. ${Object.entries(op.excl).map(([k,v])=>`${f(k)} keeps its own if it lands top ${v}`).join(", ")}`:"");op.rank.forEach(r=>N[r].push(t))}
    else if(op.lacPhi){N.LAC.push("To Boston at 17-30. Otherwise Boston gets the better of its own and this one, and Philadelphia gets the other");N.BOS.push("Tied to the Clippers' pick and a San Antonio swap")}});
  const r=led.map(t=>({orig:f(t),owner:f(own[t]),note:N[t].join(". "),swap:!!sw[t]}));
  const s=led.map(t=>{const o=PO.find(o=>o.year===y&&o.round===2&&o.from===t);return{orig:f(t),owner:o?f(o.to):f(t),note:o?o.note.replace(/ \((the more favorable of several picks|split by pick range on RealGM); simplified\)/," (part of a multi-team group)"):""}});
  out[y]={r1:r,r2:s}}
fs.writeFileSync(W+"/picks.json",JSON.stringify(out));const n={};Object.keys(T).forEach(t=>n[t]=r1.filter(p=>p.owner===t).length);fs.writeFileSync(W+"/picks27.json",JSON.stringify(n));
console.log("2027 firsts",JSON.stringify(n));for(let y=2028;y<=2033;y++){const k={};out[y].r1.forEach(p=>k[p.owner]=(k[p.owner]||0)+1);console.log(y,JSON.stringify(k))}
