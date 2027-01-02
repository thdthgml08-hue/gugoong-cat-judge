-- AI 하루 횟수와 안부 체크 저장소 (Cloudflare D1). 비밀 토큰과 초대 코드는 원문 대신 해시만 둔다.
CREATE TABLE IF NOT EXISTS care_users (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  deadline INTEGER NOT NULL,      -- 한국 시간 기준, 0시부터 센 분
  start_day TEXT NOT NULL,        -- 이 날부터 살핀다
  last_day TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS care_links (
  user_id TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  role TEXT NOT NULL,             -- 'self'(본인) | 'family'(가족)
  sent_day TEXT NOT NULL DEFAULT '', -- 재촉·미확인 알림을 마지막으로 보낸 날
  PRIMARY KEY (user_id, chat_id, role)
);
CREATE TABLE IF NOT EXISTS care_invites (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS care_rate (
  key TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  n INTEGER NOT NULL
);
