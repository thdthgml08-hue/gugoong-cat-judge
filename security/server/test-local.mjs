// 키 없이 서버 동작을 확인하는 작은 시험 (AI 대신 가짜 응답을 쓴다)
import worker, { judge } from "./src/index.js";

const fake = {
  beta: { messages: { create: async (req) => {
    fake.last = req;
    return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ level: "위험", title: "택배를 사칭한 문자 같아", reasons: ["a", "b", "c"] }) }] };
  } } }
};
const r = await judge("[CJ] 주소 오류 http://bit.ly/x", "k", fake);
console.log("judge:", r.level, r.reasons.length, fake.last.model, fake.last.output_config.effort);

const env = { ALLOWED_ORIGINS: "https://thdthgml08-hue.github.io" };
const mk = (origin, body) => new Request("https://w/api/check", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
console.log("bad origin:", (await worker.fetch(mk("https://evil.example", { text: "hi" }), env)).status);
console.log("empty:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { text: "" }), env)).status);
console.log("too long:", (await worker.fetch(mk(env.ALLOWED_ORIGINS, { text: "가".repeat(2001) }), env)).status);
const pre = await worker.fetch(new Request("https://w/api/check", { method: "OPTIONS", headers: { Origin: env.ALLOWED_ORIGINS } }), env);
console.log("preflight:", pre.status, pre.headers.get("Access-Control-Allow-Origin"));
