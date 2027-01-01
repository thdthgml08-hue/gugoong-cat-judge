// 밤 골목 만들기: 길 지도, 담벼락, 가로등, 하늘
const MAP = [
  '#############',
  '#S..#...#...#',
  '###.#.#.#.#.#',
  '#...#.#...#.#',
  '#.###.###.#.#',
  '#.....#...#.#',
  '#.###.#.###.#',
  '#.#...#.....#',
  '#.#.#####.#.#',
  '#...#.....#.#',
  '#############',
  '#############',
  '#aa##bb##cc##',                                         // 여기부터 가게 안: 골목과는 문으로만 이어진다
  '#aa##bb##cc##',
  '#############'
];
const OUT = 12;                                            // 가게 안이 시작되는 줄. 그 위로 한 줄은 비워 둔다
const ROOMS = [                                            // at: 문 앞 골목 칸, dir: 문이 있는 쪽, col: 방이 시작하는 칸
  { id: 'shop', name: '러브선 슈퍼', at: [2, 1], dir: [0, 1], col: 1, k: 5, color: '#c9402f', say: '주인은 없고 불만 켜져 있다. 참치캔 진열이 조금 흐트러졌다.' },
  { id: 'comic', name: '골목 만화방', at: [8, 7], dir: [0, -1], col: 5, k: 3, color: '#2f5a4b', say: '종이 냄새가 난다. 소파 가운데가 고양이 크기로 눌려 있다.' },
  { id: 'wash', name: '보송 세탁소', at: [2, 5], dir: [0, -1], col: 9, k: 1, color: '#2f6f86', say: '따뜻하고 보송하다. 수건 위에 털이 붙어 있다.' }
];
const roomAt = (x, z) => cellOf(z) < OUT ? null : ROOMS.find(r => cellOf(x) === r.col || cellOf(x) === r.col + 1) || null;
const C = 3.4;                                             // 길 한 칸 너비(m)
const isOpen = (x, y) => !!MAP[y] && !!MAP[y][x] && MAP[y][x] !== '#';
const cellOf = v => Math.floor(v / C), mid = i => (i + .5) * C;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CELLS = [];
MAP.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '#') CELLS.push([x, y]); }));
function walkMap(x, y) {                                   // 한 칸에서 모든 칸까지의 길 거리와 온 길
  const d = { [x + ',' + y]: { n: 0, from: null, x, y } }, q = [[x, y]];
  for (const [a, b] of q) {
    const to = DIRS.map(([i, j]) => [a + i, b + j]);
    for (const r of ROOMS) { if (a === r.at[0] && b === r.at[1]) to.push([r.col, OUT]); if (a === r.col && b === OUT) to.push(r.at); }   // 문
    for (const [i, j] of to) { const k = i + ',' + j; if (isOpen(i, j) && !d[k]) { d[k] = { n: d[a + ',' + b].n + 1, from: a + ',' + b, x: i, y: j }; q.push([i, j]); } }
  }
  return d;
}
const wallsOf = (x, y) => DIRS.filter(([i, j]) => !isOpen(x + i, y + j));
// 고양이가 숨는 곳: 막다른 길과 모퉁이
const SPOTS = CELLS.filter(([x, y]) => { const w = wallsOf(x, y); return y < OUT && MAP[y][x] !== 'S' && (w.length === 3 || (w.length === 2 && w[0][0] * w[1][0] + w[0][1] * w[1][1] === 0)); });
const ROOM_SPOTS = ROOMS.map(r => [r.col + 1, OUT + 1]);
function clearView(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .25); for (let i = 0; i <= n; i++) if (!isOpen(cellOf(ax + (bx - ax) * i / n), cellOf(az + (bz - az) * i / n))) return false; return true; }

const doorOut = r => [mid(r.at[0]) + r.dir[0] * C / 2, mid(r.at[1]) + r.dir[1] * C / 2], doorIn = r => [mid(r.col), OUT * C];

const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function paint(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
function tex(img, rep) { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } t.needsUpdate = true; return t; }
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 벽돌: 한 장마다 색이 다르고, 군데군데 칠이 벗겨진 오래된 담
function brickWall() {
  return paint(512, 352, (g, W, H) => {
    g.fillStyle = '#3a2b27'; g.fillRect(0, 0, W, H);
    for (let y = 0, r = 0; y < H; y += 22, r++) for (let x = r % 2 ? -32 : 0; x < W; x += 64) {
      const q = x < 0 ? r * 97 : x + r * 31, v = (Math.sin(q * 12.99 + r * 7.1) * 43758.5 % 1 + 1) % 1, a = 92 + v * 62;
      for (const X of [x, x + W]) { g.fillStyle = `rgb(${a | 0},${a * (.42 + v * .1) | 0},${a * .33 | 0})`; g.fillRect(X + 2, y + 2, 60, 18); g.fillStyle = '#ffffff12'; g.fillRect(X + 2, y + 2, 60, 3); g.fillStyle = '#0003'; g.fillRect(X + 2, y + 16, 60, 4); }
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < .5 ? '#0000001c' : '#ffd9b012'; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 4, 1 + rnd() * 2); }
    for (let k = 0; k < 5; k++) { const cx = 60 + rnd() * 390, cy = 40 + rnd() * 270; for (let i = 0; i < 260; i++) { const t = rnd() * 6.3, q = rnd() * rnd() * 56; g.fillStyle = `rgba(196,172,146,${.12 + rnd() * .3})`; g.fillRect(cx + Math.cos(t) * q, cy + Math.sin(t) * q * .8, 3 + rnd() * 9, 2 + rnd() * 6); } }
  });
}
// 비 온 뒤의 돌바닥: 색 그림과 울퉁불퉁함 그림을 같이 만든다
function stones() {
  const N = 1024, list = []; for (let y = 0; y < N;) { const h = Math.min(N - y, 58 + rnd() * 40 | 0), H = N - y - h < 40 ? N - y : h; for (let x = 0; x < N;) { let w = 84 + rnd() * 90 | 0; if (N - x - w < 60) w = N - x; list.push([x, y, w, H, rnd()]); x += w; } y += H; }
  const slab = (g, [x, y, w, h], j) => { const q = (a, b) => 2 + ((Math.sin(a * 3.7 + b * 9.1) * 999 % 1 + 1) % 1) * j; g.beginPath(); g.moveTo(x + q(x, y), y + q(y, x)); g.lineTo(x + w * .5, y + q(w, y)); g.lineTo(x + w - q(x, h), y + q(y, w)); g.lineTo(x + w - q(h, y), y + h - q(w, x)); g.lineTo(x + w * .45, y + h - q(x, w)); g.lineTo(x + q(w, h), y + h - q(h, x)); g.closePath(); g.fill(); };
  const dots = (g, n, f) => { for (let i = 0; i < n; i++) { g.fillStyle = f(); g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 4, 1 + rnd() * 2.5); } };
  return [paint(N, N, g => { g.fillStyle = '#15110f'; g.fillRect(0, 0, N, N); for (const s of list) { const v = 62 + s[4] * 34; g.fillStyle = `rgb(${v + 9 | 0},${v + 1 | 0},${v - 5 | 0})`; slab(g, s, 5); } dots(g, 26000, () => rnd() < .5 ? '#0000002e' : '#ffe2c01a'); }),
    paint(N, N, g => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (const s of list) { const v = 120 + s[4] * 60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; slab(g, s, 5); } dots(g, 16000, () => rnd() < .5 ? '#00000040' : '#ffffff38'); })];
}
function facade(im, kind, h, opt) {
  const W = 512, H = Math.round(W * h / C), lit = paint(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }), L = lit.getContext('2d');
  const col = paint(W, H, g => {
    const t = im[kind], tw = W, th = tw * t.height / t.width;
    for (let y = H, r = 0; y > -th; y -= th, r++) for (let x = 0, k = 0; x < W; x += tw, k++) {   // 거울처럼 뒤집어 이어 붙인다
      g.save(); g.translate(x + (k % 2 ? tw : 0), y - (r % 2 ? 0 : th)); g.scale(k % 2 ? -1 : 1, r % 2 ? -1 : 1); if (r % 2) g.translate(0, 0); g.drawImage(t, 0, 0, tw + 1, th + 1); g.restore();
    }
    const m = v => H - v / C * W;                           // 바닥에서 v미터 높이
    g.fillStyle = '#4d4641'; if (kind !== 'stone') { g.fillRect(0, m(.42), W, H); g.fillStyle = '#6a615a'; g.fillRect(0, m(.42), W, 5); }
    for (const o of opt) {
      const x = o.x * W, w = o.w * W, y = m(o.y + o.h), hh = o.h / C * W;
      if (o.t === 'win') {
        g.fillStyle = '#1b1613'; g.fillRect(x - 9, y - 9, w + 18, hh + 18);
        const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, o.lit ? '#ffcf83' : '#26344f'); gr.addColorStop(1, o.lit ? '#d9822e' : '#141a29'); g.fillStyle = gr; g.fillRect(x, y, w, hh);
        if (o.lit) { L.fillStyle = gr; L.fillRect(x, y, w, hh); }
        for (const c of [g, L]) { c.fillStyle = '#1b1613'; c.fillRect(x + w / 2 - 4, y, 8, hh); c.fillRect(x, y + hh * .42, w, 6); for (let i = 1; i < 8; i++) c.fillRect(x + w * i / 8, y + hh * .48, 2.5, hh * .52); }
        g.fillStyle = '#8b7a69'; g.fillRect(x - 14, y + hh + 9, w + 28, 12);
      } else if (o.t === 'door') {
        g.fillStyle = '#19120e'; g.fillRect(x - 10, y - 10, w + 20, hh + 10); g.fillStyle = o.c; g.fillRect(x, y, w, hh);
        g.strokeStyle = '#0007'; g.lineWidth = 5; for (const [a, b] of [[.08, .06], [.55, .06], [.08, .54], [.55, .54]]) g.strokeRect(x + w * a, y + hh * b, w * .37, hh * .4);
        g.fillStyle = '#d8b46a'; g.beginPath(); g.arc(x + w * .5, y + hh * .5, 7, 0, 7); g.fill();
      } else if (o.t === 'shop') {
        g.fillStyle = '#120e0c'; g.fillRect(x - 10, y - 10, w + 20, hh + 10); const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, '#fff0c4'); gr.addColorStop(1, '#e8a653');
        for (const c of [g, L]) { c.fillStyle = gr; c.fillRect(x, y, w, hh); for (let r = 0; r < 4; r++) { const sy = y + hh * (.2 + r * .22); c.fillStyle = '#5a3a22'; c.fillRect(x, sy, w, 6); for (let i = 0; i < 16; i++) { c.fillStyle = ['#c9483a', '#f2c14e', '#3f7d6e', '#f7e9d0', '#d97b3f'][(i * 3 + r) % 5]; c.fillRect(x + 6 + i * w / 16, sy - 24 - (i * 7 + r * 5) % 13, w / 16 - 5, 24 + (i * 7 + r * 5) % 13); } } c.fillStyle = '#1b1613'; for (let i = 0; i < 4; i++) c.fillRect(x + w * i / 3 - 4, y, 8, hh); }
        const sy = m(o.y + o.h + .72); for (const c of [g, L]) { c.fillStyle = c === g ? '#c9402f' : '#7d2016'; c.fillRect(x - 18, sy, w + 36, 78); c.fillStyle = '#fff3df'; c.font = "700 52px Galmuri11,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('러브선 슈퍼', x + w / 2, sy + 41); }
      } else if (o.t === 'entry') {                         // 들어갈 수 있는 집: 불 켜진 유리문과 간판
        for (const [a, b, dr] of [[x, w, 1], [W * .05, W * .22, 0], [W * .73, W * .22, 0]]) {
          const top = dr ? y : m(1.95), bot = dr ? H - 6 : m(.75), gr = g.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, '#fff0c4'); gr.addColorStop(1, '#e8a653');
          g.fillStyle = o.c; g.fillRect(a - 12, top - 12, b + 24, bot - top + 18);
          for (const c of [g, L]) { c.fillStyle = gr; c.fillRect(a, top, b, bot - top); c.fillStyle = c === g ? o.c : '#0a0806'; if (dr) { c.fillRect(a + b / 2 - 5, top, 10, bot - top); c.fillRect(a, bot - 62, b, 62); } else { c.fillRect(a + b / 2 - 3, top, 6, bot - top); c.fillRect(a, (top + bot) / 2, b, 6); } }
          if (!dr) { for (const c of [g, L]) { c.fillStyle = '#5a2f14b0'; for (let i = 0; i < 6; i++) c.fillRect(a + 5 + i * b / 6, bot - 34 - (i * 17) % 23, b / 6 - 5, 34 + (i * 17) % 23); if (a > W / 2) { c.fillStyle = '#20140e'; c.beginPath(); c.ellipse(a + b * .72, bot - 26, 20, 30, 0, 0, 7); c.fill(); c.beginPath(); c.arc(a + b * .72, bot - 64, 17, 0, 7); c.fill(); c.beginPath(); for (const e of [-1, 1]) { c.moveTo(a + b * .72 + e * 16, bot - 90); c.lineTo(a + b * .72 + e * 17, bot - 62); c.lineTo(a + b * .72 + e * 3, bot - 78); } c.fill(); } } }
          if (dr) { for (const c of [g, L]) { c.fillStyle = o.c; c.font = "700 30px Galmuri11,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'영업'].forEach((s, i) => c.fillText(s, a + b * .25, top + 70 + i * 36)); [...'중'].forEach(s => c.fillText(s, a + b * .75, top + 88)); }
            g.fillStyle = '#e8c878'; g.fillRect(a + b / 2 - 22, top + 150, 9, 52); g.fillRect(a + b / 2 + 13, top + 150, 9, 52); }
        }
        const sy = m(3.05); for (const c of [g, L]) { c.fillStyle = c === g ? o.c : '#1a1210'; c.fillRect(W * .06, sy, W * .88, 92); c.fillStyle = '#fff3df'; c.font = "700 58px Galmuri11,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.name, W / 2, sy + 48); }
      } else if (o.t === 'pipe') { g.fillStyle = '#5b5148'; g.fillRect(x, 0, 15, H); g.fillStyle = '#8a7c6d'; g.fillRect(x + 3, 0, 4, H); }
    }
    const s = g.createLinearGradient(0, m(.9), 0, H); s.addColorStop(0, '#0000'); s.addColorStop(1, '#0008'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  });
  return new THREE.MeshLambertMaterial({ map: tex(col), emissive: 0xffffff, emissiveMap: tex(lit), emissiveIntensity: .85 });
}

function buildWorld(scene, im) {
  im.brick = brickWall();
  scene.fog = new THREE.FogExp2(0x1e2244, .036);
  scene.add(new THREE.HemisphereLight(0x7c8fd8, 0x5a3a24, .8));
  const wide = [MAP[0].length * C, (OUT - 1) * C];

  // 하늘: 사진처럼 파란 초저녁, 언덕 위 타워
  const sky = paint(2048, 1024, (g, W, H) => {
    const a = g.createLinearGradient(0, 0, 0, H * .52); a.addColorStop(0, '#0a1030'); a.addColorStop(.5, '#1b3270'); a.addColorStop(.85, '#4561a8'); a.addColorStop(1, '#a07f9c'); g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,250,230,${.2 + rnd() * .7})`; g.fillRect(rnd() * W, rnd() * H * .36, 1.6, 1.6); }
    g.fillStyle = '#14203f'; g.beginPath(); g.moveTo(0, H * .52); for (let x = 0; x <= W; x += 8) { const d = (x - 1300) / 300; g.lineTo(x, H * (.475 - .075 * Math.exp(-d * d) - .012 * Math.sin(x / 90) - .004 * Math.sin(x / 17))); } g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 260; i++) { const x = rnd() * W; g.fillStyle = rnd() < .8 ? '#ffc56e' : '#bfe4ff'; g.globalAlpha = .3 + rnd() * .6; g.fillRect(x, H * (.475 + rnd() * .03), 2, 2); } g.globalAlpha = 1;
    const tx = 1300, ty = H * .4; g.shadowBlur = 16; g.shadowColor = '#8fd8ff'; g.fillStyle = '#cfeeff'; g.fillRect(tx - 5, ty - 62, 10, 66); g.fillStyle = '#7fd0ff'; g.beginPath(); g.ellipse(tx, ty - 64, 17, 9, 0, 0, 7); g.fill(); g.fillRect(tx - 11, ty - 80, 22, 13); g.shadowColor = g.fillStyle = '#ff8fb8'; g.fillRect(tx - 2.5, ty - 134, 5, 56); g.shadowBlur = 0;
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.MeshBasicMaterial({ map: tex(sky), side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -5; scene.add(dome);

  // 바닥
  const [stone, bump] = stones(), rep = [MAP[0].length / 1.7, (OUT - 1) / 1.7];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(...wide), new THREE.MeshPhongMaterial({ map: tex(stone, rep), specular: 0xb08a60, shininess: 46, bumpMap: tex(bump, rep), bumpScale: 1.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(wide[0] / 2, 0, wide[1] / 2); scene.add(floor);

  // 담벼락과 집
  const win = (x, y, lit, w = .3, h = 1) => ({ t: 'win', x, y, w, h, lit }), door = (x, c) => ({ t: 'door', x, y: .05, w: .3, h: 2.1, c });
  const K = [
    ['brick', 5.4, [win(.58, 1.1, 1), win(.12, 3.5, 0), win(.58, 3.5, 1), door(.12, '#2f5a4b')]],
    ['plaster', 4.7, [win(.12, 1.15, 0, .34), win(.6, 3, 1, .28), { t: 'pipe', x: .9 }, door(.56, '#6d3a24')]],
    ['stone', 2.2, []],
    ['brick', 6.2, [win(.2, 1.3, 0, .6, 1), win(.2, 4, 1, .6, 1), { t: 'pipe', x: .05 }]],
    ['plaster', 2.5, []],
    ['brick', 5, [{ t: 'shop', x: .12, y: .3, w: .76, h: 1.9 }, win(.3, 3.7, 1, .4, .9)]]
  ].map(([k, h, o]) => ({ h, m: facade(im, k, h, o) }));
  const dark = new THREE.MeshLambertMaterial({ color: 0x2a2b33 });
  const giwa = new THREE.MeshLambertMaterial({ map: tex(paint(512, 128, (g, W, H) => { g.fillStyle = '#23252d'; g.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) { g.fillStyle = '#3a3e4b'; g.fillRect(i * 64 + 14, 0, 36, H); g.fillStyle = '#e6dccb'; g.beginPath(); g.arc(i * 64 + 32, H - 34, 21, 0, 7); g.fill(); g.fillStyle = '#b9ab98'; g.beginPath(); g.arc(i * 64 + 32, H - 34, 11, 0, 7); g.fill(); } })) });
  // 같은 재질의 벽은 한 덩어리로 합쳐 그린다
  const heap = new Map(), stack = (w, h, d, x, y, z, side, cap) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z);
    for (let f = 0; f < 6; f++) { if (f === 3 && y < h) continue; const m = f === 2 || f === 3 ? cap : side; if (!heap.has(m)) heap.set(m, { position: [], normal: [], uv: [] }); const o = heap.get(m); for (const k in o) { const a = g.attributes[k], n = a.itemSize * 6; for (let i = f * n; i < (f + 1) * n; i++) o[k].push(a.array[i]); } }
  };
  MAP.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== '#' || y >= OUT - 1) return;
    const edge = x === 0 || y === 0 || x === r.length - 1 || y === OUT - 2, shop = ROOMS.find(o => o.at[0] + o.dir[0] === x && o.at[1] + o.dir[1] === y);
    let k = (x * 7 + y * 13 + x * y * 3) % 5; if (edge && k === 4) k = 1; if (shop) k = shop.k;
    const { h, m } = K[k]; stack(C, h, C, mid(x), h / 2, mid(y), m, dark);
    if (shop) {                                            // 문이 있는 벽 한 면과, 골목 양쪽에서 보이는 돌출 간판
      const [i, j] = shop.dir, f = new THREE.Mesh(new THREE.PlaneGeometry(C, h), facade(im, ['', 'plaster', '', 'brick', '', 'brick'][k], h, [{ t: 'entry', x: .345, y: 0, w: .31, h: 2.1, c: shop.color, name: shop.name }, { t: 'win', x: .3, y: 3.5, w: .4, h: .8, lit: 1 }]));
      f.position.set(mid(x) - i * (C / 2 + .012), h / 2, mid(y) - j * (C / 2 + .012)); f.rotation.y = Math.atan2(-i, -j); scene.add(f);
      const [a, bb] = shop.name.split(' '), t = tex(paint(192, 192, g => { g.fillStyle = shop.color; g.fillRect(0, 0, 192, 192); g.strokeStyle = g.fillStyle = '#fff3df'; g.lineWidth = 6; g.strokeRect(9, 9, 174, 174); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 52px Galmuri11,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"; g.fillText(a, 96, 66); g.fillText(bb, 96, 130); }));
      const s = new THREE.Mesh(new THREE.BoxGeometry(.12, .62, .62), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .6 })); s.position.set(mid(x) - 1.25, 2.75, mid(y) - j * (C / 2 + .4)); scene.add(s);
    }
    if (k === 2 || k === 4) {
      stack(C + .34, .3, C + .34, mid(x), h + .1, mid(y), giwa, dark);
      const hip = new THREE.Mesh(new THREE.CylinderGeometry(.5, (C + .4) * .7071, .55, 4), dark); hip.rotation.y = Math.PI / 4; hip.position.set(mid(x), h + .5, mid(y)); scene.add(hip);
    }
  }));
  heap.forEach((o, m) => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k], k === 'uv' ? 2 : 3)); scene.add(new THREE.Mesh(g, m)); });

  // 가로등: 진짜 조명은 가까운 다섯 개만 켠다
  const glow = tex(paint(128, 128, g => { const a = g.createRadialGradient(64, 64, 2, 64, 64, 64); a.addColorStop(0, '#fff2cc'); a.addColorStop(.12, '#ffc668'); a.addColorStop(.4, 'rgba(255,150,50,.28)'); a.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); }));
  const glowW = tex(paint(64, 64, g => { const a = g.createRadialGradient(32, 32, 1, 32, 32, 32); a.addColorStop(0, '#fff9'); a.addColorStop(.4, '#fff3'); a.addColorStop(1, '#fff0'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); }));
  const lamps = [], far = walkMap(1, 1), poleM = new THREE.MeshLambertMaterial({ color: 0x7a6d60 });
  CELLS.filter(([x, y]) => y < OUT && far[x + ',' + y].n % 3 === 1).forEach(([x, y]) => {
    if (lamps.some(l => Math.abs(l.cx - x) + Math.abs(l.cy - y) < 3)) return;
    const w = wallsOf(x, y)[0]; if (!w) return;
    const px = mid(x) + w[0] * C * .43 + w[1] * C * .3, pz = mid(y) + w[1] * C * .43 + w[0] * C * .3, lx = px - w[0] * .7, lz = pz - w[1] * .7;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 4.4, 8), poleM); pole.position.set(px, 2.2, pz); scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(w[0] ? .8 : .06, .06, w[1] ? .8 : .06), poleM); arm.position.set((px + lx) / 2, 3.55, (pz + lz) / 2); scene.add(arm);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(.24, .16, 12), dark); hat.position.set(lx, 3.5, lz); scene.add(hat);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(1.9, 1.9, 1); s.position.set(lx, 3.32, lz); scene.add(s);
    lamps.push({ cx: x, cy: y, x: lx, z: lz, px, pz });
  });
  const pts = []; lamps.forEach((a, i) => lamps.forEach((b, j) => { if (j > i && Math.hypot(a.px - b.px, a.pz - b.pz) < 15) for (const h of [4.3, 4.1]) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) pts.push(a.px + (b.px - a.px) * t, h - Math.sin(t * Math.PI) * .45, a.pz + (b.pz - a.pz) * t); }));
  const wire = new THREE.BufferGeometry(); wire.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x0d1020 })));
  const bulbs = [0, 1, 2, 3, 4].map(() => { const l = new THREE.PointLight(0xffbe82, 0, 13, 1.6); scene.add(l); return l; });

  const fill = new THREE.PointLight(0xffdcb8, 0, 6, 1.4); scene.add(fill);

  // 꼬마전구 줄과 네온: 빛은 그림으로만 그려 가볍다. 젖은 바닥에는 길게 번진 빛이 따라온다
  const shine = tex(paint(64, 256, g => { const a = g.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, '#000'); a.addColorStop(.25, '#fff'); a.addColorStop(1, '#000'); g.fillStyle = a; g.fillRect(0, 0, 64, 256); const b = g.createLinearGradient(0, 0, 64, 0); b.addColorStop(0, '#000'); b.addColorStop(.5, '#0000'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${.2 + rnd() * .6})`; g.fillRect(rnd() * 64, rnd() * 256, 8 + rnd() * 34, 1.5 + rnd() * 3); } }));
  const streaks = [], streak = (x, z, c, w, l, k) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); g.translate(0, 0, l * .3); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: shine, color: c, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, .008, z); m.renderOrder = -2; scene.add(m); streaks.push(m); };
  const bp = [], lp = []; CELLS.forEach(([x, y]) => {
    if (y >= OUT) return;
    wallsOf(x, y).forEach(([i, j], n) => {
      if ((x + y + n) % 2) return; const at = t => [mid(x) + i * C * .44 + j * C * (t - .5), 2.95 - Math.sin(t * Math.PI) * .32, mid(y) + j * C * .44 + i * C * (t - .5)];
      for (let k = 0; k < 10; k++) lp.push(...at(k / 10), ...at((k + 1) / 10)); for (const t of [.12, .37, .63, .88]) { const p = at(t); p[1] -= .07; bp.push(...p); }
      const m = at(.5); streak(m[0] - i * .5, m[2] - j * .5, 0xff9a3c, 1.1, 2.6, .3);
    });
  });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x14100f })));
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); scene.add(new THREE.Points(bg, new THREE.PointsMaterial({ map: glow, size: .62, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  for (const l of lamps) streak(l.x, l.z, 0xffa64a, 1.5, 3.6, .5);
  const NEON = [['야옹', '#ff6fb5'], ['달밤', '#5fe3e0'], ['생선', '#ffb35c'], ['냥냥', '#b58cff'], ['꾹꾹이', '#ff6fb5'], ['츄르', '#5fe3e0']]; let ni = 0;
  CELLS.forEach(([x, y], q) => {
    if (y >= OUT || q % 6 !== 2 || ROOMS.some(r => r.at[0] === x && r.at[1] === y)) return; const w = wallsOf(x, y)[0]; if (!w) return; const [t, c] = NEON[ni++ % NEON.length], h = t.length * 88 + 40;
    const im2 = tex(paint(128, h, g => { g.fillStyle = '#120d18'; g.fillRect(0, 0, 128, h); g.strokeStyle = g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 14; g.lineWidth = 5; g.strokeRect(10, 10, 108, h - 20); g.font = "700 72px Galmuri11,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((s, i) => { g.fillText(s, 64, 66 + i * 86); g.fillText(s, 64, 66 + i * 86); }); }));
    const H = h / 128 * .5, e = new THREE.Mesh(new THREE.BoxGeometry(w[0] ? .5 : .08, H, w[0] ? .08 : .5), new THREE.MeshBasicMaterial({ map: im2, toneMapped: false })), px = mid(x) + w[0] * (C / 2 - .28) + Math.abs(w[1]) * .9, pz = mid(y) + w[1] * (C / 2 - .28) + Math.abs(w[0]) * .9; e.position.set(px, 2.15, pz); scene.add(e);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowW, color: c, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: .5 })); s.scale.set(2.1, 2.4, 1); s.position.set(px - w[0] * .1, 2.15, pz - w[1] * .1); scene.add(s); streak(px - w[0] * .5, pz - w[1] * .5, c, 1.2, 3.2, .5);
  });

  // 담 밑의 풀 화분: 잎 그림을 화분에 꽂는다
  const bush = [0, 1, 2].map(n => new THREE.MeshLambertMaterial({ alphaTest: .4, side: THREE.DoubleSide, map: tex(paint(256, 320, g => { const c = ['#2e2b2f', '#8a4a30', '#77716a'][n]; g.fillStyle = c; g.beginPath(); g.moveTo(62, 190); g.lineTo(194, 190); g.lineTo(178, 318); g.lineTo(78, 318); g.fill(); g.fillStyle = '#ffffff22'; g.fillRect(56, 184, 144, 16); g.fillStyle = '#0004'; g.fillRect(150, 200, 40, 118);
    for (let i = 0; i < 210; i++) { const t = rnd() * 6.283, q = Math.sqrt(rnd()), x = 128 + Math.cos(t) * q * 104, y = 112 + Math.sin(t) * q * 92, v = rnd(), b = 1 - y / 300; g.fillStyle = `rgb(${40 + v * 60 + b * 40 | 0},${66 + v * 52 + b * 34 | 0},${34 + v * 18 | 0})`; g.save(); g.translate(x, y); g.rotate(rnd() * 6); g.beginPath(); g.ellipse(0, 0, 17, 7.5, 0, 0, 7); g.fill(); g.restore(); } })) }));

  // 화분: 어떤 화분 뒤에 점박이가 있을까
  const pots = [], potM = new THREE.MeshLambertMaterial({ map: tex(im.pot), alphaTest: .45, side: THREE.DoubleSide }), blob = tex(paint(64, 64, g => { const a = g.createRadialGradient(32, 32, 4, 32, 32, 32); a.addColorStop(0, '#000b'); a.addColorStop(1, '#0000'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); }));
  const shadow = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); m.renderOrder = -1; scene.add(m); return m; };
  CELLS.forEach(([x, y], i) => {
    const w = wallsOf(x, y)[wallsOf(x, y).length - 1]; if (!w || i % 3 !== 1 || y >= OUT) return;
    const s = .62 + rnd() * .3, h = s * im.pot.height / im.pot.width, off = (rnd() - .5) * 1.4, px = mid(x) + w[0] * 1.22 + Math.abs(w[1]) * off, pz = mid(y) + w[1] * 1.22 + Math.abs(w[0]) * off;
    if (ROOMS.some(r => r.at[0] === x && r.at[1] === y && r.dir[0] === w[0] && r.dir[1] === w[1])) return;   // 문 앞은 비워 둔다
    const g = new THREE.PlaneGeometry(s, h); g.translate(0, h / 2 - .02, 0); const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, .7, .7);
    const m = new THREE.Mesh(g, potM); m.position.set(px, 0, pz); scene.add(m); pots.push({ m, s: shadow(px, pz, s * 1.1, s * .8), x: px, z: pz, cell: x + ',' + y });
  });

  const plants = [];
  CELLS.forEach(([x, y], i) => wallsOf(x, y).forEach(([a, b], n) => {
    if (y >= OUT || (i + n * 2) % 3 || pots.some(p => p.cell === x + ',' + y) || ROOMS.some(r => r.at[0] === x && r.at[1] === y)) return;
    for (let k = 0; k < 2; k++) { const s = .5 + rnd() * .28, o = -.9 + k * .52 + rnd() * .2, g = new THREE.PlaneGeometry(s, s * 1.25); g.translate(0, s * .62, 0); const nn = g.attributes.normal; for (let q = 0; q < nn.count; q++) nn.setXYZ(q, 0, .7, .7); const px = mid(x) + a * 1.42 + b * o, pz = mid(y) + b * 1.42 + a * o, m = new THREE.Mesh(g, bush[(i + k + n) % 3]); m.position.set(px, 0, pz); scene.add(m); shadow(px, pz, s, s * .7); plants.push(m); }
  }));

  // 고양이 발자국
  const pawT = tex(paint(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 42, 13, 11, 0, 0, 7); g.fill(); for (const [a, b] of [[14, 27], [25, 15], [39, 15], [50, 27]]) { g.beginPath(); g.ellipse(a, b, 5.5, 7.5, 0, 0, 7); g.fill(); } }));
  const botT = tex(paint(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(14, 30, 36, 24); for (const a of [14, 28, 42]) g.fillRect(a, 12, 8, 13); }));   // 척척봇의 네모 발자국
  let paws = null;
  const trail = (path, color, fake) => {
    if (paws) { scene.remove(paws); paws.geometry.dispose(); paws.material.dispose(); paws.dispose(); }
    const cell = k => k.split(',').map(v => mid(+v)), legs = [], list = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = cell(path[i]), b = cell(path[i + 1]), R = Math.hypot(a[0] - b[0], a[1] - b[1]) > C * 1.1 && ROOMS.find(r => [path[i], path[i + 1]].includes(r.at.join()) && [path[i], path[i + 1]].includes(r.col + ',' + OUT));
      if (!R) { legs.push([a, b, 7]); continue; }
      const o = doorOut(R), n = doorIn(R), go = path[i] === R.at.join(); legs.push([a, go ? o : n, 4], [go ? n : o, b, 4]);   // 문 앞까지, 그리고 문 안쪽부터
    }
    for (const [a, b, N] of legs) for (let s = 0; s < N; s++) { const t = s / N, yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), o = (s % 2 ? .09 : -.09); list.push([a[0] + (b[0] - a[0]) * t + Math.cos(yaw) * o, a[1] + (b[1] - a[1]) * t - Math.sin(yaw) * o, yaw]); }
    const g = new THREE.PlaneGeometry(.17, .17); g.rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map: fake ? botT : pawT, transparent: true, depthWrite: false, opacity: .8, color }), Math.max(1, list.length)), o = new THREE.Object3D();
    list.forEach(([x, z, r], i) => { o.position.set(x, .015, z); o.rotation.y = r; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = list.length; m.frustumCulled = false; scene.add(m); paws = m;
  };
  // 비: 우산 밖에서만 내리는 빗줄기
  const N = 520, drop = new Float32Array(N * 6), seedR = Array.from({ length: N }, () => ({ a: rnd() * 6.283, r: 1.9 + rnd() * 8, y: rnd() * 6, v: 9 + rnd() * 4 }));
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(drop, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: .38, fog: false, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  let wet = 0;
  const rooms = buildRooms(scene, lamps);
  const weather = (on, dt, x, z) => {
    wet += ((on ? 1 : 0) - wet) * Math.min(1, dt * 1.5); rain.visible = wet > .03 && !roomAt(x, z); rain.material.opacity = .6 * wet; dome.material.color.setScalar(1 - .5 * wet);
    floor.material.specular.setRGB(.5 + .35 * wet, .37 + .3 * wet, .24 + .24 * wet); floor.material.color.setScalar(1 - .25 * wet); scene.fog.density = .036 + .018 * wet;
    if (rain.visible) { seedR.forEach((d, i) => { d.y -= d.v * dt; if (d.y < 0) d.y += 6; const px = x + Math.cos(d.a) * d.r, pz = z + Math.sin(d.a) * d.r; drop.set([px, d.y, pz, px + .03, d.y + .3, pz], i * 6); }); rg.attributes.position.needsUpdate = true; }
  };
  return {
    rooms, weather, shadow, trail, lamps, pots, fill,
    update(x, z) {
      dome.position.set(x, 0, z);
      const R = roomAt(x, z); for (const r of rooms.list) r.G.visible = !!R && r.id === R.id;
      for (const b of bulbs) b.intensity = 0;
      lamps.filter(l => (l.room || null) === R).map(l => [Math.hypot(l.x - x, l.z - z), l]).sort((a, b) => a[0] - b[0]).slice(0, 5).forEach(([d, l], i) => { bulbs[i].position.set(l.x, l.y || 3.1, l.z); bulbs[i].color.setHex(l.c || 0xffbe82); bulbs[i].intensity = (l.p || 34) * Math.max(0, Math.min(1, (19 - d) / 6)); });
      for (const m of streaks) m.rotation.y = Math.atan2(x - m.position.x, z - m.position.z);
      for (const m of plants) m.rotation.y = Math.atan2(x - m.position.x, z - m.position.z);
      for (const p of pots) p.m.rotation.y = Math.atan2(x - p.x, z - p.z);
    }
  };
}
