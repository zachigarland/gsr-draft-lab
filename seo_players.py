"""Search extras on every player page (Jan 1, 2027):
a Quick answers box near the top (NBA comparison, draft rank, size and position, school),
a matching FAQPage block in the page's structured data, and links to the players ranked
right around him and his teammates on the board. Safe to run more than once."""
import json, os, re, html, sys

TIERS = {"S": "All-Star / starter", "A": "Potential / rotational piece", "B": "Bench player",
         "C": "End of the roster", "D": "Drafted", "F": "G League"}

def slug(s):
    import unicodedata
    s = unicodedata.normalize("NFD", s); s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def load_board(site):
    t = open(os.path.join(site, "data/board.js")).read()
    t = t[t.index("{"):t.rindex("}") + 1]
    return json.loads(t)["BOARD"]

def qa_for(p):
    e = html.escape
    nm = p["name"]
    qs = []
    if p.get("boom") or p.get("proj"):
        parts = []
        if p.get("proj"): parts.append(f"the likely outcome is {p['proj']}")
        if p.get("boom"): parts.append(f"his ceiling is {p['boom']}")
        if p.get("bust"): parts.append(f"his floor is {p['bust']}")
        qs.append((f"Who is {nm}'s NBA comparison?", f"On my board, {', '.join(parts[:-1]) + (' and ' if len(parts) > 1 else '') + parts[-1]}."))
    tier = TIERS.get(p.get("tier"), "")
    qs.append((f"Where does {nm} rank in the 2027 NBA Draft?",
               f"{nm} is No. {p['rank']} on the Gar's Front Office 2027 NBA Draft big board" + (f", in Tier {p['tier']} ({tier})." if tier else ".")))
    size = ", ".join(x for x in [p.get("ht"), (str(p.get("wt")) + "-pound") if p.get("wt") else ""] if x)
    qs.append((f"What position does {nm} play?",
               f"{nm} is a {size + ' ' if size else ''}{p.get('pos', '')} at {p.get('team', '')}" + (f", age {p['age']:.1f} on draft night." if isinstance(p.get('age'), (int, float)) else ".")))
    return qs

def patch_page(path, p, board):
    h = open(path).read()
    h = re.sub(r'<section class="sec qa" id="qa">.*?</section>', '', h, flags=re.S)
    h = re.sub(r'<section class="sec" id="near">.*?</section>', '', h, flags=re.S)
    qs = qa_for(p)
    box = '<section class="sec qa" id="qa"><h2>Quick answers</h2><dl>' + "".join(
        f"<dt>{html.escape(q)}</dt><dd>{html.escape(a)}</dd>" for q, a in qs) + "</dl></section>"
    i = h.find('<section class="sec"')
    if i < 0: return False
    h = h[:i] + box + h[i:]
    # nearby ranks and teammates
    near = [x for x in board if x is not p and abs(x["rank"] - p["rank"]) <= 3]
    mates = [x for x in board if x is not p and x.get("team") == p.get("team")]
    link = lambda x: f'<a href="../{slug(x["name"])}/">{x["rank"]}. {html.escape(x["name"])}</a>'
    nb = '<section class="sec" id="near"><h2>Around him on the board</h2><p>' + " · ".join(link(x) for x in near) + "</p>"
    if mates: nb += f"<h3>{html.escape(p.get('team',''))} teammates on the board</h3><p>" + " · ".join(link(x) for x in mates) + "</p>"
    nb += '<p class="small"><a href="../../">Full 2027 big board</a> · <a href="../../mock/">Mock draft simulator</a> · <a href="../../daily/">Guess the Prospect</a></p></section>'
    j = h.rfind("</main>")
    h = h[:j] + nb + h[j:] if j > 0 else h
    # FAQ in the structured data graph
    m = re.search(r'(<script type="application/ld\+json">)(.*?)(</script>)', h, re.S)
    if m:
        try:
            ld = json.loads(m.group(2))
            g = ld.get("@graph", [ld])
            g = [x for x in g if x.get("@type") != "FAQPage"]
            g.append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qs]})
            ld = {"@context": "https://schema.org", "@graph": g}
            h = h[:m.start(2)] + json.dumps(ld, ensure_ascii=False) + h[m.end(2):]
        except Exception:
            pass
    if ".qa dl" not in h:
        h = h.replace("</style>", ".qa dl{margin:0}.qa dt{font-weight:700;margin-top:8px}.qa dd{margin:2px 0 0}#near p{line-height:1.8}\n</style>", 1)
    open(path, "w").write(h)
    return True

def run(site):
    board = load_board(site)
    n = 0
    for p in board:
        f = os.path.join(site, "players", slug(p["name"]), "index.html")
        if os.path.exists(f) and patch_page(f, p, board): n += 1
    return n

if __name__ == "__main__":
    print(run(sys.argv[1] if len(sys.argv) > 1 else "site"), "player pages")
