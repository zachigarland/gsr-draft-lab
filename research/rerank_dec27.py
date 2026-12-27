"""Dec 27 board order from Zach: explicit tiers B and C, then targets for the F-tier moves."""
import json,re
W='/home/claude/work/'; day='Dec 27'
b=sorted(json.load(open(W+'board_current.json')),key=lambda p:p['rank']); P={p['name']:p for p in b}; old={p['name']:p['rank'] for p in b}
A=[p['name'] for p in b[:8]]
B=['Stefan Joksimovic','Brandon McCoy','Jordan Smith Jr.','Amari Allen','Andrej Stojakovic','Luigi Suigo','Colben Landrew','Braylon Mullins','Billy Richmond III']
C=['Stefan Vaaks','Tim Ibukunoluwa','Caleb Gaskins','David Mirkovic','Thomas Haugh','Tounde Yessoufou','Daniel Jacobsen','Michael Ruzic','Matas Vokietaitis',
   'Ethan Brown','Davion Thompson','Brady Koehler','Matt Able','Malachi Moreno','Hugo Yimga-Moukouri']
D=['Toni Bryant','Christian Collins','Asim Djulovic','Jordan Scott','Pryce Sandfort','Tyler Tanner','Najai Hines','Jeremy Fears Jr.']
T={41:'Adonis Ratliff',43:'Maximo Adams',44:'Nasir Meyer',46:'Isaiah Johnson',47:'Jake Hall',48:'Christian Gibson',50:'Darius Ratliff',52:'Mantas Juzenas',
   54:'Larry Johnson',55:'Tomislav Ivisic',56:'Babatunde Oladotun',57:'Jasiah Jervis',58:'Jalen Haynes',59:'Lucas Toukam',60:'Sam Lewis',62:'Tyler Tejada',
   63:'Jalen Brown',64:'Roman Domon',65:'Trevin Jirak',66:'Mohammad Habhab',68:'Blue Cain',69:'Lincoln Williams',70:'Jon Mekonnen',71:'Jakub Szumert',
   72:'Joe Philon III',74:'Dior Johnson',75:'Gavin Placide',76:'Thijs De Ridder',78:'Christian Gurdak',80:'Chandler Bing',85:'Blake Harper',
   87:'Massamba Diop',90:'Tae Simmons',92:'Trent Perry',94:'Nik Khamenia',96:'Darren Harris',98:'Jalen Shelley',170:'Mouhamed Faye',210:'Zvonimir Ivisic'}
for n in B+C+D+list(T.values()): assert n in P,n
top=A+B+C+D; assert len(top)==40 and len(set(top))==40
rest=[p['name'] for p in b if p['name'] not in top and p['name'] not in T.values()]
order=top[:]; it=iter(rest)
for r in range(41,len(b)+1): order.append(T[r] if r in T else next(it))
assert len(order)==len(b)==len(set(order))
tier=lambda i:'S' if i<=3 else 'A' if i<=8 else 'B' if i<=17 else 'C' if i<=32 else 'D' if i<=40 else 'F'
moved=set(B+C+D+list(T.values()))
for i,n in enumerate(order,1):
    p=P[n]; p['rank']=i; p['tier']=tier(i)
    pr=p.get('prev_rank')
    if pr:
        lead=f"Up {pr-i} since Nov 18." if pr>i else f"Down {i-pr} since Nov 18." if pr<i else "Holds since Nov 18."
        mv=p.get('move') or ''
        mv=re.sub(r'^(Up \d+|Down \d+|Holds) since Nov 18\.',lead,mv) if re.match(r'^(Up \d+|Down \d+|Holds) since Nov 18\.',mv) else (lead+' '+mv).strip()
        mv=re.sub(r' (Up|Down) \d+ in the [A-Z][a-z]{2} \d+ update\.','',mv)
        if n in moved and old[n]!=i: d=old[n]-i; mv+=f" {'Up' if d>0 else 'Down'} {abs(d)} in the {day} update."
        p['move']=mv
P['Matas Vokietaitis']['ret']=False
json.dump(sorted(P.values(),key=lambda p:p['rank']),open(W+'board_current.json','w'),indent=0)
print('changed:',sum(1 for n in order if old[n]!=P[n]['rank']))
