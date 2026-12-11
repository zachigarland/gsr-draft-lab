"""Board stat views (Per game / Per 36 / Advanced, Tankathon-style) with cells shaded by percentile
within position group."""
OLD = 'return `<span class="sl" title="${esc(s.lg)} 2026-27, ${s.g} games">${[s.pts,s.reb,s.ast,s.blk,s.stl,s.fg,s.ft,s.tp].map(v=>`<span>${f(v)}</span>`).join("")}</span>`;'
NEW = """const M=SMODES[state.mode||"pg"];
  return `<span class="sl" title="${esc(s.lg)} 2026-27, ${s.g} games. Shading compares him with other ${({G:'guards',W:'wings',B:'bigs'})[posGroup(p.pos)]} on the board.">${M.k.map(k=>{ const v=sval(p,k); return `<span class="${pctClass(p,k)}">${v==null?'<i>-</i>':(+v).toFixed(k==='ato'?2:1)}</span>`; }).join("")}</span>`;"""
FN = """const SMODES={pg:{h:['PPG','RPG','APG','BPG','SPG','FG%','FT%','3P%'],k:['pts','reb','ast','blk','stl','fg','ft','tp']},
 p36:{h:['PTS/36','REB/36','AST/36','BLK/36','STL/36','FG%','FT%','3P%'],k:['p36pts','p36reb','p36ast','p36blk','p36stl','fg','ft','tp']},
 adv:{h:['MIN','TS%','eFG%','3PAr','FTr','A/TO','TOV','GmSc'],k:['mp','ts','efg','tpar','ftr','ato','tov','gsc']}};
const SLOW={tov:1};
const SDESC={'PPG':'Points per game','RPG':'Rebounds per game','APG':'Assists per game','BPG':'Blocks per game','SPG':'Steals per game','FG%':'Field goal percentage','FT%':'Free throw percentage','3P%':'Three-point percentage','PTS/36':'Points per 36 minutes','REB/36':'Rebounds per 36 minutes','AST/36':'Assists per 36 minutes','BLK/36':'Blocks per 36 minutes','STL/36':'Steals per 36 minutes','MIN':'Minutes per game','TS%':'True shooting: scoring efficiency counting threes and free throws','eFG%':'Effective FG%: counts a three as 1.5 makes','3PAr':'3PA rate: share of shots taken from three','FTr':'FTA rate: free throw attempts per shot attempt','A/TO':'Assists per turnover','TOV':'Turnovers per game (lower is better)','GmSc':'Average game score: about 10 is an average game, 20+ is a big one'};
function sval(p,k){ const s=p.sl||{}, a=p.adv||{}; return (k in a) ? a[k] : s[k]; }
let PCT={};
function pctClass(p,k){
  if(!PCT[k]){ const by={}; BOARD.forEach(x=>{ if(x.sl&&x.sl.g>=3){ const v=sval(x,k); if(v!=null&&!isNaN(+v)) (by[posGroup(x.pos)] ||= []).push(+v); } });
    Object.values(by).forEach(a=>a.sort((m,n)=>m-n)); PCT[k]=by; }
  const s=p.sl, v=sval(p,k); if(!s||s.g<3||v==null) return "";
  const arr=PCT[k][posGroup(p.pos)]; if(!arr||arr.length<8) return "";
  let lo=0; while(lo<arr.length&&arr[lo]<+v) lo++; let q=lo/(arr.length-1); if(SLOW[k]) q=1-q;
  return q>=0.8?"q5":q>=0.6?"q4":q<=0.2?"q1":q<=0.4?"q2":"";
}
function slhead(){ return `<div class="slhead"><span class="sp"></span><span class="sp"></span><span class="sp"></span><span class="sl">${SMODES[state.mode||"pg"].h.map(x=>`<span title="${SDESC[x]||''}">${x}</span>`).join("")}</span><span class="lab2">vs outlets</span><span class="sp"></span></div>`; }
function statCell(p){"""
CSS = ".sl .q5{background:rgba(30,142,79,.20);border-radius:3px}.sl .q4{background:rgba(30,142,79,.09);border-radius:3px}.sl .q2{background:rgba(200,56,46,.07);border-radius:3px}.sl .q1{background:rgba(200,56,46,.16);border-radius:3px}\n.slhead .sl span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.slhead{background:#fff!important}\n</style>"
LEG_OLD = "<span>Right column: GSR vs outlet average (+ = I'm higher)</span>"
LEG_NEW = LEG_OLD + '<span><i style="display:inline-block;width:10px;height:10px;background:rgba(30,142,79,.25);border-radius:2px;vertical-align:-1px"></i> Stat shading: green is top 20% at his position on the board, red is bottom 20% (3+ games). Advanced numbers come from ESPN box scores. GmSc is average game score.</span>'
TOG = '<div class="viewtog" role="group" aria-label="Stat view" id="modeTog"><button data-m="pg" aria-pressed="true">Per game</button><button data-m="p36" aria-pressed="false">Per 36</button><button data-m="adv" aria-pressed="false">Advanced</button></div>\n      <div class="viewtog" role="group" aria-label="Report depth">'
def apply(h):
    import re
    if OLD not in h:
        print('stat views: statCell not found'); return h
    h = h.replace(OLD, NEW, 1).replace('function statCell(p){', FN, 1).replace('</style>', CSS, 1).replace(LEG_OLD, LEG_NEW, 1)
    h = re.sub(r'const SLHEAD = `[^`]*`;', '', h, count=1)
    h = re.sub(r'\bSLHEAD\b', 'slhead()', h)
    h = h.replace('<div class="viewtog" role="group" aria-label="Report depth">', TOG, 1)
    h = h.replace('const state = {tiers:new Set(Object.keys(TIERS)), pos:"", cls:"", q:""', 'const state = {tiers:new Set(Object.keys(TIERS)), pos:"", cls:"", mode:"pg", q:""', 1)
    h = h.replace('$("#clsSel").addEventListener("change", e=>{ state.cls=e.target.value; renderBoard(); });',
                  '$("#clsSel").addEventListener("change", e=>{ state.cls=e.target.value; renderBoard(); });\n$("#modeTog").addEventListener("click", e=>{ const b=e.target.closest("button"); if(!b) return; state.mode=b.dataset.m; [...$("#modeTog").children].forEach(x=>x.setAttribute("aria-pressed", x===b)); renderBoard(); });', 1)
    return h
