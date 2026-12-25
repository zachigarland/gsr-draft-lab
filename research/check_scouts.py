import json,re,glob,importlib.util
g=json.load(open('/home/claude/work/gamelogs.json'))
S={}
for f in sorted(glob.glob('/home/claude/work/research/scouts_*.py')):
    s=importlib.util.spec_from_file_location('m',f); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); S.update(m.S)
words={'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10}
for n,t in S.items():
    for m in re.finditer(r"([^.]*?\b(\d+|triple-double|two|three|four|five|six|seven|eight)\b[^.]*?against (No\. \d+ )?([A-Z][\w.'&-]*(?: [A-Z][\w.'&-]*)*))",t):
        opp=m.group(4).rstrip('.'); opp=re.sub(r'^No\. \d+ ','',opp); games=[r for r in g.get(n,{}).get('games',[]) if opp.split()[0].lower() in r['o'].lower()]
        line='; '.join(f"{r['d']} {r['ha']} {r['o']}: {r['pts']}p {r['reb']}r {r['ast']}a 3P {r['tp']}" for r in games) or 'NO GAME FOUND'
        print(n,'|',m.group(1).strip()[-90:],'||',line)
print(len(S),'players with scouts text')
