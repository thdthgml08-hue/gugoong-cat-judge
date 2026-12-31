// 게임 규칙 담당: 자원, 짓기, 연구, 목표, 저장.
{
  const $ = i => document.getElementById(i), P = Planet, KEY = 'planet-tycoon-1', esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const fmt = n => n >= 10000 ? (n / 10000).toFixed(1) + '만' : String(Math.floor(n));
  let S = null, W = WORLDS[0], tab = 'build', sel = null, rate = {}, env = {}, harmony = 0, busy = false, seedPick = 7, acc = 0, sig = '';
  const tiles = P.tiles || [];

  // 소리
  let ac; const beep = (...f) => { if (!S || S.mute) return; try { ac ??= new AudioContext(); f.forEach((q, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .08; o.type = 'triangle'; o.frequency.value = q; g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .26); }); } catch (e) {} };
  let tt; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); };
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };
  const log = s => { S.log.unshift([Math.floor(S.time), s]); S.log.length = Math.min(S.log.length, 40); };

  // 계산
  const all = k => tiles.filter(t => t.b && t.b.t === k), has = id => S.tech.includes(id), pop = () => Math.floor(all('village').reduce((s, t) => s + t.b.pop, 0));
  const costOf = k => { const b = BUILD[k], n = all(k).length, o = {}; for (const r in b.cost) o[r] = Math.round(b.cost[r] * b.grow ** n); return o; };
  const upCost = b => { const o = {}; for (const r in BUILD[b.t].cost) o[r] = Math.round(BUILD[b.t].cost[r] * (b.l === 1 ? 3 : 8)); return o; };
  const can = c => Object.keys(c).every(r => S.res[r] >= c[r]);
  const pay = (c, s = -1) => { for (const r in c) S.res[r] = Math.max(0, S.res[r] + s * c[r]); };
  const near = (t, k) => t.nb.filter(i => tiles[i].b && tiles[i].b.t === k).length;
  function bonus(t, k) { if (k === 'sun') return 1 + .15 * near(t, 'sun'); if (k === 'mine') return t.type === 'rock' ? 2 : 1; if (k === 'village') return t.nb.some(i => tiles[i].type === 'sea') ? 1.4 : 1; if (k === 'lab') return near(t, 'village') ? 1.5 : 1; return 1; }
  function calc() {
    rate = { E: .3, M: .2, B: 0, K: 0 }; env = { ...W.base };
    for (const t of tiles) { if (!t.b) continue; const b = BUILD[t.b.t], l = LEVEL[t.b.l];
      for (const e in b.env) env[e] += b.env[e] * l * (has('tower') ? 1.3 : 1); for (const e in b.load) env[e] -= b.load[e] * (has('soft') ? .5 : 1); }
    for (const e in env) env[e] = Math.max(0, Math.min(100, env[e])); const v = Object.values(env); harmony = (v.reduce((a, b) => a + b) / 3 + Math.min(...v)) / 2;
    for (const t of tiles) { if (!t.b) continue; const k = t.b.t, b = BUILD[k]; for (const r in b.out) { let x = b.out[r] * LEVEL[t.b.l] * bonus(t, k) * (W.bonus[r] || 1); if (has(k)) x *= 1.5; if (has('all')) x *= 1.25; if (k === 'nest') x *= .4 + harmony / 80; if (k === 'village') x *= .3 + .7 * t.b.pop / cap(t); rate[r] += x; } }
  }
  const cap = t => 30 * LEVEL[t.b.l] * (has('home') ? 2 : 1);
  function blocked(t, k) { const b = BUILD[k];
    if (b.one && all(k).length) return '이미 하나 있어'; if (b.where === 'sea' ? t.type !== 'sea' : t.type === 'sea') return b.where === 'sea' ? '낮은 땅에만 지을 수 있어' : '물이 찰 자리라 못 지어';
    if (b.where === 'live' && t.live < .5) return '살아난 땅에만 돼. 생명 둥지 옆을 봐'; if (b.need && harmony < b.need) return `조화 ${b.need}%가 필요해 (지금 ${Math.floor(harmony)}%)`; if (b.pop && pop() < b.pop) return `주민 ${b.pop}명이 필요해 (지금 ${pop()}명)`; return ''; }
  const quest = () => QUESTS[S.q];
  const want = () => { const q = quest(); if (!q) return null; if (q.env || q.b && BUILD[q.b].need > harmony) return { heat: 'heat', air: 'air', sea: 'spring' }[Object.keys(env).sort((a, b) => env[a] - env[b])[0]]; return q.b || (q.tech && !all('lab').length ? 'lab' : null); };

  // 매 순간
  function tick(dt) {
    S.time += dt; calc(); for (const r in rate) S.res[r] += rate[r] * dt;
    for (const t of all('village')) t.b.pop = Math.min(cap(t), t.b.pop + dt * (.35 + t.b.pop * .012) * harmony / 60);
    acc += dt; if (acc >= 1) { acc -= 1; slow(); }
    const q = quest(); if (q && (q.tech ? S.tech.length >= q.tech : q.env ? harmony >= q.env : q.pop ? pop() >= q.pop : all(q.b).length >= q.n)) { pay(q.r, 1); S.q++; const r = Object.keys(q.r).map(k => `${RES[k]} +${q.r[k]}`).join(', '); if (r) toast('목표 달성! ' + r); log('목표 달성: ' + q.t); beep(523, 659, 784); if (q.b === 'wonder') ending(); }
  }
  function slow() {
    const sp = has('root') ? .08 : .04;
    if (harmony >= 20) for (const t of tiles) if (t.type !== 'sea' && t.live < 1) { if (t.b && t.b.t === 'nest') t.live = Math.min(1, t.live + .2); else if (t.nb.some(i => tiles[i].live >= 1)) t.live = Math.min(1, t.live + sp * harmony / 60); }
    if (S.time > S.nextStar && !S.star) { const o = tiles.filter(t => t.type !== 'sea' && !t.b); if (o.length) { const t = o[Math.random() * o.length | 0]; S.star = t.i + 1; P.star(t, true); if (has('star')) setTimeout(() => S && S.star === t.i + 1 && grab(t), 2500); else toast('별똥별이 떨어졌어! 찾아서 눌러 봐'); } S.nextStar = S.time + 45 + Math.random() * 30; }
    if (S.time > S.nextEv && !busy) { S.nextEv = S.time + 90 + Math.random() * 60; const o = EVENTS.filter((e, i) => i !== S.lastEv && (!e.folk || pop() > 0)), e = o[Math.random() * o.length | 0]; S.lastEv = EVENTS.indexOf(e); event(e); }
    world();
  }
  function world() { P.paint(env.heat / 100); P.plants(); P.setEnv({ sea: env.sea / 100, air: env.air / 100 }); P.people(Math.min(36, Math.ceil(pop() / 9)), Math.min(6, Math.floor(pop() / 70))); }
  function grab(t) { S.star = 0; P.star(t, false); const m = (has('star') ? 2 : 1) * (1 + S.q * .35), g = { M: Math.round(25 * m), E: Math.round(25 * m) }; pay(g, 1); beep(880, 1175); toast(`별똥별 줍기! 에너지 +${g.E}, 광물 +${g.M}`); }

  // 카드
  function card(html, on) { busy = true; $('card').innerHTML = html; $('card').hidden = false; $('card').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; busy = false; $('card').hidden = true; on(+b.dataset.i); }; $('card').querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); }
  const fill = s => s.replace('{folk}', W.folk);
  function event(e) { beep(440, 554); card(`<h2>${fill(e.t)}</h2><p>${fill(e.d)}</p>` + e.a.map(([n, g], i) => { const c = Object.fromEntries(Object.entries(g).filter(x => x[1] < 0).map(([k, v]) => [k, -v])); return `<button data-i="${i}" ${can(c) ? '' : 'disabled'}>${n}</button>`; }).join(''), i => { const g = e.a[i][1]; pay(g, 1); log(`${fill(e.t)}: ${e.a[i][0]}`); const r = Object.keys(g).filter(k => g[k] > 0).map(k => `${RES[k]} +${g[k]}`).join(', '); if (r) toast(r); }); }
  function ending() { const m = Math.floor(S.time / 60); log('별씨앗 탑 완성'); beep(523, 659, 784, 1047);
    card(`<h1>별이 깨어났어</h1><p>${josa(W.folk, '이', '가')} 탑 꼭대기에서 별씨앗을 쏘아 올렸어. 텅 빈 돌덩이였던 ${esc(S.name)}의 노래가 이제 은하 곳곳에서 들려.</p><p>${m}분 만에 주민 ${pop()}명, 조화 ${Math.floor(harmony)}%.</p><button class="go" data-i="0">계속 키우기</button><button data-i="1">새 별 고르기</button>`, i => i && home()); }

  // 화면
  const costHtml = c => `<span class="cost">${Object.keys(c).map(r => `<span class="${S.res[r] < c[r] ? 'no' : ''}"><i class="${r}"></i>${fmt(c[r])}</span>`).join('')}</span>`;
  function hud() {
    $('top').innerHTML = Object.keys(RES).map(r => `<div class="res"><i class="${r}"></i><span><b>${fmt(S.res[r])}</b><small>${RES[r]} +${rate[r].toFixed(1)}</small></span></div>`).join('') + `<div class="res"><span><b>${pop()}명</b><small>${W.folk}</small></span></div>`;
    $('env').innerHTML = [...Object.keys(ENV).map(e => [ENV[e], env[e]]), ['조화', harmony]].map(([n, v]) => `<div>${n}<span>${Math.floor(v)}%</span><i class="bar"><i style="width:${v}%"></i></i></div>`).join('');
    const q = quest(); $('qt').textContent = q ? q.t : '이제 이 별은 네 마음대로야. 실컷 키워 봐!'; $('hint').hidden = !q; $('hint').textContent = q && q.tech && all('lab').length ? '연구 보기' : '자리 추천';
  }
  const KIND = { land: '들판', sea: '낮은 땅', rock: '산' };
  function body() {
    let h = '';
    if (tab === 'build') {
      if (!sel) h = `<p>행성에서 타일 하나를 눌러 봐. 끌면 돌아가고, 두 손가락이나 휠로 확대돼.</p>`;
      else if (sel.b) { const b = sel.b, d = BUILD[b.t], out = Object.keys(d.out || {}).map(r => `${RES[r]} +${(d.out[r] * LEVEL[b.l] * bonus(sel, b.t)).toFixed(1)}`).concat(Object.keys(d.env || {}).map(e => `${ENV[e]} +${Math.round(d.env[e] * LEVEL[b.l])}%`)).join(', ');
        h = `<h2>${d.name}${d.one ? '' : ` ${b.l}단계`}</h2><p class="dim">${d.desc}</p>${out ? `<p>기본 생산: ${out}</p>` : ''}${b.t === 'village' ? `<p>${W.folk} ${Math.floor(b.pop)}명 / 최대 ${Math.floor(cap(sel))}명</p>` : ''}<div class="list">`;
        if (!d.one) { const c = upCost(b); h += b.l < 3 ? `<button class="it" data-up="1" ${can(c) ? '' : 'disabled'}><h3>${b.l + 1}단계로 올리기 ${costHtml(c)}</h3><p>생산이 ${(LEVEL[b.l + 1] / LEVEL[b.l]).toFixed(1)}배</p></button>` : '<p>최고 단계야!</p>'; h += `<button data-del="1">허물기 (절반 돌려받아)</button>`; } h += '</div>'; }
      else { const w = want(); h = `<h2>${KIND[sel.type]}${sel.live >= .5 ? ', 살아난 땅' : ''}</h2><div class="list">`; const ks = Object.keys(BUILD).filter(k => (BUILD[k].where === 'sea') === (sel.type === 'sea') && !(BUILD[k].one && all(k).length)).sort((a, b) => (b === w) - (a === w));
        h += ks.map(k => { const c = costOf(k), y = blocked(sel, k), x = bonus(sel, k); return `<button class="it ${k === w ? 'rec' : ''}" data-b="${k}" ${y || !can(c) ? 'disabled' : ''}><h3>${BUILD[k].name} ${costHtml(c)}</h3><p class="${y ? 'why' : ''}">${y || BUILD[k].desc + (x > 1 ? ` 이 자리는 +${Math.round(x * 100 - 100)}%!` : '')}</p></button>`; }).join('') + '</div>'; }
    } else if (tab === 'tech') h = `<p class="dim">지식은 별 관측소와 마을에서 나와.</p><div class="list">${TECH.map(t => { const d = has(t.id); return `<button class="it" data-k="${t.id}" ${d || S.res.K < t.k ? 'disabled' : ''}><h3>${t.name} ${d ? '배움' : costHtml({ K: t.k })}</h3><p>${t.desc}</p></button>`; }).join('')}</div>`;
    else h = `<p>${esc(S.name)}에서 ${Math.floor(S.time / 60)}분째.</p><div class="list">${S.log.map(([t, s]) => `<p><b>${Math.floor(t / 60)}분</b> ${esc(s)}</p>`).join('')}<button data-home="1">다른 별 고르기</button></div>`;
    if (h !== sig) { const a = document.activeElement, k = $('body').contains(a) && a.dataset ? Object.entries(a.dataset)[0] : null; sig = h; $('body').innerHTML = h; if (k) $('body').querySelector(`[data-${k[0]}="${k[1]}"]`)?.focus({ preventScroll: true }); }
  }
  const draw = () => { calc(); hud(); body(); };
  const setTab = t => { tab = t; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); body(); $('body').scrollTop = 0; };
  function pickTile(t) { if (!S) return; if (S.star === t.i + 1) grab(t); sel = t; P.select(t); setTab('build'); draw(); }

  $('body').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.b) { const c = costOf(d.b); if (blocked(sel, d.b) || !can(c)) return; if (S.star === sel.i + 1) grab(sel); pay(c); sel.b = { t: d.b, l: 1, pop: 0 }; P.build(sel); beep(392, 523); log(`${BUILD[d.b].name} 완성`); }
    else if (d.up) { const c = upCost(sel.b); if (!can(c)) return; pay(c); sel.b.l++; P.build(sel); beep(523, 698); }
    else if (d.del) { const c = BUILD[sel.b.t].cost; for (const r in c) S.res[r] += c[r] / 2; sel.b = null; P.build(sel); }
    else if (d.k) { const t = TECH.find(t => t.id === d.k); if (S.res.K < t.k || has(t.id)) return; S.res.K -= t.k; S.tech.push(t.id); beep(659, 880); log('연구 완료: ' + t.name); }
    else if (d.home) return home(); calc(); world(); draw(); save(); });
  $('tabs').addEventListener('click', e => e.target.dataset.t && setTab(e.target.dataset.t));
  $('hint').addEventListener('click', () => { const q = quest(); if (!q) return; const k = want(); if (!k) return setTab('tech');
    const lift = q.pop && !BUILD[k].env && all(k).filter(t => t.b.l < 3).sort((a, b) => a.b.l - b.b.l)[0]; if (lift) { P.look(lift); return pickTile(lift); }
    const f = t => bonus(t, k) * 3 + (k !== 'mine' && t.type === 'rock' ? -2 : 0) + (k !== 'village' && k !== 'nest' && t.live ? -1 : 0) + (sel ? t.n.dot(sel.n) : t.n.z) * 1.5, b = BUILD[k], o = tiles.filter(t => !t.b && (b.where === 'sea' ? t.type === 'sea' : t.type !== 'sea') && (b.where !== 'live' || t.live >= .5)).sort((a, b) => f(b) - f(a))[0];
    if (!o) return toast('살아난 땅이 아직 없어. 생명 둥지를 기다려 봐'); P.look(o); pickTile(o); });
  $('spd').addEventListener('click', () => { S.spd = { 1: 2, 2: 4, 4: 0, 0: 1 }[S.spd]; label(); });
  $('snd').addEventListener('click', () => { S.mute = !S.mute; label(); beep(660); });
  const label = () => { $('spd').textContent = S.spd ? S.spd + '배속' : '멈춤'; $('snd').textContent = S.mute ? '소리 끔' : '소리 켬'; };

  // 저장
  const pack = () => S && { ...S, at: Date.now(), tiles: tiles.map(t => [Math.round(t.live * 100) / 100, t.b && [t.b.t, t.b.l, Math.round(t.b.pop)]]) };
  const save = () => { try { if (S) localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) {} };
  const saved = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.tiles && WORLDS.some(w => w.id === d.w) ? d : null; } catch (e) { return null; } };
  function theme(w) { const s = document.documentElement.style;['bg', 'pan', 'key', 'ac', 'on'].forEach((k, i) => s.setProperty('--' + k, w.ui[i])); }
  function preview(w) { W = w; theme(w); P.init(w, seedPick); P.setEnv({ sea: .75, air: .6 }); tiles.forEach(t => t.live = t.type !== 'sea' && t.v > -1 ? 1 : 0); P.paint(1); P.plants(); $('nm').value = w.name; $('worlds').innerHTML = WORLDS.map(x => `<button class="it" data-w="${x.id}" aria-pressed="${x === w}"><h3>${x.title} ${x.name}</h3><p>${x.desc}</p></button>`).join(''); }
  function home() { save(); S = null; sel = null; $('card').hidden = true; busy = false; for (const i of ['top', 'env', 'play']) $(i).hidden = true; $('start').hidden = false; seedPick = 1 + Math.random() * 1e9 | 0; $('load').hidden = !saved(); preview(W); }
  function enter(d) { const { tiles: old, at, ...st } = d; S = st; W = WORLDS.find(w => w.id === S.w); theme(W); P.init(W, S.seed); sel = null; sig = '';
    if (old) old.forEach(([l, b], i) => { const t = tiles[i]; t.live = l; if (b && BUILD[b[0]]) { t.b = { t: b[0], l: b[1], pop: b[2] }; P.build(t, false); } }); if (S.star) P.star(tiles[S.star - 1], true);
    $('start').hidden = true; for (const i of ['top', 'env', 'play']) $(i).hidden = false; $('pn').textContent = S.name; calc(); world(); label(); setTab('build'); draw();
    const away = at ? Math.min(7200, (Date.now() - at) / 1000) : 0; if (away > 60) { for (const r in rate) S.res[r] += rate[r] * away * .5; toast(`자리를 비운 ${Math.floor(away / 60)}분 동안 자원이 쌓였어`); draw(); } }
  $('worlds').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { preview(WORLDS.find(w => w.id === b.dataset.w)); $('worlds').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } });
  $('begin').addEventListener('click', () => { const go = () => { enter({ w: W.id, name: $('nm').value.trim() || W.name, seed: seedPick, res: { E: 60, M: 60, B: 0, K: 0 }, tech: [], q: 0, time: 0, spd: 1, mute: false, nextStar: 30, nextEv: 80, lastEv: -1, star: 0, log: [] }); log('초지능이 눈을 떴어'); save(); };
    if (saved()) card('<h2>새로 시작할까?</h2><p>전에 키우던 별은 사라져.</p><button class="go" data-i="1">새로 시작</button><button data-i="0">돌아가기</button>', i => i && go()); else go(); });
  $('load').addEventListener('click', () => { const d = saved(); if (d) enter(d); });

  if (!P.ok) { $('start').innerHTML = '<h1>3D를 켤 수 없어</h1><p>이 브라우저에서 WebGL이 꺼져 있어. 다른 브라우저로 열거나, 설정에서 하드웨어 가속을 켜 줘.</p>'; }
  else {
    P.tap(pickTile); let lt = performance.now(), n = 0;
    setInterval(() => { const t = performance.now(), dt = Math.min(1, (t - lt) / 1000); lt = t; if (!S || busy) return; for (let i = 0; i < S.spd; i++) if (!busy) tick(dt); draw(); if (++n % 20 === 0) save(); }, 250);
    addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => document.hidden && save());
    window.claude?.hot?.snapshot?.(() => ({ save: pack() }));
    const boot = d => { home(); if (d && d.save) enter(d.save); }; window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
  }
}
