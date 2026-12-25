// node calib_goals.js [seasons] [start school] [out.json] : for every computer-run school, what the AD goal formulas
// would have asked at goal-setting time (portal close) and what the school did, so each goal can be set to be met
// about as often as the others on Medium. Analyze with calib_goals_report.py.
const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>delete st[k]};
const dir=__dirname+'/../../cbb-gm/';
eval(fs.readFileSync(dir+'data.js','utf8'));
eval(fs.readFileSync(dir+'game.js','utf8').replace('window.CBB = {','window.__X={expSeason,expWins,tacOf,teamRating,confStandings,userRoundReached,classRank};\nwindow.CBB = {'));
const C=window.CBB, X=window.__X, RO=C.RORDER;
const seasons=+(process.argv[2]||4), start=process.argv[3]||'Drake', outFile=process.argv[4]||'/tmp/calib.json';
C.newGame(CBBDATA.teams.find(t=>t.sh===start).id,'medium'); const g=C.G;
const out=[];
for(let s=0;s<seasons;s++){
  const teams=Object.values(g.teams);
  const tr={}; teams.map(t=>[t.id,X.teamRating(t)]).sort((a,b)=>b[1]-a[1]).forEach((x,i)=>tr[x[0]]=i+1);
  const E={}, cw={}, kind={}, presRank={}, ctg={}, byConf={};
  for(const t of teams){
    E[t.id]=X.expSeason(t.id); cw[t.id]=X.expWins(t.id,true);
    const id=X.tacOf(t); kind[t.id]=(id.pace==='fast'||id.off==='three')?'ppg':(id.pace==='slow'||id.def!=='man')?'opp':'home';
    presRank[t.id]=teams.filter(u=>u.pres>t.pres).length+1; (byConf[t.conf]=byConf[t.conf]||[]).push(t.id);
  }
  for(const ids of Object.values(byConf)) ids.slice().sort((a,b)=>cw[b]-cw[a]).forEach((id,i)=>ctg[id]=i+1);
  let guard=0; while(g.phase!=='post'&&guard++<400){ if(g.phase==='pre'||g.phase==='reg') C.simWeek(); else C.advance(); }
  for(const t of teams){
    if(t.id===g.user) continue;
    const gp=(t.rec.w+t.rec.l)||1, e=E[t.id], rg=(t.games||[]).filter(x=>x.y===g.year&&!x.tag), rn=rg.length||1;
    out.push({s, tr:tr[t.id], kind:kind[t.id], ew:e.w, eppg:e.ppg, eopp:e.oppg, ehome:e.homeW,
      w:t.rec.w, ppg:t.rec.pf/gp, opp:t.rec.pa/gp, home:(t.games||[]).filter(x=>x.y===g.year&&x.home===1&&x.us>x.them).length,
      rppg:rg.reduce((a,x)=>a+x.us,0)/rn, ropp:rg.reduce((a,x)=>a+x.them,0)/rn, rhome:rg.filter(x=>x.home===1&&x.us>x.them).length, rgp:rg.length, ngp:gp,
      rd:RO.indexOf(X.userRoundReached(t.id)), ctg:ctg[t.id], pos:X.confStandings(t.conf).findIndex(u=>u.id===t.id)+1,
      cr:X.classRank(t.id), cg:Math.max(5,Math.min(320,Math.round(presRank[t.id]*0.9+12)))});
  }
  C.advance(); C.advance();
  if(g.job.fired) C.takeJob(g.job.offers[0]);
  while(g.phase==='portal') C.advance();
}
fs.writeFileSync(outFile, JSON.stringify(out)); console.log('rows', out.length, '->', outFile);
