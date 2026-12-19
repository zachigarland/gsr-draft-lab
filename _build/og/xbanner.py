"""X header banner (1500x500) in the Gar's Front Office look (Dec 19, 2026).

    python3 _build/og/xbanner.py   -> graphics/x-banner-gars-front-office.png

X covers the bottom-left corner with the profile photo and crops the top and bottom a little
on some screens, so the text sits right of center inside the middle band.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FONTS = Path(__file__).resolve().parent / "fonts"
S = 2
W, H = 1500, 500


def f(name, n):
    return ImageFont.truetype(str(FONTS / name), n * S)


im = Image.new("RGB", (W * S, H * S), "#0E0E0E")
d = ImageDraw.Draw(im)
R = lambda x0, y0, x1, y1, c: d.rectangle([x0 * S, y0 * S, x1 * S - 1, y1 * S - 1], fill=c)
T = lambda x, y, t, fo, c, a="ls": d.text((x * S, y * S), t, font=fo, fill=c, anchor=a)

R(0, H - 14, W, H, "#D71920")
logo = Image.open(ROOT / "tools/gars-logo-1024.png").convert("RGBA").resize((210 * S, 210 * S), Image.LANCZOS)
im.paste(logo, (560 * S, 130 * S), logo)
x = 800
T(x, 236, "GAR'S FRONT OFFICE", f("BarlowCondensed-ExtraBoldItalic.ttf", 86), "#FFFFFF")
R(x, 258, x + 120, 266, "#D71920")
T(x, 318, "NBA DRAFT  ·  NBA GM  ·  CBB GM", f("BarlowCondensed-BoldItalic.ttf", 40), "#C8C9CC")
T(x, 362, "Big boards, scouting reports, mock drafts and front-office sims", f("BarlowCondensed-SemiBold.ttf", 28), "#8A8D91")
out = ROOT / "graphics" / "x-banner-gars-front-office.png"
im.save(out)
print(out, im.size)
