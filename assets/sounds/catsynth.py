"""고양이 소리 합성기 — 녹음 샘플 없이 수식만으로 만든다 (저작권 걱정 없음).
python3 catsynth.py <출력 폴더>
"""
import math
import sys
import wave
import numpy as np

SR = 44100
rng = np.random.default_rng(90)


def resonator(x, freqs, bw, sr=SR):
    """시간에 따라 주파수가 바뀌는 2극 공명 필터 (성도 포먼트)."""
    y = np.zeros_like(x)
    y1 = y2 = 0.0
    r = math.exp(-math.pi * bw / sr)
    for i in range(len(x)):
        th = 2 * math.pi * freqs[i] / sr
        a1 = 2 * r * math.cos(th)
        a2 = -r * r
        v = (1 - r) * x[i] + a1 * y1 + a2 * y2
        y2, y1 = y1, v
        y[i] = v
    return y


def onepole_lp(x, fc):
    a = math.exp(-2 * math.pi * fc / SR)
    y = np.zeros_like(x)
    p = 0.0
    for i in range(len(x)):
        p = (1 - a) * x[i] + a * p
        y[i] = p
    return y


def env_points(t, pts):
    xs, ys = zip(*pts)
    return np.interp(t, xs, ys)


def meow(dur=0.95):
    n = int(SR * dur)
    t = np.arange(n) / SR
    u = t / dur
    # 음높이: "먀-아-옹" 올라갔다 내려옴 + 비브라토 + 미세한 떨림
    f0 = env_points(u, [(0, 560), (0.18, 820), (0.45, 780), (0.8, 600), (1, 470)])
    f0 = f0 * (1 + 0.012 * np.sin(2 * np.pi * 6.2 * t)) * (1 + 0.004 * rng.standard_normal(n).cumsum() / 60)
    phase = np.cumsum(f0) / SR
    # 성대 펄스: 배음이 풍부한 비대칭 파형
    frac = phase % 1.0
    src = np.where(frac < 0.4, np.sin(np.pi * frac / 0.4) ** 2, 0.0)
    src = np.diff(src, prepend=0.0) * 40
    src += 0.06 * rng.standard_normal(n)  # 숨소리
    # 포먼트: m(닫힘) → a(열림) → o(둥글게) → ng
    F1 = env_points(u, [(0, 500), (0.15, 1100), (0.5, 1000), (0.8, 750), (1, 450)])
    F2 = env_points(u, [(0, 1800), (0.15, 1900), (0.5, 1600), (0.8, 1100), (1, 1000)])
    F3 = env_points(u, [(0, 3200), (0.3, 3400), (1, 3000)])
    out = resonator(src, F1, 160) * 1.0 + resonator(src, F2, 200) * 0.6 + resonator(src, F3, 300) * 0.25
    amp = env_points(u, [(0, 0), (0.06, 0.6), (0.18, 1), (0.7, 0.85), (0.9, 0.4), (1, 0)])
    return out * amp


def purr(dur=2.6):
    n = int(SR * dur)
    t = np.arange(n) / SR
    # 들숨·날숨 주기 (약 1.1초) : 날숨이 더 크고 음높이도 조금 다름
    breath_cycle = 1.15
    bp = (t % breath_cycle) / breath_cycle
    exhale = bp < 0.6
    rate = np.where(exhale, 25.0, 23.0)
    ph = np.cumsum(rate) / SR
    frac = ph % 1.0
    # 성대가 빠르게 닫혔다 열리는 '드르륵' 펄스
    pulse = np.exp(-frac * 9.0) * (1 - np.exp(-frac * 120))
    noise = rng.standard_normal(n)
    body = onepole_lp(noise * pulse, 380)
    body = onepole_lp(body, 380)
    buzz = onepole_lp(rng.standard_normal(n), 1400) * pulse * 0.12  # 살짝 거친 결
    sig = body + buzz
    breath_env = np.where(exhale, np.sin(np.pi * np.clip(bp / 0.6, 0, 1)) ** 0.6,
                          0.55 * np.sin(np.pi * np.clip((bp - 0.6) / 0.4, 0, 1)) ** 0.6)
    fade = env_points(t, [(0, 0), (0.15, 1), (dur - 0.3, 1), (dur, 0)])
    return sig * (0.25 + 0.75 * breath_env) * fade


def save_wav(path, x, peak=0.89):
    x = x - np.mean(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    # 끝 클릭 방지
    k = int(0.005 * SR)
    x[:k] *= np.linspace(0, 1, k)
    x[-k:] *= np.linspace(1, 0, k)
    pcm = (x * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    out = sys.argv[1]
    m = meow()
    m = np.concatenate([np.zeros(int(0.03 * SR)), m, np.zeros(int(0.08 * SR))])
    save_wav(f'{out}/cat-meow.wav', m)
    p = purr()
    p = p / (np.sqrt(np.mean(p ** 2)) + 1e-9)
    p = np.tanh(p * 0.45)  # 튀는 펄스를 눌러 전체를 고르게
    save_wav(f'{out}/cat-purr.wav', p, peak=0.85)
    print('ok')
