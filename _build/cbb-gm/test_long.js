// node test_long.js [seasons] [team] : long runs on Easy, Medium and Hard with integrity checks after every phase
const fs=require('fs'); global.window=global; const store={};
global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>delete store[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const N=+process.argv[2]||6; const TEAM=process.argv[3]||'Iowa';
const only=process.argv[4];
const fails=[]; const chk=(ok,msg)=>{ if(!ok && fails.length<40) fails.push(msg); };
const fin=(v,where)=>{ if(typeof v==='number' && !Number.isFinite(v)) chk(false,'NaN at '+where); };
function scan(tag){
  const g=C.G;
  for(const T of Object.values(g.teams)){
    ['nil','nilBase','pres','fac','cs'].forEach(k=>fin(T[k],tag+' team '+T.sh+'.'+k));
    Object.entries(T.rec).forEach(([k,v])=>fin(v,tag+' rec '+T.sh+'.'+k));
    const seen=new Set();
    for(const id of T.roster){ const P=g.players[id]; chk(!!P,tag+' missing player '+id+' on '+T.sh); if(!P) continue; chk(P.tid===T.id,tag+' tid mismatch '+P.n); chk(!seen.has(id),tag+' dup '+P.n); seen.add(id); }
  }
  const onRoster=new Set(); Object.values(g.teams).forEach(T=>T.roster.forEach(id=>{ chk(!onRoster.has(id),tag+' player on two rosters '+id); onRoster.add(id); }));
  for(const P of Object.values(g.players)){
    ['ovr','pot','nil','fat','inj'].forEach(k=>fin(P[k],tag+' player '+P.n+'.'+k)); (P.a||[]).forEach((v,i)=>fin(v,tag+' attr '+P.n+'['+i+']'));
    Object.entries(P.st||{}).forEach(([k,v])=>fin(v,tag+' stat '+P.n+'.'+k));
    if(P.tid) chk(onRoster.has(P.id),tag+' player with tid but not on roster '+P.n);
  }
  for(const r of g.recruits){ ['ovr','tru','pot','ask'].forEach(k=>fin(r[k],tag+' recruit '+r.n+'.'+k)); Object.values(r.interest||{}).forEach(v=>fin(v,tag+' interest '+r.n)); }
}
(async()=>{
for(const diff of ['easy','medium','hard']){
  if(only && only!==diff) continue;
  const tid=CBBDATA.teams.find(t=>t.sh===TEAM).id; C.newGame(tid, diff); const g=C.G;
  const line=[]; let fired=0, t0=Date.now();
  for(let s=0;s<N;s++){
    let guard=0;
    while(g.phase!=='post' && guard++<300){ if(g.phase==='pre'||g.phase==='reg'){ C.simWeek(); } else C.advance(); }
    scan(diff+' '+g.year+' post');
    // box scores add up for every saved game
    for(const [id,b] of Object.entries(g.box||{})){ const ph=b.ph.reduce((a,r)=>a+r[5],0), pa=b.pa.reduce((a,r)=>a+r[5],0); chk(ph===b.hs&&pa===b.as, diff+' box mismatch '+id); }
    C.advance(); // draft
    C.advance(); // offseason, portal opens
    if(g.job.fired){ fired++; C.takeJob(g.job.offers[0]); }
    scan(diff+' '+g.year+' portal');
    while(g.phase==='portal') C.advance();
    scan(diff+' '+g.year+' pre');
    const T=Object.values(g.teams); const sizes=T.map(t=>t.roster.length);
    chk(Math.min(...sizes)>=13&&Math.max(...sizes)<=15, diff+' roster sizes '+Math.min(...sizes)+'-'+Math.max(...sizes));
    const limbo=Object.values(g.players).filter(P=>!P.tid&&!P.gone).length;
    const over=T.filter(t=>C.space(t)<-1.5).length;
    const h=g.history[g.history.length-1];
    line.push(`${h.y}: ${C.tn(h.team)} ${h.w}-${h.l} ${h.ncaa}${h.seed?' ('+h.seed+')':''} cls#${h.cr} sec ${g.job.sec}`);
    chk(limbo<1200, diff+' players in limbo '+limbo);
    if(over>5) chk(false, diff+' teams over budget by $1.5M+: '+over);
  }
  await C.save();
  const ovr=Object.values(g.players).filter(p=>p.tid).map(p=>p.ovr).sort((a,b)=>b-a);
  console.log(`\n${diff.toUpperCase()} (${TEAM}) ${((Date.now()-t0)/1000/N).toFixed(1)}s/season, fired ${fired}x, achievements ${Object.keys(g.ach||{}).length}, save ${Math.round((store.cbbgmSave3||'').length/1024)} KB, league top/median OVR ${ovr[0]}/${ovr[Math.floor(ovr.length/2)]}`);
  line.forEach(l=>console.log('  '+l));
}
console.log('\nNBA GM classes saved:', Object.keys(JSON.parse(store.gfoCBBDraft||'{}')).join(','));
console.log('FAILS:', fails.length?fails:'none');
})().catch(e=>{ console.log('ERROR', e.stack); process.exit(1); });
