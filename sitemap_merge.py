"""Copy the pipeline's sitemap into the site without dropping sections other chats own (nba/, cbb-gm/, ...).
Old entries are kept when their first path segment is one the pipeline's sitemap doesn't cover."""
import re
BASE = 'https://zachigarland.github.io/gsr-draft-lab/'
def _urls(t): return re.findall(r'<url>.*?</url>', t, re.S)
def _seg(u):
    loc = re.search(r'<loc>([^<]*)', u).group(1)
    return loc[len(BASE):].split('/')[0] if loc.startswith(BASE) else loc
def merge(new_path, dst_path, old_text=None):
    new = open(new_path).read()
    try: old = old_text if old_text is not None else open(dst_path).read()
    except FileNotFoundError: old = ''
    own = {_seg(u) for u in _urls(new)}
    keep = [u for u in _urls(old) if _seg(u) not in own and _seg(u) != '']
    out = new.replace('</urlset>', ''.join('  ' + u + '\n' for u in keep) + '</urlset>') if keep else new
    open(dst_path, 'w').write(out)
    return len(keep)
