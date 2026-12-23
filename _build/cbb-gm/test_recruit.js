const fs=require('fs'); global.window=global; const store={};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>delete store[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const tid=CBBDATA.teams.find(t=>t.sh==='Ohio State').id; C.newGame(tid); const g=C.G;
const U=g.teams[tid]; console.log('next space',C.nextSpace(U).toFixed(2),'space',C.space(U).toFixed(2));
const targets=g.recruits.filter(r=>r.stat==='open'&&r.rk>100).slice(0,8);
targets.forEach(r=>console.log(' target',r.rk,r.n,r.ovr,'ask',r.ask.toFixed(2),r.stat));
let d=0; while(g.phase==='pre'||g.phase==='reg'){ for(const r of targets){ if(r.commit===tid) continue; C.act(r.id,'call'); if(!r.visit) C.act(r.id,'visit'); if(!r.offer) console.log('  offer',C.act(r.id,'offer',Math.min(r.ask, C.nextSpace(U)/3))); } C.simDay(); C.simDay(); d++; }
console.log('user commits',U.commits.length, targets.map(r=>r.n+':'+(r.commit?C.tn(r.commit):'open')).join(', '));
console.log('top10 class', g.recruits.slice().sort((a,b)=>a.rk-b.rk).slice(0,12).map(r=>r.rk+' '+(r.commit?C.tn(r.commit):'-')).join(' | '));
console.log('openSpots-ish returners', U.roster.filter(id=>!['SR','GR'].includes(g.players[id].cls)).length, 'commits', U.commits.length);
targets.forEach(r=>{const e=C.interestRank(r).slice(0,3).map(([t,v])=>C.tn(t)+':'+v.toFixed(0)); console.log(r.n,r.ovr,'user',(r.interest[tid]||0).toFixed(0),e.join(' '),'appeal',C.appeal(U,r,r.offer).toFixed(0))});
