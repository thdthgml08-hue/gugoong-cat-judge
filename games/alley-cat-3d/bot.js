// 방해꾼 척척봇: 가짜 발자국, 가짜 야옹, 끝없는 수다. 가까이 왔을 때 "쉿!" 하면 잠든다. 세 번 재우면 친구가 된다.
const BOT = {
  on: true, g: null, x: 0, z: 0, state: 'off', until: 0, walked: 0, prank: Math.floor(Math.random() * 3), shush: 0, path: [], think: 0, fake: 0, talking: false, near: false,
  lie: ['"고양이는 저쪽입니다! 100% 확실합니다!"', '"제가 분석한 최단 경로입니다. 믿으셔도 됩니다!"', '"새 발자국을 발견했습니다! 제가 찍은 건 아닙니다."'],
  chat: ['안녕하세요! 고양이 다리는 다섯 개입니다. 확인해 보니 네 개네요. 날카로운 지적이십니다!', '요약해 드릴까요? 고양이: 있음. 위치: 모름. 도움이 되셨길 바랍니다!', '정말 좋은 골목이네요! 혹시 강아지를 찾으시는 건 아닐까요?', '고양이는 여기 없습니다. 아니요, 있습니다. 좋은 질문이에요!', '고양이를 부르는 방법 열 가지를 알려 드릴게요. 첫째, 부른다. 둘째, 다시 부른다. 셋째…'],
  face(k) {
    const g = this.cv.getContext('2d'), c = k === 'friend' ? '#ff9fc0' : '#7ff0e0'; g.fillStyle = '#101820'; g.fillRect(0, 0, 160, 110); g.strokeStyle = g.fillStyle = c; g.lineWidth = 8; g.lineCap = 'round'; g.textAlign = 'center'; g.beginPath();
    if (k === 'sleep') { for (const x of [48, 112]) { g.moveTo(x - 14, 48); g.lineTo(x + 14, 48); } g.stroke(); g.font = '700 24px sans-serif'; g.fillText('Zzz', 80, 92); }
    else if (k === 'friend') { for (const x of [48, 112]) { g.moveTo(x - 14, 54); g.quadraticCurveTo(x, 30, x + 14, 54); } g.moveTo(62, 74); g.quadraticCurveTo(80, 92, 98, 74); g.stroke(); }
    else { for (const x of [48, 112]) { g.moveTo(x + 11, 44); g.arc(x, 44, 11, 0, 7); } g.fill(); g.beginPath(); g.moveTo(56, 74); g.lineTo(104, 74); g.quadraticCurveTo(80, 100, 56, 74); g.fill(); }
    this.map.needsUpdate = true;
  },
  build() {
    this.g = new THREE.Group(); const m = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }), add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); this.g.add(o); return o; };
    this.cv = paint(160, 110, () => {}); this.map = tex(this.cv);
    const w = m(0xe9e4d8), o = m(0xf29a3f), k = m(0x39404a);
    add(new THREE.CapsuleGeometry(.2, .16, 6, 18), w, 0, .5, 0); add(new THREE.TorusGeometry(.2, .028, 8, 24), o, 0, .46, 0).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(.58, .42, .36), w, 0, .98, 0); add(new THREE.PlaneGeometry(.48, .33), new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false }), 0, .98, .182);
    add(new THREE.CylinderGeometry(.012, .012, .2, 6), k, 0, 1.28, 0); this.bulb = add(new THREE.SphereGeometry(.045, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff6a4d }), 0, 1.4, 0);
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.07, .07, .06, 14), o, s * .31, .98, 0).rotation.z = Math.PI / 2; const a = add(new THREE.CapsuleGeometry(.04, .2, 4, 8), k, s * .29, .55, .04); a.rotation.z = s * .5; if (s > 0) this.arm = a; }
    this.g.visible = false; scene.add(this.g); this.sh = world.shadow(0, 0, .7, .6); this.sh.visible = false; this.face('talk');
  },
  beep(...hz) { if (!sound || !ac) return; hz.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .11; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.045, t); g.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .11); }); },
  set(s, sec) { this.state = s; this.until = now + (sec || 0); this.path = []; this.think = 0; },
  appear() {
    const d = walkMap(cellOf(me.x), cellOf(me.z)), far = CELLS.filter(([x, y]) => y < OUT && d[x + ',' + y].n >= 5 && !clearView(me.x, me.z, mid(x), mid(y))); if (!far.length) return;
    const c = pick(far); this.x = mid(c[0]); this.z = mid(c[1]); this.set('come'); if (!this.met) { this.met = true; line('삐빅. 어디선가 로봇 소리가 난다.'); this.beep(660, 880); }
  },
  // 진짜와 다른 쪽으로 이어지는 가짜 발자국. 고양이 발이 아니라 네모난 발자국이다
  fakeTrail() {
    const at = cellOf(me.x) + ',' + cellOf(me.z), d = walkMap(cellOf(me.x), cellOf(me.z)), back = k => { const p = []; while (k) { p.unshift(k); k = d[k].from; } return p; };
    const all = CELLS.filter(([x, y]) => y < OUT && d[x + ',' + y].n >= 2 && d[x + ',' + y].n <= 7).map(c => back(c.join())).filter(p => p.every(k => +k.split(',')[1] < OUT)), i = trailOf.indexOf(at), real = i < 0 ? '' : trailOf[i + 1];
    const wrong = all.filter(p => p[1] !== real), p = pick(wrong.length ? wrong : all.filter(p => !trailOf.includes(p[p.length - 1]))); if (!p) return false;
    this.fake = now + 9; world.trail(p, CATS[target].seek[2], true); return true;
  },
  act() {
    const k = this.prank++ % 3;
    if (k === 0 && this.fakeTrail()) line('척척봇: ' + pick(this.lie), 6);
    else if (k === 1) { this.talk(); return; }
    else { const m = $('meow'), l = Math.random() < .5; m.textContent = l ? '← 야옹입니다.' : '야옹입니다. →'; m.style.left = l ? '20%' : '78%'; m.style.opacity = 1; setTimeout(() => { m.style.opacity = 0; }, 2200); line('척척봇: "방금 고양이 소리를 들으셨나요? 저는 아닙니다."', 5); }
    this.beep(880, 660, 880); this.set('away', 20);
  },
  talk() { this.talking = true; this.near = false; $('shh').hidden = true; dropKeys(); $('chatT').textContent = pick(this.chat); $('chat').hidden = false; $('chatX').focus({ preventScroll: true }); this.beep(700, 900, 700, 1000); },
  bye() { if (!this.talking) return; this.talking = false; $('chat').hidden = true; grace = now + .5; this.set('away', 24); line('척척봇: "도움이 되셨다니 기쁩니다!" 도움은 안 됐다.'); },
  hush() {
    if (!this.near || this.talking || mode !== 'walk') return; this.shush++; this.near = false; $('shh').hidden = true; if (this.fake) { this.fake = 0; track(true); }
    if (this.shush >= 3) { this.set('friend', 1e9); this.face('friend'); this.beep(523, 659, 784, 1047); line('척척봇: "사실… 저도 고양이를 만나 보고 싶었습니다." 이제 방해하지 않고 따라온다.', 7); }
    else { this.set('sleep', 40); this.face('sleep'); this.beep(500, 380, 260); line(['쉿! 척척봇이 절전 모드로 들어갔다. 40초는 조용하다.', '쉿! 척척봇이 시무룩하게 잠들었다. 조금 미안하다.'][this.shush - 1]); }
  },
  step(dt) {                                                // 걷는 동안에만 돈다
    if (this.fake && now > this.fake) { this.fake = 0; track(true); line('발자국이 지워졌다. 네모난 발자국이었다. 척척봇 짓이다.'); }
    if (!this.on) { if (this.state !== 'off') this.quit(); return; }
    this.walked += dt;
    if (this.state === 'off') { if (this.walked > 14 && !roomAt(me.x, me.z)) this.appear(); return; }
    if (this.state === 'sleep' && now > this.until) { this.set('come'); this.face('talk'); }
    if (this.state === 'away' && now > this.until) this.set('come');
    const inside = !!roomAt(me.x, me.z), d = Math.hypot(this.x - me.x, this.z - me.z), see = !inside && clearView(me.x, me.z, this.x, this.z);
    this.near = see && d < 3.4 && (this.state === 'come' || this.state === 'away'); if ($('shh').hidden === this.near) $('shh').hidden = !this.near;
    const stop = this.state === 'friend' ? 2.2 : 1.45;
    if (this.state === 'come' && see && now > grace) { const k = this.prank % 3; if (d < (k === 1 ? 1.6 : 3)) { this.think += dt; if (this.think > (k === 1 ? .25 : 1.1)) return this.act(); } }
    if (this.state === 'sleep' || inside || (this.state !== 'away' && see && d < stop)) return;
    // 칸을 따라 다가오거나, 볼일이 끝나면 멀어진다
    const at = cellOf(this.x) + ',' + cellOf(this.z);
    if (this.state === 'away') { if (!this.path.length) { const m = walkMap(cellOf(this.x), cellOf(this.z)), c = pick(CELLS.filter(([x, y]) => y < OUT && m[x + ',' + y].n >= 3 && m[x + ',' + y].n <= 9)); let k = c.join(); while (k) { this.path.unshift(k); k = m[k].from; } const f = this.path[1].split(',').map(v => mid(+v)), mine = cellOf(me.x) + ',' + cellOf(me.z);   // 플레이어를 뚫지 않고 반대쪽으로 간다
        if (this.path.some(k => k === mine && k !== at || +k.split(',')[1] >= OUT) || (d < 4 && (f[0] - this.x) * (me.x - this.x) + (f[1] - this.z) * (me.z - this.z) > .5)) { this.path = []; return; } } }
    else { const m = walkMap(cellOf(this.x), cellOf(this.z)); this.path = []; let k = cellOf(me.x) + ',' + cellOf(me.z); while (k) { this.path.unshift(k); k = m[k].from; } }
    const n = this.path[this.path.indexOf(at) + 1]; let [tx, tz] = n ? n.split(',').map(v => mid(+v)) : [me.x, me.z]; if (!n && this.state === 'away') { this.path = []; return; }
    if (n) { const [i, j] = at.split(',').map(Number); if (Math.abs(tx - mid(i)) > 1 && Math.abs(this.z - mid(j)) > .25) { tx = this.x; tz = mid(j); } else if (Math.abs(tz - mid(j)) > 1 && Math.abs(this.x - mid(i)) > .25) { tx = mid(i); tz = this.z; } }
    const l = Math.hypot(tx - this.x, tz - this.z), v = Math.min(l, (this.state === 'friend' ? 2.1 : 1.7) * dt); if (l > .01) { const a = this.x + (tx - this.x) / l * v, b = this.z + (tz - this.z) / l * v, e = Math.hypot(a - me.x, b - me.z); if (e < 1.2 && e < d) { if (this.state === 'away') this.path = []; return; } this.x += (tx - this.x) / l * v; this.z += (tz - this.z) / l * v; }
  },
  quit() { this.set('off'); this.walked = 0; this.near = false; $('shh').hidden = true; if (this.fake) { this.fake = 0; track(true); } },
  draw() {
    const v = mode === 'walk' && this.state !== 'off' && !roomAt(me.x, me.z) && Math.hypot(this.x - me.x, this.z - me.z) > .7; this.g.visible = this.sh.visible = v; if (!v) return;
    const s = this.state === 'sleep', q = calm.matches ? .2 : 1; this.g.position.set(this.x, s ? -.12 : .04 + Math.sin(now * 3) * .03 * q, this.z); this.sh.position.set(this.x, .014, this.z);
    this.g.rotation.set(s ? .22 : 0, Math.atan2(me.x - this.x, me.z - this.z), 0); this.arm.rotation.z = s ? .3 : 2.2 + Math.sin(now * 7) * .35 * q; this.arm.position.y = s ? .52 : .72; this.bulb.material.color.setHex(s ? 0x554640 : this.state === 'friend' ? 0xff8fb8 : now % 1 < .5 ? 0xff6a4d : 0x7a3527);
  }
};
