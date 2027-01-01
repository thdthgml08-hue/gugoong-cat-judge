// 3D 그림 담당: 우주 배경, 매끈한 행성, 별씨앗(나), 별먼지, 초신성.
const Space = (() => {
  const T = THREE, cv = document.getElementById('cv'); let gl; T.ColorManagement.enabled = false;
  try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return { ok: false }; }
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 3000);
  const NOISE = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1+7.)*.29+n3(p*4.3+3.)*.16;}`;
  const SUN = new T.Vector3(.55, .5, .67).normalize();
  // 성운 배경
  const sky = new T.Mesh(new T.SphereGeometry(1500, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { m: { value: new T.Vector3(1, 1, 1) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec3 d;uniform vec3 m;void main(){vec3 p=normalize(d);float a=fb(p*2.+3.),b=fb(p*2.6+11.+a);vec3 c=mix(vec3(.035,.07,.16),vec3(.06,.17,.3),smoothstep(.3,.75,a));c=mix(c,vec3(.42,.2,.36),smoothstep(.5,.82,b)*.75);c=mix(c,vec3(.95,.62,.48),smoothstep(.66,.95,b*a*1.9)*.35);gl_FragColor=vec4(c*m,1.);}` })); scene.add(sky);
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.65)'); g.addColorStop(.5, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const glow = (col, s, o = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: col, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o })); m.scale.setScalar(s); return m; };
  // 떠다니는 원자: 글자가 적힌 작은 구슬
  const beads = {}; function bead(k) { if (beads[k]) return beads[k]; const c = document.createElement('canvas'), A = ATOM[k]; c.width = c.height = 128; const x = c.getContext('2d'); let q = x.createRadialGradient(64, 64, 20, 64, 64, 64); q.addColorStop(0, A.c + 'bb'); q.addColorStop(1, A.c + '00'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); q = x.createRadialGradient(44, 42, 1, 44, 42, 13); q.addColorStop(0, '#fff'); q.addColorStop(1, A.c); x.fillStyle = q; x.beginPath(); x.arc(64, 64, 34, 0, 7); x.fill(); x.fillStyle = A.ink; x.font = '700 40px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k, 64, 67); return beads[k] = new T.CanvasTexture(c); }
  const setAtom = (m, k) => { m.material.map = bead(k); m.userData.k = k; m.scale.setScalar(k === 'H' ? .8 : 1.05); };
  const atom = k => { const m = new T.Sprite(new T.SpriteMaterial({ map: bead(k), transparent: true, depthWrite: false })); setAtom(m, k); return m; };
  const points = (n, size, col, o) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); const m = new T.Points(g, new T.PointsMaterial({ map: soft, size, color: col, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); m.frustumCulled = false; scene.add(m); return m; };
  const dots = (n, s, c) => { const m = points(n, s, c, 1); scene.remove(m); return m; };
  const far = points(420, 14, '#fff3e0', .9); { const a = far.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const v = new T.Vector3().randomDirection().multiplyScalar(1200); a.setXYZ(i, v.x, v.y, v.z); } }

  // 매끈한 행성. grow 값 여섯 개(온기 바다 공기 숲 생명 노래)가 0에서 1로 자라며 모습이 바뀐다
  const SV = 'varying vec3 o,w,v;void main(){o=normalize(position);w=normalize(mat3(modelMatrix)*position);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize((viewMatrix*vec4(w,0.)).xyz);v.z=clamp(dot(v,normalize(-p.xyz)),0.,1.);gl_Position=projectionMatrix*p;}';
  function planet(d) {
    const g = new T.Group(), u = { g: { value: [0, 0, 0, 0, 0, 0] }, t: { value: 0 }, sd: { value: d.seed }, sun: { value: SUN }, a: { value: new T.Color(d.a) }, b: { value: new T.Color(d.b) }, s: { value: new T.Color(d.s) }, f: { value: new T.Color(d.f || '#8fd6a3') }, r: { value: new T.Color(d.h) }, cold: { value: 0 }, hot: { value: 0 }, sc: { value: new T.Vector3(1, 1, 1) } };
    const ball = new T.Mesh(new T.SphereGeometry(d.r, 72, 48), new T.ShaderMaterial({ uniforms: u, vertexShader: SV, fragmentShader: NOISE + `varying vec3 o,w,v;uniform float g[6];uniform float t,sd;uniform vec3 sun,a,b,s,f,r,sc;uniform float cold,hot;
void main(){vec3 p=o*1.5+sd;float e=fb(p),k=fb(p*1.3+9.),band=.5+.5*sin(o.y*5.+e*5.);
vec3 c=mix(a,b,smoothstep(.25,.75,mix(k,band,.35)));float gr=dot(c,vec3(.33));c=mix(mix(vec3(gr),c,.45)*.72,c,g[0]);
float land=smoothstep(.45,.52,e);vec3 fo=mix(f,f*vec3(.75,.88,.9),smoothstep(.35,.7,k));c=mix(c,fo,g[3]*(.8+.2*smoothstep(.3,.6,k))*.95);
float lv=mix(.0,1.,g[1]);vec3 se=mix(s*1.18,s*.8,smoothstep(.5,.2,e));float wet=(1.-smoothstep(.47,.5,e+(1.-lv)*.5))*(1.-hot);c=mix(c,vec3(1.,.95,.82),g[1]*(1.-smoothstep(.0,.03,abs(e-.505)))*.5);c=mix(c,se,wet);float ic=cold*(.3+.7*g[1]);c=mix(c,mix(vec3(.74,.86,.97),vec3(.96,.98,1.),smoothstep(.35,.65,k)),ic*.88);c=mix(c,c*vec3(1.12,.66,.5),hot*.75);
float pole=smoothstep(.8,.93,abs(o.y)+(k-.5)*.12);c=mix(c,vec3(.97,.98,1.),pole*g[2]*.8);
float cl=smoothstep(.52,.72,fb(vec3(o.x,o.y*1.8,o.z)*2.1+vec3(t*.018,sd,t*.012)));c=mix(c,vec3(1.),cl*g[2]*.75);
float l=dot(w,sun),day=smoothstep(-.35,.75,l);vec3 col=c*mix(vec3(.13,.16,.32),vec3(1.1,1.04,.98)*sc,day);
col+=vec3(1.,.72,.42)*g[5]*(1.-day)*(1.-wet)*smoothstep(.4,.75,fb(p*2.+4.))*.75;
col+=f*g[4]*(1.-day)*smoothstep(.55,.8,abs(o.y))*(.35+.2*sin(o.x*6.+t*.6))*1.1;
float rim=pow(1.-v.z,3.);col+=r*rim*(.25+.75*g[2])*(.3+.7*day);gl_FragColor=vec4(col,1.);}` }));
    const air = new T.Mesh(new T.SphereGeometry(d.r * 1.16, 48, 32), new T.ShaderMaterial({ uniforms: { r: u.r, g: u.g, sun: u.sun }, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n,q,w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);w=normalize(mat3(modelMatrix)*normal);q=normalize(p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,q,w;uniform vec3 r,sun;uniform float g[6];void main(){float d=clamp(dot(n,q),0.,1.);gl_FragColor=vec4(r,pow(d,2.6)*2.4*(.2+.8*g[2])*(.45+.55*smoothstep(-.5,.6,dot(w,sun))));}' }));
    const halo = glow(d.h, d.r * 5, .16); g.add(ball, air, halo);
    if (d.ring) { const m = new T.Mesh(new T.RingGeometry(d.r * 1.45, d.r * 2.2, 96), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(d.ring) }, i: { value: d.r * 1.45 }, o: { value: d.r * 2.2 } }, vertexShader: 'varying float q;uniform float i,o;void main(){q=(length(position.xy)-i)/(o-i);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float q;uniform vec3 c;void main(){float a=smoothstep(0.,.15,q)*smoothstep(1.,.7,q)*(.6+.25*sin(q*16.));gl_FragColor=vec4(c,a*.75);}' })); m.rotation.set(1.2, .25, 0); g.add(m); }
    g.position.set(...d.p); scene.add(g); return { d, g, u, ball, halo, pals: [], to: [0, 0, 0, 0, 0, 0] };
  }
  const face = {}; function emoji(ch) { if (face[ch]) return face[ch]; const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'); x.font = '116px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 80, 88); const t = new T.CanvasTexture(c); return face[ch] = t; }
  function pals(P, ch, n) { if (P.em !== ch) { P.pals.forEach(m => P.g.remove(m)); P.pals.length = 0; P.em = ch; } while (P.pals.length < n) { const m = new T.Sprite(new T.SpriteMaterial({ map: emoji(ch), transparent: true, depthWrite: false })), i = P.pals.length; m.scale.setScalar(.01); m.userData = { a: i * 2.1, y: (i % 3 - 1) * .42, s: .16 + i % 2 * .05, z: 0 }; P.g.add(m); P.pals.push(m); } }
  // 늙은 별과 초신성
  function star(p, r) { const g = new T.Group(); const core = new T.Mesh(new T.SphereGeometry(r, 48, 32), new T.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: SV, fragmentShader: NOISE + 'varying vec3 o,w,v;uniform float t;void main(){float e=fb(o*2.+t*.06);vec3 c=mix(vec3(.95,.34,.25),vec3(1.,.74,.42),smoothstep(.3,.7,e));gl_FragColor=vec4(c+vec3(1.,.5,.3)*pow(1.-v.z,2.)*.5,1.);}' })); g.add(core, glow('#ff8a5c', r * 6, .7)); g.position.set(...p); scene.add(g); return { g, core }; }
  let nova = null; function burst(p, done) { const g = new T.Group(); g.position.copy(p); const cols = ['#ffd9a0', '#ff9fb0', '#8fd0ff'], shells = cols.map((c, i) => { const m = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) }, a: { value: 0 }, s: { value: i * 5 } }, vertexShader: SV, fragmentShader: NOISE + 'varying vec3 o,w,v;uniform vec3 c;uniform float a,s;void main(){float e=fb(o*2.2+s);gl_FragColor=vec4(c,a*(pow(1.-v.z,1.6)*.9+.12)*smoothstep(.3,.75,e)*.42);}' })); g.add(m); return m; }); const fl = glow('#fff0d8', 1, 1); g.add(fl); scene.add(g); nova = { g, shells, fl, t: 0, done }; }

  // 나: 빛나는 별씨앗과 꼬리
  const me = new T.Group(); me.add(new T.Mesh(new T.SphereGeometry(.2, 24, 16), new T.MeshBasicMaterial({ color: '#fffaf0' })), glow('#ffd9a8', 1.7, 1), glow('#ff9fb8', 3.6, .4)); scene.add(me);
  const TN = 60, trail = points(TN, .75, '#ffcfa8', .5), tp = []; const MN = 46, mv = [...Array(MN)].map(() => new T.Vector3()); const motes = mv.map(() => { const m = atom('H'); scene.add(m); return m; });
  const ro = new ResizeObserver(() => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 64 : 50; cam.updateProjectionMatrix(); }); ro.observe(cv);
  const lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: .75 })); lines.frustumCulled = false; scene.add(lines);
  const link = ps => { const a = []; for (let i = 1; i < ps.length; i++) a.push(...ps[i - 1].toArray(), ...ps[i].toArray()); lines.geometry.setAttribute('position', new T.Float32BufferAttribute(a, 3)); };
  function draw(dt, t, list, stars) {
    sky.position.copy(cam.position); far.position.copy(cam.position);
    for (const P of list) { P.u.t.value = t; P.ball.rotation.y = t * .045; const g = P.u.g.value; for (let i = 0; i < 6; i++) g[i] += (P.to[i] - g[i]) * Math.min(1, dt * .9); P.halo.material.opacity = .14 + g[5] * .22;
      const near = P.g.position.distanceTo(cam.position) < 80; for (const m of P.pals) { m.visible = near; const u = m.userData; u.z = Math.min(1, u.z + dt * .7); const a = u.a + t * u.s, r = P.d.r * (1.13 + Math.sin(t + u.a) * .02); m.position.set(Math.cos(a) * r * Math.cos(u.y), Math.sin(u.y) * r, Math.sin(a) * r * Math.cos(u.y)); m.scale.setScalar(P.d.r * .24 * u.z); } }
    for (const s of stars) { s.core.material.uniforms.t.value = t; s.g.scale.setScalar(1 + Math.sin(t * .9) * .025); }
    tp.unshift(me.position.clone()); tp.length = Math.min(tp.length, TN); const a = trail.geometry.attributes.position; for (let i = 0; i < TN; i++) { const q = tp[Math.min(i, tp.length - 1)], w = i * .004; a.setXYZ(i, q.x + Math.sin(t * 2 + i * .3) * w, q.y + Math.cos(t * 1.7 + i * .3) * w, q.z); } a.needsUpdate = true;
    mv.forEach((v, i) => { const m = motes[i]; m.position.copy(v); m.material.rotation = api.wob ? Math.sin(t * 9 + i) * .35 : 0; if (api.wob) m.position.y += Math.sin(t * 14 + i * 2) * .07; if (v.k && m.userData.k !== v.k) setAtom(m, v.k); });
    if (nova) { const n = nova; n.t += dt; n.shells.forEach((m, i) => { const q = Math.max(0, n.t - i * .35); m.scale.setScalar(.1 + 30 * (1 - Math.exp(-q * .55)) * (1 - i * .16)); m.material.uniforms.a.value = Math.min(1, q * 1.5) * Math.max(0, 1 - q / 7.5); }); n.fl.scale.setScalar(12 + n.t * 16); n.fl.material.opacity = .85 * Math.max(0, 1 - n.t / 3); if (n.done && n.t > 2.6) { n.done(); n.done = null; } if (n.t > 8.5) { scene.remove(n.g); nova = null; } }
    gl.render(scene, cam);
  }
  const api = { ok: true, wob: false, NOISE, tint: m => sky.material.uniforms.m.value.set(...m), gl, glow, dots, emoji, soft, atom, setAtom, T, scene, cam, cv, me, mv, planet, pals, star, burst, link, draw, busy: () => !!nova, clear: l => l.forEach(o => scene.remove(o.g)), trailReset: () => tp.length = 0 };
  return api;
})();
