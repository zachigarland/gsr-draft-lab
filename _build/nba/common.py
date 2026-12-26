import os,re,json,unicodedata,datetime as dt
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.abspath(os.path.join(HERE,'..','..'))
W=os.environ.get('NBA_WORK','/home/claude/work'); SDV=W+'/sdv/'; BBD=W+'/bbd/'
FACTS=HERE+'/facts/'
def facts(n): return json.load(open(FACTS+n+'.json',encoding='utf8'))
SEASON=2027
TEAMS={ # abbr: city, nickname, color, conf, division, ESPN id, NBA id, ESPN abbr, BBRef abbr
'ATL':('Atlanta','Hawks','#E03A3E','East','Southeast',1,1610612737,'ATL','ATL'),'BOS':('Boston','Celtics','#007A33','East','Atlantic',2,1610612738,'BOS','BOS'),
'BKN':('Brooklyn','Nets','#111111','East','Atlantic',17,1610612751,'BKN','BRK'),'CHA':('Charlotte','Hornets','#1D1160','East','Southeast',30,1610612766,'CHA','CHO'),
'CHI':('Chicago','Bulls','#CE1141','East','Central',4,1610612741,'CHI','CHI'),'CLE':('Cleveland','Cavaliers','#860038','East','Central',5,1610612739,'CLE','CLE'),
'DAL':('Dallas','Mavericks','#00538C','West','Southwest',6,1610612742,'DAL','DAL'),'DEN':('Denver','Nuggets','#0E2240','West','Northwest',7,1610612743,'DEN','DEN'),
'DET':('Detroit','Pistons','#C8102E','East','Central',8,1610612765,'DET','DET'),'GSW':('Golden State','Warriors','#1D428A','West','Pacific',9,1610612744,'GS','GSW'),
'HOU':('Houston','Rockets','#CE1141','West','Southwest',10,1610612745,'HOU','HOU'),'IND':('Indiana','Pacers','#002D62','East','Central',11,1610612754,'IND','IND'),
'LAC':('LA','Clippers','#C8102E','West','Pacific',12,1610612746,'LAC','LAC'),'LAL':('Los Angeles','Lakers','#552583','West','Pacific',13,1610612747,'LAL','LAL'),
'MEM':('Memphis','Grizzlies','#5D76A9','West','Southwest',29,1610612763,'MEM','MEM'),'MIA':('Miami','Heat','#98002E','East','Southeast',14,1610612748,'MIA','MIA'),
'MIL':('Milwaukee','Bucks','#00471B','East','Central',15,1610612749,'MIL','MIL'),'MIN':('Minnesota','Timberwolves','#0C2340','West','Northwest',16,1610612750,'MIN','MIN'),
'NOP':('New Orleans','Pelicans','#0C2340','West','Southwest',3,1610612740,'NO','NOP'),'NYK':('New York','Knicks','#006BB6','East','Atlantic',18,1610612752,'NY','NYK'),
'OKC':('Oklahoma City','Thunder','#007AC1','West','Northwest',25,1610612760,'OKC','OKC'),'ORL':('Orlando','Magic','#0077C0','East','Southeast',19,1610612753,'ORL','ORL'),
'PHI':('Philadelphia','76ers','#006BB6','East','Atlantic',20,1610612755,'PHI','PHI'),'PHX':('Phoenix','Suns','#1D1160','West','Pacific',21,1610612756,'PHX','PHO'),
'POR':('Portland','Trail Blazers','#E03A3E','West','Northwest',22,1610612757,'POR','POR'),'SAC':('Sacramento','Kings','#5A2D81','West','Pacific',23,1610612758,'SAC','SAC'),
'SAS':('San Antonio','Spurs','#111111','West','Southwest',24,1610612759,'SA','SAS'),'TOR':('Toronto','Raptors','#CE1141','East','Atlantic',28,1610612761,'TOR','TOR'),
'UTA':('Utah','Jazz','#3E2680','West','Northwest',26,1610612762,'UTAH','UTA'),'WAS':('Washington','Wizards','#002B5C','East','Southeast',27,1610612764,'WSH','WAS')}
TNAME=lambda a:TEAMS[a][0]+' '+TEAMS[a][1]
BY_ESPN={v[5]:k for k,v in TEAMS.items()}; BY_NBA={v[6]:k for k,v in TEAMS.items()}; BY_ESPNAB={v[7]:k for k,v in TEAMS.items()}; BY_BB={v[8]:k for k,v in TEAMS.items()}
def ascii_(s): return unicodedata.normalize('NFD',s).encode('ascii','ignore').decode()
def slug(s): return re.sub(r'^-|-$','',re.sub(r'[^a-z0-9]+','-',ascii_(s).lower().replace("'",'').replace('.','')))
SUF=re.compile(r'\b(jr|sr|ii|iii|iv|v)\b')
def nkey(s):
    s=ascii_(s).lower().replace('.','').replace("'",'').replace('\u2019','').replace('-',' '); s=SUF.sub('',s); return re.sub(r'[^a-z]','',s)
ALIAS={'cambjohnson':'camjohnson','cameronjohnson':'camjohnson','carltoncarrington':'bubcarrington','ronaldholland':'ronholland','alexandresarr':'alexsarr','hansenyang':'yanghansen','yongxiyang':'yanghansen','nicolasclaxton':'nicclaxton','moewagner':'moritzwagner','robertwilliamsiii':'robertwilliams','xaviertillmansr':'xaviertillman','egordemin':'egordemin','daronholmesii':'daronholmes','bjboston':'brandonboston','kjmartin':'kenyonmartin','jpegasustrpresti':'jaylinwilliams','mohamedbamba':'mobamba','herbjones':'herbertjones','jimmybutleriii':'jimmybutler','sviatoslavmykhailiuk':'svimykhailiuk','nahshonhyland':'boneshyland','camreddish':'camreddish','cameronreddish':'camreddish','walterclaytonjr':'walterclayton','craigporterjr':'craigporter','mogueye':'mouhamedgueye','maxwelllewis':'maxwelllewis','sergiodelarrea':'sergiodelarrea','kasparasjakuionis':'kasparasjakucionis','tariqbiberovi':'tarikbiberovic','ajjohnson':'ajjohnson','trejones':'trejones','pjwashingtonjr':'pjwashington','cameronthomas':'camthomas','camthomas':'camthomas','cameronpayne':'campayne','cameronwhitmore':'camwhitmore','matthewryan':'mattryan','georgesniang':'georgesniang','nicolasbatum':'nicolasbatum','trejohnson':'trejohnson','ogugwuaanunoby':'oganunoby','lawalolutobiloba':'tobilawal','jakelaravia':'jakelaravia','joshuajefferson':'joshuajefferson','kameronjones':'kamjones','michaelporter':'michaelporter'}
def K(s): k=nkey(s); return ALIAS.get(k,k)
CAP=164961000;TAX=200428000;AP1=209015000;AP2=221686000;FLOOR=148465000
MINSCALE={0:1357763,1:2185116,2:2449421,3:2537526,4:2625627,5:2845883,6:3066143,7:3286399,8:3506659,9:3524115,10:3876529}
