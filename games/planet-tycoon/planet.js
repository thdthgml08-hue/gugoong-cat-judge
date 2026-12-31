// 3D 담당: 육각 타일 행성, 건물 모양, 카메라, 누르기. 게임 규칙은 game.js에 있다.
const Planet = (() => {
  const T = THREE, R = 10, cv = document.getElementById('cv'), UP = new T.Vector3(0, 1, 0);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let gl;
  try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return { ok: false }; }
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .5, 300), world = new T.Group();
  scene.add(world);
  const hemi = new T.HemisphereLight('#ffffff', '#6a5a80', 1.5), sun = new T.DirectionalLight('#fff3dc', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 10, far: 70 });
  scene.add(hemi, sun, sun.target);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .75 });

  // --- 타일: 20면체를 잘게 나눈 꼭짓점 하나하나가 육각(12개는 오각) 타일이 된다
  const tiles = [];
  {
    const p = new T.IcosahedronGeometry(1, 5).attributes.position, map = {}, faces = [];
    const id = i => { const v = new T.Vector3().fromBufferAttribute(p, i).normalize(), k = [v.x, v.y, v.z].map(n => Math.round(n * 1e4) + 0).join();
      if (!(k in map)) { map[k] = tiles.length; tiles.push({ i: tiles.length, n: v, f: [], nb: new Set() }); } return map[k]; };
    for (let i = 0; i < p.count; i += 3) { const f = [id(i), id(i + 1), id(i + 2)], c = new T.Vector3();
      f.forEach(a => { c.add(tiles[a].n); tiles[a].f.push(faces.length); f.forEach(b => a !== b && tiles[a].nb.add(b)); }); faces.push(c.normalize()); }
    for (const t of tiles) {
      t.nb = [...t.nb]; t.q = new T.Quaternion().setFromUnitVectors(UP, t.n);
      const x = new T.Vector3(1, 0, 0).applyQuaternion(t.q), z = new T.Vector3(0, 0, 1).applyQuaternion(t.q);
      t.c = t.f.map(f => faces[f]).sort((a, b) => Math.atan2(b.dot(z), b.dot(x)) - Math.atan2(a.dot(z), a.dot(x)));
    }
  }
  const nv = tiles.reduce((s, t) => s + t.c.length * 9, 0), own = [], geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(nv * 3), 3));
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(nv * 3), 3));
  const ground = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 }));
  ground.castShadow = ground.receiveShadow = true; world.add(ground);
  const corner = (t, i, s, r) => t.c[i].clone().lerp(t.n, 1 - s).normalize().multiplyScalar(r);

  let W, seed = 1, rnd;
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);
  function shape() {
    rnd = rng(seed);
    const waves = [...Array(14)].map((_, i) => [new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(1.6 + i * .45), rnd() * 6.3, 1 / (1 + i * .22)]);
    tiles.forEach(t => t.v = waves.reduce((s, [k, p, a]) => s + a * Math.sin(k.dot(t.n) + p), 0));
    [...tiles].sort((a, b) => a.v - b.v).forEach((t, k) => { const q = k / tiles.length;
      t.type = q < .36 ? 'sea' : q > .86 ? 'rock' : 'land';
      t.h = q < .36 ? -1.45 + q * 1.2 : q > .86 ? .75 + (q - .86) * 5 : Math.round((q - .36) * 7) / 7 * .9; });
    const P = geo.attributes.position; let o = 0; own.length = 0;
    for (const t of tiles) { const n = t.c.length, r = R + t.h, top = t.n.clone().multiplyScalar(r);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = corner(t, i, .94, r), b = corner(t, j, .94, r), c = corner(t, i, 1, R - 1.6), d = corner(t, j, 1, R - 1.6);
        [top, a, b, a, c, d, a, d, b].forEach(v => P.setXYZ(o++, v.x, v.y, v.z)); own.push(t.i, t.i, t.i); } }
    // 면 방향이 안쪽이면 뒤집는다
    const A = new T.Vector3().fromBufferAttribute(P, 0), B = new T.Vector3().fromBufferAttribute(P, 1), C = new T.Vector3().fromBufferAttribute(P, 2);
    if (B.sub(A).cross(C.sub(A)).dot(A) < 0) for (let i = 0; i < nv; i += 3) { const s = [P.getX(i + 1), P.getY(i + 1), P.getZ(i + 1)]; P.setXYZ(i + 1, P.getX(i + 2), P.getY(i + 2), P.getZ(i + 2)); P.setXYZ(i + 2, ...s); }
    P.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  }
  function paint(warm) {
    const C = geo.attributes.color, col = k => new T.Color(W[k]), land = col('land'), live = col('live'), rock = col('rock'), bed = col('bed'), cold = col('cold'), c = new T.Color(); let o = 0;
    for (const t of tiles) { c.copy(t.type === 'sea' ? bed : t.type === 'rock' ? rock : land);
      if (t.type !== 'sea') c.lerp(cold, .5 * (1 - warm)); c.lerp(live, (t.live || 0) * (t.type === 'rock' ? .55 : .95)); c.multiplyScalar(.92 + (t.i * 37 % 17) / 100);
      for (let i = 0; i < t.c.length; i++) for (let k = 0; k < 9; k++) { const s = k < 3 ? 1 : .62; C.setXYZ(o++, c.r * s, c.g * s, c.b * s); } }
    C.needsUpdate = true;
  }

  // --- 모양 만들기: 기본 도형 여러 개를 색칠해 하나로 합친다
  // 부품 = [도형, 크기들, 색, x, y, z, 기울기x, 기울기z]
  const G = { box: a => new T.BoxGeometry(...a), cyl: a => new T.CylinderGeometry(...a), cone: a => new T.ConeGeometry(...a), ball: a => new T.IcosahedronGeometry(a[0], a[1] ?? 1), oct: a => new T.OctahedronGeometry(a[0]), dome: a => new T.SphereGeometry(a[0], 9, 5, 0, 6.3, 0, 1.57), ring: a => new T.TorusGeometry(a[0], a[1], 5, 14) };
  function merge(parts) {
    const pos = [], col = [], c = new T.Color(), v = new T.Vector3();
    for (const [g, a, hex, x = 0, y = 0, z = 0, rx = 0, rz = 0, sy = 1] of parts) {
      let q = G[g](a); if (q.index) q = q.toNonIndexed(); c.set(hex);
      const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, rz)), new T.Vector3(1, sy, 1)), p = q.attributes.position;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b.setAttribute('color', new T.Float32BufferAttribute(col, 3)); b.computeVertexNormals(); return b;
  }
  const around = (n, r, f) => [...Array(n)].map((_, i) => f(Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r, i));
  const SHAPE = {
    sun: l => [['cyl', [.06, .09, .7, 6], '#4f8f5b', 0, .35], ...around(5 + l, .34, (x, z) => ['ball', [.17 + l * .02, 0], '#ffcf3f', x, .74, z, 0, 0, .35]), ['ball', [.2], '#ff8a3c', 0, .78, 0, 0, 0, .7], ...(l > 1 ? around(l * 2, .6, (x, z) => ['ball', [.13, 0], '#fff0a0', x, .16, z]) : [])],
    mine: l => [['ball', [.3 + l * .04], '#5c6b7d', 0, .45, 0, 0, 0, .8], ['ball', [.12], '#ff5f5f', .2, .55, .2], ...around(6, .5, (x, z) => ['cyl', [.035, .05, .62, 4], '#2f3844', x * .95, .26, z * .95, z * .8, -x * .8]), ['cone', [.13, .4, 6], '#d9e4ec', 0, .12, 0, 3.14], ...(l > 1 ? around(l + 1, .72, (x, z) => ['oct', [.15], '#9fd6ff', x, .1, z]) : [])],
    heat: l => [['cyl', [.3, .45, .3, 7], '#6b4a46', 0, .15], ['cyl', [.16, .26, .7 + l * .15, 7], '#8d5a4e', 0, .6], ['oct', [.24 + l * .05], '#ff8c2e', 0, 1.15 + l * .17], ['ring', [.34, .04], '#ffd27a', 0, .75, 0, 1.57]],
    air: l => [['cyl', [.36, .44, .22, 8], '#4a6b7a', 0, .1], ...around(3, .2, (x, z) => ['cyl', [.1, .13, .75 + l * .1, 7], '#dbeaf0', x, .55, z]), ...around(3, .2, (x, z, i) => ['ball', [.17 + l * .03], '#ffffff', x * 1.2, 1.1 + i * .13 + l * .1, z * 1.2])],
    spring: l => [['ring', [.5, .1], '#e8e0d0', 0, .95, 0, 1.57], ['cyl', [.14, .42, 1.8, 8], '#c9bfb0', 0, .4], ['ball', [.2 + l * .05], '#ffffff', 0, 1.35 + l * .08], ...around(4 + l, .36, (x, z) => ['ball', [.1, 0], W.sea, x, 1.15, z])],
    nest: l => [...around(8, .42, (x, z, i) => ['cyl', [.05, .05, .55, 4], '#8a6242', x, .13, z, 1.4, i]), ...around(2 + l, .17, (x, z, i) => ['ball', [.18], i % 2 ? W.p1 : W.body, x, .33, z, 0, 0, 1.3]), ['cone', [.08, .5, 5], '#7fd67a', 0, .65], ...(l > 1 ? around(l * 2, .62, (x, z) => ['cone', [.09, .35, 5], '#7fd67a', x, .17, z]) : [])],
    village: l => { const o = [], n = [0, 3, 5, 7][l]; for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? .3 + i * .055 : 0, h = (.25 + (l - 1) * .28) * (i ? 1 - i * .07 : 1.5), x = Math.cos(a) * r, z = Math.sin(a) * r;
      o.push(['cyl', [.15, .17, h, 7], W.body, x, h / 2, z], i % 2 || l < 2 ? ['cone', [.23, .26, 7], W.p1, x, h + .13, z] : ['dome', [.17], W.p2, x, h, z], ['box', [.09, .11, .36], '#ffd86b', x, h * .5, z]); } return o; },
    lab: l => [['cyl', [.4, .46, .35, 8], '#e9edf5', 0, .17], ['dome', [.4], '#6f8fd8', 0, .35], ['cyl', [.08, .12, .8 + l * .1, 7], '#27304a', .18, .75, 0, 0, -.6], ...(l > 1 ? around(l, .62, (x, z) => ['cyl', [.05, .09, .5, 5], '#a7c0ff', x, .25, z]) : [])],
    wonder: () => [['cyl', [.65, .85, .3, 8], W.p2, 0, .15], ['cyl', [.16, .42, 2.2, 8], W.body, 0, 1.3], ...around(3, .33, (x, z, i) => ['ring', [.55 - i * .1, .05], W.p1, 0, .9 + i * .55, 0, 1.57]), ['oct', [.42], W.p1, 0, 2.8], ...around(6, .7, (x, z) => ['oct', [.17], W.glow, x, .6, z])],
    mushroom: () => [['cyl', [.05, .08, .4, 6], W.p2, 0, .2], ['dome', [.24], W.p1, 0, .36], ['ball', [.05, 0], W.p2, .1, .55, .08]],
    crystal: () => [['oct', [.14], W.p1, 0, .28, 0, 0, .1, 2.4], ['oct', [.1], W.p2, .15, .16, .04, 0, -.4, 2]],
    ember: () => [['cyl', [.04, .08, .45, 5], W.p2, 0, .2], ['oct', [.14], W.p1, 0, .52, 0, 0, 0, 1.5], ['oct', [.08], '#ff6a1f', .14, .32]],
    cactus: () => [['cyl', [.09, .1, .5, 7], W.p1, 0, .25], ['ball', [.09], W.p1, 0, .5], ['cyl', [.05, .05, .24, 6], W.p1, .15, .34], ['ball', [.07, 0], W.p2, 0, .6]],
    folk: () => [['ball', [.15], W.body, 0, .15], ['cone', [.05, .13, 4], W.body, -.08, .32], ['cone', [.05, .13, 4], W.body, .08, .32], ['ball', [.028, 0], '#20161f', -.055, .18, .135], ['ball', [.028, 0], '#20161f', .055, .18, .135]],
    star: () => [['oct', [.3], '#fff2a8', 0, .4, 0, 0, .3, 1.3], ['oct', [.16], '#ffd04a', .35, .2], ['oct', [.13], '#ffd04a', -.3, .16, .1]],
    puff: () => [['ball', [.5], '#ffffff', 0, 0, 0, 0, 0, .55], ['ball', [.36], '#ffffff', .5, -.03, .1, 0, 0, .55], ['ball', [.32], '#ffffff', -.48, -.03, -.05, 0, 0, .55]],
    ship: () => [['cone', [.13, .5, 6], '#ffffff', 0, 0, 0, 1.57], ['box', [.5, .04, .16], W.p1, 0, 0, -.1]],
  };
  let cache = {}; const shp = (k, l = 1) => cache[k + l] ??= merge(SHAPE[k](l));

  // --- 바다, 공기, 별, 고리
  const seaM = new T.Mesh(new T.IcosahedronGeometry(1, 14), new T.MeshStandardMaterial({ transparent: true, opacity: .86, roughness: .25, metalness: .1, flatShading: true })); seaM.receiveShadow = true; world.add(seaM);
  const sky = new T.Mesh(new T.SphereGeometry(R * 1.2, 48, 32), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color() }, a: { value: 0 } },
    vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n,v;uniform vec3 c;uniform float a;void main(){float d=clamp(dot(n,v),0.,1.);gl_FragColor=vec4(c,pow(d,2.2)*1.7*a);}' })); scene.add(sky);
  { const p = [], r = rng(77); for (let i = 0; i < 900; i++) { const v = new T.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(110 + r() * 40); p.push(v.x, v.y, v.z); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: .75 }))); }
  const ring = new T.Group(); [[13.4, 14.6, .75], [14.9, 15.5, .45], [15.8, 17, .6]].forEach(([a, b, o]) => { const m = new T.Mesh(new T.RingGeometry(a, b, 90), new T.MeshBasicMaterial({ color: '#e9c98a', side: T.DoubleSide, transparent: true, opacity: o })); ring.add(m); }); ring.rotation.set(1.25, .25, 0); scene.add(ring);
  const moon = new T.Mesh(new T.IcosahedronGeometry(1.1, 2), new T.MeshStandardMaterial({ color: '#d8cfc4', flatShading: true })); scene.add(moon);

  // --- 식물, 구름, 주민, 배
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3();
  let flora, puffs, folk = [], ships = [], builds = new Map(), stars = new Map();
  const at = (t, h = 0) => t.n.clone().multiplyScalar(R + t.h + h);
  function plants() {
    let n = 0;
    for (const t of tiles) if (t.live > .25 && t.type !== 'sea' && !stars.has(t.i)) { const r = rng(t.i * 991 + 5), k = t.b ? 3 : 5;
      for (let j = 0; j < k; j++) { const c = t.c[(j * 2 + t.i) % t.c.length], s = t.b ? .8 : .3 + r() * .5;
        V.copy(t.n).lerp(c, s).normalize().multiplyScalar(R + t.h); Q.setFromAxisAngle(UP, r() * 6).premultiply(t.q); S.setScalar((.6 + r() * .9) * t.live * (t.b ? .6 : 1)); flora.setMatrixAt(n++, M.compose(V, Q, S)); } }
    flora.count = n; flora.instanceMatrix.needsUpdate = true;
  }
  function build(t, pop = true) { const old = builds.get(t.i); if (old) { world.remove(old); builds.delete(t.i); }
    if (!t.b) return; const m = new T.Mesh(shp(t.b.t, t.b.l), mat); m.castShadow = m.receiveShadow = true; m.position.copy(at(t, t.type === 'sea' ? -1 - t.h : 0)); m.quaternion.copy(t.q).multiply(Q.setFromAxisAngle(UP, t.i)); m.userData.s = pop && !calm ? 0 : 1; m.userData.k = 1.12 + t.b.l * .06; m.scale.setScalar(.01); world.add(m); builds.set(t.i, m); }
  function star(t, on) { const o = stars.get(t.i); if (o) { world.remove(o); stars.delete(t.i); } if (!on) return;
    const m = new T.Mesh(shp('star'), new T.MeshBasicMaterial({ vertexColors: true })); m.quaternion.copy(t.q); m.userData = { t, d: calm ? 0 : 30 }; world.add(m); stars.set(t.i, m); }
  function people(n, s) {
    const home = tiles.filter(t => t.b && t.b.t === 'village');
    while (folk.length < n && home.length) { const m = new T.Mesh(shp('folk'), mat), t = home[folk.length % home.length]; m.castShadow = true; m.scale.setScalar(1.7); m.userData = { a: t, b: t, p: 1, w: Math.random() }; world.add(m); folk.push(m); }
    while (folk.length > n) world.remove(folk.pop());
    while (ships.length < s) { const m = new T.Mesh(shp('ship'), mat); m.userData = { ax: new T.Vector3(Math.random() - .5, 1, Math.random() - .5).normalize(), a: Math.random() * 6, r: 12.6 + Math.random() }; scene.add(m); ships.push(m); }
    while (ships.length > s) scene.remove(ships.pop());
  }
  const selM = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: '#fff', side: T.DoubleSide })); selM.visible = false; world.add(selM);
  function select(t) { selM.visible = !!t; if (!t) return; const p = []; t.c.forEach((_, i) => { const j = (i + 1) % t.c.length, r = R + t.h + .05, a = corner(t, i, .98, r), b = corner(t, j, .98, r), c = corner(t, i, .84, r), d = corner(t, j, .84, r); [a, b, c, b, d, c].forEach(v => p.push(v.x, v.y, v.z)); });
    selM.geometry.dispose(); selM.geometry = new T.BufferGeometry(); selM.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); }

  function init(w, s) {
    W = w; seed = s; for (const m of builds.values()) world.remove(m); for (const m of stars.values()) world.remove(m); builds.clear(); stars.clear(); people(0, 0); cache = {}; select(null);
    tiles.forEach(t => { t.b = null; t.live = 0; }); shape(); paint(0);
    if (flora) world.remove(flora); flora = new T.InstancedMesh(shp(w.plant), mat, tiles.length * 5); flora.castShadow = true; flora.frustumCulled = false; flora.count = 0; world.add(flora);
    if (puffs) scene.remove(puffs); puffs = new T.InstancedMesh(shp('puff'), new T.MeshStandardMaterial({ color: w.id === 'jaet' ? '#8a7470' : '#fff', transparent: true, opacity: .88, flatShading: true }), 26); puffs.frustumCulled = false; scene.add(puffs);
    seaM.material.color.set(w.sea); seaM.material.emissive.set(w.id === 'jaet' ? '#b32a00' : '#000'); sky.material.uniforms.c.value.set(w.glow); ring.visible = !!w.ring; env = { sea: 0, air: 0 };
  }
  let env = { sea: 0, air: 0 }, now = { sea: 0, air: 0 };

  // --- 카메라와 누르기
  let yaw = .5, pitch = .35, dist = 38, tYaw = yaw, tPitch = pitch, tDist = 38, last = 0, idle = 0, onTap = () => {};
  const ptr = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; else moved = 99; pinch = 0; });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; idle = 0;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 7) { const k = .00022 * tDist; tYaw -= dx * k; tPitch = Math.max(-1.45, Math.min(1.45, tPitch + dy * k)); } });
  const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved <= 7) { const t = pick(e.clientX, e.clientY); if (t) onTap(t); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const zoom = k => { tDist = Math.max(18, Math.min(60, tDist * k)); }; cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
  const ray = new T.Raycaster();
  function pick(x, y) { const r = cv.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam); const h = ray.intersectObjects([ground, ...builds.values(), ...stars.values()])[0]; if (!h) return null;
    if (h.object === ground) return tiles[own[h.faceIndex]]; for (const m of [builds, stars]) for (const [i, o] of m) if (o === h.object) return tiles[i]; }
  function look(t) { const v = t.n; idle = 0; tPitch = Math.max(-1.45, Math.min(1.45, Math.asin(v.y))); let y = Math.atan2(v.x, v.z); while (y - tYaw > Math.PI) y -= 6.28319; while (y - tYaw < -Math.PI) y += 6.28319; tYaw = y; tDist = Math.min(tDist, 32); }
  const ro = new ResizeObserver(() => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 2 * Math.atan(Math.tan(19 * Math.PI / 180) * h / w) * 57.3 : 38; cam.updateProjectionMatrix(); }); ro.observe(cv);

  function frame(ms) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000) || 0, s = ms / 1000; last = ms; if (!W) return;
    idle += dt; if (idle > 12 && !calm && !selM.visible) tYaw += dt * .05;
    const k = calm ? 1 : 1 - Math.exp(-dt * 9); yaw += (tYaw - yaw) * k; pitch += (tPitch - pitch) * k; dist += (tDist - dist) * k;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist); cam.lookAt(0, 0, 0);
    sun.position.set(-20, 21, 26).applyQuaternion(cam.quaternion);
    now.sea += (env.sea - now.sea) * k * .2; now.air += (env.air - now.air) * k * .2;
    seaM.visible = now.sea > .02; seaM.scale.setScalar(R - 1.45 + now.sea * 1.35 + (calm ? 0 : Math.sin(s) * .015)); sky.material.uniforms.a.value = .15 + now.air * .85;
    const n = Math.round(now.air * 26); puffs.count = n; for (let i = 0; i < n; i++) { const a = i * 2.4 + (calm ? 0 : s * (.012 + i % 3 * .004)), y = Math.sin(i * 1.7) * .85, c = Math.sqrt(1 - y * y); V.set(Math.cos(a) * c, y, Math.sin(a) * c); Q.setFromUnitVectors(UP, V); V.multiplyScalar(12.3 + i % 4 * .12); S.setScalar(.6 + i % 5 * .16); puffs.setMatrixAt(i, M.compose(V, Q, S)); } puffs.instanceMatrix.needsUpdate = true;
    for (const m of builds.values()) if (m.userData.s <= 1.001) { const u = m.userData; u.s = Math.min(1, u.s + dt * 2.4); const e = u.s, z = 1 + 2.7 * (e - 1) ** 3 + 1.7 * (e - 1) ** 2; m.scale.setScalar(Math.max(.01, z) * u.k); if (e === 1) u.s = 2; }
    for (const m of stars.values()) { const u = m.userData; u.d = Math.max(0, u.d - dt * 22); m.position.copy(at(u.t, u.d)); m.scale.setScalar(1.1 + (calm ? 0 : Math.sin(s * 4) * .12)); }
    for (const m of folk) { const u = m.userData; u.p += calm ? 0 : dt * .55; if (u.p >= 1) { u.a = u.b; const o = u.a.nb.map(i => tiles[i]).filter(t => t.type !== 'sea' && t.live > .3); u.b = o.length ? o[Math.random() * o.length | 0] : u.a; u.p = 0; }
      const p = Math.min(1, u.p * 1.4), side = u.a.c[0], A = u.a.n.clone().lerp(side, .72), B = u.b.n.clone().lerp(u.b.c[0], .72); V.copy(A).lerp(B, p).normalize(); const h = u.a.h + (u.b.h - u.a.h) * Math.min(1, p * 1.3); m.position.copy(V).multiplyScalar(R + h + Math.abs(Math.sin(p * 12.56)) * .22);
      const f = B.sub(A); m.up.copy(V); if (f.lengthSq() > 1e-5) m.lookAt(m.position.clone().add(f)); else m.quaternion.setFromUnitVectors(UP, V); }
    for (const m of ships) { const u = m.userData; if (!calm) u.a += dt * .35; const f = a => V.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(Q.setFromUnitVectors(UP, u.ax)).multiplyScalar(u.r).clone(); m.position.copy(f(u.a)); m.up.copy(m.position).normalize(); m.lookAt(f(u.a + .1)); }
    moon.position.set(Math.cos(s * .03 + 2) * 24, 7, Math.sin(s * .03 + 2) * 24); selM.material.opacity = 1;
    gl.render(scene, cam);
  }
  requestAnimationFrame(frame);
  return { ok: true, tiles, init, paint, plants, build, star, people, select, look, setEnv: e => env = e, tap: f => onTap = f, zoom, view: () => [yaw, pitch] };
})();
