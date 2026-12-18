# Matches audio/english-map.txt lines to a whisper word transcript of the English recording, then cuts audio/en/<id>.mp3
# and writes audio/english-timestamps.txt. Run: python audio/align-english.py <recording.mp3> <words.json>
# words.json = [[start, end, word], ...] from faster-whisper (word_timestamps=True).
import json, os, re, subprocess, sys
from difflib import SequenceMatcher

src, words_file = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split()

def say(n):  # whisper writes some numbers as digits; the script spells them out
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10 - 2] + ('' if n % 10 == 0 else ONES[n % 10])
    if n < 1000: return ONES[n // 100] + 'hundred' + ('' if n % 100 == 0 else 'and' + say(n % 100))
    return str(n)

assert say(250) == 'twohundredandfifty' and say(45) == 'fortyfive'

def norm(s):  # letters only, so "A D" and "AD", "H.C.F." and "HCF" compare equal
    s = s.lower().replace('°', ' degrees ').replace('%', ' percent ').replace('π', ' pi ').replace('²', ' squared ').replace('√', ' root ').replace('/', ' over ')
    s = re.sub(r'\d+', lambda m: say(int(m.group())), s)
    return re.sub(r'[^a-z]', '', s)

rows = [l.split(' | ') for l in open(os.path.join(here, 'english-map.txt'), encoding='utf-8').read().splitlines() if l and not l.startswith('# ')]
words = json.load(open(words_file, encoding='utf-8'))
wn = [norm(w[2]) for w in words]

# spoken section headers ("Section 16, Probability Lab, lines 215 to 232") repeat the game title: never match inside one
blocked = [False] * len(words)
for i, t in enumerate(wn):
    if t != 'section': continue
    j = next((k for k in range(i, min(i + 10, len(words))) if wn[k].startswith('line')), None)
    if j is None: continue
    j += 1
    while j < len(words) and (re.search(r'\d', words[j][2]) or wn[j] == 'to'): j += 1
    for k in range(i, j): blocked[k] = True
cum = [0]
for b in blocked: cum.append(cum[-1] + b)
print(f'{sum(blocked)} header words skipped')

# silences, to cut between lines instead of at whisper's word edges
log = subprocess.run(['ffmpeg', '-hide_banner', '-i', src, '-af', 'silencedetect=noise=-38dB:d=0.25', '-f', 'null', '-'], capture_output=True, text=True).stderr
sil = list(zip([float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]))

def best(line, cur, window=80):
    target, n = norm(line), len(line.split())
    top = (0, cur, cur)
    for s in range(cur, min(cur + window, len(words))):
        for e in range(s + max(1, int(n * .6)), min(s + int(n * 1.5) + 3, len(words) + 1)):  # e is exclusive: allow the last word
            if cum[e] - cum[s]: break  # would include header words
            r = SequenceMatcher(None, target, ''.join(wn[s:e])).ratio()
            if r > top[0]: top = (r, s, e)
    return top

out, cur = [], 0
os.makedirs(os.path.join(here, 'en'), exist_ok=True)
for id_, line in rows:
    r, s, e = best(line, cur)
    w0, w1 = words[s][0], words[e - 1][1]
    lo = words[s - 1][1] if s else 0.0
    hi = words[e][0] if e < len(words) else w1 + 1.0
    # whisper's word edges can be ~0.4 s off, so cut in a pause near the gap between the lines' words;
    # nearest wins over longest, so the long pause after a short "Right!" inside a line is not taken
    dist = lambda p, x, y: max(0.0, p[0] - y, x - p[1])
    gap = lambda x, y: min((p for p in sil if p[1] > x - 0.3 and p[0] < y + 0.5), key=lambda p: dist(p, x, y) - 0.5 * (p[1] - p[0]), default=None)
    before, after = gap(lo, w0), gap(w1, hi)
    start = max(before[1] - 0.15, (before[0] + before[1]) / 2) if before else max(lo, w0 - 0.1)  # soft onsets (Y, T, S) sit below the silence threshold
    end = min(after[0] + 0.25, (after[0] + after[1]) / 2) if after else min(hi, w1 + 0.2)
    assert end - start > 0.5 * (w1 - w0), f'{id_}: cut {start:.2f}-{end:.2f} loses words {w0:.2f}-{w1:.2f}'
    heard = ''.join(w[2] for w in words[s:e]).strip()
    out.append((id_, start, end, r, heard, line))
    cur = e
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{start:.2f}', '-to', f'{end:.2f}', '-i', src,
                    '-af', 'afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k',  # mono speech: 48 kbps sounds the same and loads faster
                    os.path.join(here, 'en', f'{id_}.mp3')], check=True)

fmt = lambda t: f'{int(t // 60):02d}:{t % 60:05.2f}'
with open(os.path.join(here, 'english-timestamps.txt'), 'w', encoding='utf-8') as f:
    f.write('clip | start | end | match | heard in the recording\n')
    for id_, a, b, r, heard, _ in out: f.write(f'{id_} | {fmt(a)} | {fmt(b)} | {r:.2f} | {heard}\n')
weak = [x for x in out if x[3] < .85]
print(f'{len(out)} clips cut, {len(weak)} below 0.85 match:')
for id_, a, b, r, heard, line in weak: print(f'  {id_} {fmt(a)} {r:.2f}\n    script: {line}\n    heard:  {heard}')
