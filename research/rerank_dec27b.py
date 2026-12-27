import json,re
W='/home/claude/work/'; day='Dec 27'
b=sorted(json.load(open(W+'board_current.json')),key=lambda p:p['rank']); P={p['name']:p for p in b}; old={p['name']:p['rank'] for p in b}
A=[p['name'] for p in b[:8]]
B=['Stefan Joksimovic','Brandon McCoy','Jordan Smith Jr.','Amari Allen','Andrej Stojakovic','Luigi Suigo','Colben Landrew','Billy Richmond III','Stefan Vaaks','Braylon Mullins']
C=['Caleb Gaskins','David Mirkovic','Tim Ibukunoluwa','Thomas Haugh','Tounde Yessoufou','Daniel Jacobsen','Michael Ruzic','Matas Vokietaitis','Ethan Brown','Davion Thompson','Brady Koehler','Matt Able','Malachi Moreno','Hugo Yimga-Moukouri']
D=['Christian Collins','Asim Djulovic','Jordan Scott','Adonis Ratliff','Darius Ratliff','Maximo Adams','Nasir Meyer','Isaiah Johnson','Mantas Juzenas','Christian Gibson','Toni Bryant','Pryce Sandfort','Tyler Tanner','Najai Hines','Jeremy Fears Jr.']
UP=['Jake Hall','Larry Johnson','Tomislav Ivisic','Babatunde Oladotun','Jasiah Jervis','Jalen Haynes','Lucas Toukam','Sam Lewis','Tyler Tejada','Jalen Brown','Roman Domon','Trevin Jirak','Mohammad Habhab','Blue Cain','Lincoln Williams','Jon Mekonnen','Jakub Szumert','Joe Philon III','Dior Johnson','Gavin Placide','Thijs De Ridder','Christian Gurdak','Chandler Bing','Blake Harper','Massamba Diop','Tae Simmons','Trent Perry','Nik Khamenia','Darren Harris','Jalen Shelley','Mouhamed Faye']
top=A+B+C+D
for n in top+UP: assert n in P,n
assert len(set(top))==len(top)==8+10+14+15
rest=[p['name'] for p in b if p['name'] not in top]
rest.sort(key=lambda n:(n=='Zvonimir Ivisic', old[n]-(20 if n=='Mouhamed Faye' else 15 if n in UP else 0), n not in UP))
order=top+rest
tier=lambda i:'S' if i<=3 else 'A' if i<=8 else 'B' if i<=18 else 'C' if i<=32 else 'D' if i<=47 else 'F'
for i,n in enumerate(order,1):
    p=P[n]; p['rank']=i; p['tier']=tier(i); pr=p.get('prev_rank')
    if pr:
        lead=f"Up {pr-i} since Nov 18." if pr>i else f"Down {i-pr} since Nov 18." if pr<i else "Holds since Nov 18."
        mv=p.get('move') or ''
        mv=re.sub(r'^(Up \d+|Down \d+|Holds) since Nov 18\.',lead,mv) if re.match(r'^(Up \d+|Down \d+|Holds) since Nov 18\.',mv) else (lead+' '+mv).strip()
        p['move']=mv
for n in ('Billy Richmond III','Stefan Vaaks'): P[n]['ret']=False
json.dump(sorted(P.values(),key=lambda p:p['rank']),open(W+'board_current.json','w'),indent=0)
for n in order[:48]+UP: print(f"{P[n]['rank']}{P[n]['tier']} {n} ({old[n]})",end=' | ')
