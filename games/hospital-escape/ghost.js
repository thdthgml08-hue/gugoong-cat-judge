// 303호 환자: 모양과 행동
function buildGhost(scene, world) {
  const V3 = THREE.Vector3, R = TEX.R, root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root);
  const skin = new THREE.MeshStandardMaterial({ color: 0x5d635d, roughness: .55, bumpMap: TEX.mats.cloth.bumpMap, bumpScale: .004 });
  const gownTex = TEX.canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#8f958b'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(58,82,84,.55)'; for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) c.fillRect(x + (y / 32 % 2) * 16, y, 5, 5); for (let i = 0; i < 70; i++) { const x = R() * w, y = h * .35 + R() * h * .7, r = 10 + R() * 60, g = c.createRadialGradient(x, y, 0, x, y, r); const k = i % 3 ? '56,42,24' : '64,8,5'; g.addColorStop(0, `rgba(${k},.4)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } for (let i = 0; i < 22; i++) { c.fillStyle = `rgba(58,5,3,${.2 + R() * .4})`; c.fillRect(w * .2 + R() * w * .25, h * .05 + R() * 30, 2 + R() * 6, 60 + R() * 260); } }, true);
  const gownM = new THREE.MeshStandardMaterial({ color: 0x8a8a84, map: gownTex, roughness: .95, side: 2 });
  const G = (x, y, s) => Math.exp(-((x * x + y * y) / (s * s)));
  function head(open) { // open: 입 벌어진 정도
    const g = new THREE.SphereGeometry(1, 110, 90), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = z > 0 ? Math.min(1, z * 2.2) : 0; let d = 0, k = 1, red = 0;
      const ax = Math.abs(x); const eye = G(ax - .36, (y - .1) * 1.25, .21) * f, mo = G(x / (.21 + open * .06), (y + .56 + open * .12) / (.085 + open * .27), 1) * f, nose = G(x / .095, (y + .12) / .23, 1) * f, brow = G((ax - .34) / .27, (y - .34) / .09, 1) * f, chk = G((ax - .5) / .16, (y + .1) / .1, 1) * f, hol = G((ax - .52) / .16, (y + .42) / .22, 1) * f;
      d += -eye * .2 + nose * .17 + brow * .07 + chk * .06 - hol * .1 - mo * (.12 + open * .28);
      const m2 = G(x / (.3 + open * .07), (y + .56 + open * .12) / (.14 + open * .33), 1) * f; d += (m2 - mo) * .06;
      let w = y < 0 ? 1 + y * .3 : 1; const jaw = y < -.35 ? -(y + .35) * open * .55 : 0;
      k = 1 - Math.pow(eye, .45) * .97 - Math.min(1, mo * 2.6) * .99 - hol * .4; const v = Math.sin(x * 31 + Math.sin(y * 17) * 3) * Math.sin(y * 23 + x * 9); if (v > .86) k *= .72; red = eye * .1 + m2 * .22;
      const drip = f * G((ax - .37) / .03, 0, 1) * (y < 0 && y > -.8 ? .75 : 0); k *= 1 - drip; k = Math.max(.012, k);
      c.set([k * (.82 + red), k * (.84 - red), k * (.8 - red)], i * 3); p.setXYZ(i, x * w * .098 + x * d * .098, (y * .135) + y * d * .06 - jaw * .1, z * .112 + d * .112 * (z > 0 ? 1 : 0)); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x5f635b, roughness: .42 }));
  }
  const neck = new THREE.Group(), calm = head(.12), scream = head(1); scream.visible = false; neck.add(calm, scream);
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x54574f, roughness: .12, emissive: 0x10110f }), pup = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const eyeB = []; [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(.0165, 16, 12), eyeM); e.position.set(s * .036, .012, .0705); const q = new THREE.Mesh(new THREE.SphereGeometry(.0028, 8, 6), pup); q.position.set(s * .036, .012, .0862); neck.add(e, q); eyeB.push(e, q); });
  const teeth = new THREE.MeshStandardMaterial({ color: 0x6f674e, roughness: .4 }); for (let i = 0; i < 9; i++) { const a = (i - 4) * .27, t = new THREE.Mesh(new THREE.ConeGeometry(.0042, .017, 5), teeth); t.position.set(Math.sin(a) * .021, -.069 + Math.cos(a) * .004, .066 + Math.cos(a) * .012); t.rotation.x = Math.PI; scream.add(t); }
  let hairM; { // 젖은 긴 머리카락: 가는 띠 수백 가닥
    const pos = [], add = (a, b, c, d) => pos.push(...a, ...b, ...c, ...b, ...d, ...c);
    for (let i = 0; i < 620; i++) { const th = R() * 6.283, front = Math.cos(th) > .45; if (front && Math.abs(Math.sin(th)) < .62 && R() < .965) continue; const top = .03 + R() * .5, L = (front ? .28 : .5) + R() * .3, w = .0016 + R() * .0036, n = 9; let P;
      for (let k = 0; k <= n; k++) { const u = k / n, arc = Math.min(1, u * 2.6), a = top + arc * (1.62 - top), y = u * 2.6 < 1 ? Math.cos(a) * .143 : -.008 - (u - .385) / .615 * L, rr = u * 2.6 < 1 ? 1.06 : 1.06 + (u - .385) * (front ? .12 : .35), s = Math.sin(a) * rr, tw = th + Math.sin(u * 5 + i) * .07 * u; const x = Math.sin(tw) * .108 * s, z = Math.cos(tw) * .12 * s - (front ? 0 : .008), ox = Math.cos(tw) * w * (1 - u * .6), oz = -Math.sin(tw) * w * (1 - u * .6), A = [x - ox, y, z - oz], B = [x + ox, y, z + oz]; if (P) add(P[0], P[1], A, B); P = [A, B]; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const h = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: .62, side: 2 })); h.castShadow = true; neck.add(h); hairM = h;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 20, 0, 6.3, 0, 1.0), new THREE.MeshStandardMaterial({ color: 0x080706, roughness: .5 })); cap.scale.set(.104, .141, .115); cap.position.z = -.007; neck.add(cap); const back = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 20, Math.PI * 1.08, Math.PI * .84), cap.material); back.scale.set(.104, .141, .118); back.rotation.y = 0; neck.add(back); }
  neck.position.set(0, 1.55, .1); body.add(neck);
  const limb = (r0, r1, l) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 10), skin); m.position.y = -l / 2; m.castShadow = true; return m; };
  const nk = limb(.04, .05, .2); nk.position.set(0, 1.42, .05); nk.rotation.x = .35; body.add(nk);
  const prof = [[.05, 1.4], [.13, 1.385], [.17, 1.34], [.165, 1.2], [.15, 1.05], [.16, .9], [.2, .7], [.235, .5], [.26, .34]], lg = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 60);
  { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = Math.max(0, 1.2 - y), r = 1 + Math.sin(a * 9 + y * 2) * .09 * k + Math.sin(a * 4 + 1) * .07 * k; p.setXYZ(i, x * r * 1.1, y + (y < .4 ? Math.sin(a * 13) * .035 + Math.sin(a * 5) * .05 : 0), z * r * .78); } lg.computeVertexNormals(); }
  const gown = new THREE.Mesh(lg, gownM); gown.castShadow = true; body.add(gown);
  const legs = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .08, .62, 0); g.add(limb(.045, .03, .56)); const f = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin); f.scale.set(.036, .025, .1); f.position.set(0, -.58, .05); g.add(f); body.add(g); return g; });
  const arms = [-1, 1].map(s => { const sh = new THREE.Group(); sh.position.set(s * .18, 1.32, .02); const sl = new THREE.Mesh(new THREE.CylinderGeometry(.05, .075, .24, 14, 1, true), gownM); sl.position.y = -.1; sh.add(sl, limb(.032, .026, .36)); const el = new THREE.Group(); el.position.y = -.36; sh.add(el); el.add(limb(.026, .018, .36)); const ha = new THREE.Group(); ha.position.y = -.37; el.add(ha); const pm = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skin); pm.scale.set(.032, .045, .014); pm.position.y = -.03; ha.add(pm); for (let i = 0; i < 5; i++) { const f = new THREE.Group(); f.position.set((i - 2) * .014, i === 4 ? -.03 : -.065, 0); f.rotation.z = (i - 2) * .13; f.rotation.x = -.25; f.add(limb(.0055, .0045, .06)); const f2 = new THREE.Group(); f2.position.y = -.06; f2.rotation.x = -.5; f2.add(limb(.0045, .0015, .075)); f.add(f2); ha.add(f); } body.add(sh); return { sh, el, ha }; });
  // 곰인형 아이: 평소엔 동그랗고 귀여운 얼굴
  const kid = new THREE.Group(), kidWear = [], onKid = (p, m) => { m.visible = false; p.add(m); kidWear.push(m); return m; }; {
    const L = (c, r = .6) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), S = (m, x, y, z, a, b = a, c = a, rz = 0) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), m); q.position.set(x, y, z); q.scale.set(a, b, c); q.rotation.z = rz; kid.add(q); return q; };
    const sk = L(0x948a8c, .5), sh = L(0x7c6470, .7), wh = L(0x8f8d92, .2), iris = L(0x3a3340, .15), blk = L(0x040405, .06), hi = new THREE.MeshBasicMaterial({ color: 0xb4b4bc }), lash = L(0x0c0a10, .8), lip = L(0x84464c, .45);
    S(sk, 0, .002, .006, .1, .114, .106); S(sk, -.04, -.05, .05, .045, .042, .046); S(sk, .04, -.05, .05, .045, .042, .046); S(sk, 0, -.078, .066, .026, .02, .026); S(sk, 0, -.034, .1145, .0085, .0075, .0085); for (const s of [-1, 1]) S(sk, s * .1, -.012, 0, .012, .024, .017);
    for (const s of [-1, 1]) { const x = s * .043; S(sh, x, -.004, .0835, .033, .032, .016); S(wh, x, -.003, .0885, .0265, .0265, .015); S(iris, x, -.004, .0945, .0205, .0225, .0118); S(blk, x, -.004, .0988, .0125, .0145, .0092); S(hi, x + .008, .0065, .1062, .0042, .005, .0025); S(hi, x - .006, -.012, .1062, .002, .0025, .0015); S(lash, x + s * .001, .0212, .0935, .0275, .0042, .0125, -s * .14); S(lash, s * .046, .046, .0925, .0165, .0024, .006, -s * .3); }
    S(lip, 0, -.0625, .1035, .0125, .0042, .006); S(lip, 0, -.068, .1015, .0095, .0042, .006); kid.visible = false; neck.add(kid);
    // 허리까지 오는 헝클어진 긴 머리와 앞머리
    const pos = [], add = (a, b, c, d) => pos.push(...a, ...b, ...c, ...b, ...d, ...c); for (let i = 0; i < 900; i++) { const bang = i < 150, th = bang ? (R() - .5) * 1.9 : .72 + R() * 4.84, top = .02 + R() * .35, w = .0022 + R() * .0045, n = bang ? 8 : 16, len = .42 + R() * .3, ph = R() * 6, end = bang ? 1.06 + R() * .2 + (Math.abs(th) < .25 ? .1 : 0) : 1.62, sweep = bang ? Math.sign(th || 1) * .28 : 0; let P;
      for (let q = 0; q <= n; q++) { const u = q / n, cut = bang ? 1 : .3, arc = Math.min(1, u / cut), a = top + arc * (end - top), dn = bang ? 0 : Math.max(0, u - .3) / .7, tw = th + sweep * u, r = (1.05 + R() * .0) * Math.sin(a) * (1 + dn * (.34 + .16 * Math.sin(ph))), y = Math.cos(a) * .146 - dn * len, wv = Math.sin(dn * 13 + ph) * .018 * dn, x = Math.sin(tw) * .112 * r + wv, z = Math.cos(tw) * .124 * r - dn * .02 + Math.cos(dn * 11 + ph) * .012 * dn, W = w * (1 - u * .7), ox = Math.cos(tw) * W, oz = -Math.sin(tw) * W, A = [x - ox, y, z - oz], B = [x + ox, y, z + oz]; if (P) add(P[0], P[1], A, B); P = [A, B]; } }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.computeVertexNormals(); const hm = onKid(neck, new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x1b1828, roughness: .5, side: 2 }))); hm.castShadow = true;
    // 레이스 깃, 진주 단추, 부푼 소매, 치맛자락 안개
    const lace = L(0xa89f8c, .9); lace.side = 2; const cg = new THREE.CylinderGeometry(.062, .135, .05, 56, 3, true), cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) if (cp.getY(i) < -.02) { const a = Math.atan2(cp.getX(i), cp.getZ(i)), s = 1 + Math.abs(Math.sin(a * 11)) * .1; cp.setX(i, cp.getX(i) * s); cp.setZ(i, cp.getZ(i) * s); } cg.computeVertexNormals(); onKid(body, new THREE.Mesh(cg, lace)).position.set(0, 1.4, .015); for (let i = 0; i < 3; i++) onKid(body, new THREE.Mesh(new THREE.SphereGeometry(.0085, 10, 8), wh)).position.set(0, 1.345 - i * .045, .128 + i * .004);
    const puff = new THREE.LatheGeometry([[.034, 0], [.07, -.07], [.082, -.17], [.07, -.26], [.036, -.31], [.05, -.33]].map(([a, b]) => new THREE.Vector2(a, b)), 24); arms.forEach(a => onKid(a.el, new THREE.Mesh(puff, gownM)).castShadow = true);
    const mt = TEX.canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(190,205,230,.5)'); g.addColorStop(1, 'rgba(190,205,230,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }), mm = new THREE.SpriteMaterial({ map: mt, transparent: true, opacity: .035, depthWrite: false }); for (let i = 0; i < 7; i++) { const a = i * .9, q = onKid(body, new THREE.Sprite(mm)); q.position.set(Math.sin(a) * .28, .16 + (i % 3) * .1, Math.cos(a) * .28); q.scale.set(.95, .55, 1); } }
  const teddy = world.bear(0xa0763e); teddy.visible = false; body.add(teddy);
  const paper = world.charm(); paper.position.set(0, .03, .128); paper.rotation.x = -.06; paper.visible = false; neck.add(paper);
  root.visible = false;

  const g = { root, body, neck, calm, scream, pos: root.position, state: 'off', path: [], alert: 0, sealed: 0, t: 0, yaw: 0, lost: 0, tgt: new V3(), repath: 0, speed: 0, step: 0, walk: 0, search: 0 };
  // 천장 귀신: up 1이면 천장에 붙어 기고, 0이면 바닥에 선다
  g.kind = 0; g.up = 0;
  g.setKind = k => { g.kind = k; g.up = k === 1 ? 1 : 0; gownM.color.setHex([0x8a8a84, 0x6b4a44, 0xb3a88f][k]); arms.forEach(a => a.sh.scale.setScalar(k === 1 ? 1.18 : 1)); const c = k === 2; root.scale.setScalar(c ? .68 : 1); neck.scale.setScalar(c ? 1.42 : 1); hairM.visible = !c; kidWear.forEach(m => m.visible = c); kid.visible = teddy.visible = c; calm.visible = !c; scream.visible = false; eyeB.forEach(e => e.visible = !c); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); };
  const crawl = (time, near) => { const u = g.up, w = g.walk * 5.2, s = Math.floor(time * 12) / 12, top = near ? 2.02 : 2.72; body.rotation.set(-Math.PI / 2 * u, 0, Math.PI * u); body.position.set(0, (top - .42 + Math.sin(w * 2) * .02) * u, -.8 * u);
    arms.forEach((a, i) => { const m = i ? 1 : -1, r = Math.sin(w + i * Math.PI); a.sh.rotation.set(-1.45 + r * .5, 0, m * (.75 - r * .2)); a.el.rotation.x = -.35 - r * .3; a.ha.rotation.x = 1.1; });
    legs.forEach((l, i) => l.rotation.x = -1 + Math.sin(w + (1 - i) * Math.PI) * .45);
    neck.rotation.set(1.32 * u, Math.PI * u + Math.sin(s * 5.1) * .18, Math.sin(s * 2.3) > .7 ? Math.sin(s * 40) * .5 : Math.sin(s * .9) * .3); scream.visible = false; calm.visible = true; };
  const go = (x, z) => { g.tgt.set(x, 0, z); g.path = world.path(g.pos.x, g.pos.z, x, z); };
  const freeIn = r => { for (let i = 0; i < 30; i++) { const x = r.x + (R() * r.w | 0), z = r.z + (R() * r.d | 0); if (world.at(x, z) === r.id && !world.blocked[z][x]) return [x + .5, z + .5]; } return [r.cx, r.cz]; };
  g.randomRoom = () => { const k = Object.keys(world.rooms); return world.rooms[k[R() * k.length | 0]]; };
  g.spawnFar = (p, min) => { let best, bd = 0; for (let i = 0; i < 40; i++) { const q = freeIn(g.randomRoom()), d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d > min && !world.los(q[0], q[1], p.x, p.z)) { best = q; break; } if (d > bd) { bd = d; best = q; } } g.pos.set(best[0], 0, best[1]); g.path = []; g.state = 'patrol'; g.alert = 0; g.sealed = 0; g.up = g.kind === 1 ? 1 : 0; paper.visible = false; root.visible = true; };
  // 30초 봉인 / 소리로 꾀기
  g.seal = s => { g.sealed = s; g.path = []; g.speed = 0; g.alert = 0; g.sees = g.near = false; paper.visible = true; };
  g.unseal = () => { g.sealed = 0; paper.visible = false; };
  g.lure = (x, z, r) => { if (g.state === 'off' || g.sealed > 0 || Math.hypot(x - g.pos.x, z - g.pos.z) > r) return; if (g.state === 'chase' && g.sees) return; g.state = 'check'; g.alert = 0; go(x, z); };
  g.hear = (x, z, r) => { if (g.state === 'off' || g.state === 'chase' || g.sealed > 0) return; if (Math.hypot(x - g.pos.x, z - g.pos.z) < r * (g.kind === 1 ? 1.35 : 1)) { g.state = 'check'; go(x, z); g.t = 0; } };
  g.pose = (chase, time) => { // 뚝뚝 끊기는 움직임
    if (g.up > .5 && !chase) return crawl(time, world.doors.some(o => Math.hypot(o.pos.x - g.pos.x, o.pos.z - g.pos.z) < 1.1));
    const s = Math.floor(time * (chase ? 15 : 9)) / (chase ? 15 : 9), w = g.walk * 3.4, n = k => Math.sin(s * k * 7.3) * Math.sin(s * k * 3.1 + 2);
    body.rotation.x = chase ? .2 : .07; body.position.y = Math.abs(Math.sin(w)) * .025; body.rotation.z = Math.sin(w) * .05;
    legs.forEach((l, i) => l.rotation.x = Math.sin(w + i * Math.PI) * .45 * Math.min(1, g.speed));
    arms.forEach((a, i) => { const m = i ? 1 : -1; a.sh.rotation.set(chase ? -1.35 + n(1 + i) * .25 : -.12 + n(.4 + i * .3) * .1, 0, m * (chase ? .16 : .1)); a.el.rotation.x = chase ? -.35 + n(2) * .3 : -.25; a.ha.rotation.x = chase ? -.5 + n(3 + i) * .4 : .1; });
    neck.rotation.set((chase ? -.12 : .32) + n(1.7) * .07, n(1.1) * .12, (chase ? .1 : .3) + (n(2.3) > .55 ? n(9) * .5 : 0)); scream.visible = chase; calm.visible = !chase;
    if (g.kind === 2) { calm.visible = false; kid.visible = !chase; eyeB.forEach(e => e.visible = chase); teddy.position.set(chase ? .3 : 0, chase ? .62 : 1.02, chase ? .1 : .2); teddy.rotation.set(chase ? .4 : -.1, 0, chase ? .5 : 0); teddy.scale.setScalar(1.25); if (!chase) { body.rotation.x = 0; body.position.y = Math.abs(Math.sin(w)) * .07; arms.forEach((a, i) => { const m = i ? 1 : -1; a.sh.rotation.set(-.75, 0, -m * .28); a.el.rotation.x = -1.15; a.ha.rotation.x = -.2; }); neck.rotation.set(.02, n(.5) * .15, -.24 + Math.sin(s * .8) * .12); } }
  };
  // p: 플레이어 정보, hooks: 소리·잡힘 콜백
  g.update = (dt, time, p, hard, hooks) => {
    if (g.state === 'off') return;
    if (g.sealed > 0) { g.sealed -= dt; g.dist = Math.hypot(p.x - g.pos.x, p.z - g.pos.z); g.sees = g.near = false; g.speed = 0; g.pose(false, 1); neck.rotation.set(.12, 0, 0); g.up = 0; body.position.set(0, 0, 0); if (g.sealed < 4) body.rotation.z = Math.sin(time * 60) * .012 * (5 - g.sealed); if (g.sealed <= 0) { g.sealed = 0; paper.visible = false; g.state = 'search'; g.search = 4; g.arr = false; g.tgt.copy(g.pos); hooks.unsealed(); } return; }
    const dx = p.x - g.pos.x, dz = p.z - g.pos.z, d = Math.hypot(dx, dz), see = !p.hidden && d < 16 && world.los(g.pos.x, g.pos.z, p.x, p.z);
    const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw), front = d > .01 ? (dx * fx + dz * fz) / d : 1;
    const range = [1, .62, .5][g.kind] * (p.light ? 11 : 5.5) * (p.crouch ? .65 : 1) * (hard ? 1.15 : .85);
    if (see && ((front > .15 && d < range) || d < 1.5 || p.beam)) g.alert += dt * (hard ? 1.5 : .5) * (1.5 - Math.min(1, d / range) * .8); else g.alert = Math.max(0, g.alert - dt * .35);
    if (g.state !== 'chase' && g.alert > 1) { g.state = 'chase'; g.lost = 0; g.repath = 0; hooks.spotted(d); }
    let sp = 0; g.t += dt;
    if (g.state === 'patrol') { sp = 1.05; if (!g.path.length) { if (g.wait === undefined) g.wait = 1 + R() * 3; g.wait -= dt; if (g.wait < 0) { g.wait = undefined; let r = g.randomRoom(); if (R() < (hard ? .6 : .18)) { const near = Object.values(world.rooms).filter(q => q.id !== 'c' && Math.hypot(q.cx - p.x, q.cz - p.z) < 10); if (near.length) r = near[R() * near.length | 0]; } const f = freeIn(r); go(...f); } } }
    else if (g.state === 'check') { sp = hard ? 2 : 1.6; if (!g.path.length) { g.state = 'search'; g.search = 5; } }
    else if (g.state === 'search') { sp = 1.4; if (!g.path.length) g.arr = false; if (!g.arr) g.search -= dt; if (!g.path.length) { const x = g.tgt.x + R() * 6 - 3, z = g.tgt.z + R() * 6 - 3, X = Math.max(0, Math.min(35, x | 0)), Z = Math.max(0, Math.min(25, z | 0)); if (!world.blocked[Z][X]) { const k = g.tgt.clone(); go(X + .5, Z + .5); g.tgt.copy(k); if (g.path.length > 9) g.path = []; } } if (g.search < 0) { g.state = 'patrol'; g.path = []; hooks.lost(); } }
    else if (g.state === 'chase') { sp = (hard ? 3.35 + p.keys * .12 : 2.3 + p.keys * .06) * (g.kind === 2 ? .92 : 1); if (see) { g.lost = 0; g.last = [p.x, p.z]; } else g.lost += dt;
      if (p.hidden && g.lost > (hard ? .7 : .25) && !p.sawHide) { g.state = 'search'; g.search = 6; g.arr = true; g.tgt.set(p.x, 0, p.z); g.path = world.path(g.pos.x, g.pos.z, p.outX, p.outZ); g.alert = 0; }
      else if (g.lost > (hard ? 6 : 2.5)) { g.state = 'search'; g.search = 9; g.alert = 0; g.path = []; g.tgt.set(...(g.last || [p.x, p.z]), 0); g.tgt.set(g.last ? g.last[0] : p.x, 0, g.last ? g.last[1] : p.z); }
      else { g.repath -= dt; if (g.repath < 0) { g.repath = .3; g.path = world.path(g.pos.x, g.pos.z, p.hidden ? p.outX : p.x, p.hidden ? p.outZ : p.z); } if (see && d < 2.6) g.path = [new V3(p.x, 0, p.z)]; } }
    // 문 열고 다니기
    for (const o of world.doors) if (o.want === 0 && Math.hypot(o.pos.x - g.pos.x, o.pos.z - g.pos.z) < .85 && g.path.length && world.doors) { const a = g.path[Math.min(1, g.path.length - 1)], cross = o.k === 'h' ? (g.pos.z - o.z) * (a.z - o.z) : (g.pos.x - o.x) * (a.x - o.x); if (cross < .05) { hooks.door(o, g.state === 'chase'); g.hold = g.state === 'chase' ? .55 : .9; } }
    if (g.hold > 0) { g.hold -= dt; sp = 0; }
    g.speed += (sp - g.speed) * Math.min(1, dt * 5); let left = g.speed * dt; const move = g.speed * dt;
    while (left > 0 && g.path.length) { const q = g.path[0], x = q.x - g.pos.x, z = q.z - g.pos.z, l = Math.hypot(x, z); if (l < .06 + left) { g.pos.x = q.x; g.pos.z = q.z; g.path.shift(); left -= l; } else { g.pos.x += x / l * left; g.pos.z += z / l * left; const want = Math.atan2(x, z); g.yaw += Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw)) * Math.min(1, dt * 7); left = 0; } }
    if (!g.path.length && g.state !== 'patrol' && d < 4) { const want = Math.atan2(dx, dz); g.yaw += Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw)) * Math.min(1, dt * 3); }
    g.walk += move; g.step += move; if (g.step > .75) { g.step = 0; hooks.step(g.state === 'chase'); }
    root.rotation.y = g.yaw; if (g.kind === 1) g.up = Math.max(0, Math.min(1, g.up + (g.state === 'chase' ? -dt / .3 : dt / .9))); g.pose(g.state === 'chase', time); if (g.kind === 1 && (g.state === 'chase' || g.up <= .5)) { const u = g.up; body.position.y += 2.2 * u; body.position.z = -.8 * u; body.rotation.x += -Math.PI / 2 * u; body.rotation.z += Math.PI * u; } g.dist = d; g.sees = see;
    // 숨은 곳 앞에서 숨소리 듣기
    if (p.hidden) { const near = Math.hypot(p.outX - g.pos.x, p.outZ - g.pos.z) < 1.9 && world.los(g.pos.x, g.pos.z, p.outX, p.outZ); if (near && p.sawHide) hooks.caught(); else if (near && !p.breath) { g.listen = (g.listen || 0) + dt; if (g.listen > (hard ? 1.4 : 3.5)) hooks.caught(); } else g.listen = Math.max(0, (g.listen || 0) - dt); g.near = near; } else { g.listen = 0; g.near = false; if (g.state === 'chase' && d < .95 && see) hooks.caught(); }
  };
  return g;
}
