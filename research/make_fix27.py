import json
R=json.load(open('/home/claude/work/reports_all.json')); FIX={}
def rep(n,o,nw,k='why'):
    t=FIX.get(n,{}).get(k,R[n][k]); assert o in t,(n,o); FIX.setdefault(n,{})[k]=t.replace(o,nw)
rep('Jordan Smith Jr.',"He stays in Tier A because his defense and his downhill scoring are real.","That drops him to Tier B, but his defense and his downhill scoring keep him near the top of it.")
rep('Brandon McCoy',"I keep him in my first round because","I keep him in Tier B because")
rep('Andrej Stojakovic',"I'm at the top of that range because","I'm above that range because")
rep('Andrej Stojakovic',"His age and his three-point shot keep him out of the lottery.","His age and his three-point shot keep him from going higher.")
rep('Stefan Vaaks',"I'm a bit higher because his skill at 6-7 fits any team.","I'm well above that range because his size and shooting at 6-7 fit any team.")
rep('Stefan Vaaks',"That's why he isn't in Tier C.","That keeps him from going higher than the top of Tier C.")
rep('Stefan Vaaks',"An end-of-rotation connector wing","A bench connector wing",'role')
rep('Luigi Suigo',"Suigo is my biggest gap above the outlets in the top 10.","Suigo is one of my biggest gaps above the outlets.")
rep('Nasir Meyer',"I moved him into the 60s this week.","I moved him up into the 40s this week.")
rep('Darius Ratliff',"and he needs strength, so he's in the 90s for me.","and he needs strength, but he's a 7-footer, so he's around 50 for me.")
rep('Lucas Toukam',"The missing jumper and his frame are why he's in the 90s.","The missing jumper and his frame are what keep him in the late 50s and not higher.")
rep('Sam Lewis',"so he's still in my top 100.","so he's in my top 60.")
rep('Jakub Szumert',"so he stays in the 110s.","but he's 6-9, so he's around 70.")
rep('Gavin Placide',"keep him in the 90s.","keep him in the 70s.")
rep('Thijs De Ridder',"so he's in the 120s.","but he's a 6-9 forward with pro experience, so he's in the 70s.")
rep('Christian Gurdak',"so he's in the 120s for now.","so he's in the 70s for now.")
rep('Blake Harper',"He's in the 140s because","He's in the 80s because")
rep('Tae Simmons',"so he's in the 150s.","which keeps him around 90.")
rep('Trent Perry',"He's in the 150s because","He's in the 90s because")
rep('Jalen Shelley',"He rebounds little for a forward, so he's in the 190s.","He rebounds little for a forward, but he's 6-9, so he's in the 90s.")
for n,o,nw in [('Dedan Thomas Jr.',"in the 110s","in the 120s"),('Kashie Natt',"in the 120s","in the 130s"),('Tyrin Jones',"in the 120s","in the 130s"),
  ('Alvaro Folgueiras',"in the 120s","in the 130s"),('Quinn Ellis',"in the 130s","in the 140s"),('Magoon Gwath',"in the 130s","in the 140s"),
  ('Mouhamed Sylla',"in the 130s","in the 140s"),('Trent Egbiremolen',"he's in the 140s","he's around 150"),('Jaylen Petty',"in the 140s","in the 150s"),
  ('Miles Rubin',"in the 140s","in the 150s"),('Bastien Grasshoff',"in the 140s","in the 150s")]: rep(n,o,nw)
open('/home/claude/work/research/scouts_27.py','w').write("# Dec 27 board order: text that names a spot on the board\nS = {}\nFIX = "+json.dumps(FIX,indent=1,ensure_ascii=False)+"\n")
print(len(FIX))
