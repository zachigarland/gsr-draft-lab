"""Rewrite each report's 'outlets' line from the current outlet fields on the board."""
import json
W = '/home/claude/work/'
L = [('espn', 'ESPN'), ('br', 'B/R'), ('fs', 'FanSided'), ('tk', 'Tankathon'), ('sv', 'Vecenie'), ('tpm', 'TPM'), ('ndr', 'NDR'), ('cbs', 'CBS'), ('ho', 'HoopObsession')]
def run():
    b = json.load(open(W + 'board_current.json')); R = json.load(open(W + 'reports_all.json'))
    for p in b:
        r = R.get(p['name'])
        if not r: continue
        parts = [f"{lab} {p[k]}" for k, lab in L if p.get(k)]
        r['outlets'] = (", ".join(parts) + f". Consensus {p['consensus']}.") if parts else "Not on the outlet boards I track yet."
    json.dump(R, open(W + 'reports_all.json', 'w'), indent=1, ensure_ascii=False)
if __name__ == '__main__': run()
