import json,re,collections,sys
W='/home/claude/work/'
b=sorted(json.load(open(W+'board_current.json')),key=lambda p:p['rank']); R=json.load(open(W+'reports_all.json'))
F=['why','role','off','def','str','weak','improve','swing','extra','scouts','why_comp']
sent=lambda t:[s.strip() for s in re.split(r'(?<=[.!?])\s+',t or '') if s.strip()]
PAST=re.compile(r"last season|last year|as a (freshman|sophomore|junior|senior)|in 20\d\d|20\d\d-\d\d|high school|senior year|junior year|at (Wake Forest|Missouri|Virginia Tech|Kansas|Arizona|Georgetown|Colorado|Maryland|Purdue)|before (he|transferring)|his first|previous|prior|career|over the summer|in college|AAU|EYBL|camp|combine|U1[6-9]|U2[0-3]|FIBA|EuroBasket|World Cup|AmeriCup",re.I)
STAT=re.compile(r"(\d+(\.\d+)?\s*(percent|%|points? (a|per) game|ppg|rpg|apg|boards a game|assists a game|rebounds a game))|averag\w+ \d|shooting \d|is shooting|he's shooting|hitting \d|making \d+(\.\d+)? percent|\bleads? (the|his|all)\b[^.]*\b(in|with)\b",re.I)
CLS={'freshman':'Fr','sophomore':'So','junior':'Jr','senior':'Sr'}
out=collections.defaultdict(list); dup=collections.Counter(); dupwho=collections.defaultdict(set)
for p in b:
    n=p['name']; r=R.get(n,{})
    for k in F:
        t=r.get(k)
        if not isinstance(t,str): continue
        if re.search(r"[—–;]",t): out['punct'].append((p['rank'],n,k,re.findall(r".{0,40}[—–;].{0,20}",t)[0]))
        for w in re.findall(r"\b(crucial|delve|enhance|garner|highlights?|interplay|intricate|landscape|meticulous|pivotal|showcases?|tapestry|testament|underscores?|valuable|vibrant|groundbreaking|renowned|not just|serves as|stands as|in summary|in conclusion)\b",t,re.I): out['banned'].append((p['rank'],n,k,w))
        for s in sent(t):
            if k!='why_comp' and STAT.search(s) and not PAST.search(s): out['curstat'].append((p['rank'],n,k,s[:150]))
            m=re.search(r"\b(?:he's|he is|is) an? (?:true |redshirt |fifth-year |grad )?(freshman|sophomore|junior|senior)\b",s,re.I)
            if m and p.get('cls') in CLS.values() and CLS[m.group(1).lower()]!=p.get('cls'): out['cls'].append((p['rank'],n,k,p.get('cls'),s[:120]))
            for hm in re.finditer(r"\b([5-7])-(\d{1,2})(?![\d¼½¾])\b(?! (win|loss|record|start|run))",s):
                if re.search(r"barefoot|wingspan|reach|shoes|wins?|record|lost|won|beat|score|\d+-\d+ (win|loss)",s,re.I): continue
                ft,inch=int(hm.group(1)),int(hm.group(2))
                if inch>11: continue
                mm=re.match(r"(\d)'(\d+)",p.get('ht') or '')
                if mm and abs((ft*12+inch)-(int(mm.group(1))*12+int(mm.group(2))))>1 and k!='scouts': out['ht'].append((p['rank'],n,k,p.get('ht'),s[:110]))
            if k not in ('scouts','why_comp') and len(s)>25: dup[s]+=1; dupwho[s].add(n)
for k,v in out.items():
    print(f'== {k}: {len(v)}')
    for x in v[:int(sys.argv[1]) if len(sys.argv)>1 else 12]: print('  ',x)
rep=[(c,s) for s,c in dup.items() if c>=4]; rep.sort(reverse=True)
print(f'== repeated sentences (4+ players): {len(rep)}'); [print('  ',c,s[:110]) for c,s in rep[:15]]
