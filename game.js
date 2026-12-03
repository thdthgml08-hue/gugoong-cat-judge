/* 구공이 90점 채점소 — v3 사이드뷰 엔진
   집 안 → 골목 → 편의점 → 공원, 직접 걸어가 관찰하고 머리 위에 점수를 띄운다.
   장소에 들어설 때 가끔 한 컷 이벤트가 레터박스로 뜬다. */

(() => {
  'use strict';

  /* ─────────────── 도우미 ─────────────── */
  const $ = (sel, root = document) => root.querySelector(sel);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (n) => Math.floor(Math.random() * n);

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const store = {
    get(key, fallback) {
      try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 사생활 모드 */ }
    }
  };

  /* ─────────────── 소리 ─────────────── */
  const Sound = (() => {
    let actx = null;
    let on = store.get('gugoong.sound', true) !== false;

    function ac() {
      if (!actx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        actx = new C();
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    }

    function tone(opt) {
      if (!on) return;
      const a = ac(); if (!a) return;
      const { freq = 440, dur = 0.15, type = 'square', vol = 0.05, slide = 0, delay = 0 } = opt;
      const t0 = a.currentTime + delay;
      const osc = a.createOscillator();
      const gain = a.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(a.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }

    function noise(dur = 0.12, vol = 0.05, fc = 1400) {
      if (!on) return;
      const a = ac(); if (!a) return;
      const len = Math.floor(a.sampleRate * dur);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource();
      src.buffer = buf;
      const bp = a.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fc;
      const g = a.createGain();
      g.gain.value = vol;
      src.connect(bp).connect(g).connect(a.destination);
      src.start();
    }

    let stepAt = 0;
    return {
      isOn: () => on,
      set(v) { on = !!v; store.set('gugoong.sound', on); },
      tap() { tone({ freq: 540, dur: 0.05, type: 'square', vol: 0.025 }); },
      step(now) {
        if (now - stepAt < 260) return;
        stepAt = now;
        noise(0.05, 0.03, 900);
      },
      sniff() { noise(0.14, 0.05, 1600); tone({ freq: 300, dur: 0.08, type: 'sine', vol: 0.02, slide: 120 }); },
      slap() { tone({ freq: 160, dur: 0.1, type: 'square', vol: 0.08, slide: -60 }); noise(0.05, 0.04, 700); },
      ok() { [660, 880, 1175].forEach((f, i) => tone({ freq: f, dur: 0.12, type: 'triangle', vol: 0.055, delay: i * 0.065 })); },
      ng() { tone({ freq: 220, dur: 0.16, type: 'sawtooth', vol: 0.045, slide: -80 }); tone({ freq: 150, dur: 0.2, type: 'square', vol: 0.035, delay: 0.11 }); },
      miss() { tone({ freq: 320, dur: 0.32, type: 'sine', vol: 0.045, slide: -190 }); },
      meow() {
        tone({ freq: 620, dur: 0.11, type: 'triangle', vol: 0.06, slide: 260 });
        tone({ freq: 900, dur: 0.17, type: 'triangle', vol: 0.045, slide: -320, delay: 0.1 });
      },
      door() { noise(0.25, 0.05, 500); tone({ freq: 180, dur: 0.2, type: 'sine', vol: 0.03, slide: -60 }); },
      cut() {
        tone({ freq: 200, dur: 0.26, type: 'sine', vol: 0.05, slide: -70 });
        tone({ freq: 720, dur: 0.5, type: 'triangle', vol: 0.028, delay: 0.16 });
        noise(0.34, 0.03, 640);
      },
      win() { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.17, type: 'triangle', vol: 0.05, delay: i * 0.1 })); }
    };
  })();

  /* ─────────────── 이미지 ─────────────── */
  const SPRITE_H = 76;      // 사람 스프라이트 높이 (논리 픽셀 · 무대 135의 56%)
  const CAT_H = 34;         // 구공이(팻말 포함) 높이 — 사람 허리 아래, 고양이 비율
  const ZOOM = 1.45;        // 배경 확대 배율 (바닥선 고정) — 사람이 커진 만큼 방·골목도 당겨 본다
  const humanH = (scale) => SPRITE_H * (scale || 1);

  const IMG = {
    cat: null,          // 원본 — 왼쪽을 보는 모습
    catRight: null,     // 반전본 — 오른쪽을 보는 모습('90' 글자는 바로 서게 다듬음)
    people: {}
  };

  function loadImage(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  /* ─────────────── 무대 ─────────────── */
  const VIEW_W = 240, VIEW_H = 135;
  const FLOOR_IN = 118, FLOOR_OUT = 120;
  /* 장소마다 바닥선·세계 폭·인간이 서는 자리·HUD 이름을 따로 둔다. */
  const PLACES = {
    in:    { label: '집 안',     floor: FLOOR_IN,  world: 470, spots: [96, 214, 318, 404] },
    out:   { label: '골목',      floor: FLOOR_OUT, world: 600, spots: [110, 250, 390, 520] },
    shop:  { label: '편의점 앞', floor: FLOOR_OUT, world: 360, spots: [120, 280] },
    store: { label: '편의점',    floor: FLOOR_IN,  world: 340, spots: [150, 250] },
    park:  { label: '공원',      floor: FLOOR_OUT, world: 900, spots: [300, 520, 720] }
  };
  const floorOf = (p) => (PLACES[p] || PLACES.out).floor;
  const worldOf = (p) => (PLACES[p] || PLACES.out).world;
  const SHOP_DOOR = 232;          // 편의점 앞 장면의 자동문 (세계 좌표)
  const STORE_EXIT = 30;          // 편의점 안 출입문 (세계 좌표)

  const Scene = (() => {
    const cv = $('#scene');
    const ctx = cv.getContext('2d');
    let scale = 1;          // 논리 픽셀 → 캔버스 장치 픽셀
    let lastFit = 0;

    /* 무대 크기 × devicePixelRatio 로 캔버스 내부 해상도를 맞춘다.
       논리 좌표계(240×135)는 그대로 두고 그리기 행렬만 확대해, 레티나 화면에서도
       배경과 캐릭터가 뭉개지지 않게 그린다. */
    function fitCanvas(now) {
      if (now && now - lastFit < 400) return;   // 레이아웃 측정은 가끔만
      lastFit = now || 0;
      const rect = cv.getBoundingClientRect();
      const cssW = rect.width;
      if (!cssW) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const target = Math.max(1, Math.round(cssW * dpr));
      if (cv.width === target) return;
      scale = target / VIEW_W;
      cv.width = target;
      cv.height = Math.round(VIEW_H * scale);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    }

    let mode = 'in';
    let theme = DAYS[0].theme;
    let world = null;
    let props = {};          // 게임 쪽 장소 변화 (예: 떨어진 상자)

    const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };

    function shade(hex, amt) {
      const n = parseInt(hex.slice(1), 16);
      const r = clamp(((n >> 16) & 255) + amt, 0, 255);
      const g = clamp(((n >> 8) & 255) + amt, 0, 255);
      const b = clamp((n & 255) + amt, 0, 255);
      return `rgb(${r},${g},${b})`;
    }

    function circle(cx, cy, r, color) {
      ctx.fillStyle = color;
      for (let dy = -r; dy <= r; dy++) {
        const dx = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
        ctx.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1);
      }
    }

    /* ── 방 안 ── */
    function buildInterior(seed) {
      const r = mulberry32(seed);
      const far = [];
      let x = -6;
      while (x < PLACES.in.world + 20) {
        const w = 18 + Math.round(r() * 16);
        far.push({ x, w, h: 24 + Math.round(r() * 30), tone: Math.round(r() * 2) });
        x += w + 2;
      }
      const dust = [];
      for (let i = 0; i < 26; i++) {
        dust.push({ x: r() * PLACES.in.world, y: 26 + r() * 76, s: 0.4 + r() });
      }
      return { far, dust };
    }

    function drawInterior(cam, t) {
      const wallTop = '#f2e0c4', wallStripe = '#f6e8d0';
      ctx.fillStyle = wallTop;
      ctx.fillRect(0, 0, VIEW_W, 104);

      // 벽지 줄무늬
      const stripeOffset = -(cam % 16);
      for (let x = stripeOffset; x < VIEW_W; x += 16) {
        P(x, 0, 2, 96, wallStripe);
      }
      // 벽지 꽃무늬
      for (let wx = Math.floor(cam / 24) * 24; wx < cam + VIEW_W + 24; wx += 24) {
        const sx = wx - cam;
        P(sx, 22, 2, 2, 'rgba(190,150,110,.35)');
        P(sx + 1, 46, 2, 2, 'rgba(190,150,110,.28)');
        P(sx + 5, 70, 2, 2, 'rgba(190,150,110,.28)');
      }

      // 창문 (세계 좌표 x 34..116)
      const wx = 34 - cam;
      if (wx < VIEW_W && wx + 84 > 0) {
        P(wx - 4, 22, 92, 70, '#c9a273');
        const g = ctx.createLinearGradient(0, 26, 0, 86);
        g.addColorStop(0, theme.skyTop);
        g.addColorStop(1, theme.skyBottom);
        ctx.fillStyle = g;
        ctx.fillRect(wx, 26, 84, 60);
        // 창밖
        circle(wx + 62, 42, 5, theme.sun);
        P(wx + 8, 66, 30, 12, 'rgba(255,250,235,.35)');
        P(wx + 40, 60, 26, 18, 'rgba(255,250,235,.25)');
        // 창틀
        P(wx + 40, 26, 3, 60, '#c9a273');
        P(wx, 54, 84, 3, '#c9a273');
        P(wx - 2, 24, 88, 2, '#e0be93');
        // 커튼
        P(wx - 10, 20, 12, 68, '#d8a08a');
        P(wx - 10, 20, 12, 3, '#c2886f');
        P(wx + 82, 20, 12, 68, '#d8a08a');
        P(wx + 82, 20, 12, 3, '#c2886f');
        // 창턱 화분
        P(wx + 6, 84, 10, 6, '#b8763f');
        P(wx + 8, 78, 2, 7, '#4f7a4a');
        P(wx + 5, 80, 4, 2, '#5f8a55');
        P(wx + 11, 77, 4, 2, '#6c9a5e');
      }

      // 걸린 그림
      const p1 = 130 - cam;
      P(p1, 34, 26, 20, '#8a6a4a');
      P(p1 + 2, 36, 22, 16, '#e8d3ae');
      P(p1 + 6, 40, 8, 8, '#9c8b6a');
      const p2 = 236 - cam;
      P(p2, 30, 20, 26, '#8a6a4a');
      P(p2 + 2, 32, 16, 22, '#dfe7d8');

      // 벽 하단 몰딩
      P(0, 96, VIEW_W, 3, '#d3b38a');
      P(0, 99, VIEW_W, 5, '#bf9a6e');
      P(0, 103, VIEW_W, 1, 'rgba(90,60,35,.22)');

      // 바닥
      P(0, 104, VIEW_W, 31, '#c89a68');
      for (let wx2 = Math.floor(cam / 22) * 22; wx2 < cam + VIEW_W + 22; wx2 += 22) {
        P(wx2 - cam, 104, 1, 31, 'rgba(120,80,45,.12)');
      }
      for (let y = 112; y < 135; y += 9) P(0, y, VIEW_W, 1, 'rgba(120,80,45,.08)');

      // 러그
      const rx = 150 - cam;
      P(rx, 108, 130, 22, '#c98a7a');
      P(rx + 5, 111, 120, 16, '#e6bda9');
      P(rx + 14, 114, 102, 10, '#c98a7a');

      // 소파
      const sx = 262 - cam;
      P(sx, 74, 74, 34, '#7d9c8a');
      P(sx + 4, 78, 66, 18, '#8fae9a');
      P(sx, 100, 74, 12, '#6b8a78');
      P(sx - 4, 78, 6, 30, '#6b8a78');
      P(sx + 72, 78, 6, 30, '#6b8a78');
      P(sx + 8, 92, 26, 8, '#a9c4b2');
      P(sx + 40, 92, 26, 8, '#a9c4b2');

      // 탁자
      const tx = 186 - cam;
      P(tx, 100, 44, 5, '#a9743f');
      P(tx + 3, 105, 4, 12, '#8a5c30');
      P(tx + 37, 105, 4, 12, '#8a5c30');
      P(tx + 12, 96, 6, 5, '#e8d6b4');
      P(tx + 14, 94, 3, 3, '#d9c39c');

      // 캣타워
      const cx2 = 350 - cam;
      P(cx2, 58, 26, 60, '#c9b48f');
      P(cx2 - 4, 112, 34, 6, '#b09a75');
      P(cx2 + 2, 92, 22, 6, '#b09a75');
      P(cx2 + 4, 84, 6, 10, '#a89070');
      P(cx2 + 18, 74, 6, 10, '#a89070');
      P(cx2 + 3, 52, 20, 7, '#d9c8a5');

      // 책장
      const bx = 392 - cam;
      P(bx, 62, 34, 56, '#96683c');
      for (let i = 0; i < 3; i++) {
        P(bx + 2, 66 + i * 17, 30, 14, '#7c5330');
        for (let j = 0; j < 6; j++) {
          P(bx + 4 + j * 5, 68 + i * 17, 3, 10, ['#b1544c', '#5f8a86', '#c99b5a', '#8a7bb5'][(i + j) % 4]);
        }
      }

      // 문 (골목으로 나가는 문)
      const dx = 432 - cam;
      P(dx, 56, 38, 62, '#9a6b3c');
      P(dx + 3, 60, 32, 58, '#b07f4a');
      P(dx + 6, 64, 26, 22, '#8a5c30');
      P(dx + 8, 66, 22, 18, '#c79a63');
      P(dx + 30, 90, 3, 3, '#f0d79a');
      P(0, 0, 0, 0, '#000');

      // 먼지 (빛줄기 속)
      for (const d of world.dust) {
        const x = d.x - cam * 0.9;
        if (x < -4 || x > VIEW_W + 4) continue;
        const y = d.y + Math.sin(t * 0.0006 + d.x) * 3;
        P(x, y, 1, 1, 'rgba(255,255,255,.45)');
      }

      // 햇빛
      ctx.fillStyle = 'rgba(255,236,190,0.16)';
      ctx.beginPath();
      ctx.moveTo(wx + 10, 26);
      ctx.lineTo(wx + 60, 26);
      ctx.lineTo(wx + 120, 135);
      ctx.lineTo(wx + 20, 135);
      ctx.closePath();
      ctx.fill();
    }

    /* ── 골목 ── */
    function buildAlley(seed) {
      const r = mulberry32(seed);
      const far = [];
      let x = -6;
      while (x < PLACES.out.world + 30) {
        const w = 16 + Math.round(r() * 16);
        far.push({ x, w, h: 20 + Math.round(r() * 30), tone: Math.round(r() * 2) });
        x += w + 2;
      }
      const near = [];
      x = -10;
      while (x < PLACES.out.world + 39) {
        const w = 26 + Math.round(r() * 20);
        near.push({
          x, w, h: 26 + Math.round(r() * 14),
          awning: r() > 0.45,
          awningColor: ['#c96f5a', '#5f8a86', '#c99b5a', '#8a7bb5'][Math.round(r() * 3)],
          door: r() > 0.3,
          sign: r() > 0.55
        });
        x += w + 2;
      }
      const clouds = [];
      for (let i = 0; i < 5; i++) clouds.push({ x: r() * 300, y: 8 + r() * 26, s: 0.8 + r() * 0.8, v: 1.2 + r() * 1.6 });
      const speckles = [];
      for (let i = 0; i < 150; i++) {
        const y = 96 + Math.floor(r() * 26);
        speckles.push({ x: Math.floor(r() * (PLACES.out.world + 40)), y, w: (y - 96) / 26 > 0.5 ? 2 : 1, c: r() > 0.5 ? 'rgba(120,95,65,.13)' : 'rgba(255,250,235,.30)' });
      }
      return { far, near, clouds, speckles };
    }

    function drawAlley(cam, t) {
      const g = ctx.createLinearGradient(0, 0, 0, 70);
      g.addColorStop(0, theme.skyTop);
      g.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, 76);

      circle(theme.sunX + 10, theme.sunY, 7, theme.sun);

      for (const c of world.clouds) {
        c.x -= c.v * 0.03;
        if (c.x < -34) c.x = PLACES.out.world;
        const sx = c.x - cam * 0.2;
        if (sx < -34 || sx > VIEW_W + 10) continue;
        ctx.fillStyle = 'rgba(255,252,244,0.85)';
        P(sx, c.y, 14 * c.s, 4 * c.s, 'rgba(255,252,244,.85)');
        P(sx + 3, c.y - 3, 8 * c.s, 4 * c.s, 'rgba(255,252,244,.85)');
        P(sx + 8, c.y - 1, 6 * c.s, 3 * c.s, 'rgba(255,252,244,.85)');
      }

      // 먼 건물
      for (const b of world.far) {
        const sx = b.x - cam * 0.38;
        if (sx + b.w < -4 || sx > VIEW_W + 4) continue;
        const top = 76 - b.h;
        const tone = [shade(theme.far, 6), shade(theme.far, -4), shade(theme.far, 14)][b.tone % 3];
        P(sx, top, b.w, b.h, tone);
        P(sx, top, b.w, 2, shade(tone, 13));
        const cols = Math.max(1, Math.floor((b.w - 4) / 6));
        const rows = Math.max(1, Math.floor((b.h - 8) / 7));
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            const lit = theme.skyTop === '#6b5a86' && ((i * 7 + j * 3 + b.x) % 5 < 2);
            P(sx + 3 + i * 6, top + 5 + j * 7, 3, 3, lit ? '#ffd98a' : shade(tone, -14));
          }
        }
      }
      ctx.fillStyle = 'rgba(255,246,232,0.12)';
      ctx.fillRect(0, 0, VIEW_W, 80);

      // 가까운 상가
      for (const b of world.near) {
        const sx = b.x - cam * 0.72;
        if (sx + b.w < -6 || sx > VIEW_W + 6) continue;
        const base = 88;
        const top = base - b.h;
        P(sx, top, b.w, b.h, theme.wall);
        P(sx - 1, top - 1, b.w + 2, 3, theme.roof);
        P(sx - 1, top + 2, b.w + 2, 2, 'rgba(58,38,24,.10)');
        if (b.awning) {
          for (let i = 0; i < b.w - 2; i += 4) {
            P(sx + 1 + i, top + 4, 2, 5, b.awningColor);
            P(sx + 3 + i, top + 4, 2, 5, '#f3e6cd');
          }
        }
        if (b.sign) {
          P(sx + 4, top + 11, Math.min(b.w - 12, 14), 6, shade(b.awningColor, -6));
          P(sx + 6, top + 13, 3, 2, '#f8efdb');
          P(sx + 11, top + 13, 4, 2, '#f8efdb');
        }
        if (b.w > 28) {
          const wx = sx + 3, wy = base - 20, ww = Math.min(b.w - 18, 14);
          P(wx - 1, wy - 1, ww + 2, 14, shade(theme.wall, -20));
          P(wx, wy, ww, 12, 'rgba(255,250,232,.62)');
          P(wx + Math.floor(ww / 2), wy, 1, 12, shade(theme.wall, -14));
          P(wx, wy + 8, ww, 4, 'rgba(255,226,175,.62)');
        }
        if (b.door) {
          const dx2 = sx + b.w - 11;
          P(dx2 - 1, base - 19, 9, 19, shade(theme.wall, -26));
          P(dx2, base - 18, 7, 18, shade(theme.roof, 6));
        }
      }

      // 보도
      P(0, 88, VIEW_W, 47, theme.ground);
      ctx.fillStyle = 'rgba(90,70,50,0.10)';
      ctx.fillRect(0, 88, VIEW_W, 47);
      ctx.fillStyle = 'rgba(45,70,40,0.12)';
      ctx.fillRect(0, 88, VIEW_W, 5);
      for (const s of world.speckles) {
        const sx = s.x - cam;
        if (sx < -2 || sx > VIEW_W + 2) continue;
        if (s.y < 88) continue;
        P(sx, s.y, s.w, 1, s.c);
      }
      P(0, 112, VIEW_W, 2, shade(theme.ground, -14));
      P(0, 134, VIEW_W, 1, 'rgba(58,38,24,.16)');

      // 담장·수풀
      for (let wx2 = Math.floor((cam - 10) / 2) * 2; wx2 < cam + VIEW_W + 10; wx2 += 2) {
        const sx = wx2 - cam;
        const h = 4 + ((wx2 * 5) % 4);
        P(sx, 88 - h, 2, h, wx2 % 10 === 0 ? '#5f8f58' : '#4c7748');
      }
      P(0, 82, VIEW_W, 1, 'rgba(58,38,24,.10)');
      P(0, 88, VIEW_W, 1, 'rgba(40,60,35,.30)');

      // 나무 상자 더미 / 자전거 / 쓰레기통
      const bx2 = 150 - cam;
      if (bx2 > -30 && bx2 < VIEW_W) {
        P(bx2, 116, 13, 8, '#c09a68');
        P(bx2 + 1, 115, 11, 1, '#a37d4e');
        P(bx2 + 6, 116, 2, 8, '#e6d3ae');
        P(bx2 + 3, 108, 10, 7, '#c8a271');
        P(bx2 + 7, 108, 2, 7, '#e6d3ae');
      }
      // 이벤트로 떨어진 상자 (요새)
      if (props.box) {
        const ebx = 232 - cam;
        if (ebx > -30 && ebx < VIEW_W + 12) {
          P(ebx, 111, 16, 9, '#c8a271');
          P(ebx, 111, 16, 2, '#e6d3ae');
          P(ebx + 7, 111, 2, 9, '#e6d3ae');
          P(ebx + 2, 120, 12, 1, 'rgba(58,38,24,.16)');
        }
      }
      const bike = 214 - cam;
      if (bike > -40 && bike < VIEW_W + 10) {
        circle(bike + 6, 126, 5, '#5b5348');
        circle(bike + 6, 126, 3, theme.ground);
        circle(bike + 20, 126, 5, '#5b5348');
        circle(bike + 20, 126, 3, theme.ground);
        P(bike + 5, 120, 16, 1, '#7d7264');
        P(bike + 6, 114, 1, 7, '#7d7264');
        P(bike + 15, 112, 8, 1, '#7d7264');
        P(bike + 20, 112, 1, 8, '#7d7264');
      }
      const bin = 84 - cam;
      if (bin > -20 && bin < VIEW_W + 10) {
        P(bin, 116, 9, 12, '#7f8a76');
        P(bin - 1, 114, 11, 3, '#66705f');
        P(bin + 2, 120, 5, 1, 'rgba(255,255,255,.25)');
      }

      // 가로등
      const lx = 300 - cam;
      if (lx > -20 && lx < VIEW_W + 20) {
        P(lx, 52, 2, 66, '#6f6659');
        P(lx - 12, 52, 14, 2, '#6f6659');
        P(lx - 15, 54, 7, 5, '#f4d78a');
        P(lx - 15, 59, 7, 1, '#d9b461');
        circle(lx - 12, 56, 6, 'rgba(255,232,160,.16)');
      }
      // 우편함
      const mx = 40 - cam;
      if (mx > -20 && mx < VIEW_W) {
        P(mx, 100, 10, 13, '#7f9c8a');
        P(mx, 100, 10, 3, '#5f7a6a');
        P(mx + 2, 105, 5, 2, '#efe9d8');
        P(mx + 4, 113, 2, 5, '#5f7a6a');
      }
      // 화분
      const px2 = 470 - cam;
      if (px2 > -20 && px2 < VIEW_W + 20) {
        P(px2, 112, 10, 7, '#b8763f');
        P(px2 - 1, 110, 12, 3, '#cf8f52');
        const sw = Math.sin(t * 0.002) * 0.7;
        P(px2 + 5 + sw, 100, 2, 11, '#4f7a4a');
        P(px2 + 1 + sw, 102, 4, 2, '#5f8a55');
        P(px2 + 7 + sw, 99, 4, 2, '#6c9a5e');
      }
      // 지나가는 길고양이
      const kat = 350 - cam;
      if (kat > -30 && kat < VIEW_W + 30) {
        const walk = Math.sin(t * 0.0011) * 26;
        const kx = kat + walk;
        P(kx, 120, 12, 6, '#9c8b78');
        P(kx + 10, 116, 6, 6, '#9c8b78');
        P(kx + 11, 113, 2, 3, '#9c8b78');
        P(kx + 15, 113, 2, 3, '#9c8b78');
        P(kx + 14, 118, 1, 1, '#3a2f28');
        P(kx, 126, 2, 3, '#8a7a68');
        P(kx + 9, 126, 2, 3, '#8a7a68');
      }

      // 저녁 물결
      if (theme.skyTop === '#6b5a86') {
        ctx.fillStyle = 'rgba(120,60,80,0.12)';
        ctx.fillRect(0, 60, VIEW_W, 75);
      }
    }

    /* ── 편의점 앞 (골목 끝) ── */
    function buildShopFront(seed) {
      const r = mulberry32(seed);
      const far = [];
      let x = -6;
      while (x < PLACES.shop.world + 30) {
        const w = 18 + Math.round(r() * 16);
        far.push({ x, w, h: 22 + Math.round(r() * 28), tone: Math.round(r() * 2) });
        x += w + 2;
      }
      const clouds = [];
      for (let i = 0; i < 4; i++) clouds.push({ x: r() * 300, y: 42 + r() * 12, s: 0.8 + r() * 0.8, v: 1 + r() * 1.4 });
      const speckles = [];
      for (let i = 0; i < 90; i++) {
        const y = 112 + Math.floor(r() * 22);
        speckles.push({ x: Math.floor(r() * (PLACES.shop.world + 30)), y, c: r() > 0.5 ? 'rgba(120,95,65,.13)' : 'rgba(255,250,235,.28)' });
      }
      return { far, clouds, speckles };
    }

    function drawShopFront(cam, t) {
      const g = ctx.createLinearGradient(0, 0, 0, 80);
      g.addColorStop(0, theme.skyTop);
      g.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, 82);
      circle(theme.sunX + 12, theme.sunY + 2, 7, theme.sun);

      for (const c of world.clouds) {
        c.x -= c.v * 0.03;
        if (c.x < -34) c.x = PLACES.shop.world;
        const sx = c.x - cam * 0.2;
        if (sx < -34 || sx > VIEW_W + 10) continue;
        P(sx, c.y, 14 * c.s, 4 * c.s, 'rgba(255,252,244,.85)');
        P(sx + 3, c.y - 3, 8 * c.s, 4 * c.s, 'rgba(255,252,244,.85)');
        P(sx + 8, c.y - 1, 6 * c.s, 3 * c.s, 'rgba(255,252,244,.85)');
      }

      // 먼 건물
      for (const b of world.far) {
        const sx = b.x - cam * 0.4;
        if (sx + b.w < -4 || sx > VIEW_W + 4) continue;
        const top = 82 - b.h;
        const tone = [shade(theme.far, 8), shade(theme.far, -3), shade(theme.far, 16)][b.tone % 3];
        P(sx, top, b.w, b.h, tone);
        P(sx, top, b.w, 2, shade(tone, 12));
        const cols = Math.max(1, Math.floor((b.w - 4) / 6));
        const rows = Math.max(1, Math.floor((b.h - 8) / 7));
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            P(sx + 3 + i * 6, top + 5 + j * 7, 3, 3, shade(tone, -14));
          }
        }
      }
      ctx.fillStyle = 'rgba(255,246,232,0.12)';
      ctx.fillRect(0, 0, VIEW_W, 84);

      /* 편의점 건물 (세계 x 40..330, 바닥 118) */
      const bx = 40 - cam;
      if (bx > -320 && bx < VIEW_W + 20) {
        // 몸체
        P(bx, 58, 292, 60, '#ecdfc6');
        P(bx - 2, 53, 296, 6, '#d6bf9c');
        P(bx - 2, 53, 296, 1, '#e6d3b0');
        P(bx, 58, 292, 2, '#c9a97e');
        P(bx, 112, 292, 6, '#c9a97e');
        P(bx, 112, 292, 1, '#dcc0a0');
        P(bx, 118, 292, 2, 'rgba(90,60,35,.20)');
        P(bx, 58, 2, 60, '#d6bf9c');
        P(bx + 290, 58, 2, 60, '#d6bf9c');

        // 간판
        P(bx + 5, 62, 282, 16, '#5f8a68');
        P(bx + 5, 62, 282, 3, '#7aa886');
        P(bx + 5, 75, 282, 3, '#4c7456');
        P(bx + 5, 78, 282, 2, 'rgba(90,60,35,.16)');
        const flick = 0.88 + Math.sin(t * 0.0021) * 0.06;
        ctx.globalAlpha = flick;
        ctx.fillStyle = '#f6ecd6';
        ctx.font = 'bold 9px Galmuri11, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText('24', bx + 13, 70);
        ctx.font = '7px Galmuri11, sans-serif';
        ctx.fillText('편의점', bx + 29, 70.5);
        // 간판이 길어 한 번 더
        ctx.font = 'bold 7px Galmuri11, sans-serif';
        ctx.fillText('24시', bx + 152, 70);
        ctx.font = '6.5px Galmuri11, sans-serif';
        ctx.fillText('편의점', bx + 170, 70.5);
        ctx.globalAlpha = 1;
        P(bx + 246, 65, 34, 10, '#f0e0bd');
        P(bx + 248, 67, 7, 6, '#c96f5a');
        P(bx + 257, 67, 7, 6, '#c99b5a');
        P(bx + 266, 67, 7, 6, '#5f8a86');

        // 유리 앞면 (안이 환하게 보인다)
        P(bx + 7, 81, 278, 31, '#f7e3b8');
        P(bx + 7, 81, 278, 2, 'rgba(255,255,255,.45)');
        // 안쪽 진열대 실루엣 두 단
        for (let i = 0; i < 11; i++) {
          const gx = bx + 12 + i * 25;
          P(gx, 90, 19, 2, 'rgba(150,110,70,.35)');
          P(gx, 102, 19, 2, 'rgba(150,110,70,.30)');
          for (let j = 0; j < 5; j++) {
            P(gx + 1 + j * 3.6, 85, 2, 5, ['#c96f5a', '#5f8a86', '#c99b5a', '#8a7bb5', '#7aa886'][(i + j) % 5]);
            P(gx + 1 + j * 3.6, 97, 2, 5, ['#c99b5a', '#8a7bb5', '#c96f5a', '#5f8a86'][(i + j) % 4]);
          }
        }
        // 유리창 기둥
        for (let i = 0; i <= 4; i++) P(bx + 7 + i * 69, 81, 2, 31, 'rgba(140,105,65,.5)');
        P(bx + 7, 96, 278, 1, 'rgba(140,105,65,.3)');

        // 자동문 (세계 x 218..246, 가운데 232)
        const dx = 218 - cam;
        P(dx - 4, 79, 36, 35, '#8a6a44');
        P(dx - 2, 81, 32, 31, '#fff6d8');
        P(dx, 83, 12, 29, 'rgba(255,246,214,.95)');
        P(dx + 16, 83, 12, 29, 'rgba(255,246,214,.95)');
        P(dx + 12, 83, 4, 29, 'rgba(140,105,65,.35)');
        P(dx - 2, 95, 32, 1, 'rgba(140,105,65,.35)');
        // 문에 붙은 OPEN 판
        P(dx + 6, 86, 20, 6, '#c96f5a');
        ctx.fillStyle = '#f8efdb';
        ctx.font = '4px Galmuri11, sans-serif';
        ctx.fillText('OPEN', dx + 8, 89.5);
        // 문턱 매트
        P(dx - 3, 118, 34, 3, '#a8564a');
        P(dx - 2, 118, 32, 1, 'rgba(255,255,255,.2)');

        // 자판기 (세계 292..326)
        const vx = 292 - cam;
        P(vx, 78, 32, 40, '#4a6f8a');
        P(vx + 2, 81, 28, 22, '#20303c');
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 2; j++) {
            P(vx + 4 + i * 6, 83 + j * 10, 4, 7, ['#e8b45a', '#c96f5a', '#8fae9a', '#dfe7d8'][(i + j) % 4]);
          }
        }
        P(vx + 2, 104, 28, 8, '#33505f');
        P(vx + 5, 106, 12, 4, 'rgba(255,255,255,.25)');

        // 상자 더미
        const cx = 48 - cam;
        P(cx, 108, 16, 10, '#c09a68');
        P(cx + 1, 107, 14, 1, '#a37d4e');
        P(cx + 7, 108, 2, 10, '#e6d3ae');
        P(cx + 3, 101, 12, 7, '#c8a271');
      }

      // 보도
      P(0, 112, VIEW_W, 23, theme.ground);
      ctx.fillStyle = 'rgba(90,70,50,0.09)';
      ctx.fillRect(0, 112, VIEW_W, 23);
      P(0, 112, VIEW_W, 1, 'rgba(60,45,30,.18)');
      P(0, 126, VIEW_W, 1, 'rgba(60,45,30,.14)');
      P(0, 127, VIEW_W, 8, shade(theme.ground, -8));
      for (const s of world.speckles) {
        const sx = s.x - cam;
        if (sx < -2 || sx > VIEW_W + 2 || s.y < 112) continue;
        P(sx, s.y, 1, 1, s.c);
      }
      P(0, 134, VIEW_W, 1, 'rgba(58,38,24,.16)');
      // 저녁 기운
      if (theme.skyTop === '#6b5a86') {
        ctx.fillStyle = 'rgba(110,55,75,0.14)';
        ctx.fillRect(0, 40, VIEW_W, 96);
      }
      // 자동문에서 새어 나오는 불빛
      const doorScreen = 218 - cam;
      if (doorScreen > -60 && doorScreen < VIEW_W + 20) {
        ctx.fillStyle = 'rgba(255,240,190,.16)';
        ctx.beginPath();
        ctx.moveTo(doorScreen - 4, 119);
        ctx.lineTo(doorScreen + 32, 119);
        ctx.lineTo(doorScreen + 44, 135);
        ctx.lineTo(doorScreen - 16, 135);
        ctx.closePath();
        ctx.fill();
      }
    }

    /* ── 편의점 안 ── */
    function buildStoreInside(seed) {
      const r = mulberry32(seed);
      const goods = [];
      for (let i = 0; i < 66; i++) {
        goods.push({
          x: 58 + r() * 90, row: Math.floor(r() * 3),
          c: ['#c96f5a', '#5f8a86', '#c99b5a', '#8a7bb5', '#7aa886', '#dfe7d8', '#d98b4a'][Math.floor(r() * 7)],
          w: 2 + Math.floor(r() * 3), h: 6 + Math.floor(r() * 3)
        });
      }
      const motes = [];
      for (let i = 0; i < 14; i++) motes.push({ x: r() * PLACES.store.world, y: 46 + r() * 60, s: 0.5 + r() });
      return { goods, motes };
    }

    function drawStoreInside(cam, t) {
      // 천장과 형광등
      P(0, 30, VIEW_W, 22, '#efe9dc');
      P(0, 48, VIEW_W, 3, '#d8cfba');
      for (let lx = Math.floor(cam / 54) * 54; lx < cam + VIEW_W + 54; lx += 54) {
        const sx = lx - cam;
        P(sx, 38, 30, 5, '#fffdf2');
        P(sx + 2, 43, 26, 2, 'rgba(255,250,210,.5)');
        P(sx - 2, 36, 34, 1, '#c9c0ab');
      }
      ctx.fillStyle = 'rgba(255,250,210,0.07)';
      ctx.fillRect(0, 44, VIEW_W, 76);

      // 벽
      P(0, 51, VIEW_W, 50, '#f3ead8');
      for (let y = 58; y < 96; y += 13) P(0, y, VIEW_W, 1, 'rgba(160,135,105,.10)');
      for (let wx = Math.floor(cam / 26) * 26; wx < cam + VIEW_W + 26; wx += 26) {
        P(wx - cam, 51, 1, 49, 'rgba(160,135,105,.08)');
      }
      // 걸레받이
      P(0, 96, VIEW_W, 4, '#ddd2bc');
      P(0, 96, VIEW_W, 1, 'rgba(160,135,105,.35)');

      // 바닥 타일
      P(0, 100, VIEW_W, 35, '#ded4c0');
      for (let wx = Math.floor(cam / 22) * 22; wx < cam + VIEW_W + 22; wx += 22) {
        P(wx - cam, 100, 1, 35, 'rgba(120,100,75,.14)');
      }
      for (let y = 108; y < 135; y += 8) P(0, y, VIEW_W, 1, 'rgba(120,100,75,.10)');
      P(0, 100, VIEW_W, 1, 'rgba(90,70,50,.20)');

      // 출입문 (세계 8..40)
      const dx = 8 - cam;
      P(dx - 3, 52, 38, 66, '#8a6a44');
      P(dx - 1, 54, 34, 46, '#b9d6dc');
      const dg = ctx.createLinearGradient(0, 54, 0, 100);
      dg.addColorStop(0, theme.skyTop);
      dg.addColorStop(0.62, theme.skyBottom);
      dg.addColorStop(0.63, '#9db48e');
      dg.addColorStop(1, '#7d9c6a');
      ctx.fillStyle = dg;
      ctx.fillRect(dx + 1, 56, 30, 42);
      P(dx + 15, 56, 2, 42, 'rgba(140,105,65,.5)');
      P(dx + 1, 74, 30, 1, 'rgba(255,255,255,.25)');
      P(dx + 22, 78, 2, 7, '#8a6a44');
      P(dx, 100, 32, 5, '#6b543a');
      ctx.fillStyle = '#f8efdb';
      ctx.font = '5px Galmuri11, sans-serif';
      ctx.fillText('출입', dx + 9, 50);
      // 문 앞 매트
      P(dx - 5, 118, 42, 4, '#8a7a62');
      P(dx - 3, 118, 38, 1, 'rgba(255,255,255,.2)');
      // 장바구니 더미
      P(dx + 6, 110, 18, 9, '#c96f5a');
      P(dx + 8, 107, 14, 4, '#d98b6a');
      P(dx + 8, 111, 14, 1, 'rgba(90,60,35,.2)');

      /* 진열대 (세계 56..152) — 세 단 선반 */
      const sx0 = 56 - cam;
      P(sx0, 70, 98, 46, '#cfb691');
      P(sx0, 70, 98, 3, '#a98a63');
      P(sx0 + 2, 73, 94, 41, '#e6d6ba');
      // 진열대 머리띠
      P(sx0 + 2, 66, 94, 5, '#5f8a68');
      P(sx0 + 6, 67, 10, 3, '#f0e6d0');
      P(sx0 + 22, 67, 14, 3, '#f0e6d0');
      for (let row = 0; row < 3; row++) {
        const by = 82 + row * 12;
        P(sx0 + 2, by, 94, 3, '#b08f68');
        P(sx0 + 2, by + 3, 94, 1, 'rgba(90,70,45,.18)');
        // 가격표
        for (let i = 0; i < 6; i++) P(sx0 + 6 + i * 15, by + 1, 5, 1, 'rgba(255,250,240,.85)');
      }
      for (const gd of world.goods) {
        const gx = gd.x - cam;
        if (gx < -6 || gx > VIEW_W + 6) continue;
        P(gx, 82 + gd.row * 12 - gd.h - 1, gd.w, gd.h, gd.c);
        P(gx, 82 + gd.row * 12 - 1, gd.w, 1, 'rgba(90,70,45,.22)');
      }

      /* 냉장고 (세계 168..252) */
      const fx = 168 - cam;
      P(fx, 54, 86, 60, '#c9d6d3');
      P(fx - 1, 54, 88, 3, '#a8b8b5');
      P(fx + 3, 58, 80, 50, '#e2f2ee');
      for (let i = 0; i < 4; i++) {
        const px2 = fx + 4 + i * 20;
        P(px2, 58, 18, 50, 'rgba(210,240,238,.75)');
        P(px2 + 17, 58, 1, 50, 'rgba(120,160,160,.55)');
        for (let row = 0; row < 4; row++) {
          P(px2 + 2, 62 + row * 12, 13, 8, 'rgba(255,252,240,.65)');
          for (let b = 0; b < 3; b++) {
            P(px2 + 3 + b * 4, 63 + row * 12, 3, 6, ['#8fae9a', '#c96f5a', '#5f8a86', '#d98b4a'][(i + row + b) % 4]);
          }
        }
      }
      P(fx + 3, 74, 80, 1, 'rgba(120,160,160,.5)');
      // 냉기
      ctx.fillStyle = 'rgba(210,240,240,0.10)';
      ctx.fillRect(fx + 4, 108, 78, 8);

      /* 계산대 (세계 262..332) */
      const cx2 = 262 - cam;
      P(cx2, 95, 72, 4, '#c08a52');
      P(cx2, 95, 72, 1, '#dcae76');
      P(cx2, 99, 72, 19, '#b98a5c');
      P(cx2 + 2, 102, 68, 2, 'rgba(255,255,255,.20)');
      P(cx2 + 2, 112, 68, 2, 'rgba(90,60,35,.18)');
      // 금전 등록기 (계산대 위)
      P(cx2 + 30, 84, 18, 11, '#8d8a86');
      P(cx2 + 32, 86, 14, 6, '#c9e7e0');
      P(cx2 + 36, 93, 6, 2, '#6b6a68');
      // 계산대 위 화분
      P(cx2 + 6, 89, 6, 6, '#b8763f');
      P(cx2 + 7, 84, 2, 5, '#4f7a4a');
      P(cx2 + 5, 86, 3, 2, '#5f8a55');
      P(cx2 + 10, 85, 3, 2, '#6c9a5e');
      // 카운터 앞 스티커
      P(cx2 + 8, 105, 22, 6, 'rgba(255,250,240,.35)');
      P(cx2 + 10, 107, 18, 2, '#5f8a68');

      // 츄르 걸이 (세계 254)
      const hx = 254 - cam;
      P(hx, 60, 1, 30, 'rgba(120,90,60,.35)');
      for (let i = 0; i < 4; i++) {
        P(hx - 3, 64 + i * 7, 7, 5, i % 2 ? '#c96f5a' : '#d9b371');
      }

      // 공기 중 먼지
      for (const m of world.motes) {
        const x = m.x - cam * 0.95;
        if (x < -3 || x > VIEW_W + 3) continue;
        P(x, m.y + Math.sin(t * 0.0008 + m.x) * 2, 1, 1, `rgba(255,255,255,${0.3 + m.s * 0.2})`);
      }
    }

    /* ── 공원 ── */
    function buildPark(seed) {
      const r = mulberry32(seed);
      const trees = [];
      for (let x = 150; x < PLACES.park.world + 40; x += 160 + Math.round(r() * 80)) {
        trees.push({ x, s: 0.85 + r() * 0.45, tone: r() > 0.5 ? 0 : 1 });
      }
      const farTrees = [];
      for (let x = -20; x < PLACES.park.world + 60; x += 14) {
        farTrees.push({ x, h: 8 + Math.round(r() * 9) });
      }
      const tufts = [];
      for (let x = 0; x < PLACES.park.world; x += 5) {
        const q = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
        const y = 98 + q * 32;
        tufts.push({ x: x + q * 4, y, h: 2 + (q > 0.66 ? 2 : 0), c: q > 0.5 ? '#6f9a5c' : '#5f8a50' });
      }
      const bushes = [];
      for (let x = 40; x < PLACES.park.world; x += 76 + Math.round(r() * 70)) {
        bushes.push({ x, s: 0.7 + r() * 0.6 });
      }
      const flowers = [];
      for (let i = 0; i < 110; i++) {
        flowers.push({
          x: r() * PLACES.park.world, y: 100 + r() * 32,
          c: ['rgba(232,180,90,.75)', 'rgba(240,230,210,.7)', 'rgba(201,138,160,.65)', 'rgba(223,231,216,.7)'][Math.floor(r() * 4)]
        });
      }
      const clouds = [];
      for (let i = 0; i < 7; i++) clouds.push({ x: r() * 520, y: 40 + r() * 16, s: 0.9 + r() * 1, v: 1 + r() * 1.6 });
      const birds = [];
      for (let i = 0; i < 4; i++) birds.push({ x: 560 + r() * 120, y: 116 + r() * 4, p: r() * 6.28 });
      const pebbles = [];
      for (let i = 0; i < 80; i++) pebbles.push({ x: r() * PLACES.park.world, y: 111 + r() * 13, w: 1 + Math.floor(r() * 2) });
      return { trees, farTrees, tufts, bushes, flowers, clouds, birds, pebbles };
    }

    function drawPark(cam, t) {
      /* 하늘 */
      const g = ctx.createLinearGradient(0, 0, 0, 96);
      g.addColorStop(0, theme.skyTop);
      g.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, 100);
      circle(theme.sunX, theme.sunY, 8, theme.sun);

      for (const c of world.clouds) {
        c.x -= c.v * 0.022;
        if (c.x < -40) c.x = PLACES.park.world * 0.7;
        const sx = c.x - cam * 0.16;
        if (sx < -40 || sx > VIEW_W + 12) continue;
        P(sx, c.y, 16 * c.s, 4 * c.s, 'rgba(255,252,244,.82)');
        P(sx + 4, c.y - 3, 9 * c.s, 4 * c.s, 'rgba(255,252,244,.82)');
        P(sx + 9, c.y - 1, 7 * c.s, 3 * c.s, 'rgba(255,252,244,.82)');
      }

      /* 먼 산 — 아주 옅게 */
      for (let layer = 0; layer < 2; layer++) {
        const par = 0.18 + layer * 0.1;
        const base = 94 + layer * 4;
        const amp = 5 - layer * 2;
        ctx.beginPath();
        ctx.moveTo(0, 100);
        for (let x = 0; x <= VIEW_W; x += 3) {
          const wx = x + cam * par;
          ctx.lineTo(x, base - Math.sin(wx * 0.021 + layer) * amp - Math.sin(wx * 0.008) * amp * 0.7);
        }
        ctx.lineTo(VIEW_W, 100);
        ctx.closePath();
        ctx.fillStyle = layer ? 'rgba(122,152,106,.55)' : 'rgba(150,176,134,.35)';
        ctx.fill();
      }

      /* 먼 수림 — 줄기와 둥근 잎이 있는 나무들 */
      for (const ft of world.farTrees) {
        const sx = ft.x - cam * 0.42;
        if (sx < -14 || sx > VIEW_W + 14) continue;
        const h = ft.h;
        P(sx, 96 - h * 0.5, 1.6, h * 0.6, 'rgba(96,124,84,.85)');
        circle(sx + 1, 96 - h * 0.62, h * 0.5, '#7d9f6c');
        circle(sx - h * 0.3, 96 - h * 0.5, h * 0.34, '#86a875');
        circle(sx + h * 0.34, 96 - h * 0.52, h * 0.32, '#749867');
      }
      ctx.fillStyle = 'rgba(110,140,96,.35)';
      ctx.fillRect(0, 96, VIEW_W, 2);

      /* 잔디 */
      P(0, 97, VIEW_W, 38, '#86a86a');
      ctx.fillStyle = 'rgba(255,250,220,0.07)';
      ctx.fillRect(0, 97, VIEW_W, 15);
      P(0, 97, VIEW_W, 1, 'rgba(60,90,50,.16)');

      // 풀잎
      for (const tf of world.tufts) {
        const sx = tf.x - cam;
        if (sx < -3 || sx > VIEW_W + 3) continue;
        if (tf.y > 109 && tf.y < 126) continue;
        P(sx, tf.y, 1, tf.h, tf.c);
      }

      /* 산책로 */
      P(0, 111, VIEW_W, 14, '#dcd0b6');
      P(0, 111, VIEW_W, 1, 'rgba(120,100,70,.28)');
      P(0, 124, VIEW_W, 1, 'rgba(120,100,70,.24)');
      for (const pb of world.pebbles) {
        const sx = pb.x - cam;
        if (sx < -2 || sx > VIEW_W + 2) continue;
        P(sx, pb.y, pb.w, 1, 'rgba(130,110,85,.18)');
      }

      // 꽃
      for (const fl of world.flowers) {
        const sx = fl.x - cam;
        if (sx < -2 || sx > VIEW_W + 2) continue;
        if (fl.y > 109 && fl.y < 126) continue;
        P(sx, fl.y, 1, 1, fl.c);
      }

      /* 벤치 */
      for (const bxp of [250, 500, 760]) {
        const sx = bxp - cam;
        if (sx < -60 || sx > VIEW_W + 60) continue;
        P(sx - 2, 116, 46, 2, 'rgba(70,90,55,.18)');
        // 등받이
        P(sx, 104, 40, 2, '#c08a52');
        P(sx + 2, 107, 36, 2, '#a9743f');
        // 좌판
        P(sx - 3, 112, 46, 4, '#c08a52');
        P(sx - 3, 115, 46, 1, 'rgba(90,60,35,.25)');
        // 다리
        P(sx + 1, 116, 3, 4, '#6b543a');
        P(sx + 38, 116, 3, 4, '#6b543a');
        P(sx, 104, 2, 10, '#6b543a');
        P(sx + 38, 104, 2, 10, '#6b543a');
      }

      /* 나무 */
      for (const tr of world.trees) {
        const sx = tr.x - cam;
        if (sx < -60 || sx > VIEW_W + 60) continue;
        const s = tr.s;
        P(sx - 12 * s, 118, 26 * s, 2, 'rgba(70,90,55,.16)');
        P(sx - 2.4 * s, 72, 4.8 * s, 48, '#7a5c3a');
        P(sx - 2.4 * s, 72, 1.8 * s, 48, '#8f6f48');
        P(sx + 1 * s, 84, 7 * s, 1.8 * s, '#7a5c3a');
        P(sx - 6 * s, 90, 5 * s, 1.6 * s, '#7a5c3a');
        const c1 = tr.tone ? '#4f7a4a' : '#47713f';
        const c2 = tr.tone ? '#5c8455' : '#5a8a4e';
        const c3 = tr.tone ? '#6f9a63' : '#6a9a58';
        circle(sx + 1 * s, 70, 16 * s, c1);
        circle(sx - 14 * s, 76, 11 * s, c2);
        circle(sx + 15 * s, 74, 10 * s, c2);
        circle(sx - 4 * s, 58, 11 * s, c3);
        circle(sx + 7 * s, 61, 9 * s, c3);
        circle(sx - 6 * s, 53, 5 * s, 'rgba(160,200,130,.30)');
      }

      /* 덤불 */
      for (const b of world.bushes) {
        const sx = b.x - cam;
        if (sx < -24 || sx > VIEW_W + 24) continue;
        P(sx - 9 * b.s, 118, 20 * b.s, 2, 'rgba(70,90,55,.14)');
        circle(sx, 111, 6 * b.s, '#5c8455');
        circle(sx + 7 * b.s, 112, 5 * b.s, '#6f9a63');
        circle(sx - 7 * b.s, 112, 5 * b.s, '#4f7a4a');
      }

      /* 가로등 */
      const glow = theme.skyTop === '#6b5a86';
      for (const lxp of [330, 690]) {
        const sx = lxp - cam;
        if (sx < -30 || sx > VIEW_W + 30) continue;
        P(sx, 48, 2, 70, '#6f6659');
        P(sx - 10, 48, 12, 2, '#6f6659');
        P(sx - 13, 50, 8, 6, glow ? '#ffe6a6' : '#f4d78a');
        P(sx - 13, 56, 8, 1, '#d9b461');
        if (glow) circle(sx - 9, 53, 8, 'rgba(255,226,150,.16)');
      }

      /* 공원 표지판 (입구) */
      const px3 = 44 - cam;
      if (px3 > -60 && px3 < VIEW_W + 40) {
        P(px3 + 1, 100, 3, 18, '#7a5c3a');
        P(px3 + 32, 100, 3, 18, '#7a5c3a');
        P(px3 - 3, 80, 44, 21, '#8a6a4a');
        P(px3 - 1, 82, 40, 17, '#e8d7ba');
        ctx.fillStyle = '#6b543a';
        ctx.font = '9px Galmuri11, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText('공원', px3 + 9, 90.5);
        P(px3 - 1, 95, 40, 1, 'rgba(120,95,65,.25)');
      }

      /* 비둘기 */
      for (const b of world.birds) {
        const sx = b.x - cam + Math.sin(t * 0.0009 + b.p) * 3;
        if (sx < -8 || sx > VIEW_W + 8) continue;
        const peck = Math.sin(t * 0.004 + b.p);
        const y = 117 + (peck > 0.6 ? 1 : 0);
        P(sx, y, 5, 3, '#8e8f94');
        P(sx + 4, y - 2, 2, 2, '#a3a4a9');
        P(sx + 2, y - 3, 2, 2, '#8e8f94');
        P(sx - 1, y - 1, 1, 1, '#6f7075');
        P(sx + 1, y + 3, 1, 2, '#c96f5a');
      }

      /* 낙엽 */
      for (let i = 0; i < 26; i++) {
        const wx = (i * 97) % PLACES.park.world;
        const sx = wx - cam;
        if (sx < -2 || sx > VIEW_W + 2) continue;
        P(sx, 115 + (i % 9), 2, 1, i % 3 ? 'rgba(200,150,80,.45)' : 'rgba(170,110,60,.4)');
      }

      /* 저녁 물결 */
      if (glow) {
        ctx.fillStyle = 'rgba(120,60,80,0.16)';
        ctx.fillRect(0, 45, VIEW_W, 90);
      }
    }

    /* 사람·구공이는 화면 좌표(확대된 배경과 같은 배율로 옮긴 x)로 그린다. */
    function drawPerson(key, x, feetY, facing, t, walking, hScale) {
      const img = IMG.people[key];
      if (!img || !img.complete || !img.naturalWidth) return;
      const h = humanH(hScale);
      const w = h * (img.naturalWidth / img.naturalHeight);
      const bob = walking ? (Math.sin(t * 0.012) > 0 ? 0 : 1) : (Math.sin(t * 0.004) > 0 ? 0 : 1);
      const sx = Math.round(x - w / 2);
      const sy = Math.round(feetY - h + bob);

      // 그림자
      ctx.fillStyle = 'rgba(70,45,28,.15)';
      ctx.fillRect(sx + w * 0.15, feetY - 1, Math.max(7, w * 0.62), 2);

      // 원본 일러스트는 오른쪽을 보고 있다 → 왼쪽으로 갈 때 좌우 반전
      ctx.save();
      if (facing < 0) {
        ctx.translate(sx + w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, sy, w, h);
      } else {
        ctx.drawImage(img, sx, sy, w, h);
      }
      ctx.restore();
    }

    function drawCat(x, feetY, facing, t, walking, sniffing) {
      const img = facing > 0 ? IMG.catRight : IMG.cat;
      if (!img || !img.complete || !img.naturalWidth) return;
      const h = CAT_H;
      const w = h * (img.naturalWidth / img.naturalHeight);
      const bob = walking ? (Math.sin(t * 0.014) > 0 ? 0 : 1) : (Math.sin(t * 0.003) > 0 ? 0 : 1);
      const tilt = walking ? Math.sin(t * 0.014) * 0.02 : 0;
      const sx = Math.round(x - w / 2);
      const sy = Math.round(feetY - h + bob);

      ctx.fillStyle = 'rgba(70,45,28,.15)';
      ctx.fillRect(sx + w * 0.22, feetY - 1, w * 0.6, 2);

      ctx.save();
      ctx.globalAlpha = 1;                 // 구공이는 언제나 100% 불투명
      ctx.translate(sx + w / 2, sy + h);
      ctx.rotate(tilt);
      if (sniffing) ctx.translate(0, 2);
      /* 원본 assets/gugoong.png 는 왼쪽을 보고, assets/gugoong-right.png 는
         같은 그림을 좌우 반전해 '90' 글자만 바로 세운 짝이다.
         진행 방향을 바라보게 두 장을 골라 쓴다. */
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.restore();

      // 걷기 먼지 (진행 반대쪽 뒤꿈치)
      if (walking) {
        const ph = (t * 0.02) % 1;
        if (ph > 0.6) {
          ctx.fillStyle = 'rgba(220,200,170,.6)';
          ctx.fillRect(sx + (facing > 0 ? -3 : w), feetY - 3 - Math.floor(ph * 4), 2, 2);
        }
      }
    }

    function draw(t, cam, entities) {
      fitCanvas(t);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);

      const feet = floorOf(mode);
      const toScreenX = (wx) => (wx - cam) * ZOOM;

      // 배경은 바닥선을 고정한 채 ZOOM 배 확대 (방·골목이 화면을 꽉 채운다)
      ctx.save();
      ctx.translate(0, feet * (1 - ZOOM));
      ctx.scale(ZOOM, ZOOM);
      if (mode === 'in') drawInterior(cam, t);
      else if (mode === 'out') drawAlley(cam, t);
      else if (mode === 'shop') drawShopFront(cam, t);
      else if (mode === 'store') drawStoreInside(cam, t);
      else if (mode === 'park') drawPark(cam, t);
      ctx.restore();

      // 인간들 → 구공이 순. 구공이는 언제나 사람 앞(전경)에서 걷는다.
      const list = entities.filter(e => e.kind === 'human').sort((a, b) => a.x - b.x);
      for (const e of list) {
        drawPerson(e.sprite, toScreenX(e.x), feet, e.facing, t, e.walking, e.hScale);
      }
      for (const e of entities) {
        if (e.kind !== 'cat') continue;
        drawCat(toScreenX(e.x), feet, e.facing, t, e.walking, e.sniffing);
      }
    }

    function setScene(m, day, seed) {
      mode = m;
      theme = day.theme;
      if (m === 'in') world = buildInterior(seed);
      else if (m === 'out') world = buildAlley(seed);
      else if (m === 'shop') world = buildShopFront(seed);
      else if (m === 'store') world = buildStoreInside(seed);
      else if (m === 'park') world = buildPark(seed);
    }

    function refit() { lastFit = 0; }

    function setProps(p) { props = p || {}; }

    return { draw, setScene, setProps, refit, VIEW_W, VIEW_H, ZOOM };
  })();

  /* ─────────────── 화면 요소 ─────────────── */
  const ui = {
    screens: {
      title: $('#screen-title'),
      game: $('#screen-game'),
      dayend: $('#screen-dayend'),
      final: $('#screen-final')
    },
    dayLabel: $('#day-label'),
    stageLabel: $('#stage-label'),
    roundLabel: $('#round-label'),
    score: $('#score'),
    combo: $('#combo'),
    stage: $('#stage'),
    worldUi: $('#world-ui'),
    caption: $('#caption'),
    clues: $('#clues'),
    judge: $('#judge'),
    dayCard: $('#day-card'),
    dayCardText: $('#day-card-text'),
    fade: $('#fade'),
    arrowL: $('#arrow-left'),
    arrowR: $('#arrow-right'),
    best: $('#best-line'),
    modal: $('#modal-help'),
    cut: $('#cut'),
    cutTitle: $('#cut-title'),
    cutSub: $('#cut-sub'),
    cutGain: $('#cut-gain')
  };

  const HINT = '무대를 <b>톡 누르면</b> 그쪽으로 걸어간다. 인간에게 가까이 가면 살필 수 있다.';
  const SHOP_HINT_A = '편의점 앞이다. <b>오른쪽 문 앞</b>까지 걸어가면 안으로 들어간다.';
  const SHOP_HINT_B = '편의점을 나왔다. <b>오른쪽 끝</b>이 공원 입구다.';

  /* ─────────────── 상태 ─────────────── */
  const PROX = 40;
  const OBSERVE_COST = 2;
  const ROUNDS_PER_DAY = 6;   // 집 안 2 · 골목 2 · 편의점 1 · 공원 1

  const G = {
    day: 0,
    round: 0,
    days: [],
    queue: [],
    scene: 'in',        // in | out | shop | store | park
    phase: 'idle',        // idle | play | judged | trans | daycard | cut | dayend | final
    cat: { x: 60, facing: 1, walking: false, sniffing: 0 },
    cam: 0,
    human: null,
    observed: { smell: false, eyes: false, act: false },
    score: 0,
    correct: 0,
    streak: 0,
    maxCombo: 0,
    dayResults: [],
    results: [],
    pops: [],
    bubbleEl: null,
    lastT: 0,
    autoNext: 0,
    trans: null,
    cut: null,            // 한 컷 이벤트 상태
    cutSeen: [],          // 이번 판에 이미 본 컷
    props: { box: false },// 골목에 생긴 상자 같은 장소 변화
    holding: 0,           // -1 왼쪽, 1 오른쪽, 0 정지
    walkTo: null,         // 탭으로 지정한 목적지
    clock: 0
  };

  function setScreen(name) {
    Object.entries(ui.screens).forEach(([key, el]) => el.classList.toggle('active', key === name));
  }

  function updateHud() {
    ui.dayLabel.textContent = DAYS[G.day].label;
    ui.stageLabel.textContent = (PLACES[G.scene] || PLACES.out).label;
    ui.roundLabel.textContent = `${Math.min(G.round + 1, ROUNDS_PER_DAY)}/${ROUNDS_PER_DAY}`;
    ui.score.textContent = G.score;
    if (G.streak >= 2) {
      ui.combo.hidden = false;
      ui.combo.textContent = `${G.streak}연속`;
    } else {
      ui.combo.hidden = true;
    }
    $('#btn-mute').textContent = Sound.isOn() ? '🔊' : '🔇';
  }

  function caption(html, cls) {
    ui.caption.innerHTML = `<p class="line ${cls || ''}">${html}</p>`;
  }

  function addCaptionLine(html) {
    const p = document.createElement('p');
    p.className = 'line';
    p.innerHTML = html;
    ui.caption.appendChild(p);
    const lines = ui.caption.querySelectorAll('.line');
    if (lines.length > 3) lines[0].remove();
    ui.caption.scrollTop = 9999;
  }

  /* ── 월드 좌표 → 무대 위 % ── */
  /* wx 는 월드(배경) x, sy 는 화면 논리 y. 사람·구공이가 커진 만큼 x 만 ZOOM 배로 옮긴다. */
  const VIS_W = VIEW_W / ZOOM;
  function toStage(wx, sy) {
    return {
      left: ((((wx - G.cam) * ZOOM) / VIEW_W) * 100),
      top: (sy / VIEW_H) * 100
    };
  }

  function popScore(wx, wy, mark, text, cls) {
    const el = document.createElement('div');
    el.className = `pop ${cls}`;
    el.innerHTML = `<b>${mark}</b><span>${text}</span>`;
    const pos = toStage(wx, wy);
    el.style.left = pos.left + '%';
    el.style.top = pos.top + '%';
    ui.worldUi.appendChild(el);
    G.pops.push({ el, wx, wy, life: 1.6 });
    setTimeout(() => el.remove(), 1700);
  }

  function showNameTag(text) {
    if (!G.tagEl) {
      G.tagEl = document.createElement('div');
      G.tagEl.className = 'nametag';
      ui.worldUi.appendChild(G.tagEl);
    }
    G.tagEl.textContent = text;
    G.tagEl.classList.add('show');
  }
  function hideNameTag() {
    if (G.tagEl) G.tagEl.classList.remove('show');
  }

  function showBubble(h) {
    if (!G.bubbleEl) {
      G.bubbleEl = document.createElement('div');
      G.bubbleEl.className = 'bub';
      ui.worldUi.appendChild(G.bubbleEl);
    }
    G.bubbleEl.textContent = h.bubble;
    G.bubbleEl.classList.add('show');
  }
  function hideBubble() {
    if (G.bubbleEl) G.bubbleEl.classList.remove('show');
  }

  /* ─────────────── 한 컷 이벤트 ─────────────── */
  /* 장소에 들어설 때 낮엔 확률로 한 번, 2~3초짜리 레터박스 컷이 뜬다.
     그림은 기존 스프라이트와 같은 색으로 캔버스에 직접 조합한다. */
  const Cut = (() => {
    const cv = $('#cut-canvas');
    const cx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const S = W / 240;            // 논리 240×100 좌표
    let TH = DAYS[0].theme;

    const P_PARCEL = 'assets/people/parcel.png';
    const P_BOSS = 'assets/people/dawn.png';
    const P_GRANNY = 'assets/people/bab.png';

    const R = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x * S, y * S, w * S, h * S); };
    const P2 = R;
    function C(x, y, r, c) {
      cx.fillStyle = c;
      for (let dy = -r; dy <= r; dy++) {
        const dx = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
        cx.fillRect((x - dx) * S, (y + dy) * S, dx * 2 * S, S);
      }
    }
    function shade(hex, amt) {
      const n = parseInt(hex.slice(1), 16);
      const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
      const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
      const b = Math.max(0, Math.min(255, (n & 255) + amt));
      return `rgb(${r},${g},${b})`;
    }
    /* 스프라이트를 x 중심, 발 높이 feetY, 높이 h 로 그린다. flip 이면 좌우 반전. */
    function img(el, x, feetY, h, flip) {
      if (!el || !el.complete || !el.naturalWidth) return;
      const w = h * (el.naturalWidth / el.naturalHeight);
      cx.save();
      cx.translate(x * S, feetY * S);
      cx.scale(S, S);
      if (flip) cx.scale(-1, 1);
      cx.drawImage(el, -w / 2, -h, w, h);
      cx.restore();
    }

    const paint = {
      /* 집 안 — 컵을 떨어뜨렸다 */
      cup() {
        const g = cx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#f6e6c6');
        g.addColorStop(1, '#ead4ad');
        cx.fillStyle = g;
        cx.fillRect(0, 0, W, H);
        // 벽지
        for (let x = 0; x < 240; x += 24) R(x + 6, 0, 1, 46, 'rgba(190,150,110,.16)');
        for (let x = 12; x < 240; x += 24) {
          R(x, 12, 3, 3, 'rgba(190,150,110,.22)');
          R(x + 1, 30, 3, 3, 'rgba(190,150,110,.16)');
        }
        // 창문
        R(24, 8, 52, 40, '#c9a273');
        R(26, 10, 48, 36, '#dceef0');
        R(27, 11, 46, 25, '#cfe6ec');
        R(28, 30, 44, 15, '#9db88e');
        R(38, 22, 5, 5, 'rgba(255,255,255,.6)');
        R(49, 10, 2, 36, '#c9a273');
        R(26, 27, 48, 2, '#c9a273');
        // 걸레받이 · 바닥
        R(0, 46, 240, 3, '#d3b38a');
        R(0, 49, 240, 51, '#c89a68');
        for (const y of [56, 64, 72, 80, 88, 96]) R(0, y, 240, 1, 'rgba(120,80,45,.10)');
        for (let x = 0; x < 240; x += 26) R(x, 49, 1, 51, 'rgba(120,80,45,.07)');
        // 책상
        R(52, 46, 150, 6, '#c08a52');
        R(52, 46, 150, 2, '#dcaa72');
        R(52, 52, 150, 3, '#8a5c30');
        R(58, 55, 7, 30, '#8a5c30');
        R(188, 55, 7, 30, '#8a5c30');
        R(52, 85, 150, 2, 'rgba(90,60,35,.12)');
        // 구공이 (책상 위)
        img(IMG.cat, 92, 46, 48, false);
        // 미끄러지는 컵
        cx.save();
        cx.translate(164 * S, 40 * S);
        cx.rotate(-0.28);
        R(-7, -9, 14, 18, '#f8f1e0');
        R(-7, -9, 14, 2, '#d6c9ae');
        R(-7, 6, 14, 2, '#e2d6bd');
        R(6, -4, 3, 8, '#efe6d2');
        R(7, -3, 1, 6, '#d6c9ae');
        cx.restore();
        // 떨어지는 물방울
        R(158, 52, 2, 2, '#cfe0e4');
        R(170, 58, 2, 2, '#cfe0e4');
        R(166, 48, 1, 2, '#cfe0e4');
        // 동작선
        R(172, 26, 1, 7, 'rgba(120,90,60,.35)');
        R(178, 30, 7, 1, 'rgba(120,90,60,.30)');
        R(150, 24, 1, 6, 'rgba(120,90,60,.28)');
        // 바닥 조각과 물기
        R(150, 80, 5, 2, '#f8f1e0');
        R(160, 84, 4, 2, '#efe6d2');
        R(144, 86, 3, 2, '#f8f1e0');
        R(168, 80, 2, 2, '#efe6d2');
        R(146, 88, 26, 2, 'rgba(180,205,200,.45)');
      },

      /* 골목 — 택배기사가 상자를 떨어뜨렸다 */
      boxdrop() {
        const g = cx.createLinearGradient(0, 0, 0, 52 * S);
        g.addColorStop(0, TH.skyTop);
        g.addColorStop(1, TH.skyBottom);
        cx.fillStyle = g;
        cx.fillRect(0, 0, W, 52 * S);
        // 먼 건물
        for (let i = 0; i < 12; i++) {
          const bh = 14 + (i * 7) % 18;
          R(i * 21 - 4, 40 - bh, 18, bh, shade(TH.far, i % 2 ? 4 : -6));
          for (let w = 0; w < 2; w++) R(i * 21 + 1 + w * 6, 40 - bh + 5, 3, 3, shade(TH.far, -16));
        }
        // 보도
        R(0, 40, 240, 2, 'rgba(255,246,232,.25)');
        R(0, 42, 240, 58, TH.ground);
        R(0, 42, 240, 2, shade(TH.ground, -16));
        for (let x = 0; x < 240; x += 6) R(x, 92, 3, 1, 'rgba(120,95,65,.12)');
        // 택배기사
        img(IMG.people[P_PARCEL], 186, 88, 60, false);
        // 떨어지는 상자
        R(96, 40, 27, 21, '#c8a271');
        R(96, 40, 27, 3, '#e6d3ae');
        R(108, 40, 3, 21, '#e6d3ae');
        R(96, 52, 27, 1, 'rgba(120,85,50,.28)');
        R(98, 32, 1, 6, 'rgba(120,90,60,.35)');
        R(118, 34, 1, 7, 'rgba(120,90,60,.30)');
        R(90, 46, 5, 1, 'rgba(120,90,60,.25)');
        // 바닥에 쌓인 상자
        R(30, 76, 24, 16, '#c09a68');
        R(30, 76, 24, 2, '#e6d3ae');
        R(41, 76, 2, 16, '#e6d3ae');
        R(35, 68, 16, 8, '#c8a271');
        R(42, 68, 2, 8, '#e6d3ae');
        // 구공이
        img(IMG.catRight, 66, 92, 34, false);
      },

      /* 골목 — 길고양이와 코 인사 */
      straycat() {
        const g = cx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, TH.skyBottom);
        g.addColorStop(1, '#7d9c6a');
        cx.fillStyle = g;
        cx.fillRect(0, 0, W, H);
        R(0, 46, 240, 54, '#7d9c6a');
        R(0, 46, 240, 2, 'rgba(60,90,50,.25)');
        for (let x = 0; x < 240; x += 9) R(x, 46, 1, 54, 'rgba(255,250,220,.05)');
        // 담장
        R(0, 36, 240, 10, '#b9a184');
        R(0, 36, 240, 2, '#d6c3a6');
        for (let x = 0; x < 240; x += 16) R(x, 38, 1, 8, 'rgba(120,95,65,.18)');
        // 사료 캔
        R(44, 80, 15, 11, '#b6bcb8');
        R(44, 80, 15, 2, '#dde3df');
        R(46, 84, 11, 2, 'rgba(150,110,80,.35)');
        R(44, 90, 15, 1, 'rgba(90,80,70,.25)');
        // 두 고양이, 코를 맞댄다
        img(IMG.catRight, 106, 88, 54, false);
        img(IMG.cat, 156, 88, 54, false);
        // 풀잎
        for (let i = 0; i < 26; i++) {
          const x = (i * 37) % 240, y = 92 + (i % 7);
          R(x, y, 1, 4, i % 2 ? '#4f7a4a' : '#628f58');
        }
      },

      /* 편의점 — 계산대 위에 올라갔다 */
      counter() {
        R(0, 0, 240, 100, '#f4ecdb');
        for (let y = 6; y < 60; y += 14) R(0, y, 240, 1, 'rgba(160,135,105,.10)');
        for (let x = 0; x < 240; x += 30) R(x, 0, 1, 100, 'rgba(160,135,105,.07)');
        // 천장등
        R(28, 0, 44, 3, '#fffdf2');
        R(146, 0, 44, 3, '#fffdf2');
        cx.fillStyle = 'rgba(255,250,210,0.08)';
        cx.fillRect(0, 0, W, 60 * S);
        // 진열대 (왼쪽)
        P2(6, 12, 132, 52, '#cfb691');
        P2(6, 12, 132, 4, '#5f8a68');
        for (let row = 0; row < 3; row++) {
          P2(8, 26 + row * 13, 128, 3, '#b08f68');
          for (let i = 0; i < 16; i++) {
            R(10 + i * 8, 19 + row * 13, 5, 7, ['#c96f5a', '#5f8a86', '#c99b5a', '#8a7bb5', '#7aa886'][(i + row) % 5]);
          }
        }
        // 냉장고 (오른쪽 뒤)
        P2(148, 10, 86, 54, '#c9d6d3');
        P2(150, 13, 82, 48, '#e2f2ee');
        for (let i = 0; i < 3; i++) {
          R(153 + i * 27, 16, 22, 42, 'rgba(210,240,238,.7)');
          for (let row = 0; row < 3; row++) {
            R(155 + i * 27, 20 + row * 13, 18, 2, 'rgba(255,252,240,.7)');
            R(156 + i * 27, 15 + row * 13, 3, 5, ['#8fae9a', '#c96f5a', '#5f8a86'][(i + row) % 3]);
            R(161 + i * 27, 15 + row * 13, 3, 5, ['#d98b4a', '#8fae9a', '#c96f5a'][(i + row) % 3]);
            R(166 + i * 27, 15 + row * 13, 3, 5, ['#5f8a86', '#d98b4a', '#8fae9a'][(i + row) % 3]);
          }
        }
        // 사장님 (계산대 뒤)
        img(IMG.people[P_BOSS], 206, 92, 74, false);
        // 츄르 걸이
        R(140, 14, 1, 22, 'rgba(120,90,60,.30)');
        for (let i = 0; i < 4; i++) R(136, 16 + i * 5, 8, 4, i % 2 ? '#c96f5a' : '#d9b371');
        // 계산대
        P2(0, 60, 240, 8, '#c08a52');
        R(0, 60, 240, 2, '#dcae76');
        P2(0, 68, 240, 24, '#b98a5c');
        R(0, 71, 240, 3, 'rgba(255,255,255,.18)');
        R(0, 86, 240, 2, 'rgba(90,60,35,.18)');
        R(10, 75, 46, 7, 'rgba(255,250,240,.30)');
        R(12, 77, 40, 2, '#5f8a68');
        // 금전 등록기
        P2(160, 44, 26, 16, '#8d8a86');
        P2(162, 46, 22, 9, '#c9e7e0');
        R(166, 58, 14, 2, '#6b6a68');
        R(186, 56, 8, 4, '#f6f1e2');
        // 계산대 위의 구공이
        img(IMG.cat, 108, 60, 36, false);
        R(88, 52, 1, 6, 'rgba(120,90,60,.20)');
        R(126, 50, 1, 7, 'rgba(120,90,60,.16)');
        // 사장님 손 (인사)
        R(198, 56, 4, 3, '#f0c8a2');
      },

      /* 공원 — 비둘기 떼가 날아올랐다 */
      pigeons() {
        const g = cx.createLinearGradient(0, 0, 0, 44 * S);
        g.addColorStop(0, TH.skyTop);
        g.addColorStop(1, TH.skyBottom);
        cx.fillStyle = g;
        cx.fillRect(0, 0, W, 44 * S);
        // 먼 수림
        for (let i = 0; i < 22; i++) C(i * 12 + 4, 40, 7 + (i % 3), '#5c8455');
        R(0, 40, 240, 60, '#86a86a');
        R(0, 40, 240, 2, 'rgba(60,90,50,.20)');
        R(0, 74, 240, 26, '#d9cdb4');
        R(0, 74, 240, 1, 'rgba(120,100,70,.25)');
        // 나무
        R(196, 18, 5, 56, '#7a5c3a');
        C(196, 16, 16, '#4f7a4a');
        C(206, 22, 12, '#628f58');
        C(188, 22, 11, '#5c8455');
        // 구공이
        img(IMG.catRight, 58, 88, 40, false);
        // 날아오르는 비둘기
        for (let i = 0; i < 5; i++) {
          const bx = 96 + i * 14 + (i % 2) * 5;
          const by = 52 - i * 7 - (i % 3) * 3;
          R(bx, by, 9, 5, '#8e8f94');
          R(bx + 7, by - 2, 3, 3, '#a3a4a9');
          R(bx - 2, by - 1, 2, 1, '#6f7075');
          R(bx + 2, by - 3, 6, 1, '#b7b8bc');
          R(bx + 9, by + 2, 2, 1, '#c96f5a');
          R(bx + 2, by + 5, 1, 3, 'rgba(90,90,95,.35)');
        }
        // 깃털
        R(140, 62, 2, 1, '#dfe7d8');
        R(118, 70, 2, 1, '#dfe7d8');
        R(164, 58, 1, 1, '#dfe7d8');
        // 풀잎
        for (let i = 0; i < 22; i++) R((i * 41) % 240, 44 + (i % 6), 1, 3, i % 2 ? '#4f7a4a' : '#628f58');
      }
    };

    function draw(id, k, theme) {
      if (theme) TH = theme;
      const z = 1 + 0.04 * Math.min(1, k);
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.clearRect(0, 0, W, H);
      cx.setTransform(z, 0, 0, z, (W * (1 - z)) / 2, (H * (1 - z)) / 2);
      const fn = paint[id];
      if (fn) fn();
      cx.setTransform(1, 0, 0, 1, 0, 0);
    }

    return { draw };
  })();

  /* 이 장소에서 뛰울 컷을 고른다. 이미 본 컷은 드물게만 다시 나온다. */
  function pickEvent(place) {
    const pool = EVENTS.filter(e => e.place === place);
    if (!pool.length) return null;
    const seenBefore = store.get('gugoong.cuts', []);
    const fresh = pool.filter(e => !seenBefore.includes(e.id) && !G.cutSeen.includes(e.id));
    const bag = fresh.length ? fresh : pool;
    const chance = fresh.length ? 0.8 : 0.3;
    if (Math.random() > chance) return null;
    return bag[rnd(bag.length)];
  }

  function showCut(ev, after) {
    G.phase = 'cut';
    G.autoNext = 0;
    G.cut = { ev, t: 0, dur: 2.7, after };
    ui.cutTitle.textContent = ev.title;
    ui.cutSub.textContent = ev.sub;
    ui.cutGain.textContent = ev.gain ? `+${ev.gain} 냥력` : '';
    ui.cut.style.setProperty('--cut-dur', G.cut.dur + 's');
    ui.cut.hidden = false;
    if (!G.cutSeen.includes(ev.id)) G.cutSeen.push(ev.id);
    const seen = store.get('gugoong.cuts', []);
    if (!seen.includes(ev.id)) store.set('gugoong.cuts', seen.concat(ev.id));
    Cut.draw(ev.id, 0, DAYS[G.day].theme);
    Sound.cut();
  }

  function finishCut() {
    if (!G.cut) return;
    const c = G.cut;
    G.cut = null;
    ui.cut.hidden = true;
    if (c.ev.gain) {
      G.score += c.ev.gain;
      updateHud();
    }
    if (c.ev.id === 'boxdrop') G.props.box = true;
    Sound.tap();
    caption(`<b>${c.ev.title}</b> — ${c.ev.sub}` + (c.ev.gain ? ` <span class="k">+${c.ev.gain} 냥력</span>` : ''), 'ok');
    G.phase = 'play';
    if (c.after) {
      const fn = c.after;
      c.after = null;
      fn();
    }
  }

  /* ─────────────── 시작 ─────────────── */
  function startRun() {
    G.day = 0;
    G.round = 0;
    G.score = 0;
    G.correct = 0;
    G.streak = 0;
    G.maxCombo = 0;
    G.results = [];
    G.cutSeen = [];
    G.props = { box: false };

    const indoor = shuffle(HUMANS.filter(h => h.scene === 'in'));
    const outdoor = shuffle(HUMANS.filter(h => h.scene === 'out'));
    const storePeople = shuffle(HUMANS.filter(h => h.scene === 'store'));
    const parkPeople = shuffle(HUMANS.filter(h => h.scene === 'park'));
    G.days = [0, 1, 2].map(i => ({
      in: [indoor[i * 2], indoor[i * 2 + 1]],
      out: [outdoor[i * 2], outdoor[i * 2 + 1]],
      store: [storePeople[i]],
      park: [parkPeople[i]]
    }));

    setScreen('game');
    startDay(0);
  }

  function startDay(dayIndex) {
    G.day = dayIndex;
    G.round = 0;
    G.dayResults = [];
    G.scene = 'in';
    const d = G.days[dayIndex];
    /* 한 사람은 한 장소에서만: 집 안 두 명 → 골목 두 명 → 편의점 한 명 → 공원 한 명 */
    G.queue = [d.in[0], d.in[1], d.out[0], d.out[1], d.store[0], d.park[0]];
    G.cat = { x: 46, facing: 1, walking: false, sniffing: 0 };
    G.cam = 0;
    G.human = null;
    G.holding = 0;
    G.walkTo = null;
    G.props = { box: false };
    updateHud();
    caption(`<b>${DAYS[dayIndex].label}</b> — ${DAYS[dayIndex].intro}`);
    setNotesEnabled(false);
    Scene.setScene('in', DAYS[dayIndex], 1000 + dayIndex * 77);

    ui.dayCardText.innerHTML = `<div>${DAYS[dayIndex].label} · 집 안</div><div class="sub">${DAYS[dayIndex].intro}</div><div class="tip">화면을 눌러 걸어가라</div>`;
    ui.dayCard.classList.add('show');
    G.phase = 'daycard';
    const dismiss = () => {
      if (G.phase !== 'daycard') return;
      ui.dayCard.classList.remove('show');
      ui.dayCard.removeEventListener('click', dismiss);
      Sound.meow();
      beginPlace();
    };
    ui.dayCard.addEventListener('click', dismiss);
    setTimeout(dismiss, 2600);
  }

  /* 장소에 들어설 때: 한 컷 이벤트가 걸렸으면 컷부터, 아니면 바로 인간이 들어온다. */
  function beginPlace() {
    G.phase = 'play';
    G.autoNext = 0;
    updateHud();
    if (G.scene === 'shop') {
      caption(G.round >= 5 ? SHOP_HINT_B : SHOP_HINT_A);
      return;
    }
    const ev = pickEvent(G.scene);
    if (ev) showCut(ev, () => spawnHuman());
    else spawnHuman();
  }

  function setNotesEnabled(on) {
    if (G.notesOn === !!on) return;
    ui.clues.querySelectorAll('.chip').forEach(c => { c.disabled = !on; });
    ui.judge.querySelectorAll('.sign').forEach(b => { b.disabled = !on; });
    G.notesOn = !!on;
  }

  function spawnHuman() {
    const data = G.queue[G.round];
    if (!data) return;
    const worldMax = worldOf(G.scene);
    const p = PLACES[G.scene];
    /* 배경을 확대해 화면에 담기는 폭이 좁아졌다(VIS_W).
       원래 자리(spots)가 화면 밖이면 구공이 바로 앞쪽에 세워,
       다음 인간이 어디서 오는지 늘 보이게 한다. */
    const spot = p.spots[G.round % p.spots.length];
    const target = clamp(
      Math.abs(spot - G.cat.x) <= VIS_W * 0.42 ? spot : G.cat.x + 68,
      30, worldMax - 30
    );
    let from = target + 55;
    let facing = -1;                       // 오른쪽에서 걸어 들어온다
    if (from > worldMax - 8) { from = target - 55; facing = 1; }
    G.human = {
      data,
      sprite: data.sprite,
      x: from,
      target,
      facing,
      walking: true,
      state: 'enter',
      stay: (G.scene === 'in' || G.scene === 'store') ? 55 : 45,
      stayLeft: 0,
      mood: null,
      bubble: data.bubble
    };
    G.observed = { smell: false, eyes: false, act: false };
    G.phase = 'play';
    G.autoNext = 0;
    setNotesEnabled(false);
    hideBubble();
    showNameTag(data.name);
    caption(`<b>${data.name}</b> — ${data.tag}. 가까이 가서 살펴보자.`);
    updateHud();
  }

  /* ─────────────── 상호작용 ─────────────── */
  function inRange() {
    return G.human && G.human.state === 'idle' && Math.abs(G.cat.x - G.human.x) < PROX;
  }

  function faceHuman() {
    if (!G.human) return;
    G.cat.facing = G.human.x >= G.cat.x ? 1 : -1;
  }

  function observe(key) {
    if (!inRange() || G.observed[key]) return;
    G.observed[key] = true;
    G.human.stayLeft = Math.max(0.5, G.human.stayLeft - OBSERVE_COST);
    G.cat.sniffing = 0.5;
    G.cat.facing = G.human.x >= G.cat.x ? 1 : -1;
    Sound.sniff();

    const label = key === 'smell' ? '냄새' : key === 'eyes' ? '눈빛' : '행동';
    addCaptionLine(`<span class="k">${label}</span>${G.human.data.clues[key]}`);

    const chip = ui.clues.querySelector(`.chip[data-clue="${key}"]`);
    if (chip) {
      chip.classList.add('on', 'hit');
      setTimeout(() => chip.classList.remove('hit'), 320);
    }
  }

  function judge(choice) {
    if (!inRange() || G.human.state !== 'idle') return;
    const data = G.human.data;
    G.human.state = 'react';
    G.human.walking = false;
    G.human.mood = choice === 'plus' ? 'heart' : choice === 'minus' ? 'drop' : 'q';
    G.phase = 'judged';
    setNotesEnabled(false);
    hideBubble();
    hideNameTag();
    Sound.slap();

    const isRight = choice === data.truth;
    const mark = choice === 'plus' ? '+' : choice === 'minus' ? '−' : '90';
    let gained = 0;
    if (isRight) {
      G.correct += 1;
      G.streak += 1;
      G.maxCombo = Math.max(G.maxCombo, G.streak);
      gained = 100 + Math.min(100, (G.streak - 1) * 20);
      G.score += gained;
      setTimeout(() => Sound.ok(), 150);
    } else {
      G.streak = 0;
      G.score += 40;
      gained = 40;
      setTimeout(() => Sound.ng(), 150);
    }

    // 머리 위 점수
    const headY = floorOf(G.scene) - humanH(data.hScale) - 4;
    popScore(G.human.x, headY, mark, isRight ? `+${gained}` : `+${gained} 빗나감`, isRight ? 'ok' : 'ng');

    G.results.push({ id: data.id, choice, right: isRight });
    G.dayResults.push({ id: data.id, right: isRight, missed: false });

    caption(
      `<b>${mark === '90' ? '90점' : mark === '+' ? '합격' : '감점'}</b> ${data.lines[choice]}` +
      (isRight ? '' : `<br><span class="why">구공이의 속내 — ${data.why}</span>`),
      isRight ? 'ok' : 'ng'
    );
    updateHud();
    G.autoNext = 3.4;
  }

  function missHuman() {
    const data = G.human.data;
    G.human.state = 'react';
    G.human.walking = false;
    G.streak = 0;
    G.dayResults.push({ id: data.id, right: false, missed: true });
    G.results.push({ id: data.id, choice: null, right: false, missed: true });
    caption(`놓쳤다. <b>${data.name}</b>이(가) 가 버렸다.<br><span class="why">구공이의 속내 — ${data.why}</span>`, 'ng');
    setNotesEnabled(false);
    hideBubble();
    hideNameTag();
    Sound.miss();
    G.phase = 'judged';
    G.autoNext = 2.2;
  }

  function nextHuman() {
    if (!G.human || (G.human.state !== 'react')) { G.autoNext = 0; return; }
    G.autoNext = 0;
    G.human.state = 'leave';
    G.human.walking = true;
    G.human.facing = 1;
    G.phase = 'leaving';
  }

  function afterLeave() {
    const done = G.round;          // 방금 채점한 라운드 (0부터)
    G.human = null;
    G.round = done + 1;
    updateHud();
    if (done === 1) { travelTo('out'); return; }              // 집 안 → 골목
    if (done === 3) { travelTo('shop'); return; }             // 골목 → 편의점 앞
    if (done === 4) { leaveStore(); return; }                 // 편의점 → 밖 → 공원
    if (done >= ROUNDS_PER_DAY - 1) {                         // 공원 → 하루 끝
      if (G.day + 1 >= DAYS.length) endRun();
      else endDay();
      return;
    }
    spawnHuman();
  }

  /* ── 장소 이동 연출 ── */
  function travelTo(place) {
    const cfg = {
      out: {
        place: 'out', spawnX: 24, walkTo: 444,
        outCaption: '구공이가 문가로 걸어간다. 골목으로 나가자.',
        inCaption: '골목이다. 지나가는 인간을 살펴보자.',
        door: true
      },
      shop: {
        place: 'shop', spawnX: 34, walkTo: worldOf('out') - 14,
        outCaption: '골목 끝으로 걸어간다. 편의점 불빛이 보인다.',
        inCaption: SHOP_HINT_A,
        door: false
      }
    }[place];
    if (cfg) startTravel(cfg);
  }

  function startTravel(cfg) {
    G.phase = 'trans';
    G.human = null;
    G.walkTo = null;
    G.holding = 0;
    hideBubble();
    hideNameTag();
    setNotesEnabled(false);
    ui.fade.classList.remove('on');
    caption(cfg.outCaption || '');
    G.trans = { stage: cfg.immediate ? 'out' : 'walk', t: 0, cfg };
    if (cfg.immediate) {
      if (cfg.door) Sound.door();
      ui.fade.classList.add('on');
    }
  }

  function updateTrans(dt) {
    const tr = G.trans;
    const c = tr.cfg;
    tr.t += dt;
    if (tr.stage === 'walk') {
      const dir = Math.sign(c.walkTo - G.cat.x) || 1;
      G.cat.walking = true;
      G.cat.facing = dir;
      G.cat.x += dir * 96 * dt;
      const arrived = dir > 0 ? G.cat.x >= c.walkTo - 1 : G.cat.x <= c.walkTo + 1;
      if (arrived || tr.t > 7) {
        G.cat.x = c.walkTo;
        G.cat.walking = false;
        tr.stage = 'out';
        tr.t = 0;
        if (c.door) Sound.door();
        ui.fade.classList.add('on');
      }
    } else if (tr.stage === 'out') {
      if (tr.t > 0.75) {
        tr.stage = 'swap';
        tr.t = 0;
        G.scene = c.place;
        Scene.setScene(c.place, DAYS[G.day], 3500 + G.day * 91 + c.place.length * 17);
        G.cat = { x: c.spawnX, facing: 1, walking: false, sniffing: 0 };
        G.cam = clamp(c.spawnX - VIS_W / 2 + 7, 0, worldOf(c.place) - VIS_W);
        updateHud();
      }
    } else if (tr.stage === 'swap') {
      if (tr.t > 0.35) {
        tr.stage = 'in';
        tr.t = 0;
        ui.fade.classList.remove('on');
      }
    } else if (tr.stage === 'in') {
      if (tr.t > 0.55) {
        G.trans = null;
        beginPlace();
      }
    }
  }

  /* 편의점 앞: 자동문 앞에 닿으면 안으로 */
  function enterStore() {
    if (G.phase !== 'play') return;
    startTravel({
      place: 'store', spawnX: 26, immediate: true, door: true,
      outCaption: '자동문이 열린다. 냉장고 바람이 분다.',
      inCaption: '편의점 안이다. 계산대 쪽 인간을 살펴보자.'
    });
  }

  /* 편의점 안: 출입문으로 나가 골목 → 공원 */
  function leaveStore() {
    startTravel({
      place: 'shop', spawnX: SHOP_DOOR + 2, walkTo: STORE_EXIT, door: true,
      outCaption: '구공이가 출입문 쪽으로 걸어간다.',
      inCaption: SHOP_HINT_B
    });
  }

  function goPark() {
    if (G.phase !== 'play') return;
    startTravel({
      place: 'park', spawnX: 52, walkTo: worldOf('shop') - 16,
      outCaption: '골목 끝, 공원 입구로 걸어간다.',
      inCaption: '공원이다. 넓다. 오늘의 마지막 인간을 찾아보자.'
    });
  }

  /* ─────────────── 정산 ─────────────── */
  function endDay() {
    G.phase = 'dayend';
    hideBubble();
    hideNameTag();
    const results = G.dayResults;
    const right = results.filter(r => r.right).length;
    const missed = results.filter(r => r.missed).length;
    const total = results.length;

    $('#dayend-label').textContent = `${DAYS[G.day].label} 정산`;
    $('#dayend-title').textContent = right === total ? '완벽한 심사' : right >= total - 1 ? '좋은 심사' : '흔들린 심사';
    $('#dayend-stamps').innerHTML = results.map((r, i) =>
      `<span class="stamp ${r.missed ? 'miss' : r.right ? 'ok' : 'ng'}" style="animation-delay:${i * 90}ms">${r.missed ? '?' : r.right ? '✓' : '✕'}</span>`
    ).join('');
    const key = right === total ? 'perfect' : right >= total - 1 ? 'good' : right >= 2 ? 'meh' : 'bad';
    $('#dayend-comment').innerHTML = `${DAY_END[key]}<br><span style="font-size:11px;color:#a08a6d">정확 ${right}/${total}${missed ? ` · 놓침 ${missed}` : ''}</span>`;
    $('#dayend-score').textContent = G.score;
    $('#btn-nextday').textContent = `${DAYS[G.day + 1].label}로 →`;
    setScreen('dayend');
    Sound.meow();
  }

  function endRun() {
    G.phase = 'final';
    hideBubble();
    hideNameTag();
    const correct = G.correct;
    const rank = RANKS.find(r => correct >= r.min) || RANKS[RANKS.length - 1];
    $('#rank-title').textContent = rank.title;
    $('#rank-desc').textContent = rank.desc;
    $('#final-correct').textContent = `${correct}/${ROUNDS_PER_DAY * DAYS.length}`;
    $('#final-score').textContent = G.score;
    $('#final-maxcombo').textContent = G.maxCombo;

    const best = store.get('gugoong.best', null);
    if (!best || G.score > best.score) {
      store.set('gugoong.best', { score: G.score, correct, title: rank.title, at: Date.now() });
      $('#final-best').textContent = '새 최고 기록! 🐾';
    } else {
      $('#final-best').textContent = `최고 기록 · ${best.score} 냥력 (${best.title})`;
    }
    setScreen('final');
    Sound.win();
  }

  /* ─────────────── 루프 ─────────────── */
  function loop(now) {
    requestAnimationFrame(loop);
    if (!G.lastT) G.lastT = now;
    let dt = (now - G.lastT) / 1000;
    G.lastT = now;
    if (dt > 0.2) dt = 0.2;
    G.clock = now;

    /* 한 컷 이벤트가 떠 있는 동안은 무대를 멈추고 컷만 그린다 */
    if (G.cut) {
      G.cut.t += dt;
      Cut.draw(G.cut.ev.id, G.cut.t / G.cut.dur, DAYS[G.day].theme);
      if (G.cut.t >= G.cut.dur) finishCut();
      return;
    }

    const worldMax = worldOf(G.scene);
    const h = G.human;

    /* 고양이 이동 */
    if (G.phase === 'play' && !G.trans) {
      let dir = G.holding;
      // 탭으로 지정한 목적지까지 자동으로 걸어간다
      if (dir === 0 && G.walkTo != null) {
        const gapTo = G.walkTo - G.cat.x;
        if (Math.abs(gapTo) < 2.5) { G.walkTo = null; }
        else dir = Math.sign(gapTo);
      }
      // 인간 앞에서는 걸음을 멈추고 마주 본다 (지나치지 않게)
      if (dir !== 0 && G.human && G.human.state === 'idle') {
        const gap = G.human.x - G.cat.x;
        if (Math.sign(gap) === dir && Math.abs(gap) <= 30) { dir = 0; G.walkTo = null; }
      }
      G.cat.walking = dir !== 0;
      if (dir !== 0) {
        G.cat.x = clamp(G.cat.x + dir * 54 * dt, 8, worldMax - 10);
        G.cat.facing = dir;
        Sound.step(now);
      }
    }
    if (G.cat.sniffing > 0) G.cat.sniffing = Math.max(0, G.cat.sniffing - dt);

    /* 인간 상태 */
    if (h) {
      if (h.state === 'enter') {
        h.walking = true;
        const dx = h.target - h.x;
        if (Math.abs(dx) < 1.5) {
          h.x = h.target;
          h.walking = false;
          h.state = 'idle';
          h.stayLeft = h.stay;
          showBubble(h);
          Sound.tap();
          setNotesEnabled(false);
        } else {
          h.x += Math.sign(dx) * 34 * dt;
          h.facing = Math.sign(dx);
        }
      } else if (h.state === 'idle') {
        h.stayLeft -= dt;
        h.facing = G.cat.x >= h.x ? 1 : -1;
        const near = Math.abs(G.cat.x - h.x) < PROX;
        setNotesEnabled(near);
        if (near && Math.abs(G.cat.x - h.x) < PROX - 4) faceHuman();
        if (h.stayLeft <= 0) missHuman();
      } else if (h.state === 'react') {
        /* 대기 */
      } else if (h.state === 'leave') {
        h.walking = true;
        h.x += 78 * dt;
        const offScreen = h.x > G.cam + VIS_W + 12 || h.x < G.cam - 40;
        if (G.phase === 'leaving' && offScreen) {
          afterLeave();
        } else if (h.x > worldMax + 60) {
          h.x = worldMax + 60;
        }
      }
    }

    if (G.autoNext > 0) {
      G.autoNext -= dt;
      if (G.autoNext <= 0) nextHuman();
    }

    if (G.trans) updateTrans(dt);

    /* 편의점 앞: 문 앞에 닿으면 안으로, 나온 뒤 끝까지 걸으면 공원으로 */
    if (G.phase === 'play' && !G.trans && G.scene === 'shop' && !G.human) {
      if (G.round === 4 && Math.abs(G.cat.x - SHOP_DOOR) <= 6) enterStore();
      else if (G.round >= 5 && G.cat.x >= worldOf('shop') - 26) goPark();
    }

    /* 카메라 */
    const camTarget = clamp(G.cat.x - VIS_W / 2 + 7, 0, worldMax - VIS_W);
    G.cam += (camTarget - G.cam) * Math.min(1, dt * 6);

    /* 무대 위 DOM (점수/말풍선) 위치 갱신 */
    for (let i = G.pops.length - 1; i >= 0; i--) {
      const p = G.pops[i];
      p.life -= dt;
      if (p.life <= 0 || !p.el.isConnected) { G.pops.splice(i, 1); continue; }
      const pos = toStage(p.wx, p.wy);
      p.el.style.left = clamp(pos.left, 9, 91) + '%';
      p.el.style.top = pos.top + '%';
    }
    if (h) {
      const feet = floorOf(G.scene);
      const hh = humanH(h.data && h.data.hScale);
      if (G.tagEl) {
        const p = toStage(h.x + 8, feet - hh - 1);
        G.tagEl.style.left = clamp(p.left, 12, 88) + '%';
        G.tagEl.style.top = p.top + '%';
      }
      if (G.bubbleEl) {
        const p = toStage(h.x + 8, feet - hh - 12);
        // 화면 가장자리에서 말풍선이 잘리지 않게 좌우를 붙잡아 둔다
        G.bubbleEl.style.left = clamp(p.left, 16, 84) + '%';
        G.bubbleEl.style.top = p.top + '%';
      }
    }

    /* 이동 화살표 */
    if (G.phase === 'play') {
      const near = h && h.state === 'idle' && Math.abs(G.cat.x - h.x) < PROX;
      ui.arrowL.classList.toggle('show', G.holding !== -1 && !near);
      ui.arrowR.classList.toggle('show', G.holding !== 1 && !near);
    } else {
      ui.arrowL.classList.remove('show');
      ui.arrowR.classList.remove('show');
    }

    const entities = [];
    if (h) {
      entities.push({ kind: 'human', x: h.x, sprite: h.sprite, facing: h.facing, walking: h.walking, mood: h.mood, hScale: h.data && h.data.hScale });
    }
    /* 공원에는 그냥 산책하는 사람들도, 편의점에는 진열대를 보는 손님도 있다 (채점 대상은 아니다) */
    if (G.scene === 'store') {
      // 진열대를 보는 손님. 채점 대상이 그 자리에 있으면 계산대 쪽으로 비켜 선다.
      const shopperX = (h && Math.abs(h.x - 76) < 56) ? 306 : 76;
      entities.push({
        kind: 'human', x: shopperX, sprite: 'assets/people/churu.png',
        facing: 1, walking: false, hScale: 0.96
      });
    }
    if (G.scene === 'park') {
      const p1 = now * 0.00011;
      entities.push({
        kind: 'human', x: clamp(360 + Math.sin(p1) * 170, 20, worldOf('park') - 20),
        sprite: 'assets/people/churu.png', facing: Math.cos(p1) > 0 ? 1 : -1, walking: true
      });
      const p2 = now * 0.000085 + 2.2;
      entities.push({
        kind: 'human', x: clamp(660 + Math.sin(p2) * 150, 20, worldOf('park') - 20),
        sprite: 'assets/people/tail.png', facing: Math.cos(p2) > 0 ? 1 : -1, walking: true, hScale: 0.92
      });
    }
    entities.push({ kind: 'cat', x: G.cat.x, facing: G.cat.facing, walking: G.cat.walking, sniffing: G.cat.sniffing > 0 });

    Scene.setProps(G.props);
    Scene.draw(now, G.cam, entities);
  }

  /* ─────────────── 조작 ─────────────── */
  function pointerDir(clientX) {
    const rect = ui.stage.getBoundingClientRect();
    const logical = ((clientX - rect.left) / rect.width) * VIEW_W;
    const catScreen = (G.cat.x - G.cam) * ZOOM;
    if (Math.abs(logical - catScreen) < 12) return 0;
    return logical > catScreen ? 1 : -1;
  }

  function bind() {
    $('#btn-start').addEventListener('click', () => { Sound.meow(); startRun(); });
    $('#btn-howto').addEventListener('click', () => { ui.modal.hidden = false; });
    $('#btn-help').addEventListener('click', () => { ui.modal.hidden = false; });
    $('#btn-close-help').addEventListener('click', () => { ui.modal.hidden = true; Sound.tap(); });
    ui.modal.addEventListener('click', (e) => { if (e.target === ui.modal) ui.modal.hidden = true; });

    $('#btn-mute').addEventListener('click', () => {
      Sound.set(!Sound.isOn());
      updateHud();
      if (Sound.isOn()) Sound.tap();
    });

    ui.clues.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (chip) observe(chip.dataset.clue);
    });
    ui.judge.addEventListener('click', (e) => {
      const btn = e.target.closest('.sign');
      if (btn) judge(btn.dataset.judge);
    });

    // 한 컷은 탭하면 바로 넘어간다
    ui.cut.addEventListener('pointerdown', (e) => { e.preventDefault(); finishCut(); });

    // 무대 누르고 걷기 / 톡 누르면 그 지점까지 걸어가기
    let pressing = false;
    let pressAt = 0;
    let pressX = 0;
    let moved = 0;
    const worldAt = (clientX) => {
      const rect = ui.stage.getBoundingClientRect();
      const logical = ((clientX - rect.left) / rect.width) * VIEW_W;
      return clamp(G.cam + logical / ZOOM, 8, worldOf(G.scene) - 10);
    };
    const start = (e) => {
      if (G.phase !== 'play') return;
      pressing = true;
      pressAt = Date.now();
      pressX = e.clientX;
      moved = 0;
      // 누른 지점까지 걸어가는 목적지 + 누르고 있는 동안은 그 방향으로
      G.walkTo = worldAt(e.clientX);
      G.holding = pointerDir(e.clientX);
      e.preventDefault();
    };
    const move = (e) => {
      if (!pressing) return;
      if (Math.abs(e.clientX - pressX) > 6) { moved++; G.walkTo = null; }
      pressX = e.clientX;
      G.holding = pointerDir(e.clientX);
    };
    const end = () => {
      pressing = false;
      G.holding = 0;
    };

    ui.stage.addEventListener('pointerdown', start);
    window.addEventListener('resize', () => { if (Scene.refit) Scene.refit(); });
    ui.stage.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);

    // 키보드
    document.addEventListener('keydown', (e) => {
      if (G.phase === 'play') {
        if (e.key === 'ArrowLeft') { G.holding = -1; e.preventDefault(); }
        if (e.key === 'ArrowRight') { G.holding = 1; e.preventDefault(); }
        if (e.key === '1') observe('smell');
        if (e.key === '2') observe('eyes');
        if (e.key === '3') observe('act');
        if (e.key === 'a') judge('plus');
        if (e.key === 's') judge('minus');
        if (e.key === 'd') judge('ninety');
      } else if (G.phase === 'judged' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        nextHuman();
      }
    });
    document.addEventListener('keyup', (e) => {
      if ((e.key === 'ArrowLeft' && G.holding === -1) || (e.key === 'ArrowRight' && G.holding === 1)) G.holding = 0;
    });

    $('#btn-nextday').addEventListener('click', () => {
      Sound.tap();
      startDay(G.day + 1);
      setScreen('game');
    });

    $('#btn-replay').addEventListener('click', () => { Sound.tap(); startRun(); });

    $('#btn-share').addEventListener('click', async () => {
      const text = `구공이 90점 채점소 — ${$('#rank-title').textContent}, 정확 ${$('#final-correct').textContent}, ${G.score} 냥력 🐾`;
      try {
        await navigator.clipboard.writeText(text);
        $('#btn-share').textContent = '복사됨!';
      } catch (err) {
        $('#btn-share').textContent = '복사 실패';
      }
      setTimeout(() => { $('#btn-share').textContent = '결과 복사'; }, 1600);
    });

    document.addEventListener('visibilitychange', () => { G.lastT = 0; G.holding = 0; });
  }

  /* ─────────────── 초기화 ─────────────── */
  function init() {
    IMG.cat = loadImage('assets/gugoong.png');
    IMG.catRight = loadImage('assets/gugoong-right.png');
    for (const h of HUMANS) IMG.people[h.sprite] = loadImage(h.sprite);

    const best = store.get('gugoong.best', null);
    if (best) ui.best.textContent = `최고 기록 · ${best.score} 냥력 (${best.title})`;
    Scene.setScene('in', DAYS[0], 1000);
    bind();
    updateHud();
    requestAnimationFrame(loop);

    /* 개발 확인용 (?dev=1) — 장소를 바로 열어 본다. 일반 플레이에는 관여하지 않는다. */
    if (/[?&]dev=1/.test(location.search)) {
      window.__gugoongDev = {
        G, PLACES, EVENTS, Scene, startRun, startDay, beginPlace, showCut, finishCut,
        go(place, x) {
          if (G.cut) finishCut();
          G.cut = null;
          ui.cut.hidden = true;
          G.scene = place;
          Scene.setScene(place, DAYS[G.day || 0], 4242);
          const w = worldOf(place);
          G.cat = { x: x == null ? 40 : x, facing: 1, walking: false, sniffing: 0 };
          G.cam = clamp(G.cat.x - VIS_W / 2 + 7, 0, w - VIS_W);
          G.human = null;
          G.trans = null;
          setScreen('game');
          updateHud();
        },
        showEvent(id) {
          const ev = EVENTS.find(e => e.id === id);
          if (ev) showCut(ev, () => {});
        }
      };
    }
  }

  init();
})();
