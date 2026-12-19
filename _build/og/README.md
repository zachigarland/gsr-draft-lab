# Share graphics (brand look, Dec 19, 2026)

- `bigboard.py --date "Dec 15, 2026" [--dark]`: top-30 big board for X with tier headers. Reads `const BOARD` from index.html. Writes to graphics/.
- `xbanner.py`: X header banner, 1500x500 at 2x. Writes graphics/x-banner-gars-front-office.png.
- `fonts/`: Barlow Condensed (OFL, see OFL.txt) converted from tools/fonts for Pillow.

Browser-made graphics (mock, lottery, board builder, compare) share the header and footer in tools/tools.js (GSR.drawHeader, GSR.drawFooter, GSR.gfx, GSR.gfxDark).
