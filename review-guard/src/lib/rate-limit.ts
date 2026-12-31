// 아주 단순한 하루 사용 횟수 제한 (서버 메모리에 저장).
// 서버가 다시 켜지면 초기화되고, 서버가 여러 대면 대수만큼 늘어난다.
// 1단계 무료 페이지에서 AI 요금이 갑자기 늘지 않게 막는 최소한의 장치다.
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT_PER_USER ?? 10);

const counts = new Map<string, { day: string; count: number }>();

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function checkRateLimit(key: string): { ok: boolean; remaining: number } {
  const day = today();
  const entry = counts.get(key);
  if (!entry || entry.day !== day) {
    if (counts.size > 10_000) counts.clear();
    counts.set(key, { day, count: 1 });
    return { ok: true, remaining: DAILY_LIMIT - 1 };
  }
  if (entry.count >= DAILY_LIMIT) return { ok: false, remaining: 0 };
  entry.count += 1;
  return { ok: true, remaining: DAILY_LIMIT - entry.count };
}
