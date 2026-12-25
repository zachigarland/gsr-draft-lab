"""Builds the Dec 24 Substack post: every prospect on the board, tier by tier.
Writes marketing/substack-2026-12-24-all-prospects.html (for the Substack editor) and .md (archive),
then lints the text against Zach's writing rules."""
import json, re, html, unicodedata

W = '/home/claude/work/'
SITE = 'https://zachigarland.github.io/gsr-draft-lab/'
board = sorted(json.load(open(W + 'board_current.json')), key=lambda p: p['rank'])
REP = json.load(open(W + 'reports_all.json'))
SEC = [('why', "Why he's here"), ('role', 'NBA role'), ('str', 'Strengths'), ('weak', 'Weaknesses'), ('improve', 'Needs to improve'), ('swing', 'Swing skill'), ('extra', 'Worth knowing')]

def slug(s):
    s = unicodedata.normalize('NFD', s); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

B = {
# Tier S
'Quentin Coleman': "Coleman is my No. 1 because he already does what a top pick should do at 18. He shoots it, he finishes above the rim and he crashes the offensive glass like a forward. He led Team USA's U18 team in rebounding. Illinois handed him the lead guard job, and his efficiency has held up in that role. The question is whether the high-volume three holds against Big Ten length now that Mirkovic is back and the touches spread out.",
'Caleb Holt': "Holt has the highest floor of the freshmen. He's a physical guard who defends, rebounds like a forward and makes his free throws. His best game came at Auburn: 24 points, 9 rebounds and 5 steals in a road win. He doesn't create much for others yet, and the jumper runs hot and cold. His defense and rebounding will play on day one, and that keeps him in my top three.",
'Tyran Stokes': "Most outlets have Stokes at No. 1, and I understand why. He's a 230-pound wing who gets to the paint when he wants, sees the floor on the move and rebounds. He had 23 and 10 in Kansas' win over No. 24 Kentucky. I have him third because Coleman and Holt have been more efficient, and Stokes still has to clean up his turnovers and free throws. This is a close call at the top.",
# Tier A
'Ivan Kharchenkov': "Kharchenkov came to Arizona as a defender. Now he's a 20-point scorer on a ranked team who also passes and rebounds at 6-7, and he still guards multiple positions. He had 38 and 10 against UCLA. A sprained right foot has kept him out of the last two games. His three-point volume is still low, so I want to see the shot hold up once he's back.",
'Motiejus Krivas': "Krivas is the safest big on the board. He's 7-2, he rebounds, he finishes almost everything and he anchors one of the best defenses in the country. He also has a good free-throw stroke for a center his size. He's a senior who can't switch onto guards, so his ceiling is a starting center in a drop scheme. His production is too good to rank him any lower.",
'Alijah Arenas': "Arenas has the size, handle and shot creation NBA teams want in a scoring guard. He's had to come back from a car accident and a torn meniscus. This season he's been efficient, and he scored a career-high 30 against Wichita State. He doesn't create much for others yet, and his shot selection was a problem last year. The outlets have him between 5th and 24th. I'm betting on the version we're seeing now.",
'Jason Crowe Jr.': "Crowe set California's all-time high school scoring record, and he's still one of the youngest players in the class. He creates his own shot, shoots it on volume and makes his free throws. Missouri runs its offense through him on a team that dropped four straight to ranked opponents, so a lot of his looks are tough ones. Turnovers and his passing decide whether he's a top-five pick or a mid-lottery pick.",
'Bruce Branch III': "Branch has top-three tools. He's 6-7 with a 7-1 wingspan, he blocks shots from the wing and he's one of the youngest players in the class. The production hasn't matched the tools. His three hasn't fallen, and his free-throw shooting is a real worry for a player projected as a shooter. He also floats through stretches of games. He's at No. 8 because the upside is still there.",
'Jordan Smith Jr.': "Smith is my biggest fade compared to the outlets, who have him between 3rd and 6th. He's strong and explosive for his size, he has a long wingspan and he gets steals. A 6-2 guard has to score efficiently to stay near the top, though, and he's barely taking threes. His turnovers are also too high for his assist numbers. If the pull-up jumper comes, he moves back up.",
# Tier B
'Luigi Suigo': "Suigo measured 7-3 barefoot at 289 pounds. He's an elite offensive rebounder, he finishes at the rim and he made 18 threes as a pro last season. Mobility in space is the question against modern NBA offenses, and his free throws need work. If the three keeps coming, he's a lottery pick.",
'Stefan Joksimovic': "Joksimovic is a 6-7 playmaker with point guard vision, and he's playing EuroLeague minutes at 18. He was MVP of the U18 EuroBasket and of Eurocamp. The outlets have him between 3rd and 9th. I have him lower because the shot hasn't come yet, from three or at the line. Slumps like that are normal for a teenager in the EuroLeague. I want more nights where he scores efficiently before I move him into my top 10.",
'Braylon Mullins': "Mullins is one of the best shooters in the class. He takes a lot of threes, moves well without the ball and can get hot in a hurry, like he did in the NCAA Tournament last spring. He hasn't finished well inside this season, and he doesn't rebound or create much. Elite shooting on volume still gets drafted early.",
'Colben Landrew': "Landrew already has an NBA body. He finishes through contact, has pro-level footwork and rebounds well for a wing. The jumper is the problem. His three hasn't fallen, and his handle is mostly straight-line, so there isn't much of a pull-up game yet. He fits a role on any team. The shot decides whether that role is worth a lottery pick.",
'Amari Allen': "Allen is the best decision-maker among the wings. He makes plays without turning it over, he's shooting it well from three and he had a triple-double against Arkansas State. He posted a 42.5-inch max vertical at the 2026 combine, so the athleticism is there. The next step is creating his own shot against length.",
# Tier C
'Andrej Stojakovic': "Stojakovic scored 46 at Duke on Nov 17, the most ever by a visiting player at Cameron Indoor. He scores at all three levels and gets to the line. He's also almost 23 on draft night, he's on his third school and his three hasn't been consistent. He carried Illinois while Mirkovic was out. Now he has to stay efficient with the touches split.",
'Tim Ibukunoluwa': "Ibukunoluwa is a 6-8 freshman from Perth, Australia, putting up huge scoring and rebounding numbers at Siena. He scores inside and out and finishes everything around the rim. His career high is 34 points with 15 rebounds against Bucknell. The schedule is the catch, and Sam Vecenie is more skeptical than Draft Twitter. I'm still betting on a freshman who produces like this anywhere.",
'Brandon McCoy': "McCoy tore his right ACL in a summer exhibition and will miss the season. He was a top-10 recruit with elite athleticism and real defensive tools. He won't play a college game before the draft, and his jumper was a question even before the injury. I think he's more likely a 2028 prospect. His talent keeps him in my first round.",
'Thomas Haugh': "Haugh could play in an NBA rotation right now. He's athletic and tough, he rarely turns it over and he's shooting it well from three after making 32.6% last season. He'll be 24 on draft night, and he isn't a creator. That caps his upside, so he sits behind the younger players with bigger ceilings.",
'Billy Richmond III': "Richmond made the SEC All-Defensive team last season, and his defense alone gets him drafted. He's an elite athlete, and he's been very efficient this year. His hot start from three is a small sample, and shooting has always been his question. If the shot is real, he moves up.",
'Tounde Yessoufou': "Yessoufou is a powerful athlete with a 6-10 wingspan who rebounds like a forward. His ball skills have improved. His hot shooting start has cooled, and he doesn't pass much. The outlets have him between 13th and 37th. I trust the strength and athleticism enough to keep him in my first round.",
'David Mirkovic': "Mirkovic averaged 13 and 8 for a Final Four team last season. Then he had foot surgery over the summer and an emergency appendectomy right before the opener. He made his season debut against UConn on Dec 4, and Illinois has eased his minutes since. He's a big forward who shoots, dribbles and passes. Athleticism and lateral quickness are the questions. I'm ranking him mostly on last season.",
'Daniel Jacobsen': "Jacobsen is a 7-3 center with real touch, footwork and passing. An injury cut his freshman year short, so he's still light on college minutes. This season he's been very efficient, and he makes his free throws. The outlets average out around 50th. I think they'll catch up.",
'Hugo Yimga-Moukouri': "Hugo is a strong, explosive forward who has been scoring against grown men in France since he was 17. He shot 40.5% from three in the Betclic ELITE last season, and he has already debuted for the French senior team. He barely passes, and he doesn't create much yet. I'm betting on an athlete who already produces against pros at 18.",
'Caleb Gaskins': "Gaskins is long, explosive and strong, and he's still 18. He's shooting it well from three in limited minutes for a rebuilding Miami team. HoopObsession is the highest outlet on him at 11th. I'm betting on the youth and the tools, but the rest of his efficiency has to show up by February.",
'Michael Ruzic': "Ruzic is a 7-0 freshman from Zadar, Croatia, who comes off LSU's bench. He scores, rebounds and blocks shots in his minutes, he's been extremely efficient and he's even made some threes. The question is whether he holds up for starter minutes against SEC size.",
'Matas Vokietaitis': "Vokietaitis is a productive 7-footer who scores inside and rebounds. He went 9 for 9 in the opener and had 26 and 9 against Grambling. CBS has him 18th and Tankathon has him 50th. Mobility decides who's right, and traditional centers tend to go later than their numbers say.",
'Ethan Brown': "Brown was a three-star recruit from Rolla, Mo., ranked 197th in his class by On3. He won a starting job on a top-10 Illinois team, and he's shooting it at an elite rate. He moves the ball and rebounds well for a guard. A lot of his scoring came in blowouts, so he has to keep it up against Big Ten defenses. Sam Vecenie has him 21st, and the TPM consensus has him 91st. I think the production is real.",
'Davion Thompson': "Thompson reclassified from the 2027 class to join Calipari a year early, and he's already a real point guard. He runs the offense, finds teammates and has shot it well from three. His size caps how high he goes. A 6-2 guard who doesn't live at the rim has to prove he can hold up against NBA guards.",
'Matt Able': "Able is a shooter with good size for a guard. ESPN had him 16th in September and has him 70th now. I'm much closer to the first number. His shooting and size get him drafted. He needs a bigger on-ball role to show he's more than a spot-up player.",
'Brady Koehler': "Koehler is a 6-10 big who blocks shots and makes threes on real volume. Bigs who space the floor and protect the rim are rare, and that's why I moved him into my top 30. The questions are his strength inside and whether he can guard bigger centers.",
'Malachi Moreno': "Moreno is young, efficient and a good passer for a 7-footer. He had 31 points and 13 rebounds against North Carolina. He also has one three-point attempt all season, he shoots in the low 70s at the line and he posted a 25.5-inch standing vertical at the combine. I want spacing from my centers. That's why he's at the end of Tier C.",
# Tier D
'Toni Bryant': "Bryant is a 6-10 freshman starter who blocks shots and finishes almost everything around the rim. He's made some threes, too. His rebounding numbers are low for his size, and that keeps him out of Tier C.",
'Christian Collins': "Collins was a top-five recruit. A foot injury cost him the start of the season, so we've only seen a small sample, but the shot has looked good. He's a wiry forward with a motor, defensive versatility and three-level flashes, and he averaged 26.1 points as a high school senior. At 200 pounds he has to get stronger, and he may not be one-and-done.",
'Asim Djulovic': "Djulovic is a 6-8 freshman from Serbia who starts for Butler and is shooting it great from three in the Big East. Sam Vecenie has him 89th. I'm much higher because big shooters this young are hard to find. He has to prove he can defend in space well enough to stay on the floor.",
'Stefan Vaaks': "Vaaks has size, shooting and playmaking, and he had strong World Cup qualifier games for Estonia. He's playing in a crowded Illinois backcourt and scoring efficiently in his minutes. His shot has been streaky, but his skill at 6-7 fits the NBA.",
'Jordan Scott': "Scott is a 3-and-D wing at Michigan State. He had six blocks and two steals in the Champions Classic win over Duke. He's a rangy help defender who also spaces the floor and attacks closeouts. Right now he finishes plays more than he creates them, so the jumper has to hold up.",
'Pryce Sandfort': "Sandfort is one of the best shooters in college basketball, and he has NBA wing size. He takes a lot of threes and makes them. NBA teams always need shooting. His age and defense keep him out of my first round.",
'Tyler Tanner': "Tanner is one of the faces of college basketball. His quickness and handle create an advantage on almost every trip, and his production is All-American level. At 6-0 and 181 pounds, his size is what holds him down. His three also started cold this season.",
'Najai Hines': "Hines is a physical post scorer and shot-blocker who was elite on the offensive glass as a freshman. He's been very efficient this season. ESPN left him off its September top 60 and now has him 42nd. Teams will want to see his conditioning and how he moves on the perimeter.",
'Jeremy Fears Jr.': "Fears led the country in assists last season and made AP second-team All-American. He had 18 points, 11 assists and 7 rebounds in the win over Duke, and he's one of the best point guards in college. My translation check still applies: big assist numbers from a 6-2 guard who isn't explosive don't always carry to the NBA. That's why he's at the end of Tier D.",
# Tier F
'Mercy Miller': "A 6-4 scorer who made a real jump as a junior and is shooting it well from three. Bleacher Report has him 22nd. Juniors who make this kind of jump get first-round looks.",
'Adonis Ratliff': "A 6-11 freshman starter who blocks shots and has made threes. Shooting plus shot blocking at his size is the archetype teams want. He plays limited minutes, and Vecenie wants to see him against better teams.",
'Miles Sadler': "A Canadian lead guard and one of the best scorers on the board. He creates advantages and sets the table, and Bleacher Report called him the top primary ball-handler in the class in September. His size and three-point efficiency keep him here.",
'William Berg': "A 7-2 senior who scores and rebounds at a high level and has made some threes. He doesn't pass much, and mobility on defense is the question. I'm well above the outlets on him.",
'Silas Demary Jr.': "A 6-5 point guard who scores and runs UConn's offense. Big guards who defend get second-round looks. The three is still shaky, and that decides where he goes.",
'Patrick Ngongba II': "Ngongba has rim-protecting length, passing touch and early signs of range. He suffered a high ankle sprain against Campbell on Dec 15 and has missed the last two games. Health is the issue, and he has to stay on the floor for a full season. The outlets have him around 11th. I'm much lower.",
'Austin Goosby': "The outlets have Goosby in the 20s. He's 6-5 with a 6-9 wingspan and can play on or off the ball. I need to see the efficiency before I buy that ranking.",
'Braden Frager': "One of the most efficient scorers in the Big Ten, and he shoots it well from three on volume. He was Big Ten Sixth Man of the Year as a redshirt freshman. Defense and rebounding are the questions. He's one of my biggest gaps above the outlets.",
'Maximo Adams': "A 6-7 wing who rebounds well and is shooting it well from three. ESPN has him 36th. His efficiency inside the arc needs to come up.",
'Obinna Ekezie Jr.': "Ekezie reclassified and joined Louisville a year early. He's a 7-2 weak-side rim protector who has already made some threes, and he had 20 and 13 against Morehead State. He's playing limited minutes behind Bidunga. I'm betting on the tools.",
'Cameron Williams': "Williams has lottery tools. He runs the floor, faces up, can defend a lot of positions and has an improved jumper. He's playing limited minutes on a loaded Duke roster, so we haven't seen much yet. This one is a bet on the tools.",
'Trey McKenney': "A power guard who scores in bunches and plays big minutes for Michigan. He's streaky from three, and his playmaking decisions need work. He needs more than scoring bursts to get into the first round.",
'Mason Falslev': "One of the most productive guards in the country. He scores, rebounds and passes at a high level. He's 6-3, and the three hasn't fallen. Productive four-year guards get summer league looks.",
'Rueben Chinyelu': "A rim-protecting enforcer with a 7-7 wingspan who rebounds and plays with force. Every outlet caps him as a rotation big because he doesn't create on offense, and his age caps the upside.",
'Alex Condon': "A skilled big with real feel who passes and handles. His feel and passing are bankable. He's a senior, and his athleticism points to a role-player ceiling.",
'Milan Momcilovic': "One of the best shooters on the board. He takes a lot of threes and makes them. Defense and athleticism decide whether he's a first-round specialist or a second-rounder.",
'Anthony Thompson': "Thompson has a 7-3 wingspan and came to Ohio State billed as a shooter. The three hasn't fallen yet, and he's playing limited minutes. His tools are lottery level. His production isn't there yet.",
'Joseph Tugler': "Tugler's defense is first-round level. He blocks shots and guards multiple spots for Houston. His offense is second-round level at best, and that's the whole question.",
'Jake Hall': "One of the top scorers in the country as a sophomore. Size and defense are the questions for a 6-4 scorer, but sophomores who score like this get looked at.",
'Davis Fogle': "Fogle has the athleticism and passing feel of a first-round wing. His three has been cold in his first year as a primary option at Gonzaga, and his frame needs time.",
'Shelton Henderson': "A big, strong wing with special tools who scores and rebounds. He's still figuring out his game. The shot isn't there yet, and that keeps him in the 60s.",
'Tomislav Ivisic': "A skilled Croatian 7-footer in his fifth college season and the twin brother of Zvonimir. He shoots on volume and passes well for his size. If he can't guard pick-and-rolls in the NBA, he's a two-way contract player.",
'Babatunde Oladotun': "A smooth 6-10 wing with deep range who makes the game look easy. His upside is top 10. He's very thin and playing limited minutes, and his production is nowhere near that ceiling yet.",
'Nasir Meyer': "Meyer is a 6-7 sophomore who scores, rebounds and makes plays for teammates. Few wings his age fill the box score like this, so I moved him up into the 60s this week. The three-point shot decides how much higher he goes.",
'Isaiah Johnson': "A Colorado transfer who went from three-star recruit to All-Big 12 honorable mention as a freshman. He's a shot-maker who can also run the point. Defense and efficiency inside the arc are the questions.",
'Dash Daniels': "Dyson Daniels' younger brother is in his second NBL Next Stars season, now with South East Melbourne. Like Dyson, he's a high-level defender, and he was named the best defender at Eurocamp this summer. His creation and shooting are still question marks.",
'Dylan Mingo': "A quick, wiry combo guard with scoring and playmaking instincts. His size and defensive tools are top-20 caliber. The shot is the question, and it's been cold so far.",
'Paulius Murauskas': "One of the biggest scorers in the country, and he plays heavy minutes. He rebounds and passes, too. The three hasn't fallen. Production this big makes him a second-round name.",
'Christian Gibson': "A former four-star recruit who was committed to UCF. He's a big, efficient scorer who's shooting it well from three. He needs another year, likely at a bigger program, and his free throws need work.",
'Collin Chandler': "Chandler was one of the best shooters in the country before he broke his left wrist. He had surgery on Dec 9, and the timeline is four to six weeks. When he's back, the question is whether he can do more than shoot.",
'Jalen Haynes': "One of the most efficient high-volume scorers in the country. He creates, shoots it great from three and scored 34 at Little Rock on Dec 12. KJ Scouting flagged his athleticism. I expect him at a bigger school next season.",
'Paul McNeil': "A shooting specialist having a big year. He takes and makes a lot of threes. The rest of his game is thin, and that's what he has to add.",
'Ivan Juric': "A 7-0 sophomore from Zagreb who is an efficient scorer and an elite rebounder as Penn State's starting center. He's made some threes. Mobility in ball screens against Big Ten guards is the question.",
'John Mobley Jr.': "A big scorer who also runs Ohio State's offense, and he's shooting it at a high level from three. Size and defense hold him back.",
'J.P. Estrella': "An efficient senior big who scores, rebounds and has made some threes. Rim protection is the question for a center.",
'Pavle Backo': "A skilled lefty big with touch and a real three-ball, producing for Mega in the ABA League. He was No. 25 on my 2026 board. He's slow on defense, and that caps him.",
'Marcus Johnson': "Ohio's Mr. Basketball and an ESPN top-20 recruit. He's scoring efficiently right away in the SEC and shooting it well from three. At 6-2, he needs more playmaking to stand out.",
'Lincoln Williams': "Illinois' top in-state recruit and Kankakee's all-time leading scorer. He's long, athletic and very efficient in a bench role on a deep team. At 180 pounds he needs strength and a bigger role.",
'Jon Mekonnen': "Mekonnen barely played at Colorado State last season. Now he's a 6-8 starter shooting it well everywhere in the Summit League. He has to do it against better competition, and he rarely passes.",
'Aiden Sherrell': "A 7-0 starter who blocks shots and has started stepping out and making threes. A center who spaces the floor and protects the rim is what I value most in a big. The three has to hold.",
'Arafan Diane': "An enormous frame with passing flashes. He's playing limited minutes for Kelvin Sampson, and his defensive discipline has to earn him more. The size and skill are there.",
'Mantas Juzenas': "A 6-6 scorer who rebounds and shoots it on volume in big minutes for Saint Mary's. NBA Draft Room lists him as a 2029 prospect. Creating against athletes is the question.",
'JT Toppin': "Toppin was an All-American big with huge production last season. He tore his ACL, and Texas Tech coach Grant McCasland said this week the return has probably moved back into conference play. His age and the missing jumper cap him even when healthy.",
'Aden Holloway': "One of the best shooters in college basketball, and he takes a lot of them. Elite shooting travels, even for a small guard. The question is whether a 6-1 shooter can guard NBA guards.",
'Cheickh Niang': "An explosive leaper who covers ground fast, playing Serie A and EuroCup minutes for Trento. He's young and athletic, with a real shot. His handle and jumper still need work.",
'Larry Johnson': "One of the top scorers in the country. Draft Twitter keeps pushing him, and NBA Draft Room has him as a 2028 prospect. The three-point shot is the question.",
'Jasiah Jervis': "A 6-4 freshman who scores off Michigan State's bench and makes his threes. I'm well above the outlets on him. His scoring inside the arc needs to come along.",
'Sayon Keita': "A pogo-stick big who catches lobs, blocks shots and rebounds. His tools are lottery level. At 205 pounds, his strength and polish are a year or two away.",
'PJ Haggerty': "One of the best pure scorers in college basketball. He has led his team in scoring at every stop. He has to show the scoring translates to a smaller role.",
'Baye Ndongo': "A productive scorer and rebounder. Bleacher Report had him 54th, and Jamie Shaw calls him one of the most impactful transfers in the country. Range and free throws are what's missing.",
'Klark Reithauser': "A 6-8 shooting wing who can handle and run some offense, and he made the NextGen EuroLeague All-Star Five. He hurt his thigh in a preseason game in September and hasn't played since. He needs a real role in the second half of the season.",
'Lucas Toukam': "A 6-8 freshman from Cameroon who scores and rebounds efficiently at 19. The jumper and more strength at 205 pounds come next.",
'Miikka Muurinen': "A 7-footer with explosive finishes and a stretch-big skill set. His archetype is coveted. The three has been cold, and his production hasn't matched the profile yet.",
'Joe Philon III': "A long 3-and-D freshman from Montverde who comes off UCLA's bench. He jumps passing lanes and has hit his threes so far. He said himself the jumper has to get more consistent, and his free throws agree.",
'Darius Ratliff': "A 7-0 freshman bench big who blocks shots and has made some threes. FanSided had him 41st. Strength and rebounding come next.",
'Keyshawn Hall': "A 6-6, 235-pound fifth-year forward who scores at every level, and he had 40 against Alabama on Dec 12. He went undrafted in June and played Summer League for Miami. At 23, he has to show he can guard and fit next to better players.",
'Gavin Placide': "A 6-11 freshman starter who scores, rebounds and creates turnovers. He needs a jumper and more strength on a 225-pound frame.",
'JJ Andrews': "The 2025 Nike EYBL MVP and a two-time Peach Jam champion. He's a physical inside-out scorer, but his minutes at Arkansas have been limited, and his early numbers don't support where some outlets have him.",
'Sam Lewis': "A 6-7 wing who scores and shoots it from three. Bleacher Report has him 44th. Wings with size who shoot stay on boards. Turnovers are the issue.",
'Tyler Tejada': "A 6-9 scoring forward who shoots it from three and at the line. Shooting at that size always has a market. He has to prove he can guard NBA forwards in space.",
'Rodney Rice': "A big guard who can score and run an offense. He shoots on volume and makes his free throws. Efficiency inside the arc and turnovers are the questions.",
'Roman Domon': "A forward-sized ball handler who creates at all three levels and scores in bunches. His three hasn't fallen this season. Maturity and mid-major competition are the other questions.",
'Josiah Lake II': "A lead guard who scores and creates, and he's been very efficient. FanSided had him 80th. Size at the point is the issue.",
'Trevin Jirak': "A skilled 6-11 big who passes and makes threes. FanSided had him 29th. Rebounding for a big his size is the question.",
'Mohammad Habhab': "A 6-10 sophomore who scores, rebounds, passes and blocks shots. Keep It Simple Scouting is higher on him than any other board in the TPM consensus. Strength and level of competition are the questions.",
'Abdou Toure': "A high-flying wing with a long wingspan who cuts well and takes defense seriously. If the jumper pops, he's a one-and-done prospect. Right now the production is too thin for a first-round grade.",
'Cameron Houindo': "A wildly athletic forward with strength and elite bounce who is a constant threat at the rim. He's playing limited minutes, and he made zero threes last season, so he's still raw.",
'Blue Cain': "A senior scorer who rebounds and makes plays, and he's shooting it well from three. Sam Vecenie has him 97th. Shot creation is the question.",
'Cruz Davis': "Texas Tech's point guard scores and runs the offense in big minutes. Bleacher Report has him 47th. The three is shaky, and scoring efficiency at his size is the question.",
'Jakub Szumert': "A 6-8 Polish forward who was already a rotation player in Poland's top league at 20, with real playoff minutes. His age keeps him lower. He has to show he can guard wings and space the floor as a four.",
'Jayden Ross': "A longtime UConn reserve who stepped into the starting lineup and is shooting it well from three. He's a 3-and-D senior who doesn't create much.",
'Braeden Shrewsberry': "A volume shooter who has made threes at a high rate on a lot of attempts. Elite shooting gets a look, even for a senior. He has to defend and make plays enough to stay on the floor.",
'Dante Allen': "A strong guard who scores, rebounds and makes plays. Sam Vecenie has him 70th. He needs more three-point volume.",
'Dame Sarr': "A long, versatile defender who guards up and down the lineup. His defense is a sure thing. His shooting decides whether he's a first-rounder, and it's been cold this season.",
'Neoklis Avdalas': "A big playmaking wing with real feel. He broke his wrist in mid-November and hasn't played since. When he's back, separation and finishing are the questions, and his low steal and block rates point to athletic limits.",
'Dedan Thomas Jr.': "A lead guard who scores and creates for Houston. Sam Vecenie has him 63rd. Size and shooting volume are the questions.",
'Pharrel Payne': "A productive, efficient scorer and rebounder around the basket. He has no range outside the paint yet, and that's what he needs.",
'Dior Johnson': "One of the top scorers in the country, with real shooting from three and at the line. He's older than most prospects, so he has to show he can guard and run an NBA offense.",
'Somto Cyril': "An athletic rim protector who blocks shots at a high rate in his minutes. Bigs with this block rate get drafted. Foul trouble keeps him off the floor.",
'Kashie Natt': "A 6-3 guard who scores, rebounds like a forward and makes plays. FanSided had him 58th. Shooting consistency at his size is the question.",
'Tyrin Jones': "A long, rangy 6-10 defender who blocks shots and gets steals. You can't teach those tools. At 200 pounds he has to fill out, and he needs a jumper to play the four.",
'Flory Bidunga': "A rim-runner and shot-blocker who worked out for Atlanta and Milwaukee last spring. His athleticism and defense are real. At 6-9 he's undersized for a center who doesn't shoot.",
'Thijs De Ridder': "A 6-9 sophomore from Antwerp who scores, rebounds, gets steals and hits threes in the ACC. The question is whether he can guard wings.",
'Alvaro Folgueiras': "A stretch four who transferred from Iowa after an Elite Eight run. He has the skill and the shot. His athleticism keeps him in the second round.",
'Kayden Mingo': "A scoring point guard. FanSided had him 48th. Size and finishing hold him back.",
'Christian Gurdak': "A productive Big Ten big with size who scores and rebounds. Defense in space and range are the questions.",
'Marcis Ponder': "A 7-0, 285-pound freshman who rebounds, finishes and already plays real minutes. He has to move his feet in space and stretch out his game over time.",
'Chandler Bing': "An efficient 6-6 wing scorer who's shooting it well from three. FanSided had him 77th. He needs a bigger role.",
'Tristan Reed': "A 6-10, 250-pound freshman center who rebounds and blocks shots in his minutes. He has to add touch and some passing to be more than a backup.",
'Brandon Benjamin': "He rebounds and blocks shots at a very high rate and finishes almost everything. At 6-8, he has to guard bigger centers or stretch out to the four.",
'Moustapha Thiam': "A 7-1 shot-blocker with floor-spacing flashes. His production has been inconsistent, and he's missed some games. Consistency and strength are the questions.",
'Quinn Ellis': "A big point guard who creates for others and rebounds well. FanSided had him 75th. He needs any kind of three-point shot.",
'Sebastian Rancik': "A 6-9 scorer who can hit threes and gets to the line a lot. Bleacher Report has him 33rd. Defense and foot speed against NBA forwards are the questions.",
'KJ Lewis': "A tough defender who rebounds well for a guard, on his third school after Arizona and Georgetown. He has to become a reliable shooter to stick.",
'Qayden Samuels': "A strong, 225-pound freshman wing who gets to the line. He has to make threes to play on the wing in the NBA.",
'Magoon Gwath': "A 7-0 senior shot-blocker off the bench who has made some threes. FanSided had him 94th. Strength and staying on the floor are the questions.",
'Tre Singleton': "An efficient 6-8 wing scorer who rebounds. ESPN had him 83rd in November. He needs to take more threes.",
'Robert Wright III': "A scoring point guard who runs BYU's offense. FanSided had him 56th. Size, defense and the three are the questions.",
'Mouhamed Sylla': "An efficient finisher who blocks shots. He has to rebound better and hold position against bigger centers.",
'Kellen Thames': "A fifth-year slasher who finishes at a very high rate and rebounds well for a wing. He barely shoots threes, so he has to show he can space the floor.",
'Trent Egbiremolen': "Ibukunoluwa's freshman teammate at Siena. He scores, rebounds and gets to the line, and Sam Vecenie singled out Siena's guards. The three-point shot is the question.",
'Xavier Edmonds': "The top-ranked JUCO player before he got to TCU. He scores, rebounds and blocks shots. He made 43.6% from three last season on low volume, and that shot has to come back.",
'Blake Harper': "A strong 6-7 scorer who gets to the line a ton and scores efficiently. He has to show it holds up against better teams.",
'Cayden Boozer': "Cameron Boozer's twin brother and, per CBS, the best pure facilitator on Duke's roster. He's a smart role player. His scoring keeps him low, and a bench role caps his case.",
'Jaylen Petty': "A shooter who scores in a big role at UCLA. At 6-1 and 175 pounds, he has to prove he can defend.",
'Massamba Diop': "A 7-1 big who moves like an NBA center and has upside to grow into. He's older for his class and still raw on offense.",
'Donovan Dent': "One of the best passers in the country, and he gets steals. He has to make threes and free throws for the passing to translate.",
'Miles Rubin': "A rotation big who blocks shots at a high rate. Sam Vecenie has him 86th. Free throws and offense are the questions.",
'Bastien Grasshoff': "A 6-6 French combo guard playing real rotation minutes for Le Mans in the Betclic ELITE and EuroCup. He passes and shoots it. Strength and creation against pros come next.",
'Tae Simmons': "A strong, 235-pound forward who scores efficiently inside and gets a lot of steals. He barely shoots threes, so he has to add range.",
'Ben Hammond': "A 5-11 guard who scores, shoots it well and gets a lot of steals. At his size he has to be elite at something to stick.",
'Rakim Chaney': "A productive mid-major guard from Rockford, Ill., who scored 35 at Purdue. The jumper and his size as a scorer are the questions.",
'Trent Perry': "A guard who scores and creates for others, and he's shooting it well from three. Sam Vecenie has him 85th.",
'Alex Wilkins': "A 6-6 starter at Kentucky who can shoot and handle. At 170 pounds, he has to add weight to hold up on both ends.",
'Miles Byrd': "His defensive profile is rare. He blocks shots and gets steals like few guards in the country. His shooting has gone backward, and that's the whole question.",
'Nik Khamenia': "A Duke transfer who started for UConn and played well early. He had foot surgery after the Wagner game on Nov 9, with a six-to-eight-week timeline. It's a small sample, but a good one.",
'Juke Harris': "A big scorer at Wake Forest last season. His first year at Tennessee has been rough, especially from three. Last year was real, and winning at Tennessee would help.",
'Darren Harris': "A scorer who shoots it from three on volume. Sam Vecenie has him 91st. Creating his own shot is the question.",
'Bryson Lucas': "A Division II star at Cal U who is producing right away in Division I, especially on defense. He scores, gets steals and blocks shots. The three is the question.",
"Jermaine O'Neal Jr.": "The son of the former NBA All-Star, and he's been an efficient scorer in a short sample. He's played eight games, and at 185 pounds he needs to add weight.",
'Anthony Robinson II': "A guard who scores and makes plays. FanSided had him 91st. The three-point shot is the question.",
'Dillan Shaw': "A 6-7 wing who rebounds like a big and plays heavy minutes. ESPN had him 77th in November. Scoring efficiency is the question.",
'Amare Bynum': "Ohio State's frontcourt engine early in the season, and he's productive and efficient. The question is his position, and whether his game holds up against Big Ten size.",
'Sebastian Wilkins': "A bench forward on a loaded Duke roster who plays hard, gets to the line and gets some steals. He needs a real outside shot.",
'John Blackwell': "He came to Duke from Wisconsin, where he averaged 19.1 points and shot 38.9% from three. His scoring track record is real. His start at Duke has been a red flag.",
'Jalen Brown': "A 6-4 combo guard who reclassified and joined Wisconsin in the middle of the season. He's a four-star recruit and the program's highest-rated recruit in years. He's played one game. The next two months decide whether he's in this class or the next one.",
'Jaxon Richardson': "An ESPN top-25 freshman wing with real athleticism who is playing limited minutes. Defense and cutting carry him until the jumper comes, and it's far away.",
'Coen Carr': "An elite athlete off Michigan State's bench who has hit some threes. Tankathon has him 55th. He needs a reliable jump shot.",
'Braden Huff': "A productive post scorer. ESPN had him 92nd in November. The question is whether he can guard in space.",
'Elliot Cadeau': "A lead guard who creates for others. ESPN had him 85th in November. Shooting efficiency and turnovers are the questions.",
'Nolan Winter': "An efficient big with the best career 2-point percentage in the Big Ten since 1992-93. The three has been cold this season, and he needs it to play the four.",
'Jake West': "A sophomore point guard who runs Northwestern's offense and scores in big minutes. He has to score more efficiently and hold up on the ball.",
'Marc-Owen Fodzo Dada': "A French guard who starts for ASVEL in the EuroLeague at 20. Young guards who start in the EuroLeague get drafted. RealGM lists him at 5-10, and that's the problem.",
'Eric Reibe': "A 7-1 center from Germany who played in the national title game for UConn as a freshman. He was ESPN's No. 2 center in the 2025 class. He had foot surgery in the offseason and hasn't played this season.",
'Money Williams': "A senior who scores, rebounds and makes plays in big minutes. Sam Vecenie has him 74th. Efficiency is the question.",
'Amani Hansberry': "A 6-8 forward who scores, rebounds and passes. TPM's consensus has him 92nd. Free throws are the question.",
'Darius Bivins': "A freshman lead guard who scores and creates. FanSided had him 79th. Size is the question.",
'Thomas Dowd': "A glue forward who rebounds and has made threes. Sam Vecenie has him 96th. Scoring volume is the question.",
'Roko Prkacin': "A 6-8 freshman from Zagreb who starts at Penn State. He scores and rebounds, with size and feel. He has to space the floor as a forward.",
'Adam Atamna': "A young guard with a real pro resume who plays in the BBL and EuroCup for Ulm. His three has to get more consistent. He's a watch-list name for now.",
'Chase Foster': "A scoring freshman forward who rebounds on a winning Pitt team. Sam Vecenie has him 54th. He rarely passes, and efficiency is the question.",
'Jaden Toombs': "An efficient big who scores and rebounds. ESPN had him 73rd in November. Free throws and range are the questions.",
'Dellquan Warren': "One of the best passers and on-ball defenders in mid-major basketball, and he gets a lot of steals. He has to score more. His shooting is poor everywhere.",
'Chance Mallory': "A small guard who scores, creates and shoots it well from three. TPM's consensus has him 85th. Size at 5-10 is the question.",
'Zayden High': "An efficient big who scores and rebounds after transferring from UNC. Jamie Shaw flagged his hot start. Turnovers and range are the questions.",
'Johann Grünloh': "A German 7-footer who started 36 games as a freshman. He protects the rim and can pass. He was billed as a floor-spacing big, and the three hasn't fallen.",
'Aiden Derkack': "A freshman starter at Dayton who scores, rebounds and makes plays. Wings who rebound and pass as freshmen tend to translate. The three is the question.",
'David Punch': "An efficient forward who rebounds and blocks some shots. ESPN had him 61st in November. Shooting is the question.",
'Bryson Howard': "The Texas Gatorade Player of the Year, billed as a shooter. He's started cold in limited minutes on a loaded Duke roster, and Bleacher Report sees him as more of a 2028 prospect.",
'Jalen Shelley': "A forward who scores, rebounds and spaces the floor. Owen Jury likes his development curve. Free throws are the question.",
'Nolan Minessale': "He was the main scorer at St. Thomas, and the efficiency has carried over to Marquette. He had 19 on 7-of-10 shooting against Mississippi State on Dec 12. KJ Scouting calls him one of the most underrated players in college.",
'Swann Penda': "A long French forward born in 2008 and the younger brother of Magic forward Noah Penda. He plays for Guillaume Vizade, who also coached his brother. At 175 pounds he has to earn minutes against pros.",
'Zvonimir Ivisic': "A 7-2 backup big who blocks shots and can step out. He plays limited minutes behind his twin brother, Tomislav.",
'Bryson Tiller': "A scorer and rebounder who blocks shots and takes threes. ESPN had him 78th in November. Consistency as a shooter is the question.",
'DeWayne Brown II': "A double-double forward for Tennessee. FanSided had him 88th. Size and range are the questions.",
'Nigel James': "Last season's production gets him on the board. He has a powerful frame and passes well. His start this season has been bad, and his three is average at best.",
'Killyan Toure': "A special on-ball defender. He had shoulder surgery and is out until January. His defense gets him drafted, and he'll have half a season to show his offense.",
'Julius Price': "A freshman scorer in big minutes at Stanford. KJ Scouting calls him one of the most underrated prospects in the class. Defense and size are the questions.",
'Pace Prosser': "A lead guard who scores, rebounds and creates. Sam Vecenie calls him the guy who stirs the drink at Siena. Size and athleticism are the questions.",
'Anthony Felesi': "An athletic freshman wing who rebounds and blocks shots. TPM's consensus has him 100th. Shooting is the question.",
'Kanon Catchings': "A 6-9 wing scorer. FanSided had him 99th. Efficiency is the question.",
'Deron Rippey Jr.': "An explosive lead guard with defensive energy. He was a McDonald's All-American and a Hoop Summit pick. Duke's backcourt is loaded, so his minutes have been limited.",
'Taylen Kinney': "A pass-first freshman point guard. TPM's consensus has him 77th on recruiting pedigree. His shooting from the field is the question.",
'Jalen Haralson': "A rotation wing at Tennessee. ESPN had him 84th in November. He hasn't attempted a three yet.",
'Jacob Cofie': "A frontcourt athlete who blocks shots. His production has gone backward, and he needs a role.",
'Kam Taylor': "He led the Big South in scoring at UNC Asheville. He scores and rarely turns it over. His three has been shaky, but his free-throw shooting says it can come.",
'Tahaad Pettiford': "An explosive scorer off Auburn's bench. ESPN had him 86th in November. Size and shooting efficiency are the questions.",
'Mouhamed Faye': "A Senegalese big who starts for Paris in the EuroLeague. He finishes almost everything and blocks shots. Free throws and range are the questions.",
'Karter Knox': "A wing with size and athleticism. Tankathon had him 61st. The shot isn't there yet.",
'Cole Cloer': "A former top-30 recruit who redshirted at NC State and transferred to Alabama. I'm betting on his shooting reputation. The results haven't shown it yet.",
}

# Stat lines that don't come from the college box scores
SPECIAL = {
    'Stefan Joksimovic': "Through Dec 10 (Basketball-Reference), EuroLeague and ACB: 6.4 points, 1.9 rebounds and 1.7 assists in 14.6 minutes, 30.0% from three on 60 attempts (25 games).",
    'Hugo Yimga-Moukouri': "Through Dec 9 (RealGM), all competitions: 10.9 points and 5.0 rebounds in 22.4 minutes, 33.3% from three (17 games).",
    'Brandon McCoy': "Out for the season with a torn ACL.",
    'Dash Daniels': "Through Dec 5 (RealGM), NBL: 12.3 pts, 5.1 reb, 2.6 ast, 34.1% from three in 19 games.",
    'Pavle Backo': "Through Dec 9 (RealGM), ABA League: 13.3 pts, 3.8 reb, 43.5% from three in 9 games.",
    'JT Toppin': "Has not played this season.",
    'Cheickh Niang': "Through Dec 9 (RealGM), Serie A and EuroCup: 7.8 pts, 2.6 reb, 31.4% from three in 19 games.",
    'Klark Reithauser': "Has not played this season.",
    'Cameron Houindo': "Through Dec 9 (RealGM), EuroCup and ABA: 4.9 pts, 2.5 reb, 0.9 blk in 8 games.",
    'Jakub Szumert': "Last season in Poland: 13.2 pts, 6.5 reb in 45 games, including 14 playoff games.",
    'Bastien Grasshoff': "Betclic ELITE (bebasket.fr): 9.1 pts, 2.3 reb, 2.6 ast.",
    'Marc-Owen Fodzo Dada': "Through Dec 10 (RealGM): 8.0 pts, 2.3 ast in 27 games.",
    'Eric Reibe': "Has not played this season.",
    'Adam Atamna': "Through Dec 9 (RealGM), BBL, EuroCup and cup: 7.5 pts, 3.1 ast, 29.1% from three in 21 games.",
    'Swann Penda': None,
    'Killyan Toure': "Has not played this season.",
    'Mouhamed Faye': "Through Dec 10 (RealGM): 6.3 pts, 5.3 reb, 1.5 blk in 28 games.",
}

def parse(p):
    e = p.get('early') or ''
    sl = p.get('sl') or {}
    m3 = re.search(r'([\d.]+)% from three \((\d+)-(\d+)\)', e)
    ts = re.search(r'([\d.]+) TS%', e)
    gm = re.search(r'\((\d+) GP, ([\d.]+) min\)', e)
    return sl, m3, ts, gm, ('no threes attempted' in e)

def stat_long(p):
    if p['name'] in SPECIAL: return SPECIAL[p['name']]
    sl, m3, ts, gm, no3 = parse(p)
    if not sl or not gm: return None
    s = f"Through Dec 23 ({gm[1]} games): {sl['pts']} points, {sl['reb']} rebounds and {sl['ast']} assists in {gm[2]} minutes"
    extra = []
    if sl.get('blk', 0) >= 1.0: extra.append(f"{sl['blk']} blocks")
    if sl.get('stl', 0) >= 1.5: extra.append(f"{sl['stl']} steals")
    if extra: s += ', with ' + ' and '.join(extra)
    if m3: s += f". {m3[1]}% from three on {m3[3]} attempts"
    elif no3: s += ". No three-point attempts"
    if ts: s += f" and {ts[1]}% true shooting"
    return s + "."

def stat_short(p):
    if p['name'] in SPECIAL: return SPECIAL[p['name']]
    sl, m3, ts, gm, no3 = parse(p)
    if not sl or not gm: return None
    s = f"{sl['pts']} pts, {sl['reb']} reb, {sl['ast']} ast"
    if sl.get('blk', 0) >= 1.5: s += f", {sl['blk']} blk"
    if sl.get('stl', 0) >= 1.8: s += f", {sl['stl']} stl"
    if m3: s += f", {m3[1]}% from three ({m3[2]}-{m3[3]})"
    elif no3: s += ", no threes"
    if ts: s += f", {ts[1]} TS%"
    return s + f" in {gm[1]} games."

TIERS = [
    ('S', 1, 3, "Projected NBA outcome: All-Star or starter. These are the three players I'd take first."),
    ('A', 4, 9, "Projected NBA outcome: starter or rotational piece."),
    ('B', 10, 14, "Projected NBA outcome: rotational piece."),
    ('C', 15, 31, "Projected NBA outcome: bench player."),
    ('D', 32, 40, "Projected NBA outcome: end of the roster."),
    ('F', 41, 10**6, "Projected NBA outcome: drafted, with time in the G League. Past 60, these are players I think can play their way into the draft."),
]

e = lambda t: html.escape(t, quote=False)
def info(p):
    bits = [p['team'], p['cls'], p['pos'], p['ht']]
    if p.get('age') is not None: bits.append(('draft-night age about ' if p.get('age_est') else 'draft-night age ') + f"{float(p['age']):.1f}")
    if p.get('ret'): bits.append('Another year')
    return ' · '.join(bits)

INTRO = [
    ('p', "Welcome to the first Gar's Scouting Report newsletter. Every week I'll do a deep dive on one prospect, and all of it is free."),
    ('p', "To start, here's my full 2027 NBA Draft big board. All 210 players are here, from No. 1 to No. 210, with a write-up and three NBA comps for each one."),
    ('p', "Stats are through the games on Dec 23. The live board on the site keeps updating as the season goes: " + f'<a href="{SITE}">{SITE.replace("https://", "")}</a>'),
    ('h2', "How to read it"),
    ('p', "<strong>Tiers.</strong> Tiers are about the NBA player I think each prospect becomes, not where he gets picked. S (1 to 3) is an All-Star or starter. A (4 to 9) is a starter or rotational piece. B (10 to 14) is a rotational piece. C (15 to 31) is a bench player. D (32 to 40) is an end-of-roster player. F (41 and below) is a player who gets drafted and spends time in the G League."),
    ('p', "<strong>Write-ups.</strong> Each player gets the same sections: why he's ranked where he is, his projected NBA role, his strengths and weaknesses, what he needs to improve and anything else worth knowing. The top 40 also get a swing skill, the one thing most likely to move him up or down."),
    ('p', "<strong>Comps.</strong> Every player gets three NBA comps: a ceiling, a likely outcome and a floor. They come from two places. The first is film. The second is a similar-seasons search I built. It takes every Division I season since 2006-07 with at least 400 minutes, keeps only players in the same class year and within 2 inches of height, and accounts for schedule strength. Then it ranks the closest matches on per-40 scoring, rebounding, passing, steals, blocks, turnovers and shooting. The search narrows the list. The film decides which of those players actually play like the prospect. A comp is about style and build. It doesn't mean I think a player turns into that exact player. From Tier F down, comps are listed as ceiling / likely / floor."),
    ('p', "<strong>Another year.</strong> This tag means I think a player should wait a year before entering the draft: go back to school, or play another season overseas. Some of them may be ready now, but with NIL money in college, I think another year is the better move for them. I still rank each one where I think his NBA value is."),
    ('p', "<strong>Outlets.</strong> I track where the major outlets rank every player. On the board you can sort by where I'm higher or lower than them, and that's where most of the write-ups below come from."),
    ('h2', "What changed in this update"),
    ('p', "Nasir Meyer moves up to No. 64. He's a 6-7 sophomore who scores, rebounds and makes plays, and he was too low. Jeremy Fears Jr. moves back into Tier D at No. 40. Injury notes are updated for Ivan Kharchenkov (sprained right foot), JT Toppin (his ACL return has been pushed back) and David Mirkovic (back since Dec 4)."),
]

OUTRO = [
    ('h2', "More on the site"),
    ('p', f'Every player has his own page with game logs, his rank history and his closest statistical matches from past college seasons. The <a href="{SITE}games/">games page</a> lists every game with a prospect in the next week. If you think I\'m missing someone, send a <a href="{SITE}request/">prospect request</a> and I\'ll take a look.'),
    ('p', "Subscribe for the weekly deep dives. Each one takes a single prospect through the film, the numbers and the comps."),
]

def build():
    out_h, out_m = [], []
    for tag, txt in INTRO:
        out_h.append(f'<{tag}>{txt}</{tag}>')
        plain = re.sub(r'<[^>]+>', '', txt).replace('&amp;', '&')
        out_m.append(('## ' if tag == 'h2' else '') + re.sub(r'<strong>(.*?)</strong>', r'**\1**', txt) if tag == 'p' else '## ' + plain)
    missing = [p['name'] for p in board if not REP.get(p['name'], {}).get('role')]
    extra = []
    for t, lo, hi, desc in TIERS:
        ps = [p for p in board if lo <= p['rank'] <= hi]
        if not ps: continue
        rng = f"{lo} to {ps[-1]['rank']}"
        out_h.append(f'<h2>Tier {t}: {rng}</h2>'); out_h.append(f'<p>{e(desc)}</p>')
        out_m += [f'## Tier {t}: {rng}', desc]
        for p in ps:
            url = f"{SITE}players/{slug(p['name'])}/"
            r = REP.get(p['name'], {})
            secs = [(lab, r[k]) for k, lab in SEC if r.get(k) and (t != 'F' or k != 'swing')]
            inj = f"Injury: {p['inj']}." if p.get('inj') else ''
            if t != 'F':
                st = stat_long(p)
                comps = f"{p['boom']} (ceiling), {p['proj']} (likely), {p['bust']} (floor)."
                out_h.append(f'<h3>{p["rank"]}. <a href="{url}">{e(p["name"])}</a></h3>')
                out_h.append(f'<p>{e(info(p))}</p>')
                out_m += [f"### {p['rank']}. {p['name']}", info(p)]
                for lab, txt in secs:
                    out_h.append(f'<p><strong>{e(lab)}.</strong> {e(txt)}</p>'); out_m.append(f'**{lab}.** {txt}')
                if inj: out_h.append(f'<p><strong>Injury.</strong> {e(p["inj"])}.</p>'); out_m.append(f"**Injury.** {p['inj']}.")
                if st: out_h.append(f'<p><strong>Stats.</strong> {e(st)}</p>'); out_m.append(f'**Stats.** {st}')
                out_h.append(f'<p><strong>Comps.</strong> {e(comps)}</p>'); out_m.append(f'**Comps.** {comps}')
            else:
                st = stat_short(p)
                comps = f"{p['boom']} / {p['proj']} / {p['bust']}."
                tags = ', '.join(x for x in [p['cls'], p['pos'], p['ht'], 'Another year' if p.get('ret') else ''] if x)
                parts_h = [f'<strong>{e(lab)}.</strong> {e(txt)}' for lab, txt in secs]
                parts_m = [f'**{lab}.** {txt}' for lab, txt in secs]
                if inj: parts_h.append(f'<strong>Injury.</strong> {e(p["inj"])}.'); parts_m.append(f"**Injury.** {p['inj']}.")
                if st: parts_h.append(f'<strong>Stats.</strong> {e(st)}'); parts_m.append(f'**Stats.** {st}')
                parts_h.append(f'<strong>Comps.</strong> {e(comps)}'); parts_m.append(f'**Comps.** {comps}')
                out_h.append(f'<p><strong>{p["rank"]}. <a href="{url}">{e(p["name"])}</a></strong>, {e(p["team"])} ({e(tags)})</p>')
                out_h.append('<p>' + ' '.join(parts_h) + '</p>')
                out_m += [f"**{p['rank']}. {p['name']}**, {p['team']} ({tags})", ' '.join(parts_m)]
    for tag, txt in OUTRO:
        out_h.append(f'<{tag}>{txt}</{tag}>')
        out_m.append('## ' + txt if tag == 'h2' else re.sub(r'<a href="([^"]+)">(.*?)</a>', r'[\2](\1)', txt))
    return '\n'.join(out_h), '\n\n'.join(out_m), missing, extra

if __name__ == '__main__':
    h, m, missing, extra = build()
    open(W + 'marketing/substack-2026-12-24-all-prospects.html', 'w').write(h)
    open(W + 'marketing/substack-2026-12-24-all-prospects.md', 'w').write(
        '# 2027 NBA Draft big board: all 210 prospects\n\n_Every player on my board, tier by tier, with a write-up and three NBA comps for each._\n\n' + m)
    text = re.sub(r'<[^>]+>', ' ', h)
    banned = ['crucial', 'delve', 'enhance', 'foster', 'garner', 'highlight', 'interplay', 'intricate', 'landscape', 'meticulous',
              'pivotal', 'showcase', 'tapestry', 'testament', 'underscore', 'valuable', 'vibrant', 'groundbreaking', 'renowned',
              'diverse array', 'rich heritage', 'commitment to', 'serves as', 'stands as', 'in summary', 'in conclusion', 'overall',
              'hope this helps', 'let me know', 'takes people will hate', 'hot take', 'not just']
    low = text.lower()
    print('missing', missing, 'extra', extra)
    print('banned hits', [w for w in banned if re.search(r'\b' + re.escape(w), low)])
    print('em dash', text.count('\u2014'), 'en dash', text.count('\u2013'), 'semicolons', text.count(';') - text.count('&amp;') - text.count('&quot;') - text.count('&#x27;'))
    print('key word', len(re.findall(r'\bkey\b', low)))
    print('words', len(text.split()), 'html KB', round(len(h) / 1024, 1))
