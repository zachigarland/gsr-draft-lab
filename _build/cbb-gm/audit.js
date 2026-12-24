const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]||null,setItem:(k,v)=>{st[k]=v},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; C.newGame(CBBDATA.teams.find(t=>t.sh==='Butler').id); const g=C.G;
for(let s=0;s<+(process.argv[2]||2);s++){
 while(g.phase!=='post') C.advance();
 const ps=Object.values(g.players).filter(p=>p.tid&&p.st&&p.st.gp>=20);
 const top=ps.map(p=>[p.st.pts/p.st.gp,p]).sort((a,b)=>b[0]-a[0]).slice(0,50);
 const byPos={}; top.forEach(([v,p])=>byPos[p.pos]=(byPos[p.pos]||0)+1);
 const reb=ps.map(p=>[p.st.reb/p.st.gp,p]).sort((a,b)=>b[0]-a[0]).slice(0,20); const rp={}; reb.forEach(([v,p])=>rp[p.pos]=(rp[p.pos]||0)+1);
 const ast=ps.map(p=>[p.st.ast/p.st.gp,p]).sort((a,b)=>b[0]-a[0]).slice(0,20); const ap={}; ast.forEach(([v,p])=>ap[p.pos]=(ap[p.pos]||0)+1);
 const recs=Object.values(g.teams).map(t=>t.rec.w); 
 console.log(g.year,'top50 scorers by pos',JSON.stringify(byPos),'top20 reb',JSON.stringify(rp),'top20 ast',JSON.stringify(ap),'leaders',top[0][0].toFixed(1),reb[0][0].toFixed(1),ast[0][0].toFixed(1),'title',g.news.find(n=>/national championship/.test(n.s)).s.slice(-8),'unbeaten',recs.filter((w,i)=>Object.values(g.teams)[i].rec.l===0).length,'max W',Math.max(...recs));
 const u=g.teams[g.user]; console.log(' user',u.rec.w+'-'+u.rec.l,'roster',u.roster.length,'space',C.space(u).toFixed(2),'news0',g.news[0]&&g.news[0].s);
 while(g.phase!=='pre') C.advance();
}
