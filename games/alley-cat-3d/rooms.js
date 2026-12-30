// 가게 안: 러브선 슈퍼, 골목 만화방, 보송 세탁소. 방 하나는 두 칸×두 칸, 문은 북쪽 벽에 있다.
function buildRooms(scene, lamps) {
  const S = C * 2, H = 2.75, solids = [], TAU = 7;
  const lam = (t, o) => new THREE.MeshLambertMaterial({ map: t && tex(t), ...o }), flat = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const FONT = s => `700 ${s}px Galmuri11,'Apple SD Gothic Neo','Malgun Gothic',sans-serif`;
  const goods = ['#c9483a', '#f2c14e', '#3f7d6e', '#f7e9d0', '#d97b3f', '#5b7fb8', '#e58aa4'];
  // 물건이 꽉 찬 선반: 슈퍼는 봉지와 깡통, 만화방은 책등
  const shelf = (w, h, rows, book) => paint(w, h, g => {
    g.fillStyle = '#5a3c27'; g.fillRect(0, 0, w, h); const rh = (h - 10) / rows;
    for (let r = 0; r < rows; r++) {
      const y = 8 + r * rh, b = y + rh - 10; g.fillStyle = '#1d130d'; g.fillRect(8, y, w - 16, rh - 10);
      if (!book) {                                         // 봉지 과자, 깡통, 상자
        for (let x = 14, k = Math.floor(rnd() * 3); x < w - 60; k++) {
          const c = goods[Math.floor(rnd() * 7)], kind = k % 3, n = kind === 1 ? 3 : 2, bw = [44, 25, 38][kind], bh = (rh - 18) * [.8, .52, .62][kind];
          for (let i = 0; i < n && x < w - 52; i++, x += bw + 3) {
            g.fillStyle = kind === 1 ? '#c9ced2' : c; g.beginPath(); if (kind === 0) { g.moveTo(x + 3, b - bh); g.lineTo(x + bw - 3, b - bh); g.quadraticCurveTo(x + bw + 3, b - bh / 2, x + bw - 2, b); g.lineTo(x + 2, b); g.quadraticCurveTo(x - 3, b - bh / 2, x + 3, b - bh); } else g.rect(x, b - bh, bw, bh); g.fill();
            if (kind === 1) { g.fillStyle = c; g.fillRect(x, b - bh * .82, bw, bh * .64); }
            g.fillStyle = '#fff6e0d0'; g.beginPath(); g.ellipse(x + bw / 2, b - bh * .5, bw * .3, bh * .17, 0, 0, TAU); g.fill(); g.fillStyle = '#0002'; g.fillRect(x + bw - 5, b - bh, 5, bh);
          }
          x += 7;
        }
      } else for (let x = 12; x < w - 22;) { const bw = book ? 9 + rnd() * 9 : 24 + rnd() * 16, bh = (rh - 18) * (book ? .78 + rnd() * .2 : .55 + rnd() * .4); if (x + bw > w - 10) break; g.fillStyle = goods[Math.floor(rnd() * 7)]; g.fillRect(x, b - bh, bw, bh); g.fillStyle = '#fff8'; g.fillRect(x + bw * .2, b - bh * (book ? .85 : .65), bw * .6, bh * (book ? .3 : .25)); g.fillStyle = '#0003'; g.fillRect(x + bw - 3, b - bh, 3, bh); x += bw + (book ? 1 : 4); }
      g.fillStyle = '#8a6040'; g.fillRect(4, b, w - 8, 7);
    }
  });
  const top = flat(0x7a5236), rack = t => { const m = lam(t); return [m, m, top, top, m, m]; };
  const sign = (w, h, bg, fg, t, s) => paint(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT(s); t.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (t.length - 1) / 2) * s * 1.35)); });

  const list = ROOMS.map(R => {
    const G = new THREE.Group(), X = R.col * C, Z = OUT * C; G.position.set(X, 0, Z); G.visible = false; scene.add(G);
    const put = (geo, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); G.add(o); return o; };
    const box = (x, z, w, d, h, m, y = 0) => { if (y < 1.2) solids.push([X + x, Z + z, X + x + w, Z + z + d]); return put(new THREE.BoxGeometry(w, h, d), m, x + w / 2, y + h / 2, z + d / 2); };
    const panel = (w, h, m, x, y, z, ry) => put(new THREE.PlaneGeometry(w, h), m, x, y, z, ry);
    const N = 0, So = Math.PI, W = Math.PI / 2, E = -Math.PI / 2;   // 북쪽 벽에 건 그림은 남쪽을 본다
    const T = { shop: ['#d9c7a2', '#8d6b48', '#b9ab95'], comic: ['#6f8073', '#4a3526', '#8a5c38'], wash: ['#bcd3d2', '#6f9797', '#d8dcd6'] }[R.id];
    const wall = lam(paint(512, 256, g => { g.fillStyle = T[0]; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < .5 ? '#ffffff0c' : '#0000000d'; g.fillRect(rnd() * 512, rnd() * 256, 3, 7); } if (R.id === 'wash') { g.fillStyle = '#ffffff50'; for (let x = 0; x < 512; x += 32) g.fillRect(x, 120, 2, 136); for (let y = 120; y < 256; y += 32) g.fillRect(0, y, 512, 2); } else { g.fillStyle = T[1]; g.fillRect(0, 186, 512, 70); g.fillStyle = '#0004'; for (let x = 0; x < 512; x += 26) g.fillRect(x, 186, 2, 70); } g.fillStyle = '#0006'; g.fillRect(0, 246, 512, 10); }));
    for (const [x, z, r] of [[S / 2, .01, N], [S / 2, S - .01, So], [.01, S / 2, W], [S - .01, S / 2, E]]) panel(S, H, wall, x, H / 2, z, r);
    const fl = tex(paint(256, 256, g => { g.fillStyle = T[2]; g.fillRect(0, 0, 256, 256); if (R.id === 'wash') { g.fillStyle = '#8fb0ae'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); } else if (R.id === 'comic') { for (let i = 0; i < 4; i++) { g.fillStyle = ['#0000', '#0002', '#fff1', '#0001'][i]; g.fillRect(i * 64, 0, 64, 256); g.fillStyle = '#0006'; g.fillRect(i * 64, 0, 2, 256); g.fillRect(i * 64, i * 61, 64, 2); } } else { g.strokeStyle = '#0003'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); } for (let i = 0; i < 1500; i++) { g.fillStyle = rnd() < .5 ? '#0001' : '#fff1'; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); } }), [5, 5]);
    put(new THREE.PlaneGeometry(S, S), new THREE.MeshLambertMaterial({ map: fl }), S / 2, .002, S / 2, 0, -Math.PI / 2);
    put(new THREE.PlaneGeometry(S, S), flat(0x8f8576), S / 2, H, S / 2, 0, Math.PI / 2);
    // 나가는 문과 밤 창문
    const night = new THREE.MeshBasicMaterial({ fog: false, map: tex(paint(256, 420, (g, w, h) => { g.fillStyle = '#4a3020'; g.fillRect(0, 0, w, h); const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#1b2f66'); a.addColorStop(1, '#3a3550'); g.fillStyle = a; g.fillRect(20, 20, w - 40, h - 130); g.fillStyle = '#ffc56ecc'; for (let i = 0; i < 9; i++) g.fillRect(30 + rnd() * 190, 150 + rnd() * 120, 5, 5); g.fillStyle = '#4a3020'; g.fillRect(w / 2 - 5, 0, 10, h - 110); g.fillRect(0, 140, w, 10); g.fillStyle = '#e0b765'; g.fillRect(w - 52, 200, 14, 56); })) });
    panel(1.15, 2.1, night, C / 2, 1.05, .03, N);
    panel(1.1, .3, new THREE.MeshBasicMaterial({ map: tex(sign(256, 70, '#1f5b3c', '#eafff0', ['나가는 곳'], 34)) }), C / 2, 2.32, .03, N);
    // 천장등
    for (const [x, z] of [[S * .3, S * .32], [S * .7, S * .7]]) { put(new THREE.BoxGeometry(1.2, .07, .22), new THREE.MeshBasicMaterial({ color: R.id === 'wash' ? 0xeaf6ff : 0xffe6b8 }), x, H - .05, z); lamps.push({ x: X + x, z: Z + z, y: H - .45, room: R, c: { shop: 0xffdfae, comic: 0xffc98a, wash: 0xe6f0ff }[R.id], p: R.id === 'comic' ? 9 : 11 }); }

    if (R.id === 'shop') {
      const wide = rack(shelf(900, 420, 4)), low = rack(shelf(512, 200, 2));
      box(0, 2.4, .5, 4, 1.9, wide); box(.9, S - .5, 5.2, .5, 1.9, wide); box(3.05, 2.9, .7, 2.1, .9, low);
      const ice = paint(512, 420, g => { const a = g.createLinearGradient(0, 0, 0, 420); a.addColorStop(0, '#eefaff'); a.addColorStop(1, '#a8d4ea'); g.fillStyle = a; g.fillRect(0, 0, 512, 420); for (let r = 0; r < 4; r++) { const b = 95 + r * 100; for (let i = 0; i < 17; i++) { g.fillStyle = ['#f5d46b', '#fff', '#d9634c', '#6fae6b', '#7a4a2c'][(i >> 1) % 5 ^ (r & 1)]; g.fillRect(16 + i * 29, b - 58, 20, 58); g.fillRect(21 + i * 29, b - 72, 10, 16); } g.fillStyle = '#7fa6b8'; g.fillRect(0, b, 512, 6); } g.fillStyle = '#39444c'; for (const x of [0, 166, 338, 502]) g.fillRect(x, 0, 10, 420); });
      box(S - .7, .7, .7, 3, 2, flat(0xcfd6da)); panel(2.9, 1.8, new THREE.MeshBasicMaterial({ map: tex(ice), color: 0xc8c8c8 }), S - .715, 1.02, 2.2, E);
      box(3.4, .45, 1.9, .65, .95, flat(0x8a5a36)); box(4.5, .55, .5, .42, .34, flat(0x33373d), .95); box(3.6, .6, .3, .3, .36, lam(sign(128, 128, '#f2c14e', '#7a2417', ['츄르', '있음'], 34)), .95);
      panel(1.5, .8, lam(sign(384, 200, '#fff3df', '#c9402f', ['외상 사절', '(고양이 제외)'], 44)), 4.4, 1.95, .03, N);
    } else if (R.id === 'comic') {
      const wide = rack(shelf(1024, 460, 5, 1)), half = rack(shelf(620, 460, 5, 1));
      box(0, 2.2, .4, 4.4, 2.2, wide); box(.7, S - .4, 5.4, .4, 2.2, wide); box(S - .4, .7, .4, 3, 2.2, half); box(3.2, 0, 1.9, .4, 2.2, half);
      const sofa = flat(0x9c3f35), wood = flat(0x7a4d2e);
      box(2.75, 2.6, .85, 2.2, .42, sofa); box(2.75, 2.6, .22, 2.2, .85, sofa); for (const z of [2.6, 4.62]) box(2.75, z, .85, .18, .6, sofa);
      box(3.85, 3.3, .5, .8, .4, wood); const book = lam(sign(128, 160, '#f2c14e', '#7a2417', ['냥', '왕'], 52)); [[.05, .1, .2], [.12, .42, -.3], [.1, .12, .5]].forEach(([x, z, r], i) => { const b = put(new THREE.BoxGeometry(.24, .035, .3), book, 4.05 + x, .42 + i * .036, 3.55 + z, r); });
      panel(1.1, .6, lam(sign(300, 160, '#f3e6c6', '#4a3526', ['한 권 500원', '낮잠 무료'], 34)), S - .03, 1.7, 4.8, E);
    } else {
      const drum = lam(paint(256, 256, g => { g.fillStyle = '#eef1f0'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#c9d2d2'; g.fillRect(0, 0, 256, 44); g.fillStyle = '#39505a'; g.fillRect(150, 12, 84, 20); for (const x of [28, 62]) { g.beginPath(); g.arc(x, 22, 11, 0, TAU); g.fill(); } for (const [r, c] of [[88, '#9fb0b3'], [74, '#1f3340'], [70, '#31566b']]) { g.fillStyle = c; g.beginPath(); g.arc(128, 148, r, 0, TAU); g.fill(); } goods.forEach((c, i) => { g.fillStyle = c + 'b0'; g.beginPath(); g.ellipse(88 + i * 14, 178 + (i % 3) * 12, 26, 15, i, 0, TAU); g.fill(); }); g.strokeStyle = '#fff9'; g.lineWidth = 7; g.beginPath(); g.arc(128, 148, 56, 3.5, 4.5); g.stroke(); }));
      for (let i = 0; i < 5; i++) for (const y of [0, .92]) box(.75 + i * .95, S - .8, .92, .8, .9, drum, y);
      const cloth = flat(0xf3efe6), wood = flat(0xb58a5c); box(2.9, 2.7, .9, 1.8, .8, wood);
      ['#f7ead2', '#e58aa4', '#8fb4d8', '#f2d06b'].forEach((c, i) => box(3.02 + (i % 2) * .38, 2.85 + (i >> 1) * .8, .34, .5, .13 + i * .05, flat(c), .8));
      box(0, 2.6, .7, 1.1, .5, wood); box(.05, 2.65, .6, 1, .16, cloth, .46);
      const line = z => { put(new THREE.BoxGeometry(2.6, .012, .012), flat(0x333333), S - 1.35, 2.3, z); ['#f7f2e6', '#7f9fd0', '#e58aa4', '#f2c14e'].forEach((c, i) => panel(.46, .6 + (i % 2) * .22, flat(c, { side: THREE.DoubleSide }), S - 2.4 + i * .62, 2 - (i % 2) * .11, z, 0)); }; line(1.1); line(2);
      panel(1.5, .7, lam(sign(420, 196, '#fff', '#2f6f86', ['건조기 위', '고양이 주의'], 48)), S - .03, 1.6, 4.4, E);
    }
    return { ...R, G, X, Z };
  });
  return { list, solids };
}
