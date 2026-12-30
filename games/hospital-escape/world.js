// 병원 한 층 짓기: 방·벽·문·가구·숨을 곳·열쇠 자리
function buildWorld(scene) {
  const W = 36, D = 26, H = 2.8, T = .16, V3 = THREE.Vector3, M4 = THREE.Matrix4;
  const mats = Object.assign({}, TEX.mats), R = TEX.R;
  const lam = (c, r = .8, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o));
  mats.black = lam(0x0b0c0d, .6); mats.rubber = lam(0x17181a, .9); mats.brown = lam(0x3a1410, .35);
  mats.glass = lam(0x182022, .08, { metalness: .3 }); mats.bag = lam(0x8b1a14, .25);
  mats.cream = lam(0xa19c86, .55); mats.skin = lam(0x8e8578, .7);
  mats.sheet = mats.cloth.clone(); mats.sheet.side = 2; mats.drape = mats.curtain.clone(); mats.drape.side = 2;
  mats.black.userData.size = null;

  // ---------- 방 배치 (1칸 = 1m) ----------
  const grid = Array.from({ length: D }, () => Array(W).fill('.'));
  const rooms = {};
  const room = (id, name, x, z, w, d) => { rooms[id] = { id, name, x, z, w, d, cx: x + w / 2, cz: z + d / 2 }; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) grid[j][i] = id; };
  room('c', '복도', 0, 6, 36, 14);
  room('A', '301호', 0, 0, 6, 6); room('B', '302호', 6, 0, 6, 6); room('D', '303호', 12, 0, 6, 6); room('E', '화장실', 18, 0, 5, 6); room('F', '약품실', 23, 0, 6, 6); room('G', '수술실', 29, 0, 7, 6);
  room('H', '세탁실', 0, 9, 6, 8); room('I', '간호사실', 9, 9, 7, 8); room('J', '기록실', 16, 9, 6, 8); room('K', '당직실', 22, 9, 5, 8); room('L', '엑스레이실', 30, 9, 6, 8);
  room('M', '304호', 0, 20, 6, 6); room('N', '305호', 6, 20, 6, 6); room('O', '로비', 12, 20, 11, 6); room('P', '영안실', 23, 20, 7, 6); room('Q', '기계실', 30, 20, 6, 6);
  const at = (x, z) => (grid[z] && grid[z][x]) || '.';
  // 문: h = 가로벽(z선), v = 세로벽(x선)
  const doorDefs = [['h', 4, 6, 'A'], ['h', 8, 6, 'B'], ['h', 14, 6, 'D'], ['h', 20, 6, 'E'], ['h', 25, 6, 'F'], ['h', 31, 6, 'G'], ['v', 6, 12, 'H'], ['h', 11, 9, 'I'], ['h', 13, 17, 'I'], ['h', 18, 17, 'J'], ['v', 22, 11, 'J'], ['v', 27, 13, 'K'], ['v', 30, 12, 'L'], ['h', 3, 20, 'M'], ['h', 9, 20, 'N'], ['h', 26, 20, 'P'], ['h', 32, 20, 'Q'], ['v', 12, 2, 'B']];
  const doorAt = {}; doorDefs.forEach(d => doorAt[d.slice(0, 3)] = d);
  const isOpen = (k, x, z) => k === 'h' && z === 20 && x >= 14 && x < 20;

  // ---------- 도형 모으기 (재질별로 한 덩어리 → 빠름) ----------
  const buf = {}; let M = new M4();
  const push = (m, g, local) => {
    if (g.index) g = g.toNonIndexed(); if (local) g.applyMatrix4(local); g.applyMatrix4(M);
    const b = buf[m] || (buf[m] = { p: [], n: [], u: [] });
    for (const [k, a] of [['p', 'position'], ['n', 'normal'], ['u', 'uv']]) { const arr = g.attributes[a].array; for (let i = 0; i < arr.length; i++) b[k].push(arr[i]); }
  };
  const worldUV = (g, m) => { const s = (mats[m].userData.size) || [1, 1], p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ax > ay && ax > az) u.setXY(i, p.getZ(i) / s[0], p.getY(i) / s[1]); else if (ay > az) u.setXY(i, p.getX(i) / s[0], p.getZ(i) / s[1]); else u.setXY(i, p.getX(i) / s[0], p.getY(i) / s[1]); } };
  const box = (m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (!rx && !ry && !rz) { g.translate(x, y, z); worldUV(g, m); push(m, g); } else { worldUV(g, m); push(m, g, new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1))); } };
  // 모서리가 둥근 상자 (매트리스·베개·이불)
  const soft = (m, x, y, z, w, h, d, r, wr = 0) => { const g = new THREE.BoxGeometry(w, h, d, 14, 5, 14), p = g.attributes.position, v = new V3(), q = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); v.sub(q).normalize().multiplyScalar(r).add(q); if (wr) { const a = x * 5 + z; v.y += (Math.sin(v.x * 13 + v.z * 7 + a) + Math.sin(v.z * 17 - v.x * 9 + a)) * wr; v.x += Math.sin(v.z * 11 + a) * wr; } p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); g.translate(x, y, z); push(m, g); };
  const cyl = (m, x, y, z, r, h, rx = 0, rz = 0, r2, seg = 12) => push(m, new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg), new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new V3(1, 1, 1)));
  const tube = (m, pts, r) => push(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), pts.length * 5, r, 7));
  const ring = (m, x, y, z, r, t, ry = 0, rx = 0) => push(m, new THREE.TorusGeometry(r, t, 7, 24), new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new V3(1, 1, 1)));
  const place = (x, z, ry, fn) => { M = new M4().makeRotationY(ry).setPosition(x, 0, z); fn(); M = new M4(); };
  const wp = (x, y, z) => new V3(x, y, z).applyMatrix4(M);

  const solids = [];   // {x0,x1,z0,z1,h,wall}
  const col = (x, z, w, d, h) => { const a = wp(x - w / 2, 0, z - d / 2), b = wp(x + w / 2, 0, z + d / 2); solids.push({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), h }); };
  const wallBox = (x0, x1, z0, z1, y0 = 0, y1 = H) => { box('wall', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); if (y0 < 1) solids.push({ x0, x1, z0, z1, h: H, wall: true }); };

  // ---------- 벽 ----------
  const e = T / 2 - .003;
  const runs = (k, line, len, need) => { let s = -1; for (let i = 0; i <= len; i++) { const on = i < len && need(i); if (on && s < 0) s = i; if (!on && s >= 0) { k === 'h' ? wallBox(s - e, i + e, line - T / 2, line + T / 2) : wallBox(line - T / 2, line + T / 2, s - e, i + e); s = -1; } } };
  for (let z = 0; z <= D; z++) runs('h', z, W, x => at(x, z - 1) !== at(x, z) && !doorAt['h,' + x + ',' + z] && !isOpen('h', x, z));
  for (let x = 0; x <= W; x++) runs('v', x, D, z => at(x - 1, z) !== at(x, z) && !doorAt['v,' + x + ',' + z]);
  box('wall', 17, 2.62, 20, 6, .36, T);
  box('floor', W / 2, -.05, D / 2, W, .1, D); box('ceil', W / 2, H + .05, D / 2, W, .1, D);
  // 복도 손잡이 난간
  const rail = (k, line, a, b, s) => { if (k === 'h') { box('wood', (a + b) / 2, .88, line + s * .13, b - a, .11, .035); for (let i = a + .2; i < b; i += 1.2) box('steel', i, .88, line + s * .1, .04, .04, .06); } else { box('wood', line + s * .13, .88, (a + b) / 2, .035, .11, b - a); } };
  [[0, 3.9], [5.1, 7.9], [9.1, 13.9], [15.1, 19.9], [21.1, 24.9], [26.1, 30.9]].forEach(([a, b]) => rail('h', 6, a, b, 1)); rail('h', 9, 12.1, 26.9, -1); rail('h', 17, 14.1, 17.9, 1); rail('h', 17, 19.1, 26.9, 1); rail('h', 20, 4.1, 8.9, -1); rail('v', 27, 9.1, 12.9, 1); rail('v', 9, 9.1, 16.9, -1);
  // 화장실·수술실 타일
  const tilePanel = r => { const y = 1.05, h = 2.1, t = .02, o = T / 2 + t / 2; box('tileW', r.cx, y, r.z + o, r.w - T, h, t); box('tileW', r.x + o, y, r.cz, t, h, r.d - T); box('tileW', r.x + r.w - o, y, r.cz, t, h, r.d - T); };
  tilePanel(rooms.E); tilePanel(rooms.G); tilePanel(rooms.P);

  // ---------- 창문 ----------
  const nightMat = new THREE.MeshBasicMaterial({ map: TEX.night, color: 0x6f7f8c, fog: false });
  const win = (x, z, ry) => { place(x, z, ry, () => { box('cream', 0, 2.27, 0, 1.76, .07, .1); box('cream', 0, .98, .03, 1.84, .06, .18); [-.86, 0, .86].forEach(i => box('cream', i, 1.62, 0, .05, 1.3, .08)); box('cream', 0, 1.75, 0, 1.7, .035, .06); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.25), nightMat); m.position.copy(wp(0, 1.62, .012)); m.rotation.y = ry; scene.add(m); if (R() < .7) for (let i = 0; i < 7; i++) { const X = -.82 + i * .05; box('drape', X, 1.6, .1 + (i % 2) * .03, .055, 1.5, .012, 0, (i % 2 ? .7 : -.7)); } }); };
  [3, 9, 15].forEach(x => win(x, T / 2 + .02, 0)); win(32.5, T / 2 + .02, 0); win(3, D - T / 2 - .02, Math.PI); win(9, D - T / 2 - .02, Math.PI); win(T / 2 + .02, 13, Math.PI / 2); win(T / 2 + .02, 7.5, Math.PI / 2); win(W - T / 2 - .02, 18.5, -Math.PI / 2);

  // ---------- 가구 ----------
  const acts = [], hides = [], spots = {};
  const spot = (r, x, y, z) => { (spots[r] = spots[r] || []).push(wp(x, y, z)); };
  const hide = (kind, x, y, z, ox, oz, label) => { const p = wp(x, y, z), out = wp(ox, 0, oz), h = { type: 'hide', kind, pos: wp(x, kind === 'bed' ? .5 : 1.3, z), eye: p, out, label: label || (kind === 'bed' ? '침대 밑에 숨기' : '캐비닛에 숨기'), yaw: Math.atan2(-(out.x - p.x), -(out.z - p.z)) }; hides.push(h); acts.push(h); };
  function bed(x, z, ry, o = {}) { place(x, z, ry, () => {
    [[-.43, -.95], [.43, -.95], [-.43, .95], [.43, .95]].forEach(([a, b]) => { cyl('steel', a, .26, b, .017, .4); cyl('rubber', a, .06, b, .06, .035, 0, Math.PI / 2); });
    box('paintM', 0, .47, 0, .9, .05, 2); [-.46, .46].forEach(a => { tube('steel', [[a, .5, -.35], [a, .82, -.32], [a, .82, .32], [a, .5, .35]], .013); [-.15, .05, .2].forEach(b => cyl('steel', a, .65, b, .008, .32)); });
    [-1.02, 1.02].forEach((b, i) => { tube('steel', [[-.45, .3, b], [-.45, i ? .8 : 1.02, b], [.45, i ? .8 : 1.02, b], [.45, .3, b]], .018); box('cream', 0, i ? .62 : .75, b, .8, .28, .025); });
    soft('vinyl', 0, .58, 0, .88, .15, 1.96, .05); soft('sheet', 0, .665, .02, .885, .03, 1.9, .012, .004); soft('cloth', .02, .73, -.72, .6, .13, .36, .06, .006);
    if (o.body) { soft('sheet', 0, .76, .15, .5, .24, 1.55, .11, .012); soft('sheet', 0, .79, -.68, .24, .25, .28, .12, .004); } else soft('sheet', .06, .71, .5, .93, .09, .85, .04, .016);
    col(0, 0, .98, 2.08, .8); if (o.hide) hide('bed', 0, .27, 0, o.hide * .95, .1); }); }
  const iv = (x, z, bag = 1) => place(x, z, R() * 6, () => { for (let i = 0; i < 5; i++) { const a = i * 1.257; box('steel', Math.cos(a) * .13, .07, Math.sin(a) * .13, .27, .022, .022, 0, -a); } cyl('steel', 0, .95, 0, .012, 1.8); tube('steel', [[-.12, 1.8, 0], [-.1, 1.86, 0], [.1, 1.86, 0], [.12, 1.8, 0]], .006); if (bag) { soft(bag > 1 ? 'bag' : 'cream', .11, 1.65, 0, .11, .22, .035, .016); tube('cream', [[.11, 1.54, 0], [.13, 1.1, .05], [.2, .9, .1], [.1, .75, .05]], .003); } });
  const nightstand = (x, z, ry, r) => place(x, z, ry, () => { box('cream', 0, .38, 0, .45, .7, .42); box('wood', 0, .745, 0, .48, .03, .45); box('dark', 0, .58, .215, .38, .015, .012); box('dark', 0, .38, .215, .38, .015, .012); box('steel', 0, .5, .225, .12, .015, .02); cyl('ceramic', -.12, .81, -.06, .035, .1); col(0, 0, .48, .45, .75); if (r) spot(r, .1, .77, .06); });
  const drapes = (x, z, len, ry) => place(x, z, ry, () => { cyl('steel', 0, 2.35, 0, .012, len, 0, Math.PI / 2); const n = len / .05 | 0; for (let i = 0; i < n * .62; i++) box('drape', -len / 2 + i * .05, 1.34, (i % 2 ? .02 : -.02), .062, 1.95, .008, 0, i % 2 ? .65 : -.65); });
  function locker(x, z, ry, o = {}) { place(x, z, ry, () => { box('paintM', 0, .98, -.27, .62, 1.9, .02); [-.3, .3].forEach(a => box('paintM', a, .98, 0, .02, 1.9, .54)); box('paintM', 0, 1.94, 0, .62, .03, .56); box('dark', 0, .04, 0, .6, .08, .52); box('paintM', 0, .99, .27, .57, 1.84, .02); for (let i = 0; i < 5; i++) box('dark', 0, 1.5 + i * .055, .283, .32, .014, .008, .4); box('steel', .2, 1, .295, .025, .14, .03); col(0, 0, .62, .56, 1.95); if (o.hide !== 0) hide('locker', 0, 1.5, .05, 0, .72); }); }
  const chair = (x, z, ry, tip) => place(x, z, ry, () => { const L = M.clone(); if (tip) M.multiply(new M4().makeRotationZ(1.5).setPosition(0, .24, 0)); [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].forEach(([a, b]) => cyl('steel', a, .22, b, .012, .44)); soft('vinyl', 0, .46, 0, .44, .06, .44, .025); soft('vinyl', 0, .75, -.21, .42, .3, .045, .02); [-.18, .18].forEach(a => cyl('steel', a, .6, -.22, .012, .35)); M = L; col(0, 0, .42, .42, .8); });
  const desk = (x, z, ry, r, w = 1.4, hx = 0, hz = -.66) => place(x, z, ry, () => { box('wood', 0, .73, 0, w, .04, .68); [-1, 1].forEach(s => box('cream', s * (w / 2 - .22), .36, 0, .4, .7, .6)); [.2, .42, .62].forEach(y => box('dark', w / 2 - .22, y, .305, .34, .012, .01)); box('black', -.3, .78, -.12, .22, .03, .18); box('cream', -.3, 1, -.14, .42, .34, .34); box('glass', -.3, 1, .035, .35, .27, .012); box('cream', -.28, .765, .2, .4, .025, .14); for (let i = 0; i < 4; i++) box('paper', .22 + R() * .3, .757 + i * .004, R() * .3 - .1, .21, .003, .29, 0, R() * 2); col(0, 0, w, .68, .75); hide('bed', 0, .4, 0, hx, hz, '책상 밑에 숨기'); if (r) spot(r, .3, .765, .18); });
  const shelf = (x, z, ry, r, kind) => place(x, z, ry, () => { [-.58, .58].forEach(a => [-.19, .19].forEach(b => box('dark', a, .95, b, .035, 1.9, .035))); [.12, .55, .98, 1.41, 1.86].forEach((y, i) => { box('steel', 0, y, 0, 1.18, .025, .42); if (i < 4) for (let k = -.48; k < .5;) { const w = kind === 'file' ? .05 + R() * .04 : .07 + R() * .18, h = kind === 'file' ? .29 : .1 + R() * .22; if (R() < .82 && !(i === 2 && Math.abs(k) < .17)) { if (kind === 'med' && R() < .6) cyl(R() < .4 ? 'brown' : 'ceramic', k + .04, y + .08, R() * .16 - .04, .032, .13); else box(kind === 'file' ? ['cardboard', 'curtain', 'paper'][R() * 3 | 0] : 'cardboard', k + w / 2, y + .013 + h / 2, .02, w * .94, h, .3, 0, kind === 'file' ? 0 : R() * .2 - .1); } k += w + .01; } }); col(0, 0, 1.2, .44, 1.9); if (r) spot(r, 0, 1.0, .1); });
  const gurney = (x, z, ry, body, side) => place(x, z, ry, () => { [[-.25, -.75], [.25, -.75], [-.25, .75], [.25, .75]].forEach(([a, b]) => { cyl('rubber', a, .08, b, .08, .035, 0, Math.PI / 2); cyl('steel', a, .42, b, .015, .6); }); box('steel', 0, .3, 0, .5, .03, 1.5); box('steel', 0, .74, 0, .6, .04, 1.95); soft('vinyl', 0, .81, 0, .58, .1, 1.9, .04); if (body) { soft('sheet', 0, .95, .1, .5, .26, 1.6, .12, .012); soft('sheet', 0, .97, -.76, .24, .26, .28, .12, .004); [-.07, .08].forEach(a => soft('skin', a, .97, .96, .08, .2, .1, .035)); } else soft('sheet', .04, .88, .2, .64, .05, 1.2, .022, .018); col(0, 0, .64, 2, .85); if (side) hide('bed', 0, .2, 0, side * .66, 0, '이동 침대 밑에 숨기'); });
  const bench = (x, z, ry) => place(x, z, ry, () => { box('steel', 0, .3, 0, 1.9, .05, .06); [-.8, .8].forEach(a => { box('steel', a, .15, 0, .05, .3, .06); box('steel', a, .02, 0, .06, .03, .5); }); for (let i = -1.5; i < 2; i++) { soft('vinyl', i * .48, .42, .02, .45, .05, .44, .02); soft('vinyl', i * .48, .7, -.22, .45, .42, .045, .02); } col(0, 0, 1.92, .5, .85); });
  const sink = (x, z, ry) => place(x, z, ry, () => { push('ceramic', new THREE.SphereGeometry(.27, 18, 10, 0, 7, Math.PI / 2, Math.PI / 2), new M4().makeScale(1, .62, .8).setPosition(0, .87, .22)); ring('ceramic', 0, .87, .22, .25, .025, 0, Math.PI / 2); box('ceramic', 0, .86, .03, .54, .06, .08); cyl('ceramic', 0, .35, .15, .07, .7); tube('steel', [[0, .88, .04], [0, 1.02, .05], [0, 1.03, .16], [0, .98, .18]], .012); box('glass', 0, 1.55, .02, .5, .7, .02); col(0, .22, .54, .46, .9); });
  const cabinet = (x, z, ry, r, w = .9) => place(x, z, ry, () => { box('cream', 0, .45, 0, w, .9, .45); box('steel', 0, .91, 0, w + .03, .03, .48); [-1, 1].forEach(s => { box('dark', s * w / 4, .45, .229, w / 2 - .05, .78, .008); box('cream', s * w / 4, .45, .235, w / 2 - .06, .77, .012); box('steel', s * .04, .5, .25, .015, .12, .02); }); col(0, 0, w, .46, .92); if (r) spot(r, .12, .935, .05); });

  // 병실
  bed(1.1, 1.5, 0, { hide: 1 }); bed(3, 1.5, 0, { hide: 1 }); nightstand(2.05, .36, 0); iv(3.8, .8); locker(.42, 4.9, Math.PI / 2); drapes(2.05, 1.6, 2.2, Math.PI / 2); chair(5, 1, -.5);
  bed(7.1, 1.5, 0, { hide: 1 }); bed(9.3, 1.5, 0, { body: 1, hide: 1 }); nightstand(8.2, .36, 0, 'B'); iv(10.2, .8, 2); drapes(8.25, 1.6, 2.2, Math.PI / 2); locker(6.42, 4.7, Math.PI / 2, {}); cabinet(10.7, 5.6, Math.PI, 'B');
  bed(13.6, 3.9, .32, { hide: 1 }); bed(16.7, 1.6, 0, { hide: -1 }); nightstand(15.6, .38, 0, 'D'); chair(15.2, 3.6, .9, 1); iv(14.6, 1); locker(17.55, 4.6, -Math.PI / 2);
  bed(1.1, 24.5, Math.PI, { hide: -1 }); bed(3.4, 24.5, Math.PI, { hide: -1 }); nightstand(2.25, 25.6, Math.PI, 'M'); iv(4.2, 25.3, 2); locker(5.58, 21.6, -Math.PI / 2); drapes(2.2, 24.4, 2.2, Math.PI / 2);
  bed(7.1, 24.5, Math.PI, { hide: -1 }); bed(9.6, 24.5, Math.PI, { hide: 1 }); nightstand(8.4, 25.6, Math.PI, 'N'); locker(11.58, 21.4, -Math.PI / 2); chair(6.7, 21, 2); drapes(8.4, 24.4, 2.2, Math.PI / 2);
  // 화장실
  [18.7, 19.9, 21.1].forEach((x, i) => { place(x, .5, 0, () => { box('ceramic', 0, .62, -.28, .4, .38, .17); push('ceramic', new THREE.CylinderGeometry(.2, .12, .4, 16), new M4().makeScale(1, 1, 1.25).setPosition(0, .2, .05)); ring('cream', 0, .41, .06, .17, .035, 0, Math.PI / 2); col(0, 0, .45, .75, .8); }); box('paintM', x + .6, 1.1, .85, .03, 1.8, 1.55); solids.push({ x0: x + .57, x1: x + .63, z0: .1, z1: 1.62, h: 2 }); if (i !== 1) box('paintM', x + .42, 1.1, 1.85, .025, 1.75, .55, 0, .3 - i * .2); });
  sink(22.92, 3, -Math.PI / 2); sink(22.92, 4.1, -Math.PI / 2); cabinet(18.35, 3.4, Math.PI / 2, 'E', .8); locker(18.42, 4.9, Math.PI / 2);
  // 약품실
  shelf(24, .4, 0, 'F', 'med'); shelf(25.4, .4, 0, 0, 'med'); shelf(26.8, .4, 0, 'F', 'med'); shelf(28.6, 2.6, -Math.PI / 2, 0, 'med'); cabinet(25.8, 2.9, 0, 0, 1.6); locker(28.5, 4.8, -Math.PI / 2); shelf(23.4, 2.8, Math.PI / 2, 0, 'med');
  // 수술실
  place(32.6, 2.8, 0, () => { cyl('steel', 0, .4, 0, .16, .8); cyl('steel', 0, .03, 0, .38, .06); box('steel', 0, .84, 0, .6, .06, 1.95); soft('vinyl', 0, .9, 0, .56, .08, 1.9, .035); soft('sheet', .05, .95, .4, .7, .04, .95, .018, .02); [-1, 1].forEach(s => box('vinyl', s * .5, .86, -.35, .5, .05, .14, 0, s * .3)); col(0, 0, .7, 2, .95); cyl('steel', 0, 2.6, 0, .03, .5); tube('steel', [[0, 2.4, 0], [.4, 2.35, 0], [.5, 2.1, 0]], .025); cyl('cream', .3, 2.02, 0, .42, .1, .25, 0, .3, 24); });
  cabinet(29.4, 2, Math.PI / 2, 'G'); cabinet(35.5, 3, -Math.PI / 2, 'G', 1.2); iv(33.5, 1.6, 2); locker(35.5, 5, -Math.PI / 2); place(31.2, 2.3, 0, () => { box('steel', 0, .8, 0, .6, .02, .4); [[-.27, -.17], [.27, -.17], [-.27, .17], [.27, .17]].forEach(([a, b]) => cyl('steel', a, .42, b, .01, .8)); for (let i = 0; i < 6; i++) box('steel', -.2 + i * .07, .82, 0, .012, .006, .18, 0, R() * .3); col(0, 0, .6, .4, .85); });
  // 세탁실
  [9.9, 10.8].forEach(z => place(.5, z, Math.PI / 2, () => { box('cream', 0, .5, 0, .8, 1, .7); ring('steel', 0, .52, .36, .22, .035); cyl('glass', 0, .52, .36, .2, .03, Math.PI / 2, 0, .2, 20); box('dark', 0, .92, .355, .74, .1, .01); col(0, 0, .82, .72, 1); }));
  shelf(3, 9.42, 0, 'H'); place(3, 14.2, 0, () => { box('steel', 0, .45, 0, 1.2, .8, .7); soft('sheet', 0, .92, 0, 1.15, .3, .66, .14, .035); col(0, 0, 1.2, .7, .95); }); cabinet(1, 16.6, Math.PI, 'H'); locker(5.55, 15.6, -Math.PI / 2); for (let i = 0; i < 3; i++) place(4 + i * .3, 10.7 + i * .8, i, () => soft('sheet', 0, .1, 0, .7, .2, .5, .09, .04));
  // 간호사실
  desk(10.4, 13.2, 0, 'I', 1.7); desk(12.5, 13.2, 0, 0, 1.7); chair(10.5, 14, 3.4); chair(12.8, 14.2, 2.5); shelf(9.42, 11.2, Math.PI / 2, 0, 'med'); cabinet(15.6, 11, -Math.PI / 2, 'I', 1.2); locker(9.45, 15.6, Math.PI / 2); locker(15.55, 15.4, -Math.PI / 2);
  // 기록실
  [10.6, 12.2, 13.8].forEach((z, i) => { shelf(17.3, z, 0, i === 1 ? 'J' : 0, 'file'); shelf(18.5, z, 0, 0, 'file'); }); desk(20.6, 15.6, Math.PI, 'J'); chair(20.6, 14.8, .3); shelf(19.4, 9.42, 0, 0, 'file'); locker(16.45, 16, Math.PI / 2);
  // 당직실
  bed(23.2, 15.4, 0, { hide: 1 }); desk(25.6, 9.6, 0, 'K', 1.4, -.6, .66); chair(25.5, 10.5, 2.7); locker(26.55, 15.8, -Math.PI / 2); nightstand(24.6, 16.6, Math.PI, 'K');
  // 엑스레이실
  place(33.4, 12.8, 0, () => { box('steel', 0, .4, 0, .5, .8, 1.6); box('cream', 0, .85, 0, .75, .08, 2.1); col(0, 0, .75, 2.1, .9); box('steel', .75, 1.3, 0, .12, 2.6, .16); box('steel', .4, 1.95, 0, .8, .1, .12); box('cream', 0, 1.8, 0, .4, .34, .4); cyl('dark', 0, 1.58, 0, .13, .14); col(.75, 0, .14, .18, 2.6); });
  desk(31.5, 16.5, Math.PI, 'L', 1.4, 0, .66); cabinet(35.5, 10.4, -Math.PI / 2, 'L'); locker(35.5, 16, -Math.PI / 2);
  // 영안실
  place(29.6, 23, -Math.PI / 2, () => { box('dark', 0, 1.02, -.1, 3.3, 2.04, .46); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (i === 1 && j === 1) { box('black', -1.2 + i * .8, .34 + j * .66, .135, .7, .56, .01); continue; } box('steel', -1.2 + i * .8, .34 + j * .66, .15, .74, .6, .05); box('dark', -.95 + i * .8, .34 + j * .66, .19, .04, .18, .04); } box('steel', -.4, .82, .85, .66, .03, 1.4); soft('sheet', -.4, .94, .85, .5, .2, 1.3, .09, .012); soft('skin', -.62, .93, 1.42, .06, .06, .3, .025); col(0, -.1, 3.3, .5, 2.05); col(-.4, .85, .66, 1.4, .95); });
  gurney(24.3, 23.6, 0, 1, 1); cabinet(26.4, 25.6, Math.PI, 'P', 1.3); locker(23.45, 21.3, Math.PI / 2); cabinet(28.4, 25.6, Math.PI, 'P');
  // 기계실
  place(33, 25.2, Math.PI, () => { cyl('dark', 0, .9, 0, .5, 1.8, 0, 0, .5, 20); cyl('dark', 1.3, .7, 0, .4, 1.4, 0, 0, .4, 20); tube('steel', [[0, 1.8, 0], [0, 2.3, 0], [.6, 2.4, 0], [1.3, 2.3, 0], [1.3, 1.4, 0]], .06); tube('dark', [[-.4, 1.2, 0], [-1.2, 1.3, 0], [-1.3, 2.7, 0]], .05); col(0, 0, 1, 1, 1.8); col(1.3, 0, .8, .8, 1.4); });
  cabinet(35.5, 22, -Math.PI / 2, 'Q', 1.1); locker(30.45, 23.5, Math.PI / 2); shelf(30.42, 22.4, Math.PI / 2, 'Q'); [.4, .9].forEach(a => box('dark', 34.2 + a, 1.5, 20.16, .4, .7, .14));
  // 로비
  place(20.4, 22.8, Math.PI / 2, () => { box('wood', 0, .53, 0, 3, 1.06, .1); box('cream', 0, 1.08, -.18, 3.1, .05, .5); col(0, -.16, 3.1, .5, 1.1); hide('bed', -.8, .45, .3, -.8, .75, '접수대 뒤에 숨기'); }); chair(21.6, 22.6, -1.4); bench(13, 23.5, Math.PI / 2); bench(14, 21.1, Math.PI / 2 * 0); locker(22.55, 25, -Math.PI / 2);
  // 복도 소품
  gurney(12.6, 8.4, Math.PI / 2, 1, 1); bench(22.8, 6.45, 0); bench(5, 17.42, 0); gurney(24, 17.55, Math.PI / 2, 0, -1); iv(29.6, 9.6); iv(6.4, 15.8, 2); locker(28.5 - 1.2, 10.4, Math.PI / 2, {}); locker(35.55, 7.5, -Math.PI / 2); locker(35.55, 18.4, -Math.PI / 2); locker(.45, 18.6, Math.PI / 2); locker(6.4, 14.4, Math.PI / 2); locker(19.2, 6.4, 0); locker(11.9, 19.6, Math.PI);
  for (let i = 0; i < 70; i++) { const x = 1 + R() * 34, z = 1 + R() * 24; box('paper', x, .003 + i * .00005, z, .21, .002, .29, 0, R() * 6); }
  for (let i = 0; i < 40; i++) { const x = 1 + R() * 34, z = 6.3 + R() * 2.4; box('cardboard', x, .006, z + (i % 2) * 11, .03 + R() * .05, .012, .02 + R() * .05, 0, R() * 3); }
  // 천장 배관
  box('dark', 18, 2.68, 6.35, 35.6, .1, .1); cyl('steel', 18, 2.7, 6.6, .035, 35.6, 0, Math.PI / 2); cyl('steel', 18, 2.7, 19.6, .035, 35.6, 0, Math.PI / 2);

  // ---------- 합치기 ----------
  for (const m in buf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(buf[m].p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(buf[m].n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(buf[m].u, 2)); const o = new THREE.Mesh(g, mats[m]); o.castShadow = m !== 'floor' && m !== 'ceil'; o.receiveShadow = true; scene.add(o); }

  // ---------- 핏자국·낙서 ----------
  const decal = (tex, x, y, z, w, h, rx, ry, rz = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.receiveShadow = true; scene.add(m); return m; };
  const pool = TEX.smear('pool'), hand = TEX.smear('hand'), drag = TEX.smear('drag'), F = -Math.PI / 2;
  decal(pool, 13.9, .012, 3.7, 1.9, 1.9, F, 0); decal(pool, 32.5, .012, 3.9, 2, 2, F, 0, 2); decal(pool, 20, .012, 4, 1.2, 1.2, F, 0, 1);
  for (let i = 0; i < 4; i++) decal(drag, 14.5, .012 + i * .0004, 5 + i * 1.15, 1.35, .8, F, 0, Math.PI / 2); for (let i = 0; i < 4; i++) decal(drag, 26.5, .012 + i * .0004, 17.8 + i * 1.1, 1.35, .7, F, 0, Math.PI / 2);
  const o = T / 2 + .006; decal(hand, 13.3, 1.35, 6 + o, .7, .7, 0, 0); decal(hand, 27 + o, 1.3, 11.6, .7, .7, 0, Math.PI / 2); decal(hand, 11, 1.4, 20 - o, .7, .7, 0, Math.PI); decal(hand, 29, 1.2, 6 + o, .8, .8, 0, 0, .3);
  const wordsF1 = [decal(TEX.words('듣고 있어'), 17.3, 1.65, 6 + o, 2.2, 1.1, 0, 0), decal(TEX.words('불 꺼'), 6 - o, 1.6, 10.4, 1.7, .9, 0, -Math.PI / 2), decal(TEX.words('나가지 마'), 23.4, 1.6, 20 - o, 2, 1, 0, Math.PI), decal(TEX.words('숨 참아'), 9 - o, 1.6, 13, 2, 1, 0, -Math.PI / 2)];

  // ---------- 문 ----------
  const signs = []; const doors = doorDefs.map(([k, x, z, id]) => {
    const h = k === 'h', cx = h ? x + .5 : x, cz = h ? z : z + .5;
    const fr = new THREE.Group(); fr.position.set(cx, 0, cz); if (!h) fr.rotation.y = Math.PI / 2; scene.add(fr);
    const add = (p, m, x, y, z, w, hh, d) => { const g = new THREE.BoxGeometry(w, hh, d); const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    [-.47, .47].forEach(a => add(fr, mats.dark, a, 1.05, 0, .06, 2.1, T + .05)); add(fr, mats.dark, 0, 2.12, 0, 1, .06, T + .05);
    wallTop(cx, cz, h);
    const piv = new THREE.Group(); piv.position.set(-.44, 0, 0); fr.add(piv);
    add(piv, mats.door, .44, .53, 0, .87, 1.02, .045); add(piv, mats.door, .44, 1.86, 0, .87, .43, .045); add(piv, mats.door, .2, 1.34, 0, .39, .62, .045); add(piv, mats.door, .76, 1.34, 0, .23, .62, .045); add(piv, mats.glass, .52, 1.34, 0, .26, .62, .012);
    [-1, 1].forEach(s => { add(piv, mats.steel, .8, 1, s * .06, .03, .18, .02); add(piv, mats.steel, .75, 1.02, s * .085, .13, .022, .022); add(piv, mats.steel, .44, .14, s * .025, .84, .2, .004); });
    const outward = h ? (at(x, z) === 'c' ? 1 : -1) : (at(x, z) === 'c' ? 1 : -1);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(.5, .19), new THREE.MeshStandardMaterial({ map: TEX.sign(rooms[id].name), roughness: .5 })); if (at(x, z) === 'c' || at(h ? x : x - 1, h ? z - 1 : z) === 'c') { s.position.set(0, 2.3, outward * (T / 2 + .012)); if (outward < 0) s.rotation.y = Math.PI; if (!h) { s.position.z *= 1; } fr.add(s); signs.push([s, id]); }
    const d = { type: 'door', k, x, z, id, piv, open: 0, want: 0, pos: new V3(cx, 1.1, cz), solid: { x0: h ? x : x - .06, x1: h ? x + 1 : x + .06, z0: h ? z - .06 : z, z1: h ? z + .06 : z + 1, h: H, wall: true, door: true } };
    acts.push(d); return d;
  });
  function wallTop(cx, cz, h) { const g = new THREE.BoxGeometry(h ? 1 : T, H - 2.1, h ? T : 1); g.translate(cx, (H + 2.1) / 2, cz); const n = g.toNonIndexed(); worldUV(n, 'wall'); const q = new THREE.Mesh(n, mats.wall); q.receiveShadow = q.castShadow = true; scene.add(q); }

  // ---------- 정문 ----------
  const panes = [], exit = new THREE.Group(); exit.position.set(17, 0, D - T / 2 - .05); exit.rotation.y = Math.PI; scene.add(exit);
  const ex = (m, x, y, z, w, h, d) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; exit.add(q); return q; };
  [-1.05, 0, 1.05].forEach(x => ex(mats.dark, x, 1.15, 0, x ? .1 : .14, 2.3, .1)); [.08, 1, 2.28].forEach(y => ex(mats.dark, 0, y, 0, 2.1, .12, .1)); [-.52, .52].forEach(x => { const g = new THREE.Mesh(new THREE.PlaneGeometry(.95, 2.2), nightMat); g.position.set(x, 1.15, -.01); exit.add(g); panes.push(g); });
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.055, .013, 6, 14), mats.steel); r.position.set(-.2 + i * .08, 1.02 - Math.abs(i - 2.5) * -.012, .09); r.rotation.y = i % 2 ? 1.2 : .3; exit.add(r); }
  const locks = [-.26, 0, .26].map(x => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.1, .11, .045), mats.steel), s = new THREE.Mesh(new THREE.TorusGeometry(.035, .009, 6, 14, Math.PI), mats.steel); s.position.y = .055; g.add(b, s); g.position.set(x, .9, .1); exit.add(g); return g; });
  acts.push({ type: 'exit', pos: new V3(17, 1.1, D - .3) });
  const exitMat = new THREE.MeshBasicMaterial({ map: TEX.canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#0d6b3c'; c.fillRect(0, 0, w, h); c.fillStyle = '#dcffe8'; c.font = '700 54px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('비상구', w / 2, h / 2 + 3); }) });
  const es = (x, y, z, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.62, .23, .06), [mats.dark, mats.dark, mats.dark, mats.dark, exitMat, exitMat]); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); };
  es(17, 2.55, D - .16, 0); es(17, 2.3, 19.85, 0); 

  // ---------- 천장등 ----------
  const lampG = new THREE.BoxGeometry(1.2, .05, .22), fixtures = [];
  const lamp = (x, z, mode, turn) => { const m = new THREE.Mesh(lampG, new THREE.MeshBasicMaterial({ color: 0 })); m.position.set(x, H - .03, z); if (turn) m.rotation.y = Math.PI / 2; scene.add(m); fixtures.push({ x, z, mode, m, v: 0, t: R() * 9 }); };
  [[2.5, 'off'], [8, 'flick'], [13.5, 'off'], [19, 'on'], [25, 'flick'], [31.5, 'off']].forEach(([x, m]) => lamp(x, 7.5, m)); [[3, 'flick'], [9, 'off'], [14.5, 'on'], [20, 'off'], [26, 'flick'], [33, 'on']].forEach(([x, m]) => lamp(x, 18.5, m));
  lamp(7.5, 13, 'off', 1); lamp(28.5, 13, 'on', 1); lamp(17, 23, 'flick'); lamp(3, 3, 'off'); lamp(9, 3, 'flick'); lamp(26, 3, 'on'); lamp(12.5, 11, 'flick'); lamp(26.5, 23, 'flick'); lamp(20.5, 3.5, 'flick'); lamp(3, 13, 'off');

  // ---------- 움직이는 휠체어 ----------
  const chairG = new THREE.Group(); { const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = true; chairG.add(q); return q; };
    [-.29, .29].forEach(a => { add(new THREE.TorusGeometry(.29, .018, 8, 30), mats.rubber, a, .31, 0, 0, Math.PI / 2); add(new THREE.TorusGeometry(.25, .008, 6, 30), mats.steel, a * 1.13, .31, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(.003, .003, .56), mats.steel, a, .31, 0, i * .52); add(new THREE.TorusGeometry(.07, .015, 6, 14), mats.rubber, a * .9, .09, .42, 0, Math.PI / 2); add(new THREE.CylinderGeometry(.013, .013, .95), mats.steel, a * .85, .62, -.22, -.08); add(new THREE.BoxGeometry(.05, .03, .36), mats.vinyl, a * .9, .72, .02); add(new THREE.CylinderGeometry(.012, .012, .6), mats.steel, a * .8, .35, .3, .5); }); add(new THREE.BoxGeometry(.44, .04, .42), mats.vinyl, 0, .48, .02); add(new THREE.BoxGeometry(.44, .42, .025), mats.vinyl, 0, .8, -.24, -.08); add(new THREE.BoxGeometry(.4, .02, .15), mats.steel, 0, .13, .52); }
  chairG.position.set(16.5, 0, 8.3); chairG.rotation.y = Math.PI / 2; scene.add(chairG);

  // ---------- 쪽지 ----------
  const notes = [
    [2.05, .775, .45, '내 손글씨', '여기 온 지 며칠째인지 모르겠다.\n\n정문 자물쇠는 세 개. 열쇠는 간호사들이 방마다 숨겨 놓았다.\n\n소리 내지 마. 앉아서 걸으면 안 들린다.'],
    [10.95, .77, 13.35, '간호 기록 3월 7일', '303호 환자, 눈이 보이지 않는데도 불빛이 닿으면 고개를 돌린다.\n\n발소리는 더 잘 듣는다. 뛰는 사람부터 찾아간다.'],
    [20.02, .77, 15.78, '당직 의사의 메모', '숨으면 바로 앞까지 와서 가만히 서 있는다.\n\n숨소리를 듣는 거다.\n그때는 숨을 참아야 한다.'],
    [26.85, .935, 25.55, '영안실 인수증', '이름: 없음 (303호)\n사망 시각: 03시 07분\n\n비고: 다음 날 아침, 서랍이 안쪽에서 열려 있었음.']];
  const noteActs = []; notes.forEach(([x, y, z, t, b]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.16, .004, .22), mats.paper.clone()); m.material.emissive.set(0x2a281f); m.position.set(x, y, z); m.rotation.y = .3; scene.add(m); acts.push({ type: 'note', pos: new V3(x, y, z), title: t, body: b, label: '쪽지 읽기' }); noteActs.push(acts[acts.length - 1]); });

  // ---------- 집을 물건 (열쇠·건전지) ----------
  const gold = new THREE.MeshStandardMaterial({ color: 0xc79a3c, metalness: .8, roughness: .3, emissive: 0x4a3205 });
  function keyMesh() { const g = new THREE.Group(), a = (q, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(q, gold); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); }; a(new THREE.TorusGeometry(.028, .007, 8, 18), 0, .008, 0, Math.PI / 2); a(new THREE.CylinderGeometry(.006, .006, .09), .07, .008, 0, 0, Math.PI / 2); a(new THREE.BoxGeometry(.012, .006, .028), .1, .008, .014); a(new THREE.BoxGeometry(.01, .006, .02), .083, .008, .011); const tag = new THREE.Mesh(new THREE.BoxGeometry(.05, .004, .08), new THREE.MeshStandardMaterial({ color: 0x9c1e16, roughness: .5, emissive: 0x2a0503 })); tag.position.set(-.05, .004, .03); tag.rotation.y = .6; g.add(tag); g.scale.setScalar(1.5); return g; }
  function battMesh() { const g = new THREE.Group(); [0, .035].forEach(z => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .05, 12), new THREE.MeshStandardMaterial({ color: 0x2f6f3a, emissive: 0x0b240f, roughness: .4 })), n = new THREE.Mesh(new THREE.CylinderGeometry(.0142, .0142, .016, 12), gold); m.position.set(0, .015, z); n.position.set(.033, .015, z); m.rotation.z = n.rotation.z = Math.PI / 2; g.add(m, n); }); g.scale.setScalar(1.7); return g; }

  // 부적과 자명종
  const charmTex = TEX.canvasTex(96, 224, (c, w, h) => { c.fillStyle = '#d8b04a'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#9c1710'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); c.font = '700 50px Batang,AppleMyungjo,"Noto Serif CJK KR",serif'; c.textAlign = 'center'; c.fillText('봉', w / 2, 72); c.fillText('인', w / 2, 128); c.beginPath(); for (let i = 0; i < 40; i++) c.lineTo(w / 2 + Math.sin(i * .8) * (26 - i * .4), 146 + i * 1.5); c.stroke(); });
  const charm = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.075, .175, .002), new THREE.MeshStandardMaterial({ map: charmTex, color: 0x8a8a8a, roughness: 1, emissive: 0x0c0802 })); return m; };
  function sealMesh() { const g = new THREE.Group(), m = charm(); m.rotation.x = -Math.PI / 2; m.position.y = .006; g.add(m); g.scale.setScalar(1.35); return g; }
  function bellMesh() { const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xa3241c, roughness: .35, metalness: .3, emissive: 0x2a0503 }), a = (q, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); }; a(new THREE.CylinderGeometry(.055, .055, .04, 24), red, 0, .075, 0, Math.PI / 2); a(new THREE.CylinderGeometry(.046, .046, .043, 24), new THREE.MeshStandardMaterial({ color: 0xe8e0c8, emissive: 0x3a382c }), 0, .075, 0, Math.PI / 2); a(new THREE.BoxGeometry(.004, .034, .004), mats.black, 0, .09, .023); a(new THREE.BoxGeometry(.026, .004, .004), mats.black, .011, .075, .023); for (const s of [-1, 1]) { a(new THREE.SphereGeometry(.024, 14, 8, 0, 7, 0, 1.6), gold, s * .035, .128, 0, 0, -s * .5); a(new THREE.CylinderGeometry(.005, .005, .04), gold, s * .035, .018, 0, 0, s * .4); } g.scale.setScalar(1.25); return g; }

  // ---------- 층 꾸미기: 건물 뼈대는 같고 방 이름·색·소품·쪽지·불빛이 바뀐다 ----------
  function bear(col = 0x7a5232, oneEye) { const g = new THREE.Group(), fur = lam(col, 1), pale = lam(0xb79a74, 1), S = (m, x, y, z, a, b = a, c = a) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m); q.position.set(x, y, z); q.scale.set(a, b, c); q.castShadow = true; g.add(q); return q; };
    S(fur, 0, .13, 0, .085, .1, .075); S(pale, 0, .125, .03, .055, .068, .052); S(fur, 0, .27, 0, .078, .072, .07); S(pale, 0, .255, .055, .034, .027, .026); S(mats.black, 0, .265, .08, .011, .008, .007); if (!oneEye) S(mats.black, -.029, .288, .062, .0095); S(mats.black, .029, .288, .062, .0095);
    for (const s of [-1, 1]) { S(fur, s * .06, .33, 0, .029, .029, .016); S(pale, s * .06, .33, .01, .017, .017, .01); S(fur, s * .085, .165, .03, .029, .055, .029).rotation.z = s * .7; S(fur, s * .052, .035, .055, .034, .034, .06); S(pale, s * .052, .035, .112, .021, .021, .006); } const bow = lam(0x5e1a2a, .7), th = mats.black; for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.003, .016, .003), th); t.position.set(-.112 + i * .008, .15 + i * .008, .054); t.rotation.z = .7; g.add(t); } S(bow, -.012, .175, .072, .008, .026, .005).rotation.z = -.3; S(bow, .013, .172, .073, .008, .028, .005).rotation.z = .3; S(bow, -.025, .205, .062, .024, .015, .01); S(bow, .025, .205, .062, .024, .015, .01); return g; }
  const drawing = n => TEX.canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#cfc8b2'; c.fillRect(0, 0, w, h); c.lineWidth = 7; c.lineCap = 'round'; const L = (col, ...p) => { c.strokeStyle = col; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x + (R() - .5) * 5, y + (R() - .5) * 5) : c.moveTo(x, y)); c.stroke(); }, O = (col, x, y, r) => { c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.4); c.stroke(); };
    L('#4d7a3a', [10, 350], [180, 344], [360, 352], [505, 345]); const man = (x, y, k, col) => { O(col, x, y, 24 * k); L(col, [x, y + 24 * k], [x, y + 95 * k]); L(col, [x - 38 * k, y + 50 * k], [x + 38 * k, y + 50 * k]); L(col, [x, y + 95 * k], [x - 26 * k, y + 145 * k]); L(col, [x, y + 95 * k], [x + 26 * k, y + 145 * k]); };
    if (n === 0) { O('#d29a25', 440, 70, 34); for (let i = 0; i < 9; i++) L('#d29a25', [440 + Math.cos(i * .7) * 46, 70 + Math.sin(i * .7) * 46], [440 + Math.cos(i * .7) * 64, 70 + Math.sin(i * .7) * 64]); L('#a03a2a', [60, 340], [60, 210], [130, 140], [200, 210], [200, 340]); man(280, 210, .9, '#3a5a94'); man(370, 236, .7, '#b04a78'); O('#7a5232', 408, 285, 13); }
    if (n === 1) { man(130, 226, .8, '#b04a78'); O('#7a5232', 180, 282, 16); c.fillStyle = '#17120f'; c.beginPath(); c.ellipse(360, 190, 46, 160, 0, 0, 7); c.fill(); c.fillStyle = '#c9c0a8'; c.beginPath(); c.arc(344, 100, 9, 0, 7); c.arc(378, 100, 9, 0, 7); c.fill(); }
    if (n === 2) { for (let i = 0; i < 5; i++) { const x = 70 + i * 92; O(i === 3 ? '#8f1a12' : '#3a5a94', x, 170, 34); c.fillStyle = '#17120f'; c.beginPath(); c.arc(x - 12, 166, 7, 0, 7); c.arc(x + 12, 166, 7, 0, 7); c.fill(); } } c.fillStyle = 'rgba(60,40,20,.12)'; for (let i = 0; i < 90; i++) c.fillRect(R() * w, R() * h, R() * 30, R() * 9); });
  const deco = [0, 1, 2, 3].map(() => new THREE.Group()); deco.forEach(g => scene.add(g)); const put = (f, m) => (deco[f].add(m), m); wordsF1.forEach(m => put(0, m));
  { // 2층 소아병동: 아이 그림, 곰인형, 블록, 공, 풍선
    const dr = [drawing(0), drawing(1), drawing(2)], pic = (n, x, y, z, ry, k = 1) => put(1, decal(dr[n], x, y, z, .62 * k, .46 * k, 0, ry, (R() - .5) * .16));
    pic(0, 10.2, 1.5, 6 + o, 0); pic(1, 17.4, 1.5, 6 + o, 0, 1.5); pic(2, 22.6, 1.6, 6 + o, 0); pic(0, 28, 1.5, 6 + o, 0); pic(1, 6 - o, 1.5, 10.4, -Math.PI / 2, 1.5); pic(2, 9 - o, 1.6, 11, -Math.PI / 2); pic(0, 7.4, 1.5, 20 - o, Math.PI); pic(2, 22.2, 1.55, 20 - o, Math.PI); pic(1, 29, 1.5, 20 - o, Math.PI, 1.2); pic(0, 34, 1.5, 20 - o, Math.PI);
    put(1, decal(TEX.words('같이 놀자', 'rgba(150,60,90,.9)'), 13.2, 1.7, 6 + o, 2.2, 1.1, 0, 0)); put(1, decal(TEX.words('쳐다보지 마'), 23.6, 1.6, 17 + o, 2.1, 1.05, 0, 0)); put(1, decal(TEX.words('숨바꼭질', 'rgba(50,80,130,.9)'), 9 - o, 1.6, 14.4, 2, 1, 0, -Math.PI / 2));
    [[5.4, 6.5, .5], [16.2, 6.5, 0], [23.4, 8.6, 3], [11.4, 17.4, .3], [21, 17.4, -.4], [2.2, 19.6, 3], [15.2, 20.6, 1], [5.5, 5.4, -2.4], [11.3, .6, -.6], [28.4, 17.4, .2]].forEach(([x, z, r], i) => { const b = put(1, bear([0x7a5232, 0x8a6f4e, 0x6b5a66][i % 3], i % 3 === 1)); b.position.set(x, 0, z); b.rotation.set(i === 3 ? -1.4 : 0, r, 0); if (i === 3) b.position.y = .08; b.scale.setScalar(1.15); });
    const cols = [0xa8423a, 0x3f6a9c, 0xb8923a, 0x4c8256].map(c => lam(c, .6)); for (let i = 0; i < 46; i++) { const a = [[12.8, 19.2], [20.3, 6.7], [31.2, 9.3], [2.6, 9.4], [16, 21.4]][i % 5], q = put(1, new THREE.Mesh(i % 6 ? new THREE.BoxGeometry(.075, .075, .075) : new THREE.SphereGeometry(.09, 18, 12), cols[(R() * 4) | 0])); q.position.set(a[0] + (R() - .5) * 1.1, i % 6 ? .038 : .09, a[1] + (R() - .5) * .8); q.rotation.y = R() * 6; q.castShadow = true; }
    [[1.1, .35], [9.3, .4], [13.4, 20.9], [22.8, 6.5], [34.6, 6.6]].forEach(([x, z], i) => { const b = put(1, new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 16), cols[i % 4])); b.scale.y = 1.2; b.position.set(x, 2.05, z); b.castShadow = true; const l = put(1, new THREE.Mesh(new THREE.CylinderGeometry(.002, .002, 1.1), mats.cream)); l.position.set(x, 1.33, z); }); }
  { // 벽에 걸린 아이 사진, 흔들목마
    const pt = new THREE.TextureLoader().load('./kid.jpg'); pt.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.MeshStandardMaterial({ map: pt, color: 0xb0a894, roughness: .55 }), photo = (x, y, z, ry, tilt) => { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.BoxGeometry(.62, 1.02, .03), mats.wood), q = new THREE.Mesh(new THREE.PlaneGeometry(.53, .53 * 1672 / 941), pm); q.position.z = .0185; f.castShadow = true; q.receiveShadow = f.receiveShadow = true; g.add(f, q); g.position.set(x, y, z); g.rotation.set(0, ry, tilt); put(1, g); }; photo(10.7, 1.62, 17 + T / 2 + .018, 0, .035); photo(12 + T / 2 + .018, 1.6, 24.3, Math.PI / 2, -.02); photo(29.4, 1.62, 6 + T / 2 + .018, 0, -.05);
    const wd = lam(0x6e5334, .7), horse = (x, z, ry, tip) => { const g = new THREE.Group(), B = (w, h, d, X, Y, Z, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wd); q.position.set(X, Y, Z); q.rotation.x = rx; q.castShadow = true; g.add(q); }; for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.75, .018, 8, 28, 1.25), wd); r.position.set(s * .13, .77, 0); r.rotation.set(0, Math.PI / 2, 0); r.rotation.order = 'YXZ'; r.rotation.z = -Math.PI / 2 - .625; r.castShadow = true; g.add(r); B(.03, .36, .04, s * .12, .23, .2, -.25); B(.03, .36, .04, s * .12, .23, -.2, .25); } B(.24, .05, .52, 0, .42, 0); B(.07, .34, .11, 0, .6, .25, .5); B(.075, .1, .25, 0, .76, .39, .35); B(.02, .06, .03, .025, .84, .3); B(.02, .06, .03, -.025, .84, .3); B(.3, .025, .025, 0, .62, .27); B(.02, .22, .04, 0, .42, -.31, .6); g.position.set(x, 0, z); g.rotation.set(tip, ry, 0); put(1, g); }; horse(17, 3.5, -2.2, 0); horse(15.4, 22.3, .7, .05); }
  { // 1층 응급실: 천장 손자국, 핏자국
    [[10, 7.4], [11.6, 7.8], [13.1, 7.2], [18.8, 7.7], [20.6, 7.3], [25, 18.4], [23.4, 18.8], [7.4, 11.5], [7.7, 13.6], [28.4, 14.4], [17, 22.4], [16.2, 24]].forEach(([x, z], i) => put(2, decal(hand, x, H - .008, z, .75, .75, Math.PI / 2, 0, i * 1.3)));
    put(2, decal(TEX.words('위를 봐'), 17.3, 1.65, 6 + o, 2.2, 1.1, 0, 0)); put(2, decal(TEX.words('천장에 있어'), 23.4, 1.6, 20 - o, 2.3, 1.15, 0, Math.PI)); put(2, decal(TEX.words('뛰지 마'), 9 - o, 1.6, 13, 2, 1, 0, -Math.PI / 2)); put(2, decal(TEX.words('거의 다 왔는데'), 6 - o, 1.6, 10.6, 2.2, 1.1, 0, -Math.PI / 2)); [[8, 7.6, 2.2], [22, 18.5, 2.4], [7.4, 16, 1.8], [28.4, 11.6, 2], [17, 21.6, 1.6]].forEach(([x, z, k], i) => put(2, decal(pool, x, .013, z, k, k, F, 0, i))); }
  const mirrors = [];
  { // 지하 1층 영안실: 벽 거울과 시신 보관함
    const mw = .8, mh = 1.3; [[10.7, 17 + T / 2, 0, 0, 1], [29.4, 6 + T / 2, 0, 0, 1], [17.4, 6 + T / 2, 0, 0, 1], [22.2, 20 - T / 2, Math.PI, 0, -1], [6 - T / 2, 10.4, -Math.PI / 2, -1, 0]].forEach(([x, z, ry, nx, nz]) => { const g = new THREE.Group(), f = new THREE.Mesh(new THREE.BoxGeometry(mw + .12, mh + .12, .04), mats.wood); if (nx > 0 || (!nx && !nz)) return; f.castShadow = f.receiveShadow = true; const pg = new THREE.PlaneGeometry(mw, mh), u = pg.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); const p = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0x0b1010, fog: false })); p.position.z = .024; g.add(f, p); g.position.set(x + nx * .022, 1.5, z + nz * .022); g.rotation.y = ry; put(3, g); mirrors.push({ pane: p, g, ry, w: mw, h: mh, c: new V3(x + nx * .046, 1.5, z + nz * .046), n: new V3(nx, 0, nz) }); });
    const steel = lam(0x6f7a78, .4), dk = lam(0x222827, .6); [[13.2, 6 + T / 2, 0, 1], [33.4, 6 + T / 2, 0, 1], [23.8, 17 + T / 2, 0, 1], [33.4, 20 - T / 2, Math.PI, -1], [13.8, 20 - T / 2, Math.PI, -1]].forEach(([x, z, ry, nz], q) => { const g = new THREE.Group(), B = (m, w, h, d, X, Y, Z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(X, Y, Z); b.castShadow = b.receiveShadow = true; g.add(b); return b; }; B(dk, 1.7, 2.1, .05, 0, 1.08, 0); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const open = q === 2 && i === 1 && j === 1; if (open) continue; B(steel, .78, .62, .04, i * .82 - .41, .42 + j * .67, .035); B(dk, .2, .03, .03, i * .82 - .41, .36 + j * .67, .07); B(mats.cream, .16, .09, .004, i * .82 - .41, .56 + j * .67, .058); } g.position.set(x, 0, z + nz * .027); g.rotation.y = ry; put(3, g); });
    put(3, decal(TEX.words('뒤에 있어'), 20.4, 1.65, 6 + o, 2.2, 1.1, 0, 0)); put(3, decal(TEX.words('거울을 봐'), 9 - o, 1.6, 13, 2.2, 1.1, 0, -Math.PI / 2)); put(3, decal(TEX.words('돌아보지 마'), 26.4, 1.6, 20 - o, 2.3, 1.15, 0, Math.PI)); [[8, 7.6, 2.2], [15, 7.4, 1.8], [22, 18.5, 2.4], [28.4, 11.6, 2]].forEach(([x, z, k], i) => put(3, decal(pool, x, .013, z, k, k, F, 0, i))); }
  const names = [Object.fromEntries(Object.values(rooms).map(r => [r.id, r.name])),
    { c: '복도', A: '201호', B: '202호', D: '203호', E: '화장실', F: '장난감방', G: '수술실', H: '세탁실', I: '간호사실', J: '도서실', K: '당직실', L: '엑스레이실', M: '204호', N: '205호', O: '놀이 로비', P: '보관실', Q: '기계실' },
    { c: '복도', A: '응급 1실', B: '응급 2실', D: '응급 3실', E: '화장실', F: '약국', G: '수술실', H: '소독실', I: '접수실', J: '기록실', K: '보안실', L: '엑스레이실', M: '처치실', N: '주사실', O: '정문 로비', P: '영안실', Q: '기계실' },
    { c: '복도', A: '안치실 1', B: '안치실 2', D: '안치실 3', E: '세척실', F: '약품 창고', G: '부검실', H: '소각실', I: '관리실', J: '유품 보관실', K: '당직실', L: '냉동실', M: '염습실', N: '빈소', O: '계단 앞', P: '안치실 4', Q: '보일러실' }];
  const papers = [notes.map(n => [n[3], n[4]]),
    [['떨어진 그림일기', '오늘도 언니랑 숨바꼭질을 했다.\n\n언니는 내가 안 보이나 보다.\n그래서 내가 먼저 찾아갔다.'], ['간호 기록 3월 5일', '곰인형을 안은 아이가 복도에 서 있다. 입원 명단에는 없는 아이다.\n\n잠깐 보는 건 괜찮다. 계속 쳐다보면 비명을 지른다. 바로 눈을 돌릴 것.'], ['당직 의사의 메모', '아이가 비명을 지른 뒤로 바닥이 자꾸 기운다. 벽을 짚고 걸으면 조금 낫다.\n\n부적을 쓰려면 봐야 한다. 짧게.'], ['보관실 물품표', '곰인형 1개. 주인 없음.\n\n비고: 매일 밤 보관함을 비우는데, 아침이면 다시 들어 있음.']],
    [['구겨진 응급 기록', '환자들이 전부 천장만 쳐다본다.\n\n묻고 싶은데 아무도 입을 열지 않는다. 소리를 내면 온다고 했다.'], ['접수실 메모', '눈은 나쁘다. 불빛은 잘 모른다.\n\n귀가 아주 밝다. 뛰지 말고 앉아서 걸을 것.'], ['보안 일지', '03시 07분, 복도 카메라에 아무도 없음.\n\n카메라를 위로 돌렸다.\n끄고 자리를 떴다.'], ['영안실 인수증', '이름: 없음\n발견 장소: 1층 복도 천장\n\n비고: 정문만 나가면 된다. 거의 다 왔다.']],
    [['젖은 쪽지', '분명히 정문으로 나갔는데, 눈을 뜨니 여기다.\n\n주머니에 손거울이 들어 있다. 내 것이 아니다.'], ['관리실 메모', '그 여자는 눈으로 봐서는 안 보인다. 거울에는 비친다.\n\n입김이 하얗게 나오면 가까이 온 것이다. 뒤를 비춰 볼 것.'], ['당직자의 기록', '거울로 비추고 있으면 걸음이 느려진다.\n\n비춘 채로 부적을 쓰면 붙는다. 거울을 내리면 다시 온다.'], ['유품 목록', '손거울 1개. 금이 가 있음.\n\n비고: 가족이 찾아가지 않음. 거울 속에 가족이 아닌 사람이 있다고 함.']]];
  const tint = [['wall', 0xffffff, 0xffd2bf, 0x97a6b4, 0x8fae9f], ['floor', 0xffffff, 0xe8d3b4, 0x9aa3ab, 0x7f9490], ['ceil', 0xffffff, 0xffe9d6, 0x8f959c, 0x748079], ['door', 0xffffff, 0xf2c96e, 0xc86a5c, 0x8fa3a0], ['drape', 0xffffff, 0xffb3a6, 0x9fb7c9, 0xa9b5ad], ['paintM', 0xffffff, 0xf3cf9a, 0x8fa0b4, 0x7f9c98]].map(([k, ...c]) => [mats[k], mats[k].color.clone(), c.map(x => new THREE.Color(x))]);
  const lampM = fixtures.map(f => f.mode), stairMat = new THREE.MeshBasicMaterial({ map: TEX.canvasTex(256, 592, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#06100c'); g.addColorStop(1, '#020303'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(110,170,140,${.3 - i * .03})`; c.fillRect(20 + i * 9, h * .55 + i * 26, w - 40 - i * 18, 5); } c.fillStyle = '#5fae86'; c.font = '700 46px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('계단', w / 2, 150); }), fog: false }), signT = [{}, {}, {}, {}];
  let floorNo = -1; function setFloor(n) { if (n === floorNo) return; floorNo = n; deco.forEach((g, i) => g.visible = i === n); for (const id in rooms) rooms[id].name = names[n][id]; signs.forEach(([m, id]) => { m.material.map = signT[n][id] || (signT[n][id] = TEX.sign(names[n][id])); m.material.needsUpdate = true; }); noteActs.forEach((a, i) => { a.title = papers[n][i][0]; a.body = papers[n][i][1]; }); tint.forEach(([m, base, c]) => m.color.copy(base).multiply(c[n])); panes.forEach(p => p.material = n !== 2 ? stairMat : nightMat); fixtures.forEach((f, i) => f.mode = n === 0 ? lampM[i] : n === 1 ? (i % 3 ? 'flick' : 'on') : (i % 3 ? 'off' : n === 3 && i % 2 ? 'on' : 'flick')); }
  setFloor(0);

  // ---------- 길찾기 (귀신용) ----------
  const blocked = Array.from({ length: D }, (_, z) => Array.from({ length: W }, (_, x) => solids.some(s => !s.wall && x + .5 > s.x0 - .2 && x + .5 < s.x1 + .2 && z + .5 > s.z0 - .2 && z + .5 < s.z1 + .2)));
  doorDefs.forEach(([k, x, z]) => { blocked[z][x] = false; k === 'h' ? blocked[z - 1][x] = false : blocked[z][x - 1] = false; });
  const pass = (x, z, X, Z) => { if (at(X, Z) === '.') return false; if (at(x, z) === at(X, Z)) return true; const k = x === X ? 'h' : 'v', lx = Math.max(x, X), lz = Math.max(z, Z); return !!doorAt[k + ',' + lx + ',' + lz] || isOpen(k, lx, lz); };
  function path(ax, az, bx, bz) {
    const s = Math.floor(ax) + Math.floor(az) * W, t = Math.max(0, Math.min(W - 1, Math.floor(bx))) + Math.max(0, Math.min(D - 1, Math.floor(bz))) * W; if (s === t) return [new V3(bx, 0, bz)];
    const dist = new Float32Array(W * D).fill(1e9), prev = new Int32Array(W * D).fill(-1), q = [s]; dist[s] = 0;
    while (q.length) { let bi = 0; for (let i = 1; i < q.length; i++) if (dist[q[i]] < dist[q[bi]]) bi = i; const c = q.splice(bi, 1)[0]; if (c === t) break; const x = c % W, z = c / W | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= D || !pass(x, z, X, Z)) continue; const n = X + Z * W, w = dist[c] + (blocked[Z][X] ? 9 : 1); if (w < dist[n]) { if (dist[n] > 1e8) q.push(n); dist[n] = w; prev[n] = c; } } }
    if (prev[t] < 0) return []; const out = []; for (let c = t; c !== s; c = prev[c]) out.unshift(new V3(c % W + .5, 0, (c / W | 0) + .5)); return out;
  }
  // 시선이 벽·닫힌 문에 막히는지
  const segHit = (s, ax, az, bx, bz) => { let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; for (const [p, d, a, b] of [[ax, dx, s.x0, s.x1], [az, dz, s.z0, s.z1]]) { if (Math.abs(d) < 1e-6) { if (p < a || p > b) return false; } else { let u = (a - p) / d, v = (b - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } } return true; };
  const los = (ax, az, bx, bz, skip) => { for (const s of solids) if (s.h > 1.7 && s !== skip && segHit(s, ax, az, bx, bz)) return false; for (const d of doors) if (d.open < .5 && d !== skip && segHit(d.solid, ax, az, bx, bz)) return false; return true; };
  const collide = (p, r) => { for (let k = 0; k < 2; k++) { const f = s => { const x = Math.max(s.x0, Math.min(s.x1, p.x)), z = Math.max(s.z0, Math.min(s.z1, p.z)), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= r) return; if (d > 1e-5) { p.x = x + dx / d * r; p.z = z + dz / d * r; } else { const o = [[p.x - s.x0, -1, 0], [s.x1 - p.x, 1, 0], [p.z - s.z0, 0, -1], [s.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); } }; solids.forEach(f); doors.forEach(d => d.open < .5 && f(d.solid)); } };
  return { W, D, H, grid, rooms, at, solids, doors, acts, hides, spots, fixtures, nightMat, locks, chairG, path, los, collide, blocked, keyMesh, battMesh, sealMesh, bellMesh, charm, bear, setFloor, mirrors, doorDefs, mats };
}
