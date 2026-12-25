const fs=require('fs'); global.window=global; const st={};
global.localStorage={getItem:k=>st[k]||null,setItem:(k,v)=>{st[k]=v},removeItem:k=>delete st[k]};
eval(fs.readFileSync(__dirname+'/../../cbb-gm/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../cbb-gm/game.js','utf8'));
const C=window.CBB; const name=process.argv[2]||'Illinois'; const mult=+(process.argv[3]||1);
for(let rep=0;rep<2;rep++){
 const tid=CBBDATA.teams.find(t=>t.sh===name).id; C.newGame(tid); const g=C.G; const U=g.teams[tid];
 while(g.phase!=='portal') C.advance();
 const top=g.portal.map(id=>g.players[id]).sort((a,b)=>b.ovr-a.ovr);
 console.log('portal',top.length,'top30 bidders',top.slice(0,30).map(P=>C.portalBoard(P).length).join(' '));
 console.log('top10',top.slice(0,10).map(P=>P.ovr+'/'+P.ask.toFixed(2)+'/'+C.PPRI[P.pp[0]]).join(' '));
 // user: offer to the best 3 he can afford at mult*ask, by position need ignored
 const tg=top.filter(P=>P.ovr>=70).slice(0,6); const msgs=[];
 for(const P of tg) msgs.push(C.portalBid(P.id, P.ask*mult));
 console.log(msgs.join('\n'));
 while(g.phase==='portal'){ if(C.prd===1) for(const P of tg.slice(0,4)) console.log(C.portalVisit(P.id)); for(const P of tg){ if(!P.tid && P.bids[tid]){ const b=C.portalBoard(P); if(b[0].tid!==tid) C.portalBid(P.id, Math.min(b[0].amt*1.1, P.bids[tid]*1.5)); } } C.advance(); }
 console.log('result',tg.map(P=>P.n+' '+P.ovr+': '+(P.tid===tid?'YOU':P.tid?g.teams[P.tid].sh+' '+P.nil.toFixed(2):'-')).join(' | '));
 const signedR=Object.values(g.players).filter(P=>P.from&&P.tid&&P.pp); 
}
