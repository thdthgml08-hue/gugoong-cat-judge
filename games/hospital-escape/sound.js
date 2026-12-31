// 소리도 전부 코드로 만든다 (녹음 파일 없음)
const SND = (() => {
  let vol = 1, ac, out, rev, nb, drone, heartT = 0, tenseG, rainG; const S = {};
  const noise = () => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.loopStart = 0; return s; };
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  S.start = () => { if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8; out = ac.createGain(); out.gain.value = .85 * vol; out.connect(comp); comp.connect(ac.destination);
    const ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); let l = 0; for (let i = 0; i < b.length; i++) { const t = i / b.length; l += ((Math.random() * 2 - 1) - l) * (.7 - t * .6); b[i] = l * Math.pow(1 - t, 3.2); } } rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .8; rev.connect(rg); rg.connect(out);
    drone = ac.createGain(); drone.gain.value = .13; drone.connect(out); [36, 36.7, 54.3].forEach(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const l = ac.createBiquadFilter(); l.frequency.value = 120; o.connect(l); l.connect(drone); o.start(); });
    const r = noise(), rf = ac.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 700; rf.Q.value = .3; rainG = ac.createGain(); rainG.gain.value = .02; r.connect(rf); rf.connect(rainG); rainG.connect(out); r.start();
    tenseG = ac.createGain(); tenseG.gain.value = 0; tenseG.connect(rev); tenseG.connect(out); [466, 494, 523, 740, 784].forEach((f, i) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const L = ac.createOscillator(), lg = ac.createGain(); L.frequency.value = 5 + i * 1.3; lg.gain.value = 9; L.connect(lg); lg.connect(o.frequency); L.start(); const g = ac.createGain(); g.gain.value = .05; o.connect(g); g.connect(tenseG); o.start(); }); };
  // 마지막 인사 영상의 소리. 영상은 소리 없이 틀고 이걸 따로 튼다 (아이폰은 소리 있는 영상을 저절로 못 튼다)
  const lunB = {}, lunU = { lunge: new URL('./lunge.mp3', location.href), shard: new URL('./shard.mp3', location.href) }; S.loadLunge = k => { if (!ac || lunB[k]) return; fetch(lunU[k]).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b, d => { lunB[k] = d; }, () => {})).catch(() => {}); };
  S.lunge = k => { if (!ac || !lunB[k]) return; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = lunB[k]; g.gain.value = k === 'shard' ? .6 : .9; n.connect(g); g.connect(out); n.start(); };
  let byeB = null, byeN = null; S.loadBye = () => { if (!ac || byeB) return; fetch(new URL('./bye.mp3', location.href)).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b, d => { byeB = d; }, () => {})).catch(() => {}); };
  S.bye = at => { if (!ac || !byeB || byeN || at >= byeB.duration) return false; const n = byeN = ac.createBufferSource(), g = ac.createGain(); n.buffer = byeB; g.gain.value = .75; n.connect(g); g.connect(out); n.onended = () => { if (byeN === n) byeN = null; }; n.start(0, at); rainG.gain.setTargetAtTime(.004, ac.currentTime, .4); drone.gain.setTargetAtTime(.01, ac.currentTime, .4); return true; };
  S.byeOff = () => { if (byeN) { try { byeN.stop(); } catch (e) {} byeN = null; } if (ac) { rainG.gain.setTargetAtTime(.02, ac.currentTime, .6); drone.gain.setTargetAtTime(.13, ac.currentTime, .6); } };
  S.stop = () => ac && ac.suspend();
  S.wake = () => ac && ac.resume();
  S.state = () => ac ? ac.state : 'none';
  const at = p => { if (!p) return out; const n = ac.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'exponential'; n.refDistance = 1.6; n.rolloffFactor = 1.5; n.positionX ? (n.positionX.value = p.x, n.positionY.value = p.y || 1.2, n.positionZ.value = p.z) : n.setPosition(p.x, 1.2, p.z); n.connect(out); const s = ac.createGain(); s.gain.value = .45; n.connect(s); s.connect(rev); return n; };
  // 휴대폰 스피커에서도 배경에 안 묻히게 키운 소리
  const loud = (p, k) => { const g = ac.createGain(); g.gain.value = k; g.connect(at(p)); return g; };
  S.listener = (p, yaw) => { if (!ac) return; const l = ac.listener, x = -Math.sin(yaw), z = -Math.cos(yaw); if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = x; l.forwardY.value = 0; l.forwardZ.value = z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(x, 0, z, 0, 1, 0); } };
  const hit = (dst, f, q, v, d, type = 'bandpass', dl = 0) => { const t = ac.currentTime + dl, s = noise(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, .004, v, d); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 2); s.stop(t + d + .1); };
  const tone = (dst, type, f0, f1, v, a, d, dl = 0) => { const t = ac.currentTime + dl, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, v, d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + a + d + .1); };
  const w = f => (...a) => { if (ac && ac.state === 'running') f(...a); };
  S.step = w(v => { hit(out, 130 + Math.random() * 60, 1.2, v * 1.5, .09); hit(out, 1700 + Math.random() * 900, .8, v * .14, .05); hit(rev, 300, 1, v * .5, .08); });
  S.mirror = w(() => { tone(out, 'sine', 1480, 1460, .1, .01, .8); tone(out, 'sine', 2230, 2200, .05, .01, .6); });
  S.giggle = w(p => { const d = loud(p, 3.2), b = 620 + Math.random() * 90; for (let i = 0; i < 5; i++) tone(d, 'triangle', b * (1.25 - i * .06), b * (.95 - i * .05), .34, .012, .085, i * .135); });
  S.kidStep = w(p => { const d = loud(p, 3.5); hit(d, 420, 1.6, .7, .07); hit(d, 2300, 2, .2, .04); });
  S.shriek = w((p, k = 1) => { const d = at(p); [1320, 1395, 1760, 2210].forEach((f, i) => { tone(d, 'sawtooth', f * .7, f * 1.25, .34 * k, .05, 1.5, i * .02); }); hit(d, 3600, 1.2, 1.2 * k, 1.4); tone(out, 'sine', 3100, 2900, .05 * k, .2, 4); });
  S.crawl = w(p => { const d = loud(p, 9); hit(d, 3100, 3, .5, .05); hit(d, 1500, 4, .55, .07); });
  S.volume = v => { vol = v; if (out) out.gain.value = .85 * v; };
  S.drop = w(p => { const d = at(p); hit(d, 90, .8, 3, .3); hit(d, 900, 1, 1, .12); });
  S.ghostStep = w((p, run) => { const d = loud(p, 8); hit(d, 240, 1.4, run ? 2 : 1.1, .1); hit(d, 2600, .7, .25, .12); });
  S.ghostVoice = w((p, k) => { const d = loud(p, k ? 1.3 : 2), t = ac.currentTime; const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createOscillator(), ag = ac.createGain(); o.type = 'sawtooth'; const b = k ? 240 : 92 + Math.random() * 30; o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * (k ? 1.7 : .72), t + 1.6); am.type = 'square'; am.frequency.value = 19 + Math.random() * 10; ag.gain.value = .5; am.connect(ag); ag.connect(g.gain); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 2.5; const e = ac.createGain(); env(e, t, .35, k ? 1.6 : .9, 1.3); o.connect(f); f.connect(g); g.connect(e); e.connect(d); o.start(); am.start(); o.stop(t + 1.8); am.stop(t + 1.8); hit(d, 1400, .6, .35, 1.4); });
  S.door = w((p, slam) => { const d = at(p); if (slam) { hit(d, 95, .8, 5, .35); hit(d, 700, .6, 2, .16); return; } for (let i = 0; i < 9; i++) tone(d, 'sawtooth', 210 + Math.random() * 240 + i * 14, 190 + Math.random() * 200, .09, .02, .07, i * .075 + Math.random() * .03); hit(d, 1800, 3, .4, .05); });
  S.locker = w(() => { hit(out, 340, 3, .8, .2); hit(out, 1300, 5, .3, .3); hit(rev, 500, 2, .5, .2); });
  S.pick = w(() => { [2100, 2900, 3700, 2500].forEach((f, i) => tone(out, 'sine', f, f * .97, .07, .003, .28, i * .055)); hit(rev, 4000, 4, .3, .1); });
  S.paper = w(() => { for (let i = 0; i < 4; i++) hit(out, 3000 + Math.random() * 2500, .7, .16, .07, 'bandpass', i * .06); });
  S.shutter = w(() => { hit(out, 3400, 2.5, 1.1, .03); hit(out, 1500, 2, .9, .05, 'bandpass', .07); for (let i = 0; i < 12; i++) hit(out, 2100 + i * 40, 6, .16, .03, 'bandpass', .3 + i * .055); });
  S.ready = w(() => tone(out, 'sine', 1900, 2500, .05, .02, .3));
  S.bell = w(p => { const d = p ? loud(p, 4) : out; [0, .5].forEach((q, i) => { tone(d, 'sine', 1180 - i * 60, 1170 - i * 60, .3, .004, 1.8, q); tone(d, 'sine', 2790, 2770, .12, .004, 1, q); }); });
  S.click = w(() => hit(out, 2600, 2, .35, .025));
  S.sting = w(() => { [98, 104, 208, 622, 659, 698].forEach(f => tone(out, 'sawtooth', f, f * .93, .11, .01, 1.7)); hit(out, 90, .7, 1.6, .6); });
  S.scream = w((k = 1) => { const t = ac.currentTime, sh = ac.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 5); sh.curve = c; const g = ac.createGain(); env(g, t, k < 1 ? .25 : .015, .55 * k, 1.7); sh.connect(g); g.connect(out); g.connect(rev); [710, 762, 1130, 1490].forEach((f, i) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .6, t); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + .14); o.frequency.exponentialRampToValueAtTime(f * .55, t + 1.6); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 31 + i * 7; lg.gain.value = f * .1; l.connect(lg); lg.connect(o.frequency); const q = ac.createGain(); q.gain.value = .22; o.connect(q); q.connect(sh); o.start(); l.start(); o.stop(t + 1.8); l.stop(t + 1.8); }); hit(out, 2300, .5, .8, 1.2); hit(out, 70, .7, 2.5, .8); });
  S.heart = w(v => { [0, .17].forEach(d => tone(out, 'sine', 62, 38, v, .01, .15, d)); });
  S.breath = w(v => { hit(out, 900, .8, v, .5); hit(out, 600, .8, v * .7, .6, 'bandpass', .75); });
  S.phone = w(p => { const d = at(p); for (let r = 0; r < 4; r++) for (let i = 0; i < 18; i++) tone(d, 'square', i % 2 ? 1050 : 880, i % 2 ? 1050 : 880, .3, .003, .04, r * 2.2 + i * .05); });
  // 저승사자가 나타날 때: 땅이 울리는 낮은 굉음과 쇠가 우는 듯한 긴 울림
  S.boom = w((k = 1) => { hit(out, 70, .4, 1.9 * k, 3.6 * k, 'lowpass'); hit(rev, 150, .6, 1.1 * k, 2.4 * k, 'lowpass', .05); tone(out, 'sine', 64, 27, .8 * k, .02, 3.4 * k); [87, 92.5, 131, 138].forEach((f, i) => { tone(rev, 'sawtooth', f, f * .72, .16 * k, .5 + i * .12, 3.2 * k); tone(out, 'triangle', f * 2, f * 1.42, .12 * k, .3 + i * .1, 2.8 * k); }); });
  S.thunder = w(() => { hit(out, 80, .4, 1.4, 3.2, 'lowpass'); hit(out, 160, .5, .5, 1.6, 'lowpass', .35); });
  S.whisper = w(p => { const d = loud(p, 4); for (let i = 0; i < 9; i++) hit(d, 1700 + Math.random() * 3000, 3.5, .9, .1 + Math.random() * .1, 'bandpass', i * .16 + Math.random() * .06); });
  S.wheel = w(p => { const d = at(p); for (let i = 0; i < 12; i++) tone(d, 'triangle', 900 + (i % 3) * 180, 760, .3, .03, .12, i * .21); hit(d, 200, .8, .8, 2.4); });
  S.buzz = w(p => { const d = at(p); tone(d, 'sawtooth', 120, 118, .16, .01, .16); hit(d, 5000, 2, .4, .03); });
  S.chain = w(() => { for (let i = 0; i < 4; i++) hit(out, 2500 + Math.random() * 3000, 6, .8, .1, 'bandpass', i * .05); hit(rev, 3000, 3, .6, .1); });
  S.alarm = w(p => { const d = at(p); for (let i = 0; i < 14; i++) { tone(d, 'square', i % 2 ? 2350 : 2050, i % 2 ? 2350 : 2050, .3, .002, .03, i * .055); } hit(d, 4200, 5, .8, .5); });
  S.seal = w(() => { [196, 294, 392, 588].forEach((f, i) => tone(out, 'sine', f, f, .16, .01, 1.8, i * .05)); hit(rev, 5200, 3, .7, .7); hit(out, 110, .8, 1.6, .5); });
  // 병실 심장 모니터: 멀리서 들리는 삐 소리
  S.beep = w((v, k = 1) => { tone(out, 'sine', 940 * k, 940 * k, v, .008, .13); tone(rev, 'sine', 940 * k, 940 * k, v * 1.6, .008, .16); });
  // 목소리 흉내: 톱니파를 입 모양(공명) 두 개로 거른다. f 는 높낮이 [시간, Hz], m 은 입 모양 [시간, Hz]
  const vox = (dst, f, m, v, len, dl = 0, vib = 5, dep = 9, m2 = 2.4) => { const t = ac.currentTime + dl, o = ac.createOscillator(), L = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(); o.type = 'sawtooth'; f.forEach(([a, h], i) => i ? o.frequency.linearRampToValueAtTime(h, t + a) : o.frequency.setValueAtTime(h, t)); L.frequency.value = vib; lg.gain.value = dep; L.connect(lg); lg.connect(o.frequency);
    [[1, 5, 1], [m2, 7, .55]].forEach(([k, q, a]) => { const b = ac.createBiquadFilter(), bg = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; m.forEach(([c, h], i) => i ? b.frequency.linearRampToValueAtTime(h * k, t + c) : b.frequency.setValueAtTime(h * k, t)); bg.gain.value = a; o.connect(b); b.connect(bg); bg.connect(g); });
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + len * .22); g.gain.setValueAtTime(v, t + len * .55); g.gain.linearRampToValueAtTime(.0001, t + len); g.connect(dst); o.start(t); L.start(t); o.stop(t + len + .05); L.stop(t + len + .05); };
  // 창문을 손가락으로 탁, 탁. 마지막은 조금 세게
  S.knock = w(p => { const d = at(p), n = 2 + (Math.random() * 3 | 0); let t = 0; for (let i = 0; i < n; i++) { const k = i === n - 1 ? 1.35 : .8 + Math.random() * .25; hit(d, 1250 + Math.random() * 120, 7, 5 * k, .06, 'bandpass', t); hit(d, 2850, 9, 2.4 * k, .1, 'bandpass', t); hit(d, 210, 1.5, 2 * k, .07, 'bandpass', t); t += .3 + Math.random() * .1 + (i === n - 2 ? .28 : 0); } });
  // 구슬픈 울음: 길게 내려가는 소리, 훌쩍임
  S.sob = w(p => { const d = at(p), b = 330 + Math.random() * 60; let t = 0; [1.9, 1.5, 2.3].forEach((l, i) => { vox(d, [[0, b * .92], [l * .25, b * (1.22 - i * .05)], [l, b * .74]], [[0, 520], [l * .3, 760], [l, 430]], 2.9, l, t, 5.6, 11); t += l + .12; for (let q = 0; q < 2 + i % 2; q++) { hit(d, 1900 + q * 260, 2.2, .5, .1, 'bandpass', t); t += .19; } t += .35; }); });
  // 고양이: 보통 야옹, 가끔 길게 우는 소리
  S.meow = w((p, long) => { const d = at(p), b = 540 + Math.random() * 130; if (!long) return vox(d, [[0, b * .85], [.16, b * 1.3], [.4, b * 1.18], [.78, b * .72]], [[0, 700], [.2, 1500], [.45, 1250], [.78, 620]], 3.8, .78, 0, 7, 7, 2); vox(d, [[0, b * .6], [.7, b * .95], [1.5, b * 1.12], [2.3, b * .58]], [[0, 520], [.8, 1150], [1.6, 1350], [2.3, 560]], 2.6, 2.3, 0, 6.5, 17, 2); vox(d, [[0, b * .64], [.6, b * 1.02], [1.3, b * .6]], [[0, 560], [.6, 1300], [1.3, 560]], 2.2, 1.3, 2.75, 7, 14, 2); });
  S.tick = w(p => hit(at(p), 3600, 7, .9, .03));
  S.tense = v => { if (tenseG) tenseG.gain.setTargetAtTime(v * .5, ac.currentTime, .4); };
  return S;
})();
