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
  function make(f, size, S = 512) {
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
  // 넓은 재질은 1024칸으로. 구름 무늬를 부드럽게 읽어 온다
  const nz = (N, x, y) => { const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, a = ix & 511, b = (ix + 1) & 511, c = (iy & 511) * S, d = ((iy + 1) & 511) * S; return (N[c + a] * (1 - u) + N[c + b] * u) * (1 - v) + (N[d + a] * (1 - u) + N[d + b] * u) * v; };
  const tileTint = Array.from({ length: 16 }, R);
  // 벽: 위는 물때가 흘러내린 회색 콘크리트, 아래는 푸른 페인트가 크게 벗겨져 하얀 회벽이 드러난다 (가로 5.6m)
  // green: 챕터 1은 작가님 영상 속 복도처럼 초록 페인트에 허옇게 들뜬 벽지
  // 1 소아병동: 빛바랜 분홍과 물방울 벽지 / 2 응급실: 파란 페인트 / 3 영안실: 곰팡이 낀 흰 타일 / 4 사진 속: 나무 판벽과 줄무늬 벽지
  const mkWall = K => make((x, y) => {
    const h = 1 - y / 1024, big = nz(N3, x / 2, y / 2), mid = nz(N2, x / 2 + 90, y / 2), fine = nz(N2, x, y), n = nz(N1, x, y), f = N4[(y & 511) * S + (x & 511)], run = nz(N2, x * 1.5, y * .035 + 40), thin = nz(N4, x * .5, y * .02);
    const line = [.425, .4, .425, .66, .4][K] + (f - .5) * .004, low = h < line; let c, ht = .62 + f * .1, ro = .85;
    if (low) {
      c = [[86, 101, 90], [136, 98, 94], [62, 86, 106], [150, 156, 150], [84, 58, 38]][K].map(v => v * (.78 + n * .45)); ht += .07; ro = .42 + fine * .3;
      const p = mid * .5 + fine * .36 + f * .14 + sm(.16, .02, h) * .05, pe = sm(.572, .58, p), rim = sm(.555, .572, p) * (1 - pe), sh = sm(.58, .572, mid * .5 + nz(N2, x, y - 5) * .36 + f * .14 + sm(.16, .02, h) * .05) * pe;
      const pl = 172 * (.72 + n * .42) * (.92 + f * .16); c = c.map((v, k) => mix(v * (1 + rim * .45), pl * [1, .985, .94][k], pe) * (1 - sh * .5)); ht -= pe * .32; ro = mix(ro, .96, pe);
      const sc = sm(.7, .76, nz(N4, x * .12, y * 1.2)) * .16; c = c.map(v => v * (1 + sc));
      if (K === 3) { const T = 32, tx = x % T, ty = y % T, e = Math.min(tx, ty, T - tx, T - ty), j = sm(2.2, .6, e), t = tileTint[((x / T | 0) * 7 + (y / T | 0) * 3) & 15], mo = sm(.48, .7, mid * .6 + big * .4) * (.5 + .5 * sm(.7, 0, h)), gone = t > .93 && big > .45; const v = gone ? 84 * (.7 + n * .5) : 168 * (.72 + n * .36) * (.9 + t * .14); c = [v * (1 - mo * .5), v * (1.01 - mo * .4), v * (.97 - mo * .55)].map(q => q * (1 - j * .55)); ht = gone ? .35 : .75 - j * .35; ro = gone ? .95 : .22 + mo * .5 + j * .3; }
      if (K === 4) { const T = 64, tx = x % T, e = Math.min(tx, T - tx), j = sm(3, .5, e), gr = nz(N2, x * 2.2, y * .09 + (x / T | 0) * 37), v = (.55 + gr * .75) * (.85 + n * .3) * (1 - j * .7), we = sm(.56, .66, fine * .5 + big * .5); c = [86 * v, 60 * v, 40 * v].map(q => q * (1 + we * .5)); ht = .7 - j * .4 + gr * .1; ro = .5 + we * .3; }
    } else {
      const v = [166, 168, 156, 140, 150][K] * (.7 + n * .52); c = [v, v * 1.005, v * .985];
      if (K === 1) { const T = 64, r = (y / T | 0) & 1, a = (x + r * 32) % T - 32, b = y % T - 32, d = sm(11, 8, Math.hypot(a, b)) * (.35 + .65 * sm(.35, .6, fine)); const q = [[186, 120, 112], [124, 150, 158], [188, 160, 96]][((x + r * 32) / T + (y / T | 0) | 0) % 3]; c = c.map((u, k) => mix(u, q[k] * (.7 + n * .5), d * .75)); }
      if (K === 4) { const s = (x % 64) < 30 ? 1 : .8, a = x % 64 - 15, b = y % 64 - 32, d = sm(9, 6, Math.abs(a) + Math.abs(b) * .7); c = [v * s, v * s * .93, v * s * .78].map(u => u * (1 - d * .35)); }
      if (K !== 3) { const q = Y => nz(N2, x * .8 + 30, Y * .42 + 11) * .62 + nz(N1, x * 1.6, Y * .8) * .26 + f * .12, L0 = [0, .02, .01, 0, .015][K], a = q(y) - L0, pe = sm(.56, .566, a), rim = sm(.53, .558, a) * (1 - pe), sh = sm(.566, .556, q(y - 9) - L0) * pe; c = c.map((u, k) => mix(u * (1 + rim * .42), [92, 88, 80][k] * (.65 + n * .6), pe) * (1 - sh * .55)); ht += rim * .2 - pe * .3; }
      const p = big * .5 + fine * .38 + f * .12 - (K === 3 ? 0 : .05), pe = sm(.6, .612, p), rim = sm(.585, .6, p) * (1 - pe); c = c.map((q, k) => mix(q * (1 + rim * .18), [104, 101, 94][k] * (.7 + n * .5), pe)); ht -= pe * .25;
      const d = sm(.5, .74, run) * (.35 + .65 * sm(.42, 1, h)) * .55 + sm(.56, .78, thin) * sm(.5, .98, h) * .4; c = c.map((q, k) => q * (1 - d * [.72, .76, .84][k])); ro -= d * .25;
    }
    if (Math.abs(h - line) < .007) c = c.map(v => v * .5);
    let d = 1 - sm(.4, .72, big) * .22; d *= 1 - sm(.13, 0, h) * .6; d *= 1 - sm(.88, 1, h) * .5;
    if (h < .045) { c = [36, 39, 43].map(v => v * (.8 + n * .4)); ht = .82; ro = .45; }
    return [...c.map(v => v * d * (.93 + f * .14)), cl(ht), cl(ro)];
  }, [5.6, 2.8], 1024);
  const wall = mkWall(0), wallSet = [[wall.map, wall.bumpMap, wall.roughnessMap]]; let wallNow = 0;
  const wallFor = n => { if (n === wallNow) return; wallSet[wallNow].forEach(t => t.dispose()); wallNow = n; const s = wallSet[n] || (wallSet[n] = (m => [m.map, m.bumpMap, m.roughnessMap])(mkWall(n))); [wall.map, wall.bumpMap, wall.roughnessMap] = s; }; // 안 쓰는 층의 그림은 그래픽 기억에서 내린다
  // 바닥: 닳아서 번들거리는 회색 바닥. 이음새는 희미하고, 때와 물기가 얼룩져 있다 (3.6m)
  const floor = make((x, y) => {
    const T = 256, tx = x % T, ty = y % T, e = Math.min(tx, ty, T - tx, T - ty), k = tileTint[(y / T | 0) * 4 + (x / T | 0)];
    const joint = sm(2.4, .6, e), n = nz(N1, x / 2, y / 2), g = nz(N2, x, y), f = N4[(y & 511) * S + (x & 511)], big = nz(N3, x / 2, y / 2);
    let b = mix(112, 122, k) * (.62 + n * .6) * (.9 + f * .2); b *= 1 - joint * .5;
    const dirt = sm(.5, .7, g * .6 + big * .4), speck = f > .72 ? sm(.52, .6, g) : 0, wet = sm(.5, .6, big), sc = sm(.72, .78, nz(N4, x * .9, y * .07 + 9)) * .1; b *= (1 - dirt * .5) * (1 + sc) * (1 - speck * .35);
    return [b * .97 * (1 - wet * .32), b * (1 - wet * .3), b * 1.01 * (1 - wet * .27), cl(.7 - joint * .4 - dirt * .05 + f * .05 + speck * .2), cl(mix(.3 + dirt * .4 + g * .12, .07, wet))];
  }, [3.6, 3.6], 1024);
  // 천장: 60cm 흡음 텍스 16장. 장마다 색이 다르고, 물이 새서 누렇게 번진 장이 있다 (2.4m)
  const ceTint = Array.from({ length: 16 }, R);
  const ceil = make((x, y) => {
    const T = 256, tx = x % T, ty = y % T, e = Math.min(tx, ty, T - tx, T - ty), k = ceTint[(y / T | 0) * 4 + (x / T | 0)], f = N4[(y & 511) * S + (x & 511)], n = nz(N1, x / 2, y / 2), g = nz(N3, x / 2 + 200, y / 2);
    const bar = e < 7, hole = !bar && nz(N4, x * .83, y * .83) > .7 ? .62 : 1, lip = !bar && e < 12 ? .72 : 1, st = sm(.5, .66, g * .7 + k * .25), ring = sm(.5, .53, g * .7 + k * .25) * (1 - sm(.53, .58, g * .7 + k * .25));
    const v = (bar ? 132 : mix(112, 146, k) * hole * lip) * (.72 + n * .45);
    return [v * (1 - st * .2 - ring * .2), v * (1 - st * .27 - ring * .27), v * (1 - st * .35 - ring * .34) * .98, bar ? .9 : .42 * hole + f * .2, bar ? .6 : .95];
  }, [2.4, 2.4], 1024);
  const metalF = (r, g, b, rust, size) => { const m = make((x, y, i) => {
    const s = N4[(y * S + (x >> 4)) % (S * S)], ru = sm(rust, rust + .07, N2[i] * .7 + N1[i] * .3), v = .78 + N1[i] * .35 + s * .08;
    return [mix(r * v, 92 * (.5 + N4[i]), ru), mix(g * v, 48 * (.5 + N4[i]), ru), mix(b * v, 26 * (.5 + N4[i]), ru), cl(.5 + ru * .3 * N4[i]), mix(.34 + N2[i] * .25, .95, ru)];
  }, size || [1, 1]); m.metalness = .35; return m; };
  const steel = metalF(158, 164, 162, .60), paintM = metalF(120, 134, 128, .57), dark = metalF(46, 49, 50, .64);
  steel.metalness = .75;
  const door = make((x, y, i) => { const v = .68 + N1[i] * .5, sc = sm(.64, .68, N2[i]) * .3, k = N4[(y * S + (x >> 3)) % (S * S)] * .1;
    return [122 * (v - sc + k), 121 * (v - sc + k), 112 * (v - sc + k), .5 + N4[i] * .1, .5 + N2[i] * .3]; }, [1.3, 2.1]);
  const wood = make((x, y, i) => { const g = N2[(((y >> 0) * S) + ((x / 14 | 0) + S)) % (S * S)], w = Math.sin((x + N1[i] * 160) * .16) * .5 + .5, v = .55 + w * .22 + N1[i] * .35 + g * .12;
    return [100 * v, 73 * v, 52 * v, .5 + w * .15, .5 + N2[i] * .3]; }, [1, 1]);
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
  return { wallFor, R, canvasTex, smear, words, sign, night, cookie, mats: { wall, floor, ceil, steel, paintM, dark, door, wood, cloth, curtain, vinyl, ceramic, tileW, paper, cardboard } };
})();
