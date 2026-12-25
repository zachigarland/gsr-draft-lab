// node diag_scoring.js [seasons] : who the top scorers are each season (class, rating, team strength), next to the real 2026-27 season so far
const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const N=+process.argv[2]||3; const USEPv=process.env.USEP||'default';
C.newGame(CBBDATA.teams.find(t=>t.sh==='Drake').id); const g=C.G;
const med=a=>{ const s=a.slice().sort((x,y)=>x-y); return s.length?s[Math.floor(s.length/2)]:0; };
const trank=()=>{ const r={}; Object.values(g.teams).map(t=>[t.id,C.teamRating(t)]).sort((a,b)=>b[1]-a[1]).forEach((x,i)=>r[x[0]]=i+1); return r; };
function report(tag, list, rk){   // list: [{ppg, cls, ovr, tid, ownRank}]
  const top=list.slice().sort((a,b)=>b.ppg-a.ppg), t100=top.slice(0,100), cls={};
  t100.forEach(p=>cls[p.cls]=(cls[p.cls]||0)+1);
  const tb=[0,0,0]; t100.forEach(p=>{ const r=rk[p.tid]; tb[r<=50?0:r<=150?1:2]++; });
  const fr=list.filter(p=>p.cls==='FR').sort((a,b)=>b.ovr-a.ovr).slice(0,10);
  console.log(`${tag.padEnd(10)} 20+:${String(top.filter(p=>p.ppg>=20).length).padStart(3)}  100th ${t100[99].ppg.toFixed(1)}  top100 by class ${JSON.stringify(cls)}  ovr med ${med(t100.map(p=>p.ovr))}  team rank 1-50/51-150/151+ ${tb.join('/')}  own-team rank 1: ${t100.filter(p=>p.own===1).length}`);
  console.log(`${''.padEnd(10)} 10 best freshmen by ovr: ovr ${fr.map(p=>p.ovr).join(',')}  ppg ${fr.map(p=>p.ppg.toFixed(1)).join(',')}  own-team ovr rank ${fr.map(p=>p.own).join(',')}`);
}
const ownRank=(tid,pid)=>{ const T=g.teams[tid]; return T.roster.map(id=>g.players[id]).filter(Boolean).sort((a,b)=>b.ovr-a.ovr).findIndex(p=>p.id===pid)+1; };
// real season so far (6+ games), ratings as the game starts
{ const rk=trank(); const by={}; Object.values(g.players).forEach(q=>by[q.n+'|'+q.tid]=q);
  const list=CBBDATA.players.filter(p=>p.s&&p.s[0]>=6&&by[p.n+'|'+p.t]).map(p=>{ const q=by[p.n+'|'+p.t]; return {ppg:p.s[2],cls:p.cls,ovr:p.ovr,tid:q.tid,own:ownRank(q.tid,q.id)}; });
  report('real 26-27', list, rk); }
for(let s=0;s<N;s++){
  let guard=0; while(g.phase!=='post'&&guard++<400){ if(g.phase==='pre'||g.phase==='reg') C.simWeek(); else C.advance(); }
  const rk=trank(); const list=Object.values(g.players).filter(p=>p.tid&&p.st.gp>=15).map(p=>({ppg:p.st.pts/p.st.gp,cls:p.cls,ovr:p.ovr,tid:p.tid,own:ownRank(p.tid,p.id)}));
  report('sim '+g.year, list, rk);
  { let pts=0,gp=0,fga=0; for(const T of Object.values(g.teams)){ pts+=T.rec.pf; gp+=T.rec.w+T.rec.l; } const pl=Object.values(g.players).filter(p=>p.tid&&p.st.gp>=15); const tm=Object.values(g.teams).map(T=>{ const r=T.roster.map(id=>g.players[id]).filter(p=>p&&p.st.gp>=15).map(p=>p.st.pts/p.st.gp).sort((a,b)=>b-a); return r.length>1?r[0]/(T.rec.pf/Math.max(1,T.rec.w+T.rec.l)):0; });
    console.log(`${''.padEnd(10)} team ppg ${(pts/gp).toFixed(1)} | top scorer share of team points med ${(tm.sort((a,b)=>a-b)[Math.floor(tm.length/2)]*100).toFixed(1)}% q90 ${(tm[Math.floor(tm.length*0.9)]*100).toFixed(1)}% | usage env USEP ${USEPv}`); }
  const byc={}; Object.values(g.players).filter(p=>p.tid).forEach(p=>{ (byc[p.cls]=byc[p.cls]||[]).push(p.ovr); });
  const allo=Object.values(g.players).filter(p=>p.tid).map(p=>p.ovr).sort((x,y)=>y-x);
  console.log(`${''.padEnd(10)} league ovr: 10th ${allo[9]} 60th ${allo[59]} 300th ${allo[299]} median ${allo[Math.floor(allo.length/2)]} | by class ${['FR','SO','JR','SR','GR'].filter(k=>byc[k]).map(k=>k+' '+med(byc[k])).join(', ')}  | top-25 teams' best player ovr med ${med(Object.values(g.teams).filter(t=>rk[t.id]<=25).map(t=>Math.max(...t.roster.map(id=>g.players[id]?g.players[id].ovr:0))))}`);
  C.advance(); C.advance(); if(g.job.fired) C.takeJob(g.job.offers[0]); while(g.phase==='portal') C.advance();
}
