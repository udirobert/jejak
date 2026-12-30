import json

# sentence spans anchored to whisper segment offsets (corrected for concat boundaries)
SPANS = [
 ("This man owns several of these things.", 0.09, 2.46),
 ("And I am quoting —", 2.56, 3.60),
 ("Alexa ignores his basic commands.", 3.70, 6.52),
 ("Fails. Repeatedly.", 6.72, 8.84),
 ("And the Echo Dot has a 4.7 star rating.", 9.04, 12.10),
 ("204,000 reviews.", 12.30, 14.44),
 ("So I read the one-star reviews.", 14.64, 17.32),
 ("One in four owners rate this thing two stars or worse.", 17.52, 20.68),
 ("Won't connect to wifi.", 20.88, 22.60),
 ("Constantly disconnects.", 22.75, 24.36),
 ("Just stops working.", 24.56, 26.32),
 ("Forty bucks.", 26.52, 27.60),
 ("Half of the list price.", 27.70, 28.84),
 ("Ask yourself why.", 29.04, 30.36),
 ("You are not buying a smart speaker.", 30.56, 32.56),
 ("You are buying a one-in-four chance it drives you insane.", 32.76, 36.12),
 ("Jejak says wait.", 36.10, 37.14),
 ("Not pass — wait.", 37.36, 38.66),
 ("It reads the one-star reviews so you do not have to.", 38.97, 41.92),
 ("Five seconds.", 42.31, 43.13),
 ("Free.", 43.51, 43.80),
 ("No account.", 44.16, 44.84),
 ("Check yours at jejak dot base four four dot app.", 45.15, 48.30),
]

words = []
for si, (sent, s0, s1) in enumerate(SPANS):
    ws = sent.split()
    weights = [len(w) + 1 for w in ws]
    total = sum(weights)
    t = s0
    span = s1 - s0
    for w, wt in zip(ws, weights):
        dur = span * wt / total
        words.append({'sentence': si, 'word': w, 'start': round(t, 3), 'end': round(t + dur, 3)})
        t += dur

merged = []
i = 0
while i < len(words):
    w = words[i]
    if w['word'] == 'jejak' and w['sentence'] == 22:
        tail = [x for x in words if x['sentence'] == 22]
        merged.append({'sentence': 22, 'word': 'jejak.base44.app', 'start': w['start'], 'end': tail[-1]['end']})
        i += len(['dot', 'base', 'four', 'four', 'dot', 'app']) + 1
        continue
    merged.append(w)
    i += 1
words = merged

groups = []
cur = []
def flush():
    global cur
    if cur:
        groups.append({'words': cur, 'start': cur[0]['start'], 'end': cur[-1]['end']})
        cur = []
for w in words:
    if cur and cur[-1]['sentence'] != w['sentence']:
        flush()
    cur.append(w)
    if len(cur) >= 3 or w['word'] == 'jejak.base44.app':
        flush()
flush()
for g in groups:
    if len(g['words']) == 1 and g['words'][0]['word'] == 'jejak.base44.app':
        g['big'] = True

json.dump(groups, open('/Users/udingethe/Dev/products/jejak/video/echo-ugc/assets/groups.json', 'w'), indent=1)
print(len(groups), 'groups')
for g in groups:
    print(round(g['start'],2), '-', round(g['end'],2), ' '.join(w['word'] for w in g['words']), 'BIG' if g.get('big') else '')
