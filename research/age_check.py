import json, datetime as dt, unicodedata, re
W='/home/claude/work/'
DRAFT=dt.date(2027,6,24)
def norm(s):
    s=unicodedata.normalize('NFD',str(s)); s=re.sub(r'[\u0300-\u036f]','',s).lower(); s=re.sub(r'[^a-z ]','',s); return ' '.join(re.sub(r'\b(jr|sr|ii|iii|iv)\b','',s).split())
WD={"Aiden Sherrell":"2004-12-25","Alex Wilkins":"2005-10-09","Baye Ndongo":"2003-01-01","Blake Harper":"2005-09-30","Blue Cain":"2004-09-25","Brady Koehler":"2006-08-28","Braeden Shrewsberry":"2006-02-07","Bryson Tiller":"2005-11-07","Coen Carr":"2004-10-26","Collin Chandler":"2004-02-09","Cruz Davis":"2003-09-24","Darren Harris":"2005-08-16","David Punch":"2006-08-02","Dedan Thomas Jr.":"2005-09-08","Dior Johnson":"2004-01-28","Donovan Dent":"2003-12-02","Elliot Cadeau":"2004-09-04","Ivan Juric":"2006-08-10","J.P. Estrella":"2004-09-03","Jaden Toombs":"2007-05-27","Jake West":"2006-05-17","Jalen Haralson":"2007-04-30","Jalen Shelley":"2005-09-26","Jasiah Jervis":"2008-04-16","Jeremy Fears Jr.":"2005-04-19","John Mobley Jr.":"2005-08-22","Kanon Catchings":"2005-08-10","Kashie Natt":"2003-02-08","Kayden Mingo":"2007-02-05","Kellen Thames":"2004-05-08","Keyshawn Hall":"2003-04-09","Magoon Gwath":"2005-07-24","Mantas Juzenas":"2006-11-16","Mercy Miller":"2005-09-13","Miles Rubin":"2004-08-06","Mohammad Habhab":"2006-04-19","Money Williams":"2005-08-10","Mouhamed Sylla":"2005-01-31","Nolan Minessale":"2006-07-06","Paulius Murauskas":"2004-02-14","Pharrel Payne":"2004-08-22","Quinn Ellis":"2003-04-01","Sebastian Rancik":"2005-12-03","Silas Demary Jr.":"2004-06-29","Somto Cyril":"2005-05-20","Tahaad Pettiford":"2005-08-04","Taylen Kinney":"2008-01-19","Thijs De Ridder":"2003-01-31","Tim Ibukunoluwa":"2007-11-14","Toni Bryant":"2006-11-07","Trent Perry":"2005-01-08","Trevin Jirak":"2006-09-25","Tyler Tejada":"2005-02-02","Tyrin Jones":"2006-12-17","Xavier Edmonds":"2004-05-03","Zayden High":"2004-03-26"}
TK={"Quentin Coleman":18.9,"Tyran Stokes":19.7,"Caleb Holt":19.6,"Jordan Smith Jr.":19.8,"Stefan Joksimovic":18.6,"Motiejus Krivas":22.6,"Bruce Branch III":18.7,"Ivan Kharchenkov":20.7,"Amari Allen":21.4,"Patrick Ngongba II":21.3,"Colben Landrew":19.3,"Alijah Arenas":20.3,"Thomas Haugh":23.9,"Malachi Moreno":20.7,"Braylon Mullins":21.2,"Luigi Suigo":20.4,"David Mirkovic":21.5,"Billy Richmond III":21.2,"Hugo Yimga-Moukouri":18.9,"Jason Crowe Jr.":18.9,"Tounde Yessoufou":21.1,"Ethan Brown":19.6,"Tyler Tanner":21.4,"Davis Fogle":21.0,"Michael Ruzic":20.7,"Andrej Stojakovic":22.8,"Jordan Scott":20.4,"Austin Goosby":19.6,"Christian Collins":19.8,"Shelton Henderson":20.6,"Dash Daniels":19.5,"Cameron Williams":19.7,"Anthony Thompson":18.9,"Jeremy Fears Jr.":22.2,"Dylan Mingo":18.7,"Alex Condon":22.9,"Obinna Ekezie Jr.":19.1,"JJ Andrews":19.3,"Najai Hines":20.2,"Matas Vokietaitis":22.6,"Trey McKenney":20.8,"Stefan Vaaks":22.1,"Babatunde Oladotun":18.5,"Dame Sarr":21.0,"Brady Koehler":20.8,"Pryce Sandfort":22.9,"Rueben Chinyelu":23.7,"Sayon Keita":19.3,"Milan Momcilovic":22.7,"Matt Able":19.9,"Miikka Muurinen":20.3,"Klark Reithauser":19.2,"Joseph Tugler":22.1,"Moustapha Thiam":21.3,"Juke Harris":21.9,"Cameron Houindo":19.4,"Daniel Jacobsen":21.2,"Flory Bidunga":22.1,"Paul McNeil":21.2,"Nik Khamenia":20.5,"JT Toppin":22.0,"Cayden Boozer":19.9,"Neoklis Avdalas":21.4,"Miles Byrd":22.8,"Tomislav Ivisic":23.8,"Coen Carr":22.6,"Johann Grunloh":21.8,"Zvonimir Ivisic":23.8,"Elliot Cadeau":22.8,"Karter Knox":22.1,"Magoon Gwath":21.9,"KJ Lewis":22.9,"Pavle Backo":19.9,"Tahaad Pettiford":21.9,"Mouhamed Faye":22.4,"Brandon McCoy":19.6}
TKn={norm(k):v for k,v in TK.items()}
b=sorted(json.load(open(W+'board_current.json')),key=lambda p:p['rank'])
def age_from(d):
    y,m,dd=map(int,d.split('-')); return round((DRAFT-dt.date(y,m,dd)).days/365.25,1)
rows=[]
for p in b:
    n=p['name']; old=p.get('age'); est=bool(p.get('age_est')); wd=age_from(WD[n]) if n in WD else None; tk=TKn.get(norm(n))
    rows.append((p['rank'],n,old,est,wd,tk))
import sys
if __name__=='__main__':
    print('rank name | board(est) | wikidata | tankathon')
    for r in rows:
        rank,n,old,est,wd,tk=r
        new=wd if wd is not None else tk
        flag=''
        if wd is not None and tk is not None and abs(wd-tk)>0.2: flag+=' WD/TK DISAGREE'
        if new is not None and old is not None and abs(new-float(old))>0.3: flag+=f' CHANGE {float(new)-float(old):+.1f}'
        if flag: print(rank,n,'|',old,('est' if est else ''),'|',wd,'|',tk,'|',flag)
