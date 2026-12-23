// how easy is recruiting for a user who works hard? node test_recruit.js School
const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]||null,setItem:(k,v)=>{st[k]=v},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const name=process.argv[2]||'Illinois'; let tot=0,got=0;
for(let rep=0;rep<3;rep++){
 const tid=CBBDATA.teams.find(t=>t.sh===name).id; C.newGame(tid); const g=C.G; const U=g.teams[tid]; g.autoRec=0;
 // play a season to get a generated class (2028) where nobody is committed yet
 while(g.phase!=='portal') C.advance(); C.advance();
 const targets=g.recruits.filter(r=>r.stat==='open').sort((a,b)=>a.rk-b.rk).slice(0,8);
 while(g.phase==='pre'||g.phase==='reg'){
   for(const r of targets){ if(r.commit===tid) continue; C.act(r.id,'call'); if(!r.visit) C.act(r.id,'visit'); if(!r.offer) C.act(r.id,'offer',Math.min(r.ask, Math.max(0,C.nextSpace(U))/3)); }
   C.simDay();
 }
 const n=targets.filter(r=>r.commit===tid).length; tot+=targets.length; got+=n;
 console.log(name,'rep',rep,'landed',n,'of',targets.length,'ranks',targets.map(r=>r.rk+':'+(r.commit===tid?'Y':C.tn(r.commit)||'-')).join(' '));
}
console.log('rate',(got/tot).toFixed(2));
