"""Headless check of CBB GM in Chromium: pick a team, play seasons, open every tab, recruit, portal, bracket graphic.
Run from the repo root: python3 _build/cbb-gm/test_ui.py [seasons]"""
import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
N=int(sys.argv[1]) if len(sys.argv)>1 else 2
root=os.path.abspath(os.path.join(os.path.dirname(__file__),"..",".."))
srv=subprocess.Popen([sys.executable,"-m","http.server","8765"],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":900}, accept_downloads=True)
    pg.on("pageerror",lambda e:errs.append("pageerror: "+str(e)))
    pg.on("console",lambda m: errs.append("console: "+m.text) if m.type=="error" and "favicon" not in m.text and "fonts" not in m.text else None)
    pg.on("dialog",lambda d: d.accept("1.0") if d.type=="prompt" else d.accept())
    pg.goto("http://localhost:8765/cbb-gm/"); pg.wait_for_selector(".tcard")
    pg.fill("#pq","Ohio State"); pg.click(".tcard"); pg.wait_for_selector(".bar")
    pg.screenshot(path="/tmp/cbb_home.png")
    for tab in ["roster","sched","rank","stats","conf","recruit","portal","nil","bracket","draft","teams","program","hist","home"]:
      pg.click(f'[data-tab="{tab}"]'); pg.wait_for_timeout(150)
    # recruiting actions on first recruits
    pg.click('[data-tab="recruit"]')
    for k in ["contact","call","visit","offer"]:
      pg.locator(f'[data-ra="{k}"]').nth(3).click(); pg.wait_for_timeout(100)
    pg.locator('[data-ra="call"]').nth(5).click()
    pg.screenshot(path="/tmp/cbb_recruit.png")
    pg.locator("[data-yr]").nth(1).click(); pg.wait_for_timeout(150); pg.locator('[data-ra="call"]').first.click(); pg.wait_for_timeout(100)
    pg.click('[data-tab="roster"]'); pg.select_option('[data-tac="def"]','press'); pg.select_option('[data-tac="pace"]','slow'); pg.screenshot(path="/tmp/cbb_roster.png"); pg.click("#rotEdit"); pg.wait_for_selector(".modal"); pg.click("#dcSave"); pg.wait_for_timeout(200)
    if pg.locator(".modal").count(): pg.click(".modal .x")
    pg.click('[data-tab="nil"]'); pg.locator("[data-keep]").first.click(); pg.wait_for_timeout(100)
    pg.click('[data-tab="program"]'); pg.click('[data-prac="full"]'); pg.wait_for_timeout(100)
    # live game
    pg.click("#watch"); pg.wait_for_selector("#lvFeed"); pg.click('[data-sp="8"]'); pg.wait_for_timeout(2500); pg.screenshot(path="/tmp/cbb_live.png")
    pg.click("#lvEnd"); pg.wait_for_timeout(200); pg.click("#lvBox"); pg.wait_for_selector("#bxReplay"); pg.click("#bxReplay"); pg.wait_for_selector("#lvFeed"); pg.click("#lvEnd"); pg.click(".modal .x"); pg.wait_for_timeout(200)
    pg.click('[data-tab="roster"]'); pg.locator("[data-player]").first.click(); pg.wait_for_selector(".modal"); pg.screenshot(path="/tmp/cbb_player.png"); pg.click(".modal .x")
    pg.locator("[data-team]").first.click() if pg.locator("[data-team]").count() else None
    if pg.locator(".modal").count(): pg.click(".modal .x")
    for s in range(N):
      pg.click("#sw"); pg.wait_for_timeout(200)
      guard=0
      while guard<30:
        guard+=1
        if pg.evaluate("CBB.G.phase")=="portal": break
        pg.click("#adv"); pg.wait_for_timeout(250)
        if pg.evaluate("CBB.G.phase")=="post" and s==0 and not os.path.exists("/tmp/cbb_bracket.png"):
          pg.click('[data-tab="bracket"]'); pg.screenshot(path="/tmp/cbb_bracket.png", full_page=True)
          pg.click('[data-tab="hist"]'); pg.screenshot(path="/tmp/cbb_hist.png")
          pg.click('[data-tab="sched"]'); pg.locator("[data-box]").first.click(); pg.wait_for_selector(".modal"); pg.screenshot(path="/tmp/cbb_box.png"); pg.click(".modal .x")
          pg.click('[data-tab="recruit"]'); pg.click("#rTeams"); pg.wait_for_timeout(150); pg.screenshot(path="/tmp/cbb_rteams.png")
          pg.click('[data-tab="bracket"]')
          with pg.expect_download() as d: pg.click("#shareB")
          d.value.save_as("/tmp/cbb_bracket_share.png")
      pg.click('[data-tab="draft"]'); pg.screenshot(path="/tmp/cbb_draft.png") if s==0 else None
      pg.click('[data-tab="portal"]'); offers=pg.locator("[data-po]")
      if offers.count(): offers.nth(min(5,offers.count()-1)).click(); pg.wait_for_timeout(150)
      print("season",s,pg.evaluate("CBB.G.year"), "| hist:", pg.evaluate("CBB.G.history.slice(-1)[0]"))
      if s==0:
        pg.click('[data-tab="recruit"]'); pg.click("#rHist"); pg.wait_for_timeout(150); pg.screenshot(path="/tmp/cbb_rhist.png", full_page=True); pg.click("#rBack")
        pg.click('[data-tab="hist"]'); pg.wait_for_timeout(150); pg.screenshot(path="/tmp/cbb_ach.png")
        pg.click('[data-tab="portal"]')
        pg.screenshot(path="/tmp/cbb_portal.png")
        pg.click('[data-tab="program"]'); pg.locator("[data-bud]:not([disabled])").first.click(); pg.wait_for_timeout(150); pg.screenshot(path="/tmp/cbb_program.png", full_page=True)
        pg.click('[data-tab="portal"]')
      while pg.evaluate("CBB.G.phase")=="portal":
        pg.click("#adv"); pg.wait_for_timeout(300)
        if pg.locator("[data-pvis]").count(): pg.locator("[data-pvis]").first.click(); pg.wait_for_timeout(100)
        if s==0 and pg.evaluate("CBB.prd")==2: pg.screenshot(path="/tmp/cbb_portal3.png")
    pg.reload(); pg.wait_for_selector(".bar"); print("reload ok:", pg.inner_text(".bar .ph"), "saveKB", pg.evaluate("CBB.G.saveKB"))
    b.close()
finally:
  srv.terminate()
print("ERRORS:",len(errs)); [print(" ",e) for e in errs[:20]]
