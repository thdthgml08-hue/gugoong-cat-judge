// 진화 담당: 지구가 걸어온 길(순서와 시기)과 자연선택 계산
const EVO = [
  { sp: 'cell', n: '첫 세포', when: '35억~40억 년 전쯤', say: '바닷속 작은 방울이 스스로를 베끼기 시작했어. 크게 확대해서 보여 줄게.' },
  { sp: 'green', n: '산소를 만드는 세포', when: '약 24억 년 전', say: '햇빛을 먹고 산소를 내보내는 세포야. 덕분에 숨 쉴 공기가 쌓였어.' },
  { sp: 'fish', em: '🐟', n: '물고기', when: '약 5억 년 전', say: '세포들이 모여 몸이 됐어. 물가로 가면 만날 수 있어.' },
  { sp: 'fish', em: '🐟', n: '땅으로 올라온 식물', when: '약 4억 7천만 년 전', say: '이끼처럼 작은 식물이 먼저 올라오고, 나중에 숲이 됐어.' },
  { sp: 'walk', em: '🦎', n: '땅을 걷는 첫 친구', when: '약 3억 7천만 년 전', say: '지느러미가 조금씩 다리로 바뀌어서 물 밖으로 걸어 나왔어.' },
  { sp: 'dino', em: '🦕', n: '공룡', when: '약 2억 3천만 년 전부터', say: '쿵, 쿵. 목이 긴 친구 옆에 작은 깃털 공룡도 있어. 새는 깃털 공룡 쪽에서 나왔어.' },
  { sp: '🕊️', em: '🕊️', n: '소행성', when: '6600만 년 전', say: '공룡은 거의 다 사라졌지만, 깃털 공룡의 한 갈래인 새는 살아남았어.' },
  { sp: null, n: '지금의 친구', when: '', say: '' },
];
const Evo = {
  // 지금 이 행성에 사는 종류. 예전 저장은 evo 없이 life만 있다
  sp: d => d.life ? d.life === '🦕' ? 'dino' : d.life : d.step >= 5 && d.evo != null ? EVO[d.evo].sp : null,
  em: d => d.life || (d.step >= 5 && d.evo != null && EVO[d.evo].em) || null,
  going: d => d.step === 5 && !d.life,
  // 환경에 유리한 정도 (0~1). 추우면 털, 더우면 열을 내보내는 큰 귀. 빛과 지느러미는 행성 종류로 정하는 상상
  want(C, kind) { const fur = Math.max(0, Math.min(1, (32 - C) / 32)); return { fur, ear: 1 - fur, glow: kind === 'neon' ? 1 : 0, fin: kind === 'deep' ? 1 : 0 }; },
  // 자연선택: 60마리가 조금씩 다르게 태어나고, 환경에 가까울수록 살아남아 새끼를 남긴다
  select(C, kind, gens = 40, rnd = Math.random) { const w = Evo.want(C, kind), K = Object.keys(w), g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5, cl = v => Math.max(0, Math.min(1, v)), mean = a => Object.fromEntries(K.map(k => [k, a.reduce((s, x) => s + x[k], 0) / a.length]));
    let pop = [...Array(60)].map(() => Object.fromEntries(K.map(k => [k, cl((k === 'glow' || k === 'fin' ? .1 : .5) + g() * .25)]))); const from = mean(pop);
    for (let n = 0; n < gens; n++) { const fit = pop.map(x => Math.exp(-K.reduce((s, k) => s + (x[k] - w[k]) ** 2, 0) / .5)), sum = fit.reduce((a, b) => a + b), parent = () => { let r = rnd() * sum, i = 0; while (i < 59 && (r -= fit[i]) > 0) i++; return pop[i]; }; pop = pop.map(() => { const a = parent(), b = parent(); return Object.fromEntries(K.map(k => [k, cl((rnd() < .5 ? a : b)[k] + g() * .12)])); }); }
    return { from, to: mean(pop), gens }; },
};
// 사람들: 발명할 때마다 땅이 먹여 살릴 수 있는 수(K)가 커지고, 인구는 K에 가까워질수록 느리게 는다 (로지스틱 곡선)
const CIV = [
  { k: 12, art: '🔥', btn: '첫 불 켜기' },
  { k: 30, art: '🌾', btn: '농사 시작하기', n: '불', say: '무섭던 밤이 처음으로 따뜻해졌어. 사람의 조상들은 약 40만 년 전부터 불을 널리 썼대.' },
  { k: 300, art: '📜', btn: '글자 만들기', n: '농사', say: '지구에서는 약 1만 2천 년 전에 시작됐어. 먹을 게 늘어서 한곳에 집을 짓고 살게 됐지.' },
  { k: 3000, art: '📚', btn: '첫 책 쓰기', n: '글자와 도시', say: '지구에서는 약 5천 년 전이야. 이제 이야기를 적어서 남길 수 있어. 첫 글은 너에 대한 거래.' },
  { k: 4000, art: '⚖️', btn: '법 만들기', n: '첫 책', say: '지구에서는 약 4천 년 전에 점토판에 길가메시 이야기를 적었어. 이 마을의 첫 책은 첫 불을 켠 밤 이야기야.' },
  { k: 5000, n: '첫 법', say: '다툼이 나면 주먹 말고 약속으로 풀기로 했어. 지금 남아 있는 가장 오래된 법은 약 4100년 전 우르남무 법전이래.' },
];
const Civ = {
  // 15°C에서 가장 넉넉하고, 너무 춥거나 더우면 줄어든다 (게임용 어림)
  cap: (civ, C) => Math.round(CIV[civ].k * Math.max(.25, Math.exp(-(((C - 15) / 30) ** 2)))),
  grow: (p, K, dt, r = .14) => p + r * p * (1 - p / K) * dt,
};
if (typeof module !== 'undefined') module.exports = { EVO, Evo, CIV, Civ };
