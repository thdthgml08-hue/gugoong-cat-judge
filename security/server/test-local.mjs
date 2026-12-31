// 키 없이 서버 동작을 확인하는 작은 시험 (AI 대신 가짜 응답을 쓴다)
import worker, { judge, combine } from "./src/index.js";

const fake = {
  beta: { messages: { create: async (req) => {
    fake.last = req;
    return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ level: "위험", title: "택배를 사칭한 문자 같아", reasons: ["a", "b", "c"] }) }] };
  } } }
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
