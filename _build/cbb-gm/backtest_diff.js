// node backtest_diff.js <team> <difficulty> <reps> <seasons> : one line of JSON per season, for the user's school and a fixed panel of
// schools the computer runs, so each difficulty can be compared with how the computer does with the same school.
// The user is passive: staff auto-recruiting on, no manual moves, takes the first job offer if fired.
const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB;
const [team, diff, reps, seasons] = [process.argv[2], process.argv[3]||'medium', +(process.argv[4]||1), +(process.argv[5]||4)];
const PANEL=['Kentucky','Michigan St','Iowa','Boston College','Saint Mary\'s','Drake','Chicago St'];
const idOf=n=>CBBDATA.teams.find(t=>t.sh===n).id;
const RI=["Missed","Opening Round","Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","Runner-up","Champion"];
for(let r=0;r<reps;r++){
  C.newGame(idOf(team), diff); const g=C.G; const startUser=g.user;
  for(let s=0;s<seasons;s++){
    let guard=0; while(g.phase!=='post' && guard++<400){ if(g.phase==='pre'||g.phase==='reg') C.simWeek(); else C.advance(); }
    const rankOf=id=>Object.values(g.teams).map(t=>[t.id,C.teamRating(t)]).sort((a,b)=>b[1]-a[1]).findIndex(x=>x[0]===id)+1;
    const rec=id=>{ const T=g.teams[id]; const res=C.userRoundReached(id); return {w:T.rec.w,l:T.rec.l,round:RI.indexOf(res),seed:g.ncaa.seedOf[id]||0,rk:rankOf(id),cr:C.classRank(id)}; };
    const out={team, diff, rep:r, season:s, user:{...rec(g.user), school:C.tn(g.user), sec:g.job.sec}, panel:{}};
    for(const n of PANEL){ const id=idOf(n); if(id!==g.user && id!==startUser) out.panel[n]=rec(id); }
    C.advance(); C.advance();   // draft, offseason
    out.user.fired = g.job.fired?1:0; out.user.secAfter=g.job.sec; const h=g.history[g.history.length-1]; out.user.goals=h.goals; out.user.gn=h.gn; out.user.glist=(g.job.last||[]).map(x=>x.k+':'+(x.ok?1:0)).join(',');
    if(g.job.fired) C.takeJob(g.job.offers[0]);
    while(g.phase==='portal') C.advance();
    console.log(JSON.stringify(out));
  }
}
