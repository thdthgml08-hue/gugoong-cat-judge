# 리뷰 지킴이 (1단계 MVP)

가게 리뷰를 붙여넣으면 AI가 분류하고, 답글 초안과 (필요할 때만) 신고서 초안을 만들어 주는 웹페이지예요.
AI는 초안만 만들어요. 답글 등록과 신고는 사장님이 직접 해요.

- 분류: 정당한 불만 / 칭찬 / 신고 검토 / 애매함
- 로그인, 데이터베이스 없음. 리뷰 원문을 저장하지 않아요.
- 한 번에 최대 20개, 리뷰당 1,000자. 한 사람당 하루 10번까지 (바꿀 수 있어요).

## 1. 설치

컴퓨터에 [Node.js](https://nodejs.org) (20 이상)가 있어야 해요. 터미널에서:

```bash
git clone https://github.com/thdthgml08-hue/gugoong-cat-judge.git
cd gugoong-cat-judge/review-guard
npm install
```

## 2. API 키 설정

1. [Claude Console](https://platform.claude.com)에 가입하고 API 키를 만들어요.
2. 터미널에서 설정 파일을 복사해요.
   ```bash
   cp .env.example .env.local
   ```
3. `.env.local` 을 열어 `여기에_발급받은_키` 자리에 키를 붙여넣고 저장해요.

API 키는 `.env.local` 에만 넣어요. 채팅창이나 GitHub에는 절대 올리지 마세요.
요금이 걱정되면 Console의 Limits 메뉴에서 월 사용 한도를 꼭 정해 두세요.

## 3. 실행

```bash
npm run dev
```

브라우저에서 http://localhost:3000 을 열어요.
`example-reviews.txt` 의 리뷰 5개를 통째로 붙여넣으면 분류를 시험해 볼 수 있어요.
(정당한 불만 2, 칭찬 1, 욕설 1, 광고 1이 기대 결과예요.)

## 4. 배포 (Vercel)

1. [Vercel](https://vercel.com)에 GitHub로 로그인하고 **Add New → Project** 에서 `gugoong-cat-judge` 저장소를 골라요.
2. **Root Directory** 를 `review-guard` 로 바꿔요.
3. **Environment Variables** 에 `ANTHROPIC_API_KEY` 를 넣고 **Deploy** 를 눌러요.

참고: 하루 사용 횟수 제한은 서버 메모리에 저장하는 간단한 방식이라 Vercel에서는 정확하지 않을 수 있어요.
그래서 Console의 월 사용 한도를 함께 꼭 정해 두세요. 2단계에서 데이터베이스를 붙이면 제대로 바꿀 예정이에요.

## 파일 구조

| 파일 | 하는 일 |
| --- | --- |
| `src/app/page.tsx` | 첫 화면 (입력과 결과 카드) |
| `src/app/guide/page.tsx` | 분류 기준과 개인정보 안내 |
| `src/app/api/analyze/route.ts` | AI를 부르는 서버 코드 (API 키는 여기서만 씀) |
| `src/lib/prompt.ts` | AI에게 주는 분류 규칙 |
| `src/lib/schema.ts` | 결과 모양과 입력 제한 |
| `src/lib/rate-limit.ts` | 하루 사용 횟수 제한 |
