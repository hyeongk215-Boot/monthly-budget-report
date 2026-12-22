// 공통 유틸 함수 모음 (회계관리 docs/js/common.js 구조를 재사용/축소 - 재무제표 전용 엑셀 함수는 제외)

// ===== Supabase 클라이언트 =====
window.getSupabaseClient = function () {
  var cfg = window.APP_CONFIG;
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return null;
  if (!window._supabaseClient) {
    window._supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  }
  return window._supabaseClient;
};

window.MIN_YEARMONTH = "2024-01";

window.generateYearMonths = function (back, forward) {
  back = back == null ? 36 : back;
  forward = forward == null ? 1 : forward;
  var now = new Date();
  var list = [];
  for (var i = -back; i <= forward; i++) {
    var d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    var ym = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    if (ym < window.MIN_YEARMONTH) continue;
    list.push(ym);
  }
  return list.reverse();
};

window.defaultYearMonth = function () {
  var now = new Date();
  var d = new Date(now.getFullYear(), now.getMonth() - 1, 1); // 전월
  var ym = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  return ym < window.MIN_YEARMONTH ? window.MIN_YEARMONTH : ym;
};

// 미제출 체크리스트용: 전월 기준 최근 n개월(오름차순) - 이미 마감되었어야 할 달만 대상으로 함
window.recentYearMonths = function (n) {
  var end = window.defaultYearMonth();
  var parts = end.split("-");
  var y = Number(parts[0]), m = Number(parts[1]);
  var list = [];
  for (var i = n - 1; i >= 0; i--) {
    var d = new Date(y, m - 1 - i, 1);
    list.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
  }
  return list;
};

// ===== 예산 마감 여부 조회 (공개 RPC) =====
window.fetchClosedMonths = function () {
  var client = window.getSupabaseClient();
  if (!client) return Promise.resolve([]);
  return client.rpc("get_budget_closed_months", {}).then(function (res) {
    return (res.data || []);
  }).catch(function () {
    return [];
  });
};

// ===== 법인 라벨 =====
function findByKo(list, koValue) {
  for (var i = 0; i < list.length; i++) {
    if (list[i].ko === koValue) return list[i];
  }
  return null;
}
// ko값은 DB에 그대로 저장되는 키라서 바꿀 수 없습니다. 화면 표기만 다르게 하고 싶으면
// config.js 항목에 koLabel을 넣습니다 (예: DB는 "충칭", 본사 양식 표기는 "중경").
function pickLabel(item, lang) {
  lang = lang || getLang();
  if (lang === "ko" && item.koLabel) return item.koLabel;
  return item[lang] || item.koLabel || item.ko;
}
window.corpLabel = function (koValue, lang) {
  var item = findByKo(window.APP_CONFIG.CORPORATIONS, koValue);
  if (!item) return koValue;
  return pickLabel(item, lang);
};
window.officeLabel = function (koValue, lang) {
  var item = findByKo(window.APP_CONFIG.OFFICES, koValue);
  if (!item) return koValue;
  return pickLabel(item, lang);
};

// ===== 세션 컨텍스트 (법인/년월/접근키/역할) =====
window.saveContext = function (ctx) {
  sessionStorage.setItem("bgtContext", JSON.stringify(ctx));
};
window.loadContext = function () {
  var raw = sessionStorage.getItem("bgtContext");
  return raw ? JSON.parse(raw) : null;
};
window.clearContext = function () {
  sessionStorage.removeItem("bgtContext");
};

// ===== localStorage 임시저장 =====
// ⚠ 임시저장은 이 브라우저(localStorage)에만 남습니다. 다른 PC/브라우저나 시크릿 창에서는
//   보이지 않고, 브라우저 데이터를 지우면 함께 사라집니다. 서버에 남는 건 "제출"뿐입니다.
// ⚠ 키 앞에 "bgtDraft"를 붙이는 이유: GitHub Pages는 회계관리/예산관리가 같은 도메인이라
//   localStorage를 공유합니다. 회계관리는 "draft::"를 쓰므로 겹치지 않게 분리합니다.
window.formatSavedAt = function (iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  function p(n) { return String(n).padStart(2, "0"); }
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
    " " + p(d.getHours()) + ":" + p(d.getMinutes());
};
window.draftKey = function (corp, office, yearmonth, submitter, kind) {
  return "bgtDraft::" + corp + "::" + office + "::" + yearmonth + "::" + (submitter || "") + "::" + kind;
};
window.saveDraft = function (key, data) {
  data._savedAt = new Date().toISOString();
  localStorage.setItem(key, JSON.stringify(data));
  return data._savedAt;
};
window.loadDraft = function (key) {
  var raw = localStorage.getItem(key);
  try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
};
window.clearDraft = function (key) {
  localStorage.removeItem(key);
};

window.downloadWorkbook = function (wb, filename) {
  XLSX.writeFile(wb, filename);
};

// ===== 테마(라이트/다크) 토글 =====
// 깜빡임을 막기 위해 <head>의 인라인 스크립트가 data-theme를 먼저 설정하고, 여기서는
// 사이드바의 #themeToggle 버튼에 아이콘과 클릭 동작만 붙입니다.
(function () {
  var MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  var SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

  window.isDarkTheme = function () {
    return document.documentElement.getAttribute("data-theme") === "dark";
  };
  window.applyTheme = function (dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("erpTheme", dark ? "dark" : "light");
    var btn = document.getElementById("themeToggle");
    if (btn) btn.innerHTML = dark ? SUN : MOON;
    document.dispatchEvent(new CustomEvent("themechange", { detail: { dark: dark } }));
  };

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("themeToggle");
    if (!btn) return;
    btn.innerHTML = window.isDarkTheme() ? SUN : MOON;
    btn.addEventListener("click", function () { window.applyTheme(!window.isDarkTheme()); });
  });
})();

// ===== ERP 공통 접근키 세션 (5개 저장소의 common.js에 같은 내용이 들어 있습니다) =====
// 대시보드와 모듈은 같은 도메인이라 sessionStorage를 공유합니다. 탭/브라우저를 닫으면 사라집니다.
//   dashboardContext : 대시보드 로그인 키 (일반 접근키 칸에 자동 입력)
//   erpAdminSession  : 관리자 권한으로 서버 확인을 통과한 키만 저장 (관리자 접근키 칸에 자동 입력)
// 마지막 조작 후 IDLE_MINUTES 분이 지나면 전부 지우고 대시보드로 보냅니다.
(function () {
  var IDLE_MINUTES = 60;
  var DASHBOARD_URL = "https://hyeongk215-boot.github.io/monthly-management-system/";
  var ACTIVITY_KEY = "erpLastActivity";
  var ADMIN_KEY = "erpAdminSession";
  var SESSION_KEYS = ["dashboardContext", ADMIN_KEY, "acctContext", "bgtContext", "fundContext", "perfContext"];

  function readJson(name) {
    try { return JSON.parse(sessionStorage.getItem(name)); } catch (e) { return null; }
  }
  function hasSession() {
    return SESSION_KEYS.some(function (k) { return sessionStorage.getItem(k) !== null; });
  }
  function clearSession() {
    SESSION_KEYS.forEach(function (k) { sessionStorage.removeItem(k); });
    sessionStorage.removeItem(ACTIVITY_KEY);
  }
  function isAdminRole(role) { return role === "system_admin" || role === "finance"; }

  // 잠금 시간이 지났으면 키를 지우고 대시보드로 이동합니다. 잠갔으면 true.
  function lockIfIdle() {
    if (!hasSession()) return false;
    var last = Number(sessionStorage.getItem(ACTIVITY_KEY));
    if (!last || Date.now() - last < IDLE_MINUTES * 60 * 1000) return false;
    clearSession();
    window.location.replace(DASHBOARD_URL);
    return true;
  }
  function touch() {
    // 절전 후 첫 클릭이 만료된 세션을 되살리지 않도록 만료 여부를 먼저 확인합니다.
    if (!lockIfIdle()) sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()));
  }

  window.erpSession = { clear: clearSession };

  // 화면별 스크립트가 세션을 읽기 전에 먼저 검사합니다(common.js가 먼저 로드됨).
  touch();
  ["pointerdown", "keydown", "wheel"].forEach(function (type) {
    document.addEventListener(type, touch, { capture: true, passive: true });
  });
  setInterval(lockIfIdle, 30 * 1000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) lockIfIdle(); });

  // 로그아웃/잠금 뒤 "뒤로 가기"로 이전 화면이 메모리에서 되살아나는 것을 막습니다.
  var hadSession = false;
  window.addEventListener("pagehide", function () { hadSession = hadSession || hasSession(); });
  document.addEventListener("DOMContentLoaded", function () { hadSession = hasSession(); });
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && hadSession && !hasSession()) window.location.reload();
  });

  document.addEventListener("DOMContentLoaded", function () {
    var dash = readJson("dashboardContext");
    var dashKey = (dash && dash.accessKey) || "";

    var accessInput = document.getElementById("accessKey");
    if (accessInput && dashKey) accessInput.value = dashKey;

    var adminInput = document.getElementById("adminKey");
    if (!adminInput) return;
    var admin = readJson(ADMIN_KEY);
    if (admin && admin.accessKey) adminInput.value = admin.accessKey;
    else if (dashKey && dash.info && isAdminRole(dash.info.role)) adminInput.value = dashKey;

    // 직접 입력한 키는 서버가 관리자 권한으로 확인한 경우에만 세션에 저장합니다.
    adminInput.addEventListener("change", function () {
      var key = adminInput.value;
      var client = window.getSupabaseClient();
      if (!key || !client) return;
      client.rpc("verify_access_key", { p_key: key }).then(function (res) {
        var info = !res.error && res.data && res.data[0];
        if (info && isAdminRole(info.role)) {
          sessionStorage.setItem(ADMIN_KEY, JSON.stringify({ accessKey: key }));
        }
      }, function () { /* 저장만 건너뜁니다. 화면 조회 자체의 오류는 각 화면이 안내합니다. */ });
    });
  });
})();
