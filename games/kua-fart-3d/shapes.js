// 둥근 덩어리들을 찰흙처럼 이어 붙여 매끈한 3D 모형을 만드는 도구
const SH = (() => {
  let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // 덩어리: S=공 E=타원 C=막대(끝 굵기 다름). i = 색 번호, k = 이어 붙는 부드러움
  const S = (p, r, i = 0, k = .03) => ({ t: 0, a: p, r: [r, r, r], i, k });
  const E = (p, r, i = 0, k = .03) => ({ t: 0, a: p, r, i, k });
  const C = (a, b, r1, r2, i = 0, k = .03) => ({ t: 1, a, b, r1, r2, i, k });
  function dist(q, x, y, z) {
    if (q.t === 0) { const [a, b, c] = q.r, X = x - q.a[0], Y = y - q.a[1], Z = z - q.a[2], k0 = Math.hypot(X / a, Y / b, Z / c), k1 = Math.hypot(X / a / a, Y / b / b, Z / c / c); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; }
    const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2], X = x - q.a[0], Y = y - q.a[1], Z = z - q.a[2]; let h = (X * bx + Y * by + Z * bz) / (bx * bx + by * by + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h; return Math.hypot(X - bx * h, Y - by * h, Z - bz * h) - (q.r1 + (q.r2 - q.r1) * h);
  }
  function field(ps, x, y, z) { let d = 1e3; for (const q of ps) { const e = dist(q, x, y, z), k = q.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; } return d; }
  function mesh(ps, step) { // surface nets
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of ps) for (let i = 0; i < 3; i++) { const l = q.t ? Math.min(q.a[i] - q.r1, q.b[i] - q.r2) : q.a[i] - q.r[i], h = q.t ? Math.max(q.a[i] + q.r1, q.b[i] + q.r2) : q.a[i] + q.r[i]; lo[i] = Math.min(lo[i], l); hi[i] = Math.max(hi[i], h); }
    const n = lo.map((l, i) => Math.ceil((hi[i] - l) / step) + 5), o = lo.map(l => l - step * 2), [nx, ny, nz] = n, v = new Float32Array(nx * ny * nz); let c = 0;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) v[c++] = field(ps, o[0] + x * step, o[1] + y * step, o[2] + z * step);
    const id = new Int32Array(v.length).fill(-1), P = [], I = [], at = (x, y, z) => x + nx * (y + ny * z);
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { let sx = 0, sy = 0, sz = 0, m = 0; const g = (a, b) => { const va = v[at(x + (a & 1), y + (a >> 1 & 1), z + (a >> 2))], vb = v[at(x + (b & 1), y + (b >> 1 & 1), z + (b >> 2))]; if (va < 0 === vb < 0) return; const t = va / (va - vb); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; };
      g(0, 1); g(2, 3); g(4, 5); g(6, 7); g(0, 2); g(1, 3); g(4, 6); g(5, 7); g(0, 4); g(1, 5); g(2, 6); g(3, 7); if (m) { id[at(x, y, z)] = P.length / 3; P.push(o[0] + (x + sx / m) * step, o[1] + (y + sy / m) * step, o[2] + (z + sz / m) * step); } }
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const s = v[at(x, y, z)] < 0; const quad = (a, b, c, d, f) => f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); if (s !== v[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], s); if (s !== v[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], s); if (s !== v[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], s); }
    const N = new Float32Array(P.length), T = new Uint8Array(P.length / 3), e = step * .5;
    for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; let a = field(ps, x + e, y, z) - field(ps, x - e, y, z), b = field(ps, x, y + e, z) - field(ps, x, y - e, z), c = field(ps, x, y, z + e) - field(ps, x, y, z - e); const l = Math.hypot(a, b, c) || 1; N.set([a / l, b / l, c / l], i); let bd = 1e9; for (const q of ps) { const d = dist(q, x, y, z); if (d < bd) { bd = d; T[i / 3] = q.i; } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); g.userData.tag = T; return g;
  }
  // 색 입히기: 색 번호 → 색 (또는 위치를 받는 함수)
  function paint(g, cols, own) { const h = own ? g.clone() : g, p = h.attributes.position, c = new Float32Array(p.count * 3), t = g.userData.tag, k = new THREE.Color(); for (let i = 0; i < p.count; i++) { const q = typeof cols === 'function' ? cols(p.getX(i), p.getY(i), p.getZ(i), t[i]) : cols[t[i]]; k.set(q); c.set([k.r, k.g, k.b], i * 3); } h.setAttribute('color', new THREE.BufferAttribute(c, 3)); return h; }
  const tex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = 'srgb'; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  return { R, S, E, C, mesh, paint, tex };
})();
