// node backtest_real.js : the game's win odds and margins against the real 2026-27 D1 vs D1 results played so far (ESPN, through Dec 22)
// In-sample (ratings come from the same box scores), so it checks the shape of the game model: home edge, spread, calibration.
const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const SC=JSON.parse(fs.readFileSync(__dirname+'/data/cbb_schedules.json','utf8'));
C.newGame(CBBDATA.teams[0].id); const g=C.G;
const games=Object.values(SC).filter(x=>x[4]===1 && g.teams[x[1]] && g.teams[x[2]] && (x[5]||x[6]));
const SD=+(process.env.SD||11.2), PACE={slow:0.92,normal:1,fast:1.08};
const Phi=z=>0.5*(1+Math.tanh(z*0.7978845608*(1+0.044715*z*z)));
let n=0, hw=0, hwN=0, close=0, blow=0, sse=0, brier=0, ll=0, sumRes=0, sumAbs=0; const buckets={}; const res=[];
let simClose=0, simBlow=0, simHW=0, simN=0;
for(const x of games){
  const [d,h,a,neu,,hs,as]=x; const H=g.teams[h], A=g.teams[a];
  const th=C.tacOf(H), ta=C.tacOf(A); const pm=(PACE[th.pace]+PACE[ta.pace])/2;
  const pred=((C.em(h)-C.em(a)) + C.planEdge(H,A) - C.planEdge(A,H))*pm + (neu?0:C.homeEdge(H));
  const act=hs-as; const p=Phi(pred/(SD*Math.sqrt(pm)));
  n++; if(!neu){ hwN++; if(act>0) hw++; }
  if(Math.abs(act)<=5) close++; if(Math.abs(act)>=20) blow++;
  const r=act-pred; sse+=r*r; sumRes+=r; sumAbs+=Math.abs(r); res.push([pred,act]);
  brier+=(p-(act>0?1:0))**2; ll+=-Math.log(act>0?Math.max(1e-6,p):Math.max(1e-6,1-p));
  const b=Math.min(9,Math.floor(p*10)); buckets[b]=buckets[b]||[0,0]; buckets[b][0]++; buckets[b][1]+=act>0?1:0;
  // what the game's own noise would give for the same matchup
  for(let k=0;k<20;k++){ const m=pred+SD*Math.sqrt(pm)*(()=>{ let u=0,v=0; while(!u)u=Math.random(); while(!v)v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); })(); simN++; if(Math.abs(m)<=5) simClose++; if(Math.abs(m)>=20) simBlow++; if(!neu&&m>0) simHW++; }
}
const mx=res.reduce((s,r)=>s+r[0],0)/n, my=res.reduce((s,r)=>s+r[1],0)/n;
const slope=res.reduce((s,r)=>s+(r[0]-mx)*(r[1]-my),0)/res.reduce((s,r)=>s+(r[0]-mx)**2,0);
const neuN=games.filter(x=>x[3]).length;
console.log(`games: ${n} D1 vs D1 played (${neuN} neutral)`);
console.log(`home teams won ${(hw/hwN*100).toFixed(1)}% of ${hwN} true road/home games (game model: ${(simHW/(simN*(hwN/n))*100).toFixed(1)}%)`);
console.log(`decided by 5 or fewer: real ${(close/n*100).toFixed(1)}% | game model ${(simClose/simN*100).toFixed(1)}%`);
console.log(`decided by 20 or more: real ${(blow/n*100).toFixed(1)}% | game model ${(simBlow/simN*100).toFixed(1)}%`);
console.log(`actual minus predicted margin: mean ${(sumRes/n).toFixed(2)}, SD ${Math.sqrt(sse/n).toFixed(2)} (game uses ${SD} x pace), mean abs ${(sumAbs/n).toFixed(2)}, slope ${slope.toFixed(3)}`);
console.log(`Brier ${(brier/n).toFixed(4)}  log loss ${(ll/n).toFixed(4)}`);
console.log('calibration (predicted win chance -> actual):');
Object.keys(buckets).sort((a,b)=>a-b).forEach(b=>{ const [c,w]=buckets[b]; console.log(`  ${b*10}-${b*10+10}%: ${c} games, won ${(w/c*100).toFixed(1)}%`); });
