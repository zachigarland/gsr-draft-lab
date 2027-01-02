"""Rumor log. Each line: date | kind | teams | players | outlet that reported it | start of the Hoops Rumors headline (for the link) | summary in our own words."""
R='''
12-31|Trade|GSW,WAS|Anthony Davis, Draymond Green, Kristaps Porzingis, Moses Moody|Hoops Rumors|Wizards Trade Anthony Davis|The Davis trade is official. Golden State gets Davis, and Washington gets Draymond Green, Kristaps Porzingis, Moses Moody and an unprotected 2032 first-round pick. Rosters and cap sheets here include it.
12-31|Waiver|WAS|Anthony Gill, Tristan Vukcevic|Hoops Rumors|Wizards Trade Anthony Davis|Washington waived Anthony Gill and Tristan Vukcevic to make room. Gill's minimum deal was not guaranteed. Vukcevic is still owed $3 million this season, and his 2027-28 option is voided.
12-31|Buyout|WAS|Kristaps Porzingis, Draymond Green|CBS Sports|Wizards Trade Anthony Davis|Washington is expected to buy out Porzingis, who has not been able to play. The Wizards are not expected to buy out Green and could still trade him before the Feb. 11 deadline.
12-29|Trade|GSW,WAS|Anthony Davis, Draymond Green, Kristaps Porzingis, Moses Moody|ESPN|Wizards Trade Anthony Davis|Golden State agreed to get Davis from Washington for Draymond Green, Kristaps Porzingis, Moses Moody and an unprotected 2032 first-round pick.
12-25|Trade|DEN|DeMar DeRozan|ESPN|DeMar DeRozan Away From|DeRozan did not travel for the Christmas game in San Francisco. He and the Nuggets are talking about parting ways after he left Wednesday's game in the second quarter, unhappy with his role.
12-25|Trade|DEN|DeMar DeRozan|Denver Post|David Adelman Addresses|David Adelman called DeRozan's exit surprising and left the next step to the front office.
12-25|Signing|POR,MIL|Gary Trent Jr.|ESPN|Gary Trent Jr. To Sign With Blazers|Milwaukee cut Trent, and Portland signed him the same day. The Bucks still carry the full $64 million on their cap through 2029-30.
12-25|Trade|NYK|Miles McBride, Landry Shamet|New York Post|Knicks Notes: Bench Needs|A fourth straight loss put the Knicks at 15-16. The New York Post says the bench should be the first thing they fix on the trade market.
12-25|Injury|GSW|Jimmy Butler III, Moses Moody|San Francisco Chronicle|Warriors Notes: Butler|Butler went through a pregame workout for the first time since tearing his ACL in January. The Warriors expect him and Moody back in the second half of the season.
12-25|Injury|OKC|Chet Holmgren|The Oklahoman|Northwest Notes: Holmgren|Holmgren has reached the start of his eight-to-ten-week recovery window from a knee tendon tear, and Oklahoma City likes how he is moving.
12-25|Injury|CHI|Caleb Wilson|The Athletic|Eastern Notes: Wilson, Powell|The Bulls listed Wilson as questionable for Saturday against Detroit, ahead of schedule.
12-25|Roster|CLE,DEN|Mario Hezonja, Alpha Diallo|Hoops Rumors|And-Ones: Hezonja|Neither Hezonja nor Diallo is in the rotation after coming over from Europe. Hapoel Tel Aviv's owner hinted he would like to bring one of them back.
12-25|Injury|LAL|Luka Doncic|ESPN|Injury Notes: Doncic, Curry|Doncic sat out Christmas with a bruised right quad. The Lakers do not think it is serious.
12-24|Contract|NYK|Karl-Anthony Towns|ESPN|Karl-Anthony Towns, Knicks Agree|Towns agreed to stay in New York for four years and $220 million, about $56 million under his max. He gives up a $61 million option for next season.
12-24|Trade|ORL,WAS|Anthony Davis, Paolo Banchero|HoopsHype|Southeast Notes: AD, Magic|Orlando asked Washington about Davis before the season. The Magic would have to match his full $58.5 million, so a big salary like Banchero's would have to be in it.
12-24|League||| The Athletic|Expansion/Relocation Notes|Adam Silver says he is confident Seattle will join on the same schedule as Las Vegas. The league wants about $8 billion and the lead group has been at $6.5 to $7 billion.
12-24|Trade|DEN|DeMar DeRozan|NBA on Prime|Haynes: DeRozan|DeRozan's future in Denver is in question after he took himself out of a game he had played six minutes in.
12-24|Roster|UTA|Chucky Hepburn, Kobe Bufkin|HoopsHype|Jazz To Sign Chucky|Utah is waiving Bufkin and giving his two-way spot to Hepburn. Other teams are expected to look at Bufkin, who is scoring 19.9 a game in the G League.
12-24|Roster|CHI|Drew Peterson|HoopsHype|Bulls Waive Drew|Chicago waived Peterson after two games, which opens a roster spot.
12-24|Trade|CHI|Jalen Smith|Chicago Tribune|Eastern Notes: J. Smith, Bucks|Smith says he wants to stay in Chicago. Contenders like his shooting, his rebounding and his $9.4 million expiring deal.
12-23|Trade|WAS,MIN,CLE,ATL|Anthony Davis, Rudy Gobert|The Stein Line|Fischer’s Latest: Davis, Cavs|Minnesota and Cleveland both talked internally about Davis and decided the money does not work. His side likes Atlanta, but the Hawks are wary of what an extension would cost.
12-23|Trade|MIN|Rudy Gobert|The Stein Line|Fischer’s Latest: Davis, Cavs|The Wolves would rather work out a new deal with Gobert, who holds a $38 million option for next season.
12-23|Trade|NYK,BKN|OG Anunoby, Mikal Bridges, Josh Hart|The Athletic|Knicks Rumors: Core|New York will listen on Bridges, Hart and Anunoby. The Knicks went after Trey Murphy III before Brooklyn got him.
12-23|Trade|UTA|Brice Sensabaugh|The Ringer|Northwest Notes: Sensabaugh|Teams are calling Utah about Sensabaugh, who is on an expiring deal. The Jazz are thought to want a first-round pick.
12-23|Trade|CHI|Jalen Smith, Tre Jones, Norman Powell, Buddy Hield|The Athletic|Bulls Notes: Deadline|Chicago has won 11 of 19 but will still take calls on almost everybody. The front office is said to be patient and not pushing for deals.
12-23|Front office|MIL|Ryan Rollins, Tyler Herro|Milwaukee Journal Sentinel|Bucks Rumors: Front Office|The Bucks will not name an interim general manager. Three current executives will run things together, and coach Taylor Jenkins will have a say.
12-23|Injury|MIN|Anthony Edwards|The Athletic|Wolves’ Anthony Edwards|Edwards is about a month from returning after October knee surgery.
12-23|Exception|ORL|Goga Bitadze|The Stein Line|Magic Apply For Disabled|Orlando asked the league for a disabled player exception after Bitadze's season-ending chest injury.
12-23|Injury|ORL|Franz Wagner|Orlando Sentinel|Magic Notes: Wagner, Banchero|Wagner should get back on the court next week. He has been out since November 12 with an ankle sprain.
12-23|Injury|CLE|Jaylon Tyson|Cavaliers|Cavs’ Jaylon Tyson|Tyson is out at least seven to ten days with a right ankle problem.
12-23|Injury|SAC|Keegan Murray|Kings|Pacific Notes: K. Murray|An MRI on Murray's left ankle came back clean, but he is not close. The Kings will check again in a week.
12-23|Injury|DAL|Dereck Lively II|Mavs.com|Mavs Notes: Lively|Lively says he is near a return after 13 months out with a foot injury.
12-22|Front office|MIL|| ESPN|Bucks Fire General Manager|Milwaukee fired Jon Horst three days after the league ruled the team broke cap rules on the Trent contract. A search for a new head of basketball starts now.
12-22|League||| ESPN|NBA’s Board Of Governors|Las Vegas is in. Owners voted unanimously to give Nancy and Bill Laurie a team that starts play in 2029-30.
12-22|Buyout|SAC,MIA,DET,DAL|Zach LaVine|Sports Illustrated|Heat Are Reportedly Zach|The Kings have found little interest in LaVine's $49 million expiring deal. If he is bought out after the deadline, Miami is his first choice, with Detroit and Dallas also watching.
12-22|Trade|NYK|Josh Hart|ESPN|Josh Hart: ‘Trades Will|Hart said trades will be made if the Knicks do not turn it around. They want a backup center most.
12-22|Trade|BKN,SAC|Julius Randle, Domantas Sabonis|HoopsHype|Nets Notes: Brown, Jefferson|Brooklyn and Sacramento have been tied to a swap built on Randle and Sabonis. Kings general manager Scott Perry had Randle in New York.
12-21|Trade|DAL,MIA,DET,TOR|Kyrie Irving|ESPN|Trade Notes: Kyrie, AD|Rival executives see Miami, Detroit and Toronto as fits for Irving if Dallas ever listens. Most of them do not think the Mavericks want to move him, and he wants to stay.
12-21|Trade|CHI,CLE,NOP|Jalen Smith, Norman Powell, Karlo Matkovic|The Stein Line|Stein’s Latest: Bulls, Matkovic|The Bulls may hold on to Smith and Powell now that they are in the play-in race. Several teams like the Pelicans' Karlo Matkovic, even with a sore Achilles.
12-21|Injury|ORL|Goga Bitadze|Orlando Sentinel|Goga Bitadze Sustains|Bitadze is done for the season with a torn pectoral tendon.
12-20|Trade|CHI|Jalen Smith, Tre Jones, Norman Powell, Buddy Hield|Chicago Tribune|Bulls Notes: Trade Rumors|Chicago wants a deal like the one the Clippers made with Denver: take on some bad money and get a good pick for it.
12-20|Roster|IND|Blake Wesley|Forbes|Pacers Sign Blake|Indiana added Wesley on a non-guaranteed minimum deal.
12-20|Injury|PHI|Joel Embiid|76ers|Joel Embiid Out At Least|Embiid will miss at least a week with an ankle sprain and a bone bruise.
12-19|League|MIL|Gary Trent Jr.|NBA|Bucks Found Guilty|The NBA ruled the Bucks set up Trent's $64 million deal a year ahead of time. The price: two first-round picks, $15 million and a long suspension for Jon Horst.
12-19|Trade|NOP|Herbert Jones|ClutchPoints|Trade Rumors: H. Jones, Pelicans|Jones is expected to be moved before the deadline. Zach Lowe of The Ringer said the same and called his run in New Orleans over.
12-19|Trade|WAS,GSW,DEN|Anthony Davis, Nikola Jokic|The Stein Line|Trade Rumors: AD, Jokic|Washington got a wave of new calls on Davis this week, but people around the talks expect February. Golden State has been tied to both Davis and Jokic.
12-19|Injury|OKC|Ajay Mitchell|Thunder|Ajay Mitchell Suffers|Mitchell tore his left ACL and MCL and is out for the year.
12-19|Roster|TOR|Tyreke Key, Kevin McCullar Jr.|Raptors|Raptors Sign Key|Toronto gave Key a two-way deal and waived McCullar.
12-18|Trade|PHI,WAS|Joel Embiid, Anthony Davis|PHLY Sports|Sixers’ Embiid: ‘I’m Not|Embiid says he is not getting traded. The Sixers had come up as a team to watch for Davis.
12-18|Trade|LAC|Aaron Gordon, Brook Lopez, Max Strus, Gradey Dick|ESPN|Clippers Notes: Trade, Gordon|The Clippers are still open for business. Lopez has drawn the most interest, and Strus and Dick are available too.
12-18|Trade|DEN|Cameron Johnson|DNVR|More Notes On Nuggets/Clippers|Denver talked about Cameron Johnson before the Gordon trade and will keep getting calls on his expiring deal. ESPN thinks the Clippers could flip Gordon.
12-18|Contract|CHA|Naz Reid|Associated Press|Naz Reid: I|Reid says he wants to stay in Charlotte, whatever the rumors say.
12-18|Trade|PHI,WAS|Joel Embiid, Anthony Davis|The Athletic|Trade Rumors: Davis, Embiid|The Athletic hears no serious talks between Philadelphia and Washington on Davis. The Sixers are gathering information.
12-18|Injury|TOR|Kawhi Leonard|Raptors|Kawhi Leonard (Knee)|Leonard had knee surgery and will miss the rest of the season's first half, through the All-Star break.
12-17|Trade|CHA,TOR,POR|Naz Reid|HoopsHype|Raptors, Blazers Among|Toronto and Portland have some interest in Reid. The Kings and Nuggets have been linked to him before.
12-17|Trade|DEN,CHA|Aaron Gordon, Naz Reid|The Athletic|Nuggets, Hornets Have|Before sending Gordon to the Clippers, Denver looked at a Gordon for Reid framework with Charlotte.
12-17|Contract|BOS|| Celtics|Celtics Announce Contract|Boston extended Brad Stevens, who has won Executive of the Year twice.
12-16|Trade|DEN,LAC|Aaron Gordon, Rui Hachimura, Kris Dunn, Derrick Jones Jr.|ESPN|Nuggets Trade Aaron Gordon|Denver traded Gordon, Zeke Nnaji and a 2031 Cavs first to the Clippers for Hachimura, Jones and Dunn. The move got the Nuggets under the second apron.
12-16|Trade|DAL|Kyrie Irving|The Athletic|Trade Rumors: Irving, Cisse|People around the Mavericks expect Irving to finish the season in Dallas.
12-16|Trade|NYK,CHI,LAC,NOP|Jalen Smith, Brook Lopez, Yves Missi|SNY|Jalen Smith, Brook Lopez Among|The Knicks are looking for a center and a guard. Smith, Lopez and the Pelicans' Yves Missi are on their list, and one team called New York aggressive.
12-16|League|NOP|| Pelicans|Gayle Benson Reiterates|Gayle Benson says the Pelicans are staying in New Orleans.
'''
# links for stories newer than the saved hr_news.json
LINKS={'Wizards To Trade Anthony Davis':'/2026/12/wizards-to-trade-anthony-davis-to-warriors.html'}
def rows():
    import json
    from common import W
    n=json.load(open(W+'/raw/hr_news.json')); o=[]
    for l in R.strip().split('\n'):
        d,k,t,p,src,h,x=[s.strip() for s in l.split('|',6)]
        u=next((z['u'] for z in n if z['t'].startswith(h)),None)
        u=u or LINKS.get(h)
        if not u: print('no link for',h)
        o.append({'date':'2026-'+d,'kind':k,'teams':[a for a in t.split(',') if a],'players':[q.strip() for q in p.split(',') if q.strip()],'src':src,'url':'https://www.hoopsrumors.com'+(u or ''),'text':x})
    return o
