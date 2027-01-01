// 행성 설계에 쓰는 진짜 공식. 지구와 태양을 1로 놓고 계산한다.
//  받는 빛     S = L / d²                       (거리가 두 배면 빛은 4분의 1)
//  햇빛만의 온도 Te = 278.5 × (S × (1 − A))^¼ K   (A는 빛을 튕겨 내는 비율)
//  땅 온도     T = Te × (1 + 0.75 τ)^¼ K        (τ는 공기가 열을 붙잡는 정도, 지구는 약 0.83)
//  1년 길이    P = 365.25 × √(d³ / (G M)) 일     (케플러 제3법칙. G는 중력 세기, 우리 우주가 1)
//  별 밝기     L ∝ G⁴                            (무게가 같은 별일 때의 어림 법칙)
//  우주의 끝    암흑에너지 Λ가 0보다 작으면 평평한 우주는 t = 2π / (3 H₀ √|Λ|)에 다시 쪼그라든다 (1/H₀는 약 144억 년)
const PH = {
  G: 1,
  ours: { g: 1, lam: .69, x: null },
  // 상상 법칙: 진짜 과학이 아니거나 아직 확인되지 않은 것
  odd: { string: ['초끈', '원자를 크게 보면 작은 끈이 떨고 있대.'], echo: ['메아리', '원자를 주우면 가끔 하나가 더 따라와.'], fond: ['다정한 원자', '원자가 멀리서도 너를 알아보고 다가와.'], slow: ['느긋한 시간', '낮과 밤이 세 배 천천히 흘러.'] },
  roll() { const k = Object.keys(PH.odd), s = Math.random() < .5 ? -1 : 1; return { g: +(1 + s * (.05 + Math.random() * .12)).toFixed(2), lam: +(Math.random() < .5 ? -.1 - Math.random() * .8 : .1 + Math.random() * .9).toFixed(2), x: k[Math.random() * k.length | 0] }; },
  crunch: lam => lam < 0 ? 144 * 2 * Math.PI / (3 * Math.sqrt(-lam)) : null, // 억 년
  stars: { red: { name: '붉은 왜성', L: .015, M: .3, c: '#ff8f6b', tint: [1.06, .84, .72] }, sun: { name: '노란 별', L: 1, M: 1, c: '#ffd873', tint: [1, 1, 1] }, white: { name: '하얀 별', L: 5, M: 1.5, c: '#dbe8ff', tint: [.93, .98, 1.1] } },
  // 행성 종류: 색과 반사율 A. 첫 번째는 그 행성의 원래 색을 쓴다
  kinds: { rock: { name: '암석', A: .3 }, ice: { name: '얼음', A: .6, a: '#bcd9f2', b: '#f7fcff', s: '#7fb2f0', h: '#cfeaff' }, sand: { name: '사막', A: .35, a: '#e3a765', b: '#f8dca4', s: '#5cc0b8', h: '#ffd79a' }, neon: { name: '빛나는 정글', A: .15, a: '#5b60b8', b: '#9d8df0', s: '#46d3e0', h: '#8ff5e6' }, deep: { name: '바다', A: .1, a: '#7cc7d8', b: '#d6f3ee', s: '#4f9be6', h: '#a8dcff' } },
  calc(d) { const s = PH.stars[d.star0 || 'sun'], A = PH.kinds[d.kind || 'rock'].A, au = d.au ?? 1, tau = d.tau ?? .83, L = s.L * PH.G ** 4, S = L / au ** 2, Te = 278.5 * (S * (1 - A)) ** .25, T = Te * (1 + .75 * tau) ** .25; return { S, A, au, tau, Te, T, C: T - 273.15, year: 365.25 * Math.sqrt(au ** 3 / (s.M * PH.G)), L, M: s.M }; },
  // 온도 C가 되는 거리 (물이 어는 선, 끓는 선을 그릴 때)
  dist(d, C) { const p = PH.calc({ ...d, au: 1 }); return (p.T / (C + 273.15)) ** 2; },
  state: C => C < 0 ? 'ice' : C > 100 ? 'hot' : 'wet',
};
if (typeof module !== 'undefined') module.exports = PH;
