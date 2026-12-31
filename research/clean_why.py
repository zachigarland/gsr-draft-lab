# Remove talk about Zach's own rank, tier or spot from write-ups. Applied as the last step of merge_scouts.
import re
SPOT=re.compile(r"I'm at \d+|Tier [SABCDF]\b|\bI have (him|them)\b|\bmy (top|board|list|rankings?)\b|\bin the (\d0s|1\d0s|2\d0s|late \d0s|high \d0s)\b|\b\d{2,3}0s\b|keeps? (him|them) (here|out|in|at|from|on|near|around)|\bsits? (here|near|at|in|just|right)\b|\bI moved (him|them)\b|\bI(?:'m| am)\b[^.]{0,25}\b(higher|lower|ahead|behind|above|below|in that range|in the middle|right there|toward the|at the back|in line|near the)\b|push for No\. 1|\bhe's (fourth|third|second|first)\b|\bmy No\.|\bI rank\b|\branked? him\b|\bmy biggest (gap|disagreement|riser|faller)|\bwhy he's (in|at|just|fourth|here|not|on)|\bI'd (move|have) him|\bI'll move him|\bmy (highest|lowest)\b|\bI'm (much |far |well )?(the )?(highest|lowest) on\b|\bout of my\b|\bon my board\b|\bthat range\b|\bthis range\b|\bpushes? him (up|down)|\bmove(d)? (him )?(up|down)\b|\bhere for now\b|\bfor now\b|\bwhy I'm\b|\bI'm (much |far |well |a little |a bit )?(lower|higher)\b|\bnear the bottom\b|\bat the bottom\b|\bthe reason he's\b|\bwhy he sits\b|\bwatch-list name\b|\bbefore I move\b|\bwhy he's here\b|\bmost of why\b|\bthe top spot\b|\bisn.t higher\b|\btop 30\b|\bto stay here\b|\bon almost every board\b|\bmy boldest\b|\bboldest call\b|\bmoved (back )?(up|down) to\b")
OUTN=r"(ESPN|B/R|B/R's|Bleacher|Tankathon|NBA Draft Room|NDR|Sam Vecenie|Vecenie|FanSided|HoopObsession|TPM|the TPM consensus|consensus|the outlets|outlets|Wasserman|Givony|Woo|Owen Jury|Rookie Scale|Draft Day HQ|CBS)"
OUT=re.compile(r"\b"+OUTN+r"\b|\b[Oo]utlets?\b|\bmock\b")
RANKY=re.compile(r"\b\d{1,3}(st|nd|rd|th)\b|\bbetween \d+|No outlet|top[- ]\d+\b|\bhas him\b|\bhave him\b|\bhad him\b|\bmocked\b|\bmock\b|\bin the (\d0s|high|late|low)")
def split(t): return [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z@"])',t.strip()) if s]
def fin(c):
    c=c.strip().rstrip(',;')
    if not c: return None
    c=c[0].upper()+c[1:]
    if not c.endswith(('.','!','?')): c+='.'
    return c
def salvage(s):
    m=re.search(r"\bbecause\b\s+(.*)",s)
    if m:
        c=m.group(1)
        if not re.match(r"(I |I'm|I've|I'd)",c) and len(c.split())>=4 and not SPOT.search(c): return fin(c)
    m=re.match(r"(.*?),? so (he's|I|he sits|I'm|I have)\b",s)
    if m and len(m.group(1).split())>=4 and not SPOT.search(m.group(1)): return fin(m.group(1))
    m=re.match(r"(.*?),? (which|and that)('s| is)? (keeps|is why|is the main reason|keep)\b",s)
    if m and len(m.group(1).split())>=4 and not SPOT.search(m.group(1)): return fin(m.group(1))
    m=re.match(r"(.*?) (keeps?|is the reason|are the reason|is why|are why) (him|he|they)\b",s)
    if m and len(m.group(1).split())>=2 and not SPOT.search(m.group(1)):
        subj=m.group(1); pl=bool(re.search(r"\band\b",subj)) or m.group(2) in ('keep','are the reason','are why')
        return fin(subj+(" hold him back" if pl else " holds him back"))
    m=re.match(r"(.*?),? but\b(.*)",s)
    if m and len(m.group(1).split())>=4 and not SPOT.search(m.group(1)): return fin(m.group(1))
    return None
def strip_outlet(s):
    m=re.match(r"(.*?),? (and|but) "+OUTN+r"\b.*",s)
    if m and len(m.group(1).split())>=4 and not OUT.search(m.group(1)): return fin(m.group(1))
    m=re.match(r"(.*?),? (and|but) (the )?(outlets|ESPN and Sam Vecenie|Only)\b.*",s)
    if m and len(m.group(1).split())>=4: return fin(m.group(1))
    return None
def clean_why(t):
    out=[]
    for s in split(t):
        if SPOT.search(s):
            c=salvage(s)
            if c and OUT.search(c) and RANKY.search(c): c=strip_outlet(c)
            if c: out.append(c)
            continue
        if (OUT.search(s) and RANKY.search(s)) or re.search(r"No outlet",s):
            c=strip_outlet(s)
            if c: out.append(c)
            continue
        out.append(s)
    return ' '.join(out)
def clean_other(t):
    keep=re.compile(r"\bspot in (an|a) (NBA )?rotation\b|least efficient|biggest riser|top 20 if he declares")
    return ' '.join(s for s in split(t) if not SPOT.search(s) or keep.search(s))
