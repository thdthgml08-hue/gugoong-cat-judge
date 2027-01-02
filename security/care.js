/* 구공이 안부 체크 — 하루 한 번 안부 버튼 + (서버가 있으면) 가족 알림
 *
 * 서버를 안 붙였을 때는 이 기기에만 도장을 남기고, 아무에게도 연락이 안 간다고 화면에 그대로 적는다.
 * 가족 알림을 켠 뒤에는 서버가 받은 것이 확인돼야만 "눌렀어"로 바꾼다.
 */
(function () {
  "use strict";

  /* 서버를 배포한 뒤 예: "https://gugoong-security.<이름>.workers.dev/api/care/" */
  var CARE_URL = "";

  var KEY = "gugoong-care";
  var $ = function (id) { return document.getElementById(id); };
  var bar = $("careBar"), title = $("careTitle"), sub = $("careSub"), press = $("carePress");
  var info = $("careInfo"), sheet = $("careSheet"), body = $("careSheetBody");

  var saved = { days: [], token: null };
  try {
    var raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && Array.isArray(raw.days)) saved = { days: raw.days, token: raw.token || null };
  } catch (e) { /* 저장소를 못 쓰면 이번 화면에서만 기억한다 */ }

  var server = null;    // 서버가 알려 준 마지막 상태
  var problem = "";     // 'net' | 'gone'
  var busy = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch (e) { return false; }
  }
  function dayKey(back) {
    return new Date(Date.now() + 9 * 3600e3 - (back || 0) * 864e5).toISOString().slice(0, 10);
  }
  function stamp() {
    var d = dayKey();
    if (saved.days.indexOf(d) === -1) saved.days = saved.days.concat(d).slice(-60);
    save();
  }
  function online() { return !!(CARE_URL && saved.token); }
  function checked() {
    return saved.days.indexOf(dayKey()) !== -1;
  }

  function call(action, data) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    var payload = Object.assign({ token: saved.token }, data || {});
    return fetch(CARE_URL + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().then(function (b) {
        if (!r.ok) throw new Error(b.error || "server");
        return b;
      });
    }).finally(function () { clearTimeout(timer); });
  }
  function took(v) {
    server = v;
    problem = "";
    if (v.checkedToday) stamp();
    else if (checked()) {           // 기기엔 도장이 있는데 서버엔 없으면 서버를 믿는다
      saved.days = saved.days.filter(function (d) { return d !== dayKey(); });
      save();
    }
  }
  function failed(e) { problem = e.message === "unknown_user" ? "gone" : "net"; }

  function paintBar() {
    var done = checked();
    bar.classList.toggle("fail", !!problem);
    if (problem === "net") {
      title.textContent = done ? "가족 알림 서버에 연결이 안 돼" : "아직 전달 안 됐어";
      sub.textContent = done ? "인터넷을 확인해 줘" : "인터넷을 확인하고 다시 눌러 줘";
    } else if (problem === "gone") {
      title.textContent = "가족 알림이 끊겼어";
      sub.textContent = "여기를 눌러 다시 켜 줘";
    } else {
      title.textContent = done ? "오늘 안부, 잘 받았어" : "오늘도 잘 있어?";
      sub.textContent = online() && server && server.family ? "가족 " + server.family + "명 연결됨" : "안부 도장 보기";
    }
    press.disabled = busy || done;
    press.textContent = busy ? "보내는 중" : done ? "도장 꾹 🐾" : "응, 잘 있어!";
  }

  press.addEventListener("click", function () {
    if (busy || checked()) return;
    if (!online()) { stamp(); paint(); return; }
    busy = true; paint();
    call("checkin").then(took).catch(failed).then(function () { busy = false; paint(); });
  });

  /* ───── 시트 ───── */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function btn(text, primary, fn) {
    var b = el("button", "choice" + (primary ? " primary" : ""), text);
    b.type = "button";
    b.addEventListener("click", function () { fn(b); });
    return b;
  }
  function row(list) {
    var d = el("div", "sheet-actions");
    list.forEach(function (b) { d.appendChild(b); });
    return d;
  }
  function box(head) {
    var d = el("div", "care-box");
    d.appendChild(el("h3", "", head));
    return d;
  }
  var note = "";
  var draft = null;     // 저장에 실패해도 적던 내용을 남긴다
  function say(t) { note = t; paint(); }
  function run(b, action, data, ok) {
    b.disabled = true;
    call(action, data).then(ok).catch(function (e) {
      if (e.message === "unknown_user") problem = "gone";
      say({ family_full: "가족은 3명까지 연결할 수 있어.", daily_limit: "오늘은 너무 많이 시도했어. 내일 다시 해 줘.",
            unknown_user: "서버에 내 정보가 없어. 아래에서 다시 켜 줘." }[e.message] || "서버에 연결이 안 됐어. 잠시 뒤 다시 해 줘.");
    });
  }

  function settings(head, button, action) {
    var d = box(head);
    var l1 = el("label", "", "가족에게 보일 이름");
    var name = el("input"); name.maxLength = 12; name.placeholder = "예: 엄마"; name.value = draft ? draft.name : server ? server.name : "";
    l1.appendChild(name);
    var l2 = el("label", "", "매일 언제까지 누를까?");
    var time = el("select");
    for (var h = 6; h <= 21; h++) {
      var v = (h < 10 ? "0" : "") + h + ":00";
      var o = el("option", "", (h < 12 ? "오전 " + h : h === 12 ? "낮 12" : (h < 18 ? "오후 " : "저녁 ") + (h - 12)) + "시");
      o.value = v; time.appendChild(o);
    }
    time.value = draft ? draft.deadline : server ? server.deadline : "10:00";
    l2.appendChild(time);
    d.appendChild(l1); d.appendChild(l2);
    d.appendChild(row([btn(button, true, function (b) {
      if (!name.value.trim()) { name.focus(); return; }
      draft = { name: name.value, deadline: time.value };
      run(b, action, draft, function (r) {
        draft = null;
        if (r.token) { saved.token = r.token; save(); }
        took(r);
        say(r.startDay > dayKey() ? "저장했어. 오늘은 시간이 지나서 내일부터 살필게." : "저장했어. 오늘부터 살필게.");
      });
    })]));
    return d;
  }

  function invite(role) {
    return function (b) {
      run(b, "invite", { role: role }, function (r) {
        b.disabled = false;
        if (role === "self") { showLink(r.url, "이 링크를 눌러서 텔레그램에서 ‘시작’을 눌러 줘.", false); return; }
        showLink(r.url, "이 링크를 가족에게 보내 줘. 하루 동안 한 사람만 쓸 수 있어.", true);
      });
    };
  }
  function showLink(url, text, share) {
    note = ""; paint();
    var d = box(share ? "가족 초대 링크" : "내 텔레그램 연결");
    d.appendChild(el("p", "", text));
    var acts = [];
    if (share) {
      acts.push(btn("링크 보내기", true, function (b) {
        if (navigator.share) { navigator.share({ text: "구공이 안부 알림에 초대할게", url: url }).catch(function () {}); return; }
        if (!navigator.clipboard) { window.prompt("링크를 복사해 줘", url); return; }
        navigator.clipboard.writeText(url).then(function () { b.textContent = "복사했어"; }, function () { window.prompt("링크를 복사해 줘", url); });
      }));
    } else {
      acts.push(btn("텔레그램 열기", true, function () { location.href = url; }));
    }
    d.appendChild(row(acts));
    body.insertBefore(d, body.firstChild);
    body.parentNode.scrollTop = 0;
  }

  function paintSheet() {
    body.innerHTML = "";
    var m = el("p", "care-msg", note); m.setAttribute("role", "status");
    body.appendChild(m);

    var ul = el("ul", "care-stamps");
    for (var i = 13; i >= 0; i--) {
      var k = dayKey(i), on = saved.days.indexOf(k) !== -1;
      var li = el("li", on ? "on" : "");
      li.setAttribute("aria-label", +k.slice(5, 7) + "월 " + +k.slice(8) + "일 " + (on ? "안부 누름" : "기록 없음"));
      li.appendChild(el("span", "", on ? "🐾" : ""));
      li.appendChild(document.createTextNode(i === 0 ? "오늘" : +k.slice(5, 7) + "/" + +k.slice(8)));
      ul.appendChild(li);
    }
    body.appendChild(ul);

    if (!CARE_URL) {
      var d = box("가족 알림은 준비 중이야");
      d.appendChild(el("p", "", "지금은 버튼을 눌러도, 안 눌러도 아무에게도 연락이 가지 않아. 도장은 이 기기에만 남아."));
      body.appendChild(d);
    } else if (!saved.token || problem === "gone") {
      var p = el("p", "sheet-lead", "정한 시간까지 안부를 안 누르면, 1시간 더 기다린 뒤 가족에게 텔레그램으로 알려 줄게. 지금은 꺼져 있어.");
      body.appendChild(p);
      body.appendChild(settings("가족 알림 켜기", "켜기", "register"));
    } else if (!server) {
      var w = box("서버에 연결하는 중");
      w.appendChild(el("p", "", problem ? "연결이 안 됐어. 인터넷을 확인하고 다시 해 줘." : "잠깐만 기다려 줘."));
      if (problem) w.appendChild(row([btn("다시 연결", true, refresh)]));
      body.appendChild(w);
    } else {
      var f = box("가족 알림");
      f.appendChild(el("p", "", server.family
        ? "가족 " + server.family + "명이 연결돼 있어. " + server.deadline + "까지 안 누르면 기다렸다가 " + server.alertAt + "에 알려 줄게."
        : "아직 연결된 가족이 없어서, 안 눌러도 아무에게도 연락이 가지 않아. 가족을 먼저 초대해 줘."));
      f.appendChild(row([btn("가족 초대하기", true, invite("family"))]));
      body.appendChild(f);
      var s = box("나한테 한 번 더 물어보기");
      s.appendChild(el("p", "", server.self ? "켜져 있어. " + server.deadline + "까지 안 누르면 텔레그램으로 먼저 물어볼게." : "깜빡했을 때 가족보다 먼저 나한테 텔레그램으로 물어봐 줘."));
      if (!server.self) s.appendChild(row([btn("내 텔레그램 연결", false, invite("self"))]));
      body.appendChild(s);
      body.appendChild(settings("이름·시간 바꾸기", "저장", "update"));
      var off = btn("가족 알림 끄고 내 정보 지우기", false, function (b) {
        if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "정말 끌까? 한 번 더 눌러 줘"; return; }
        run(b, "delete", {}, function () { saved.token = null; server = null; save(); say("껐어. 서버에 있던 내 정보도 지웠어."); });
      });
      body.appendChild(row([off]));
    }
    body.appendChild(el("p", "care-note", "안부 확인용이야. 119 같은 긴급 신고를 대신하지 않아. 급하면 바로 119로 전화해 줘."));
  }

  function paint() { paintBar(); if (!sheet.hidden) paintSheet(); }
  function open() { note = ""; sheet.hidden = false; info.setAttribute("aria-expanded", "true"); paintSheet(); if (online()) refresh(); }
  function close() { sheet.hidden = true; info.setAttribute("aria-expanded", "false"); info.focus(); }
  function editing() { return sheet.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName); }
  function refresh() {
    if (!online() || busy) return;
    call("status").then(took).catch(failed).then(function () { if (editing()) paintBar(); else paint(); });
  }

  info.addEventListener("click", open);
  Array.prototype.forEach.call(sheet.querySelectorAll("[data-care-close]"), function (n) { n.addEventListener("click", close); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) close(); });
  /* 켜 둔 채 날이 바뀌거나 텔레그램에서 돌아왔을 때 */
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { paintBar(); refresh(); } });

  paintBar();
  refresh();
})();
