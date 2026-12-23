// node test_engine.js [seasons]: headless multi-season run with integrity and realism checks
const fs=require('fs'); global.window=global; const store={};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>delete store[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const N=+process.argv[2]||3; const fails=[];
const chk=(ok,msg)=>{ if(!ok) fails.push(msg); };
(async()=>{
const tid=CBBDATA.teams.find(t=>t.sh==='Duke').id;
let t0=Date.now(); C.newGame(tid); await C.save(); const G=()=>C.G;
console.log('setup ms',Date.now()-t0,'future classes',Object.keys(G().future).join(','),'sizes',Object.values(G().future).map(L=>L.length).join(','));
for(let s=0;s<N;s++){
  t0=Date.now(); G().injLog=0; let guard=0;
  while(G().phase!=='post' && guard++<200) C.advance();
  const g=G(); const T=Object.values(g.teams), n=g.ncaa;
  // realism
  const tot={pts:0,fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0,reb:0,ast:0,tov:0,stl:0,blk:0,gp:0};
  Object.values(g.players).forEach(p=>{ if(!p.tid) return; for(const k in tot) if(k!=='gp') tot[k]+=p.st[k]; });
  const games=T.reduce((a,t)=>a+t.rec.w+t.rec.l,0);
  const per=k=>(tot[k]/games).toFixed(1);
  const ppg=Object.values(g.players).filter(p=>p.tid&&p.st.gp>20).map(p=>p.st.pts/p.st.gp).sort((a,b)=>b-a);
  const mins=Object.values(g.players).filter(p=>p.tid&&p.st.gp>20).map(p=>p.st.min/p.st.gp).sort((a,b)=>b-a);
  // starting lineups by position
  let bal=0; T.forEach(t=>{ const r=C.rotation(t).filter(x=>x.st).map(x=>x.p.pos); const gd=r.filter(p=>p==='PG'||p==='SG').length, bg=r.filter(p=>p==='C'||p==='PF').length; if(gd>=1&&bg>=1) bal++; });
  console.log('\nSEASON',g.year,'ms',Date.now()-t0,'champ',C.tn(n.champ),'('+n.seedOf[n.champ]+' seed) FF',n.rounds[4].games.map(x=>C.tn(x.a)+'('+n.seedOf[x.a]+')/'+C.tn(x.b)+'('+n.seedOf[x.b]+')').join(' '));
  console.log(' team per game: pts',per('pts'),'FG%',(tot.fgm/tot.fga*100).toFixed(1),'3P%',(tot.tpm/tot.tpa*100).toFixed(1),'3PA',per('tpa'),'FT%',(tot.ftm/tot.fta*100).toFixed(1),'FTA',per('fta'),'reb',per('reb'),'ast',per('ast'),'tov',per('tov'),'stl',per('stl'),'blk',per('blk'));
  console.log(' top ppg',ppg.slice(0,3).map(x=>x.toFixed(1)).join(','),'top mpg',mins.slice(0,3).map(x=>x.toFixed(1)).join(','),'balanced lineups',bal+'/365','injuries',g.injLog,'per team',(g.injLog/365).toFixed(2));
  const u=g.teams[g.user]; console.log(' user',u.rec.w+'-'+u.rec.l,C.userRoundReached(g.user),'seed',n.seedOf[g.user],'job',g.job.sec,'goals',g.job.goals.map(x=>x.t).join(' | '));
  const seen={}; let dup=0; T.forEach(t=>t.roster.forEach(id=>{ if(seen[id]) dup++; seen[id]=1; if(g.players[id].tid!==t.id) dup+=100; }));
  chk(n.field.length===76,'field '+n.field.length); chk(new Set(n.r64.flat()).size===64,'r64'); chk(dup===0,'dup roster');
  chk(+per('pts')>62&&+per('pts')<82,'ppg '+per('pts'));
  C.advance(); const dr=g.draft; console.log(' draft: #1',dr.picks[0].name,C.tn(dr.picks[0].school)||dr.picks[0].other,'| college picks',dr.picks.filter(x=>x.pid).length,'| user drafted',dr.picks.filter(x=>x.school===g.user).length);
  C.advance();
  const ovr=Object.values(g.players).filter(p=>p.tid).map(p=>p.ovr).sort((a,b)=>b-a);
  const devs=[0,0,0,0]; Object.values(g.players).filter(p=>p.tid).forEach(p=>devs[p.dev||0]++);
  console.log(' offseason: rosters',Math.min(...T.map(t=>t.roster.length))+'-'+Math.max(...T.map(t=>t.roster.length)),'ovr top',ovr.slice(0,3).join(','),'median',ovr[Math.floor(ovr.length/2)],'dev N/I/S/E',devs.join('/'),'classes',g.year+':'+g.recruits.length,Object.keys(g.future).join(','),'awards POY',g.awards.slice(-1)[0].names[g.awards.slice(-1)[0].poy][0]);
  chk(Object.keys(g.future).length===3,'future classes '+Object.keys(g.future));
  console.log(' goals last',JSON.stringify((g.job.last||[]).map(x=>[x.t,x.ok])),'classRank',g.history.slice(-1)[0].cr);
  const u2=g.teams[g.user]; console.log(' portal phase: user roster',u2.roster.length,'space',C.space(u2).toFixed(2),'portal size',g.portal.length,'bidders top5',g.portal.slice(0,5).map(id=>C.portalBoard(g.players[id]).length).join(','), 'ask',g.portal.slice(0,5).map(id=>g.players[id].ask.toFixed(2)).join(','), C.portalBid(g.portal[0], g.players[g.portal[0]].ask));
  if(g.job.fired){ console.log(' FIRED, taking',C.tn(g.job.offers[0])); C.takeJob(g.job.offers[0]); }
  C.advance(); await C.save(); console.log(' save KB',Math.round(store.cbbgmSave3.length/1024));
}
console.log('\nFAILS:',fails.length?fails:'none');
})();
