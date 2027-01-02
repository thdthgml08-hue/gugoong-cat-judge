/* 구공이 안부 체크 — 매일 누르는 안부 버튼과 가족 알림(텔레그램)
 *
 * POST /api/care/register  { name, deadline: "10:00" } → { token, ... }
 * POST /api/care/checkin | status | invite | update | delete  { token, ... }
 * POST /api/telegram       텔레그램 봇 웹훅 (연결·해제)
 * runCare(env)             5분마다: 정한 시간에 본인에게 한 번 더 묻고, 1시간 뒤 가족에게 알린다
 *
 * - 가족은 본인이 직접 건넨 초대 링크(하루, 한 번)로만 연결된다.
 * - 안부를 누르면 가족에게 조용한 알림이 간다. 그래서 알림이 아예 없는 날은 가족이 고장을 눈치챌 수 있다.
 * - 이 서비스는 긴급 신고(119)가 아니다.
 */
const GRACE = 60;            // 본인에게 물어본 뒤 가족에게 알리기까지(분)
const INVITE_MS = 24 * 3600e3;
const MAX_FAMILY = 3;
const BATCH = 15;            // 한 번에 보낼 알림 수 (무료 요금제 요청 한도 안쪽)

export function kst(now = Date.now()) {
  const d = new Date(now + 9 * 3600e3);
  return { day: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
const nextDay = (now) => kst(now + 24 * 3600e3).day;

export async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function secret() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_");
}
export function parseDeadline(v) {
  const m = /^(\d{2}):(\d{2})$/.exec(v || "");
  if (!m || +m[2] > 59) return null;
  const min = +m[1] * 60 + +m[2];
  return min >= 6 * 60 && min <= 21 * 60 ? min : null; // 가족 알림(+1시간)이 한밤중에 가지 않게
}
const cleanName = (v) => (typeof v === "string" ? v.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 12) : "");
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/* 텔레그램으로 보낸다. gone = 상대가 봇을 차단해 더는 보낼 수 없음 */
async function tell(env, chatId, text, silent = false) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_notification: silent, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) console.error("telegram", r.status);
    return { ok: r.ok, gone: r.status === 403 };
  } catch (e) {
    console.error("telegram failed"); // 오류 글에 봇 토큰이 든 주소가 섞일 수 있어 그대로 적지 않는다
    return { ok: false, gone: false };
  }
}
const dropLink = (db, l) => db.prepare("DELETE FROM care_links WHERE user_id=? AND chat_id=? AND role=?").bind(l.user_id, l.chat_id, l.role).run();

/* 오늘 몇 번째인지 센다 (한 번에 더하고 읽어서 동시에 눌러도 정확하다) */
export async function countToday(db, key, now = Date.now()) {
  const { day } = kst(now);
  const row = await db.prepare(
    "INSERT INTO care_rate (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET n = CASE WHEN day = excluded.day THEN n + 1 ELSE 1 END, day = excluded.day RETURNING n"
  ).bind(key, day).first();
  return row.n;
}
const limited = async (db, key, max, now) => (await countToday(db, key, now)) > max;

async function view(db, u, now) {
  const { results } = await db.prepare("SELECT role, COUNT(*) AS n FROM care_links WHERE user_id=? GROUP BY role").bind(u.id).all();
  const n = Object.fromEntries(results.map((r) => [r.role, r.n]));
  return {
    name: u.name, deadline: hhmm(u.deadline), alertAt: hhmm(u.deadline + GRACE),
    startDay: u.start_day, checkedToday: u.last_day === kst(now).day,
    family: n.family || 0, self: (n.self || 0) > 0
  };
}

/* 응답: { status, body } */
export async function handleCare(action, body, ip, env, ctx, now = Date.now()) {
  const db = env.CARE_DB;
  if (!db || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_BOT_NAME) return { status: 503, body: { error: "care_not_ready" } };
  const { day, min } = kst(now);
  const ipKey = `ip:${await sha(`${day}:${ip}`)}`;
  if (await limited(db, ipKey, 300, now)) return { status: 429, body: { error: "daily_limit" } };

  if (action === "register") {
    const name = cleanName(body.name);
    const deadline = parseDeadline(body.deadline);
    if (!name || deadline === null) return { status: 400, body: { error: "bad_input" } };
    if (await limited(db, `reg:${ipKey}`, 5, now)) return { status: 429, body: { error: "daily_limit" } };
    const token = secret();
    const u = { id: crypto.randomUUID(), name, deadline, start_day: min >= deadline ? nextDay(now) : day, last_day: "" };
    await db.prepare("INSERT INTO care_users (id, token_hash, name, deadline, start_day) VALUES (?,?,?,?,?)")
      .bind(u.id, await sha(token), name, deadline, u.start_day).run();
    return { status: 200, body: { token, ...(await view(db, u, now)) } };
  }

  const u = typeof body.token === "string" && body.token.length < 100
    ? await db.prepare("SELECT * FROM care_users WHERE token_hash=?").bind(await sha(body.token)).first() : null;
  if (!u) return { status: 401, body: { error: "unknown_user" } };

  if (action === "status") return { status: 200, body: await view(db, u, now) };

  if (action === "checkin") {
    const r = await db.prepare("UPDATE care_users SET last_day=? WHERE id=? AND last_day<>?").bind(day, u.id, day).run();
    u.last_day = day;
    if (r.meta.changes) {
      const job = (async () => {
        const { results } = await db.prepare("SELECT * FROM care_links WHERE user_id=? AND role='family'").bind(u.id).all();
        for (const l of results) {
          const late = l.sent_day === day;
          const s = await tell(env, l.chat_id, late ? `🐾 방금 ${u.name}님이 안부 버튼을 눌렀어요.` : `🐾 ${u.name}님이 오늘 안부 버튼을 눌렀어요.`, !late);
          if (s.gone) await dropLink(db, l);
        }
      })();
      if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
    }
    return { status: 200, body: await view(db, u, now) };
  }

  if (action === "invite") {
    const role = body.role === "self" ? "self" : "family";
    const v = await view(db, u, now);
    if (role === "family" && v.family >= MAX_FAMILY) return { status: 409, body: { error: "family_full" } };
    const code = secret();
    await db.batch([
      db.prepare("DELETE FROM care_invites WHERE (user_id=? AND role=?) OR expires<?").bind(u.id, role, now),
      db.prepare("INSERT INTO care_invites (code_hash, user_id, role, expires) VALUES (?,?,?,?)").bind(await sha(code), u.id, role, now + INVITE_MS)
    ]);
    return { status: 200, body: { url: `https://t.me/${env.TELEGRAM_BOT_NAME}?start=${code}` } };
  }

  if (action === "update") {
    const name = cleanName(body.name);
    const deadline = parseDeadline(body.deadline);
    if (!name || deadline === null) return { status: 400, body: { error: "bad_input" } };
    u.start_day = min >= deadline ? nextDay(now) : day;
    u.name = name; u.deadline = deadline;
    await db.prepare("UPDATE care_users SET name=?, deadline=?, start_day=? WHERE id=?").bind(name, deadline, u.start_day, u.id).run();
    return { status: 200, body: await view(db, u, now) };
  }

  if (action === "delete") {
    const { results } = await db.prepare("SELECT * FROM care_links WHERE user_id=? AND role='family'").bind(u.id).all();
    await db.batch([
      db.prepare("DELETE FROM care_links WHERE user_id=?").bind(u.id),
      db.prepare("DELETE FROM care_invites WHERE user_id=?").bind(u.id),
      db.prepare("DELETE FROM care_users WHERE id=?").bind(u.id)
    ]);
    for (const l of results) await tell(env, l.chat_id, `${u.name}님이 안부 알림을 껐어요. 이제 이 알림은 오지 않아요.`);
    return { status: 200, body: { deleted: true } };
  }
  return { status: 404, body: { error: "not_found" } };
}

/* 텔레그램 웹훅: /start <코드> 로 연결, /stop 으로 해제 */
export async function handleTelegram(request, env, now = Date.now()) {
  const want = env.TELEGRAM_WEBHOOK_SECRET;
  if (!want || !env.CARE_DB || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== want) return 403;
  const msg = (await request.json().catch(() => ({}))).message;
  if (!msg || !msg.chat || msg.chat.type !== "private" || typeof msg.text !== "string") return 200;
  const db = env.CARE_DB;
  const chat = String(msg.chat.id);

  if (/^\/stop\b/.test(msg.text)) {
    await db.prepare("DELETE FROM care_links WHERE chat_id=?").bind(chat).run();
    await tell(env, chat, "안부 알림을 모두 껐어요. 다시 받으려면 새 초대 링크가 필요해요.");
    return 200;
  }
  const m = /^\/start ([\w-]{20,64})$/.exec(msg.text.trim());
  const inv = m && await db.prepare("DELETE FROM care_invites WHERE code_hash=? AND expires>? RETURNING user_id, role").bind(await sha(m[1]), now).first();
  const u = inv && await db.prepare("SELECT * FROM care_users WHERE id=?").bind(inv.user_id).first();
  if (!u) {
    await tell(env, chat, m ? "이미 쓴 링크거나 하루가 지난 링크예요. 새 링크를 받아 주세요." : "안녕하세요, 구공이예요. 안부를 나눌 분에게 받은 초대 링크로 들어와 주세요. 알림을 끄려면 /stop 을 보내세요.");
    return 200;
  }
  const { day, min } = kst(now);
  const due = inv.role === "self" ? u.deadline : u.deadline + GRACE;
  // 오늘 알림 시간이 이미 지났으면, 연결하자마자 울리지 않게 내일부터 살핀다
  await db.prepare("INSERT OR IGNORE INTO care_links (user_id, chat_id, role, sent_day) VALUES (?,?,?,?)")
    .bind(u.id, chat, inv.role, min >= due ? day : "").run();
  await tell(env, chat, inv.role === "self"
    ? `연결됐어! ${hhmm(u.deadline)}까지 안부 버튼을 안 누르면 내가 여기로 한 번 더 물어볼게.`
    : `${u.name}님의 안부 알림에 연결됐어요.\n\n· 안부 버튼을 누르면 조용히 알려드려요.\n· ${hhmm(u.deadline + GRACE)}까지 안 누르면 소리로 알려드려요.\n· 하루 종일 아무 알림도 없으면 고장일 수 있으니 직접 연락해 주세요.\n\n깜빡하고 안 눌렀을 수도 있고, 119 같은 긴급 신고를 대신하지 않아요. 끄려면 /stop 을 보내세요.`);
  return 200;
}

/* 5분마다 실행 */
export async function runCare(env, now = Date.now()) {
  const db = env.CARE_DB;
  if (!db || !env.TELEGRAM_BOT_TOKEN) return 0;
  const { day, min } = kst(now);
  const { results } = await db.prepare(
    `SELECT l.*, u.name, u.deadline FROM care_links l JOIN care_users u ON u.id = l.user_id
     WHERE u.start_day <= ?1 AND u.last_day <> ?1 AND l.sent_day <> ?1
       AND ?2 >= u.deadline + CASE l.role WHEN 'family' THEN ${GRACE} ELSE 0 END
     ORDER BY CASE l.role WHEN 'family' THEN 0 ELSE 1 END, RANDOM() LIMIT ${BATCH}`
  ).bind(day, min).all();
  let sent = 0;
  for (const l of results) {
    const r = await tell(env, l.chat_id, l.role === "self"
      ? `오늘도 잘 있어? 안부 버튼 한 번만 눌러 줘.\n${env.CARE_PAGE_URL || ""}`
      : `⚠️ ${l.name}님이 ${hhmm(l.deadline + GRACE)}까지 안부 버튼을 누르지 않았어요.\n깜빡했을 수도 있으니 먼저 전화해 보세요. 연락이 안 되고 걱정되면 119나 112에 도움을 요청하세요.`);
    if (r.ok) {
      sent++;
      await db.prepare("UPDATE care_links SET sent_day=? WHERE user_id=? AND chat_id=? AND role=?").bind(day, l.user_id, l.chat_id, l.role).run();
    } else if (r.gone) await dropLink(db, l);
    // 그 밖의 실패는 표시하지 않고 두어 5분 뒤 다시 보낸다
  }
  if (min < 5) await db.prepare("DELETE FROM care_rate WHERE day<>?").bind(day).run();
  return sent;
}
