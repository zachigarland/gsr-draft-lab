"""Shade the board's stat cells by percentile within position group (Tankathon-style)."""
OLD = 'return `<span class="sl" title="${esc(s.lg)} 2026-27, ${s.g} games">${[s.pts,s.reb,s.ast,s.blk,s.stl,s.fg,s.ft,s.tp].map(v=>`<span>${f(v)}</span>`).join("")}</span>`;'
NEW = """const ks=['pts','reb','ast','blk','stl','fg','ft','tp'];
  return `<span class="sl" title="${esc(s.lg)} 2026-27, ${s.g} games. Shading compares him with other ${({G:'guards',W:'wings',B:'bigs'})[posGroup(p.pos)]} on the board.">${ks.map(k=>`<span class="${pctClass(p,k)}">${f(s[k])}</span>`).join("")}</span>`;"""
FN = """let PCT=null;
function pctClass(p,k){
  if(!PCT){ PCT={}; const by={}; BOARD.forEach(x=>{ if(x.sl&&x.sl.g>=3){ (by[posGroup(x.pos)] ||= []).push(x); } });
    for(const [g,L] of Object.entries(by)) for(const kk of ['pts','reb','ast','blk','stl','fg','ft','tp']){ PCT[g+kk]=L.map(x=>+x.sl[kk]).filter(v=>!isNaN(v)).sort((a,b)=>a-b); } }
  const s=p.sl; if(!s||s.g<3||s[k]==null) return "";
  const arr=PCT[posGroup(p.pos)+k]; if(!arr||arr.length<8) return "";
  let lo=0; while(lo<arr.length&&arr[lo]<+s[k]) lo++; const q=lo/(arr.length-1);
  return q>=0.8?"q5":q>=0.6?"q4":q<=0.2?"q1":q<=0.4?"q2":"";
}
function statCell(p){"""
CSS = ".sl .q5{background:rgba(30,142,79,.20);border-radius:3px}.sl .q4{background:rgba(30,142,79,.09);border-radius:3px}.sl .q2{background:rgba(200,56,46,.07);border-radius:3px}.sl .q1{background:rgba(200,56,46,.16);border-radius:3px}\n</style>"
LEG_OLD = "<span>Right column: GSR vs outlet average (+ = I'm higher)</span>"
LEG_NEW = LEG_OLD + '<span><i style="display:inline-block;width:10px;height:10px;background:rgba(30,142,79,.25);border-radius:2px;vertical-align:-1px"></i> Stat shading: green is top 20% at his position on the board, red is bottom 20% (3+ games)</span>'
def apply(h):
    if OLD not in h:
        print('stat shading: statCell not found'); return h
    h = h.replace(OLD, NEW, 1).replace('function statCell(p){', FN, 1).replace('</style>', CSS, 1).replace(LEG_OLD, LEG_NEW, 1)
    return h
