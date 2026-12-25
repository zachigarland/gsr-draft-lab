// node backtest_league.js [seasons] : league-wide realism over several simulated seasons, next to real benchmarks
const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const N=+process.argv[2]||3;
C.newGame(CBBDATA.teams.find(t=>t.sh==='Drake').id); const g=C.G;
const agg={}; const add=(k,v)=>{ (agg[k]=agg[k]||[]).push(v); };
for(let s=0;s<N;s++){
  // regular season, game by game
  let hw=0,hn=0,close=0,blow=0,n=0,ot=0;
  while(g.phase==='pre'||g.phase==='reg'){
    const day=g.sched[g.day]||[];
    C.simDay();
    for(const x of day){ if(!x.done) continue; n++; const m=x.hs-x.as; if(!x.neutral){ hn++; if(m>0) hw++; } if(Math.abs(m)<=5) close++; if(Math.abs(m)>=20) blow++; if(x.ot) ot++; }
  }
  const T=Object.values(g.teams);
  add('home win % (D1 vs D1, true home)', hw/hn*100); add('games decided by 5 or fewer %', close/n*100); add('games decided by 20+ %', blow/n*100); add('overtime games %', ot/n*100);
  add('unbeaten teams after regular season', T.filter(t=>t.rec.l===0).length);
  add('best regular-season record (wins)', Math.max(...T.map(t=>t.rec.w)));
  // conference tournaments: how often the top seed wins
  const top={}; for(const c of new Set(T.map(t=>t.conf))) top[c]=C.confStandings(c)[0].id;
  while(g.phase==='ctour') C.advance();
  const cs=Object.entries(g.ctour); add('conference tournaments won by the No. 1 seed %', cs.filter(([c,x])=>x.champ===top[c]).length/cs.length*100);
  C.advance(); // selection
  const bids={}; g.ncaa.field.forEach(id=>{ const c=CBBDATA.confs[g.teams[id].conf]; bids[c]=(bids[c]||0)+1; });
  const big=['SEC','Big Ten','Big 12','ACC','Big East'];
  add('bids: SEC / Big Ten / Big 12 / ACC / Big East', big.map(c=>bids[c]||0).join('/'));
  add('one-bid leagues', Object.values(bids).filter(v=>v===1).length);
  while(g.phase!=='post') C.advance();
  const champ=g.teams[g.ncaa.champ]; add('champion win %', champ.rec.w/(champ.rec.w+champ.rec.l)*100); add('champion seed', g.ncaa.seedOf[g.ncaa.champ]);
  // players
  const ps=Object.values(g.players).filter(p=>p.tid&&p.st.gp>=15);
  const per=k=>ps.map(p=>p.st[k]/p.st.gp).sort((a,b)=>b-a);
  const ppg=per('pts'); add('scoring leader ppg', ppg[0]); add('players averaging 20+ ppg', ppg.filter(v=>v>=20).length);
  add('rebounding leader rpg', per('reb')[0]); add('assist leader apg', per('ast')[0]); add('steals leader spg', per('stl')[0]); add('blocks leader bpg', per('blk')[0]);
  const fr=ps.filter(p=>p.cls==='FR'); add('freshmen among top 100 scorers', ps.map(p=>[p.st.pts/p.st.gp,p.cls]).sort((a,b)=>b[0]-a[0]).slice(0,100).filter(x=>x[1]==='FR').length);
  C.advance(); // draft
  const picks=g.draft.picks; const by={}; picks.filter(p=>p.school).forEach(p=>{ by[p.school]=(by[p.school]||0)+1; });
  add('college players drafted (of 60)', picks.filter(p=>p.pid).length);
  add('top draft schools', Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([t,v])=>C.tn(t)+' '+v).join(', '));
  add('freshmen drafted in round 1', picks.filter(p=>p.rd===1&&p.pid&&g.players[p.pid]&&g.players[p.pid].cls==='FR').length);
  C.advance(); // offseason
  const onRoster=T.reduce((a,t)=>a+t.roster.length,0)+g.portal.length;
  add('transfer portal entrants', g.portal.length); add('portal entrants as % of players', g.portal.length/onRoster*100);
  const pl=g.portal.slice();
  while(g.phase==='portal') C.advance();
  const moved=pl.filter(id=>g.players[id]&&g.players[id].tid&&g.players[id].tid!==g.players[id].from).length; add('portal players who found a new D1 team %', moved/pl.length*100);
  const T2=Object.values(g.teams); add('walk-ons needed to fill rosters', Object.values(g.players).filter(p=>p.tid&&p.walk).length);
  if(g.job.fired) C.takeJob(g.job.offers[0]);
}
const bench={
  'home win % (D1 vs D1, true home)':'real 2026-27 so far 74.2 (early season, lots of guarantee games); full seasons run in the mid 60s',
  'games decided by 5 or fewer %':'real 2026-27 so far 22.8',
  'games decided by 20+ %':'real 2026-27 so far 30.2',
  'overtime games %':'about 6 (ESPN Stats & Info, since 1993)',
  'unbeaten teams after regular season':'usually 0',
  'conference tournaments won by the No. 1 seed %':'41.4 since 2010 (HeatCheck CBB)',
  'champion win %':'85 average since 2010',
  'transfer portal entrants':'about 2,700 in 2025 and 2026, including walk-ons',
  'portal entrants as % of players':'35 to 40',
  'freshmen drafted in round 1':'often 10 to 15'
};
for(const [k,v] of Object.entries(agg)){ const nums=v.every(x=>typeof x==='number'); const s=nums?v.map(x=>(+x).toFixed(1)).join(' | ')+'   avg '+(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1):v.join(' | '); console.log(k.padEnd(48),s,bench[k]?'   ['+bench[k]+']':''); }
