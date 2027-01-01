"""Jan 1, 2027 cleanup on the board page: title without a month, the ANOTHER YEAR note folded away,
so players show in the first screen. Runs last in build_site_daily.py."""
import re
def patch(h):
    h = re.sub(r'2027 Big Board <span>[A-Za-z]+ Update</span>', '2027 NBA Draft <span>Big Board</span>', h)
    h = re.sub(r"Gar's (?:Scouting Report|Front Office): 2027 Big Board, [A-Za-z]+ Update", "Gar's Front Office: 2027 NBA Draft Big Board", h)
    h = h.replace('<p class="retnote"><span class="rett" style="margin:0 6px 0 0">ANOTHER YEAR</span>',
                  '<details class="retnote"><summary>How to read the board: the <span class="rett" style="margin:0 4px">ANOTHER YEAR</span> tag</summary>', 1)
    h = re.sub(r'(<details class="retnote">.*?)</p>', r'\1</details>', h, count=1, flags=re.S)
    if '.retnote summary' not in h:
        h = h.replace('.retnote{', '.retnote summary{cursor:pointer;font-weight:600}\n.retnote[open] summary{margin-bottom:6px}\n.retnote{', 1)
    h = h.replace("Gar's Scouting Report", "Gar's Front Office").replace("Gar&#39;s Scouting Report", "Gar&#39;s Front Office").replace("Gar’s Scouting Report", "Gar’s Front Office")
    return h
if __name__ == "__main__":
    import sys
    for f in sys.argv[1:]:
        s = open(f).read(); open(f, "w").write(patch(s))
