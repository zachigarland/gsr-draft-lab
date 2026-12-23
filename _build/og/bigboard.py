"""Top-30 big board graphic for X in the Gar's Front Office look (Dec 19, 2026).

Black header with the GARS logo, red rule, condensed italic caps, square corners, tier headers
(S red, A black down to F grey), white body or --dark for a black body.

    python3 _build/og/bigboard.py --date "Dec 15, 2026"            -> graphics/big-board-top30-<date>.png
    python3 _build/og/bigboard.py --date "Dec 15, 2026" --dark

Reads the board from data/board.js (falls back to const BOARD in index.html). Movement arrows compare each player's
rank with prev_rank on the board, so they match the site.
"""
import argparse, json, re, sys
from datetime import datetime
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = None
ROOT = Path(__file__).resolve().parents[2]
FONTS = Path(__file__).resolve().parent / "fonts"
TIERS = {"S": "All-Star / starter", "A": "Starter / rotational piece", "B": "Rotational piece",
         "C": "Bench player", "D": "End of the roster", "F": "Drafted / G League"}
TC = {"S": "#D71920", "A": "#111111", "B": "#36373B", "C": "#55575C", "D": "#6E7177", "F": "#8F9297"}
TC_DARK = dict(TC, A="#F2F2F3", B="#C8C9CC", C="#A3A6AB", D="#8A8D91", F="#6E7177")


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def load_board():
    # Board data lives in data/board.js since Dec 19, 2026 (split_data.py). Fall back to the old inline copy.
    d = ROOT / "data" / "board.js"
    if d.exists():
        t = d.read_text(encoding="utf-8")
        return json.loads(t[t.index("{"):t.rindex("}") + 1])["BOARD"]
    s = (ROOT / "index.html").read_text(encoding="utf-8")
    i = s.index("const BOARD = ") + len("const BOARD = ")
    board, _ = json.JSONDecoder().raw_decode(s[i:])
    return board


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help='board date as shown, e.g. "Dec 15, 2026"')
    ap.add_argument("--dark", action="store_true")
    ap.add_argument("--n", type=int, default=30)
    ap.add_argument("--out")
    ap.add_argument("--base", help="history.json path and date, e.g. ../work/history.json:2026-12-13. Arrows compare to that board instead of prev_rank")
    a = ap.parse_args()
    global BASE
    BASE = None
    if a.base:
        hp, key = a.base.rsplit(":", 1)
        BASE = json.load(open(hp))[key]
    dark = a.dark
    C = dict(bg="#0E0E0E" if dark else "#FFFFFF", fg="#F2F2F3" if dark else "#111111",
             sub="#A3A6AB" if dark else "#5F6368", row="#18181A" if dark else "#F5F5F6",
             line="#2E2E33" if dark else "#DCDCE0", red="#FF3B41" if dark else "#D71920")
    tc = TC_DARK if dark else TC

    rows = [p for p in load_board() if isinstance(p.get("rank"), int)][: a.n]
    W, S = 1200, 2  # draw at 2x for crisp text
    HEAD, PAD, ROWH, TH, GAP, FOOT = 190, 40, 64, 34, 6, 64
    cols = 2
    per = (len(rows) + cols - 1) // cols
    colw = (W - PAD * 2 - 24) // cols

    # lay out each column: a tier header wherever the tier changes, and at the top of a column
    layout = []
    for c in range(cols):
        items, last = [], None
        for p in rows[c * per:(c + 1) * per]:
            if p["tier"] != last:
                items.append(("h", p["tier"], last is not None or c == 0 or True))
                last = p["tier"]
            items.append(("p", p))
        layout.append(items)
    colh = max(sum(TH + GAP if it[0] == "h" else ROWH + GAP for it in items) for items in layout)
    H = HEAD + 30 + colh + 20 + FOOT

    im = Image.new("RGB", (W * S, H * S), C["bg"])
    d = ImageDraw.Draw(im)
    R = lambda x0, y0, x1, y1, fill: d.rectangle([x0 * S, y0 * S, x1 * S - 1, y1 * S - 1], fill=fill)
    T = lambda x, y, txt, f, fill, anchor="ls": d.text((x * S, y * S), txt, font=f, fill=fill, anchor=anchor)

    cond_xb = lambda n: font("BarlowCondensed-ExtraBoldItalic.ttf", n * S)
    cond_b = lambda n: font("BarlowCondensed-Bold.ttf", n * S)
    cond_sb = lambda n: font("BarlowCondensed-SemiBold.ttf", n * S)
    mono = lambda n: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", n * S)

    # header
    R(0, 0, W, HEAD, "#0E0E0E")
    R(0, HEAD, W, HEAD + 8, "#D71920")
    logo = ROOT / "tools/gars-logo-1024.png"
    if logo.exists():
        lg = Image.open(logo).convert("RGBA").resize((118 * S, 118 * S), Image.LANCZOS)
        im.paste(lg, (PAD * S, 36 * S), lg)
    x0 = PAD + 140
    T(x0, 96, f"2027 NBA DRAFT BIG BOARD", cond_xb(64), "#FFFFFF")
    T(x0, 140, f"TOP {len(rows)} · {a.date.upper()}", cond_b(34), "#C8C9CC")
    T(W - PAD, 96, "GAR'S SCOUTING REPORT", cond_xb(30), "#FFFFFF", "rs")
    T(W - PAD, 132, "@GarsFrontOffice", mono(18), "#FF3B41", "rs")

    # columns
    for c, items in enumerate(layout):
        x, y = PAD + c * (colw + 24), HEAD + 30
        for it in items:
            if it[0] == "h":
                t = it[1]
                R(x, y, x + colw, y + TH, tc[t] if t == "S" else (C["fg"] if t == "A" else tc[t]))
                fgc = "#FFFFFF" if (t == "S" or not dark) else "#0E0E0E"
                T(x + 12, y + 25, f"TIER {t}", cond_xb(24), fgc)
                T(x + colw - 12, y + 25, TIERS.get(t, "").upper(), cond_b(20), fgc, "rs")
                y += TH + GAP
                continue
            p = it[1]
            R(x, y, x + colw, y + ROWH, C["row"])
            R(x, y, x + 8, y + ROWH, tc.get(p["tier"], C["sub"]))
            T(x + 52, y + 46, str(p["rank"]), cond_xb(38), C["fg"], "ms")
            name = p["name"]
            nf = cond_b(30)
            while d.textlength(name, font=nf) > (colw - 190) * S and len(name) > 4:
                name = name[:-2]
            if name != p["name"]:
                name = name.rstrip() + "…"
            T(x + 96, y + 32, name, nf, C["fg"])
            sub = " · ".join(v for v in [p.get("pos"), p.get("team"), p.get("cls")] if v)
            T(x + 96, y + 55, sub, cond_sb(20), C["sub"])
            pr = BASE.get(p["name"], {}).get("rank") if BASE is not None else p.get("prev_rank")
            if isinstance(pr, int) and pr != p["rank"]:
                diff = pr - p["rank"]
                txt = f"▲{diff}" if diff > 0 else f"▼{-diff}"
                T(x + colw - 14, y + 42, txt, mono(17), ("#2EB872" if dark else "#15703E") if diff > 0 else C["red"], "rs")
            elif pr is None:
                T(x + colw - 14, y + 42, "NEW", cond_xb(20), C["red"], "rs")
            y += ROWH + GAP

    # footer
    R(0, H - FOOT, W, H, "#161618" if dark else "#F5F5F6")
    R(0, H - FOOT, W, H - FOOT + 4, C["red"])
    T(PAD, H - 24, "zachigarland.github.io/gsr-draft-lab", mono(18), C["sub"])
    T(W - PAD, H - 24, "FULL BOARD, STATS AND REPORTS ON THE SITE", cond_b(22), C["sub"], "rs")

    stamp = datetime.strptime(a.date, "%b %d, %Y").strftime("%Y-%m-%d")
    out = Path(a.out) if a.out else ROOT / "graphics" / f"big-board-top{len(rows)}-{stamp}{'-dark' if dark else ''}.png"
    im.save(out)
    print(out, im.size)


if __name__ == "__main__":
    sys.exit(main())
