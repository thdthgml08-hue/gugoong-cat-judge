// 먼 우주 담당: 은하들, 키운 친구가 올라가는 별자리, 거대 인력 여행
const Cosmos = (() => {
  const X = Space; if (!X.ok) return { ok: false };
  const T = X.T, far = new T.Group(), signs = new T.Group(); far.add(signs); X.scene.add(far);
  // 은하 그림: 로그 나선을 따라 점을 찍고 가운데를 밝게 칠한다
  const spiral = (c1, c2, arms, seed) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let q = seed; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; x.globalCompositeOperation = 'lighter';
    let g = x.createRadialGradient(128, 128, 0, 128, 128, 118); g.addColorStop(0, c1 + 'cc'); g.addColorStop(.18, c1 + '55'); g.addColorStop(.6, c2 + '1c'); g.addColorStop(1, c2 + '00'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    if (arms) for (let i = 0; i < 1500; i++) { const a = r() * 9.2, R = 9 * Math.exp(.27 * a), w = (r() + r() - 1) * (4 + R * .2), b = a + i % arms / arms * 6.283; if (R > 112) continue; x.fillStyle = (i % 5 ? c2 : '#ffffff') + (R < 50 ? '66' : '3c'); x.beginPath(); x.arc(128 + Math.cos(b) * (R + w), 128 + Math.sin(b) * (R + w), .8 + r() * 1.7, 0, 7); x.fill(); }
    return new T.CanvasTexture(c); };
  const MAP = [spiral('#ffe3b8', '#9fc4ff', 2, 7), spiral('#ffd0c0', '#f0a8d8', 3, 23), spiral('#ffe9c8', '#ffcf98', 0, 5), spiral('#fff0d8', '#a8e6dc', 2, 91)];
  const disk = (i, s, o) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: MAP[i], transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); m.scale.setScalar(s); return m; };
  // 하늘에 떠 있는 먼 은하 여섯
  const sky = [[.55, .2, -1, 0, 210], [-1, .42, -.5, 1, 170], [1, .1, .3, 3, 190], [-.5, -.22, -1, 2, 120], [.2, .5, 1, 0, 180], [-.9, .05, .8, 3, 130]].map(([x, y, z, i, s], k) => { const m = disk(i, s, .8); m.position.set(x, y, z).setLength(1120); m.lookAt(0, 0, 0); m.rotateX(.5 + k * .17); m.rotateY(k % 2 ? .6 : -.5); far.add(m); return m; });
  // 별자리: 점과 잇는 선
  const LOOP = n => [...Array(n)].map((_, i) => [i, (i + 1) % n]), SIGN = {
    '🐈': ['고양이자리', [[-.7, .9], [-.35, .45], [.35, .45], [.7, .9], [.75, -.2], [0, -.75], [-.75, -.2]], LOOP(7), '지구에도 고양이자리가 있었어. 1799년에 고양이를 좋아한 천문학자 랄랑드가 만들었는데, 지금은 안 써. 여기선 영원히 쓸 거야.'],
    '🐕': ['강아지자리', [[-.35, .6], [.35, .6], [.9, .4], [.85, -.3], [.5, .1], [.35, -.6], [0, -.85], [-.35, -.6], [-.5, .1], [-.85, -.3], [-.9, .4]], LOOP(11), '지구의 큰개자리에는 밤하늘에서 제일 밝은 별, 시리우스가 있어.'],
    '🐅': ['호랑이자리', [[-1.1, .6], [-.8, 0], [-.6, .3], [.35, .35], [.6, .7], [.98, .45], [.8, .1], [.4, 0], [.45, -.7], [-.55, -.7]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 3], [7, 8], [2, 9]], '옛날 동아시아에서는 서쪽 하늘의 별들을 이어서 하얀 호랑이, 백호라고 불렀어.'],
    '🐻': ['곰자리', [[-1, .45], [-.6, .55], [-.25, .35], [.1, .2], [.2, -.3], [.8, -.35], [.85, .25]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], '국자처럼 생겼지? 지구의 북두칠성도 큰곰자리의 엉덩이랑 꼬리야.'],
    '🐋': ['고래자리', [[-1.05, .7], [-.72, .3], [-.35, 0], [.3, .35], [.95, .1], [.8, -.35], [.1, -.45], [-1.2, .2]], [[0, 1], [7, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 2]], '지구의 고래자리에는 밝아졌다 어두워졌다 하는 별, 미라가 있어.'],
    '🕊️': ['새자리', [[0, .9], [0, .3], [0, -.9], [-1, .5], [-.5, .25], [.5, .25], [1, .5]], [[0, 1], [1, 2], [1, 4], [4, 3], [1, 5], [5, 6]], '지구에는 비둘기자리도 있고, 은하수 위를 나는 백조자리도 있어.'],
    '🦋': ['나비자리', [[0, .3], [0, -.35], [.8, .85], [.95, .1], [.6, -.7], [-.8, .85], [-.95, .1], [-.6, -.7]], [[0, 1], [0, 2], [2, 3], [3, 1], [3, 4], [4, 1], [0, 5], [5, 6], [6, 1], [6, 7], [7, 1]], '나비자리는 지구에 없어. 대신 나비처럼 모여 있는 나비성단이 있어.'],
    '🦕': ['공룡자리', [[-1.1, -.15], [-.55, .15], [0, .25], [.4, .1], [.68, .75], [1, .7], [.35, -.65], [-.42, -.65]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 6], [1, 7]], '공룡자리는 지구에 없어. 이 우주에만 있는 별자리야.'] };
  Object.assign(SIGN, {
    '🪼': ['해파리자리', [[-.7, .1], [-.5, .65], [0, .9], [.5, .65], [.7, .1], [-.4, -.85], [0, -.6], [.4, -.85], [0, .1]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 8], [8, 0], [0, 5], [8, 6], [4, 7]], '해파리자리는 지구에 없어. 대신 쌍둥이자리에 해파리성운이 있어.'],
    '🐞': ['무당벌레자리', [[0, .55], [-.6, .3], [-.65, -.35], [0, -.8], [.65, -.35], [.6, .3], [-.3, 1], [.3, 1]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3], [0, 6], [0, 7]], '무당벌레자리는 지구에 없어. 곤충 별자리로는 남쪽 하늘에 파리자리가 있어. 진짜야!'],
    '👾': ['몬스터자리', [[-.7, 1], [-.5, .45], [.5, .45], [.7, 1], [.65, -.3], [.3, -.8], [-.3, -.8], [-.65, -.3], [0, .05]], [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [6, 7], [7, 1]], '가운데 별이 눈이야. 지구에도 외뿔소자리 같은 상상 속 동물 별자리가 있어.'],
    '🦊': ['여우자리', [[-.85, 1], [-.35, .3], [.35, .3], [.85, 1], [.6, -.15], [0, -.8], [-.6, -.15]], LOOP(7), '지구에도 작은여우자리가 있어. 백조자리 바로 옆이야.'],
    '🐇': ['토끼자리', [[-.45, 1], [-.25, .25], [.25, .25], [.45, 1], [.55, -.3], [0, -.75], [-.55, -.3]], [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [6, 1]], '지구의 토끼자리는 오리온자리 발밑에 웅크리고 있어.'],
    '🐙': ['문어자리', [[-.45, .3], [0, .9], [.45, .3], [-1, -.35], [-.45, -.8], [.45, -.8], [1, -.35]], [[0, 1], [1, 2], [2, 0], [0, 3], [0, 4], [2, 5], [2, 6]], '문어자리는 지구에 없어. 이 우주에만 있는 별자리야.'] });
  let born = [];
  function sync(list) { const want = list.map((P, i) => [P, i]).filter(([P]) => P.d.step >= 6 && SIGN[P.d.life]); for (const s of born) if (!want.some(([P]) => P === s.P && P.d.life === s.life)) { signs.remove(s.g); s.dead = true; } born = born.filter(s => !s.dead);
    for (const [P, i] of want) if (!born.some(s => s.P === P)) { const [name, ps, es, say] = SIGN[P.d.life], g = new T.Group(), a = -1.9 + i * .9, K = 105; g.position.set(Math.sin(a), .36 + i % 2 * .14, -Math.cos(a)).setLength(1000); g.lookAt(0, 0, 0); const pos = es.flatMap(([a, b]) => { const A = new T.Vector3(...ps[a], 0).multiplyScalar(K), B = new T.Vector3(...ps[b], 0).multiplyScalar(K), d = B.clone().sub(A).setLength(9); return [...A.add(d), ...B.sub(d)]; });
      const ln = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)), new T.LineBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0, depthWrite: false })), st = ps.map(([x, y], k) => { const m = X.glow(k % 3 ? '#e8f0ff' : '#ffe2b0', 1, 1); m.position.set(x * K, y * K, 0); g.add(m); return m; }); g.add(ln); signs.add(g); born.push({ P, life: P.d.life, g, ln, st, name: `${P.d.n} ${name}`, say, t: 0 }); } return born; }
  // 거대 인력: 멀리 떨어진 곳에 은하 떼를 만들어 두고, 가운데로 흘러가게 한다
  const O = new T.Vector3(0, 9000, 0), END = 1500, pull = new T.Group(); pull.position.copy(O); pull.visible = false; X.scene.add(pull); let run = null; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const flock = [...Array(110)].map((_, i) => { const m = disk(i % 4, 26 + i % 5 * 9, i < 60 ? .7 : .5), a = i * 2.4, k = i < 60; m.userData = k ? { a, r: 45 + i % 13 * 13, z: -i / 60 * (END + 250) + 40, v: .5 + i % 4 * .2 } : { c: new T.Vector3().setFromSphericalCoords(40 + 150 * Math.sqrt((i - 60) / 50), Math.acos(1 - 2 * ((i - 59.5) / 50)), a), a }; m.rotation.set(a, a * 1.7, 0); pull.add(m); return m; });
  const heart = [X.glow('#ffd9a0', 420, .34), X.glow('#ff9fb8', 760, .16)]; heart.forEach(m => { m.position.z = -END - 400; pull.add(m); });
  function start() { run = { t: 0, me: X.me.position.clone(), at: -1 }; pull.visible = true; signs.visible = false; X.trailReset(); flock.forEach(m => { const u = m.userData; u.q = 0; }); }
  function stop() { if (!run) return null; const p = run.me; run = null; pull.visible = false; signs.visible = true; X.trailReset(); return p; }
  const LEN = 15; // 끌려가는 시간
  function ride(dt, t, cp, cl) { const R = run; R.t += dt; const q = Math.min(1, calm ? 1 : R.t / LEN), e = q * q * q * (q * (6 * q - 15) + 10), z = -END * e, sw = (1 - e) * 5; X.me.position.set(Math.sin(t * .6) * sw, Math.cos(t * .5) * sw * .6, z).add(O); X.me.children[0].scale.setScalar(1);
    for (const m of flock) { const u = m.userData; if (u.c) { const c = Math.cos(t * .03), s = Math.sin(t * .03); m.position.set(u.c.x * c - u.c.z * s, u.c.y, u.c.x * s + u.c.z * c - END - 400); } else { u.q = (u.q || 0) + dt * u.v * 6; const zz = Math.max(-END - 300, u.z - u.q), f = 1 - .75 * Math.max(0, -zz / (END + 300)) ** 2; m.position.set(Math.cos(u.a) * u.r * f, Math.sin(u.a) * u.r * .7 * f, zz); } m.rotateZ(dt * .05); }
    const port = X.cam.aspect < 1; cp.copy(X.me.position).add({ x: Math.sin(t * .15) * 1.5, y: 2.1, z: port ? 11 : 8 }); cl.copy(X.me.position).add({ x: 0, y: -.4, z: -12 }); const at = R.t < LEN * .3 ? 0 : R.t < LEN * .68 ? 1 : R.t < LEN + 1 ? 2 : 3, hit = at !== R.at; R.at = at; return { say: hit ? at : -1, done: R.t > LEN + 11 }; }
  function draw(dt, t, show) { far.position.copy(X.cam.position); sky.forEach((m, i) => { m.visible = !run; m.rotateZ(dt * .006 * (i % 2 ? 1 : -1)); }); signs.visible = show && !run; for (const s of born) { if (show && !run) s.t += dt; s.ln.material.opacity = Math.max(0, Math.min(1, (s.t - 1.2) / 2)) * .5; s.st.forEach((m, k) => m.scale.setScalar(Math.max(.01, Math.min(1, s.t * 2 - k * .15)) * (k % 3 ? 34 : 46) * (1 + Math.sin(t * 1.4 + k * 1.9) * .12))); } }
  return { ok: true, sync, draw, start, stop, ride, on: () => !!run, home: () => run && run.me, signs: () => born };
})();
