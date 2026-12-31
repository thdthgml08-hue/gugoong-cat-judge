// 숨은 이야기: 곰인형 아이의 일기 8장과 두 가지 엔딩
const STORY = (() => {
  const pages = [
    ['3월 2일, 비', '오늘 새로운 사람이 왔다.\n\n자꾸 문을 열고 다닌다. 나가고 싶은가 보다.\n그런데 나가는 문을 모르는 것 같다.'],
    ['3월 3일, 비', '303호 이모가 그 사람을 또 쫓아냈다.\n\n아저씨는 무섭게 생겼지만 나쁜 사람이 아니다.\n쫓아내고 나서 맨날 운다.'],
    ['3월 5일, 흐림', '손전등 든 사람을 그렸다.\n\n그 사람은 자기가 걸어 다니는 줄 안다.\n내가 보기에는 침대에 누워서 자고 있는데.'],
    ['3월 6일, 흐림', '그 사람이 내 쪽으로 오면 나는 소리를 지른다.\n\n놀라서 돌아가라고.\n돌아가면 삐, 삐 소리가 다시 빨라진다. 그러면 나는 기분이 좋다.'],
    ['3월 9일, 바람', '천장에 사는 언니가 알려 줬다.\n\n정문은 나가는 문이 아니래.\n더 아래로 내려가는 문이래.'],
    ['3월 10일, 맑음', '오늘은 그 사람 가족이 왔다. 손을 꼭 잡고 울었다.\n\n“제발 일어나.”\n\n그 사람은 못 들었다. 그래서 내가 대신 적어 둔다.'],
    ['3월 13일, 추움', '지하에는 빈 칸이 하나 있다. 그 사람 이름이 붙어 있다.\n\n거울 언니가 밤마다 이름표를 떼어 낸다.\n아침이면 또 붙어 있다.'],
    ['마지막 장', '우리는 이제 못 나가.\n그런데 너는 아직 나갈 수 있어.\n\n쫓아가서 미안해. 무섭게 해서 미안해.\n여기로 오지 마.\n\n이제 눈을 떠.']];
  const $ = id => document.getElementById(id), T = THREE;
  let sc, cam, mon, monC, on = null, t = 0, beepT = 0, i = 0, spike = 9, done, SN;
  const A = [[2, '삐… 삐… 삐…'], [6, '눈이 부시다.'], [10, '새벽 3시 7분이 아니다. 아침이다.'], [14.5, '“눈 떴어요! 선생님, 눈을 떴어요!”'], [19.5, '의자 위에 낡은 곰인형이 하나 앉아 있다.'], [24, '간호사는 주인 없는 인형이라고 했다.'], [28.5, '나는 주인을 안다.'], [32, '고마워. 돌려보내 줘서.']];
  const B = [[1.5, '문을 열었다. 밝은 빛이 보인다.'], [5.5, '그때 누군가 등 뒤에서 나를 세게 밀었다.'], [10, '“아직이야. 못 읽은 이야기가 남았잖아.”'], [15, '삐… 삐…'], [18.5, '03:07:00'], [21.5, '…여기가 어디지?']];
  function build(W) {
    sc = new T.Scene(); sc.background = new T.Color(0xf3e6d2); cam = new T.PerspectiveCamera(58, 1, .05, 30);
    const m = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .9, ...o }), box = (w, h, d, mt, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), mt); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; sc.add(b); return b; };
    const wall = m(0xe6dccb), metal = m(0xb9bec0, { metalness: .5, roughness: .4 });
    box(6, .1, 6, m(0xb99f7c), 0, -.05, 0); box(6, .1, 6, m(0xefe9de), 0, 2.75, 0).castShadow = false; box(.1, 2.8, 6, wall, -2.3, 1.4, 0); box(6, 2.8, .1, wall, 0, 1.4, 2.4); box(6, 2.8, .1, wall, 0, 1.4, -2.6);
    // 창문이 있는 벽
    box(.1, .95, 6, wall, 2.5, .47, 0); box(.1, .55, 6, wall, 2.5, 2.5, 0); box(.1, 1.3, 1.9, wall, 2.5, 1.6, -1.75); box(.1, 1.3, 1.9, wall, 2.5, 1.6, 1.75);
    const sky = TEX.canvasTex(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc4de'); g.addColorStop(.5, '#ffdcae'); g.addColorStop(.75, '#ffb27c'); g.addColorStop(1, '#8d8f8c'); c.fillStyle = g; c.fillRect(0, 0, w, h); const s = c.createRadialGradient(100, 160, 4, 100, 160, 70); s.addColorStop(0, '#fffbe8'); s.addColorStop(.25, 'rgba(255,240,200,.8)'); s.addColorStop(1, 'rgba(255,220,160,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h); c.fillStyle = '#6f7a80'; for (let x = 0; x < 256; x += 22) c.fillRect(x, 205 - (x * 37 % 41), 19, 90); });
    const s = new T.Mesh(new T.PlaneGeometry(3.4, 2.4), new T.MeshBasicMaterial({ map: sky })); s.position.set(3.1, 1.6, 0); s.rotation.y = -Math.PI / 2; sc.add(s);
    const fr = m(0xf7f3ea); box(.07, 1.3, .05, fr, 2.47, 1.6, 0); box(.07, .05, 1.6, fr, 2.47, 1.62, 0); box(.2, .05, 1.8, fr, 2.42, .95, 0);
    [-1, 1].forEach(k => { const g = new T.PlaneGeometry(.62, 1.75, 30, 1), p = g.attributes.position; for (let q = 0; q < p.count; q++) p.setZ(q, Math.sin(p.getX(q) * 48) * .03); g.computeVertexNormals(); const c = new T.Mesh(g, m(0xf6efe2, { side: 2, transparent: true, opacity: .93 })); c.position.set(2.36, 1.55, k * .95); c.rotation.y = -Math.PI / 2; sc.add(c); });
    // 침대와 이불, 기계
    box(1, .16, 2.1, m(0xf4f1ea), 0, .55, .1); const bl = new T.Mesh(new T.SphereGeometry(1, 40, 20, 0, 6.29, 0, 1.57), m(0xa9c3cc)); bl.scale.set(.54, .24, .95); bl.position.set(0, .62, -.35); bl.receiveShadow = true; sc.add(bl);
    [-1, 1].forEach(k => { box(.03, .03, 1.1, metal, k * .55, .86, -.3); [-.8, -.3, .2].forEach(z => box(.02, .28, .02, metal, k * .55, .73, z)); }); box(1.1, .5, .04, m(0xd8cdb8), 0, .72, -1.02);
    box(.025, 1.9, .025, metal, -.95, .95, -.5); box(.3, .02, .02, metal, -.95, 1.9, -.5); const bag = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshStandardMaterial({ color: 0xe8f4f6, transparent: true, opacity: .6, roughness: .1 })); bag.scale.set(.075, .13, .03); bag.position.set(-.84, 1.73, -.5); sc.add(bag);
    monC = document.createElement('canvas'); monC.width = 256; monC.height = 160; mon = new T.CanvasTexture(monC); mon.colorSpace = T.SRGBColorSpace; const mb = box(.5, .36, .12, m(0xd9d8d2), -1.15, 1.35, -1.35); mb.rotation.y = .6; const ms = new T.Mesh(new T.PlaneGeometry(.43, .28), new T.MeshBasicMaterial({ map: mon })); ms.position.z = .062; mb.add(ms); box(.45, 1.15, .4, m(0xc7c3b8), -1.15, .58, -1.4);
    // 의자 위의 곰인형
    const wd = m(0xa87a4c); box(.46, .05, .44, wd, 1.45, .62, -.13); box(.05, .6, .44, wd, 1.67, .92, -.13); [[1.26, .06], [1.64, .06], [1.26, -.32], [1.64, -.32]].forEach(([x, z]) => box(.04, .62, .04, wd, x, .31, z));
    const b = W.bear(0xa87646), bb = new T.Box3().setFromObject(b), k = .46 / (bb.max.y - bb.min.y); b.scale.setScalar(k); b.position.set(1.43, .645 - bb.min.y * k, -.13); b.rotation.y = -1.03; sc.add(b);
    sc.add(new T.HemisphereLight(0xfffaf0, 0xe0d2bd, 2.7)); const sun = new T.DirectionalLight(0xffd9a8, 2.6); sun.position.set(5, 3.1, 1.2); sun.target.position.set(0, .5, -.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 12 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sc.add(sun, sun.target);
  }
  const wave = u => u > 0 && u < .3 ? (u < .05 ? -u * 3 : u < .1 ? -.15 + (u - .05) * 23 : u < .15 ? 1 - (u - .1) * 27 : u < .2 ? -.35 + (u - .15) * 7 : Math.sin((u - .2) * 31) * .16) : 0;
  const hist = new Float32Array(160);
  function line(c, w, h, col) { c.strokeStyle = col; c.lineWidth = Math.max(2, h / 60); c.lineJoin = 'round'; c.beginPath(); hist.forEach((v, q) => c.lineTo(q / 159 * w, h * (.55 - v * .33))); c.stroke(); }
  function start(W, snd, good, missing, cb) { if (good && !sc) build(W); on = good ? 'A' : 'B'; t = beepT = i = 0; spike = 9; done = cb; SN = snd; hist.fill(0); $('end').hidden = false; $('end').className = on; $('endT').style.opacity = 0; $('endBtn').hidden = true; $('endX').textContent = good ? '진짜 엔딩: 아침' : '엔딩: 다시, 3시 7분'; $('endM').textContent = good ? '일기 8장을 모두 읽었다.' : missing; $('endFin').hidden = true; $('endE').hidden = false; }
  function stop() { if (!on) return; on = null; $('end').hidden = true; done(); }
  function tick(dt) {
    if (!on) return; t += dt; beepT -= dt; spike += dt; if (beepT < 0) { beepT = on === 'A' ? (t < 5 ? 1.5 : .95) : t < 10 ? 2.4 : 1.7; spike = 0; SN.beep(.09, on === 'A' ? 1 : .85); }
    hist.copyWithin(0, 1); hist[159] = wave(spike);
    const L = on === 'A' ? A : B; if (i < L.length && t > L[i][0]) { $('endT').textContent = L[i][1]; i++; } const a = i ? t - L[i - 1][0] : 0, nx = i < L.length ? L[i][0] - t : 9; $('endT').style.opacity = i ? Math.max(0, Math.min(1, a * 1.4, nx * 1.8)) : 0;
    const e = $('endE'), c = e.getContext('2d'); c.clearRect(0, 0, 640, 200); line(c, 640, 200, '#5fe39a'); e.style.opacity = on === 'A' ? Math.max(0, Math.min(1, t, (5.6 - t) * 2)) : .75;
    if (on === 'A') { const o = x => Math.max(0, Math.min(1, x)), s = x => x * x * (3 - 2 * x), blink = Math.max(o(1 - Math.abs(t - 8.6) * 4), o(1 - Math.abs(t - 12.9) * 5)), op = s(o((t - 5.4) / 2.6)) * (1 - blink * .95); $('lidA').style.height = $('lidB').style.height = (1 - op) * 51 + '%'; $('end').style.setProperty('--blur', (1 - o((t - 6) / 5)) * 7 + 'px');
      const q = s(o((t - 15.5) / 4.5)), P = innerWidth < innerHeight; cam.position.set(-.05 + q * .08, 1.02 + q * .16, .72); const f = (P ? new T.Vector3(-.92, 1.62, -1.2) : new T.Vector3(-.35, 2.2, -1.5)).lerp(P ? new T.Vector3(1.6, 1.16, 0) : new T.Vector3(1.5, 1.02, -.16), q); f.y += Math.sin(t * .9) * .008; cam.lookAt(f); cam.aspect = innerWidth / innerHeight; cam.fov = P ? 74 - q * 6 : 56 - q * 8; cam.updateProjectionMatrix();
      const mc = monC.getContext('2d'); mc.fillStyle = '#06140f'; mc.fillRect(0, 0, 256, 160); line(mc, 256, 130, '#63f0a4'); mc.fillStyle = '#ffd97a'; mc.font = '700 26px sans-serif'; mc.fillText('07:03', 12, 150); mon.needsUpdate = true; }
    if (t > (on === 'A' ? 36 : 25) && $('endFin').hidden) { $('endFin').hidden = false; $('endBtn').hidden = false; $('endT').style.opacity = 0; i = 0; t = 1e3; }
  }
  const draw = r => { if (on !== 'A') return false; const k = Math.max(2, Math.min(3, devicePixelRatio || 1)); if (r.getPixelRatio() !== k) { r.setPixelRatio(k); r.setSize(innerWidth, innerHeight, false); } r.setRenderTarget(null); r.render(sc, cam); return true; };
  $('endBtn').addEventListener('click', stop);
  return { pages, start, tick, draw, stop, get on() { return on; }, set t(v) { t = v; }, get t() { return t; } };
})();
