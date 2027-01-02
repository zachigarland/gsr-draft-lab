"""Builds the /nba/ section. usage: ./run.sh build.py [module ...]"""
import sys,importlib,time
import site_
mods=sys.argv[1:] or ['pages_cap','pages_contracts','pages_fa','pages_league','pages_teams','pages_players','pages_draft','pages_history','pages_news','pages_tools']
for m in mods:
    t=time.time(); importlib.import_module(m).build(); print(m,f'{time.time()-t:.1f}s',len(site_.PATHS),'pages')

if not sys.argv[1:]:
    import json,re,datetime as dt
    from common import *
    X=[[a,TNAME(a),'NBA team','teams/'+a.lower()+'/'] for a in TEAMS]
    for p in sorted(site_.PL.values(),key=lambda p:-(site_.sal(p) or 0)): X.append([p['team'],p['name'],f"NBA, {p.get('npos') or p.get('pos') or ''}, {TNAME(p['team'])}",'players/'+p['slug']+'/'])
    for path,title,pr in site_.PATHS:
        if re.match(r'(players|teams)/.|draft/(history|teams)/.|stats/.*/.|contracts/salaries/.|cap/\d|free-agents/(history|teams)/.|schedule/.',path): continue
        X.append(['Page',title,'NBA section',(path+'/' if path else '')])
    json.dump(X,open(site_.OUT+'data/search.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    f=ROOT+'/sitemap.xml'; s=open(f,encoding='utf8').read(); s=re.sub(r'  <url>\s*<loc>[^<]*(?:/gsr-draft-lab/nba/|garsfrontoffice\.com/nba/)[^<]*</loc>.*?</url>\n','',s,flags=re.S)
    d=site_.DB['asof']; add=''.join(f'  <url>\n    <loc>{site_.SITE}nba/{p+"/" if p else ""}</loc>\n    <lastmod>{d}</lastmod>\n  </url>\n' for p,_,_ in dict.fromkeys(site_.PATHS))
    open(f,'w',encoding='utf8').write(s.replace('</urlset>',add+'</urlset>')); print('search',len(X),'sitemap',len(site_.PATHS))
