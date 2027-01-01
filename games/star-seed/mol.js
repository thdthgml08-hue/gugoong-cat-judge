// 분자가 눈앞에서 조립되는 3D 장면. 분자 정보는 atoms.js에 있다.
const Mol = (() => {
  if (!Space.ok) return {};
  const T = THREE, X = Space, scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 100), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; cam.position.z = 13;
  const light = new T.DirectionalLight('#fff6e8', 2.3); light.position.set(-3, 5, 7); scene.add(new T.HemisphereLight('#fff', '#8a86b8', 1.9), light);
  const back = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: X.soft, color: '#0d1730', transparent: true, depthWrite: false })); back.position.z = -4; scene.add(back);
  const g = new T.Group(); scene.add(g); const ball = new T.SphereGeometry(1, 28, 20), rod = new T.CylinderGeometry(1, 1, 1, 12), mat = {}; for (const e in ATOM) mat[e] = new T.MeshPhongMaterial({ color: ATOM[e].c, shininess: 60, specular: '#555' }); const rm = new T.MeshPhongMaterial({ color: '#e6e2f0' });
  let M = null, t = 0, atoms = [], rods = [];
  function show(i) { M = MOL[i]; t = 0; g.clear(); atoms = M.a.map(([e, x, y, z], k) => { const o = new T.Mesh(ball, mat[e]), a = k * 2.4; o.scale.setScalar(ATOM[e].r); o.userData = { to: new T.Vector3(x, y, z), from: new T.Vector3(Math.cos(a) * 6, Math.sin(a) * 4, Math.sin(k) * 3), w: k * 1.1 / M.a.length }; g.add(o); return o; });
    rods = []; for (const [a, b, n] of M.b) for (let k = 0; k < n; k++) { const A = atoms[a].userData.to, B = atoms[b].userData.to, d = B.clone().sub(A), side = new T.Vector3(-d.y, d.x, 0).normalize().multiplyScalar((k - (n - 1) / 2) * .21), o = new T.Mesh(rod, rm); o.position.copy(A).add(B).multiplyScalar(.5).add(side); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); o.userData = { l: d.length(), w: Math.max(atoms[a].userData.w, atoms[b].userData.w) }; g.add(o); rods.push(o); } }
  const LIFE = 8.5;
  function run(dt) { if (!M) return; t += dt; if (t > LIFE) { M = null; return; } const out = Math.max(0, (t - LIFE + .8) / .8), big = Math.max(...M.a.map(a => Math.hypot(a[1], a[2]))) + .6;
    for (const o of atoms) { const u = o.userData, q = calm ? 1 : Math.max(0, Math.min(1, (t - u.w) / .9)), e = 1 - (1 - q) ** 3; o.position.lerpVectors(u.from, u.to, e); o.visible = q > 0; } for (const o of rods) { const q = calm ? 1 : Math.max(0, Math.min(1, (t - o.userData.w - .8) / .35)); o.visible = q > 0; o.scale.set(.085, o.userData.l * q || .001, .085); }
    const w = X.cv.clientWidth, h = X.cv.clientHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); const halfH = 13 * Math.tan(20 * Math.PI / 180), fit = Math.min(halfH * .42, halfH * cam.aspect * .74); g.scale.setScalar(Math.min(1.25, fit / big) * (1 - out)); g.position.y = halfH * (w < h ? .3 : .2) - out * 2; g.rotation.y = calm ? .4 : Math.sin(t * .8) * .75; g.rotation.x = calm ? 0 : Math.sin(t * .6) * .22; back.position.y = g.position.y * 1.3; back.scale.setScalar(fit * 5.4); back.material.opacity = .85 * Math.min(1, t * 2) * (1 - out); }
  function draw() { if (!M) return; X.gl.autoClear = false; X.gl.clearDepth(); X.gl.render(scene, cam); X.gl.autoClear = true; }
  return { show, run, draw, hide: () => M = null, on: () => !!M };
})();
