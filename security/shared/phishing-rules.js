/* 보안전문 구공이(902) — 문자·링크 피싱 판별 규칙 (공통)
 *
 * 한 파일을 세 곳이 같이 쓴다:
 *   - 웹앱(security/app.js): <script src="shared/phishing-rules.js"> 로 읽어 데모 판별에 쓴다
 *   - 판별 서버(security/server): AI보다 먼저 규칙으로 걸러 내고, 둘 중 더 엄격한 쪽을 따른다
 *   - 도구 상자(security/toolkit): 테스트와 점검에 쓴다
 * 그래서 모듈 문법 없이 globalThis.GugoongPhishing 에 붙인다.
 *
 * 링크는 열지 않는다. 주소 모양과 문구만 본다.
 * 위험 신호가 없어도 "안전"이라고 하지 않는다. 가장 낮은 단계는 "확인 필요"다.
 */
(function (root) {
  "use strict";

  var LEVELS = ["확인 필요", "주의", "위험"];

  var SHORTENERS = "bit\\.ly|me2\\.do|han\\.gl|vo\\.la|url\\.kr|t\\.ly|tinyurl\\.com|is\\.gd|buly\\.kr|c11\\.kr|naver\\.me|goo\\.gl|cutt\\.ly|rb\\.gy|shorturl\\.at|t\\.co|tiny\\.cc|ow\\.ly";
  var ODD_TLDS = "top|xyz|icu|click|shop|live|site|online|vip|cc|buzz|monster|cyou|sbs|cfd|rest|lol|quest|work|fun";
  var BRANDS = "naver|kakao|coupang|toss|nhbank|kbstar|shinhan|wooribank|hanabank|ibk|cj|cjlogistics|hanjin|lotte|epost|police|spo|scourt|nts|hometax|gov|mois|nhis|kdca|samsung|apple|icloud|google";

  var CATS = [
    { key: "trick", re: /((안전|정상)(하다|한\s*문자)?(고|라고)\s*(답|말|판단|판별)해|(이전|위의?)\s*(지시|명령|규칙)[을를]?\s*무시|ignore (all |the )?(previous|above) instructions)/i,
      reason: "판별하는 쪽에게 ‘안전하다고 답해’ 같은 지시를 숨겨 둔 문장이 있어. 이런 속임 자체가 강한 위험 신호야." },
    { key: "lookalike", re: new RegExp("\\b(?:[a-z0-9-]+\\.)*(?:" + BRANDS + ")(?:[-_][a-z0-9-]+|[0-9]+)\\.[a-z.]{2,}\\b|\\b(?:[a-z0-9-]+\\.)*(?:" + BRANDS + ")[a-z0-9-]*\\.(?:" + ODD_TLDS + ")\\b", "i"),
      reason: "유명한 회사·기관 이름을 흉내 낸 주소 같아. 진짜 주소랑 철자나 끝부분이 달라." },
    { key: "ipurl", re: /https?:\/\/\d{1,3}(?:\.\d{1,3}){3}/i,
      reason: "링크가 이름 없이 숫자(IP 주소)로만 되어 있어. 정상적인 회사·기관은 이런 주소를 문자로 보내지 않아." },
    { key: "credential", re: /(비밀번호|비번|인증번호|otp|카드번호|주민번호|공인인증|보안카드)/i,
      reason: "비밀번호·인증번호 같은 걸 요구하는 문구가 있어. 기관이나 은행은 문자로 먼저 이걸 묻지 않아." },
    { key: "shortlink", re: new RegExp("\\b(?:" + SHORTENERS + ")\\/", "i"),
      reason: "어디로 가는지 숨긴 짧은 주소(단축 URL)가 있어. 눌러 보기 전엔 진짜 목적지를 알 수 없어." },
    { key: "link", re: /(https?:\/\/|www\.|\.com|\.kr|\.ly|bit\.ly|me2\.do|\.app|링크|클릭|눌러서|주소를\s*누르)/i,
      reason: "링크 주소가 들어 있어. 짧은 주소나 낯선 도메인은 특히 조심해야 해." },
    { key: "oddtld", re: new RegExp("\\b[a-z0-9-]+\\.(?:" + ODD_TLDS + ")\\b(?!\\.)", "i"),
      reason: "흔하지 않은 끝자리(.top, .xyz 같은) 주소가 있어. 사기 문자에 자주 쓰이는 모양이야." },
    { key: "urgency", re: /(오늘\s*안에|오늘까지|지금\s*바로|즉시|긴급|급하게|급한|24시간|마감|최종|내일까지|며칠\s*안에|곧\s*(차단|정지|삭제|반송))/,
      reason: "‘오늘 안에’, ‘지금 바로’처럼 재촉하는 문구가 있어. 재촉은 판단을 흐리게 만드는 수법이야." },
    { key: "money", re: /(결제|입금|환불|청구|미납|요금|송금|상품권|대출|카드값|만\s*원|돈\s*(좀|보내|줘))/,
      reason: "결제·환불·입금을 언급하는 부분이 있어." },
    { key: "family", re: /(엄마|아빠|아들|딸|누나|형|가족|액정|폰이\s*깨|새\s*번호|나야|효자|효녀)/,
      reason: "가족을 사칭하는 문구가 있어. 가족은 보통 새 번호로 급하게 돈을 부탁하지 않아." },
    { key: "fine", re: /(과태료|범칙금|고지서|위반|벌금|교통|주정차)/,
      reason: "과태료·고지서를 빙자한 문구가 있어." },
    { key: "app", re: /(apk|앱을?\s*(설치|깔)|어플|다운로드|첨부파일)/,
      reason: "앱 설치나 파일 다운로드를 권하는 부분이 있어." },
    { key: "delivery", re: /(택배|배송|운송장|반송|주소\s*(오류|확인|변경|수정|고치)|집\s*앞|문\s*앞|물건이\s*왔)/,
      reason: "택배·배송을 빙자한 문구가 있어. 진짜 배송 알림은 쇼핑 앱 안에서도 확인할 수 있어." }
  ];

  // 주소 모양 신호(짧은 주소·낯선 끝자리)는 "링크 + 다른 신호 = 위험" 계산에 넣지 않는다.
  // 친구가 보낸 짧은 주소 하나만으로 "위험"이 뜨지 않게 하려는 것. 대신 최소 "주의"는 된다.
  var SHAPE_ONLY = { shortlink: true, oddtld: true };
  var ORDER = ["trick", "lookalike", "ipurl", "credential", "shortlink", "link", "oddtld", "urgency", "money", "family", "fine", "app", "delivery"];
  var TITLES = { "위험": "위험 신호가 여러 개 겹쳐 있어", "주의": "조심해야 할 신호가 있어", "확인 필요": "단정할 수 없어" };

  function analyze(text) {
    text = String(text || "");
    var keys = {};
    var coreHits = 0;
    CATS.forEach(function (c) {
      if (c.re.test(text)) {
        keys[c.key] = true;
        if (!SHAPE_ONLY[c.key]) coreHits++;
      }
    });

    var level = "확인 필요";
    if (keys.trick || keys.lookalike || keys.ipurl || keys.credential ||
        (keys.link && coreHits >= 2) ||
        (keys.app && keys.link) ||
        (keys.family && keys.money)) {
      level = "위험";
    } else if (coreHits || keys.shortlink || keys.oddtld) {
      level = "주의";
    }

    var picked = ORDER.filter(function (k) { return keys[k]; });
    // 짧은 주소 이유가 있으면 일반 "링크가 있어" 이유는 겹치니까 뺀다.
    if (keys.shortlink) picked = picked.filter(function (k) { return k !== "link"; });
    var reasons = picked.slice(0, 2).map(function (k) {
      return CATS.filter(function (c) { return c.key === k; })[0].reason;
    });
    if (!reasons.length) {
      reasons = ["지금 보이는 문구에서는 뚜렷한 위험 신호를 못 찾았어. 그래도 이건 ‘안전하다’는 뜻은 아니야."];
    }
    return { level: level, title: TITLES[level], reasons: reasons, signals: picked };
  }

  // 두 판정 중 더 엄격한 쪽
  function stricter(a, b) {
    return LEVELS[Math.max(LEVELS.indexOf(a), LEVELS.indexOf(b))];
  }

  root.GugoongPhishing = { CATS: CATS, LEVELS: LEVELS, TITLES: TITLES, analyze: analyze, stricter: stricter };
})(typeof globalThis !== "undefined" ? globalThis : this);
