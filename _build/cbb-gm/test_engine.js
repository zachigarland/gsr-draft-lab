// node test_engine.js [seasons]  - headless engine check
const fs=require('fs');
global.window=global; const store={};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>delete store[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8'));
eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const N=+process.argv[2]||3;
const duke=Object.values(CBBDATA.teams).find(t=>t.sh==='Duke').id;
(async()=>{let t0=Date.now(); C.newGame(duke); await C.save(); const G=()=>C.G;
console.log('setup ms',Date.now()-t0,'days',G().sched.length, 'save KB', Math.round(store.cbbgmSave1.length/1024));
const gc={}; G().sched.flat().forEach(g=>{gc[g.h]=(gc[g.h]||0)+1;gc[g.a]=(gc[g.a]||0)+1});
const counts=Object.values(gc); console.log('games/team min',Math.min(...counts),'max',Math.max(...counts));
for(let s=0;s<N;s++){
  t0=Date.now(); let guard=0;
  while(G().phase!=='post' && guard++<200) C.advance();
  const g=G(); const T=Object.values(g.teams);
  const top=C.poll().slice(0,8).map(i=>C.tn(i)+' '+g.teams[i].rec.w+'-'+g.teams[i].rec.l);
  const n=g.ncaa;
  console.log('\nSEASON',g.year,'ms',Date.now()-t0,'champ',C.tn(n.champ),'runner',C.tn(n.runner),'FF',n.rounds[4].games.map(x=>C.tn(x.a)+'/'+C.tn(x.b)).join(' '));
  console.log(' top8',top.join(', '));
  const u=g.teams[g.user]; console.log(' user',u.rec.w+'-'+u.rec.l,C.userRoundReached(g.user),'seed',n.seedOf[g.user]);
  const seeds1=n.regions.map(r=>{const s=r[1];return C.tn(s.t)}); console.log(' 1 seeds',seeds1.join(','),'field',n.field.length,'OR',n.orGames.map(x=>C.tn(x.h)+'-'+C.tn(x.a)).slice(0,4).join(' '));
  const ppg=Object.values(g.players).filter(p=>p.tid&&p.st.gp>20).map(p=>p.st.pts/p.st.gp).sort((a,b)=>b-a);
  console.log(' top ppg',ppg.slice(0,5).map(x=>x.toFixed(1)).join(','),'avg team pts',(T.reduce((a,t)=>a+t.rec.pf,0)/T.reduce((a,t)=>a+t.rec.w+t.rec.l,0)).toFixed(1));
  const commits=g.recruits.filter(r=>r.commit).length; console.log(' recruits committed',commits,'of',g.recruits.length,'user commits',u.commits.length);
  // integrity
  const seen={}; let dup=0; T.forEach(t=>t.roster.forEach(id=>{ if(seen[id]) dup++; seen[id]=1; if(g.players[id].tid!==t.id) dup+=100; }));
  const s64=new Set(n.r64.flat()); console.log(' checks: field',n.field.length,'aq',n.aq.length,'r64',s64.size,'dupRoster',dup,'neg nil space teams',T.filter(t=>C.space(t)< -0.5).length);
  C.advance(); // offseason
  const ros=T.map(t=>t.roster.length); console.log(' after offseason roster min',Math.min(...ros),'max',Math.max(...ros),'portal left',g.portal.length,'players',Object.keys(g.players).length,'save KB',Math.round((store.cbbgmSave1||'').length/1024));
  const ovr=Object.values(g.players).filter(p=>p.tid).map(p=>p.ovr); ovr.sort((a,b)=>b-a); console.log(' ovr top',ovr.slice(0,3).join(','),'median',ovr[Math.floor(ovr.length/2)]);
  C.advance(); await C.save(); console.log(' off',JSON.stringify(g.lastOff),'cls',['FR','SO','JR','SR','GR'].map(c=>Object.values(g.players).filter(p=>p.tid&&p.cls===c).length).join('/')); console.log(' gz save KB',Math.round(store.cbbgmSave1.length/1024));// close portal
}
})();
// user recruiting check
(async()=>{ await new Promise(r=>setTimeout(r,100)); })();
