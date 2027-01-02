// 키·인터넷 없이 안부 체크를 확인하는 시험. D1 대신 node:sqlite, 텔레그램 대신 가짜 응답을 쓴다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { handleCare, handleTelegram, runCare } from "./src/care.js";

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const prepare = (q) => {
  let a = [];
  const s = sql.prepare(q);
  const o = {
    bind: (...v) => ((a = v), o),
    first: async () => s.get(...a) ?? null,
    all: async () => ({ results: s.all(...a) }),
    run: async () => ({ meta: { changes: Number(s.run(...a).changes) } })
  };
  return o;
};
const env = { CARE_DB: { prepare, batch: async (l) => { for (const s of l) await s.run(); } }, TELEGRAM_BOT_TOKEN: "t", TELEGRAM_BOT_NAME: "bot", TELEGRAM_WEBHOOK_SECRET: "s" };
let out = [], status = 200;
globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); if (status === 200) out.push(b); return new Response("{}", { status }); };
const at = (d, t) => Date.parse(`2027-01-${d}T${t}:00+09:00`);
const care = (a, b, now) => handleCare(a, b, "1.1.1.1", env, null, now);
const hook = (text, id, now, key = "s") => handleTelegram(new Request("https://w/", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": key }, body: JSON.stringify({ message: { text, chat: { id, type: "private" } } }) }), env, now);
const link = async (role, id, now) => { const url = (await care("invite", { token, role }, now)).body.url; const c = url.split("start=")[1]; await hook(`/start ${c}`, id, now); return c; };
const cron = async (d, t) => { out = []; await runCare(env, at(d, t)); return out.map((m) => m.chat_id).sort().join(); };

assert.equal((await care("register", { name: "엄마", deadline: "23:00" }, at("04", "08:00"))).status, 400);
const reg = await care("register", { name: "엄마", deadline: "10:00" }, at("04", "08:00"));
const token = reg.body.token;
assert.equal((await care("status", { token: "x" }, at("04", "08:00"))).status, 401);
assert.equal(await hook("/start x", 1, at("04", "08:00"), "wrong"), 403);

const code = await link("family", 100, at("04", "08:01"));
await link("self", 200, at("04", "08:01"));
await hook(`/start ${code}`, 666, at("04", "08:02"));           // 쓴 링크는 다시 못 쓴다
assert.deepEqual((({ family, self }) => ({ family, self }))((await care("status", { token }, at("04", "08:03"))).body), { family: 1, self: true });

assert.equal(await cron("04", "09:59"), "");
assert.equal(await cron("04", "10:00"), "200");                 // 본인에게 먼저
assert.equal(await cron("04", "10:55"), "");
status = 500; await cron("04", "11:00"); status = 200;           // 실패하면
assert.equal(await cron("04", "11:05"), "100");                 // 다시 보낸다
assert.equal(await cron("04", "11:10"), "");                    // 하루 한 번만
out = []; await care("checkin", { token }, at("04", "11:20"));
assert.equal(out.length, 1); assert.equal(out[0].disable_notification, false); // 늦게 누르면 소리로
out = []; await care("checkin", { token }, at("04", "11:21")); assert.equal(out.length, 0);

out = []; await care("checkin", { token }, at("05", "00:30"));  // 한국 날짜로 센다
assert.equal(out[0].disable_notification, true);
assert.equal(await cron("05", "12:00"), "");
assert.equal(await cron("06", "11:00"), "100,200");

await link("family", 101, at("06", "15:00"));                   // 시간이 지난 뒤 연결하면 바로 울리지 않는다
assert.equal(await cron("06", "15:05"), "");
assert.equal((await care("update", { token, name: "엄마", deadline: "09:00" }, at("07", "09:30"))).body.startDay, "2027-01-08");
assert.equal(await cron("07", "12:00"), "");

status = 403; await cron("08", "12:00"); status = 200;           // 차단하면 연결 해제로 보인다
assert.equal((await care("status", { token }, at("08", "12:01"))).body.family, 0);
await link("family", 102, at("08", "12:02")); await hook("/stop", 102, at("08", "12:03"));
assert.equal((await care("status", { token }, at("08", "12:04"))).body.family, 0);
await care("delete", { token }, at("08", "12:05"));
assert.equal(sql.prepare("SELECT COUNT(*) n FROM care_users").get().n, 0);
for (let i = 0; i < 6; i++) status = (await care("register", { name: "a", deadline: "10:00" }, at("09", "08:00"))).status;
assert.equal(status, 429);
console.log("care: 모두 통과");
