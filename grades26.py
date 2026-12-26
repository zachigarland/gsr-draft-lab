"""2026 draft grades and report card (Dec 26, 2026 update). apply(h) runs after carry_patch on every rebuild.
Numbers live in report26.json. "Now" grades are Zach's call: edit them in report26.json."""
import json, os, re
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report26.json'), encoding='utf-8'))
J = lambda o: json.dumps(o, ensure_ascii=False)

def between(h, a, b, new):
    i = h.index(a); j = h.index(b, i); return h[:i] + new + h[j:]

def apply(h, split=False):
    if not split: h = between(h, 'const REPORT = ', '\nconst LESSONS', 'const REPORT = ' + J(D['REPORT']) + ';')
    h = between(h, 'const LESSONS = ', '\n', 'const LESSONS = ' + J(D['LESSONS']) + ';')
    h = between(h, 'const GRADES = ', '\nconst REPORT', 'const GRADES = [' + ',\n'.join(J(r) for r in D['GRADES']) + ']\n;')
    if 'const GL26 = ' in h: h = between(h, 'const GL26 = ', '\n', 'const GL26 = ' + J(D['GL']) + ';')
    else: h = h.replace('const TIERS = {', 'const GL26 = ' + J(D['GL']) + ';\nconst TIERS = {', 1)
    h = between(h, 'function renderGrades(f){', '\ndocument.querySelectorAll("#p-grades .chip")', D['fn'])
    h = re.sub(r'<p class="note">My first-round grades[^\n]*?</p>', lambda m: D['gnote'], h, count=1)
    h = re.sub(r'<p class="note">How my 2026 board [^\n]*?</p>', lambda m: D['rnote'], h, count=1)
    h = re.sub(r'<p class="facts">Rookie stats:[^\n]*?</p>', lambda m: D['facts'], h, count=1)
    for lab, val, sub in D['strip']:
        h, n = re.subn(r'<div><div class="lab">%s</div>.*?</div></div>' % lab, lambda m: f'<div><div class="lab">{lab}</div><div class="val">{val}</div><div class="sub">{sub}</div></div>', h, count=1, flags=re.S); assert n, lab
    if 'id="glTbl"' not in h:
        h = h.replace('<h3 class="rephead">Player by player</h3>', '<h3 class="rephead">In the G League</h3>\n    <div class="tbl panel"><table id="glTbl"></table></div>\n    <h3 class="rephead">Player by player</h3>', 1)
        h = h.replace('  const pctf=v=>v==null?"-":(v*100).toFixed(1);\n', '  const pctf=v=>v==null?"-":(v*100).toFixed(1);\n  $("#glTbl").innerHTML = `<thead><tr><th>Player</th><th>NBA team</th><th class="num">G</th><th class="num">MIN</th><th class="num">PTS</th><th class="num">REB</th><th class="num">AST</th><th class="num">FG%</th></tr></thead><tbody>`+GL26.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td class="facts">${esc(r[1])}</td>${r.slice(2).map((v,i)=>`<td class="num">${v==null?"-":i?v.toFixed(1):v}</td>`).join("")}</tr>`).join("")+`</tbody>`;\n', 1)
    h = h.replace('<th class="num">GSR</th><th>Grade</th>', '<th class="num">GSR</th><th>Grade now</th>')
    assert 'glTbl").innerHTML' in h
    return h
