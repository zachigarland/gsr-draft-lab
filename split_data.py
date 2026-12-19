"""Move the big data blocks out of the board page into data/*.js so the page itself is small.

Usage: python3 split_data.py <site_dir>
  Reads <site_dir>/index.html, writes <site_dir>/data/board.js and <site_dir>/data/extra.js,
  and rewrites index.html to load them. Safe to run twice (does nothing if already split).

data/board.js  -> window.GSR_DATA = {"date": "...", "BOARD": [...], "TEAMCOL": {...}}
                  Small enough for other pages: tools.js GSR.loadBoard and the shell.js search read it.
data/extra.js  -> Object.assign(window.GSR_DATA, {"DB27": ..., "REPORTS": ..., ...})
                  Everything else the board page needs (reports, 2026 grades data).
"""
import hashlib, json, os, re, sys

BOARD_KEYS = ("BOARD", "TEAMCOL")
MIN_SIZE = 3000  # only move blocks bigger than this (characters)


def split(site_dir):
    path = os.path.join(site_dir, "index.html")
    h = open(path, encoding="utf-8").read()
    if "data/board.js" in h:
        print("split_data: already split")
        return
    # the page's main inline script is the one that defines BOARD
    i = h.index("const BOARD = ")
    a = h.rindex("<script>", 0, i)
    b = h.index("</script>", i)
    js = h[a + len("<script>"):b]

    moved = {}
    def take(m):
        name, val = m.group(2), m.group(3)
        if name in BOARD_KEYS or len(val) >= MIN_SIZE:
            try:
                moved[name] = json.loads(val)
            except ValueError:
                return m.group(0)
            return f"{m.group(1)} {name} = GSR_DATA.{name};"
        return m.group(0)
    js = re.sub(r"^(const|let) ([A-Za-z0-9_]+) = ([\[{\"].*);$", take, js, flags=re.M)
    missing = [k for k in BOARD_KEYS if k not in moved]
    if missing:
        raise SystemExit(f"split_data: could not find {missing}")

    dm = re.search(r"up to date ([A-Z][a-z]{2} \d{1,2}, \d{4})", h)
    board = {"date": dm.group(1) if dm else ""}
    board.update({k: moved[k] for k in BOARD_KEYS})
    extra = {k: v for k, v in moved.items() if k not in BOARD_KEYS}

    os.makedirs(os.path.join(site_dir, "data"), exist_ok=True)
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    board_js = "window.GSR_DATA = " + dump(board) + ";\n"
    extra_js = "Object.assign(window.GSR_DATA, " + dump(extra) + ");\n"
    open(os.path.join(site_dir, "data", "board.js"), "w", encoding="utf-8").write(board_js)
    open(os.path.join(site_dir, "data", "extra.js"), "w", encoding="utf-8").write(extra_js)
    v = lambda s: hashlib.md5(s.encode()).hexdigest()[:8]
    tags = (f'<script src="data/board.js?v={v(board_js)}"></script>\n'
            f'<script src="data/extra.js?v={v(extra_js)}"></script>\n')
    # preload hints so the browser starts both downloads while it reads the head
    pre = (f'<link rel="preload" href="data/board.js?v={v(board_js)}" as="script">'
           f'<link rel="preload" href="data/extra.js?v={v(extra_js)}" as="script">\n')
    h = h[:a] + tags + "<script>" + js + h[b:]
    h = h.replace("</head>", pre + "</head>", 1)
    open(path, "w", encoding="utf-8").write(h)
    kb = lambda s: len(s.encode()) // 1024
    print(f"split_data: index.html {kb(h)} KB, board.js {kb(board_js)} KB, extra.js {kb(extra_js)} KB, moved {sorted(moved)}")


if __name__ == "__main__":
    split(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/work/site")
