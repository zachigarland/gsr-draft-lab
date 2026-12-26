"""Carry over hand edits made directly on main (Dec 13-14 session): 2026 report card data, notes and summary
numbers. Source is carry_index.html, a frozen copy of main's index.html from that session."""
import re
SRC = '/home/claude/work/carry_index.html'

def apply(h):
    c = open(SRC).read()
    def line(prefix):
        i = c.index(prefix); j = c.index('\n', i); return c[i:j]
    for pre in ('const REPORT = ', 'const LESSONS = '):
        new = line(pre); i = h.index(pre); j = h.index('\n', i); h = h[:i] + new + h[j:]
    for pat in (r'<p class="note">How my 2026 board [^\n]*?</p>', r'<p class="facts">Rookie stats:[^\n]*?</p>',
                r'<div><div class="lab">Graded rookies</div>.*?</div></div>', r'<div><div class="lab">Graded lottery picks</div>.*?</div></div>'):
        m_new = re.search(pat, c, re.S); m_old = re.search(pat, h, re.S)
        assert m_new and m_old, pat
        h = h[:m_old.start()] + m_new.group(0) + h[m_old.end():]
    return h

_carry = apply
def apply(h):
    import grades26  # newer report card and grades replace the Dec 13 carry-over
    return grades26.apply(_carry(h))
