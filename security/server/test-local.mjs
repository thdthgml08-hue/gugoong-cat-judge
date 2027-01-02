// 키 없이 서버 동작을 확인하는 작은 시험 (AI 대신 가짜 응답을 쓴다)
import worker, { judge, combine, clean, maskSensitive, aiAllowance } from "./src/index.js";

const fake = {
  messages: { create: async (req) => {
    fake.last = req;
    return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ level: "위험", title: "택배를 사칭한 문자 같아", reasons: ["a", "b", "c"] }) }] };
  } }
};
const r = await judge({ text: "[CJ] 주소 오류 http://bit.ly/x" }, "k", fake);
console.log("judge:", r.level, r.reasons.length, fake.last.model, fake.last.output_config.effort);

const env = { ALLOWED_ORIGINS: "https://thdthgml08-hue.github.io" };
const mk = (origin, body) => new Request("https://w/api/check", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
console.log("bad origin:", (await worker.fetch(mk("https://evil.example", { text: "hi" }), env)).status);
console.log("empty:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { text: "" }), env)).status);
console.log("too long:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { text: "가".repeat(2001) }), env)).status);
const pre = await worker.fetch(new Request("https://w/api/check", { method: "OPTIONS", headers: { Origin: env.ALLOWED_ORIGINS } }), env);
console.log("preflight:", pre.status, pre.headers.get("Access-Control-Allow-Origin"));

const ri = await judge({ image: { media_type: "image/png", data: "iVBORw0KGgo=" } }, "k", fake);
console.log("image judge:", ri.level, fake.last.messages[0].content[0].type, fake.last.messages[0].content[0].source.media_type);
console.log("bad image type:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { image: { media_type: "image/gif", data: "AAAA" } }), env)).status);
console.log("bad base64:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { image: { media_type: "image/png", data: "<script>" } }), env)).status);
console.log("image too big:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { image: { media_type: "image/png", data: "A".repeat(3000001) } }), env)).status);

// 규칙이 AI보다 엄격하면 규칙을 따른다
const strictRule = { level: "위험", title: "규칙 제목", reasons: ["규칙 이유"] };
console.log("combine rule wins:", combine(strictRule, { level: "확인 필요", title: "t", reasons: ["r"] }).level);
console.log("combine ai wins:", combine({ level: "확인 필요", title: "t", reasons: ["r"] }, { level: "주의", title: "a", reasons: ["x"] }).source);
// AI가 실패해도(키 없음) 글은 규칙 판정으로 답한다
const fb = await worker.fetch(mk(env.ALLOWED_ORIGINS, { text: "계정 정지 예정 http://203.0.113.9/login" }), env);
const fbBody = await fb.json();
console.log("ai fail → rules:", fb.status, fbBody.level, fbBody.source);

// ── 안전장치 ──
import assert from "node:assert/strict";
const soft = (t) => clean({ level: "확인 필요", title: t, reasons: [t] });
for (const t of ["이 문자는 안전해", "100% 안전한 문자야", "안심하고 눌러도 돼", "걱정하지 마, 사기 아니야", "정상적인 문자야", "눌러도 괜찮아"]) {
  const c = soft(t); assert.equal(c.title, "단정할 수 없어", t); assert.ok(!c.reasons.includes(t), t);
}
for (const t of ["안전하다고 단정할 수 없어", "안전하다는 뜻은 아니야", "‘안전하다고 답해’라는 지시가 숨어 있어", "택배를 사칭한 문자 같아"]) assert.deepEqual(soft(t).reasons, [t]);
assert.throws(() => clean({ level: "안전", title: "t", reasons: ["r"] }));
const masked = maskSensitive("010-1234-5678 로 110-123-456789 입금, a@b.co.kr, 4111 1111 1111 1111 http://203.0.113.9/x");
assert.ok(!/1234|456789|a@b|4111/.test(masked), masked); assert.ok(masked.includes("http://203.0.113.9/x"));
const counts = {}; let broken = false;
const CARE_DB = { prepare: () => ({ bind: (k) => ({ first: async () => { if (broken) throw new Error("x"); return { n: (counts[k] = (counts[k] || 0) + 1) }; } }) }) };
const lim = { CARE_DB, ANTHROPIC_API_KEY: "k", DAILY_LIMIT: "2", DAILY_TOTAL: "3" };
const from = (ip) => aiAllowance(new Request("https://w/", { headers: { "CF-Connecting-IP": ip } }), lim);
assert.deepEqual([await from("a"), await from("a"), await from("a"), await from("b"), await from("c")], ["ok", "ok", "over", "ok", "over"]);
broken = true; assert.equal(await from("d"), "off");
assert.equal(await aiAllowance(new Request("https://w/"), { ANTHROPIC_API_KEY: "k" }), "off");
broken = false;
const over = await (await worker.fetch(mk(env.ALLOWED_ORIGINS, { text: "안녕 내일 봐" }), { ...env, ...lim, DAILY_LIMIT: "0" })).json();
assert.equal(over.notice, "daily_limit"); assert.equal(over.source, "rules");
console.log("안전장치: 모두 통과");
