const $ = i => document.getElementById(i);
const TURNS = 12, LIMIT = 10, EYE = 1.5;
const SND = { meow: '../../assets/sounds/cat-meow.mp3', purr: '../../assets/sounds/cat-purr.mp3' };
const RATE = { kkami: 1.5, snow: 1.15, siam: .78 };          // 목소리 높이
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = v => Math.max(0, Math.min(100, v));
const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* ---------- 저장: 치즈 엔딩은 2D판과 같은 수첩을 쓴다 ---------- */
const KEY = { cheese: 'alleycat.ends', tux: 'alleycat.ends.tux', button: 'alleycat.ends.button', mist: 'alleycat.ends.mist', kkami: 'alleycat.ends.kkami', snow: 'alleycat.ends.snow', siam: 'alleycat.ends.siam' }, found = {};
let sound = true;
for (const c in CATS) { try { found[c] = JSON.parse(localStorage.getItem(KEY[c]) || '[]').filter(k => CATS[c].ends[k]); } catch (e) { found[c] = []; } }
try { sound = localStorage.getItem('alleycat.snd') !== '0'; BOT.on = localStorage.getItem('alleycat.bot') !== '0'; } catch (e) {}
const total = () => { const n = f => Object.keys(CATS).reduce((s, c) => s + f(c), 0); return `엔딩 ${n(c => found[c].length)}/${n(c => Object.keys(CATS[c].ends).length)}`; };
function showMenu() { $('found').textContent = total(); $('snd').textContent = sound ? '소리 켬' : '소리 끔'; $('botOn').textContent = BOT.on ? '방해꾼 켬' : '방해꾼 끔'; }

/* ---------- 소리: 가까울수록 크게, 고양이가 있는 쪽에서 ---------- */
let ac = null; const buf = {}, playing = new Set();
function wake() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A();
    for (const k in SND) fetch(SND[k]).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(b => { buf[k] = b; }).catch(() => {});
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
function play(k, vol = .6, pan = 0, rate = 1) {
  if (!sound || !ac) return;
  if (!buf[k]) { const a = new Audio(SND[k]); a.volume = Math.min(1, vol); a.play().catch(() => {}); return; }   // 파일을 바로 연 경우
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(ac.destination); } else g.connect(ac.destination);
  playing.add(s); s.onended = () => playing.delete(s); s.start();
}
// 아이폰 앱에서만 울리는 진동: 맞히면 톡, 할퀴면 쿵
function buzz(style) { try { const c = window.Capacitor, h = c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Haptics; if (h) h.impact({ style }).catch(() => {}); } catch (e) {} }
let rainS = null, rainG = null;
function patter(on, far) {                                      // 빗소리: 잔잔한 잡음을 걸러 만든다
  if (!ac) return;
  if (on && !rainS) { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; rainS = ac.createBufferSource(); rainS.buffer = b; rainS.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .5; rainG = ac.createGain(); rainG.gain.value = 0; rainS.connect(f); f.connect(rainG); rainG.connect(ac.destination); rainS.start(); }
  if (rainG) rainG.gain.setTargetAtTime(on && sound ? (far ? .022 : .07) : 0, ac.currentTime, .5);
}
function hush() { for (const s of playing) try { s.stop(); } catch (e) {} playing.clear(); }

/* ---------- 고양이 그림: 사진을 부분부분 휘어 표정을 만든다 ---------- */
// 좌표는 모두 원본 사진의 픽셀 기준
const LOOK = {
  cheese: { tex: 'cat', size: [685, 941], piv: [380, 560], foot: 841, mid: 380, u: .00098, e1: [353, 204, .12], e2: [446, 171, .5], es: 1, neck: [390, 330], hd: [0, 230, 390, 0, 1], face: [400, 205, 105], a: [290, 170, 245, 140], b: [432, 112, 436, 62], er: 60, limb: [120, 745, 40, 150], nose: [420, 218], body: [380, 560] },
  tux: { tex: 'tux', size: [700, 840], piv: [330, 560], foot: 806, mid: 230, u: .00088, e1: [396, 228, -.6], e2: [495, 297, -.6], es: 1.45, neck: [330, 330], hd: [0, 90, 230, -.76, .65], face: [450, 262, 120], a: [430, 110, 437, 58], b: [572, 218, 628, 194], er: 58, limb: [268, 600, 45, 165], nose: [408, 322], body: [230, 420] },
  button: { tex: 'calico', size: [960, 1001], piv: [410, 640], foot: 965, mid: 490, u: .00086, e1: [402, 257, .1], e2: [563, 229, .3], es: 1.75, neck: [490, 440], hd: [0, 320, 490, 0, 1], face: [500, 290, 135], a: [340, 190, 292, 128], b: [600, 180, 612, 110], er: 72, limb: [845, 775, 75, 260], nose: [498, 300], body: [400, 620], sit: { tex: 'calicoSit', size: [760, 1001], limb: [90, 830, 70, 230] } },
  mist: { tex: 'mist', size: [720, 900], piv: [430, 560], foot: 868, mid: 414, u: .00096, e1: [506, 160, -.1], e2: [601, 171, -.1], es: .88, neck: [540, 290], hd: [0, 215, 335, 0, 1], face: [551, 185, 95], a: [500, 112, 470, 66], b: [636, 124, 664, 88], er: 46, limb: [70, 785, 45, 175], nose: [551, 214], body: [441, 585] },
  kkami: { tex: 'kkami', size: [607, 930], piv: [300, 600], foot: 908, mid: 300, u: .00056, near: [.98, .37, .285, .13], night: 1, e1: [338, 273, .23], e2: [461, 244, .23], es: 1.25, neck: [400, 420], hd: [0, 330, 450, 0, 1], face: [410, 290, 125], a: [240, 160, 205, 130], b: [500, 130, 510, 70], er: 62, limb: [90, 830, 60, 230], nose: [412, 312], body: [320, 620] },
  snow: { tex: 'snow', size: [603, 875], piv: [290, 560], foot: 836, mid: 285, u: .00094, e1: [325, 182, -.19], e2: [405, 197, -.19], es: .9, lid: 1, neck: [350, 300], hd: [0, 250, 400, 0, 1], face: [362, 205, 90], a: [315, 110, 295, 62], b: [440, 120, 474, 88], er: 46, limb: [120, 770, 60, 190], nose: [360, 238], body: [290, 560] },
  siam: { tex: 'siam', size: [348, 875], piv: [170, 560], foot: 843, mid: 170, u: .00106, e1: [125, 372, -.16], e2: [205, 372, .16], es: .74, neck: [172, 470], hd: [0, 440, 540, 0, 1], face: [165, 385, 80], a: [105, 310, 76, 268], b: [230, 310, 258, 268], er: 44, limb: [155, 800, 50, 190], nose: [165, 415], body: [180, 500] }
};
const VS = `uniform vec2 size,piv,pos;uniform vec3 tr,org;varying vec2 v;
void main(){v=(position.xy*1.2-.1)*size;vec2 q=(v-piv)*tr.x;float c=cos(tr.y),s=sin(tr.y);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+pos+piv;
gl_Position=projectionMatrix*modelViewMatrix*vec4((q.x-org.x)*org.z,(org.y-q.y)*org.z,position.z,1.);}`;
const FS = `precision highp float;varying vec2 v;uniform sampler2D tx;uniform vec2 size,face,neck,nosep,body;uniform vec3 e1,e2,facec,tint;uniform vec4 ea,eb,limb;uniform float hd[5];
uniform float kind,eye,wk,lidk,tail,hr,ear,nose,breath,pup,shine,es,er,night;
float g(vec2 d,float r){return exp(-dot(d,d)/(r*r));}
vec2 rot(vec2 d,float a){float c=cos(a),s=sin(a);return vec2(d.x*c-d.y*s,d.x*s+d.y*c);}
vec2 lid(vec2 q,vec3 e){vec2 d=rot(q-e.xy,e.z)/es;d.y*=1.+min(eye,0.)*exp(-d.x*d.x/1400.-d.y*d.y/500.);d*=1.-pup*.42*exp(-dot(d,d)/170.);return e.xy+rot(d*es,-e.z);}
vec4 shut(vec4 c,vec2 q,vec3 e,float eye){
 float k=clamp(eye/3.,0.,1.);vec2 d=rot(q-e.xy,e.z)/es;float x=d.x/33.,edge=mix(-19.,9.+lidk*6.,k)*(1.-x*x)+2.;
 float w=(1.-smoothstep(.72,1.,length(vec2(x,d.y/21.))))*(1.-smoothstep(edge-2.,edge+1.,d.y))*smoothstep(0.,.12,k);
 c=mix(c,texture2D(tx,(e.xy+rot(mix(d-vec2(0,24),vec2(d.x,d.y*.3-31.),lidk)*es,-e.z))/size),w);
 float ln=(1.-smoothstep(.6,2.9-1.6*x*x,abs(d.y-edge)))*(1.-smoothstep(.6,.85,abs(x)))*smoothstep(.1,.4,k);
 c.rgb=mix(c.rgb,es>1.2?vec3(.42,.34,.27):c.rgb*.38,ln*.8);return c;}
void main(){
 vec2 q=v;
 if(kind>.5){
  q.x-=(q.x-body.x)*breath*g(q-body,230.);
  q.y-=tail*(1.-smoothstep(limb.z,limb.w,distance(q,limb.xy)));
  float h=1.-smoothstep(hd[1],hd[2],hd[4]>.99?q.y:dot(q-vec2(450,240),vec2(hd[3],hd[4])));q=neck+rot(q-neck,-hr*h);
  q-=face*g(q-facec.xy,facec.z);
  q=mix(q,ea.xy+rot(q-ea.xy,ear*.7),g(q-ea.zw,er));q=mix(q,eb.xy+rot(q-eb.xy,-ear*.7),g(q-eb.zw,er));
  q=lid(q,e1);q=lid(q,e2);q-=vec2(0,nose)*g(q-nosep,30.);
 }
 vec2 u=q/size;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;
 vec4 c=texture2D(tx,u);
 if(kind>.5){float a=max(eye,3.3*wk),b=max(eye,-3.3*wk);if(a>0.)c=shut(c,q,e1,a);if(b>0.)c=shut(c,q,e2,b);}
 if(c.a<.01)discard;
 float gl=night*(1.-smoothstep(17.,25.,min(distance(q,e1.xy),distance(q,e2.xy))/es*1.18))*smoothstep(.18,.4,c.r);c.rgb*=mix(tint,vec3(1.12),gl);if(kind>.5)c.rgb+=shine*vec3(.85,1.,.45)*(g(q-e1.xy,11.*es)+g(q-e2.xy,11.*es))*c.a;gl_FragColor=c;}`;
const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0], 3)); quadGeo.setIndex([0, 1, 2, 2, 1, 3]);
const raw = {};
function rawTex(img) {
  if (!raw[img]) { const t = raw[img] = new THREE.Texture(im[img]); t.flipY = false; t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.needsUpdate = true; }
  return raw[img];
}
function sheet(img, L, kind, size) {
  rawTex(img); const V = a => new THREE.Vector2(...a), W = a => new THREE.Vector3(...a), f = n => ({ value: n });
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    uniforms: { tx: f(raw[img]), kind: f(kind), size: f(V(size || L.size)), piv: f(V(L.piv)), pos: f(V([0, 0])), tr: f(W([1, 0, 0])), org: f(W([L.mid, L.foot, L.u])), e1: f(W(L.e1)), e2: f(W(L.e2)), es: f(L.es), neck: f(V(L.neck)), hd: f(L.hd), facec: f(W(L.face)), face: f(V([0, 0])), ea: f(new THREE.Vector4(...L.a)), eb: f(new THREE.Vector4(...L.b)), er: f(L.er), limb: f(new THREE.Vector4(...L.limb)), nosep: f(V(L.nose)), body: f(V(L.body)), tint: f(W([1, 1, 1])), eye: f(0), wk: f(0), lidk: f(L.lid || 0), tail: f(0), hr: f(0), ear: f(0), nose: f(0), breath: f(0), pup: f(0), shine: f(0), night: f(L.night || 0) } });
  const o = new THREE.Mesh(quadGeo, m); o.frustumCulled = false; return o;
}

/* ---------- 몸짓 ---------- */
const BASE = { x: 0, y: 0, z: 0, s: 1, r: 0, um: 0, tw: 0, dk: 0, eye: 0, wk: 0, tail: 0, fx: 0, fy: 0, hr: 0, ear: 0, nose: 0, pup: 0, item: 0, ix: 0, iy: 0, ir: 0, red: 0 };
const POSE = {
  cheese(o, k, t, d, q) {
    const sn = f => Math.sin(t * f); o.tail = sn(1.3) * 8 * q;
    switch (k) {
      case 'squint': o.eye = 1.6 + sn(1.5) * .9; o.hr = .03; break;
      case 'tail': o.tail = sn(13) * 42 * q; o.ear = .25; break;
      case 'away': o.fx = 60; o.fy = -14; o.hr = .36; o.x = 45; o.eye = 3; o.ear = .1; break;
      case 'nose': case 'beg': o.nose = sn(22) * 7; o.z = .06; o.fy = 10; if (k === 'beg') { o.fx = sn(2.2) * 30; o.eye = .8; } break;
      case 'belly': o.r = 2.25; o.s = .8; o.x = -45; o.y = 40 + sn(3) * 5 * q; o.hr = sn(3) * .12; o.eye = -.3; break;
      case 'fake': o.eye = -.48; o.hr = sn(3.2) * .2; o.z = .05; o.tail = sn(5) * 22 * q; o.pup = .5; break;
      case 'near': o.z = .3; o.y = Math.abs(sn(5)) * -10 * q; o.eye = -.15; break;
      case 'rub': o.z = .42; o.x = sn(2.4) * 85 * q; o.r = sn(2.4) * .09; o.hr = sn(2.4) * .16; o.eye = 3.2; break;
      case 'happy': o.eye = 3.4; o.z = .06; o.hr = sn(2) * .06; break;
      case 'eat': o.item = 1; o.eye = 3; o.nose = sn(16) * 9; o.z = .06; o.x = 30; o.hr = .12; o.fx = 20; break;
      case 'annoy': o.eye = 1.1; o.ear = .5; o.tail = sn(11) * 30 * q; o.x = -20; break;
      case 'swat': o.z = .34; o.x = d < .5 ? sn(60) * 16 * q : 0; o.ear = .8; o.eye = -.35; o.red = d < .5 ? .35 : 0; break;
      case 'steal': o.item = d < .5 ? 1 : 0; o.x = d < .5 ? 60 : d < 1.5 ? -1500 : 0; break;
      case 'leave': case 'end_sulk': case 'end_steal': case 'end_diner': o.x = -1900; break;
      case 'end_hiss': o.z = .42; o.ear = .9; o.eye = -.45; o.x = sn(45) * 5 * q; o.red = .4; break;
      case 'end_lap': o.z = .48; o.eye = 3.8; o.hr = .12 + sn(1.2) * .02; break;
      case 'end_butler': o.z = .15; o.eye = 1.6 + sn(1.2); break;
      case 'end_hidden': o.z = -.25; break;
    }
  },
  tux(o, k, t, d, q) {
    const sn = f => Math.sin(t * f); o.tail = sn(1.6) * 5 * q; o.item = 1; o.ir = sn(1.4) * .03 * q;
    switch (k) {
      case 'hidden': o.x = -600; o.y = 14; o.item = 0; break;
      case 'spy': o.x = t % 5 < 3.8 ? -230 + sn(2) * 40 * q : -560; o.hr = sn(1.3) * .12; o.item = 0; break;
      case 'peek': o.x = -260 + sn(2.2) * 90 * q; o.hr = .08; o.tail = 20; o.iy = 60; break;
      case 'tilt': o.hr = sn(2.6) * .3; o.pup = .35; break;
      case 'paw': o.tail = -46 + sn(9) * 14 * q; o.eye = -.15; o.pup = .3; break;
      case 'wiggle': o.x = -30 + sn(17) * 15 * q; o.y = 26; o.pup = .9; o.ear = .12; o.r = .05 + sn(17) * .012 * q; break;
      case 'bite': o.ix = 118; o.iy = -352 + sn(12) * 8 * q; o.ir = sn(12) * .1 * q; o.hr = sn(12) * .07 * q; o.eye = .7; break;
      case 'bomb': o.pup = 1.3; o.eye = -.42; o.hr = .1 + sn(1.8) * .08; o.z = .14; o.tail = -20; o.iy = 80; break;
      case 'happy': o.eye = 3.3; o.hr = sn(2.4) * .1; o.tail = -30 + sn(7) * 22 * q; o.z = .05; o.ir = sn(6) * .14 * q; break;
      case 'annoy': o.x = -210; o.ear = .6; o.eye = -.2; o.iy = 60; break;
      case 'hide': o.x = d < 1.5 ? -620 : -380; o.ear = .4; break;
      case 'flee': case 'end_hiss': case 'end_shy': o.x = -640; o.y = 14; o.item = k === 'flee' ? 1 : 0; break;
      case 'end_pot': o.x = -390 + sn(1.5) * 30; o.item = 0; break;
      case 'end_sock': o.tail = -40 + sn(2) * 14; o.eye = 1.2; o.z = .1; o.item = 0; break;
      case 'end_pal': o.x = 60; o.eye = 3.2; o.z = .24; o.hr = sn(2) * .08; o.ir = sn(5) * .1; break;
      case 'end_hidden': o.ix = 118; o.iy = -352; o.hr = sn(2.2) * .09; o.pup = .8; o.x = 40; o.z = .12; o.ir = sn(2.2) * .05; break;
    }
  },
  button(o, k, t, d, q) {
    const sn = f => Math.sin(t * f); o.item = 1; o.ir = sn(1.1) * .012 * q; o.tail = 0;
    switch (k) {
      case 'look': o.fy = -34; o.fx = 8; o.hr = -.1 + sn(1.6) * .04; o.eye = -.25; o.pup = .5; break;
      case 'push': o.tail = -26 + sn(5) * 30 * q; o.x = sn(5) * 12 * q; o.eye = .7; o.z = .05; break;
      case 'shake': o.tail = -40 + sn(24) * 26 * q; o.hr = sn(12) * .04 * q; o.eye = 1.6; break;
      case 'back': o.fx = -95; o.fy = -20; o.hr = -.34; o.x = -50; o.eye = 3; o.ear = .1; break;
      case 'lap': o.z = .4; o.eye = 1.2 + sn(1.4) * .8; o.hr = sn(1.4) * .05; break;
      case 'knead': o.z = .42; o.eye = 3.4; o.tail = sn(5) * 26 * q; o.x = sn(5) * 8 * q; break;
      case 'tilt': o.um = 1; o.eye = 2.2 + sn(2); o.fy = -12; break;
      case 'towel': o.tw = 1; o.eye = 3.2; o.tail = sn(5) * 18 * q; break;
      case 'happy': o.eye = 3.3; o.fy = -26; o.hr = sn(2) * .08; o.z = .2; break;
      case 'annoy': o.eye = 1.5; o.ear = .55; o.tail = sn(9) * 22 * q; o.fx = 20; break;
      case 'swat': o.tail = d < .5 ? -120 : 0; o.z = .14; o.ear = .7; o.red = d < .4 ? .3 : 0; break;
      case 'end_snub': case 'end_nose': o.x = -1900; break;
      case 'end_soaked': o.um = 1; o.eye = 3.2; break;
      case 'end_queen': o.z = .42; o.eye = 3.5; o.hr = sn(1.3) * .03; break;
      case 'end_hidden': o.item = 0; o.z = .46; o.fy = -20; o.eye = d % 5 < 3.4 ? -.1 : 3.3; o.hr = sn(1.2) * .06; break;
      case 'end_maid': o.eye = 1.4; o.tail = -30 + sn(3) * 20 * q; break;
    }
  },
  mist(o, k, t, d, q) {
    const sn = f => Math.sin(t * f); o.tail = 0;
    switch (k) {
      case 'stare': o.eye = -.5; o.pup = .5; o.z = .16; break;
      case 'slow': o.eye = 1.9 + sn(1.7) * 1.7; break;
      case 'ears': o.ear = .95; o.eye = .5; o.x = -18; break;
      case 'tail': o.tail = 22 + sn(8) * 34 * q; break;
      case 'far': o.fx = 80; o.fy = -12; o.hr = .32; o.x = 45; break;
      case 'happy': o.eye = 3.3; o.fy = 8; o.z = .06; break;
      case 'annoy': o.ear = .6; o.eye = 1.2; o.x = -60; break;
      case 'dodge': o.x = d < 1.2 ? -170 : -60; o.ear = .8; o.eye = -.3; break;
      case 'end_hiss': case 'end_fade': o.x = -1900; break;
      case 'end_friend': o.eye = 3.3; o.z = .3; o.tail = 10 + sn(1.5) * 14; break;
      case 'end_nod': o.fy = 22 + sn(1.6) * 14; o.eye = 1.6; break;
      case 'end_wink': o.z = -.2; o.eye = 1.8 + sn(1.6) * 1.6; break;
      case 'end_hidden': o.z = .12; o.fx = sn(.7) * 40; o.eye = .4; o.tail = 10 + sn(1.5) * 14; break;
    }
  },
  kkami(o, k, t, d, q) {
    const sn = f => Math.sin(t * f); o.item = 0; o.tail = sn(1.6) * 10;
    switch (k) {
      case 'tilt': o.hr = -.34; o.eye = -.4; o.pup = .5; break;
      case 'wiggle': o.x = sn(13) * 13 * q; o.fy = 26; o.eye = -.7; o.pup = 1; o.tail = sn(10) * 26 * q; o.z = -.04; break;
      case 'bite': o.z = .12; o.fy = 30; o.hr = sn(9) * .07 * q; o.eye = 1; o.ear = .4; break;
      case 'yawn': o.eye = 2.6 + sn(1.5) * .7; o.fy = 24 + sn(1.5) * 20; o.hr = -.12; break;
      case 'hide': o.dk = 1; o.z = -.12; o.eye = d % 2.6 < .16 ? 3.3 : -.5; o.fx = sn(1.2) * 16; break;
      case 'play': o.item = 1; o.ix = sn(4) * 60 * q; o.y = -Math.abs(sn(5)) * 70 * q; o.fx = sn(4) * 34; o.eye = -.7; o.pup = 1; o.tail = sn(9) * 30 * q; break;
      case 'knead': o.tw = 1; o.eye = 3.3; o.x = sn(5) * 6 * q; o.tail = 0; break;
      case 'happy': o.eye = 3.3; o.fy = -22; o.hr = sn(2.4) * .1; o.z = .05; break;
      case 'annoy': o.ear = .5; o.eye = .4; o.hr = sn(7) * .05 * q; break;
      case 'nip': o.z = d < .5 ? .2 : .08; o.fy = 26; o.eye = .6; o.ear = .5; o.red = d < .3 ? .2 : 0; break;
      case 'end_zoom': case 'end_thief': o.x = -1900; break;
      case 'end_eyes': o.dk = 1; o.z = -.5; o.eye = d % 3 < .2 ? 3.3 : 0; break;
      case 'end_hidden': o.dk = 1; o.z = .06; o.tw = 1; o.eye = d % 3.4 < .3 ? 3.3 : .3; o.hr = sn(.8) * .08; break;
      case 'end_pocket': o.tw = 1; o.eye = 3.3; o.hr = sn(1.2) * .06; break;
      case 'end_follow': o.hr = .2 * sn(1.1); o.eye = -.3; o.pup = .6; o.tail = sn(3) * 20; break;
    }
  },
  snow(o, k, t, d, q) {                                     // wk: 한쪽 눈만 감기. -1은 노란 눈, 1은 파란 눈
    const sn = f => Math.sin(t * f); o.tail = sn(1.1) * 8 * q;
    switch (k) {
      case 'blue': o.wk = -1; o.eye = 0; o.z = .1; break;
      case 'amber': o.wk = 1; o.eye = 0; o.z = .1; o.hr = .1; break;
      case 'groom': o.fy = 50; o.hr = sn(3) * .1 * q; o.eye = 2.5; break;
      case 'curl': o.x = sn(26) * 5 * q; o.fy = 22; o.ear = .4; o.eye = 1; o.tail = 24; o.s = .97; break;
      case 'gaze': o.fy = -48; o.hr = .16; o.eye = -.4; o.pup = .5; break;
      case 'happy': o.eye = 3.3; o.hr = sn(2) * .08; o.z = .06; break;
      case 'annoy': o.ear = .6; o.eye = .8; o.x = -40; o.s = 1.04; break;
      case 'end_melt': case 'end_frost': o.x = -1900; break;
      case 'end_hidden': o.fy = -40; o.hr = .1 + sn(.8) * .04; o.eye = -.2; break;
      case 'end_coat': o.eye = 3.3; o.z = .2; break;
      case 'end_amber': o.wk = d % 3 < 2.2 ? 1 : 0; break;
    }
  },
  siam(o, k, t, d, q) {
    const sn = f => Math.sin(t * f); o.tail = 0;
    switch (k) {
      case 'walk': o.tail = -Math.max(0, sn(7)) * 42 * q; o.r = sn(7) * .018 * q; o.y = -Math.abs(sn(7)) * 9 * q; break;
      case 'circle': o.x = sn(1.5) * 150 * q; o.hr = -sn(1.5) * .1; o.tail = -Math.max(0, sn(7)) * 36 * q; o.y = -Math.abs(sn(7)) * 7 * q; break;
      case 'sniff': o.fy = 46; o.z = .18; o.nose = sn(20) * 6; o.eye = .8; break;
      case 'talk': o.fy = -30; o.hr = sn(6) * .09 * q; o.eye = 1.2; o.nose = Math.max(0, sn(6)) * 8; break;
      case 'block': o.tail = -95; o.z = .14; o.eye = -.2; break;
      case 'lead': o.z = -.45; o.hr = .22; o.fx = 22; break;
      case 'happy': o.eye = 3.3; o.z = .08; o.hr = sn(2) * .08; break;
      case 'annoy': o.ear = .7; o.eye = 1.1; o.x = -30; break;
      case 'swat': o.tail = d < .5 ? -190 : 0; o.z = .14; o.ear = .8; o.red = d < .4 ? .3 : 0; break;
      case 'end_ban': o.ear = .9; o.eye = .8; break;
      case 'end_badge': case 'end_hidden': o.eye = 2.2 + sn(1.5); o.z = .1; break;
      case 'end_list': case 'end_ticket': o.x = -1900; break;
    }
  }
};
// 바닥에 닿는 자리 [사진 x, 사진 y, 너비, 진하기]: 발마다 그림자를 붙여 떠 보이지 않게 한다
const TOUCH = {
  cheese: [[320, 795, 520, .55], [335, 832, 120, 1], [435, 822, 110, 1], [195, 808, 230, .9], [490, 790, 90, .8]],
  tux: [[-320, 770, 760, .8], [-320, 796, 560, 1], [108, 796, 130, 1], [215, 758, 110, .9], [334, 782, 110, 1]],
  button: [[390, 915, 620, .55], [455, 958, 150, 1], [340, 925, 125, 1], [560, 920, 140, 1], [160, 938, 260, .9]],
  mist: [[420, 832, 480, .55], [515, 857, 95, 1], [600, 854, 90, 1], [400, 844, 150, 1], [130, 824, 220, .9]],
  kkami: [[300, 850, 500, .55], [365, 900, 150, 1], [478, 886, 130, 1], [140, 890, 240, .9]],
  snow: [[270, 790, 480, .55], [310, 824, 300, 1], [120, 785, 200, .9], [420, 768, 90, .9]],
  siam: [[170, 800, 280, .5], [155, 835, 95, 1], [210, 776, 85, 1]]
};
// 골목에서 쉬는 동안: 대부분은 가만히 있고, 가끔 천천히 한 가지만 한다. 몸은 움직이지 않는다
function fidget(o, id, t, q) {
  const n = [...id].reduce((s, c) => s + c.charCodeAt(0), 0), T = t / 3.6 + n * .37, i = Math.floor(T), f = T - i, k = Math.abs(Math.sin(i * 12.9898 + n) * 43758.5453) % 1, h = Math.sin(f * Math.PI) ** 2 * q;
  o.tail = 0;
  if (k < .13) { o.fx = -20 * h; }
  else if (k < .26) { o.fx = 20 * h; }
  else if (k < .36) { o.ear = .3 * h; }
  else if (k < .5) { o.tail = Math.sin(t * 2.6) * 9 * h; }
  else if (k < .62) { o.eye = 3.3 * h; }
}
class Cat {
  constructor(id) {
    const L = LOOK[id]; Object.assign(this, { id, L, g: new THREE.Group(), cur: { ...BASE }, mood: 'idle', since: 0, saved: null, x: 0, z: 0, spook: 0 });
    this.skin = sheet(L.tex, L, 1); this.g.add(this.skin); this.skin.renderOrder = 2; this.kids = [];
    if (id === 'tux') {
      this.x0 = -600;
      this.pot = sheet('pot', L, 0, [1080, 900]); this.pot.material.uniforms.pos.value.set(-860, -56); this.pot.position.z = .05; this.pot.renderOrder = 3; this.g.add(this.pot);
      this.item = new THREE.Group(); this.toy = sheet('toy', L, 0, [470, 311]); this.toy.material.uniforms.org.value.set(180, 140, L.u); this.item.add(this.toy); this.toy.renderOrder = 5;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .012, 1.3, 8), new THREE.MeshBasicMaterial({ color: 0x17120f, fog: false, transparent: true })); rod.rotation.z = Math.PI / 2 - .25; rod.position.set(.245 + .625, -.058 - .163, 0); rod.renderOrder = 4; this.item.add(rod);
      this.ih = [420, 770];
    } else if (id === 'button') {                         // 우산은 위에서, 소매는 단추 앞발 밑에서
      this.item = new THREE.Group(); this.toy = sheet('umb', L, 0, [2552, 550]); this.toy.material.uniforms.org.value.set(1240, 420, L.u); this.item.add(this.toy); this.toy.renderOrder = 1; this.ih = [440, 60];
      this.arm = sheet('arm', L, 0, [742, 1209]); this.arm.material.uniforms.pos.value.set(590, 120); this.arm.renderOrder = 1.5; this.g.add(this.arm);
      this.towel = new THREE.Mesh(new THREE.PlaneGeometry(.86, .4), new THREE.MeshLambertMaterial({ map: tex(paint(256, 128, g => { g.fillStyle = '#f7ead2'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#e58aa4'; for (const x of [18, 34, 214, 230]) g.fillRect(x, 0, 8, 128); })), transparent: true })); this.towel.rotation.x = -Math.PI / 2; this.towel.position.set(-.06, .02, .02); this.towel.renderOrder = 0; this.g.add(this.towel);
    } else if (id === 'kkami') {                          // 빨간 털실 방울과 뜨개 담요
      this.item = new THREE.Group(); this.ih = [470, 600]; const red = new THREE.MeshBasicMaterial({ color: 0xd2402f, fog: false, transparent: true }), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.032, 2), red); ball.renderOrder = 5; this.item.add(ball);
      const yarn = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [.05, .1], [.14, .09], [.22, .22], [.4, .5]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 40, .0045, 6), red); yarn.renderOrder = 4; this.item.add(yarn);
      this.towel = new THREE.Mesh(new THREE.PlaneGeometry(.62, .4), new THREE.MeshLambertMaterial({ map: tex(paint(256, 160, g => { g.fillStyle = '#eadfca'; g.fillRect(0, 0, 256, 160); for (let y = 0; y < 160; y += 10) for (let x = 0; x < 256; x += 12) { g.strokeStyle = '#b9a98c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 8); g.lineTo(x + 12, y); g.stroke(); } })), transparent: true })); this.towel.rotation.x = -Math.PI / 2; this.towel.position.set(0, .02, .02); this.towel.renderOrder = 0; this.g.add(this.towel);
    } else if (['mist', 'snow', 'siam'].includes(id)) { this.item = new THREE.Group(); this.ih = [0, 0]; } else {
      this.item = new THREE.Group(); this.toy = sheet('hand', L, 0, [572, 491]); this.toy.material.uniforms.org.value.set(0, 0, L.u); this.item.add(this.toy); this.toy.renderOrder = 5; this.ih = [560, 425];
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(.135, .17, 1.2, 14), new THREE.MeshBasicMaterial({ color: 0x14151b, fog: false, transparent: true })); arm.rotation.z = .87; arm.position.set(.875, -.8, 0); arm.renderOrder = 4; this.item.add(arm);
      [[-330, .3], [-190, .27], [30, .32], [190, .28], [330, .3]].forEach(([x, s], i) => { const k = sheet(L.tex, L, 1); k.userData = { x, s, i }; k.position.z = .3 + (i % 2) * .08; k.visible = false; k.renderOrder = 6 + i % 2; this.g.add(k); this.kids.push(k); });
    }
    this.item.position.z = .16; this.g.add(this.item); this.parts = []; this.g.traverse(m => { if (m.isMesh) this.parts.push(m); }); scene.add(this.g); this.sh = new THREE.Group(); scene.add(this.sh);
    const kit = this.kids.map(k => [380 + k.userData.x, 824, 420 * k.userData.s, 1, k.position.z]);
    for (const t of [...TOUCH[id], ...kit]) { const m = world.shadow(0, 0, 1, 1); m.material.opacity = t[3]; m.renderOrder = .5; m.userData = t; this.sh.add(m); }
  }
  pose(k) { this.mood = k; this.since = now; }
  move(spot) { this.spot = spot; this.x = mid(spot[0]); this.z = mid(spot[1]); this.g.position.set(this.x, 0, this.z); this.g.visible = true; this.spook = 0; }
  update(dt, close) {
    const o = { ...BASE }, q = calm.matches ? .25 : 1, c = this.cur, u = this.skin.material.uniforms;
    if (now % 5 < .16) o.eye = 3.3;
    POSE[this.id](o, this.mood, now, now - this.since, q); if (!close && this.mood === 'idle') fidget(o, this.id, now, q);
    o.fx *= .3; o.fy *= .42; o.hr *= .6; o.tail *= .6; if (Math.abs(o.x) < 200) o.x *= .45;   // 사진이 고무처럼 휘지 않을 만큼만
    if (this.L.sit) { const u = this.skin.material.uniforms, s = close ? this.L : this.L.sit; u.tx.value = rawTex(s.tex); u.size.value.set(...s.size); u.limb.value.set(...s.limb); }   // 소매가 없을 땐 앞발을 내린다
    const k = 1 - Math.exp(-dt * 11); for (const n in c) c[n] += (o[n] - c[n]) * (n === 'item' || n === 'x' && Math.abs(o.x) > 200 ? k : k * .6);
    const d = Math.hypot(camera.position.x - this.x, camera.position.z - this.z), dim = close ? 1 : Math.max(.3, Math.min(.95, 1.25 - d / 13));
    this.g.rotation.y = Math.atan2(camera.position.x - this.x, camera.position.z - this.z);
    u.pos.value.set(c.x, c.y); u.tr.value.set(c.s, c.r, 0); u.face.value.set(c.fx, c.fy); u.breath.value = Math.sin(now * 2) * .018;
    for (const n of ['eye', 'wk', 'tail', 'hr', 'ear', 'nose', 'pup']) u[n].value = c[n];
    const N = this.L.night;   // 까미는 털이 어둠에 묻히고 눈만 빛난다
    u.shine.value = close ? 0 : Math.max(0, Math.min(.9, (d - 4) / 5)); u.tint.value.setScalar(dim * (1 - .93 * c.dk) * (N ? (close ? .86 : .55) : 1));
    this.skin.position.z = c.z; this.skin.visible = c.x > -1300;
    if (this.pot) { this.pot.material.uniforms.tint.value.setScalar(dim); this.pot.material.uniforms.pos.value.set(close ? -822 : -860, close ? -6 : -56); }   // 마주 앉으면 원래 사진처럼 화분 바로 뒤에 붙는다
    for (const m of this.parts) m.material.depthTest = !close;   // 마주 앉았을 땐 발끝이 바닥에 잘리지 않게
    this.item.visible = close && c.item > .03; const L = this.L, off = this.id === 'button' ? 0 : (1 - c.item) * 750;
    if (this.arm) { this.arm.visible = close && c.x > -300; this.arm.position.z = c.z * .5; c.ix = -70 * c.um; c.iy = 46 * c.um - 700 * (1 - c.item); }
    if (this.towel) { this.towel.visible = close && c.tw > .05; this.towel.material.opacity = c.tw * (1 - .75 * c.dk); }
    this.item.position.set((this.ih[0] + c.ix + off - L.mid) * L.u, (L.foot - this.ih[1] - c.iy) * L.u, .16 + c.z); this.item.rotation.z = -c.ir + c.um * .1; if (this.arm) this.item.position.z = c.z - .02;
    for (const m of this.kids) { m.visible = this.mood === 'end_hidden'; const v = m.material.uniforms, D = m.userData; v.tr.value.set(D.s, 0, 0); v.pos.value.set(D.x, 270 * (1 - D.s)); v.hr.value = Math.sin(now * 2 + D.i * 2) * .12; v.eye.value = D.i === 2 ? 3 : -.3; }
    // 사진은 살짝 위에서 찍혀 뒷발과 꼬리가 더 높이 있다. 카메라에서 그 점을 지나 바닥에 닿는 곳에 그림자를 놓는다
    const f = Math.sin(this.g.rotation.y), g = Math.cos(this.g.rotation.y), eye = camera.position.y; this.sh.visible = this.skin.visible || !!this.pot;
    for (const m of this.sh.children) {
      const [tx, ty, tw, , kz] = m.userData, pot = this.pot && tx < 0, z = pot ? .05 : c.z + (kz || 0), D = Math.max(.3, d - z), h = Math.max(0, (L.foot - ty) * L.u), k = eye / Math.max(.2, eye - h), x = (tx + (pot || kz ? 0 : c.x) - L.mid) * L.u * k, back = z - D * (k - 1), w = tw * L.u * k * 1.35;
      m.position.set(this.x + f * back + g * x, c.tw > .05 ? .026 : .013, this.z + g * back - f * x); m.rotation.z = this.g.rotation.y; m.scale.set(w, Math.min(w, .2 + w * .3) * (close ? 2.1 : 1), 1);
      m.material.opacity = m.userData[3] * (1 - .6 * c.dk); m.visible = kz ? this.mood === 'end_hidden' : pot || this.skin.visible;
    }
  }
}

/* ---------- 상태 ---------- */
let im, renderer, scene, camera, world, now = 0;
const cats = {}, me = { x: mid(1), z: mid(1), yaw: -Math.PI / 2, pitch: 0, bob: 0, v: 0 };
let mode = 'menu', who = null, S = null, left = LIMIT, live = false, timer = 0, meowAt = 3, runOn = false, lineTimer = 0, grace = 0, camP, camQ, lastSay = '';
function line(t, sec = 4.5) { if (!t || (t === lastSay && $('line').style.opacity === '1')) return; lastSay = t; $('line').textContent = t; $('line').style.opacity = 1; clearTimeout(lineTimer); lineTimer = setTimeout(() => { $('line').style.opacity = 0; }, sec * 1000); }
function place(id, minD = 6) {
  const d = walkMap(cellOf(me.x), cellOf(me.z)), others = Object.values(cats).filter(c => c.id !== id && c.spot);
  const apart = n => SPOTS.filter(([x, y]) => !others.some(c => Math.abs(c.spot[0] - x) + Math.abs(c.spot[1] - y) < n) && !(cats[id].spot && cats[id].spot[0] === x && cats[id].spot[1] === y) && d[x + ',' + y].n >= 2);
  // 가게 안에도 숨는다. 단추는 비 오는 골목 담당이라 밖에만 있다
  const inn = id === 'button' ? [] : ROOM_SPOTS.filter(([x, y]) => !others.some(c => c.spot[0] === x && c.spot[1] === y) && !(cats[id].spot && cats[id].spot.join() === x + ',' + y) && d[x + ',' + y].n >= minD);
  const free = [4, 3, 2, 1].map(apart).find(f => f.length);
  let far = free.filter(([x, y]) => d[x + ',' + y].n >= minD); if (!far.length) far = free.sort((a, b) => d[b[0] + ',' + b[1]].n - d[a[0] + ',' + a[1]].n).slice(0, 2);
  cats[id].move(pick(inn.length && Math.random() < (others.some(c => c.spot[1] >= OUT) ? .2 : .6) ? inn : far)); cats[id].pose(id === 'tux' ? 'spy' : 'idle'); if (id === target) track(true);
}
/* 발자국은 지금 찾는 고양이 것만, 내 발밑에서 고양이까지 이어진다. 길을 벗어나면 다시 찍힌다. */
const IDS = Object.keys(CATS), nextOf = id => IDS[(IDS.indexOf(id) + 1) % IDS.length];
let target = IDS.reduce((a, b) => found[b].length < found[a].length ? b : a), trailOf = [];
function track(force) {
  if (BOT.fake) { if (!force) return; BOT.fake = 0; }     // 가짜 발자국이 찍혀 있는 동안
  const at = cellOf(me.x) + ',' + cellOf(me.z); if (!force && trailOf.includes(at)) return;
  const c = cats[target], d = walkMap(cellOf(me.x), cellOf(me.z)); trailOf = []; let k = c.spot.join(); while (k) { trailOf.unshift(k); k = d[k].from; }
  world.trail(trailOf, CATS[target].seek[2]);
}
// 찾는 고양이한테 가는 길목은 다른 고양이가 비켜 준다. 지금 눈에 보이는 고양이는 그대로 둔다
function clearWay() {
  for (const id of IDS) { const c = cats[id]; if (id === target || c.saved || (roomAt(c.x, c.z) === roomAt(me.x, me.z) && clearView(me.x, me.z, c.x, c.z))) continue; for (let i = 0; i < 12 && trailOf.includes(c.spot.join()); i++) place(id, 3); }
}
function seek(id) { target = id; track(true); clearWay(); $('seek').textContent = `${CATS[id].seek[0]} 찾는 중 · ${CATS[id].seek[1]} 발자국`; }
function ui(m) {
  if (m !== 'walk') { $('door').hidden = $('shh').hidden = $('chat').hidden = true; BOT.talking = BOT.near = false; }
  mode = m; $('walk').hidden = m !== 'walk'; $('menu').hidden = $('cover').hidden = m !== 'menu' && m !== 'end'; $('play').hidden = $('hud').hidden = m !== 'meet';
  $('shot').hidden = m !== 'end'; $('cover').classList.toggle('photo', m === 'end'); if (m !== 'walk') dropKeys();
}
function goWalk(t, id = target) { ui('walk'); seek(id); who = null; S = null; grace = now + 1.5; meowAt = now + 1.8; line(t); }

/* ---------- 문: 앞에 서면 버튼이 뜬다 ---------- */
let gate = null, passing = false;
function doors() {
  const R = roomAt(me.x, me.z), near = ([x, z]) => Math.hypot(x - me.x, z - me.z) < 2.3;
  const g = R ? (near(doorIn(R)) ? R : null) : ROOMS.find(r => cellOf(me.x) === r.at[0] && cellOf(me.z) === r.at[1] && near(doorOut(r))) || null;
  if (g === gate && $('door').hidden === !g) return;
  gate = g; $('door').hidden = !g; if (!g) return;
  $('door').textContent = R ? '골목으로 나가기' : `${g.name} 들어가기`;
  const i = trailOf.indexOf(cellOf(me.x) + ',' + cellOf(me.z)); if (!R && i >= 0 && trailOf[i + 1] === g.col + ',' + OUT) line(`발자국이 ${g.name} 안으로 이어진다.`);
}
function pass() {
  if (!gate || passing || BOT.talking || mode !== 'walk') return; const r = gate, out = !!roomAt(me.x, me.z); passing = true; dropKeys(); $('door').hidden = true; $('black').classList.add('on');
  setTimeout(() => {
    const [x, z] = out ? doorOut(r) : doorIn(r);
    if (out) { me.x = x - r.dir[0] * .95; me.z = z - r.dir[1] * .95; me.yaw = Math.atan2(r.dir[0], r.dir[1]); } else { me.x = x; me.z = z + .95; me.yaw = Math.PI + .5; }
    me.pitch = 0; camera.position.set(me.x, EYE, me.z); camera.quaternion.setFromEuler(eul.set(0, me.yaw, 0)); gate = null; passing = false; grace = now + .7; track(true);
    $('black').classList.remove('on'); line(out ? '다시 골목이다.' : r.say);
  }, 280);
}
$('door').onclick = pass; $('shh').onclick = () => BOT.hush(); $('chatX').onclick = () => BOT.bye();
$('botOn').onclick = () => { BOT.on = !BOT.on; if (!BOT.on) BOT.quit(); try { localStorage.setItem('alleycat.bot', BOT.on ? '1' : '0'); } catch (e) {} showMenu(); };

/* ---------- 마주침 ---------- */
function meet(id, resume) {
  who = cats[id]; who.ghost = false; const D = CATS[id];
  S = resume || who.saved || { a: 0, w: Math.min(95, D.w + (who.spook ? 10 : 0)), turn: 0, streak: 0, last: '', churu: 3, used: 0, phone: 0, bites: 0, ...D.start };
  const again = !!who.saved; who.saved = null;
  $('acts').innerHTML = Object.entries(D.acts).map(([k, v]) => `<button type="button" id="act-${k}" data-a="${k}">${v}</button>`).join('');
  $('wLab').textContent = D.meter || '경계심'; lock(true); ui('meet'); hud(); who.pose(id === 'tux' ? 'peek' : 'idle'); $('time').style.transform = 'scaleX(1)';
  $('say').textContent = again ? '다시 찾았다! 점박이가 "어떻게 알았지" 하는 얼굴이다.' : (who.spook ? '뛰어온 발소리에 이미 표정이 안 좋다. ' : '') + (D.meetIn && roomAt(who.x, who.z) ? D.meetIn : D.meet);
  if (id !== 'tux' && id !== 'mist') play('meow', .5, 0, RATE[id] || 1);
  later(next, 2300);
}
function hud() {
  $('aNum').textContent = S.a; $('wNum').textContent = S.w; $('aBar').style.width = S.a + '%'; $('wBar').style.width = S.w + '%';
  $('clock').textContent = `${Math.max(1, Math.min(S.turn, TURNS))}/${TURNS}번째 눈치`; $('item').textContent = CATS[who.id].item(S); $('damp').style.opacity = (S.wet || 0) / 100;
}
function pop(t) { const p = $('pop'); p.textContent = t; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }
function lock(v) { for (const b of $('acts').children) b.disabled = v || (b.dataset.a === 'churu' && S.churu < 1); }
function later(f, ms = 2300) { clearTimeout(timer); timer = setTimeout(f, ms); }
function next() {
  const D = CATS[who.id]; S.turn++;
  if (S.turn > TURNS) return end(D.finish(S));
  const f = D.force(S); if (f) return show(f[0], f[1]);
  const c = Object.keys(D.moves).filter(m => m !== S.last && S.a >= D.moves[m].a[0] && S.a < D.moves[m].a[1]);
  let r = Math.random() * c.reduce((s, m) => s + D.moves[m].w, 0);
  show(c.find(m => (r -= D.moves[m].w) < 0) || c[0]);
}
const limit = () => CATS[who.id].limit || LIMIT;
function show(k, t) {
  S.last = k; who.pose(k); hud(); $('say').textContent = t || pick(CATS[who.id].mute && S.a >= 50 ? CATS[who.id].mute : CATS[who.id].moves[k].say);
  if (k === 'fake' || k === 'bomb') play('meow', .5); if (k === 'rub') play('purr', .6);
  left = limit(); live = true; lock(false);
}
function act(x, slow) {
  if (!live) return; live = false; lock(true);
  const D = CATS[who.id], k = S.last, m = D.moves[k];
  let r = D.rule(S, k, x, m);
  if (!r) r = x === m.ok ? { a: D.good[0], w: D.good[1], t: m.good, p: ['fake', 'beg', 'peek', 'bomb'].includes(k) ? 'idle' : 'happy', hit: 1 } : { a: D.miss[0], w: D.miss[1], t: D.bad[x], p: 'annoy' };
  let da = r.a || 0, t = r.t;
  if (r.hit) { S.streak++; if (S.streak >= 3 && da) { da += 3; t += ` (연속 ${S.streak}번, 호감도 +3)`; } } else if (!r.keep) S.streak = 0;
  S.a = clamp(S.a + da); S.w = clamp(S.w + (r.w || 0));
  who.pose(r.p); hud(); $('say').textContent = (slow ? '망설이는 사이 시간이 지났다. ' : '') + t;
  pop(r.pop || (da ? `호감도 ${da > 0 ? '+' : ''}${da}` : r.w > 0 ? `${D.meter || '경계심'} +${r.w}` : ''));
  if (r.claw) { const c = $('claw'); c.classList.remove('go'); void c.getBoundingClientRect(); c.classList.add('go'); play('meow', .6); }
  if (r.claw) buzz('HEAVY'); else if (r.hit) buzz('LIGHT');
  if (r.snd) play(r.snd, .7);
  later(() => {
    if (r.end) return end(r.end);
    const o = D.over ? D.over(S) : S.w >= 100 ? 'hiss' : null; if (o) return end(o); if (S.a >= 100) return end(D.finish(S));
    if (r.flee) { if (S.turn >= TURNS) return end(D.finish(S)); const c = who; c.saved = S; place(c.id, 5); return goWalk('점박이가 다른 화분 뒤로 순간이동했다. 하얀 발자국을 따라가자.', 'tux'); }
    next();
  });
}
function end(k) {
  const c = who, E = CATS[c.id].ends[k], fresh = !found[c.id].includes(k); live = false; clearTimeout(timer);
  if (fresh) { found[c.id].push(k); try { localStorage.setItem(KEY[c.id], JSON.stringify(found[c.id])); } catch (e) {} }
  c.pose('end_' + k); S = null; ui('end'); $('damp').style.opacity = k === 'soaked' ? 1 : 0;
  $('cTitle').textContent = E[0]; $('cText').textContent = E[1]; $('cSub').textContent = E[2] + (fresh ? ' · 새 엔딩 발견!' : '');
  photo(c.id, k, E[0]);
  $('start').textContent = homeReady() && !homeSeen ? '다 같이 집으로 가기' : '다시 골목 걷기'; showMenu(); $('start').focus({ preventScroll: true });
  if ((k === 'hiss' && c.id !== 'mist') || k === 'ban') play('meow', .6); else if (['lap', 'hidden', 'butler', 'pal', 'sock', 'queen', 'maid', 'friend', 'pocket', 'follow', 'coat', 'amber', 'badge', 'pass'].includes(k)) play('purr', .7);
}

/* ---------- 집사 엔딩: 모두와 단짝이 되면 우리 집으로 ---------- */
const BEST = { cheese: ['lap', 'hidden'], tux: ['pal', 'hidden'], button: ['queen', 'hidden'], mist: ['friend', 'hidden'], kkami: ['pocket', 'hidden'], snow: ['coat', 'hidden'], siam: ['badge', 'hidden'] };
const HOME = ['집사 엔딩: 우리 집', '치즈는 무릎, 단추는 방석, 달빛이는 창가, 점박이는 화분 뒤, 까미는 상자, 설이는 서랍장 위. 탄이는 집 안도 순찰한다. 앉을 자리는 없지만 이제 다 같이 산다.', '일곱 마리와 모두 단짝이 되기'];
const pals = () => IDS.filter(i => BEST[i].some(k => found[i].includes(k)));
let homeSeen = false; try { homeSeen = localStorage.getItem('alleycat.home7') === '1'; } catch (e) {}
const homeReady = () => pals().length === IDS.length;
function photo(id, k, name) {
  try { snap(id, k, $('photo')); $('photo').setAttribute('aria-label', name + ' 추억 사진'); } catch (e) { $('shot').hidden = true; }
  $('photo').style.animation = 'none'; void $('photo').offsetWidth; $('photo').style.animation = ''; $('shot').style.paddingBottom = $('cover').offsetHeight - 30 + 'px';
}
function goHome() {
  homeSeen = true; try { localStorage.setItem('alleycat.home7', '1'); } catch (e) {}
  if (!who) who = cats.cheese; live = false; clearTimeout(timer); S = null; ui('end'); $('damp').style.opacity = 0;
  $('cTitle').textContent = HOME[0]; $('cText').textContent = HOME[1]; $('cSub').textContent = HOME[2]; photo('home', 'all', HOME[0]);
  $('start').textContent = '다시 골목 걷기'; showMenu(); $('start').focus({ preventScroll: true }); play('purr', .8);
}

/* ---------- 추억 앨범 ---------- */
const thumbs = {}; let albumRun = 0;
function openAlbum() {
  const n = pals(), left = IDS.filter(i => !n.includes(i)).map(i => CATS[i].name), run = ++albumRun, card = (id, k, name, need, got, cls = '') => `<button type="button" ${cls} data-p="${id}_${k}" ${got ? '' : 'disabled'}><i>${got ? '' : '?'}</i>${got ? name : need}</button>`;
  $('aSum').textContent = `${total()}. ${left.length ? '단짝이 될 고양이: ' + left.join(', ') + '. 모두 단짝이 되면 집으로 함께 간다.' : '일곱 마리 모두 단짝이 됐다.'}`;
  $('aBody').innerHTML = `<div class="grid">${card('home', 'all', HOME[0], `집사 엔딩 · 단짝 ${n.length}/${IDS.length}`, homeReady(), 'class="wide"')}</div>` + IDS.map(id => `<section><h3>${CATS[id].name} ${found[id].length}/${Object.keys(CATS[id].ends).length}</h3><div class="grid">${Object.entries(CATS[id].ends).map(([k, e]) => card(id, k, e[0], k === 'hidden' ? '히든 엔딩' : e[2], found[id].includes(k))).join('')}</div></section>`).join('');
  $('aList').hidden = false; $('aView').hidden = true; dropKeys(); $('album').showModal(); $('album').scrollTop = 0;
  const list = [...$('aBody').querySelectorAll('button:not(:disabled)')], cv = document.createElement('canvas'), sm = document.createElement('canvas'); sm.width = 300; sm.height = 270;
  delete thumbs.home_all;                                 // 다 모으면 집 사진이 바뀐다
  (function next() {                                      // 한 장씩 천천히 그려 화면이 멈추지 않게 한다
    const b = list.shift(); if (!b || run !== albumRun || !$('album').open) return; const p = b.dataset.p;
    if (!thumbs[p]) try { const [i, k] = p.split('_'); snap(i, k, cv); sm.getContext('2d').drawImage(cv, 0, 0, 300, 270); thumbs[p] = sm.toDataURL('image/jpeg', .8); } catch (e) {}
    if (thumbs[p]) b.firstChild.style.backgroundImage = `url(${thumbs[p]})`; setTimeout(next, 30);
  })();
}
let albumAt = 0;
$('aBody').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const [i, k] = b.dataset.p.split('_');
  if (i === 'home' && !homeSeen) { $('album').close(); goHome(); return; }
  const E = i === 'home' ? HOME : CATS[i].ends[k], cv = document.createElement('canvas'); snap(i, k, cv); albumAt = $('album').scrollTop; albumRun++;
  $('aPic').src = cv.toDataURL('image/jpeg', .9); $('aPic').alt = E[0] + ' 추억 사진'; $('aName').textContent = E[0]; $('aText').textContent = E[1]; $('aList').hidden = true; $('aView').hidden = false; $('album').scrollTop = 0; $('aName').focus({ preventScroll: true });
};
$('aBack').onclick = () => { $('album').close(); const y = albumAt; openAlbum(); $('album').scrollTop = y; };
$('alb').onclick = openAlbum; $('aX').onclick = () => $('album').close();
$('acts').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) act(b.dataset.a); };
$('start').onclick = () => {
  wake();
  if (mode === 'end' && homeReady() && !homeSeen) return goHome();
  if (mode === 'end') { const id = who.id; place(id); me.yaw += Math.PI; me.pitch = 0; const o = nextOf(id); goWalk(CATS[o].seek[3], o); }
  else goWalk('오늘도 고양이를 찾는다… 발자국을 따라가 보자.');
};

/* ---------- 수첩 ---------- */
function openGuide() {
  const ids = Object.keys(CATS).sort((a, b) => (who && who.id === b ? 1 : 0) - (who && who.id === a ? 1 : 0));
  $('gBody').innerHTML = `<p>${total()}. 열두 번 안에 호감도 100을 채우면 완전 승리. 시간 안에 못 고르면 가만히 있는 걸로 친다.</p>` + '<p>방해꾼 척척봇은 네모난 가짜 발자국을 찍고 수다를 건다. 가까이 왔을 때 쉿! 하면 잠든다. 뛰면 따돌릴 수 있다. 세 번 재우면 무슨 일이 생긴다.</p>' + ids.map(id => { const D = CATS[id]; return `<section><h3>${D.name} ${D.star}</h3><p>${D.about}</p><table><tbody>${Object.values(D.moves).filter(m => m.sign).map(m => `<tr><td>${m.sign}</td><td>${D.acts[m.ok]}</td></tr>`).join('')}</tbody></table><ul>${D.tips.map(t => `<li>${t}</li>`).join('')}</ul><div class="ends">${Object.entries(D.ends).map(([k, e]) => found[id].includes(k) ? `<span class="got">${e[0]}</span>` : '<span>아직 못 본 엔딩</span>').join('')}</div></section>`; }).join('');
  dropKeys(); $('guide').showModal(); $('guide').scrollTop = 0;
}
$('seek').onclick = () => { seek(nextOf(target)); line(CATS[target].seek[3]); };
$('g1').onclick = $('g2').onclick = $('note').onclick = openGuide; $('gX').onclick = () => $('guide').close();
$('snd').onclick = () => { sound = !sound; wake(); if (!sound) hush(); try { localStorage.setItem('alleycat.snd', sound ? '1' : '0'); } catch (e) {} showMenu(); };

/* ---------- 조작 ---------- */
const keys = {}, touch = { move: null, look: null, mx: 0, my: 0 };
function dropKeys() { for (const k in keys) keys[k] = false; touch.move = touch.look = null; touch.mx = touch.my = 0; $('stick').hidden = true; }
addEventListener('keydown', e => { if (mode === 'walk' && !$('guide').open && !$('album').open) { keys[e.code] = true; if (e.code === 'KeyF' && !e.repeat) pass(); if (e.code === 'KeyG' && !e.repeat) BOT.hush(); if (/Arrow|Space/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); } });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', dropKeys);
$('run').onclick = () => { runOn = !runOn; $('run').setAttribute('aria-pressed', runOn); };
const pad = $('cv');
pad.addEventListener('pointerdown', e => {
  if (mode !== 'walk' || BOT.talking) return; const r = pad.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  try { pad.setPointerCapture(e.pointerId); } catch (_) {}
  if (e.pointerType !== 'mouse' && x < r.width / 2 && !touch.move) { touch.move = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.hidden = false; s.style.left = x + 'px'; s.style.top = y + 'px'; s.firstChild.style.transform = ''; }
  else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
pad.addEventListener('pointermove', e => {
  const m = touch.move, l = touch.look;
  if (m && m.id === e.pointerId) { let dx = e.clientX - m.x, dy = e.clientY - m.y; const n = Math.hypot(dx, dy), k = n > 46 ? 46 / n : 1; dx *= k; dy *= k; touch.mx = dx / 46; touch.my = dy / 46; $('stick').firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  if (l && l.id === e.pointerId) { me.yaw -= (e.clientX - l.x) * .0062; me.pitch = Math.max(-.8, Math.min(.6, me.pitch - (e.clientY - l.y) * .0045)); l.x = e.clientX; l.y = e.clientY; }
});
const lift = e => { if (touch.move && touch.move.id === e.pointerId) { touch.move = null; touch.mx = touch.my = 0; $('stick').hidden = true; } if (touch.look && touch.look.id === e.pointerId) touch.look = null; };
pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);

/* ---------- 걷기 ---------- */
const fits = (x, z) => { const r = .38; return isOpen(cellOf(x - r), cellOf(z - r)) && isOpen(cellOf(x + r), cellOf(z - r)) && isOpen(cellOf(x - r), cellOf(z + r)) && isOpen(cellOf(x + r), cellOf(z + r)) && !world.rooms.solids.some(b => x > b[0] - .3 && x < b[2] + .3 && z > b[1] - .3 && z < b[3] + .3) && !world.pots.some(p => p.m.visible && Math.hypot(p.x - x, p.z - z) < .55); };
function walk(dt) {
  if (keys.ArrowLeft || keys.KeyQ) me.yaw += dt * 2.1; if (keys.ArrowRight || keys.KeyE) me.yaw -= dt * 2.1;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.my, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx;
  const n = Math.hypot(f, s); if (n > 1) { f /= n; s /= n; }
  const running = (runOn || keys.ShiftLeft || keys.ShiftRight) && n > .3, sp = running ? 4.4 : 2.3;
  const dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * sp * dt, dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * sp * dt;
  if (fits(me.x + dx, me.z)) me.x += dx; if (fits(me.x, me.z + dz)) me.z += dz;
  if (n > .1 && !calm.matches) me.bob += dt * (running ? 13 : 8);
  let near = null, nd = 1e9;
  for (const id in cats) {
    const c = cats[id], d = Math.hypot(c.x - me.x, c.z - me.z), see = d < 9 && clearView(me.x, me.z, c.x, c.z);
    if (d < nd) { nd = d; near = c; }
    if (id === 'siam' && target === id && !roomAt(c.x, c.z) && !roomAt(me.x, me.z) && d > 1.9 && d < 15 && now > grace && clearView(me.x, me.z, c.x, c.z)) {   // 탄이는 기다리지 않고 걸어온다
      const v = Math.min(dt * 1.15, d - 1.9); c.x += (me.x - c.x) / d * v; c.z += (me.z - c.z) / d * v; c.g.position.set(c.x, 0, c.z); c.step = now; if (!c.seen) { c.seen = true; line('저 끝에서 파란 눈이 이쪽을 봤다. 걸어온다. 이쪽으로!'); } if (c.mood !== 'walk') c.pose('walk');
      const X = cellOf(c.x), Y = cellOf(c.z); if (X !== c.spot[0] || Y !== c.spot[1]) { c.spot = [X, Y]; track(true); }
    }
    if (!see || now < grace) continue;
    if (d < 7 && !c.seen) { c.seen = true; line({ tux: '저 화분… 방금 귀가 움직였다. 살금살금 가 보자.', button: target === 'button' ? '비를 피하던 단추가 이쪽을 본다. 정확히는 우산을 본다.' : '삼색 고양이가 도도하게 앉아 있다. 어, 하늘이 흐려진다.', mist: '저 끝에 회색 그림자가 앉아 있다. 소리가 하나도 안 난다.', kkami: '어둠 속에 노란 눈 두 개가 떠 있다. 방금 깜빡였다!', snow: '하얗고 폭신한 게 앉아 있다. 두 눈 색이 다르다!', siam: '까만 장갑을 낀 고양이가 골목을 지키고 서 있다.' }[id] || '찾았다! 천천히 다가가자.'); }
    if (id === 'mist' && !c.ghost && d < 5) {               // 다 왔다 싶으면 사라져서 등 뒤에 앉아 있다
      const X = cellOf(me.x), Y = cellOf(me.z), fx = c.x - me.x, fz = c.z - me.z;
      const b = CELLS.filter(([i, j]) => { const u = mid(i) - me.x, v = mid(j) - me.z, l = Math.hypot(u, v); return Math.abs(i - X) + Math.abs(j - Y) <= 2 && l > 2.6 && l < 6 && (u * fx + v * fz) / (l * d) < -.3 && clearView(me.x, me.z, mid(i), mid(j)) && !Object.values(cats).some(o => o !== c && o.spot[0] === i && o.spot[1] === j); })[0];
      c.ghost = true; if (b) { c.move(b); if (target === id) track(true); line('…사라졌다. 등 뒤가 서늘하다.', 6); continue; }
    }
    if (running && d < 6) {
      if (id === 'tux' && !c.ran) { c.ran = true; c.pose('flee'); c.seen = false; place('tux', 5); seek('tux'); line('발소리에 놀란 점박이가 다른 화분 뒤로 순간이동했다! 이번엔 걸어가자.'); continue; }
      if (id === 'cheese' && !c.spook) { c.spook = 1; line('치즈가 뛰어오는 소리에 미간을 찌푸렸다.'); }
    }
    if (d < 2.3) { c.seen = c.ran = false; return meet(id); }
  }
  const T = cats.siam; if (T.mood === 'walk' && now - T.step > .3) T.pose('idle');
  track(); doors();
  if (now > meowAt) {
    let c = Math.random() < .85 ? cats[target] : near; if (c.id === 'mist') c = cats[pick(IDS.filter(i => i !== 'mist'))];   // 달빛이는 울지 않는다
    const R = roomAt(me.x, me.z), Q = roomAt(c.x, c.z), [hx, hz] = R === Q ? [c.x, c.z] : R ? doorIn(R) : Q ? doorOut(Q) : [c.x, c.z];   // 벽 너머 소리는 문 쪽에서 들린다
    const d = Math.hypot(hx - me.x, hz - me.z) + (R === Q ? 0 : 9);
    let a = Math.atan2(-(hx - me.x), -(hz - me.z)) - me.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));   // +왼쪽 / -오른쪽
    play('meow', Math.max(.06, .75 - d / 34), Math.max(-1, Math.min(1, -Math.sin(a))), RATE[c.id] || 1);
    const m = $('meow'), side = Math.abs(a) > .5; m.textContent = (side && a > 0 ? '← ' : '') + (d < 8 ? '야옹!' : d < 18 ? '야옹' : '야옹…') + (side && a < 0 ? ' →' : '');
    m.style.left = side ? (a > 0 ? '16%' : '84%') : '50%'; m.style.opacity = d < 8 ? 1 : d < 18 ? .8 : .55; setTimeout(() => { m.style.opacity = 0; }, 1500);
    meowAt = now + 4.5 + Math.random() * 3;
  }
}

/* ---------- 화면 ---------- */
let before = 0;
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), look = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
function frame(ms) {
  requestAnimationFrame(frame);
  now = ms / 1000; const dt = Math.min(.1, now - before); before = now; const open = $('guide').open || $('album').open;
  if (mode === 'walk' && !open && !passing && !BOT.talking) { walk(dt); if (mode === 'walk') BOT.step(dt); } BOT.draw();
  if (live && !open) { left -= dt; $('time').style.transform = `scaleX(${Math.max(0, left / limit())})`; if (left <= 0) act(CATS[who.id].idle, true); }
  const close = who && (mode === 'meet' || mode === 'end');
  if (close) {                                             // 쪼그려 앉아 눈높이를 맞춘다
    const a = Math.atan2(me.x - who.x, me.z - who.z), [R, ey, ly, le] = who.L.near || [1.42, .52, .43, .2];
    camP.set(who.x + Math.sin(a) * R, ey, who.z + Math.cos(a) * R); look.lookAt(camP, new THREE.Vector3(who.x, mode === 'end' ? le : ly, who.z), up); camQ.setFromRotationMatrix(look);
  } else { const sway = mode === 'menu' && !calm.matches ? Math.sin(now * .25) * .12 : 0; camP.set(me.x, EYE + Math.sin(me.bob) * .025, me.z); eul.set(me.pitch, me.yaw + sway, 0); camQ.setFromEuler(eul); }
  const k = close || now < grace ? 1 - Math.exp(-dt * 5) : 1; camera.position.lerp(camP, k); camera.quaternion.slerp(camQ, k);
  for (const id in cats) cats[id].update(dt, who === cats[id] && close);
  const inside = roomAt(me.x, me.z); for (const id in cats) { const c = cats[id], v = roomAt(c.x, c.z) === inside && (!close || c === who);   // 밀당 중에는 한 마리만
    c.g.visible = v; if (!v) c.sh.visible = false; }
  const raining = close ? who.id === 'button' && who.mood !== 'end_hidden' : mode === 'walk' && target === 'button'; world.weather(raining && !inside, dt, camera.position.x, camera.position.z); patter(raining, inside);
  renderer.toneMappingExposure = 1.35 * (1 - .88 * (close ? who.cur.dk : 0));   // 까미가 숨으면 골목도 어두워진다
  const e = who ? who.cur.red : 0; $('red').style.opacity = e;
  for (const p of world.pots) p.m.visible = p.s.visible = !Object.values(cats).some(c => c.spot && c.spot.join() === p.cell);
  world.update(camera.position.x, camera.position.z); world.fill.position.copy(camera.position); world.fill.position.y += .7; world.fill.intensity += ((close ? 5 : 0) - world.fill.intensity) * Math.min(1, dt * 4);
  const W = $('stage').clientWidth, H = $('stage').clientHeight, d = Math.min(1.75, devicePixelRatio || 1);
  if (W && H && (frame.w !== W || frame.h !== H)) { frame.w = W; frame.h = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
  const fov = close ? Math.max(48, Math.min(70, 2 * Math.atan(.5 / Math.max(.55, W / H) * .78) * 180 / Math.PI)) : W < H ? 72 : 62;
  camera.fov += (fov - camera.fov) * k; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.render(scene, camera);
}
const SRC = { cat: ART.cat, hand: ART.hand, ...ART3 };
Promise.all([...Object.keys(SRC).map(k => pic(SRC[k]).then(i => [k, i])), document.fonts ? Promise.race([document.fonts.load("700 52px Galmuri11", '러브선'), new Promise(r => setTimeout(r, 1500))]).catch(() => 0) : 0]).then(list => {
  im = Object.fromEntries(list.filter(Array.isArray).filter(x => x.length === 2 && x[1] instanceof Image));
  try { renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true }); } catch (e) { $('cText').textContent = '이 기기에서는 3D 화면을 열 수 없어요. 2D판 「골목의 냥아치」를 즐겨 주세요.'; $('start').disabled = true; return; }
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.35;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(70, 1, .05, 200); camP = new THREE.Vector3(me.x, EYE, me.z); camQ = new THREE.Quaternion(); camera.position.copy(camP);
  world = buildWorld(scene, im); for (const id in CATS) cats[id] = new Cat(id);
  BOT.build(); place('cheese', 5); place('tux', 7); place('button', 5); place('mist', 5); place('kkami', 5); place('snow', 5); place('siam', 6);
  // 페이지가 새 버전으로 바뀌어도 하던 데서 이어 한다
  const hot = window.claude && window.claude.hot;
  if (hot) { hot.snapshot(() => ({ me, mode, S, id: who && who.id })); hot.ready(d => { if (!d || !d.me || d.mode === 'menu') return; Object.assign(me, d.me); if (d.mode === 'meet' && d.S && CATS[d.id]) { cats[d.id].move([cellOf(me.x), cellOf(me.z)]); me.x += .9; meet(d.id, d.S); } else goWalk('다시 골목이다.'); }); }
  requestAnimationFrame(frame);
});
showMenu();
