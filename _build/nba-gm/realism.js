(()=>{ newGame('NOP'); HELP_OPEN=false; const out=[]; const nm=u=>{const p=STATE.players.find(x=>x.uid===u); return p?p.name:'-';};
for(let s=0;s<6;s++){
 let g=0; while(regularSeasonRemaining() && g<300){ simulateDay(); g++; }
 const pts=STATE.players.filter(p=>p.seasonStats&&p.seasonStats.g); const teamPts=pts.reduce((a,p)=>a+p.seasonStats.pts,0)/(STATE.teams.length*82);
 const top=pts.filter(p=>p.seasonStats.g>=50).map(p=>({n:p.name,v:p.seasonStats.pts/p.seasonStats.g})).sort((a,b)=>b.v-a.v)[0];
 const w=STATE.teams.map(t=>t.wins);
 const o=STATE.players.filter(p=>p.team&&!p.retired).map(p=>ovr2k(p)).sort((a,b)=>a-b);
 if(!STATE.awardsComputedThisSeason) computeSeasonAwards(); const a=STATE.awardsHistory[STATE.awardsHistory.length-1];
 STATE.phase='playoffs'; seedPlayoffs(); resolvePlayInAndSeedBracket(); let k=0; while(STATE.playoffs.round<=4&&k<10){advancePlayoffRound();k++;}
 out.push({season:STATE.seasonLabel, ppg:+teamPts.toFixed(1), top:top.n+' '+top.v.toFixed(1), wins:[Math.min(...w),Math.max(...w)], ninety:o.filter(x=>x>=90).length, med:o[Math.floor(o.length/2)], mvp:nm(a.mvp), dpoy:nm(a.dpoy), smoy:nm(a.smoy), roy:nm(a.roy), mip:nm(a.mip), champ:STATE.playoffs.champion});
 STATE.phase='offseason'; evaluateGMSeat(); STATE.phase='draft'; generateDraftClass(); startLiveDraft(); simDraftPicks(false); finishDraft(); STATE.phase='freeagency'; beginFreeAgency(); if(STATE.faMarket){ (()=>{ let g=0; const rs=()=>{ while(STATE.faMarket && (STATE.faMarket.sheets||[]).length && g++<60) resolveSheet(g%2===0); }; do { faSimAll(); rs(); } while(STATE.faMarket && STATE.faMarket.day < STATE.faMarket.maxDays && g++<80); rs(); })(); } cpuFreeAgencyPass(); rolloverToNextSeason();
}
return JSON.stringify(out); })()
