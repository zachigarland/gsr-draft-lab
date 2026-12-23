// node calibrate.js : compare simulated NCAA seed results with 1985-2026 history (bracketodds.cs.illinois.edu)
const fs=require('fs'); global.window=global; const store={};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>delete store[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB;
const HIST={'1-16':.988,'2-15':.933,'3-14':.860,'4-13':.799,'5-12':.646,'6-11':.610,'7-10':.616,'8-9':.470,'1-8/9':.84,'2-7/10':.69,'1-4/5':.75,'E8 1-2':.53};
// seed of champion history: 1 seeds won 26 of 40 (65%)
const brackets=[];
const NS=+process.argv[2]||5;
for(let s=0;s<NS;s++){
  C.newGame(CBBDATA.teams[s*37%365].id);
  while(C.G.phase!=='or') C.advance();
  const N=C.G.ncaa; const rt={}; N.field.forEach(i=>rt[i]=C.em(i));
  brackets.push({regions:N.regions, orGames:N.orGames, seedOf:N.seedOf, rt});
}
function ncdf(z){ const t=1/(1+0.2316419*Math.abs(z)); const d=0.3989423*Math.exp(-z*z/2); const p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274)))); return z>0?1-p:p; }
function run(K,SD,trials){
  const tally={}; const add=(k,w)=>{ tally[k]=tally[k]||[0,0]; tally[k][0]+=w; tally[k][1]++; };
  let champ1=0, champs=0, ff1=0;
  for(const b of brackets){
    const P=(a,c)=>ncdf((b.rt[a]-b.rt[c])*K/SD);
    for(let t=0;t<trials;t++){
      const orW={}; b.orGames.forEach(g=>orW[g.slot]=Math.random()<P(g.h,g.a)?g.h:g.a);
      let regs=b.regions.map(r=>C.ORDER.map(l=>{const sl=r[l]; return sl.t||orW[sl.or.slot];}));
      for(let k=0;k<4;k++){
        regs=regs.map(reg=>{ const w=[]; for(let i=0;i<reg.length;i+=2){ const a=reg[i],c=reg[i+1]; const sa=b.seedOf[a], sc=b.seedOf[c]; const x=Math.random()<P(a,c)?a:c; const hi=sa<sc?a:c, lo=hi===a?c:a; const shi=Math.min(sa,sc), slo=Math.max(sa,sc);
          if(k===0) add(shi+'-'+slo, x===hi?1:0);
          if(k===1 && shi===1) add('1-8/9',x===hi?1:0); if(k===1&&shi===2) add('2-7/10',x===hi?1:0);
          if(k===2 && shi===1 && (slo===4||slo===5)) add('1-4/5',x===hi?1:0);
          if(k===3 && shi===1 && slo===2) add('E8 1-2',x===hi?1:0);
          w.push(x);} return w; });
      }
      const f=regs.map(r=>r[0]); f.forEach(x=>{ if(b.seedOf[x]===1) ff1++; });
      const s1=Math.random()<P(f[0],f[1])?f[0]:f[1], s2=Math.random()<P(f[2],f[3])?f[2]:f[3]; const ch=Math.random()<P(s1,s2)?s1:s2;
      champs++; if(b.seedOf[ch]===1) champ1++;
    }
  }
  let err=0; const rows=[];
  for(const k in HIST){ const v=tally[k]?tally[k][0]/tally[k][1]:NaN; err+=(v-HIST[k])**2; rows.push(k+' '+v.toFixed(3)+' (hist '+HIST[k]+')'); }
  const c1=champ1/champs, f1=ff1/champs/4;
  err+=(c1-0.65)**2+(f1-0.41)**2;   // 1 seeds: 65% of titles, about 41% of Final Four spots
  return {err, rows, c1, f1};
}
let best=null;
for(const K of [1]) for(const SD of [10.4]){ const r=run(K,SD,150); if(!best||r.err<best.err) best={K,SD,...r}; console.log(K,SD,'err',r.err.toFixed(4),'1seed title',r.c1.toFixed(2),'FF',r.f1.toFixed(2)); }
console.log('BEST',best.K,best.SD); const fin=run(best.K,best.SD,600); fin.rows.forEach(x=>console.log(' ',x)); console.log('  1 seed titles',fin.c1.toFixed(3),'(hist .65)  1 seeds in FF',fin.f1.toFixed(3),'(hist ~.41)');
