"""Dec 15: more personality on the main board (feedback from KISS and Owen Jury).
Bold masthead band with a halftone accent, tier color bands down every row, colored tier headers."""

CSS = """
/* masthead band */
.mast{position:relative;overflow:hidden;margin-top:14px;padding:26px 24px 22px;border:0;border-radius:14px;
  background:radial-gradient(circle at 1px 1px,rgba(255,255,255,.10) 1.2px,transparent 1.6px) 0 0/10px 10px,
  linear-gradient(120deg,#0B2239 0%,#0B2239 58%,#13355A 58%,#13355A 100%);color:#fff}
.mast::after{content:"";position:absolute;right:-60px;top:-40px;width:240px;height:260px;background:var(--accent);transform:rotate(18deg);opacity:.9;
  clip-path:polygon(30% 0,100% 0,70% 100%,0 100%)}
.mast>*{position:relative;z-index:1}
.mast .kicker{color:#FFB38A}
.mast h1{color:#fff;text-shadow:3px 3px 0 rgba(0,0,0,.25)}
.mast h1 span{color:#FF8A4C}
.mast .handle{color:#C9D6E3}
.mast .stamp{color:#C9D6E3;max-width:420px;background:rgba(11,34,57,.55);padding:10px 12px;border-radius:10px}
.mast .stamp b{color:#fff}
@media (max-width:640px){.mast{padding:20px 16px 16px}.mast::after{width:140px;right:-70px}}
/* tier color bands */
.row{border-left:5px solid var(--tc,transparent)}
.row .rk{color:var(--tc,inherit)}
.tierhead{--tc:var(--navy);border:0;border-left:8px solid var(--tc);border-radius:8px;padding:10px 14px;margin:22px 0 8px;
  background:linear-gradient(90deg,color-mix(in srgb,var(--tc) 18%,transparent),transparent 70%)}
.tierhead h3{color:var(--tc)}
"""


def apply(h):
    def sub(a, b):
        nonlocal h
        assert h.count(a) == 1, (a[:80], h.count(a))
        h = h.replace(a, b)
    sub('</head>', '<style>' + CSS + '</style>\n</head>')
    sub('h+=`<div class="row ${open?"open":""}" data-r="${p.rank}">', 'h+=`<div class="row ${open?"open":""}" data-r="${p.rank}" style="--tc:${TCOL[p.tier]||"transparent"}">')
    sub('h+=`<div class="tierhead"><span class="dot"', 'h+=`<div class="tierhead" style="--tc:${TCOL[cur]}"><span class="dot"')
    return h
