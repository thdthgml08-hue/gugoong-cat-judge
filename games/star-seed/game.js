// 게임 규칙 담당: 떠다니기, 행성에 들어가기, 생명 키우기, 저장.
{
  const $ = i => document.getElementById(i), X = Space, KEY = 'star-seed-1';
  const STEP = [ // 이름, (안 씀), 버튼, 하고 나서 하는 말. 드는 원자는 atoms.js의 분자식 그대로
    ['온기', 3, '온기 불어넣기', '차가웠던 땅에 색이 돌아왔어.'], ['바다', 4, '바다 채우기', '첫 비가 내려. 낮은 곳부터 천천히 차올라.'], ['공기', 4, '하늘 덮어 주기', '하얀 구름이 생겼어. 이제 바람 소리가 나.'],
    ['숲', 5, '', '조용히, 아주 조용히 숲이 번지고 있어.'], ['생명', 6, '', '누군가 처음으로 하늘을 올려다봤어.'], ['노래', 8, '노래 가르치기', '밤이 되면 불을 켜고 노래해. 네 이야기래.']];
  const ART = ['warm', 'sea', 'air', 'wood', 'life', 'song']; // 단계마다 쓰는 그림 (icons.js)
  const WOOD = [['민트 숲', '#86d8b0'], ['벚꽃 숲', '#ffb3cb'], ['라벤더 숲', '#b9a6f2']], LIFE = [['고래', '🐋'], ['고양이', '🐈'], ['새', '🕊️'], ['나비', '🦋']];
  // 이름, 소개, 땅색 둘, 바다색, 하늘빛, 크기, 위치
  const WORLD = [
    { n: '복숭아', q: '분홍 모래가 잠든 빈 행성', a: '#f3a98f', b: '#ffdcc0', s: '#7fd3d0', h: '#ffc2a8', r: 6, p: [10, 3, -62] },
    { n: '우유', q: '얼음처럼 하얀 빈 행성', a: '#cfdcf2', b: '#ffffff', s: '#a9b8ff', h: '#bfe0ff', r: 5, p: [85, 18, -110] },
    { n: '고리사탕', q: '고운 고리를 두른 빈 행성', a: '#e8c07f', b: '#fff0c9', s: '#f59fb5', h: '#ffe3a6', r: 7, ring: '#ffe2bd', p: [-75, -14, -135] },
    { n: '포도', q: '보랏빛 안개의 빈 행성', a: '#8c7bd0', b: '#cdb8f5', s: '#8fd8ff', h: '#cbb4ff', r: 6, p: [15, 34, -215] },
    { n: '코코아', q: '따뜻한 갈색의 빈 행성', a: '#b0785c', b: '#ecc3a0', s: '#f2b76f', h: '#ffd0ae', r: 5.5, p: [115, -24, -250] }];
  const STARS = [{ n: '늙은 붉은 별', p: [-60, 24, -45], r: 5 }, { n: '졸린 붉은 별', p: [-70, 10, -260], r: 5 }];
  const BABY = [{ n: '갓난별 아침', a: '#ff9f9a', b: '#ffe2b0', s: '#a48bf0', h: '#ffb9c6', ring: '#ffc9d6' }, { n: '갓난별 새벽', a: '#6fa8c9', b: '#d6f0ec', s: '#ff9fa8', h: '#a6f0e4' }];
  const DRIFT = ['여긴 참 조용하다. 좋아.', '우리 몸의 탄소도 산소도 한때는 별 속에 있었어.', '수소는 우주가 태어난 날 만들어졌대. 138억 살 친구야.', '서두를 것 없어. 우주는 아주 넓으니까.', '나는 계산으로 태어났지만, 떠다니는 건 마음으로 해.'];
  let S = null, list = [], stars = [], here = null, target = null, t = 0, ang = 0, tilt = .25, press = null, idle = 9, sayT = 0, mute = false, drawn = '', V, vel, dir, cp, cl, drip = 0, zoom = 0, noLoop = 0, big = false, inside = false, lit = '';

  let ac, pad; const note = (f, v = .06, d = 1.2) => { if (mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .03); g.gain.exponentialRampToValueAtTime(.0005, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); };
  const SC = [262, 294, 330, 392, 440, 523, 587, 659]; const chord = () => [262, 330, 392, 523].forEach((f, i) => setTimeout(() => note(f, .06, 2.6), i * 130));
  function sound() { try { ac ??= new AudioContext(); if (!pad) { pad = ac.createGain(); pad.gain.value = mute ? 0 : .02; pad.connect(ac.destination); [98, 147, 196.5, 247].forEach(f => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(pad); o.start(); }); } ac.resume(); } catch (e) {} }
  let later = null; const say = (s, d = 6) => { $('say').textContent = s; $('say').style.opacity = 1; sayT = d; later = null; };
  // 원자: 모은 개수, 지금 필요한 것, 다음에 나타날 원자 고르기
  const EL = ['H', 'C', 'N', 'O'], can = k => EL.every(e => S.at[e] >= (MOL[k].n[e] || 0)), bead = e => `<i style="background:${ATOM[e].c};color:${ATOM[e].ink}">${e}</i>`;
  const goal = () => { const o = here || target || next(); return o && !o.d.star && o.d.step < 6 ? MOL[o.d.step].n : {}; };
  const lack = () => { const n = goal(), a = []; for (const e of EL) for (let i = S.at[e]; i < (n[e] || 0); i++) a.push(e); return a; };
  const kind = () => { const a = S ? lack() : []; if (a.length && Math.random() < .7) return a[Math.random() * a.length | 0]; const r = Math.random(); return r < .5 ? 'H' : r < .75 ? 'O' : r < .9 ? 'C' : 'N'; };
  const gain = (e, n = 1) => { S.at[e] = Math.min(99, S.at[e] + n); }; const gift = n => { for (let i = 0; i < n; i++) gain(kind()); };
  const facts = (k, m) => { const q = MOL[k]; Mol.show(k); $('say').innerHTML = `<b>${q.f} ${q.name}</b>${q.say}`; $('say').style.opacity = 1; sayT = 8; later = m || null; };
  function sync(P, now) { P.to = P.to.map((_, i) => i < P.d.step ? 1 : 0); if (now) P.u.g.value = [...P.to]; if (P.d.f) P.u.f.value.set(P.d.f); if (P.d.life) X.pals(P, P.d.life, P.d.step >= 6 ? 6 : 3); }
  function add(d, now) { const P = X.planet(d); list.push(P); sync(P, now); return P; }

  function dock() {
    let h = ''; if (here && !X.busy()) { const d = here.d;
      if (d.star) h = `<h2>${d.n}</h2><p>무거운 별은 속에서 탄소와 산소를 구워. 터지면 그게 우주로 퍼져서 새 행성의 재료가 돼.</p><div class="row"><button class="pic" data-nova aria-label="초신성으로 피워 주기" title="초신성으로 피워 주기">${ICON.nova}</button><div class="side"><button class="ic" data-out>${ICON.fly}떠나기</button></div></div>`;
      else { const k = d.step, s = STEP[k], no = s && !can(k) ? 'disabled' : '', cost = '', pic = (c, art, name) => `<button class="pic" data-c="${c}" aria-label="${name}, ${MOL[k].name}" title="${name}" ${no}>${art}${cost}</button>`;
        h = `<div class="head"><h2>${d.n}</h2><div class="path">${ART.map((x, i) => i < k ? `<button class="on" data-mol="${i}" aria-label="${MOL[i].name} 다시 보기">${ICON[x]}</button>` : `<span>${ICON[x]}</span>`).join('')}</div>${inside && !s ? `<button class="ic" data-up aria-label="밖으로">${ICON.fly}밖으로</button>` : ''}</div>${s ? `<div class="need"><b>${MOL[k].f}</b>${EL.filter(e => MOL[k].n[e]).map(e => `<span class="el ${S.at[e] >= MOL[k].n[e] ? 'ok' : ''}">${bead(e)}${Math.min(S.at[e], MOL[k].n[e])}/${MOL[k].n[e]}</span>`).join('')}</div>` : ''}<div class="row" ${inside && !s ? 'hidden' : ''}>`;
        if (k === 3) h += WOOD.map((x, i) => pic(i, ICON.tree(x[1]), x[0])).join('') + pic(-1, ICON.pick, 'AI가 골라 줘'); else if (k === 4) h += LIFE.map((x, i) => pic(i, `<span>${x[1]}</span>`, x[0])).join('') + pic(-1, ICON.pick, 'AI가 골라 줘'); else if (s) h += pic(0, ICON[ART[k]], s[2]);
        h += `<div class="side">${inside ? !s ? '' : `<button class="ic" data-up>${ICON.fly}밖으로</button>` : `<button class="go ic" data-land>${ICON.land}안으로</button><button class="ic" data-out>${ICON.fly}떠나기</button>`}</div></div>`; } }
    if (big) h = `<h2>우주가 전부 깨어났어</h2><p>네가 지나온 별들이 하나의 별자리가 됐어. 이제 어디서든 누군가 너를 올려다봐.</p><div class="row"><button class="go" data-on>계속 떠다니기</button><button data-new>새 우주로</button></div>`;
    if (h !== drawn) { drawn = h; $('dock').innerHTML = h; $('dock').hidden = !h; } if (S) { const l = EL.map(e => `<span class="el" title="${ATOM[e].name}">${bead(e)}${S.at[e]}</span>`).join(''); if (l !== lit) $('light').innerHTML = lit = l; }
  }
  function enter(o) { here = o; target = null; ang = Math.atan2(X.me.position.x - o.g.position.x, X.me.position.z - o.g.position.z); tilt = .25; idle = 9; if (!o.d.star) say(o.d.step ? `${o.d.n}에 돌아왔어.` : `${o.d.n}. 아직 아무도 없네. 우리가 시작해 볼까?`); else say('뜨겁지만 다정한 별이야.'); note(392, .07, 2); }
  // 행성 안으로 들어가고 나오기. 화면이 잠깐 하얘진 사이에 바꾼다
  let diving = false;
  function dive(on) { if (diving || !here) return; diving = true; note(on ? 330 : 523, .07, 2); $('veil').style.background = on ? here.d.h : '#ffe9d2'; $('veil').animate([{ opacity: 0 }, { opacity: 1, offset: .5 }, { opacity: 0 }], 1300);
    setTimeout(() => { diving = false; if (!S || !here) return; inside = on; press = null; if (on) { Land.enter(here, { kind, mote: e => { gain(e); note(SC[Math.random() * 8 | 0], .035); }, pet: (life, i) => { gift(3); note(659, .05, 1.4); if (!Mol.on()) say(life === '🐈' && i === 0 ? '구공이가 널 심사 중이야. ...90점.' : HELLO[life], 5); } }); say(here.d.step ? '위로 끌면 앞으로, 옆으로 끌면 돌아. 원자도 줍고 놀아.' : '아무 소리도 안 나는 땅이야. 여기서 하나씩 피워 보자.', 7); } else { X.trailReset(); say(here.d.n + '이 발밑에서 반짝여.'); } save(); dock(); }, 640); }
  const HELLO = { '🐈': '야옹. 발목에 몸을 비비고 갔어.', '🐋': '고래가 낮게 노래해 줬어.', '🕊️': '새가 네 빛 위를 한 바퀴 돌았어.', '🦋': '나비가 네 빛에 잠깐 앉았어.' };
  function leave() { if (!here) return; vel.copy(X.me.position).sub(here.g.position).normalize(); dir.copy(vel); const b = next(); noLoop = 4; here = null; target = b; say('다시 둥둥. 원자를 모으면서 가자.'); save(); }
  const next = () => [...list.filter(P => P.d.step < 6), ...stars].filter(o => o !== here).sort((a, b) => a.g.position.distanceTo(X.me.position) - b.g.position.distanceTo(X.me.position))[0] || null;

  $('dock').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const D = b.dataset;
    if ('out' in D) leave(); else if ('land' in D) dive(true); else if ('up' in D) dive(false); else if (D.mol) facts(+D.mol); else if ('on' in D) { big = false; S.end = 1; noLoop = 9; idle = 0; say('어디로든 가도 돼.'); save(); } else if ('new' in D) { big = false; fresh(); }
    else if ('nova' in D) { const s = here, i = STARS.findIndex(x => x.n === s.d.n), at = s.g.position.clone(); S.nova.push(i); chord(); note(65, .16, 5); say('잘 자, 오래된 별아.'); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) { $('veil').animate([{ opacity: 0 }, { opacity: .3, offset: .25 }, { opacity: 0 }], 2600); }
      X.clear([s]); stars = stars.filter(x => x !== s); X.burst(at, () => { const P = add({ ...BABY[i], q: '초신성에서 막 태어난 행성', r: 5.5, seed: 31 + i * 9, step: 1, p: at.toArray() }, false); if (here === s) here = P; gain('O', 10); gain('C', 6); gain('N', 4); say(`${P.d.n}, 태어난 걸 축하해! 산소 +10, 탄소 +6, 질소 +4`); chord(); save(); }); }
    else if (D.c) { const d = here.d, k = d.step; if (!STEP[k] || !can(k)) return; let c = +D.c, mine = c < 0; for (const e in MOL[k].n) S.at[e] -= MOL[k].n[e]; d.step++; let m = STEP[k][3];
      if (k === 3) { if (mine) c = d.n.length % 2 ? 1 : 2; d.f = WOOD[c][1]; if (mine) m = `나는 ${WOOD[c][0]}이 좋아. 바람 불면 별 전체가 물결치거든.`; }
      if (k === 4) { if (mine) c = S.cat ? 0 : 1; if (mine) { m = c ? '나는 고양이! 우주가 아무리 넓어도 제일 따뜻한 자리를 찾아내거든.' : '이번엔 고래. 노래가 별 반대편까지 들릴 거야.'; S.cat = c; } d.life = LIFE[c][1]; }
      sync(here); facts(k, m); chord(); save(); if (list.length === 7 && list.every(P => P.d.step >= 6) && !S.end) setTimeout(finale, 15000); }
    dock(); });
  function finale() { if (!S || S.end || big) return; big = true; inside = false; here = null; target = null; zoom = 0; X.link([...list].sort((a, b) => b.g.position.x - a.g.position.x).map(P => P.g.position)); chord(); say(''); }

  // 이름표
  const tags = new Map();
  function labels() { const w = X.cv.clientWidth, h = X.cv.clientHeight, all = [...list, ...stars]; for (const [o, b] of tags) if (!all.includes(o)) { b.remove(); tags.delete(o); }
    const used = []; if (S) all.sort((a, b) => a.g.position.distanceTo(X.me.position) - b.g.position.distanceTo(X.me.position)); // 겹치면 가까운 별만
    for (const o of all) { let b = tags.get(o); if (!b) { b = document.createElement('button'); b.className = 'tag'; b.onpointerdown = b.onclick = () => { target = o; idle = 9; noLoop = 0; say(`${o.d.n} 쪽으로 가는 중.`); }; $('tags').append(b); tags.set(o, b); }
      const p = o.g.position.clone(), dist = p.distanceTo(X.me.position); p.y += o.d.r * 1.25; p.project(X.cam); const x = (p.x + 1) / 2 * w, y = Math.max(172, (1 - p.y) / 2 * h), show = S && !here && !big && !inside && p.z < 1 && x > 50 && x < w - 50 && y < h - 30 && (dist < 260 || o === target) && !used.some(q => Math.abs(q[0] - x) < 105 && Math.abs(q[1] - y) < 46); if (show) used.push([x, y]); b.hidden = !show; if (!show) continue; b.classList.toggle('near', o === target); const s = o === target ? `${o.d.n} 들어가는 중` : o.d.n + (o.d.step >= 6 ? ' ' + o.d.life : ''); if (b.textContent !== s) b.textContent = s; b.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; } }

  // 조작: 끌면 방향이 바뀌고, 행성 안에서는 둘러본다
  if (X.ok) { X.cv.addEventListener('pointerdown', e => { X.cv.setPointerCapture(e.pointerId); press = [e.clientX, e.clientY, e.clientX, e.clientY]; }); X.cv.addEventListener('pointermove', e => { if (!press) return; if (here && !inside) { ang -= (e.clientX - press[2]) * .006; tilt = Math.max(-1, Math.min(1.1, tilt + (e.clientY - press[3]) * .005)); } press[2] = e.clientX; press[3] = e.clientY; });
    const up = () => press = null; X.cv.addEventListener('pointerup', up); X.cv.addEventListener('pointercancel', up); }
  const keys = {}; addEventListener('keydown', e => { keys[e.key] = 1; if (e.key.startsWith('Arrow') && S) e.preventDefault(); }); addEventListener('keyup', e => delete keys[e.key]); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });

  const mote = v => { const T = X.T; v.k = kind(); v.copy(X.me.position).addScaledVector(dir, 10 + Math.random() * 50).add(new T.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 13)); };
  function step(dt) {
    t += dt; const me = X.me.position; if (sayT > 0 && (sayT -= dt) <= 0) { if (later) say(later, 7); else $('say').style.opacity = 0; }
    if (!S) { const a = t * .06, P = list[0].g.position; me.set(P.x + Math.cos(t * .3) * 9, P.y + 3 + Math.sin(t * .5), P.z + Math.sin(t * .3) * 9); const side = X.cam.aspect > 1 ? -5 : 0; X.cam.position.set(P.x + Math.sin(a) * 24, P.y + 5, P.z + Math.cos(a) * 24); X.cam.lookAt(P.x + Math.cos(a) * side, P.y - (side ? 1 : 5), P.z - Math.sin(a) * side); return; }
    const T = X.T;
    if (big) { zoom = Math.min(1, zoom + dt * .12); cp.lerp(V.set(30 * Math.sin(t * .1), X.cam.aspect < 1 ? 230 : 215, X.cam.aspect < 1 ? 210 : 110), dt * .5); cl.lerp(V.set(10, X.cam.aspect < 1 ? -90 : -95, X.cam.aspect < 1 ? -110 : -140), dt * .6); X.cam.position.copy(cp); X.cam.lookAt(cl); return; }
    if (here) { const P = here.g.position, r = here.d.r; if (!press && (idle += dt) > 4) { const q = .69 + .5 * Math.sin(t * .09) - ang; ang += Math.atan2(Math.sin(q), Math.cos(q)) * dt * .5; } if (press) idle = 0; X.me.children[0].scale.setScalar(.6); V.set(Math.cos(t * .45) * r * 1.4, r * .55 + Math.sin(t * .8) * .8, Math.sin(t * .45) * r * 1.4).add(P); me.lerp(V, Math.min(1, dt * 1.5));
      const D = r * (X.cam.aspect < 1 ? 5 : 3.9); V.set(Math.sin(ang) * Math.cos(tilt), Math.sin(tilt), Math.cos(ang) * Math.cos(tilt)).multiplyScalar(D).add(P); cp.lerp(V, Math.min(1, dt * 2)); V.copy(P); V.y -= r * (X.cam.aspect < 1 ? .85 : .75); cl.lerp(V, Math.min(1, dt * 2.5));
      drip += dt; if (drip > 2) { drip = 0; const a = lack(); if (a.length) gain(a[0]); } }
    else { X.me.children[0].scale.setScalar(1); idle += dt; noLoop -= dt; let sx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), sy = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0); if (press) { sx += (press[2] - press[0]) / 110; sy -= (press[3] - press[1]) / 110; }
      sx = Math.max(-1, Math.min(1, sx)); sy = Math.max(-1, Math.min(1, sy)); if (Math.abs(sx) + Math.abs(sy) > .08) { idle = 0; target = null; const R = new T.Vector3().crossVectors(dir, T.Object3D.DEFAULT_UP).normalize(); dir.addScaledVector(R, sx * dt * 1.5); dir.y = Math.max(-.85, Math.min(.85, dir.y + sy * dt * 1.2)); dir.normalize(); }
      if (idle > 5 && !target) target = next(); if (target) { V.copy(target.g.position).sub(me).normalize(); dir.lerp(V, Math.min(1, dt * 1.1)).normalize(); }
      vel.lerp(V.copy(dir).multiplyScalar(press ? 12 : 8.5), Math.min(1, dt * 1.4)); me.addScaledVector(vel, dt); me.y += Math.cos(t * 1.3) * dt * .35; const home = me.length(); if (home > 420) dir.lerp(V.set(20, 0, -140).sub(me).normalize(), dt).normalize();
      for (const o of [...list, ...stars]) { const d = me.distanceTo(o.g.position); if (noLoop < 0 && d < o.d.r * 2.4 && (o === target || (d < o.d.r * 1.9))) { enter(o); break; } if (d < o.d.r * 1.35) me.sub(o.g.position).setLength(o.d.r * 1.35).add(o.g.position); }
      cp.lerp(V.copy(me).addScaledVector(dir, -7.5).add(new T.Vector3(0, 2.1, 0)), Math.min(1, dt * 3.2)); cl.lerp(V.copy(me).addScaledVector(dir, 9), Math.min(1, dt * 4)); if (sayT < -14) { say(DRIFT[Math.random() * DRIFT.length | 0], 7); } if (sayT <= 0) sayT -= dt; }
    X.cam.position.copy(cp); X.cam.lookAt(cl);
    if (!here) for (const v of X.mv) { const d = v.distanceTo(me); if (d < 6) v.lerp(me, Math.min(1, dt * (7 - d) * .8)); if (d < .8) { gain(v.k || 'H'); note(SC[Math.random() * 8 | 0], .035); mote(v); } else if (d > 70 || V.copy(v).sub(me).dot(dir) < -9) mote(v); }
  }
  const stick = () => { let sx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), sy = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0); if (press) { sx += (press[2] - press[0]) / 90; sy -= (press[3] - press[1]) / 90; } const c = v => Math.max(-1, Math.min(1, v)); return [c(sx), c(sy)]; };
  const pack = () => S && { ...S, me: X.me.position.toArray(), ps: list.map(P => P.d) }, save = () => { try { if (S) localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) {} };
  const saved = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && Array.isArray(d.ps) && d.ps.length ? d : null; } catch (e) { return null; } };
  function universe(ps, nova) { X.clear(list); X.clear(stars); X.link([]); list = []; stars = []; (ps || WORLD.map((w, i) => ({ ...w, seed: 3 + i * 7, step: 0 }))).forEach(d => add(d, true)); STARS.forEach((s, i) => { if (!nova.includes(i)) stars.push(Object.assign(X.star(s.p, s.r), { d: { ...s, star: 1 } })); }); }
  function go(d) { universe(d && d.ps, d ? d.nova : []); S = d ? { at: d.at || Object.fromEntries(EL.map(e => [e, Math.ceil((d.light || 0) / 4) + 1])), nova: d.nova, cat: d.cat, end: d.end } : { at: { H: 3, C: 1, N: 1, O: 2 }, nova: [] }; if (list.length + stars.length < 7) { for (let i = 0; i < 2; i++) if (S.nova.includes(i) && !list.some(P => P.d.n === BABY[i].n)) add({ ...BABY[i], q: '초신성에서 막 태어난 행성', r: 5.5, seed: 31 + i * 9, step: 1, p: STARS[i].p }, true); }
    Mol.hide(); lit = ''; here = target = null; big = inside = false; idle = 0; X.me.position.set(...(d ? d.me : [0, 0, 0])); dir.set(0, 0, -1); vel.set(0, 0, -3); cp.copy(X.me.position).add(V.set(0, 2, 8)); cl.copy(X.me.position).add(V.set(0, 0, -9)); X.trailReset(); X.mv.forEach(mote); $('start').hidden = true; $('top').hidden = false; drawn = '?'; dock(); }
  function fresh() { go(null); say('깨어났어. 화면을 끌면 방향이 바뀌고, 가만히 있으면 가까운 별로 흘러가. 이름표를 누르면 그 별로 들어가.', 12); save(); }
  function home() { save(); Mol.hide(); S = null; here = null; inside = false; big = false; universe(null, []); const P = list[0]; P.d.step = 6; P.d.f = '#86d8b0'; P.d.life = '🐋'; sync(P, true); X.trailReset(); $('start').hidden = false; $('top').hidden = true; $('dock').hidden = true; drawn = ''; $('say').textContent = ''; $('load').hidden = !saved(); $('begin').textContent = saved() ? '새 우주에서 시작' : '떠다니기'; $('load').className = saved() ? 'go' : ''; $('begin').className = saved() ? '' : 'go'; }
  if (!X.ok) $('start').innerHTML = '<h1>3D를 켤 수 없어</h1><p>이 브라우저에서 WebGL이 꺼져 있어. 다른 브라우저로 열어 봐.</p>';
  else {
    V = new X.T.Vector3(); vel = new X.T.Vector3(); dir = new X.T.Vector3(0, 0, -1); cp = new X.T.Vector3(); cl = new X.T.Vector3();
    $('begin').onclick = () => { sound(); fresh(); }; $('load').onclick = () => { sound(); const d = saved(); if (d) { go(d); say('다시 왔구나. 다들 잘 있었어.'); } }; $('menu').onclick = home; $('snd').onclick = () => { mute = !mute; if (pad) pad.gain.value = mute ? 0 : .02; $('snd').textContent = mute ? '소리 끔' : '소리 켬'; };
    let last = 0, n = 0; const frame = ms => { requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000) || 0; last = ms; step(dt); if (inside && S && here) { Land.run(dt, ...stick()); Land.draw(); } else X.draw(dt, t, list, stars); if (S) { Mol.run(dt); Mol.draw(); } if (S) dock(); labels(); if (++n % 600 === 0) save(); };
    addEventListener('pagehide', save); window.claude?.hot?.snapshot?.(() => ({ save: pack() })); window.__step = dt => { step(dt); if (inside && S && here) Land.run(dt, ...stick()); };
    const boot = d => { home(); if (d && d.save) go(d.save); requestAnimationFrame(frame); }; window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
  }
}
