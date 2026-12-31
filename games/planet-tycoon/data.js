// 게임의 숫자와 글은 전부 여기 있다. 밸런스를 바꾸고 싶으면 이 파일만 고치면 된다.
// 자원: E 에너지, M 광물, B 생기, K 지식
const RES = { E: '에너지', M: '광물', B: '생기', K: '지식' };
const ENV = { heat: '온기', air: '공기', sea: '바다' };

const WORLDS = [
  { id: 'moka', name: '모카', title: '말랑별', desc: '버섯 숲이 잠든 별. 생기가 25% 더 나와.', folk: '몽글이', plant: 'mushroom',
    bonus: { B: 1.25 }, base: { heat: 15, air: 5, sea: 5 }, seaName: '민트 바다',
    ui: ['#1d1128', '#2b1a3a', '#3b264d', '#ff8a6b', '#2a0f0a'],
    land: '#7d5a86', live: '#e58fb0', rock: '#54406b', bed: '#3c2a52', cold: '#a79bb8', sea: '#58d6bd', glow: '#ff9fc4', p1: '#ff6f61', p2: '#fff0dc', body: '#fff1b8' },
  { id: 'yuri', name: '유리', title: '서리별', desc: '수정이 자라는 별. 지식이 25% 더 나와.', folk: '유리새', plant: 'crystal',
    bonus: { K: 1.25 }, base: { heat: 0, air: 10, sea: 15 }, seaName: '은빛 바다',
    ui: ['#0b2033', '#12304a', '#1d4361', '#ff9ecb', '#3a0a22'],
    land: '#7fa3b8', live: '#d9f1f4', rock: '#4c6f92', bed: '#2b4c6e', cold: '#cfdde8', sea: '#4f7fe0', glow: '#a4e4ff', p1: '#ff9ecb', p2: '#b9a4ff', body: '#ffffff' },
  { id: 'jaet', name: '그을음', title: '잿불별', desc: '바다가 용암인 별. 광물이 25% 더 나와.', folk: '불도롱', plant: 'ember',
    bonus: { M: 1.25 }, base: { heat: 25, air: 0, sea: 5 }, seaName: '용암 바다',
    ui: ['#1a0d0c', '#2c1714', '#43241e', '#ffb02e', '#2b1500'],
    land: '#5a4643', live: '#a3473a', rock: '#352b30', bed: '#241a1c', cold: '#6d6568', sea: '#ff6a1f', glow: '#ff9a4a', p1: '#ffc53d', p2: '#2f2226', body: '#ff7a5c' },
  { id: 'gori', name: '모래고리', title: '고리별', desc: '고리를 두른 사막 별. 에너지가 25% 더 나와.', folk: '모래냥', plant: 'cactus',
    bonus: { E: 1.25 }, base: { heat: 20, air: 5, sea: 0 }, seaName: '청록 바다', ring: true,
    ui: ['#062b2e', '#0c3d40', '#155255', '#ffc861', '#2f1c00'],
    land: '#c99a5b', live: '#f0cf72', rock: '#a0603f', bed: '#7d5138', cold: '#cbb89a', sea: '#1fb5ad', glow: '#ffe0a0', p1: '#2f9e8f', p2: '#ff7f6e', body: '#f7e3bd' },
];

// where: 지을 수 있는 땅 (land 땅+산, sea 바다, live 살아난 땅)
const BUILD = {
  sun:     { name: '태양꽃',   where: 'land', cost: { M: 12 },               grow: 1.11, out: { E: .8 },  desc: '에너지를 모아. 태양꽃끼리 붙이면 하나당 +15%.' },
  mine:    { name: '채굴 거미', where: 'land', cost: { E: 16 },               grow: 1.11, out: { M: .6 },  load: { heat: 1 }, desc: '광물을 캐. 산에 지으면 두 배. 온기를 조금 뺏어.' },
  heat:    { name: '온기탑',   where: 'land', cost: { E: 32, M: 28 },         grow: 1.15, env: { heat: 13 }, desc: '행성을 알맞은 온도로 맞춰.' },
  air:     { name: '숨결탑',   where: 'land', cost: { E: 28, M: 32 },         grow: 1.15, env: { air: 13 },  desc: '숨 쉴 공기를 만들어.' },
  spring:  { name: '바다샘',   where: 'sea',  cost: { E: 30, M: 30 },         grow: 1.15, env: { sea: 14 },  desc: '낮은 땅에서 솟아 바다를 채워.' },
  nest:    { name: '생명 둥지', where: 'land', cost: { E: 45, M: 30 },         grow: 1.14, out: { B: .5 },  need: 30, desc: '생기를 만들고 옆 땅을 되살려. 조화가 높을수록 많이 나와.' },
  village: { name: '마을',     where: 'live', cost: { M: 70, B: 40 },         grow: 1.15, out: { K: .4, E: .5 }, load: { air: 2, sea: 1 }, need: 45, desc: '주민이 살아. 바다 옆이면 +40%. 공기와 바다를 조금 써.' },
  lab:     { name: '별 관측소', where: 'land', cost: { E: 90, M: 80 },         grow: 1.17, out: { K: .6 },  desc: '지식을 쌓아. 마을 옆이면 +50%.' },
  wonder:  { name: '별씨앗 탑', where: 'live', cost: { E: 2500, M: 2500, B: 1200, K: 900 }, grow: 9, need: 85, pop: 400, one: true, desc: '이 별의 문명을 우주로 퍼뜨릴 탑. 완성하면 엔딩!' },
};
const LEVEL = [0, 1, 2.3, 4.5]; // 단계별 생산 배수

const TECH = [
  { id: 'sun',  name: '큰 꽃잎',     k: 40,  desc: '태양꽃 생산 +50%' },
  { id: 'mine', name: '다이아 이빨', k: 40,  desc: '채굴 거미 생산 +50%' },
  { id: 'root', name: '춤추는 뿌리', k: 60,  desc: '땅이 두 배 빨리 살아나' },
  { id: 'star', name: '별똥별 그물', k: 100, desc: '별똥별 보상 두 배, 자동으로 주워' },
  { id: 'soft', name: '살금살금 기술', k: 130, desc: '채굴 거미와 마을이 환경에 주는 부담 절반' },
  { id: 'tower', name: '탑의 합창',   k: 160, desc: '온기탑·숨결탑·바다샘 효과 +30%' },
  { id: 'home', name: '포근한 집',   k: 220, desc: '마을 주민 수 두 배' },
  { id: 'all',  name: '초지능 각성', k: 380, desc: '모든 생산 +25%' },
];

const QUESTS = [
  { t: '태양꽃을 3개 지어 에너지를 벌자', b: 'sun', n: 3, r: { M: 30 } },
  { t: '채굴 거미를 2개 지어 보자. 산이 좋아', b: 'mine', n: 2, r: { E: 40 } },
  { t: '태양꽃 5개로 늘리자', b: 'sun', n: 5, r: { M: 40 } },
  { t: '채굴 거미 4개로 늘리자', b: 'mine', n: 4, r: { E: 50 } },
  { t: '온기탑 2개로 별을 알맞게 데우자', b: 'heat', n: 2, r: { E: 40, M: 40 } },
  { t: '숨결탑 2개로 공기를 만들자', b: 'air', n: 2, r: { E: 40, M: 40 } },
  { t: '낮은 땅에 바다샘 2개를 파자', b: 'spring', n: 2, r: { E: 50, M: 50 } },
  { t: '조화 30%가 되면 생명 둥지 2개를 놓자', b: 'nest', n: 2, r: { B: 30 } },
  { t: '조화 45%가 되면 살아난 땅에 첫 마을을!', b: 'village', n: 1, r: { K: 30 } },
  { t: '별 관측소를 세워 지식을 쌓자', b: 'lab', n: 1, r: { K: 30 } },
  { t: '연구 탭에서 기술 2개를 배우자', tech: 2, r: { E: 150, M: 150 } },
  { t: '마을을 3곳으로 늘리자', b: 'village', n: 3, r: { B: 80 } },
  { t: '주민 150명을 모으자. 마을 단계를 올려 봐', b: 'village', pop: 150, r: { K: 80 } },
  { t: '조화를 85%까지 올리자', env: 85, r: { E: 300, M: 300 } },
  { t: '주민 400명을 모으자', b: 'village', pop: 400, r: { K: 150 } },
  { t: '별씨앗 탑을 세워 우주로 나가자!', b: 'wonder', n: 1, r: {} },
];

const EVENTS = [
  { t: '떠돌이 상인', d: '등에 달을 얹은 상인이 궤도에 들렀어. 광물을 사고 싶대.', a: [['광물 80 팔기', { M: -80, E: 160 }], ['그냥 보내기', {}]] },
  { t: '우주 고래', d: '거대한 고래가 별 옆을 지나가며 노래해. 어떻게 할까?', a: [['같이 노래하기', { K: 45 }], ['간식 주기 (생기 25)', { B: -25, M: 130 }]] },
  { t: '태양 폭풍', d: '뜨거운 바람이 몰려와. 막을 수도, 받아먹을 수도 있어.', a: [['방패 치기 (에너지 60)', { E: -60, K: 40 }], ['전부 흡수하기 (광물 40)', { E: 120, M: -40 }]] },
  { t: '땅속의 노랫소리', d: '아주 오래된 유적이 발견됐어.', a: [['조심조심 연구하기', { K: 55 }], ['녹여서 쓰기', { M: 140 }]] },
  { t: '하늘을 보는 {folk}', d: '아이 하나가 너를 향해 손을 흔들어. 네가 있는 걸 아나 봐.', folk: 1, a: [['반짝여서 답하기', { K: 35, B: 35 }], ['선물 내려 주기 (광물 50)', { M: -50, B: 110 }]] },
  { t: '{folk} 축제', d: '주민들이 별이 깨어난 날을 기념하고 싶대.', folk: 1, a: [['크게 열기 (에너지 90)', { E: -90, B: 90, K: 60 }], ['조촐하게', { B: 30 }]] },
];
