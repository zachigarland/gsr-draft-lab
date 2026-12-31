"""Dec 15: Watchlist merged into the overall ranking. Players Gar thinks should return to school
carry p.ret = true and show an ANOTHER YEAR tag next to their name, plus a filter."""

TAG_CSS = ('.rett{display:inline-block;margin-left:6px;padding:1px 5px;border-radius:4px;background:#7B61C9;color:#fff;'
           'font:600 10px/1.3 var(--mono,monospace);letter-spacing:.5px;vertical-align:2px;white-space:nowrap}')
TAG_JS = ('${p.ret?`<span class="rett" title="${p.cls==="Intl"?"My take: he should play another season overseas before entering the draft":'
          '"My take: he should go back to school for another year. He may be ready, but with NIL money I think staying is the better move"}">ANOTHER YEAR</span>`:""}')


def apply(h):
    def sub(a, b, n=1):
        nonlocal h
        assert h.count(a) >= 1, a[:80]
        h = h.replace(a, b, n)
    sub(',F:"Drafted / G League",W:"Watchlist"};', ',F:"Drafted / G League"};')
    # Dec 31: tiers moved up a letter
    h = h.replace('A:"Starter / rotational piece",B:"Rotational piece",C:"Bench player",D:"End of the roster",F:"Drafted / G League"}', 'A:"Potential / rotational piece",B:"Bench player",C:"End of the roster",D:"Drafted",F:"G League"}')
    sub('.injt{display:inline-block;', TAG_CSS + '\n.injt{display:inline-block;')
    sub('${p.inj?`<span class="injt" title="${esc(p.inj)}">INJ</span>`:""}</b>',
        '${p.inj?`<span class="injt" title="${esc(p.inj)}">INJ</span>`:""}' + TAG_JS + '</b>')
    # keep tags visible when long names truncate
    sub('.who b{display:block;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.who b{display:flex;align-items:center;font-size:16px;font-weight:700;white-space:nowrap;min-width:0}'
        '.who b .nmx{overflow:hidden;text-overflow:ellipsis;min-width:0}.who b .rett,.who b .injt,.who b .tm{flex-shrink:0}'
        '.who b .rett,.who b .injt{display:none}.row .who small{white-space:normal}.who small .tgs{white-space:nowrap}.who small .tgs span{margin-left:6px;vertical-align:1px}'
        '@media(max-width:600px){.who small .tgs span{margin-left:5px;font-size:9px;padding:1px 4px}}')
    sub('<b>${teamTag(p.team)}${esc(p.name)}${p.inj?', '<b>${teamTag(p.team)}<span class="nmx">${esc(p.name)}</span>${p.inj?')
    sub('${mvBadge(p)}</small>', '${mvBadge(p)}${(p.inj||p.ret)?`<span class="tgs">${p.inj?`<span class="injt">INJ</span>`:""}' + TAG_JS + '</span>`:""}</small>')
    # filter: everyone / ready now / another year
    sub('<option value="Intl">International</option></select>',
        '<option value="Intl">International</option></select>\n      <select id="retSel" aria-label="Ready or another year">'
        '<option value="">Everyone</option><option value="ready">Ready now</option><option value="ret">Needs another year</option></select>')
    sub('(!state.cls || p.cls===state.cls)',
        '(!state.cls || p.cls===state.cls) && (!state.ret || (state.ret==="ret")===!!p.ret)')
    sub('$("#clsSel").addEventListener("change", e=>{ state.cls=e.target.value; renderBoard(); });',
        '$("#clsSel").addEventListener("change", e=>{ state.cls=e.target.value; renderBoard(); });\n'
        '$("#retSel").addEventListener("change", e=>{ state.ret=e.target.value; renderBoard(); });')
    # legend under the board
    sub('<section id="p-board" role="tabpanel" aria-labelledby="t-board">\n    <div class="controls">',
        '<section id="p-board" role="tabpanel" aria-labelledby="t-board">\n'
        '    <p class="retnote"><span class="rett" style="margin:0 6px 0 0">ANOTHER YEAR</span>I rank every player on talent. '
        'This tag means I think he should wait another year before entering the draft: go back to school, or for international players, play another season overseas. '
        'Some of these players may be ready now, but with NIL money in college, I think another year is the better move for them. '
        'I still rank each one where I think his NBA value is. Use the filter to show only players ready now or only players who need another year.</p>\n    <div class="controls">')
    sub('.injt{display:inline-block;', '.retnote{margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-left:4px solid #7B61C9;border-radius:8px;'
        'background:#F6F3FD;font-size:14px;line-height:1.5;color:var(--fg,#0E1A26)}\n.injt{display:inline-block;')
    h = h.replace('Tiers S, A, B, C, D and F plus the Watchlist.', 'Tiers S, A, B, C, D and F. Players I think should stay in school another year are tagged.')
    return h
