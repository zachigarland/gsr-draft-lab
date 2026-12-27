# Dec 27 board order: text that names a spot on the board
S = {}
FIX = {
 "Jordan Smith Jr.": {
  "why": "Smith is my biggest fade compared to the outlets, who have him between 3rd and 6th. He's a terrific athlete and defender, and he plays bigger than 6-2. A guard his size has to shoot, though, and he takes fewer threes than any guard on my board. He's also played more like a wing than a lead guard. That drops him to Tier B, but his defense and his downhill scoring keep him near the top of it."
 },
 "Brandon McCoy": {
  "why": "McCoy won't play a college game this season after tearing his ACL. I keep him in Tier B because his talent is lottery level, and B/R thinks a team could buy low on him. The more likely path is the 2028 draft after a healthy season at Michigan."
 },
 "Andrej Stojakovic": {
  "why": "Stojakovic plays his best against the best teams. He scores more, and more efficiently, against the top of Illinois' schedule, including 46 at Duke. The outlets have him anywhere from 15th to 53rd. I'm above that range because a 6-7 wing who drives, draws fouls and makes the right pass can play in the NBA right away. His age and his three-point shot keep him from going higher."
 },
 "Stefan Vaaks": {
  "why": "Vaaks has size, shooting and passing, and he's been one of the best scorers per minute on the board. The outlets have him between 30th and 55th. I'm well above that range because his size and shooting at 6-7 fit any team. His defense has gotten better this season, but he's been inconsistent, and his efficiency drops against good defenses. The Duke game is the example. His size and shooting are why he's in Tier B anyway.",
  "role": "A rotation connector wing who shoots, passes and keeps the ball moving."
 },
 "Luigi Suigo": {
  "why": "Suigo is one of my biggest gaps above the outlets. They mostly have him in the 20s. I'm betting on the size and the skill: a 7-3, 289-pound center with touch, passing and a three-point shot is rare. The concern is real, though. His production drops a lot against the best teams on Villanova's schedule, and that's what he has to fix to stay here."
 },
 "Nasir Meyer": {
  "why": "Meyer is a 6-7 sophomore who scores, rebounds and makes plays, and few wings his age fill the box score like this. Sam Vecenie has him 61st, and Owen Jury is far higher. I moved him up to the top of Tier D this week."
 },
 "Darius Ratliff": {
  "why": "Ratliff is a 7-footer who blocks shots and has made threes off USC's bench. The TPM consensus has him 103rd, and FanSided had him 41st in early December. His production drops against good teams, and he needs strength, but he's a 7-footer, so he's in Tier D for me."
 },
 "Lucas Toukam": {
  "why": "Toukam is a 6-8 freshman producing efficiently in the Big Sky at 19. No outlet has him yet. He scores inside, rebounds and gets to the line, and he held up in his games against strong opponents. The missing jumper and his frame are what keep him in the mid-50s and not higher."
 },
 "Sam Lewis": {
  "why": "Lewis is a 6-7 wing who shoots it, and B/R has him 44th. I'm at 99 because his efficiency drops against good teams and he turns it over a lot for his role. Wings with size who shoot stay on boards, so he's in my top 60."
 },
 "Jakub Szumert": {
  "why": "Szumert came to SMU this season after three pro seasons in Poland, including a big role for Zielona Gora last year. He's a 21-year-old freshman who has been productive in spurts. He opened with 24 against Southern and had 22 against Stephen F. Austin, but he's been quiet against the better teams on SMU's schedule, but he's 6-9, so he's around 70."
 },
 "Gavin Placide": {
  "why": "Placide is a 6-11 freshman starter who scores, rebounds and creates turnovers, and he's held up against good teams. The outlets have him between 39th and 105th. His free-throw shooting and lack of range keep him in the 70s."
 },
 "Thijs De Ridder": {
  "why": "De Ridder is a 6-9 forward who hits threes, gets steals and takes care of the ball. No outlet has him yet. His efficiency drops against good teams and his scoring has cooled lately, but he's a 6-9 forward with pro experience, so he's in the 70s."
 },
 "Christian Gurdak": {
  "why": "Gurdak is a productive Big Ten big who scores and rebounds. No outlet has him yet. His efficiency drops against good teams, and he doesn't pass much, so he's in the 70s for now."
 },
 "Blake Harper": {
  "why": "Harper is an efficient scorer who gets to the line a ton, and he's scored even more against good teams. No outlet has him yet. He's in the high 70s because he doesn't rebound or defend at a high level for a wing."
 },
 "Tae Simmons": {
  "why": "Simmons is a strong forward who scores inside, rebounds and gets steals, and he's been hot lately. No outlet has him yet. He barely shoots threes and he's 6-6, which keeps him in the 80s."
 },
 "Trent Perry": {
  "why": "Perry scores and creates for others, and Sam Vecenie has him 85th. He's in the 80s because his efficiency drops against good teams and his free-throw shooting doesn't match his three-point shooting."
 },
 "Jalen Shelley": {
  "why": "Shelley is a forward who scores, rebounds and spaces the floor, and he's been better against good teams. No outlet has him yet. He rebounds little for a forward, but he's 6-9, so he's in the 80s."
 },
 "Dedan Thomas Jr.": {
  "why": "Thomas is a senior lead guard who has played his best against the best teams on Houston's schedule, including 30 at Florida. ESPN and Sam Vecenie both have him 63rd. I have him in the 120s because he's 6-1 and he rarely shoots threes, which is a hard profile for a backup guard to win with in the NBA."
 },
 "Kashie Natt": {
  "why": "Natt rebounds and gets steals like few guards in the country, and he's been better against good teams. Only the TPM consensus has him, at 133rd. His scoring efficiency is low, which keeps him in the 130s, but his defense and rebounding give him a real path."
 },
 "Tyrin Jones": {
  "why": "Jones is a long 6-10 sophomore who blocks shots, gets steals and rarely turns it over. No outlet has him yet. He's in the 130s because he's 200 pounds, his finishing has been poor and he doesn't rebound like a big."
 },
 "Alvaro Folgueiras": {
  "why": "Folgueiras is a 6-10 shooter who passes, and B/R had him 48th in early December. He's in the 130s because his role at Louisville is small. He scores little and doesn't rebound or block shots like a big."
 },
 "Quinn Ellis": {
  "why": "Ellis is a big English point guard who creates for others and almost never turns it over. No outlet I track has him. He can't shoot, which is why he's in the 140s."
 },
 "Magoon Gwath": {
  "why": "Gwath is a 7-footer who blocks shots and takes threes, and he's been efficient against good teams. The TPM consensus has him 151st. He rebounds little for his size, which keeps him in the 140s."
 },
 "Mouhamed Sylla": {
  "why": "Sylla is an efficient big who finishes, rebounds and gets steals. No outlet has him yet. He scores little and doesn't pass, so he's a development bet in the 140s."
 },
 "Trent Egbiremolen": {
  "why": "Egbiremolen is a 6-5 freshman who scores, rebounds and gets to the line, and he's been hot lately. No outlet has him yet. His three hasn't fallen and he rarely passes, so he's around 150 with room to climb."
 },
 "Jaylen Petty": {
  "why": "Petty is a shooter who scores in a big role at UCLA. No outlet has him yet. He's 6-1 and 175 pounds and his efficiency drops against good teams, so he's in the 150s."
 },
 "Miles Rubin": {
  "why": "Rubin is a rotation big who blocks shots and finishes almost everything, including against good teams. Sam Vecenie has him 86th. He scores little and has no range, so he's in the 150s."
 },
 "Bastien Grasshoff": {
  "why": "Grasshoff is a 6-6 guard playing real minutes against pros at 19, and ESPN has him 83rd. I don't have a full stat line for him this season, so he's in the 150s until I see more."
 },
 "Thomas Dowd": {
  "why": "Dowd is a glue forward who has made his threes and almost never turns it over. Sam Vecenie has him 96th. He scores very little, so he's in the 180s."
 },
 "Baye Ndongo": {
  "why": "Ndongo is a productive scorer and rebounder who gets steals at an elite rate for a big. The outlets have him in the 70s to 90s, and I'm a little lower. B/R likes his defensive tools."
 },
 "Toni Bryant": {
  "why": "Bryant is an efficient, shot-blocking freshman big who has made some threes. The outlets mostly have him between 19th and 37th, and the TPM consensus has him 80th. I'm a little lower. His rebounding is low for a 6-10 big, and that's the main reason he sits in Tier D instead of Tier C."
 },
 "Pryce Sandfort": {
  "why": "Sandfort is one of the best shooters in college basketball, and his shooting holds up against good teams. The outlets have him between 21st and 49th, and I'm in that range. His age and his defense are why he's in Tier D instead of higher."
 },
 "Silas Demary Jr.": {
  "why": "Demary is a 6-5 point guard who runs a top program and plays his best against good teams, including 25 against Duke. B/R has him 46th. I'm a bit higher because big guards who defend and make good decisions tend to stick. His shooting efficiency keeps him in the 60s."
 },
 "Najai Hines": {
  "why": "Hines is an efficient, physical big who protects the rim, and he's been good against strong teams. ESPN has him 42nd. I'm in the 40s because he doesn't stretch the floor and teams will want proof of his conditioning. He has a lot of upside for a sophomore center."
 },
 "Jordan Scott": {
  "role": "A 3-and-D wing off the bench who guards the other team's best scorer and hits open threes."
 },
 "Matas Vokietaitis": {
  "why": "Vokietaitis is one of the most productive centers in the country. He scores, rebounds and draws fouls against everyone. CBS has him 18th and Tankathon has him 41st. I'm in the 20s because his production is real, but traditional centers who don't block shots tend to slide on draft night."
 },
 "Jake Hall": {
  "why": "Hall is one of the top scorers in the country, and he scores just as much against good teams. B/R had him 36th in its Dec. 8 mock. I'm at 59 because he's a 6-4 scorer who doesn't pass or defend much yet."
 },
 "Roman Domon": {
  "why": "Domon is a forward-sized ball handler who creates his own shot, and B/R has him 37th. I'm well below that because his three-point shooting has dropped off and his efficiency comes and goes against good teams."
 },
 "Cameron Houindo": {
  "why": "Houindo is a wildly athletic forward, and NBA Draft Room has him 42nd. I'm at 107 because he's raw and playing limited minutes for Cedevita. His tools are first-round level. His skill isn't yet."
 },
 "Cruz Davis": {
  "why": "Davis runs Texas Tech's offense in big minutes, and B/R has him 56th. I'm much lower because his shooting has been poor, especially against good teams."
 },
 "Somto Cyril": {
  "why": "Cyril is an athletic rim protector with a 7-7 wingspan, and B/R has him 60th. I'm lower because he rarely passes, plays limited minutes and gets in foul trouble."
 },
 "Davis Fogle": {
  "why": "Fogle has first-round tools. B/R has him 35th and NBA Draft Room has him 20th. I'm at 94 because his efficiency has dropped hard as Gonzaga's main option, especially against good teams. The passing and the defense are real."
 }
}
