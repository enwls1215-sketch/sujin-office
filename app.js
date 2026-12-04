/* 수진 AI 오피스 — app.js */
(function () {
  "use strict";

  var state = { data: null, motion: true };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  /* data 의 label 은 앱이 직접 쓴 <strong> 만 허용 */
  function rich(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/<(?!\/?strong>)/g, "&lt;");
  }
  function nfmt(n) { return Number(n).toLocaleString("ko-KR"); }

  /* ---------- 날짜 ---------- */
  function kstDateKey(d) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit"
    }).format(d || new Date());
  }
  function keyToUTC(key) {
    var p = key.split("-");
    return Date.UTC(+p[0], +p[1] - 1, +p[2], 3, 0, 0); // KST 정오 무렵
  }
  function daysBetween(a, b) { return Math.round((keyToUTC(b) - keyToUTC(a)) / 86400000); }
  function weekday(key) {
    var p = key.split("-");
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 3, 0, 0));
    return ["일", "월", "화", "수", "목", "금", "토"][d.getUTCDay()];
  }
  function shortDate(key) {
    var p = key.split("-");
    return +p[1] + "/" + p[2];
  }

  /* ---------- 캐릭터 ---------- */
  function charSVG(room) {
    var accent = room.accent || "#FFD84D";
    return '' +
      '<svg viewBox="0 0 100 100" class="char-svg" aria-hidden="true">' +
        '<ellipse cx="50" cy="88" rx="22" ry="4.2" fill="rgba(120,90,40,.13)"/>' +
        '<g class="arm arm-l"><rect x="7" y="45" width="16" height="8" rx="4" fill="#FFD84D" stroke="#5C4526" stroke-width="3"/></g>' +
        '<g class="arm arm-r"><rect x="77" y="45" width="16" height="8" rx="4" fill="#FFD84D" stroke="#5C4526" stroke-width="3"/></g>' +
        '<rect x="24" y="77" width="16" height="7" rx="3.5" fill="#FFC93C" stroke="#5C4526" stroke-width="2.6"/>' +
        '<rect x="60" y="77" width="16" height="7" rx="3.5" fill="#FFC93C" stroke="#5C4526" stroke-width="2.6"/>' +
        '<rect x="20" y="23" width="60" height="55" rx="25" fill="url(#diniGrad)" stroke="#5C4526" stroke-width="3.4"/>' +
        '<circle cx="42" cy="46" r="3.7" fill="#4A3B2A"/>' +
        '<circle cx="58" cy="46" r="3.7" fill="#4A3B2A"/>' +
        '<circle cx="43.2" cy="44.8" r="1.2" fill="#fff"/>' +
        '<circle cx="59.2" cy="44.8" r="1.2" fill="#fff"/>' +
        '<ellipse cx="33.5" cy="55" rx="5" ry="3" fill="#FFB3C1" opacity=".8"/>' +
        '<ellipse cx="66.5" cy="55" rx="5" ry="3" fill="#FFB3C1" opacity=".8"/>' +
        '<path d="M45.5 56.5 q4.5 4.2 9 0" fill="none" stroke="#5C4526" stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="32" y="66" width="36" height="8.5" rx="4.2" fill="' + accent + '" stroke="#5C4526" stroke-width="2.6"/>' +
        '<rect x="43" y="73" width="9" height="9" rx="3" fill="' + accent + '" stroke="#5C4526" stroke-width="2.4"/>' +
      "</svg>";
  }

  /* ---------- 오피스 맵 ---------- */
  function renderRooms() {
    var wrap = $("#rooms");
    wrap.innerHTML = state.data.rooms.map(function (room) {
      var chips = (room.chips || []).map(function (c) {
        return '<span class="chip">' + esc(c) + "</span>";
      }).join("");
      return '' +
        '<button class="room" type="button" data-room="' + esc(room.id) + '" ' +
          'aria-label="' + esc(room.name) + " 상세 보기" + '">' +
          '<span class="room-top">' +
            '<span class="room-emoji" aria-hidden="true">' + esc(room.emoji) + "</span>" +
            '<span class="room-name">' + esc(room.short || room.name) + "</span>" +
            '<span class="room-count">오늘 ' + esc(room.stats.doing) + "건</span>" +
          "</span>" +
          '<span class="scene" style="--soft:' + esc(room.soft) + '">' +
            '<span class="floor" aria-hidden="true"></span>' +
            '<span class="window"></span>' +
            '<span class="plant" aria-hidden="true">🪴</span>' +
            '<span class="desk" aria-hidden="true"></span>' +
            '<span class="bubble">' + esc(room.bubble) + "</span>" +
            '<span class="char anim-' + esc(room.anim) + '">' +
              charSVG(room) +
              '<span class="char-badge" aria-hidden="true">' + esc(room.badge) + "</span>" +
            "</span>" +
          "</span>" +
          '<span class="room-foot">' + chips + "</span>" +
        "</button>";
    }).join("");

    $$(".room", wrap).forEach(function (btn) {
      btn.addEventListener("click", function () { openSheet(btn.getAttribute("data-room")); });
    });
  }

  /* ---------- 방 상세 ---------- */
  var lastFocus = null;
  function openSheet(id) {
    var room = (state.data.rooms || []).filter(function (r) { return r.id === id; })[0];
    if (!room) return;
    lastFocus = document.activeElement;

    $("#sheet-emoji").textContent = room.emoji;
    $("#sheet-title").textContent = room.name;
    $("#sheet-sub").textContent = room.sub || "";

    $("#sheet-stats").innerHTML = [
      { cls: "doing", n: room.stats.doing, l: "진행 중" },
      { cls: "done", n: room.stats.done, l: "완료" },
      { cls: "wait", n: room.stats.waiting, l: "대기" }
    ].map(function (s) {
      return '<div class="stat ' + s.cls + '"><b>' + esc(nfmt(s.n)) + "</b><span>" + s.l + "</span></div>";
    }).join("");

    $("#sheet-list").innerHTML = (room.items || []).map(function (it) {
      return '<li><span class="li-ico" aria-hidden="true">' + esc(it.icon) + "</span><span>" + rich(it.label) + "</span></li>";
    }).join("");

    $("#sheet-note").textContent = room.note || "";

    var wrap = $("#sheet-wrap");
    wrap.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(function () { $("#sheet-close").focus(); }, 60);
  }
  function closeSheet() {
    $("#sheet-wrap").hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- 대시보드 ---------- */
  function renderDash() {
    var g = state.data.goal || {};
    var cur = Number(g.current || 0);
    var total = Number(g.amount || 1);
    var pct = Math.max(0, Math.min(100, Math.round((cur / total) * 1000) / 10));

    $("#goal-label").textContent = g.label || "이번 달 목표";
    $("#goal-current").textContent = nfmt(cur);
    $("#goal-total").textContent = nfmt(total);
    $("#goal-percent").textContent = (pct % 1 === 0 ? pct : pct.toFixed(1));
    $("#goal-confirmed").textContent = nfmt(cur) + "원";
    $("#goal-left").textContent = nfmt(Math.max(0, total - cur)) + "원";
    var scope = $("#goal-scope");
    if (scope) {
      if (g.note) { scope.textContent = g.note; scope.hidden = false; }
      else { scope.textContent = ""; scope.hidden = true; }
    }
    var planList = $("#plan-list");
    if (planList) {
      planList.innerHTML = (state.data.plan || []).map(function (p, i) {
        return '<li><span class="plan-no">' + esc(i + 1) + '</span><span><b>' + esc(p.title) + "</b><em>" + esc(p.sub) + "</em></span></li>";
      }).join("");
    }
    var planTitle = $("#plan-title");
    if (planTitle) planTitle.textContent = "남은 " + nfmt(Math.max(0, total - cur)) + "원 채우는 순서";
    $("#goal-bar").setAttribute("aria-valuenow", String(pct));

    $("#channels").innerHTML = (state.data.channels || []).map(function (c) {
      return '' +
        '<div class="chan">' +
          '<div class="chan-ico" style="background:' + esc(c.soft) + '" aria-hidden="true">' + esc(c.emoji) + "</div>" +
          '<div class="chan-main">' +
            '<div class="chan-name">' + esc(c.name) +
              '<span class="tag ' + esc(c.tag) + '">' + esc(c.tagLabel) + "</span>" +
            "</div>" +
            '<div class="chan-sub">' + esc(c.sub) + "</div>" +
          "</div>" +
          '<div class="chan-amt">' + esc(nfmt(c.amount)) + "<small>" + esc(c.unit) + "</small></div>" +
        "</div>";
    }).join("");

    requestAnimationFrame(function () {
      var fill = $("#bar-fill");
      fill.style.width = pct + "%";
    });
  }

  /* ---------- 캘린더 ---------- */
  function renderCalendar() {
    var todayKey = kstDateKey();
    var groups = (state.data.calendar || []).slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });

    groups = groups.filter(function (g) { return daysBetween(todayKey, g.date) >= 0; });

    if (!groups.length) {
      $("#calendar").innerHTML = '<p class="cal-empty">예정된 발표가 없어요 🌤️</p>';
      return;
    }

    $("#calendar").innerHTML = groups.map(function (g) {
      var d = daysBetween(todayKey, g.date);
      var label = d === 0 ? "오늘" : d === 1 ? "내일" : "D-" + d;
      var cls = d === 0 ? "today" : "";
      var items = g.items.map(function (it) {
        return '' +
          '<div class="cal-item c-' + esc(it.type) + '">' +
            '<span class="cal-dot" aria-hidden="true"></span>' +
            '<span class="cal-body">' +
              '<span class="cal-title">' + esc(it.title) + "</span>" +
              '<span class="cal-sub">' + esc(it.sub) + "</span>" +
            "</span>" +
          "</div>";
      }).join("");
      return '' +
        '<div class="cal-group">' +
          '<div class="cal-date">' +
            '<strong>' + esc(shortDate(g.date)) + "</strong>" +
            '<span class="dday ' + cls + '">' + esc(label) + "</span>" +
            '<span class="wk">' + esc(weekday(g.date)) + "요일</span>" +
          "</div>" +
          '<div class="cal-items">' + items + "</div>" +
        "</div>";
    }).join("");
  }

  /* ---------- 오늘 ---------- */
  function renderToday() {
    var t = state.data.today || {};
    $("#today-date").textContent = t.dateLabel || "";
    $("#timeline").innerHTML = (t.items || []).map(function (it) {
      return '' +
        '<div class="tl-item done">' +
          '<div class="tl-time">' + esc(it.time) + "</div>" +
          '<div class="tl-title">' + esc(it.title) + "</div>" +
          '<div class="tl-sub">' + esc(it.sub) + "</div>" +
        "</div>";
    }).join("");

    var sum = (t.summary || []).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    $("#done-card").innerHTML =
      '<strong>✅ ' + esc(t.summaryTitle || "오늘의 성과") + "</strong>" +
      (sum ? "<ul>" + sum + "</ul>" : "");
  }

  /* ---------- 탭 ---------- */
  function initTabs() {
    $$(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        var target = tab.getAttribute("data-target");
        $$(".tab").forEach(function (t) {
          var on = t === tab;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        $$(".panel").forEach(function (p) {
          p.classList.toggle("is-active", p.id === target);
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  /* ---------- 움직임 토글 ---------- */
  function applyMotion(on) {
    state.motion = on;
    document.body.classList.toggle("no-motion", !on);
    var btn = $("#motion-toggle");
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    $("#motion-state").textContent = on ? "ON" : "OFF";
    try { localStorage.setItem("sujin-office-motion", on ? "1" : "0"); } catch (e) {}
  }
  function initMotion() {
    var saved = null;
    try { saved = localStorage.getItem("sujin-office-motion"); } catch (e) {}
    applyMotion(saved === null ? true : saved === "1");
    $("#motion-toggle").addEventListener("click", function () { applyMotion(!state.motion); });
  }

  /* ---------- 시작 ---------- */
  function boot(data) {
    state.data = data;
    if (data.updatedLabel) $("#updated").textContent = "마지막 업데이트 · " + data.updatedLabel;
    if (data.status) $("#status-text").textContent = data.status;
    renderRooms();
    renderDash();
    renderCalendar();
    renderToday();
  }

  function fail(msg) {
    $("#rooms").innerHTML = '<p class="cal-empty">' + esc(msg) + "</p>";
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initMotion();

    $("#sheet-close").addEventListener("click", closeSheet);
    $("#sheet-dim").addEventListener("click", closeSheet);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("#sheet-wrap").hidden) closeSheet();
    });

    fetch("data.json", { cache: "no-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(boot)
      .catch(function () {
        fail("오피스 데이터를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.");
      });

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      });
    }
  });
})();
