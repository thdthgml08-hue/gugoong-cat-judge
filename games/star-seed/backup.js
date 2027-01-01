// 우주 백업 담당: 저장된 우주를 글자 코드로 바꾸고, 코드를 다시 우주로 되돌린다.
// 코드 모양은 SEED1-방식-검사값-내용. (끝의 점까지) 이고, 서버로 보내는 것은 없다.
const Backup = (() => {
  const LIFE = ['🐋', '🐈', '🕊️', '🦋', '🐕', '🐅', '🐻', '🦕'], MAX = 300000;
  const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); };
  const to64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function through(u, Stream) { const r = new Blob([u]).stream().pipeThrough(new Stream('deflate-raw')).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) { r.cancel(); throw Error('너무 큼'); } out.push(value); } const all = new Uint8Array(n); let i = 0; for (const c of out) { all.set(c, i); i += c.length; } return all; }
  async function encode(d) { let u = new TextEncoder().encode(JSON.stringify(d)), how = 'r'; try { u = await through(u, CompressionStream); how = 'z'; } catch (e) {} const b = to64(u); return `SEED1-${how}-${sum(b)}-${b}.`; }

  // 코드는 남이 준 것일 수도 있다. 게임이 아는 모양의 값만 통과시키고, 글자에 꺾쇠나 따옴표가 있으면 거절한다
  const num = (v, a = -1e6, b = 1e6) => typeof v === 'number' && v >= a && v <= b, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, none = v => v == null;
  const spot = v => Array.isArray(v) && v.length === 3 && v.every(x => num(x, -5000, 5000)), hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
  const plain = (v, deep = 0) => v === null || typeof v === 'boolean' || (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' ? v.length < 200 && !/[<>"'`&\\]/.test(v) : typeof v === 'object' && deep < 6 && Object.entries(v).length < 60 && Object.entries(v).every(([k, x]) => /^\w{1,12}$/.test(k) && k !== '__proto__' && plain(x, deep + 1)));
  const planet = d => !!d && typeof d === 'object' && typeof d.n === 'string' && d.n.length < 20 && spot(d.p) && num(d.r, 1, 20) && int(d.step, 0, 6) && num(d.seed) && [d.a, d.b, d.s, d.h].every(hex) && [d.ring, d.f].every(v => none(v) || hex(v))
    && (none(d.kind) || own(PH.kinds, d.kind)) && (none(d.star0) || own(PH.stars, d.star0)) && (none(d.way) || own(WAY, d.way)) && (none(d.life) || LIFE.includes(d.life) || Object.values(WAY).some(w => w.em === d.life))
    && (none(d.evo) || int(d.evo, 0, (d.way ? WAY[d.way].era : EVO).length - 1)) && (none(d.civ) || int(d.civ, 0, CIV.length)) && [d.tau, d.au, d.sm, d.pop].every(v => none(v) || num(v, 0, 1e9)) && (none(d.log) || Array.isArray(d.log) && d.log.length <= 40 && d.log.every(k => typeof k === 'string'));
  const fine = d => !!d && typeof d === 'object' && plain(d) && Array.isArray(d.ps) && d.ps.length > 0 && d.ps.length <= 7 && d.ps.every(planet) && spot(d.me) && Array.isArray(d.nova) && d.nova.length <= 2 && d.nova.every(i => int(i, 0, 1))
    && (none(d.at) || ['H', 'C', 'N', 'O'].every(e => num(d.at[e], 0))) && (none(d.uni) || int(d.uni, 0, 4)) && (none(d.law) || num(d.law.g, .3, 3) && num(d.law.lam, -5, 5) && (none(d.law.x) || own(PH.odd, d.law.x)));
  // 카톡이나 메모장이 끼워 넣은 줄바꿈과 앞뒤 글은 무시한다
  async function decode(text) {
    const s = String(text).slice(0, MAX).replace(/[\s\u200b\ufeff]/g, ''), m = s.match(/SEED1-([zr])-([0-9a-f]{8})-([\w-]+)\./);
    if (!m) return { err: /SEED1-/.test(s) ? '코드 끝이 잘린 것 같아. 마지막 점(.)까지 전부 복사해 줘.' : '우주 코드가 안 보여. SEED1로 시작하는 글자를 전부 붙여 넣어 줘.' };
    if (sum(m[3]) !== m[2]) return { err: '코드 중간이 빠졌거나 바뀌었어. 처음부터 다시 복사해 줘.' };
    if (m[1] === 'z' && typeof DecompressionStream === 'undefined') return { err: '이 브라우저는 오래돼서 코드를 못 풀어. 브라우저를 업데이트하고 다시 해 줘.' };
    try { let u = from64(m[3]); if (m[1] === 'z') u = await through(u, DecompressionStream); const d = JSON.parse(new TextDecoder().decode(u)); if (fine(d)) return { d }; } catch (e) {}
    return { err: '이 코드로는 우주를 만들 수 없어. 다른 코드로 해 볼래?' };
  }
  const about = d => `별 ${d.ps.length}개, 그중 생명이 사는 별 ${d.ps.filter(p => p.step >= 5).length}개`;

  // 화면: 첫 화면의 우주 백업 버튼이 연다
  function init({ saved, old, put, swap, done }) {
    const $ = i => document.getElementById(i), box = $('bak'), tell = (s, bad) => { $('bks').textContent = s; $('bks').classList.toggle('bad', !!bad); }; let wait = null;
    const ask = d => { wait = d; $('bky').hidden = !d; $('bkf').hidden = !!d; if (d) { $('bkq').textContent = `가져온 우주는 ${about(d)}야. 지금 우주(${about(saved())})를 이걸로 바꿀까?`; $('bkn').focus(); } };
    async function show() { const d = saved(); ask(null); tell(''); $('bki').value = ''; $('bkm').hidden = !d; $('bku').hidden = !old(); $('bkc').value = d ? '코드 만드는 중' : ''; if (!box.open) box.showModal(); if (d) $('bkc').value = await encode(d); }
    const bring = d => { const ok = put(d); ask(null); if (!ok) return tell('이 브라우저가 저장을 막고 있어서 못 불러왔어.', true); box.close(); done(); };
    $('bk').onclick = show; $('bkx').onclick = () => box.close(); box.addEventListener('click', e => { if (e.target === box) box.close(); });
    $('bkp').onclick = async () => { const c = $('bkc'); let ok = false; try { await navigator.clipboard.writeText(c.value); ok = true; } catch (e) { c.focus(); c.select(); c.setSelectionRange(0, c.value.length); try { ok = document.execCommand('copy'); } catch (e) {} } tell(ok ? '복사했어! 메모장이나 나한테 보내는 카톡에 붙여 둬.' : '자동 복사가 막혀 있어. 코드를 길게 눌러서 전체 복사해 줘.', !ok); };
    $('bkg').onclick = async () => { const { d, err } = await decode($('bki').value); if (err) return tell(err, true); tell(''); saved() ? ask(d) : bring(d); };
    $('bko').onclick = () => wait && bring(wait); $('bkn').onclick = () => { ask(null); tell('그대로 뒀어.'); };
    $('bku').onclick = () => { if (!swap()) return tell('되돌리지 못했어.', true); box.close(); done(); };
  }
  return { encode, decode, fine, init };
})();
