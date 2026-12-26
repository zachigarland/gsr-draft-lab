import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox']); c=await b.new_context()
        await c.route('**/*',lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
        g=await c.new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:200]))
        await g.goto('http://localhost:8765/nba-gm/'); await g.wait_for_timeout(2500)
        r=await g.evaluate("(()=>{newGame('BOS',{difficulty:'medium'});const o=[];for(const v of Object.values(STATE)){const L=Array.isArray(v)?v:(v&&typeof v==='object'?Object.values(v):[]);for(const p of L)if(p&&p.name&&typeof p.ovr==='number')o.push([p.name,ovr2k(p)])}return o})()")
        d={n:round(v) for n,v in r}; json.dump(d,open('/home/claude/gsr-draft-lab/_build/nba/facts/gm_ovr.json','w'),ensure_ascii=False,indent=0); print(len(d),sorted(d.items(),key=lambda x:-x[1])[:12])
        await b.close()
asyncio.run(main())
