import json,re,unicodedata
W='/home/claude/work/'
BR="""Tyran Stokes|Quentin Coleman|Caleb Holt|Motiejus Krivas|Jordan Smith Jr.|Stefan Joksimovic|Alijah Arenas|Colben Landrew|Ivan Kharchenkov|Bruce Branch III|Patrick Ngongba II|Christian Collins|Braylon Mullins|Billy Richmond III|Amari Allen|Cheickh Niang|Thomas Haugh|David Mirkovic|Andrej Stojakovic|Malachi Moreno|Brandon McCoy Jr.|Mercy Miller|Michael Ruzic|Jordan Scott|John Mobley Jr.|Miles Sadler|Toni Bryant|Stefan Vaaks|Hugo Yimga-Moukouri|Tounde Yessoufou|Luigi Suigo|Jason Crowe Jr.|Sebastian Rancik|Matas Vokietaitis|Davis Fogle|Pryce Sandfort|Roman Domon|Collin Chandler|Dash Daniels|Alex Condon|Milan Momcilovic|Paul McNeil Jr.|Amare Bynum|Sam Lewis|Paulius Murauskas|Silas Demary Jr.|Joseph Tugler|Miikka Muurinen|Mason Falslev|Rueben Chinyelu|Kellen Thames|Marc-Owen Fodzo Dada|Jeremy Fears Jr.|Baye Ndongo|Amani Hansberry|Cruz Davis|Mouhamed Faye|J.P. Estrella|Bastien Grasshoff|Somto Cyril"""
TK="""Tyran Stokes|Quentin Coleman|Caleb Holt|Jordan Smith Jr.|Stefan Joksimovic|Bruce Branch III|Motiejus Krivas|Ivan Kharchenkov|Amari Allen|Alijah Arenas|Colben Landrew|Patrick Ngongba II|Thomas Haugh|Braylon Mullins|Malachi Moreno|David Mirkovic|Billy Richmond III|Luigi Suigo|Hugo Yimga-Moukouri|Jason Crowe Jr.|Tounde Yessoufou|Ethan Brown|Michael Ruzic|Jordan Scott|Tyler Tanner|Davis Fogle|Austin Goosby|Andrej Stojakovic|Christian Collins|Shelton Henderson|Cameron Williams|Jeremy Fears Jr.|Alex Condon|Anthony Thompson|Dash Daniels|Dylan Mingo|Obinna Ekezie Jr.|Najai Hines|JJ Andrews|Babatunde Oladotun|Matas Vokietaitis|Trey McKenney|Stefan Vaaks|Dame Sarr|Brady Koehler|Pryce Sandfort|Miikka Muurinen|Milan Momcilovic|Rueben Chinyelu|Matt Able|Sayon Keita|Klark Riethauser|Moustapha Thiam|Joseph Tugler|Juke Harris|Cayden Boozer|Cameron Houindo|Nik Khamenia|JT Toppin|Paul McNeil"""
NDR="""Quentin Coleman|Caleb Holt|Tyran Stokes|Stefan Joksimovic|Jordan Smith Jr.|Bruce Branch III|Alijah Arenas|Ivan Kharchenkov|Motiejus Krivas|Thomas Haugh|Colben Landrew|Amari Allen|Hugo Yimga-Moukouri|Andrej Stojakovic|Christian Collins|Luigi Suigo|Tim Ibukunoluwa|Daniel Jacobsen|David Mirkovic|Davis Fogle|Jason Crowe Jr.|Malachi Moreno|Brady Koehler|Patrick Ngongba II|Collin Chandler|Dash Daniels|Tounde Yessoufou|Matas Vokietaitis|Braylon Mullins|Cheickh Niang|Trey McKenney|Shelton Henderson|Maximo Adams|Davion Thompson|Billy Richmond III|Michael Ruzic|Dylan Mingo|Neoklis Avdalas|Milan Momcilovic|Adonis Ratliff|Hamad Mousa|Cameron Houindo|Dame Sarr|Alex Condon|Pavle Backo|Kayden Mingo|Pryce Sandfort|Klark Riethauser|Rueben Chinyelu|Marc-Owen Fodzo Dada|Adam Atamna|Ian Jackson|Moustapha Thiam|Matt Able|Sebastian Rancik|John Blackwell|Coen Carr|Jeremy Fears Jr.|Massamba Diop|Tomislav Ivisic"""
ALIAS={'brandon mccoy jr':'brandon mccoy','paul mcneil jr':'paul mcneil'}
def nm(s):
    s=unicodedata.normalize('NFD',s); s=re.sub(r'[\u0300-\u036f]','',s).lower().replace('.',''); return ALIAS.get(s.strip(),s.strip())
b=json.load(open(W+'board_current.json')); idx={nm(p['name']):p for p in b}
for key,lst in (('br',BR),('tk',TK),('ndr',NDR)):
    for p in b: p.pop(key,None)
    miss=[]
    for i,n in enumerate(lst.split('|'),1):
        p=idx.get(nm(n))
        if p: p[key]=i
        else: miss.append(n)
    print(key,'not on board:',miss)
json.dump(b,open(W+'board_current.json','w'),indent=0)
