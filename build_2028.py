"""Way-too-early 2028 board page -> main/2028/index.html. Edit P below to move players."""
import json, html, sys
DATE = sys.argv[1] if len(sys.argv) > 1 else "Dec 11, 2026"
# name, team, where (College/High school/International), pos, ht, class, ESPN totals or None, note
# totals: GP MIN FGM FGA FTM FTA 3PM 3PA PTS OR DR REB AST TO STL BLK
P = [
("Joaquim Boumtje Boumtje","Duke","College","C","7-2","Fr","10 222 35 72 36 45 11 32 117 13 47 60 3 18 10 9","Big with mobility, rim protection and a real three-point shot. U17 World Cup MVP and the early favorite to go first in 2028."),
("Nikola Kusturica","UCLA","College","SF","6-9","Fr","10 288 42 89 30 35 11 36 125 7 40 47 32 18 12 12","Long Serbian wing who scores at all three levels and handles it. Efficiency and shooting consistency are the questions."),
("Marcus Spears Jr.","Texas","College","PF","6-9","Fr","10 209 37 60 28 52 3 7 105 13 27 40 11 23 5 14","Reclassified up to join Texas this season. Explosive face-up athlete with great size. Likely a two-year college player."),
("CJ Rosser","Class of 2027 (UNC)","High school","PF","6-10","HS","","Long, athletic forward with a developing three. Rare mix of size and shooting."),
("Beckham Black","Class of 2027 (Texas)","High school","PG","6-3","HS","","College-ready distributor who improved as a scorer. Anthony Black's younger brother. Size is the question."),
("Demarcus Henry","Class of 2027 (UNC)","High school","SF","6-7","HS","","High-level athlete with all the tools who keeps climbing the rankings."),
("Asa Montgomery","Class of 2027 (Duke)","High school","SF","6-7","HS","","Versatile two-way forward who moves well off the ball. Big riser."),
("Adan Diggs","Class of 2027 (Arizona)","High school","SG","6-4","HS","","Explosive guard who scores fast and has a clean-looking jumper."),
("Isaiah Johnson","Texas","College","PG","6-2","So","10 271 45 91 43 57 19 43 152 3 23 26 32 19 18 0","Leads Texas's young guards in scoring at 15.2 a game with 19-43 from three and 1.8 steals."),
("Cayden Daughtry","Class of 2027","High school","PG","6-1","HS","","Most skilled guard in high school and a Peach Jam star. Size and defense are the questions."),
("Matija Lukic","Serbia (Duke commit)","International","SG","6-9","2009","","Big wing with a good outside shot who can attack the rim."),
("Davion Thompson","Arkansas","College","PG","6-2","Fr","10 278 41 79 11 19 21 46 114 4 18 22 63 15 9 1","Reclassified freshman running Calipari's offense. Elite passing and 21-46 from three. Could even be a 2027 one-and-done."),
("Luke Paul","Australia (Duke commit)","International","PG","6-6","2009","","Tall lead guard with a very high feel. One of the top internationals in his age group."),
("Marcus Ponder","Florida State","College","C","7-0","Fr","10 199 29 46 25 37 0 0 83 36 59 95 1 10 2 7","Massive center. 9.5 rebounds in under 20 minutes a game, with 36 offensive boards in 10 games."),
("A.J. Williams","Class of 2027","High school","SF","6-6","HS","","Smooth two-way wing who does a little of everything."),
("Lewis Uvwo","Class of 2027 (Providence)","High school","C","6-10","HS","","Fast-rising big with elite tools and above-the-rim defense. Game is not polished yet."),
("Nathan Soliman","France","International","PF","6-8","2009","","Skilled, smooth forward with shooting touch and a mature game. Not an elite athlete."),
("Messi Yangala","France","International","SF","6-8","2009","","Great tools and big-time flashes. Still scratching the surface."),
("Joe Philon III","UCLA","College","SF","6-8","Fr","10 204 29 45 10 18 7 14 75 17 27 44 3 8 20 8","Active big wing who is great in transition. 2.0 steals a game off the bench."),
("Fabian Kayser","Germany","International","SF","6-8","2009","","Big forward with handle, some playmaking and a nice stroke."),
("Jordan Page","Class of 2027 (UConn)","High school","SG","6-5","HS","","Big-time athlete with rangy length."),
("Jasper Johnson","Oregon","College","PG","6-5","So","7 160 34 63 4 5 11 27 83 0 10 10 15 13 5 0","Scoring guard, 11.9 points a game in 22.9 minutes."),
("Sebastian Williams-Adams","Vanderbilt","College","PF","6-9","So","10 242 34 54 9 20 10 21 87 18 25 43 13 5 3 6","Efficient forward, 63% from the field and 10-21 from three."),
("Paul Osaruyi","Class of 2027","High school","PF","6-10","HS","","Powerful post player who runs, rebounds and finishes."),
("Kager Knueppel","Class of 2027 (Duke)","High school","PF","6-9","HS","","Size, feel and shooting. Kon Knueppel's younger brother."),
("Sebastian Wilkins","Duke","College","SF","6-8","So","10 172 16 41 26 33 3 12 61 12 23 35 6 6 10 4","Sophomore bench forward for Duke. 3.5 rebounds and 1.0 steals in 17 minutes."),
("Tajh Ariza","Oregon","College","SF","6-10","Fr","10 172 16 32 14 27 4 11 50 15 21 36 13 11 6 4","Long wing. Trevor Ariza's son. Role is still small."),
("Ethan Taylor","Michigan State","College","C","7-2","Fr","10 122 15 24 20 26 0 0 50 13 22 35 2 9 4 7","Seven-footer in a small role, 77% at the line."),
("Abdramane Siby","Syracuse","College","C","7-0","Fr","9 127 14 14 6 13 0 0 34 5 12 17 2 6 5 5","Long rim runner. 14-14 from the field so far."),
]
WATCH = [
("Yann Kamagate","Class of 2028 (New York)","High school","C","7-1","HS","Burkina Faso native with rare mobility for a 7-footer. Early favorite at the top of the 2029 class, still raw offensively."),
("Colton Hiller","Class of 2028 (Pennsylvania)","High school","SG","6-6","HS","Best high school shooter in his class, with size and strength. Not a top athlete."),
("Josiah Rose","Class of 2028 (Dallas)","High school","SG","6-4","HS","Powerful, explosive combo guard who is rising fast."),
("Isaiah Hamilton","Class of 2028 (Toronto)","High school","SF","6-7","HS","Pro-level tools on the wing. Perimeter skills still need to come."),
("Benjamin Berrouet","Class of 2028 (Texas)","High school","PF","6-8","HS","Strong, high-IQ big. MVP of the 2026 U16 EuroBasket for Latvia."),
("Jan Cerdan","FC Barcelona (Spain)","International","SF","6-9","2010","Long wing who handles, passes and shoots."),
("Ilija Radovic","SC Derby (Montenegro)","International","SG","6-5","2010","22.5 points a game in the Montenegrin league with 9-25 from three and 84% at the line, including 37 against Primorje on Dec 8. Also in the ABA League. 27.6 points and 8.7 rebounds at the 2026 U16 EuroBasket (Division B)."),
("Bamba Touray","Class of 2028 (Florida)","High school","C","7-0","HS","Seven-footer who moves like a guard in the open floor. Needs weight."),
("Rhys Robinson","Spain","International","PG","6-7","2010","Tall ball handler who scores and passes."),
("Jeremy Gohier","Class of 2028 (Canada)","High school","C","7-6","HS","Huge and dominant at the high school level. The question is how his athleticism translates."),
("Evan Willis","Class of 2028 (California)","High school","SF","6-8","HS","Lanky, high-flying forward with a lot of upside."),
("Mohamed Dabone","FC Barcelona (Spain)","International","C","","2011","Earliest draft: 2030 (born 2011, turned 15 in October). Already playing in Spain's under-22 Liga U for Barcelona: MVP of matchday 13 with 27 points, 15 rebounds and 5 blocks. Widely tipped as the top prospect for the 2030 draft."),
]
def line(s):
    if not s: return None
    g,m,fgm,fga,ftm,fta,tpm,tpa,pts,orb,drb,reb,ast,to,stl,blk=map(float,s.split())
    ts=pts/(2*(fga+0.44*fta))*100 if fga else 0
    return dict(g=int(g),min=round(m/g,1),pts=round(pts/g,1),reb=round(reb/g,1),ast=round(ast/g,1),stl=round(stl/g,1),blk=round(blk/g,1),fg=round(fgm/fga*100,1) if fga else 0,tp=f"{int(tpm)}-{int(tpa)}",ts=round(ts,1))
TIERS=[(1,"Top of the class"),(6,"Lottery looks"),(15,"First-round range")]
rows=[]
for i,(n,t,w,pos,ht,cl,s,note) in enumerate(P,1):
    rows.append(dict(r=i,n=n,t=t,w=w,pos=pos,ht=ht,cl=cl,s=line(s),note=note))
watch=[dict(n=n,t=t,w=w,pos=pos,ht=ht,cl=cl,note=note) for n,t,w,pos,ht,cl,note in WATCH]
data=json.dumps(dict(rows=rows,tiers=TIERS,watch=watch),ensure_ascii=False)
seo="".join(f"<li>{r['r']}. {html.escape(r['n'])}, {html.escape(r['t'])}, {r['pos']}</li>" for r in rows)
out=open('/home/claude/work/2028_template.html').read().replace('@@DATA@@',data).replace('@@DATE@@',DATE).replace('@@SEO@@',seo).replace('@@N@@',str(len(rows)))
open('/home/claude/gsr-draft-lab/2028/index.html','w').write(out)
print('2028 board:',len(rows),'players +',len(watch),'watch')
