import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox']); c=await b.new_context()
        await c.route('**/*',lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
        g=await c.new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:200]))
        await g.goto('http://localhost:8765/nba-gm/'); await g.wait_for_timeout(2500)
        r=await g.evaluate("(()=>{newGame('BOS',{difficulty:'medium'});const o=[];for(const v of Object.values(STATE)){const L=Array.isArray(v)?v:(v&&typeof v==='object'?Object.values(v):[]);for(const p of L)if(p&&p.name&&typeof p.ovr==='number')o.push([p.name,ovr2k(p),(()=>{try{return pot2k(p)}catch(e){return null}})(),p.age])}return o})()")
        d={x[0]:round(x[1]) for x in r}; q={x[0]:round(x[2]) for x in r if x[2]}; F='/home/claude/gsr-draft-lab/_build/nba/facts/'; json.dump(d,open(F+'gm_ovr.json','w'),ensure_ascii=False,indent=0); json.dump(q,open(F+'gm_pot.json','w'),ensure_ascii=False,indent=0); print(len(d),len(q),{n:(d[n],q.get(n)) for n in ['Ace Bailey','Cooper Flagg','Joan Beringer','Bennett Stirtz','Tyrese Proctor','Taylor Hendricks','Jaylen Wells','Scoot Henderson','Trey Lyles','Hannes Steinbach'] if n in d})
        await b.close()
asyncio.run(main())
