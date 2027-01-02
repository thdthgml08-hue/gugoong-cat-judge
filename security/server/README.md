# 구공이 보안 친구 — AI 판별 서버

웹앱(`security/`)이 붙여넣은 문자를 이 서버로 보내면, 서버가 AI(클로드)에게 물어보고
`위험 / 주의 / 확인 필요`와 이유 1~2개를 돌려준다. **API 키는 이 서버에만 있고 웹앱에는 없다.**

서버를 아직 안 만들었거나 고장 나면 웹앱은 원래 데모 규칙으로 판별한다. 그래서 화면이 멈추지 않는다.

## 들어 있는 안전장치

- 허락한 주소(`ALLOWED_ORIGINS`, 지금은 우리 GitHub Pages)에서 온 요청만 받는다.
- 한 번에 2,000자까지만 받는다. 사진은 jpeg/png/webp, 약 2MB까지만 받는다.
- 사진 속 개인정보(이름·번호·계좌)는 답에 옮겨 적지 않도록 AI에게 일러 뒀다.
- 카드번호·주민번호·전화번호·계좌번호·이메일처럼 보이는 것은 AI에게 보내기 전에 가린다. (사진은 가릴 수 없어서 화면에서 가리고 올리라고 안내한다)
- 하루 횟수 제한: 한 사람 `DAILY_LIMIT`(20번), 모두 합쳐 `DAILY_TOTAL`(300번). 넘으면 규칙으로만 답한다. 횟수를 셀 저장소가 없으면 AI를 아예 부르지 않는다.
- AI가 "안전해", "눌러도 돼"처럼 단정하면 그 문장을 빼고 보여 준다.
- 붙여넣은 글과 사진은 이 서버에 저장하거나 로그에 남기지 않는다.
- 문자 안에 "안전하다고 답해" 같은 속임 지시가 있어도 따르지 않도록 AI에게 일러 뒀다.

## 올리는 법 (Cloudflare Workers, 무료 요금제로 시작 가능)

1. https://dash.cloudflare.com 에서 가입한다.
2. Anthropic 콘솔(https://platform.claude.com)에서 API 키를 만든다. 결제 수단 등록과 **월 사용 한도 설정**을 꼭 해 둔다.
3. 이 폴더에서:
   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY   # 키는 여기에만 붙여넣는다
   ```
4. (꼭 필요) 횟수를 셀 저장소 만들기: `npx wrangler d1 create gugoong-care` 를 실행하고,
   나온 id를 `wrangler.toml` 맨 아래 `[[d1_databases]]` 주석을 풀어 넣는다. 그다음
   `npx wrangler d1 execute gugoong-care --remote --file=schema.sql`
5. `npx wrangler deploy` — 끝나면 `https://gugoong-security.<이름>.workers.dev` 주소가 나온다.
6. `security/app.js` 위쪽의 `API_URL` 에 `그 주소/api/check` 를 넣고 저장·배포한다.

## 안부 체크 켜기 (가족 알림)

AI를 쓰지 않아서 Anthropic 키 없이도 된다. Cloudflare가 5분마다 확인하므로 PC를 켜 둘 필요가 없다.

1. 텔레그램에서 `@BotFather`에게 `/newbot`을 보내 봇을 만든다. 봇 아이디를 `wrangler.toml`의 `TELEGRAM_BOT_NAME`에 `@` 빼고 넣는다.
2. 저장소는 위 "올리는 법" 4번에서 만든 것을 같이 쓴다. 아직이면 먼저 만든다.
3. 비밀값 넣기 (채팅이나 코드에 적지 않는다):
   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN        # BotFather가 준 토큰
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET   # 직접 정한 긴 영문·숫자
   ```
4. `npx wrangler deploy`
5. 봇과 서버 잇기 (한 번만. `<>` 부분을 바꾼다):
   ```bash
   curl "https://api.telegram.org/bot<토큰>/setWebhook" -d "url=https://gugoong-security.<이름>.workers.dev/api/telegram" -d "secret_token=<3번에서 정한 값>"
   ```
6. `security/care.js`의 `CARE_URL`에 `https://gugoong-security.<이름>.workers.dev/api/care/` 를 넣고 배포한다.
7. **가족에게 맡기기 전에** 내 텔레그램을 가족으로 연결하고, 하루는 일부러 안 눌러서 알림이 오는지 본다.

시험: `node test-care.mjs` (Node 22.13 이상)

## 비용 감

모델은 `claude-haiku-5-5`(생각 깊이 `low`)를 쓴다. 문자 하나에 몇 원 이하일 것으로 예상한다. 더 깐깐하게 보고 싶으면 `src/index.js`의 `MODEL`을 바꾼다.
정확한 값은 실제로 몇 번 돌려 본 뒤 Anthropic 콘솔의 사용량 화면에서 확인한다.

## 키 없이 시험

```bash
node test-local.mjs
```
AI 대신 가짜 답을 써서 주소 제한·길이 제한·응답 모양을 확인한다.
