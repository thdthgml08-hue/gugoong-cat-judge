// 게임 진행: 화면, 조작, 규칙
(() => {
  const $ = id => document.getElementById(id), V3 = THREE.Vector3;
  const isTouch = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('lead').textContent = '이 기기에서는 3D 화면(WebGL)을 켤 수 없어. 다른 브라우저로 열어 줘.'; $('modes').hidden = true; return; }
  if ('useLegacyLights' in renderer) renderer.useLegacyLights = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010202); scene.fog = new THREE.FogExp2(0x030607, .045);
  const cam = new THREE.PerspectiveCamera(72, 1, .04, 60); cam.rotation.order = 'YXZ'; scene.add(cam);
  const W = buildWorld(scene), ghosts = [buildGhost(scene, W), buildGhost(scene, W)];
  // ghost: 지금 가장 위험한 귀신. 매운맛에서는 둘이 함께 다닌다
  let ghost = ghosts[0]; const hearAll = (x, z, r) => ghosts.forEach(g => g.hear(x, z, r)), lureAll = (x, z, r) => ghosts.forEach(g => g.lure(x, z, r));
  const benchSecond = () => { ghost = ghosts[0]; const g = ghosts[1]; g.unseal(); g.state = 'off'; g.root.visible = false; };
  const spawnSecond = min => { if (hard && ghosts[1].state === 'off') ghosts[1].spawnFar(P, min); };
  const hemi = new THREE.HemisphereLight(0x6f8a9a, 0x1c2420, .2); scene.add(hemi);
  // 손전등
  const torch = new THREE.SpotLight(0xffeccb, 0, 30, .68, .5, 1.35); torch.map = TEX.cookie; torch.castShadow = true; torch.shadow.mapSize.set(isTouch ? 512 : 1024, isTouch ? 512 : 1024); torch.shadow.camera.near = .12; torch.shadow.camera.far = 22; torch.shadow.bias = -.0012; torch.shadow.normalBias = .02; scene.add(torch, torch.target);
  const bounce = new THREE.PointLight(0xffe6c4, 0, 7, 1.8); scene.add(bounce);
  const faceL = new THREE.PointLight(0xdfe8ff, 0, 3, 2); scene.add(faceL);
  const pool = Array.from({ length: 3 }, () => { const l = new THREE.SpotLight(0xcfe6d8, 0, 6, .95, .8, 1.4); scene.add(l, l.target); return l; });
  const exitGlow = new THREE.PointLight(0x2fe07f, 1.1, 6, 1.6); exitGlow.position.set(17, 2.3, 25); scene.add(exitGlow);
  // 먼지
  const dn = 260, dp = new Float32Array(dn * 3).map(() => Math.random() * 6 - 3), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: TEX.canvasTex(32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }), size: .014, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffeed0 })); dust.frustumCulled = false; scene.add(dust);

  // ---------- 캠코더 화면 효과 ----------
  const opt = { type: THREE.HalfFloatType, samples: isTouch ? 2 : 4 }, rt = new THREE.WebGLRenderTarget(4, 4, opt), ba = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), bb = ba.clone();
  const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, k: { value: 0 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;uniform vec2 d;uniform float k;varying vec2 v;void main(){vec3 c=vec3(0.);float s=0.;for(int i=-6;i<=6;i++){float f=float(i),w=exp(-f*f/14.);vec3 a=min(texture2D(t,v+d*f).rgb,vec3(6.));a=mix(a,max(a-.35,0.),k);c+=a*w;s+=w;}gl_FragColor=vec4(c/s,1.);}', depthTest: false, depthWrite: false });
  const post = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, b: { value: ba.texture }, time: { value: 0 }, asp: { value: 1 }, glitch: { value: 0 }, res: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `
    uniform sampler2D t,b;uniform float time,asp,glitch;uniform vec2 res;varying vec2 v;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 p=v-.5;float r2=dot(p*vec2(min(asp,1.6),1.),p*vec2(min(asp,1.6),1.));vec2 u=.5+p*(.93+.13*r2);
      float ln=floor(v.y*42.);float g=step(1.-glitch*.5,h(vec2(ln,floor(time*18.))));u.x+=g*(h(vec2(ln,floor(time*30.)))-.5)*.12*glitch;
      vec2 ca=p*(.0035+.009*r2+glitch*.012);vec3 c=vec3(texture2D(t,u+ca).r,texture2D(t,u).g,texture2D(t,u-ca).b);
      c+=texture2D(b,u).rgb*.55;c*=1.5;c=aces(c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.82);c*=mix(vec3(.86,1.,.97),vec3(1.04,1.,.93),smoothstep(0.,.55,l));
      c=pow(c,vec3(1./2.2));float n=h(floor(v*res*.75)+fract(time*7.13)*91.)-.5;c+=n*mix(.07,.03,l)*(1.+glitch*2.);
      c*=1.-smoothstep(.16,.72,r2)*.72;c*=.985+.015*sin(v.y*res.y*1.4);gl_FragColor=vec4(c,1.);}` });
  let pr = Math.min(devicePixelRatio || 1, isTouch ? 1.4 : 1.5);
  function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); const a = Math.max(2, w * pr | 0), b = Math.max(2, h * pr | 0); rt.setSize(a, b); ba.setSize(a >> 2, b >> 2); bb.setSize(a >> 2, b >> 2); cam.aspect = w / h; post.uniforms.asp.value = cam.aspect; post.uniforms.res.value.set(a, b); }
  addEventListener('resize', resize); resize();
  function draw() { renderer.setRenderTarget(rt); renderer.render(scene, cam); const q = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); }; blur.uniforms.t.value = rt.texture; blur.uniforms.k.value = 1; blur.uniforms.d.value.set(1.6 / ba.width, 0); q(blur, bb); blur.uniforms.t.value = bb.texture; blur.uniforms.k.value = 0; blur.uniforms.d.value.set(0, 1.6 / ba.height); q(blur, ba); q(post, null); }

  // ---------- 상태 ----------
  const store = { get: k => { try { return localStorage.getItem('simya-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('simya-' + k, v); } catch (e) {} } };
  const P = { x: 4, z: 3.6, eye: 1.62, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, crouch: false, light: true, batt: 1, stam: 1, tired: false, breathS: 1, breath: false, hide: null, sawHide: false };
  let mode = 'menu', hard = false, keys = 0, items = [], time = 0, clock = 0, target = null, unlock = 0, ev = {}, sayT = 0, shake = 0, glitch = 0, dead = 0, wonT = 0, flash = 0, nextFlash = 14, black = 0, amb = 20, voice = 4, heart = 0, sens = +(store.get('sens') || 1), set = { vol: +(store.get('vol') || 1), vib: store.get('vib') !== '0', soft: store.get('soft') === '1', floor: Math.max(0, Math.min(2, +(store.get('floor') || 0) | 0)) }, saveT = 0, chairMove = 0;
  const say = (t, s = 3.6) => { $('say').textContent = t; $('say').style.opacity = 1; sayT = s; };
  const buzz = p => { try { set.vib && navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const rnd = n => Math.random() * n;
  const keySvg = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="9" cy="16" r="5.5"/><path d="M14.5 16H29v5M23.5 16v4"/></svg>';
  function hud() { $('keys').innerHTML = [0, 1, 2].map(i => keySvg.replace('<svg', `<svg class="${i < keys ? 'on' : ''}"`)).join(''); }
  // 층: 3층에서 시작해 아래로 내려간다. pair 의 앞은 순한맛 귀신, 매운맛은 둘 다
  const FL = [
    { name: '3층 입원병동', short: '3층', pair: [0, 1], start: [4.3, 3.6, Math.PI * .85], hi: '…여기가 어디지? 침대 옆에 쪽지가 있다.', key: '첫 번째 열쇠. …방금 복도에서 무슨 소리가 났다.', d: '303호. 침대가… 아직 따뜻하다.', fog: 0x030607 },
    { name: '2층 소아병동', short: '2층', pair: [2, 0], start: [9.2, 22.4, 0], hi: '계단에서 정신을 잃었다. 소아병동이다. …누가 웃었다.', key: '첫 번째 열쇠. …아이 웃음소리가 난다.', d: '203호. 침대 위에 곰인형 자국만 남아 있다.', fog: 0x0a0605 },
    { name: '1층 응급실', short: '1층', pair: [1, 2], start: [32.6, 15.6, 0], hi: '1층이다. 정문만 나가면 된다. 천장에서 긁는 소리가 난다.', key: '첫 번째 열쇠. …머리 위에서 뭔가 지나갔다.', d: '응급 3실. 환자들이 전부 천장을 보고 있었던 것 같다.', fog: 0x020508 }];
  const JOIN = false; // 챕터를 하나로 합칠 때 true: 탈출하면 다음 층으로 이어진다
  let stage = 0, clock0 = 0, full = false, stare = 0, stareCd = 0, dizzy = 0;
  // 이어하기 저장: 이 기기 안에만 남는다
  function snap() { return JSON.stringify({ v: 1, stage, clock0, full, hard, kind: ghost.kind, keys, clock, ev, inv, p: [P.x, P.z, P.yaw, P.batt], items: items.map(i => [i.type, i.room, i.pos.x, i.pos.y, i.pos.z]) }); }
  function save(slot) { if (mode !== 'play' && mode !== 'pause') return; if (P.hide || ghosts.some(g => g.state === 'chase')) return; store.set(slot || 'save', snap()); }
  function loadSave() { try { const s = JSON.parse(store.get('save') || 'null'); return s && s.v === 1 && Array.isArray(s.items) ? s : null; } catch (e) { return null; } }
  const KIND = { key: ['keyMesh', '열쇠 줍기'], batt: ['battMesh', '건전지 줍기'], seal: ['sealMesh', '부적 줍기'], bell: ['bellMesh', '자명종 줍기'] };
  function restore(s) { begin(s.hard, s); }
  function begin(h, sv, st = set.floor, carry) {
    stage = sv ? sv.stage || 0 : st; full = sv ? !!sv.full : carry ? carry.full : st === 0; stare = stareCd = dizzy = 0; W.setFloor(stage); scene.fog.color.setHex(FL[stage].fog); $('floorT').textContent = FL[stage].short; set.floor = stage; store.set('floor', stage); floorUi();
    hard = h; keys = 0; time = 0; clock = 0; unlock = 0; ev = {}; dead = wonT = 0; black = 0; flash = 0; glitch = .8; chairMove = 0; amb = 22; items.forEach(i => { scene.remove(i.m); W.acts.splice(W.acts.indexOf(i), 1); }); items = [];
    Object.assign(P, { x: FL[stage].start[0], z: FL[stage].start[1], yaw: FL[stage].start[2], pitch: 0, vx: 0, vz: 0, crouch: false, light: true, batt: 1, stam: 1, tired: false, breathS: 1, breath: false, hide: null, eye: .5 });
    W.doors.forEach(d => { d.want = 0; d.open = 0; }); W.locks.forEach(l => l.visible = true); W.chairG.position.set(16.5, 0, 8.3); benchSecond(); ghost.unseal(); inv = { seal: h ? 0 : 1, bell: 0 }; clocks.forEach(c => scene.remove(c.m)); clocks = []; ghost.state = 'off'; ghost.root.visible = false; ghost.scream.visible = false; ghost.root.rotation.set(0, 0, 0); ghost.root.scale.setScalar(1); faceL.intensity = 0; faceL.position.set(0, -5, 0);
    // 열쇠: 위층쪽·가운데·아래쪽에서 하나씩
    ghosts[1].setKind(FL[stage].pair[1]); ghosts[0].setKind(!hard && sv && sv.stage === undefined ? sv.kind : FL[stage].pair[0]); saveT = 0; clock0 = sv ? sv.clock0 || 0 : 0; if (carry) { clock = clock0 = carry.clock; inv = carry.inv; P.batt = Math.max(.6, carry.batt); } else if (!sv) { store.set('save', ''); store.set('check', ''); store.set('plays', 1 + +(store.get('plays') || 0)); }
    if (sv) for (const [type, room, x, y, z] of sv.items) { if (!KIND[type]) continue; const m = W[KIND[type][0]](), pos = new V3(x, y, z); m.position.copy(pos); m.rotation.y = rnd(6); scene.add(m); const it = { type, label: KIND[type][1], pos, m, room }; items.push(it); W.acts.push(it); }
    else {
    const used = new Set(), putIn = (list, mesh, o) => { const c = list.filter(r => W.spots[r] && !used.has(r)), r = c[rnd(c.length) | 0]; used.add(r); const s = W.spots[r], p = s[rnd(s.length) | 0], m = mesh(); m.position.copy(p); m.rotation.y = rnd(6); scene.add(m); const it = Object.assign({ pos: p.clone(), m, room: r }, o); items.push(it); W.acts.push(it); };
    for (const g of [['B', 'D', 'E', 'F', 'G'], ['H', 'I', 'J', 'K', 'L'], ['M', 'N', 'P', 'Q']]) putIn(g, W.keyMesh, { type: 'key', label: '열쇠 줍기' });
    for (const g of [['B', 'D', 'E', 'F', 'G'], ['H', 'I', 'J', 'K', 'L'], ['M', 'N', 'P', 'Q'], Object.keys(W.spots)]) putIn(g, W.battMesh, { type: 'batt', label: '건전지 줍기' });
    for (let i = 0; i < 3; i++) { putIn(Object.keys(W.spots), W.sealMesh, { type: 'seal', label: '부적 줍기' }); putIn(Object.keys(W.spots), W.bellMesh, { type: 'bell', label: '자명종 줍기' }); }
    }
    if (sv) { keys = sv.keys; clock = sv.clock; ev = sv.ev; if (ev.first === 1) ev.first = 2; inv = sv.inv; Object.assign(P, { x: sv.p[0], z: sv.p[1], yaw: sv.p[2], batt: sv.p[3], eye: 1.62 }); if (keys) { ghost.spawnFar(P, 14); spawnSecond(14); } store.set('save', JSON.stringify(sv)); }
    invUi();
    hud(); $('menu').hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch; $('fade').style.opacity = 1; $('say').style.opacity = 0; mode = 'play'; SND.start(); lock();
    setTimeout(() => mode === 'play' && say(sv ? `${FL[stage].name}, 이어서 시작. 열쇠 ${keys}개.` : FL[stage].hi, 5), 1500);
    { const i = $('intro'); i.hidden = true; if (stage === 1 && !sv) { void i.offsetWidth; i.hidden = false; } }
    if (carry) { save('check'); save(); }
  }
  function floorUi() { document.querySelectorAll('#kinds button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.floor === set.floor)); $('floorHint').textContent = FL[set.floor].name + '. ' + ['303호 환자가 나와. 발소리와 불빛을 조심해.', '곰인형 아이가 나와. 귀엽다고 오래 쳐다보면 안 돼.', '거미귀신이 나와. 천장을 기어 다니고 귀가 밝아.'][set.floor]; }
  // ---------- 부적·자명종 ----------
  let inv = { seal: 0, bell: 0 }, clocks = [];
  function invUi() { $('inv').innerHTML = isTouch ? '' : `<span class="${inv.seal ? 'has' : ''}"><kbd>1</kbd>부적 ${inv.seal}</span><span class="${inv.bell ? 'has' : ''}"><kbd>2</kbd>자명종 ${inv.bell}</span>`; $('bSeal').textContent = '부적 ' + inv.seal; $('bBell').textContent = '자명종 ' + inv.bell; $('bSeal').classList.toggle('none', !inv.seal); $('bBell').classList.toggle('none', !inv.bell); }
  function useSeal() { if (mode !== 'play' || P.hide) return; if (!inv.seal) return say('부적이 없다. 방 안을 찾아보자.', 2); const seen = ghosts.map(g => { const dx = g.pos.x - P.x, dz = g.pos.z - P.z, d = Math.hypot(dx, dz), f = (-Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz) / (d || 1); return { g, d, ok: g.state !== 'off' && d <= 6.5 && f >= .6 && W.los(P.x, P.z, g.pos.x, g.pos.z) }; }).filter(o => o.ok).sort((a, b) => a.d - b.d), hit = seen.find(o => !(o.g.sealed > 0)); if (seen.length && !hit) return say('이미 봉인되어 있다.', 1.5); if (!hit) return say('귀신을 똑바로 보고, 가까이서 써야 한다.', 2); inv.seal--; invUi(); hit.g.seal(30); SND.seal(); SND.tense(0); glitch = 1; flash = .8; say(hard ? '봉인했다! 30초. 하나가 더 있다.' : '봉인했다! 30초 동안 움직이지 못한다.', 3.5); }
  function useBell() { if (mode !== 'play' || P.hide) return; if (!inv.bell) return say('자명종이 없다. 방 안을 찾아보자.', 2); inv.bell--; invUi(); const m = W.bellMesh(), q = { x: P.x - Math.sin(P.yaw) * .45, z: P.z - Math.cos(P.yaw) * .45 }; W.collide(q, .1); m.position.set(q.x, .005, q.z); m.rotation.y = P.yaw; scene.add(m); clocks.push({ x: q.x, z: q.z, m, t: -4, n: 0 }); SND.click(); say('자명종을 놓았다. 4초 뒤에 울린다. 숨어!', 3); }
  function clocksTick(dt) { for (const c of clocks) { if (c.t > 12) continue; const a = Math.floor(c.t); c.t += dt; if (Math.floor(c.t) === a) { if (c.t > 0) c.m.rotation.z = Math.sin(time * 70) * .09; continue; } if (c.t < 0) SND.tick({ x: c.x, z: c.z }); else if (c.t < 12) { SND.alarm({ x: c.x, z: c.z }); lureAll(c.x, c.z, 40); } if (c.t >= 12) c.m.rotation.z = 0; } }
  function lock() { if (isTouch) return; try { const r = $('view').requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
  const unlockPtr = () => { try { document.pointerLockElement && document.exitPointerLock(); } catch (e) {} };
  function menu(title, lead, resume) { $('menu').querySelector('h1').textContent = title; $('lead').textContent = lead; $('resume').hidden = !resume; $('menu').hidden = false; if (!resume) { benchSecond(); if (mode === 'over') { ghosts[0].unseal(); ghosts[0].state = 'off'; ghosts[0].setKind(FL[set.floor].pair[0]); W.setFloor(set.floor); } } $('hud').hidden = true; $('touch').hidden = true; $('mapBox').hidden = true; $('slats').hidden = true; best(); const c = !resume && loadSave(); $('cont').hidden = !c; if (c) $('cont').textContent = `이어하기 (챕터 ${(c.stage || 0) + 1}, ${c.hard ? '매운맛' : '순한맛'}, 열쇠 ${c.keys}개)`; unlockPtr(); }
  function best() { const f = m => { const v = +store.get('ch' + m); return v ? `${v / 60 | 0}분 ${String(v % 60).padStart(2, '0')}초` : null; }, n = +(store.get('plays') || 0), w = +(store.get('wins') || 0); $('best').textContent = n ? `${n}번 도전해서 ${w}번 탈출` : '아직 기록이 없어'; [0, 1, 2].flatMap(c => [[c + '0', `챕터 ${c + 1}, 순한맛`], [c + '1', `챕터 ${c + 1}, 매운맛`]]).forEach(([k, t], i) => { const r = $('recs').rows[i] || $('recs').insertRow(); if (!r.cells.length) { r.insertCell(); r.insertCell(); } r.cells[0].textContent = t; r.cells[1].textContent = f(k) || '없음'; }); }
  function pause() { if (mode !== 'play') return; save(); mode = 'pause'; clearInput(); SND.stop(); menu('잠깐 멈춤', '귀신도 기다려 주고 있어.', true); }
  function resume() { mode = 'play'; $('menu').hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch; $('slats').hidden = !P.hide; SND.start(); lock(); }

  // ---------- 상호작용 ----------
  const roomOf = (x, z) => W.at(Math.floor(x), Math.floor(z));
  function findTarget() {
    if (P.hide) return { type: 'out', label: '나가기' };
    const f = new V3(0, 0, -1).applyQuaternion(cam.quaternion); let b = null, bs = 0;
    for (const a of W.acts) { const dx = a.pos.x - cam.position.x, dy = a.pos.y - cam.position.y, dz = a.pos.z - cam.position.z, d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz); if (flat > (a.type === 'exit' ? 2.2 : 1.85)) continue; const small = a.type !== 'door' && a.type !== 'exit' && a.type !== 'hide', dot = (dx * f.x + dy * f.y + dz * f.z) / d; if (dot < (small ? .8 : .7) && !(flat < .7 && small && dot > .5)) continue; if (a.type !== 'door' && a.type !== 'exit' && !W.los(cam.position.x, cam.position.z, a.pos.x, a.pos.z, a.type === 'hide' ? W.solids.find(s => s.h > 1.9 && !s.wall && a.pos.x > s.x0 && a.pos.x < s.x1 && a.pos.z > s.z0 && a.pos.z < s.z1) : W.solids.find(s => s.h > 1.7 && !s.wall && a.pos.x > s.x0 && a.pos.x < s.x1 && a.pos.z > s.z0 && a.pos.z < s.z1))) continue; const sc = dot * 2 - flat * .3 + (a.type === 'key' ? 1 : a.m ? .9 : small ? .5 : 0); if (!b || sc > bs) { b = a; bs = sc; } }
    return b;
  }
  const labelOf = a => !a ? '' : a.type === 'door' ? (a.want ? '문 닫기' : '문 열기') : a.type === 'exit' ? (keys < 3 ? `자물쇠 3개 (열쇠 ${keys}개)` : '누르고 있기: 자물쇠 풀기') : a.label;
  function use() {
    const a = target; if (mode !== 'play' || !a) return;
    if (a.type === 'door') { const s = a.solid; if (a.want && P.x > s.x0 - .35 && P.x < s.x1 + .35 && P.z > s.z0 - .35 && P.z < s.z1 + .35) return say('문 앞을 비켜야 닫힌다.', 2); a.want = a.want ? 0 : 1; SND.door(a.pos); hearAll(a.pos.x, a.pos.z, P.crouch ? 3 : 6); }
    else if (a.m) { scene.remove(a.m); W.acts.splice(W.acts.indexOf(a), 1); items.splice(items.indexOf(a), 1); SND.pick(); if (a.type === 'seal') { inv.seal++; invUi(); say(isTouch ? '부적을 주웠다. 귀신을 보고 [부적]을 누르면 30초 봉인.' : '부적을 주웠다. 귀신을 보고 1번을 누르면 30초 봉인.', 4); } else if (a.type === 'bell') { inv.bell++; invUi(); say(isTouch ? '자명종을 주웠다. [자명종]을 눌러 놓으면 귀신이 소리로 간다.' : '자명종을 주웠다. 2번을 눌러 놓으면 귀신이 소리로 간다.', 4); } else if (a.type === 'batt') { P.batt = Math.min(1, P.batt + .55); say('건전지를 갈아 끼웠다.'); } else gotKey(); }
    else if (a.type === 'note') { mode = 'note'; clearInput(); $('note').querySelector('h2').textContent = a.title; $('note').querySelector('p').textContent = a.body; $('note').hidden = false; SND.paper(); unlockPtr(); }
    else if (a.type === 'hide') { P.sawHide = ghosts.filter(g => g.state === 'chase' && !(g.sealed > 0) && g.sees && g.dist < (hard ? 6 : 1.8)); P.hide = a; P.yaw = a.yaw; P.pitch = 0; P.light = false; SND.locker(); $('slats').className = a.kind === 'bed' ? 'bed' : ''; $('slats').hidden = false; $('touch').classList.add('hiding'); if (!ev.hid) { ev.hid = 1; say(isTouch ? '발소리가 가까워지면 [숨 참기]를 누르고 있어.' : '발소리가 가까워지면 스페이스를 눌러 숨을 참아.', 5); } }
    else if (a.type === 'out') leave();
    else if (a.type === 'exit' && keys < 3) { SND.chain(); say(`쇠사슬에 자물쇠가 세 개. 열쇠가 ${3 - keys}개 더 필요하다.`); hearAll(P.x, P.z, 7); }
  }
  function leave() { const h = P.hide; if (!h) return; P.x = h.out.x; P.z = h.out.z; P.hide = null; P.breath = false; P.crouch = h.kind === 'bed'; $('slats').hidden = true; $('touch').classList.remove('hiding'); SND.locker(); }
  function closeNote() { $('note').hidden = true; if (mode === 'note') { mode = 'play'; lock(); } }
  function gotKey() { keys++; hud(); say(['', FL[stage].key, '두 번째 열쇠. 불이, 꺼지고 있다.', stage < 2 ? '마지막 열쇠! 초록 불이 켜진 비상구로 가자.' : '마지막 열쇠! 정문으로 가자.'][keys], 4.5);
    if (keys === 1) { if (ghosts[0].state === 'off') ghosts[0].spawnFar(P, 13); if (hard) { ghosts[1].unseal(); spawnSecond(13); } setTimeout(() => SND.phone(new V3(10.4, 1, 13)), 1200); }
    if (keys === 2) { black = 7; W.doors.forEach(d => { if (d.want && Math.hypot(d.pos.x - P.x, d.pos.z - P.z) > 1.2) d.want = 0; }); SND.door({ x: P.x + 4, z: P.z + 3 }, true); hearAll(P.x, P.z, 40); }
    if (keys === 3) { SND.sting(); glitch = 1; hearAll(P.x, P.z, 60); } save('check'); save(); }
  function caught() { if (mode !== 'play') return; if (P.hide) { P.x = P.hide.out.x; P.z = P.hide.out.z; P.yaw = P.hide.yaw; } cam.position.set(P.x, Math.max(1.3, P.hide ? 0 : P.eye), P.z); mode = 'dead'; ghosts.forEach(g => { if (g !== ghost) { g.state = 'off'; g.root.visible = false; } }); dead = 0; SND.scream(set.soft ? .3 : 1); SND.tense(0); $('slats').hidden = true; P.hide = null; $('touch').classList.remove('hiding'); $('touch').hidden = true; $('mapBox').hidden = true; glitch = set.soft ? 0 : 1; $('prompt').textContent = ''; buzz(set.soft ? 80 : [200, 60, 500]); store.set('save', hard ? '' : store.get('check') || ''); }
  function win() { mode = 'won'; wonT = 0; SND.tense(0); SND.door({ x: 17, z: 26 }, false); if (JOIN && stage < 2) return say(`${FL[stage].short} 탈출! 계단을 내려간다.`, 4);
    store.set('save', ''); store.set('wins', 1 + +(store.get('wins') || 0)); const t = Math.round(clock), k = 'ch' + stage + (hard ? 1 : 0), o = +store.get(k); if (!o || t < o) store.set(k, t); }

  // ---------- 입력 ----------
  const K = {}, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }; let holdUse = false, holdBreath = false;
  function clearInput() { for (const k in K) K[k] = 0; stick.id = look.id = null; stick.x = stick.y = 0; holdUse = holdBreath = false; stickUi(); }
  const turn = (dx, dy, k) => { P.yaw -= dx * k * sens; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k * sens)); if (P.hide) { const d = Math.atan2(Math.sin(P.yaw - P.hide.yaw), Math.cos(P.yaw - P.hide.yaw)); P.yaw = P.hide.yaw + Math.max(-.9, Math.min(.9, d)); P.pitch = Math.max(-.4, Math.min(.4, P.pitch)); } };
  const toggleLight = () => { if (P.hide) return; if (P.batt <= 0) return say('건전지가 다 됐다.', 2); P.light = !P.light; SND.click(); };
  const toggleMap = v => { if (mode !== 'play') return; $('mapBox').hidden = v === undefined ? !$('mapBox').hidden : !v; };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (mode === 'note' && !e.repeat && ['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); return closeNote(); } if (mode !== 'play') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); K[e.code] = 1; if (e.repeat) return; if (e.code === 'KeyE') { holdUse = true; use(); } if (e.code === 'KeyF') toggleLight(); if (e.code === 'Digit1') useSeal(); if (e.code === 'Digit2') useBell(); if (e.code === 'KeyC') P.crouch = !P.crouch; if (e.code === 'KeyM' || e.code === 'Tab') toggleMap(); if (e.code === 'Escape' || e.code === 'KeyP') pause(); });
  addEventListener('keyup', e => { K[e.code] = 0; if (e.code === 'KeyE') holdUse = false; });
  addEventListener('blur', pause); document.addEventListener('visibilitychange', () => document.hidden && pause());
  let hadLock = false; document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) hadLock = true; else if (hadLock) { hadLock = false; if (mode === 'play') pause(); } });
  document.addEventListener('mousemove', e => { if (mode === 'play' && document.pointerLockElement) turn(Math.max(-150, Math.min(150, e.movementX)), Math.max(-150, Math.min(150, e.movementY)), .0021); });
  const view = $('view'); view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('pointerdown', e => { if (mode !== 'play') return; if (e.pointerType === 'mouse') { if (document.pointerLockElement) { if (e.button === 0) { holdUse = true; use(); } if (e.button === 2) toggleLight(); return; } lock(); }
    try { view.setPointerCapture(e.pointerId); } catch (_) {} if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stickUi(); } else if (look.id === null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; } });
  view.addEventListener('pointermove', e => { if (mode !== 'play') return; if (e.pointerId === stick.id) { let x = (e.clientX - stick.ox) / 58, y = (e.clientY - stick.oy) / 58; const l = Math.hypot(x, y); if (l > 1.12) { x *= 1.12 / l; y *= 1.12 / l; } stick.x = x; stick.y = y; stickUi(); } else if (e.pointerId === look.id && !document.pointerLockElement) { turn(e.clientX - look.x, e.clientY - look.y, .0052); look.x = e.clientX; look.y = e.clientY; } });
  const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stickUi(); } if (e.pointerId === look.id) look.id = null; if (e.pointerType === 'mouse') holdUse = false; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  function stickUi() { const s = $('stick'); if (stick.id !== null) { s.style.left = stick.ox + 'px'; s.style.top = stick.oy + 'px'; s.style.bottom = 'auto'; } else s.style.left = s.style.top = s.style.bottom = ''; s.firstElementChild.style.transform = `translate(${stick.x * 50}px,${stick.y * 50}px)`; s.classList.toggle('run', Math.hypot(stick.x, stick.y) > 1); }
  const btn = (id, dn, u) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} dn(); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => u && u()); b.addEventListener('contextmenu', e => e.preventDefault()); };
  btn('bUse', () => { holdUse = true; use(); }, () => holdUse = false); btn('bLight', toggleLight); btn('bSit', () => P.crouch = !P.crouch); btn('bBreath', () => holdBreath = true, () => holdBreath = false); btn('bMap', () => toggleMap()); btn('bPause', pause); btn('bSeal', useSeal); btn('bBell', useBell);
  document.querySelectorAll('#modes button').forEach(b => b.addEventListener('click', () => begin(b.dataset.mode === '1'))); $('resume').addEventListener('click', resume); $('noteClose').addEventListener('click', closeNote);
  $('intro').onclick = $('intro').onanimationend = () => { $('intro').hidden = true; };
  $('cont').onclick = () => { const s = loadSave(); if (s) restore(s); };
  $('setOpen').onclick = () => { best(); $('setBox').hidden = false; $('setClose').focus(); }; $('setClose').onclick = () => { $('setBox').hidden = true; };
  SND.volume(set.vol); $('vol').value = set.vol; $('vol').oninput = e => { set.vol = +e.target.value; store.set('vol', set.vol); SND.volume(set.vol); };
  $('vib').checked = set.vib; $('vib').onchange = e => { set.vib = e.target.checked; store.set('vib', set.vib ? 1 : 0); buzz(60); }; if (!navigator.vibrate) $('vibL').hidden = true;
  $('soft').checked = set.soft; $('soft').onchange = e => { set.soft = e.target.checked; store.set('soft', set.soft ? 1 : 0); };
  document.querySelectorAll('#kinds button').forEach(b => b.onclick = () => { set.floor = +b.dataset.floor; store.set('floor', set.floor); floorUi(); if (mode === 'menu' || mode === 'over') { W.setFloor(set.floor); ghost.setKind(FL[set.floor].pair[0]); } }); W.setFloor(set.floor); ghost.setKind(FL[set.floor].pair[0]); floorUi();
  $('sens').value = sens; $('sens').addEventListener('input', e => { sens = +e.target.value; store.set('sens', sens); });
  $('howto').textContent = isTouch ? '왼쪽 화면을 밀면 걷고, 끝까지 밀면 뛰어. 오른쪽 화면을 밀면 둘러봐. 가로로 눕히면 더 넓게 보여.' : '이동 WASD, 둘러보기 마우스, 뛰기 Shift, 앉기 C, 손전등 F, 줍기·열기·숨기 E, 숨 참기 스페이스, 지도 M, 부적 1, 자명종 2';

  // ---------- 지도 ----------
  const mc = $('map').getContext('2d');
  function drawMap() { const s = 28, ox = 36, oy = 40; mc.setTransform(1, 0, 0, 1, 0, 0); mc.fillStyle = '#c9c3ac'; mc.fillRect(0, 0, 1080, 800); mc.translate(ox, oy); mc.strokeStyle = '#2b2a25'; mc.lineWidth = 5; mc.fillStyle = '#2b2a25'; for (const w of W.solids) if (w.wall) mc.fillRect(w.x0 * s - 1, w.z0 * s - 1, (w.x1 - w.x0) * s + 2, (w.z1 - w.z0) * s + 2); mc.font = '600 23px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; mc.textAlign = 'center'; for (const r of Object.values(W.rooms)) { if (r.id === 'c') continue; if (!hard && items.some(i => i.type === 'key' && i.room === r.id)) { mc.fillStyle = 'rgba(170,30,20,.25)'; mc.fillRect(r.x * s + 5, r.z * s + 5, r.w * s - 10, r.d * s - 10); mc.fillStyle = '#8f1b12'; mc.fillText('열쇠', r.cx * s, r.cz * s + 34); } mc.fillStyle = '#2b2a25'; mc.fillText(r.name, r.cx * s, r.cz * s + 6); } if (!hard) { mc.fillStyle = '#2c5a94'; for (const h of W.hides) { mc.beginPath(); mc.arc(h.pos.x * s, h.pos.z * s, 5, 0, 7); mc.fill(); } mc.textAlign = 'left'; mc.fillText('● 숨을 곳', 4, 26.9 * s - 5 + 0); mc.textAlign = 'center'; } mc.fillStyle = '#0d6b3c'; mc.fillRect(16 * s, 25.75 * s, 2 * s, 12); mc.fillText(stage < 2 ? '비상구' : '정문', 17 * s, 25.3 * s);
    mc.save(); mc.translate(P.x * s, P.z * s); mc.rotate(-P.yaw); mc.fillStyle = '#b3241a'; mc.beginPath(); mc.moveTo(0, -17); mc.lineTo(11, 12); mc.lineTo(0, 6); mc.lineTo(-11, 12); mc.fill(); mc.restore(); }

  // ---------- 매 순간 ----------
  const beamOn = () => { if (!P.light || ghost.state === 'off') return false; const f = new V3(0, 0, -1).applyQuaternion(cam.quaternion), dx = ghost.pos.x - P.x, dz = ghost.pos.z - P.z, d = Math.hypot(dx, dz); return d < 9 && (dx * f.x + dz * f.z) / d > .95; };
  const hooks = { spotted: () => { if (ghost.kind === 1) SND.drop(ghost.pos); buzz([60, 40, 60]); SND.sting(); SND.ghostVoice(ghost.pos, true); glitch = .8; shake = .5; if (!ev.sp) { ev.sp = 1; say(['들켰다. 뛰어!', '천장에서 떨어졌다. 뛰어!', '비명! 아이가 달려온다. 뛰어!'][ghost.kind], 2.5); } }, lost: () => {}, unsealed: () => { SND.ghostVoice(ghost.pos, true); glitch = .7; say('봉인이 풀렸다!', 2.5); }, door: (d, fast) => { d.want = 1; SND.door(d.pos, fast); }, step: r => ghost.kind === 2 && !r ? SND.kidStep(ghost.pos) : ghost.up > .5 ? SND.crawl(ghost.pos) : SND.ghostStep(ghost.pos, r), caught };
  function play(dt) {
    clock += dt; if ((saveT += dt) > 4) { saveT = 0; save(); }
    let mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + stick.x, mz = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0) + stick.y; const ml = Math.hypot(mx, mz), wantRun = (K.ShiftLeft || K.ShiftRight || Math.hypot(stick.x, stick.y) > 1) && ml > .1; if (ml > 1) { mx /= ml; mz /= ml; }
    if (wantRun && P.crouch && !P.hide) P.crouch = false; const run = wantRun && !P.tired && !P.hide; if (run) { P.stam -= dt / 6.5; if (P.stam <= 0) { P.tired = true; SND.breath(.3); } } else P.stam = Math.min(1, P.stam + dt / (ml > .1 ? 8 : 5)); if (P.stam > .35) P.tired = false;
    const sp = P.hide ? 0 : run ? 3.9 : P.crouch ? 1.05 : 2.0, c = Math.cos(P.yaw), s = Math.sin(P.yaw), k = Math.min(1, dt * 9); P.vx += ((mx * c + mz * s) * sp - P.vx) * k; P.vz += ((mz * c - mx * s) * sp - P.vz) * k;
    if (!P.hide) { const ox = P.x, oz = P.z; P.x += P.vx * dt; P.z += P.vz * dt; W.collide(P, .25); const mv = Math.hypot(P.x - ox, P.z - oz), b = Math.floor(P.bob); P.bob += mv / (run ? 1.05 : .78); if (Math.floor(P.bob) !== b) { SND.step(run ? .5 : P.crouch ? .05 : .22); if (!P.crouch) hearAll(P.x, P.z, run ? (hard ? 12 : 9.5) : (hard ? 3.6 : 2.4)); } }
    // 숨 참기
    const wb = P.hide && (holdBreath || K.Space); if (wb && P.breathS > 0 && !P.gasp) { P.breath = true; P.breathS -= dt / (hard ? 7 : 11); if (P.breathS <= 0) { P.gasp = true; SND.breath(.6); } } else { P.breath = false; P.breathS = Math.min(1, P.breathS + dt / 5); if (P.breathS > .4) P.gasp = false; }
    // 손전등
    if (P.light) { P.batt -= dt / (hard ? 190 : 300); if (P.batt <= 0) { P.batt = 0; P.light = false; SND.click(); say('손전등이 꺼졌다. 건전지를 찾아야 한다.'); } }
    if (P.batt < .2 && !ev.low) { ev.low = 1; say('손전등이 약해지고 있다.'); } if (P.batt > .3) ev.low = 0;
    // 정문
    if (target && target.type === 'exit' && keys === 3 && holdUse) { const b = Math.floor(unlock); unlock += dt / (hard ? 2.2 : 1.6); if (Math.floor(unlock) !== b) { SND.chain(); const l = W.locks[b]; if (l) l.visible = false; hearAll(P.x, P.z, 45); } else if (rnd(1) < dt * 3) SND.chain(); if (unlock >= 3) return win(); $('prog').style.visibility = 'visible'; $('progBar').style.width = unlock / 3 * 100 + '%'; } else $('prog').style.visibility = 'hidden';
    // 연출
    const r = roomOf(P.x, P.z);
    if (r === 'c' && !ev.first && ghost.state !== 'off') ev.first = 2;
    if (r === 'c' && !ev.first) { ev.first = 1; ev.apT = 0; ghost.pos.set(P.x > 3 ? 13.5 : 13.5, 0, 7.4); ghost.yaw = -Math.PI / 2; ghost.root.rotation.y = ghost.yaw; ghost.pose(false, 0); }
    if (ev.first === 1 && ghost.state === 'off') { ev.apT += dt; const on = ev.apT > 1.2 && ev.apT < 4.2; ghost.root.visible = on && Math.sin(ev.apT * 31) + Math.sin(ev.apT * 13) > -.9; if (on && !ev.ap) { ev.ap = 1; SND.buzz(ghost.pos); glitch = .6; } if (on && rnd(1) < dt * 5) SND.buzz({ x: 13.5, z: 7.5 }); if (ev.apT > 4.2 || (on && Math.hypot(ghost.pos.x - P.x, ghost.pos.z - P.z) < 5)) { ev.first = 2; ghost.root.visible = false; SND.sting(); black = 1.6; say('…방금, 저기 누가 서 있었는데.'); } }
    if (!ev.wheel && r === 'c' && P.z < 9 && P.x > 11.5 && P.x < 15 && ev.first === 2) { ev.wheel = 1; chairMove = 1; SND.wheel(W.chairG.position); } if (chairMove > 0) { chairMove -= dt / 2.6; W.chairG.position.x += dt * 2.1 * Math.max(0, chairMove); }
    if (ghost.state === 'off' && ev.first === 2 && clock - clock0 > (hard ? 45 : 90)) ghost.spawnFar(P, 14);
    if (!ev.d3 && r === 'D') { ev.d3 = 1; SND.whisper({ x: P.x - .6, z: P.z + .4 }); setTimeout(() => say(FL[stage].d), 900); }
    if (!ev.mo && r === 'P') { ev.mo = 1; setTimeout(() => SND.door({ x: 29, z: 23 }, true), 1600); }
    amb -= dt; if (amb < 0) { amb = 14 + rnd(22); const a = rnd(6.3), p = { x: P.x + Math.cos(a) * 5, z: P.z + Math.sin(a) * 5 }; [() => SND.door(p, true), () => SND.whisper(p), () => SND.door(p), () => SND.ghostStep(p, true)][rnd(4) | 0](); }
    // 귀신
    clocksTick(dt);
    const h = P.hide; for (const g of ghosts) { ghost = g; g.update(dt, time, { x: h ? h.eye.x : P.x, z: h ? h.eye.z : P.z, hidden: !!h, sawHide: !!P.sawHide && P.sawHide.includes(ghost), outX: h ? h.out.x : 0, outZ: h ? h.out.z : 0, breath: P.breath, light: P.light, crouch: P.crouch, keys, beam: beamOn() }, hard, hooks); if (mode !== 'play') return; }
    { const threat = g => g.state === 'off' ? 999 : g.sealed > 0 ? 500 : g.dist - (g.state === 'chase' ? 30 : 0); ghost = threat(ghosts[1]) < threat(ghosts[0]) ? ghosts[1] : ghosts[0]; }
    const gd = ghost.state === 'off' || ghost.sealed > 0 ? 99 : ghost.dist, ch = ghost.state === 'chase' && !ghost.sealed; SND.tense(ch ? .32 : gd < 5 ? .07 : 0); if (ghost.state !== 'off' && !ghost.sealed) { voice -= dt; if (voice < 0) { voice = ch ? 1.7 : 3 + rnd(4); ghost.kind === 2 && !ch ? SND.giggle(ghost.pos) : SND.ghostVoice(ghost.pos, ch); } }
    // 곰인형 아이를 계속 쳐다보면 비명을 지르고, 한동안 어지럽다
    stareCd -= dt; dizzy = Math.max(0, dizzy - dt); { const k = ghosts.find(g => g.kind === 2 && g.state !== 'off' && !(g.sealed > 0)); let on = false; if (k && stareCd <= 0 && !P.hide) { const e = cam.position, v = new V3(k.pos.x - e.x, 1.05 - e.y, k.pos.z - e.z), l = v.length(); on = l < 9 && v.divideScalar(l).dot(new V3(0, 0, -1).applyQuaternion(cam.quaternion)) > .93 && W.los(e.x, e.z, k.pos.x, k.pos.z); }
      stare = on ? stare + dt : Math.max(0, stare - dt * 1.5); const lim = hard ? 1.1 : 1.9; if (on) glitch = Math.max(glitch, stare / lim * .5); if (stare > .35 && !ev.st) { ev.st = 1; say('아이가 있다. 계속 쳐다보면 안 될 것 같다.', 3); }
      if (stare > lim) { stare = 0; stareCd = 9; dizzy = 6; SND.shriek(k.pos, set.soft ? .3 : 1); buzz([80, 40, 200]); glitch = set.soft ? .4 : 1; shake = set.soft ? .2 : .8; k.alert = 2; hearAll(k.pos.x, k.pos.z, 30); say('비명! 눈을 돌리고 도망쳐!', 3); } }
    const fear = Math.max(ch ? .8 : 0, 1 - gd / 9); heart -= dt; if (fear > .1 && heart < 0) { heart = 1.05 - fear * .55; SND.heart(.25 + fear * .6); if (fear > .6) buzz(25); } glitch = Math.max(glitch, gd < 6 ? (1 - gd / 6) * .45 : 0); $('blood').style.opacity = ch ? .35 + Math.sin(time * 7) * .12 : 0;
    // 화면 글자
    const nt = findTarget(), lb = labelOf(nt); target = nt; if (P.lb !== lb) { P.lb = lb; const e = $('prompt'); e.textContent = ''; if (lb) { if (!isTouch) { const q = document.createElement('kbd'); q.textContent = 'E'; e.append(q); } e.append(lb); } $('bUse').classList.toggle('can', !!lb); $('bUse').textContent = !nt ? '열기' : { door: nt.want ? '닫기' : '열기', key: '줍기', batt: '줍기', seal: '줍기', bell: '줍기', note: '읽기', hide: '숨기', out: '나가기', exit: '정문' }[nt.type]; }
    const sec = 3 * 3600 + 7 * 60 + clock | 0; $('clock').textContent = [sec / 3600, sec / 60 % 60, sec % 60].map(v => String(v | 0).padStart(2, '0')).join(':'); $('battBar').style.width = P.batt * 100 + '%'; $('batt').className = P.batt < .2 ? 'low' : ''; const bar = P.hide ? P.breathS : P.stam; $('stam').style.opacity = bar < .98 ? 1 : 0; $('stam').style.color = P.tired || P.gasp ? '#ff6656' : '#e4e8e2'; $('stamBar').style.width = bar * 100 + '%'; $('bLight').classList.toggle('on', P.light); $('bSit').classList.toggle('on', P.crouch); if (!$('mapBox').hidden) drawMap();
  }
  const sway = { y: 0, x: 0 }; let expo = 1;
  function camera(dt) {
    if (mode === 'dead') { // 귀신 얼굴이 코앞에
      dead += dt; const f = Math.min(1, dead / (set.soft ? 1 : .16)), d = (set.soft ? 1.15 : .62) - f * .27, y = cam.position.y; cam.rotation.set(0, P.yaw, 0); const dx = -Math.sin(P.yaw), dz = -Math.cos(P.yaw), j = .012 * Math.max(0, 1.4 - dead); ghost.state = 'off'; ghost.root.visible = dead < 1.5; ghost.pose(true, time); ghost.body.rotation.set(0, 0, 0); ghost.body.position.set(0, 0, 0); ghost.neck.rotation.set(-.05, Math.sin(time * 41) * .1, Math.sin(time * 33) * .16); ghost.scream.visible = true; ghost.calm.visible = false; ghost.root.rotation.y = P.yaw; ghost.pos.set(P.x + dx * (d + .15) + rnd(j), y - 1.54 * ghost.root.scale.x + rnd(j), P.z + dz * (d + .15) + rnd(j)); faceL.position.set(P.x + dx * .04 + dz * .12, y - .2, P.z + dz * .04 - dx * .12); faceL.intensity = dead < 1.5 ? 1.3 * (.6 + .4 * Math.sin(time * 50)) : 0; glitch = set.soft ? 0 : dead < .12 ? 1 : .3; $('fade').style.opacity = dead > 1.5 ? 1 : 0; if (dead > 3) { mode = 'over'; menu('잡혔다', `${FL[stage].name}에서 ${clock / 60 | 0}분 ${clock % 60 | 0}초 버텼어. 열쇠는 ${keys}개. ${['발소리가 들리면 앉아서 걷고, 불을 꺼 봐.', '귀가 아주 밝아. 뛰지 말고 앉아서 걸어 봐.', '곰인형 아이는 오래 쳐다보면 안 돼.'][ghost.kind]}${store.get('save') ? ' 이어하기를 누르면 마지막 열쇠를 주운 데서 다시 해.' : ''}`, false); $('fade').style.opacity = .4; } return; }
    const h = P.hide, ey = h ? h.eye.y : P.crouch ? .95 : 1.62; P.eye += (ey - P.eye) * Math.min(1, dt * (clock - clock0 < 2 ? 1.6 : 8)); const b = P.bob * Math.PI, sp = Math.hypot(P.vx, P.vz); shake = Math.max(0, shake - dt);
    cam.position.set((h ? h.eye.x : P.x) + Math.cos(P.yaw) * Math.cos(b) * .018 * Math.min(1, sp / 2), P.eye + (h ? 0 : -Math.abs(Math.sin(b)) * .035 * Math.min(1.5, sp / 2)) + Math.sin(time * 1.4) * .005, (h ? h.eye.z : P.z) - Math.sin(P.yaw) * Math.cos(b) * .018 * Math.min(1, sp / 2));
    cam.rotation.set(P.pitch + Math.sin(time * 1.1) * .004 + (rnd(1) - .5) * shake * .05, P.yaw + Math.sin(time * .7) * .005 + (rnd(1) - .5) * shake * .05, Math.cos(b) * .006 * Math.min(1.5, sp / 2)); const fov = (cam.aspect < 1 ? 84 : 72) + (sp > 3 ? 5 : 0); if (Math.abs(cam.fov - fov) > .1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); } { const k = Math.min(1, dizzy / 1.5) * (set.soft ? .35 : 1); if (k > 0) { cam.rotation.z += Math.sin(time * 1.9) * .2 * k; cam.rotation.y += Math.sin(time * 1.3) * .11 * k; cam.fov = fov + Math.sin(time * 2.7) * 9 * k; } } cam.updateProjectionMatrix();
  }
  function lights(dt) {
    sway.y += Math.atan2(Math.sin(P.yaw - sway.y), Math.cos(P.yaw - sway.y)) * Math.min(1, dt * 11); sway.x += (P.pitch - sway.x) * Math.min(1, dt * 11); const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);
    torch.position.set(cam.position.x + cy * .2, cam.position.y - .2, cam.position.z - sy * .2); const cp = Math.cos(sway.x); torch.target.position.set(cam.position.x - Math.sin(sway.y) * cp * 6, cam.position.y + Math.sin(sway.x) * 6 - .1, cam.position.z - Math.cos(sway.y) * cp * 6);
    let on = (P.light || mode === 'menu') && mode !== 'dead' ? 1 : 0; const gd = ghost.state === 'off' || ghost.sealed > 0 ? 99 : Math.hypot(ghost.pos.x - P.x, ghost.pos.z - P.z); if (on && (gd < 6 || P.batt < .15) && Math.sin(time * 37) + Math.sin(time * 23.7) + Math.sin(time * 7.1) > 1.5) on = .12; { const f = new V3(0, 0, -1).applyQuaternion(cam.quaternion); let c = 4.6; for (let q = .5; q < 4.6; q += .4) if (!W.los(cam.position.x, cam.position.z, cam.position.x + f.x * q, cam.position.z + f.z * q)) { c = q; break; } if (gd < c && ghost.root.visible && ((ghost.pos.x - P.x) * f.x + (ghost.pos.z - P.z) * f.z) / gd > .6) c = gd * .8; expo += (Math.max(.06, Math.pow(c / 4.6, 1.5)) - expo) * Math.min(1, dt * 7); }
    torch.intensity = on * expo * 78 * (.45 + Math.min(1, P.batt * 2.5) * .55); bounce.intensity = on * .5; bounce.position.set(cam.position.x - sy * 1.5, cam.position.y - .3, cam.position.z - cy * 1.5);
    black = Math.max(0, black - dt); for (const f of W.fixtures) { f.t += dt; let v = f.mode === 'on' ? .9 + Math.sin(f.t * 60) * .04 : f.mode === 'off' ? 0 : (Math.sin(f.t * 1.3) + Math.sin(f.t * 2.9 + 1) > .3 ? (Math.sin(f.t * 47) + Math.sin(f.t * 29) > -.5 ? .8 : .05) : .03); if (keys >= 2 && f.mode === 'on') v *= Math.sin(f.t * 3.1) > 0 ? 1 : .05; if (ghost.state !== 'off' && Math.hypot(f.x - ghost.pos.x, f.z - ghost.pos.z) < 3.5) v *= Math.sin(f.t * 53) > .2 ? .7 : .02; if (ev.first === 1 && f.x === 13.5 && f.z === 7.5) v = ghost.root.visible ? 1 : .05; if (black > 0) v = 0; f.v = v; f.m.material.color.setRGB(.02 + v * 1.7, .025 + v * 2, .02 + v * 1.75); f.d = Math.hypot(f.x - P.x, f.z - P.z) + (v < .01 ? 30 : 0); }
    const near = W.fixtures.slice().sort((a, b) => a.d - b.d); pool.forEach((l, i) => { const f = near[i]; l.position.set(f.x, 2.7, f.z); l.target.position.set(f.x, 0, f.z); l.intensity = f.v * 5; });
    nextFlash -= dt; if (nextFlash < 0) { nextFlash = 18 + rnd(26); flash = 1; setTimeout(() => SND.thunder(), 700 + rnd(900)); } flash = Math.max(0, flash - dt * 1.7); const fl = flash * (Math.sin(time * 45) > -.3 ? 1 : .25); hemi.intensity = .2 + fl * .5; W.nightMat.color.setRGB(.3 + fl * 2.5, .36 + fl * 2.7, .42 + fl * 3);
    dust.visible = on > .5; for (let i = 0; i < dn * 3; i += 3) { dp[i] += Math.sin(time * .3 + i) * .0009; dp[i + 1] -= .0006; const c = [cam.position.x, cam.position.y, cam.position.z]; for (let k = 0; k < 3; k++) { const q = dp[i + k] - c[k]; if (q > 2.6) dp[i + k] -= 5.2; else if (q < -2.6) dp[i + k] += 5.2; if (Math.abs(dp[i + k] - c[k]) > 6) dp[i + k] = c[k] + rnd(5) - 2.5; } } dg.attributes.position.needsUpdate = true;
  }
  let last = performance.now(), slow = 0, frames = 0;
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw); if (document.hidden) return; time += mode === 'pause' || mode === 'note' ? 0 : dt;
    step(dt); draw();
    // 느린 기기면 해상도를 조금씩 낮춘다
    if (mode === 'play' && raw < .5) { slow += raw; if (++frames === 50) { const a = slow / 50; if (a > .027 && pr > .6) { pr = Math.max(.6, pr * .85); resize(); } slow = frames = 0; } }
  }
  function step(dt) {
    if (mode === 'menu' || mode === 'over') { P.x = 10.6 + Math.sin(time * .1) * .3; P.z = 7.5; P.eye = 1.5; P.yaw = -Math.PI / 2 + Math.sin(time * .22) * .1; P.pitch = -.03; P.vx = P.vz = 0; P.batt = 1; P.light = true; clock = 9; ghost.root.visible = Math.sin(time * .9) > -.55; ghost.pos.set(15.6, 0, 7.15); ghost.yaw = -Math.PI / 2; ghost.root.rotation.y = ghost.yaw; ghost.pose(false, time); if (mode === 'over') $('fade').style.opacity = 0; }
    if (mode === 'play') { play(dt); const f = $('fade'), o = +f.style.opacity; if (o > 0 && mode === 'play') f.style.opacity = Math.max(0, o - dt * .55); }
    if (mode === 'won') { wonT += dt; $('fade').style.opacity = Math.min(1, wonT / 1.6); if (JOIN && stage < 2 && wonT > 2.4) return begin(hard, null, stage + 1, { inv, batt: P.batt, clock, full }); if (wonT > 3.4) { mode = 'over'; menu(`챕터 ${stage + 1} 탈출!`, `${Math.round(clock) / 60 | 0}분 ${Math.round(clock) % 60}초. ${['계단 아래에서 아이 웃음소리가 들린다.', '등 뒤에서 작은 목소리가 들렸다. “내 곰인형 봤어?”', '집에 와서 캠코더를 돌려 봤다. 마지막 장면, 내 어깨 위로 젖은 머리카락이 한 가닥 내려와 있었다.'][stage]}`, false); SND.whisper({ x: P.x + .5, z: P.z }); } }
    if (mode === 'pause' || mode === 'note') return;
    W.doors.forEach(d => { d.open += Math.max(-dt * 5, Math.min(dt * 2.2, d.want - d.open)); d.piv.rotation.y = -d.open * 1.75; });
    if (sayT > 0 && (sayT -= dt) <= 0) $('say').style.opacity = 0;
    camera(dt); lights(dt); glitch = Math.max(0, glitch - dt * 1.1); post.uniforms.glitch.value = mode === 'menu' || mode === 'over' ? 0 : glitch; post.uniforms.time.value = time % 100; SND.listener(cam.position, P.yaw);
  }
  menu('심야병동 탈출', $('lead').textContent, false); requestAnimationFrame(frame);
  if (location.hash === '#test') window.T = { P, W, get ghost() { return ghost; }, ghosts, K, scene, cam, begin, use, step, draw, caught, hooks, get mode() { return mode; }, get keys() { return keys; }, get items() { return items; }, get target() { return target; }, get inv() { return inv; }, useSeal, useBell, get clocks() { return clocks; }, drawMap, hold: v => holdUse = v, breath: v => holdBreath = v, save, loadSave, restore, set, setKeys: v => { keys = v; hud(); }, find: findTarget, info: () => renderer.info.render };
})();
