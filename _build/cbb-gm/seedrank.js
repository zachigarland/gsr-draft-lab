const fs=require('fs'); global.window=global; const store={};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>delete store[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const by={};
for(let s=0;s<5;s++){ C.newGame(CBBDATA.teams[s*53%365].id); while(C.G.phase!=='or') C.advance(); const N=C.G.ncaa;
 const rs=Object.values(C.G.teams).map(t=>[t.id,C.teamRating(t)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
 for(const t of N.field){ const l=N.seedOf[t]; (by[l]=by[l]||[]).push(rs.indexOf(t)+1); } }
const med=a=>{a=a.slice().sort((x,y)=>x-y); return a[Math.floor(a.length/2)];};
console.log(JSON.stringify(Object.keys(by).map(l=>[+l,med(by[l])])));
