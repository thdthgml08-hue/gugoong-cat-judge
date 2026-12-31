# 노래(mp3)를 듣고 리듬게임 채보(json)를 자동으로 만드는 도구
#
# 쓰는 법:  pip install librosa
#           python3 make_chart.py 노래.mp3 채보.json [노트를_그만낼_초]
#
# 4줄용(charts)과 7줄용(charts7) 채보를 쉬움·보통·어려움·익스퍼트·마스터 다섯 개씩 만든다.
# BPM과 OFF(첫 마디가 시작하는 시간)는 곡마다 다르니 먼저 맞춰야 한다.
# '작은 쿠아'는 BPM 110, OFF 0.160초.
#   1분 버전:  python3 make_chart.py kua.mp3 kua.json 65.4
#   풀버전:    python3 make_chart.py kua-full.mp3 kua-full.json 158
# 작은 쿠아 → 채보 자동 생성
import librosa, numpy as np, json, sys
path, out = sys.argv[1], sys.argv[2]
NOTE_END = float(sys.argv[3]) if len(sys.argv) > 3 else 65.4   # 노트를 그만 낼 시간(초)
BPM, OFF = 110.0, 0.160
PER = 60 / BPM; SX = PER / 4
y, sr = librosa.load(path, sr=22050, mono=True)
DUR = len(y) / sr
hop = 128
yh, yp = librosa.effects.hpss(y)
oenv = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
def strength(t):
    i = int(round(t * sr / hop)); r = int(0.025 * sr / hop)
    return float(oenv[max(0, i - r):i + r + 1].max())
# 멜로디(목소리) 음높이
f0, voiced, _ = librosa.pyin(yh, fmin=130, fmax=1000, sr=sr, hop_length=512, frame_length=2048)
ft = librosa.times_like(f0, sr=sr, hop_length=512)
midi = np.where(voiced, librosa.hz_to_midi(np.nan_to_num(f0, nan=1.0)), np.nan)
def pitch_at(t, d=SX * 2):
    m = midi[(ft >= t) & (ft < t + d)]; m = m[~np.isnan(m)]
    return float(np.median(m)) if len(m) else None
def sustain(t, p):   # t부터 음이 얼마나 이어지나(초)
    if p is None: return 0
    i = np.searchsorted(ft, t + SX); n = 0
    while i + n < len(ft) and not np.isnan(midi[i + n]) and abs(midi[i + n] - p) < 1.3: n += 1
    return n * 512 / sr + SX
rms = librosa.feature.rms(y=y, hop_length=hop)[0]
nbars = int((NOTE_END - OFF) / (PER * 4)) + 1
def bar_t(b): return OFF + b * PER * 4
bar_e = np.array([rms[int(bar_t(b) * sr / hop):int(bar_t(b + 1) * sr / hop)].mean() for b in range(nbars)])
e = (bar_e - bar_e.min()) / (bar_e.max() - bar_e.min())
top = e >= np.percentile(e, 70)
section_start = [b for b in range(1, nbars) if bar_e[b] > bar_e[b - 1] * 1.25]

def chart(diff, nl=4):          # nl: 줄 수 (4 또는 7)
    weights = [1.0, 0.82, 0.66]
    lvmax = min(diff, 2)            # 익스퍼트·마스터도 16분음표까지
    picked = []
    for b in range(nbars):
        slots = []
        for s in range(16):
            t = bar_t(b) + s * SX
            if t > NOTE_END or t < 0.5: continue
            lv = 0 if s % 4 == 0 else 1 if s % 2 == 0 else 2
            if lv > lvmax: continue
            slots.append((strength(t) * weights[lv], t, s, lv))
        if not slots: continue
        mx = max(x[0] for x in slots)
        base = [2, 3, 5, 7, 9][diff]; extra = [2, 4, 6, 7, 7][diff]
        n = int(round(base + extra * e[b]))
        if b < 4: n = min(n, [1, 2, 3, 4, 5][diff])  # 전주는 살살
        floor = [0.25, 0.25, 0.25, 0.12, 0.04][diff]   # 이보다 약한 소리엔 노트를 안 둔다
        chosen = sorted([x for x in slots if x[0] > mx * floor], reverse=True)[:n]
        picked += sorted(chosen, key=lambda x: x[1])
    notes = []; lane = 1; prevp = None; run = 0
    for i, (_, t, s, lv) in enumerate(picked):
        p = pitch_at(t)
        if p is not None and prevp is not None:
            dp = p - prevp
            if nl == 4: size = 0 if abs(dp) < 0.7 else 1 if abs(dp) <= 4 else 2
            else: size = 0 if abs(dp) < 0.7 else 1 if abs(dp) <= 2 else 2 if abs(dp) <= 5 else 3
            step = size * (1 if dp > 0 else -1)
        else:
            step = [1, -1, 1, 0][i % 4]
        gapprev = t - notes[-1]['t'] if notes else 9
        mid = (nl - 1) / 2
        if step == 0 and gapprev < PER / 2 + 0.01: step = 1 if lane < mid else -1   # 빠른 연타는 옆 줄로
        run = run + 1 if step == 0 else 0
        if run >= 2: step = 1 if lane < mid else -1; run = 0
        lane += step
        if lane < 0: lane = min(1 - lane, nl - 1) if lane < -1 else 1
        if lane > nl - 1: lane = nl - 2
        if p is not None: prevp = p
        notes.append({'t': t, 'lane': lane, 'w': 1, 'end': 0, 'flick': 0, 's': s, 'p': p, 'lv': lv})
    for i, n in enumerate(notes):
        gap = (notes[i + 1]['t'] if i + 1 < len(notes) else NOTE_END + 1) - n['t']
        b = int((n['t'] - OFF) // (PER * 4))
        if n['s'] == 0 and (b in section_start or (top[b] and b % 2 == 0)):
            n['w'] = 2 if nl == 4 else 3; n['lane'] = min(n['lane'], nl - n['w']); continue
        sus = sustain(n['t'], n['p'])
        if diff >= 3:
            # 익스퍼트 이상: 다른 줄 노트와 겹쳐도 되는 롱노트 (한 손은 꾹, 다른 손은 톡톡). 같은 줄 다음 노트 전까지만
            same = next((m['t'] for m in notes[i + 1:] if m['lane'] == n['lane'] or (m['w'] > 1)), NOTE_END + 1) - n['t']
            if sus >= PER * 0.8 and same >= PER * 0.99:
                L = max(PER / 2, round(min(sus, same - SX * 2, PER * 2) / SX) * SX)
                n['end'] = round(n['t'] + L, 4); continue
            if gap >= PER * 0.49: n['flick'] = 1
            continue
        if gap >= PER * 0.99 and sus >= PER * 0.8:
            L = min(sus, gap - SX * 2, PER * 4)
            L = max(PER / 2, round(L / SX) * SX)
            n['end'] = round(n['t'] + L, 4); continue
        if gap >= PER * (2 if diff == 0 else 1.5 if diff < 3 else 1): n['flick'] = 1
    # 플릭이 몰리지 않게: 2마디에 하나
    last = -9
    space = PER * (8 if diff < 3 else 4)   # 익스퍼트 이상은 한 마디에 하나까지
    for n in notes:
        if n['flick']:
            if n['t'] - last < space: n['flick'] = 0
            else: last = n['t']
    out_notes = []
    for n in notes:
        out_notes.append([round(n['t'], 4), n['lane'], n['w'], n['end'], n['flick']])
        # 동시치기: 어려움은 센 마디 1·3박, 익스퍼트는 센 마디 모든 박, 마스터는 모든 마디 1·3박 + 센 마디 모든 박
        if diff >= 2 and n['w'] == 1 and not n['end'] and n['s'] % 4 == 0:
            b = int((n['t'] - OFF) // (PER * 4))
            on13 = n['s'] in (0, 8)
            want = (diff == 2 and top[b] and on13) or (diff == 3 and top[b]) or (diff == 4 and (top[b] or on13))
            if want: out_notes.append([round(n['t'], 4), (n['lane'] + nl // 2) % nl, 1, 0, 0])
    return out_notes

charts = [chart(d) for d in range(5)]
charts7 = [chart(d, 7) for d in range(5)]
for d, c in enumerate(charts7): print('7줄 diff', d, 'notes', len(c), 'lanes used', sorted(set(x[1] for x in c)))
for d, c in enumerate(charts):
    print('diff', d, 'notes', len(c), 'holds', sum(1 for x in c if x[3]), 'flicks', sum(x[4] for x in c), 'wide', sum(1 for x in c if x[2] > 1),
          'per sec %.2f' % (len(c) / NOTE_END))
json.dump({'bpm': BPM, 'offset': OFF, 'end': round(DUR, 3), 'charts': charts, 'charts7': charts7}, open(out, 'w'), separators=(',', ':'))
print('note_end', NOTE_END, 'voiced ratio %.2f' % np.mean(~np.isnan(midi[ft < NOTE_END])), 'sections', [round(bar_t(b), 2) for b in section_start])
