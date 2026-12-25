"""Outlet gap sort for the board (Dec 24). Imported by build_site_daily.py: h = gap_patch.apply(h)."""

SEL_OLD = '<option value="ret">Needs another year</option></select>'
SEL_NEW = SEL_OLD + ('\n      <select id="gapSel" aria-label="Sort by outlet gap"><option value="">My rank order</option>'
                     '<option value="hi">Where I am higher than the outlets</option>'
                     '<option value="lo">Where I am lower than the outlets</option></select>')

LIST_OLD = '  const list=BOARD.filter(p=>state.tiers.has(p.tier)'
LIST_NEW = '  let list=BOARD.filter(p=>state.tiers.has(p.tier)'

LOOP_OLD = '  let h="", cur=null;\n  list.forEach(p=>{\n    if(p.tier!==cur){'
LOOP_NEW = ('  if(state.gap){ list=list.filter(p=>p.consensus!=null && (p.outlets||0)>=2); '
            'list.sort((a,b)=>state.gap==="hi"?((b.consensus-b.rank)-(a.consensus-a.rank)):((a.consensus-a.rank)-(b.consensus-b.rank))); }\n'
            '  let h=state.gap?`<p class="note" style="margin:6px 0 10px">${state.gap==="hi"?"Players I rank higher than the outlet consensus, biggest gap first.":"Players I rank lower than the outlet consensus, biggest gap first."} Only players ranked by at least two outlets. The number on the right is the gap.</p>`:"", cur=null;\n'
            '  list.forEach(p=>{\n    if(!state.gap && p.tier!==cur){')

LIS_OLD = '$("#retSel").addEventListener("change", e=>{ state.ret=e.target.value; renderBoard(); });'
LIS_NEW = LIS_OLD + '\n$("#gapSel").addEventListener("change", e=>{ state.gap=e.target.value; renderBoard(); });'


def apply(h):
    for a, b in [(SEL_OLD, SEL_NEW), (LIST_OLD, LIST_NEW), (LOOP_OLD, LOOP_NEW), (LIS_OLD, LIS_NEW)]:
        if a not in h:
            print('gap_patch: missing anchor', a[:50])
            continue
        h = h.replace(a, b, 1)
    return h
