// 사진 파일 없이 캔버스에 그려서 만드는 재질들 (벽·바닥·금속·천·녹·창밖)
const TEX = (() => {
  let seed = 7;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = 512;
  // 이어 붙여도 티 안 나는 구름 무늬
  function fbm(base, oct) {
    const out = new Float32Array(S * S); let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
      const n = base << o, g = new Float32Array(n * n).map(R);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const fx = x / S * n, fy = y / S * n, ix = fx | 0, iy = fy | 0;
        let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const jx = (ix + 1) % n, jy = (iy + 1) % n;
        out[y * S + x] += amp * ((g[iy * n + ix] * (1 - u) + g[iy * n + jx] * u) * (1 - v) + (g[jy * n + ix] * (1 - u) + g[jy * n + jx] * u) * v);
      }
      tot += amp; amp *= .55;
    }
    return out.map(v => v / tot);
  }
  const N1 = fbm(4, 7), N2 = fbm(8, 6), N3 = fbm(3, 5), N4 = fbm(64, 3);
  const mix = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  // f(x,y,i) -> [r,g,b,높이,거칠기]
  function make(f, size) {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    const a = mk(), b = mk(), r = mk(), A = a.getContext('2d'), B = b.getContext('2d'), Q = r.getContext('2d');
    const ia = A.createImageData(S, S), ib = B.createImageData(S, S), ir = Q.createImageData(S, S);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const p = f(x, y, i), k = i * 4;
      ia.data[k] = p[0]; ia.data[k + 1] = p[1]; ia.data[k + 2] = p[2];
      ib.data[k] = ib.data[k + 1] = ib.data[k + 2] = p[3] * 255;
      ir.data[k] = ir.data[k + 1] = ir.data[k + 2] = p[4] * 255;
      ia.data[k + 3] = ib.data[k + 3] = ir.data[k + 3] = 255;
    }
    A.putImageData(ia, 0, 0); B.putImageData(ib, 0, 0); Q.putImageData(ir, 0, 0);
    const t = [a, b, r].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!i) t.colorSpace = 'srgb'; return t; });
    const m = new THREE.MeshStandardMaterial({ map: t[0], bumpMap: t[1], roughnessMap: t[2], roughness: 1, bumpScale: .02 });
    m.userData.size = size; return m;
  }
  const drip = new Float32Array(S); for (let i = 0; i < 34; i++) { const x = R() * S | 0, w = 1 + R() * 5, l = .15 + R() * .6; for (let d = -w; d <= w; d++) drip[(x + (d | 0) + S) % S] = Math.max(drip[(x + (d | 0) + S) % S], l * (1 - Math.abs(d) / (w + 1))); }
  // 벽: 위는 누런 회벽, 아래는 병원 특유의 청록 페인트. 벗겨지고 물 샌 자국
  const wall = make((x, y, i) => {
    const h = 1 - y / S, n = N1[i], g = N2[i], f = N4[i];
    let c = [176, 172, 156], ht = .62 + f * .1, ro = .82;
    const low = h < .43 + (f - .5) * .004;
    if (low) { c = [82, 116, 106]; ht += .05; ro = .5 + g * .25; }
    if (Math.abs(h - .43) < .008) { c = [44, 62, 58]; }
    const peel = sm(.60, .625, g * .62 + N3[i] * .38 + (low ? .02 : -.015));
    c = c.map((v, k) => mix(v, [128, 119, 102][k] * (.75 + f * .4), peel)); ht -= peel * .3; ro = mix(ro, .95, peel);
    const edge = sm(.585, .605, g * .62 + N3[i] * .38 + (low ? .02 : -.015)) * (1 - peel); c = c.map(v => v * (1 - edge * .25));
    let d = 1 - sm(.35, .75, n) * .32;
    d *= 1 - sm(.17, 0, h) * .55; d *= 1 - sm(.86, 1, h) * .4;
    d *= 1 - sm(drip[x] * 1.1, 0, 1 - h) * (drip[x] > 0 ? .35 : 0) * (.6 + g * .8);
    const wet = sm(.6, .72, N3[i]) * sm(.35, 1, h);
    c = [c[0] * d * (1 - wet * .3), c[1] * d * (1 - wet * .38), c[2] * d * (1 - wet * .52)];
    if (h < .045) { c = [38, 40, 38]; ht = .8; ro = .5; }
    return [...c.map(v => v * (.93 + f * .14)), cl(ht), cl(ro)];
  }, [2.8, 2.8]);
  // 바닥: 45cm 비닐 타일, 긁힘과 물기
  const tileTint = Array.from({ length: 16 }, R);
  const floor = make((x, y, i) => {
    const T = S / 4, tx = x % T, ty = y % T, e = Math.min(tx, ty, T - tx, T - ty), k = tileTint[(y / T | 0) * 4 + (x / T | 0)];
    const joint = sm(2.2, .6, e), n = N1[i], g = N2[i], f = N4[i];
    let b = mix(112, 128, k) * (.72 + n * .5) * (.9 + f * .2); b *= 1 - joint * .6;
    const dirt = sm(.5, .72, g); b *= 1 - dirt * .45;
    const wet = sm(.54, .62, N3[i]);
    return [b * .98 * (1 - wet * .3), b * (1 - wet * .28), b * .91 * (1 - wet * .25), cl(.7 - joint * .5 - dirt * .06 + f * .04), cl(mix(.3 + dirt * .45 + g * .15, .08, wet))];
  }, [1.8, 1.8]);
  const ceil = make((x, y, i) => {
    const T = S / 2, e = Math.min(x % T, y % T, T - x % T, T - y % T), f = N4[i], n = N3[i];
    const bar = e < 6, hole = !bar && N4[(i * 7) % (S * S)] > .74 ? .6 : 1, st = sm(.55, .7, n), ring = sm(.53, .56, n) * (1 - sm(.56, .6, n));
    const v = (bar ? 120 : 138 * hole) * (.8 + N1[i] * .35);
    return [v * (1 - st * .25 - ring * .3), v * (1 - st * .4 - ring * .45), v * (1 - st * .6 - ring * .6) * .94, bar ? .9 : .4 * hole + f * .2, .95];
  }, [1.2, 1.2]);
  const metalF = (r, g, b, rust, size) => { const m = make((x, y, i) => {
    const s = N4[(y * S + (x >> 4)) % (S * S)], ru = sm(rust, rust + .07, N2[i] * .7 + N1[i] * .3), v = .78 + N1[i] * .35 + s * .08;
    return [mix(r * v, 92 * (.5 + N4[i]), ru), mix(g * v, 48 * (.5 + N4[i]), ru), mix(b * v, 26 * (.5 + N4[i]), ru), cl(.5 + ru * .3 * N4[i]), mix(.34 + N2[i] * .25, .95, ru)];
  }, size || [1, 1]); m.metalness = .35; return m; };
  const steel = metalF(158, 164, 162, .60), paintM = metalF(120, 134, 128, .57), dark = metalF(46, 49, 50, .64);
  steel.metalness = .75;
  const door = make((x, y, i) => { const v = .68 + N1[i] * .5, sc = sm(.64, .68, N2[i]) * .3, k = N4[(y * S + (x >> 3)) % (S * S)] * .1;
    return [104 * (v - sc + k), 118 * (v - sc + k), 108 * (v - sc + k), .5 + N4[i] * .1, .5 + N2[i] * .3]; }, [1.3, 2.1]);
  const wood = make((x, y, i) => { const g = N2[(((y >> 0) * S) + ((x / 14 | 0) + S)) % (S * S)], w = Math.sin((x + N1[i] * 160) * .16) * .5 + .5, v = .55 + w * .22 + N1[i] * .35 + g * .12;
    return [112 * v, 78 * v, 50 * v, .5 + w * .15, .5 + N2[i] * .3]; }, [1, 1]);
  const cloth = make((x, y, i) => { const w = ((x & 3) < 2) ^ ((y & 3) < 2) ? .95 : 1.03, st = sm(.56, .7, N3[i]), v = (.72 + N1[i] * .42) * w;
    return [178 * v * (1 - st * .28), 176 * v * (1 - st * .45), 164 * v * (1 - st * .62), cl(N1[i] * .8 + (w - 1) * 2), .97]; }, [1, 1]);
  const curtain = make((x, y, i) => { const v = .7 + N1[i] * .4, st = sm(.6, .72, N3[i]); return [104 * v * (1 - st * .1), 138 * v * (1 - st * .4), 130 * v * (1 - st * .5), .5, .95]; }, [1, 1]);
  const vinyl = make((x, y, i) => { const v = .65 + N1[i] * .5, cr = sm(.62, .66, N2[i]); return [mix(58, 140, cr) * v, mix(80, 126, cr) * v, mix(92, 100, cr) * v, .6 - cr * .3, .42 + N2[i] * .3]; }, [1, 1]);
  const ceramic = make((x, y, i) => { const v = .8 + N1[i] * .25, st = sm(.58, .72, N3[i]); return [206 * v * (1 - st * .3), 206 * v * (1 - st * .45), 198 * v * (1 - st * .65), .5, .16 + st * .5]; }, [1, 1]);
  const tileW = make((x, y, i) => { const T = S / 8, e = Math.min(x % T, y % T, T - x % T, T - y % T), j = sm(3, 1, e), st = sm(.5, .72, N2[i]), v = (.78 + N1[i] * .3) * (1 - j * .55) * (1 - st * .3);
    return [168 * v, 176 * v * (1 - st * .06), 166 * v * (1 - st * .16), .7 - j * .5, .2 + st * .4 + j * .4]; }, [1.2, 1.2]);
  const paper = make((x, y, i) => { const l = y % 26 < 3 && x % 170 > 18 && N4[i] > .4 ? .55 : 1, v = (.75 + N1[i] * .35) * l; return [196 * v, 188 * v, 160 * v, .5, .95]; }, [.3, .3]);
  const cardboard = make((x, y, i) => { const v = .65 + N1[i] * .5; return [138 * v, 106 * v, 72 * v, .5 + N4[i] * .1, .95]; }, [1, 1]);

  function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = 'srgb'; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  // 핏자국·손자국 (투명 배경)
  const smear = kind => canvasTex(256, 256, (c, w) => {
    const blob = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(58,6,4,${a})`); g.addColorStop(.75, `rgba(44,4,3,${a * .9})`); g.addColorStop(1, 'rgba(40,4,3,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (kind === 'pool') { for (let i = 0; i < 60; i++) { const a = R() * 7, d = R() * R() * 85; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d * .8, 8 + R() * 30, .75); } for (let i = 0; i < 40; i++) { const a = R() * 7, d = 60 + R() * 60; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1 + R() * 4, .9); } }
    else if (kind === 'hand') { const hand = (ox, oy, s, dr) => { for (let i = 0; i < 12; i++) blob(ox + (R() - .5) * 34 * s, oy + (R() - .5) * 36 * s, 13 * s, .4); for (let f = 0; f < 5; f++) { const a = -2.3 + f * .36, L = (f ? 48 : 34) * s; for (let k = 0; k < 14; k++) blob(ox + Math.cos(a) * (18 * s + L * k / 14), oy + Math.sin(a) * (18 * s + L * k / 14), 5.5 * s, .5); } for (let k = 0; k < dr; k++) blob(ox - 12 * s + (k % 4) * 9 * s, oy + 14 + k * 1.7, 4 * s, .28); }; hand(85, 80, 1, 80); hand(180, 104, .9, 55); }
    else { for (let k = 0; k < 170; k++) blob(20 + k * 1.3, 128 + Math.sin(k * .05) * 14 + (R() - .5) * 46, 4 + R() * 12, .22); }
  });
  const words = (t, col = 'rgba(66,8,5,.92)') => canvasTex(512, 256, (c, w, h) => { c.fillStyle = col; c.font = '700 84px Batang,AppleMyungjo,"Noto Serif KR",serif'; c.textAlign = 'center'; t.split('\n').forEach((l, i) => { [...l].forEach((ch, k) => { c.save(); c.translate(w / 2 + (k - (l.length - 1) / 2) * 70, 95 + i * 95 + (R() - .5) * 14); c.rotate((R() - .5) * .22); c.fillText(ch, 0, 0); c.restore(); }); }); for (let i = 0; i < 26; i++) { c.globalAlpha = .55; c.fillRect(70 + R() * 370, 85 + R() * 80, 1.5 + R() * 2.5, 20 + R() * 90); } });
  const sign = (t, bg = '#d9ddd2', fg = '#1b3a35') => canvasTex(256, 96, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = '700 44px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h / 2 + 3); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(50,38,22,${R() * .22})`; c.fillRect(R() * w, R() * h, R() * 14, R() * 5); } });
  const night = canvasTex(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1c2b3c'); g.addColorStop(.7, '#3a5064'); g.addColorStop(1, '#141d26'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#05080b'; const br = (x, y, a, l, t) => { if (l < 6) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.lineWidth = t; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); br(X, Y, a + .2 + R() * .5, l * .76, t * .66); br(X, Y, a - .2 - R() * .5, l * .74, t * .66); }; br(70, 256, -1.45, 62, 11); br(200, 256, -1.7, 50, 8); c.strokeStyle = 'rgba(170,195,215,.3)'; c.lineWidth = 1; for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + 5 + R() * 22); c.stroke(); } });
  const cookie = canvasTex(256, 256, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); const g = c.createRadialGradient(128, 128, 0, 128, 128, 126); [[0, 255], [.16, 235], [.27, 150], [.36, 172], [.42, 105], [.62, 62], [.86, 34], [.95, 14], [1, 0]].forEach(([p, v]) => g.addColorStop(p, `rgb(${v},${v * .97 | 0},${v * .9 | 0})`)); c.fillStyle = g; c.fillRect(0, 0, w, w); for (let i = 0; i < 10; i++) { c.strokeStyle = `rgba(0,0,0,${.05 + R() * .1})`; c.lineWidth = 2 + R() * 6; c.beginPath(); c.arc(128 + R() * 14 - 7, 128 + R() * 14 - 7, 16 + R() * 90, R() * 6, R() * 6 + 2); c.stroke(); } });
  return { R, canvasTex, smear, words, sign, night, cookie, mats: { wall, floor, ceil, steel, paintM, dark, door, wood, cloth, curtain, vinyl, ceramic, tileW, paper, cardboard } };
})();
