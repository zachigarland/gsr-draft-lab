"""Full audit of CBB GM in Chromium: every tab in every phase of a season, then dark mode and a phone-sized screen.
Writes contact sheets to /tmp/audit_*.png and prints console errors and timings.
Run from the repo root: python3 _build/cbb-gm/test_audit.py [team] [difficulty]"""
import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
from PIL import Image

TEAM = sys.argv[1] if len(sys.argv) > 1 else "Butler"
DIFF = sys.argv[2] if len(sys.argv) > 2 else "hard"
root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8768"], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
TABS = ["home", "roster", "sched", "rank", "conf", "recruit", "portal", "nil", "bracket", "draft", "teams", "program", "hist"]
errs = []
shots = {}

def sheet(name, files, cols=2, scale=0.5):
    ims = [Image.open(f) for f in files if os.path.exists(f)]
    if not ims: return
    w = int(max(i.width for i in ims) * scale); h = int(max(i.height for i in ims) * scale)
    rows = (len(ims) + cols - 1) // cols
    c = Image.new("RGB", (w * cols, h * rows), "white")
    for k, im in enumerate(ims):
        im = im.resize((int(im.width * scale), int(im.height * scale)))
        c.paste(im, ((k % cols) * w, (k // cols) * h))
    c.save(f"/tmp/audit_{name}.png")

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 1300, "height": 900}, accept_downloads=True)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "favicon" not in m.text and "fonts" not in m.text else None)
        pg.on("dialog", lambda d: d.accept("1.0") if d.type == "prompt" else d.accept())
        pg.goto("http://localhost:8768/cbb-gm/"); pg.wait_for_selector(".tcard")
        pg.click(f'[data-diff="{DIFF}"]'); pg.fill("#pq", TEAM); pg.wait_for_timeout(100)
        pg.screenshot(path="/tmp/a_pick.png")
        pg.click(".tcard"); pg.wait_for_selector(".bar")
        print("difficulty:", pg.evaluate("CBB.G.diff"), "| team:", pg.evaluate("CBB.G.teams[CBB.G.user].sh"))

        def tabs(label, keep):
            for t in TABS:
                pg.click(f'[data-tab="{t}"]'); pg.wait_for_timeout(60)
                if t in keep:
                    f = f"/tmp/a_{label}_{t}.png"; pg.screenshot(path=f); shots.setdefault(label, []).append(f)
            n = len(errs)
            return n

        def adv():
            pg.click("#adv"); pg.wait_for_timeout(250)

        # preseason
        tabs("pre", ["home", "recruit"])
        # regular season: a live game, a week, then the rest
        pg.click("#watch"); pg.wait_for_selector("#lvFeed"); pg.click('[data-sp="8"]'); pg.wait_for_timeout(1200)
        pg.screenshot(path="/tmp/a_live.png"); pg.click("#lvEnd"); pg.click(".modal .x"); pg.wait_for_timeout(150)
        pg.click("#sw"); pg.wait_for_timeout(300)
        tabs("reg", ["home", "sched", "rank"])
        t0 = time.time(); adv(); print("sim to end of regular season: %.1fs" % (time.time() - t0))
        tabs("ctour", ["home", "conf"])
        while pg.evaluate("CBB.G.phase") == "ctour": adv()
        tabs("sel", ["bracket", "home"])
        adv()  # selection -> opening round
        tabs("or", ["bracket"])
        guard = 0
        while pg.evaluate("CBB.G.phase") in ("or", "ncaa") and guard < 12:
            adv(); guard += 1
        tabs("post", ["home", "bracket", "hist"])
        # a team modal, a player modal, a box score
        pg.click('[data-tab="teams"]'); pg.locator("[data-team]").first.click(); pg.wait_for_selector(".modal"); pg.screenshot(path="/tmp/a_team.png"); pg.click(".modal .x")
        pg.click('[data-tab="roster"]'); pg.locator("[data-player]").first.click(); pg.wait_for_selector(".modal"); pg.screenshot(path="/tmp/a_player.png"); pg.click(".modal .x")
        adv()  # draft
        tabs("draft", ["draft"])
        adv()  # offseason -> portal
        tabs("portal", ["home", "portal", "recruit", "program", "hist"])
        pg.click('[data-tab="recruit"]'); pg.click("#rHist"); pg.wait_for_timeout(100); pg.screenshot(path="/tmp/a_rhist.png"); pg.click("#rBack")
        pg.click('[data-tab="program"]'); pg.click('[data-setdiff="easy"]'); pg.wait_for_timeout(100)
        print("difficulty after switch:", pg.evaluate("CBB.G.diff"))
        while pg.evaluate("CBB.G.phase") == "portal": adv()
        tabs("pre2", ["home", "roster"])
        print("draft saved for NBA GM:", pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('gfoCBBDraft')||'{}'))"))

        # dark mode
        pg.evaluate("localStorage.setItem('gsrTheme','dark')"); pg.reload(); pg.wait_for_selector(".bar")
        dark = []
        for t in ["home", "roster", "portal", "bracket", "program", "hist"]:
            pg.click(f'[data-tab="{t}"]'); pg.wait_for_timeout(80); f = f"/tmp/a_dark_{t}.png"; pg.screenshot(path=f); dark.append(f)
        pg.click("#watch"); pg.wait_for_selector("#lvFeed"); pg.click('[data-sp="8"]'); pg.wait_for_timeout(900); pg.screenshot(path="/tmp/a_dark_live.png"); dark.append("/tmp/a_dark_live.png"); pg.click("#lvEnd"); pg.click(".modal .x")
        pg.evaluate("localStorage.setItem('gsrTheme','light')")

        # phone
        m = ctx.new_page(); m.set_viewport_size({"width": 390, "height": 844})
        m.on("pageerror", lambda e: errs.append("mobile pageerror: " + str(e)))
        m.goto("http://localhost:8768/cbb-gm/"); m.wait_for_selector(".bar")
        mob = []
        for t in ["home", "roster", "recruit", "portal", "program", "hist", "bracket", "sched"]:
            m.click(f'[data-tab="{t}"]'); m.wait_for_timeout(80); f = f"/tmp/a_m_{t}.png"; m.screenshot(path=f); mob.append(f)
        m.click("#watch"); m.wait_for_selector("#lvFeed"); m.wait_for_timeout(800); m.screenshot(path="/tmp/a_m_live.png"); mob.append("/tmp/a_m_live.png")
        print("phone page width:", m.evaluate("document.documentElement.scrollWidth"))
        b.close()
    for k, v in shots.items(): sheet(k, v)
    sheet("dark", dark, cols=2, scale=0.45)
    sheet("mobile", mob, cols=5, scale=0.6)
    sheet("misc", ["/tmp/a_pick.png", "/tmp/a_live.png", "/tmp/a_team.png", "/tmp/a_player.png", "/tmp/a_rhist.png"], cols=2, scale=0.45)
finally:
    srv.terminate()
print("ERRORS:", len(errs)); [print("  ", e[:300]) for e in errs[:20]]
