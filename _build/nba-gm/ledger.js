/* ============================== REAL DRAFT-PICK OWNERSHIP ==============================
   First-round picks 2028-2033 from RealGM's future draft pages (checked Dec 18, 2026), second-round
   picks 2028-2033 (checked Dec 19), plus
   the league's forfeitures. 2027 comes from the site's pick tracker (tools/tools.js).
   Simple trades (with or without a top-N protection) are listed in PICK_OBLIGATIONS, so the pick
   starts the game with the team that really holds it. Swaps and "most / least favorable of"
   groups are in LEDGER_OPS and settle on draft night against the real order.
   RealGM's multi-team webs (2028 BRK/NYK/PHX/PHI/WAS/MIL, BOS/SAS/LAC/PHI) are simplified to
   the same number of picks for each team in the same order of favor. */
const PICK_OBLIGATIONS = [
  // league forfeitures (Clippers / Kawhi Leonard ruling, Sept 2026)
  {year:2029, round:1, from:'IND', to:null, note:"Acquired by the Clippers, then forfeited to the league"},
  {year:2030, round:1, from:'LAC', to:null, note:"Forfeited to the league"},
  {year:2031, round:1, from:'LAC', to:null, note:"Forfeited to the league"},
  {year:2032, round:1, from:'LAC', to:null, note:"Forfeited to the league"},
  {year:2033, round:1, from:'LAC', to:null, note:"Forfeited to the league"},
  // 2028
  {year:2028, round:1, from:'DEN', to:'OKC', protection:{type:'top', n:5}, note:"Top-5 protected"},
  {year:2028, round:1, from:'MIA', to:'CHO', note:"Owed to Charlotte"},
  {year:2028, round:1, from:'ORL', to:'POR', note:"Owed to Portland"},
  // 2029
  {year:2029, round:1, from:'DEN', to:'OKC', protection:{type:'top', n:5}, note:"Top-5 protected (if not already settled in 2028)"},
  {year:2029, round:1, from:'LAL', to:'DAL', note:"Owed to Dallas (Luka Doncic trade)"},
  {year:2029, round:1, from:'NYK', to:'BRK', note:"Owed to Brooklyn (Mikal Bridges trade)"},
  // 2030
  {year:2030, round:1, from:'DEN', to:'OKC', protection:{type:'top', n:5}, note:"Top-5 protected (if not already settled)"},
  {year:2030, round:1, from:'GSW', to:'MEM', protection:{type:'top', n:20}, note:"Top-20 protected"},
  {year:2030, round:1, from:'ORL', to:'MEM', note:"Owed to Memphis (Desmond Bane trade)"},
  // 2031
  {year:2031, round:1, from:'CLE', to:'LAC', note:"Sent to the Clippers in the Aaron Gordon trade (Dec 2026)"},
  {year:2031, round:1, from:'LAL', to:'UTA', note:"Owed to Utah"},
  {year:2031, round:1, from:'MIA', to:'MIL', note:"Giannis Antetokounmpo trade"},
  {year:2031, round:1, from:'MIN', to:'SAC', note:"Owed to Sacramento"},
  {year:2031, round:1, from:'NYK', to:'BRK', note:"Owed to Brooklyn (Mikal Bridges trade)"},
  {year:2031, round:1, from:'PHI', to:'BOS', note:"Owed to Boston"},
  {year:2031, round:1, from:'PHO', to:'MEM', note:"Owed to Memphis"},
  {year:2031, round:1, from:'TOR', to:'LAC', note:"Owed to the Clippers (Kawhi Leonard trade)"},
  // 2032
  {year:2032, round:1, from:'DEN', to:'BRK', note:"Owed to Brooklyn (Cameron Johnson trade)"},
  // 2033
  {year:2033, round:1, from:'LAL', to:'UTA', note:"Owed to Utah"},
  {year:2033, round:1, from:'MIA', to:'MIL', note:"Giannis Antetokounmpo trade"},
  {year:2033, round:1, from:'MIN', to:'CHO', note:"Owed to Charlotte"},
  {year:2033, round:1, from:'PHO', to:'CHO', note:"Owed to Charlotte"},
  {year:2033, round:1, from:'TOR', to:'LAC', note:"Owed to the Clippers (Kawhi Leonard trade)"},
  {year:2033, round:2, from:'MIA', to:'MIL', note:"Giannis Antetokounmpo trade"},
  // second-round picks 2028-2033 (RealGM, Dec 19, 2026). "A or B" picks go to the first team named;
  // split picks (one team owing different ranges to two teams) go to the first holder listed.
  {year:2028, round:2, from:'ATL', to:'BRK', note:'Owed to Brooklyn'},
  {year:2029, round:2, from:'ATL', to:'CHO', note:'Owed to Charlotte (the more favorable of several picks; simplified)'},
  {year:2030, round:2, from:'ATL', to:'OKC', note:'Owed to Oklahoma City'},
  {year:2031, round:2, from:'ATL', to:'OKC', protection:{type:'range', lo:26, hi:30}, note:'Owed to Oklahoma City (the more favorable of several picks; simplified), protected 56-60'},
  {year:2032, round:2, from:'ATL', to:'OKC', note:'Owed to Oklahoma City'},
  {year:2028, round:2, from:'BOS', to:'NYK', protection:{type:'top', n:15}, note:'Owed to New York, protected 31-45'},
  {year:2029, round:2, from:'BOS', to:'OKC', note:'Owed to Oklahoma City'},
  {year:2030, round:2, from:'BOS', to:'BRK', note:'Owed to Brooklyn'},
  {year:2031, round:2, from:'BOS', to:'UTA', note:'Owed to Utah'},
  {year:2028, round:2, from:'BRK', to:'NOP', note:'Owed to New Orleans'},
  {year:2030, round:2, from:'CHO', to:'BOS', protection:{type:'top', n:25}, note:'Owed to Boston, protected 31-55'},
  {year:2028, round:2, from:'CLE', to:'UTA', note:'Owed to Utah'},
  {year:2029, round:2, from:'CLE', to:'ATL', note:'Owed to Atlanta'},
  {year:2030, round:2, from:'CLE', to:'SAS', note:'Owed to San Antonio'},
  {year:2031, round:2, from:'CLE', to:'UTA', note:'Owed to Utah (the more favorable of several picks; simplified)'},
  {year:2032, round:2, from:'CLE', to:'UTA', note:'Owed to Utah'},
  {year:2028, round:2, from:'DAL', to:'LAC', note:'Owed to L.A. Clippers'},
  {year:2029, round:2, from:'DAL', to:'BRK', note:'Owed to Brooklyn'},
  {year:2030, round:2, from:'DAL', to:'BRK', note:'Owed to Brooklyn'},
  {year:2031, round:2, from:'DAL', to:'DET', note:'Owed to Detroit'},
  {year:2032, round:2, from:'DAL', to:'NYK', note:'Owed to New York'},
  {year:2033, round:2, from:'DAL', to:'WAS', note:'Owed to Washington'},
  {year:2028, round:2, from:'DEN', to:'WAS', protection:{type:'top', n:3}, note:'Owed to Washington, protected 31-33'},
  {year:2029, round:2, from:'DEN', to:'CHO', note:'Owed to Charlotte'},
  {year:2030, round:2, from:'DEN', to:'MEM', note:'Owed to Memphis (the more favorable of several picks; simplified)'},
  {year:2031, round:2, from:'DEN', to:'CHI', note:'Owed to Chicago'},
  {year:2032, round:2, from:'DEN', to:'BRK', note:'Owed to Brooklyn'},
  {year:2028, round:2, from:'DET', to:'PHI', note:'Owed to Philadelphia (split by pick range on RealGM; simplified)'},
  {year:2031, round:2, from:'DET', to:'OKC', note:'Owed to Oklahoma City'},
  {year:2028, round:2, from:'GSW', to:'BOS', note:'Owed to Boston (the more favorable of several picks; simplified)'},
  {year:2029, round:2, from:'GSW', to:'BRK', note:'Owed to Brooklyn'},
  {year:2031, round:2, from:'GSW', to:'CHI', note:'Owed to Chicago (the more favorable of several picks; simplified)'},
  {year:2032, round:2, from:'GSW', to:'MEM', protection:{type:'top', n:20}, note:'Owed to Memphis, protected 31-50'},
  {year:2028, round:2, from:'HOU', to:'CHO', note:'Owed to Charlotte'},
  {year:2029, round:2, from:'HOU', to:'MEM', note:'Owed to Memphis'},
  {year:2030, round:2, from:'HOU', to:'MEM', note:'Owed to Memphis (the more favorable of several picks; simplified)'},
  {year:2031, round:2, from:'HOU', to:'BOS', note:'Owed to Boston (split by pick range on RealGM; simplified)'},
  {year:2032, round:2, from:'HOU', to:'CHI', note:'Owed to Chicago (the more favorable of several picks; simplified)'},
  {year:2033, round:2, from:'HOU', to:'CHO', note:'Owed to Charlotte'},
  {year:2030, round:2, from:'IND', to:'CHI', note:'Owed to Chicago'},
  {year:2031, round:2, from:'IND', to:'WAS', note:'Owed to Washington (the more favorable of several picks; simplified)'},
  {year:2028, round:2, from:'LAC', to:'CHO', note:'Owed to Charlotte (the more favorable of several picks; simplified)'},
  {year:2029, round:2, from:'LAC', to:'SAS', note:'Owed to San Antonio'},
  {year:2030, round:2, from:'LAC', to:'CHO', note:'Owed to Charlotte (the more favorable of several picks; simplified)'},
  {year:2028, round:2, from:'LAL', to:'ORL', note:'Owed to Orlando (the more favorable of several picks; simplified)'},
  {year:2029, round:2, from:'LAL', to:'MEM', note:'Owed to Memphis'},
  {year:2030, round:2, from:'LAL', to:'BRK', note:'Owed to Brooklyn'},
  {year:2031, round:2, from:'LAL', to:'BRK', note:'Owed to Brooklyn'},
  {year:2032, round:2, from:'LAL', to:'OKC', note:'Owed to Oklahoma City'},
  {year:2028, round:2, from:'MEM', to:'BRK', note:'Owed to Brooklyn'},
  {year:2029, round:2, from:'MEM', to:'BRK', note:'Owed to Brooklyn'},
  {year:2030, round:2, from:'MEM', to:'MIN', protection:{type:'top', n:20}, note:'Owed to Minnesota, protected 31-50'},
  {year:2028, round:2, from:'MIA', to:'DET', note:'Owed to Detroit'},
  {year:2029, round:2, from:'MIA', to:'CHO', note:'Owed to Charlotte (the more favorable of several picks; simplified)'},
  {year:2030, round:2, from:'MIA', to:'MEM', note:'Owed to Memphis (the more favorable of several picks; simplified)'},
  {year:2031, round:2, from:'MIA', to:'WAS', note:'Owed to Washington (the more favorable of several picks; simplified)'},
  {year:2032, round:2, from:'MIA', to:'BRK', note:'Owed to Brooklyn'},
  {year:2028, round:2, from:'MIL', to:'BOS', note:'Owed to Boston (the more favorable of several picks; simplified)'},
  {year:2029, round:2, from:'MIL', to:'DET', note:'Owed to Detroit (the more favorable of several picks; simplified)'},
  {year:2030, round:2, from:'MIL', to:'ORL', note:'Owed to Orlando'},
  {year:2031, round:2, from:'MIL', to:'CHO', note:'Owed to Charlotte'},
  {year:2032, round:2, from:'MIL', to:'CHO', note:'Owed to Charlotte'},
  {year:2028, round:2, from:'MIN', to:'DEN', note:'Owed to Denver'},
  {year:2029, round:2, from:'MIN', to:'CHO', note:'Owed to Charlotte'},
  {year:2030, round:2, from:'MIN', to:'SAC', note:'Owed to Sacramento'},
  {year:2031, round:2, from:'MIN', to:'CHI', note:'Owed to Chicago (the more favorable of several picks; simplified)'},
  {year:2032, round:2, from:'MIN', to:'CHO', note:'Owed to Charlotte'},
  {year:2033, round:2, from:'MIN', to:'CHO', note:'Owed to Charlotte'},
  {year:2028, round:2, from:'NOP', to:'SAS', note:'Owed to San Antonio'},
  {year:2029, round:2, from:'NOP', to:'SAS', note:'Owed to San Antonio'},
  {year:2031, round:2, from:'NOP', to:'ORL', note:'Owed to Orlando (the more favorable of several picks; simplified)'},
  {year:2033, round:2, from:'NOP', to:'PHO', note:'Owed to Phoenix'},
  {year:2028, round:2, from:'NYK', to:'DET', note:'Owed to Detroit'},
  {year:2029, round:2, from:'NYK', to:'DET', note:'Owed to Detroit (the more favorable of several picks; simplified)'},
  {year:2030, round:2, from:'NYK', to:'ATL', note:'Owed to Atlanta'},
  {year:2031, round:2, from:'NYK', to:'CHI', note:'Owed to Chicago'},
  {year:2028, round:2, from:'OKC', to:'BOS', note:'Owed to Boston (the more favorable of several picks; simplified)'},
  {year:2033, round:2, from:'OKC', to:'MEM', note:'Owed to Memphis'},
  {year:2028, round:2, from:'ORL', to:'CHO', note:'Owed to Charlotte'},
  {year:2030, round:2, from:'PHI', to:'NYK', note:'Owed to New York'},
  {year:2032, round:2, from:'PHI', to:'MEM', note:'Owed to Memphis (the more favorable of several picks; simplified)'},
  {year:2028, round:2, from:'PHO', to:'CHI', note:'Owed to Chicago (the more favorable of several picks; simplified)'},
  {year:2029, round:2, from:'PHO', to:'NYK', note:'Owed to New York'},
  {year:2030, round:2, from:'PHO', to:'BOS', note:'Owed to Boston (the more favorable of several picks; simplified)'},
  {year:2031, round:2, from:'PHO', to:'CHO', note:'Owed to Charlotte'},
  {year:2032, round:2, from:'PHO', to:'CHI', note:'Owed to Chicago'},
  {year:2033, round:2, from:'PHO', to:'NYK', note:'Owed to New York'},
  {year:2029, round:2, from:'POR', to:'MEM', note:'Owed to Memphis'},
  {year:2030, round:2, from:'POR', to:'BOS', note:'Owed to Boston (the more favorable of several picks; simplified)'},
  {year:2028, round:2, from:'SAC', to:'POR', note:'Owed to Portland'},
  {year:2029, round:2, from:'SAC', to:'NYK', note:'Owed to New York'},
  {year:2030, round:2, from:'SAC', to:'SAS', note:'Owed to San Antonio'},
  {year:2031, round:2, from:'SAC', to:'DEN', note:'Owed to Denver'},
  {year:2032, round:2, from:'SAC', to:'LAC', note:'Owed to L.A. Clippers'},
  {year:2033, round:2, from:'SAC', to:'ATL', note:'Owed to Atlanta'},
  {year:2030, round:2, from:'TOR', to:'LAC', note:'Owed to L.A. Clippers'},
  {year:2031, round:2, from:'TOR', to:'NOP', note:'Owed to New Orleans'},
  {year:2032, round:2, from:'TOR', to:'BRK', note:'Owed to Brooklyn'},
  {year:2033, round:2, from:'TOR', to:'LAC', note:'Owed to L.A. Clippers'},
  {year:2028, round:2, from:'UTA', to:'SAC', note:'Owed to Sacramento'},
  {year:2030, round:2, from:'UTA', to:'CHO', note:'Owed to Charlotte'},
  {year:2032, round:2, from:'UTA', to:'MEM', note:'Owed to Memphis (the more favorable of several picks; simplified)'},
  {year:2028, round:2, from:'WAS', to:'ORL', note:'Owed to Orlando'},
  {year:2029, round:2, from:'WAS', to:'IND', note:'Owed to Indiana (the more favorable of several picks; simplified)'},
  {year:2030, round:2, from:'WAS', to:'PHI', note:'Owed to Philadelphia'},
  {year:2031, round:2, from:'WAS', to:'LAL', note:'Owed to L.A. Lakers'},
  {year:2032, round:2, from:'WAS', to:'LAL', note:'Owed to L.A. Lakers'},
  {year:2033, round:2, from:'WAS', to:'MEM', note:'Owed to Memphis'},
];
// Swaps and groups, settled on draft night. Labels are original teams.
//  swap: the holder of label a ends up with the better of a's and b's current picks
//        (skipped if b's pick is inside noTop, or a's pick inside aTop)
//  rank: sort the labels' current picks best to worst and hand them to `owners` in that order;
//        excl drops a team that lands in its protected range (its pick stays home) and uses `reduced`
const LEDGER_OPS = {
  2028: [
    {swap:['UTA','CLE']}, {swap:['UTA','LAL']}, {swap:['ATL','CLE']},
    {swap:['OKC','DAL']}, {swap:['CHO','MIN']},
    {swap:['SAS','BOS'], noTop:1},
    {lacPhi:true},
    {rank:['BRK','NYK','PHO','PHI','WAS'], owners:['BRK','NYK','BRK','WAS','PHO'], excl:{PHI:8}, reduced:['BRK','NYK','WAS','PHO']},
    {swap:['POR','MIL']}, {swap:['WAS','MIL']},
  ],
  2029: [
    {rank:['BOS','POR','MIL'], owners:['POR','WAS','POR']},
    {rank:['DAL','HOU','PHO'], owners:['HOU','HOU','NOP']},
    {swap:['PHI','LAC'], noTop:3},
    {swap:['MEM','ORL'], noTop:2},
    {rank:['UTA','CLE','MIN'], owners:['UTA','UTA','CHO'], excl:{MIN:5}, reduced:['UTA','CHO']},
  ],
  2030: [
    {swap:['SAS','DAL']}, {swap:['SAS','MIN'], noTop:1},
    {swap:['UTA','LAL']},
    {swap:['WAS','PHO']}, {swap:['MEM','PHO']},
    {swap:['POR','MIL']}, {swap:['MIL','MIA']},
  ],
  2031: [ {swap:['SAC','SAS']} ],
};
// Returns {origTeam: owner} for one round-1 order (array of original teams, pick 1 first).
function resolveLedger(year, order){
  const pos = {}; order.forEach((t,i)=>pos[t]=i+1);
  const slot = {}; order.forEach(t=>slot[t]=t);           // label -> token (original team of the pick it now holds)
  const owner = {}; order.forEach(t=>owner[t]=t);          // token -> owner
  PICK_OBLIGATIONS.filter(o=>o.year===year && o.round===1).forEach(o=>{
    if(o.to===null){ owner[o.from] = null; return; }
    const prot = o.protection && o.protection.type==='top' ? o.protection.n : 0;
    if(pos[o.from] > prot) owner[o.from] = o.to;
  });
  const base = Object.assign({}, owner), final = {};
  const P = lab => pos[slot[lab]];
  (LEDGER_OPS[year]||[]).forEach(op=>{
    if(op.swap){
      const [a,b] = op.swap;
      if(!slot[a] || !slot[b]) return;
      if(op.noTop && P(b)<=op.noTop) return;
      if(P(b) < P(a)){ const x = slot[a]; slot[a] = slot[b]; slot[b] = x; }
    } else if(op.rank){
      let labs = op.rank.filter(l=>slot[l]), owners = op.owners;
      if(op.excl) Object.entries(op.excl).forEach(([lab,n])=>{ if(slot[lab] && P(lab)<=n){ labs = labs.filter(x=>x!==lab); owners = op.reduced; } });
      labs.map(l=>slot[l]).sort((x,y)=>pos[x]-pos[y]).forEach((tok,i)=>{ final[tok] = owners[i]; });
      labs.forEach(l=>slot[l] = null);
    } else if(op.lacPhi){
      // LAC 17-30 goes to Boston. LAC 1-16: Boston's slot takes the better of its pick and LAC's, the other goes to Philadelphia.
      if(pos.LAC>=17){ final[slot.LAC] = 'BOS'; slot.LAC = null; }
      else { if(P('LAC') < P('BOS')){ const x = slot.BOS; slot.BOS = slot.LAC; slot.LAC = x; } final[slot.LAC] = 'PHI'; slot.LAC = null; }
    }
  });
  // every label still holding a pick passes it to whoever owns that label's own pick
  Object.keys(slot).forEach(lab=>{ const tok = slot[lab]; if(tok && !(tok in final)) final[tok] = base[lab]; });
  const out = {}; order.forEach(t=>out[t] = (t in final) ? final[t] : base[t]);
  return out;
}
