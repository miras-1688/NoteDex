/*
 * NoteDex · 世界纸币图鉴
 * 纯静态、零依赖；本地优先（localStorage），可选 Cloudflare Worker 云同步。
 */
(function () {
  "use strict";

  /* ───────── 配置 ───────── */
  // 云同步服务地址（部署 worker/ 后填在这里，例如 https://notedex-api.xxx.workers.dev）
  var SYNC_API = "https://notedex-api.saobi203086.workers.dev";
  var LS_STATE = "notedex-state-v1";
  var LS_SYNC = "notedex-sync-v1";
  var APP_SALT = "notedex|";
  var CONDS = ["UNC", "AUNC", "XF", "VF", "F"];
  var SOURCES = ["纵原邮币卡市场", "闲鱼", "淘宝", "微拍堂", "旅行", "朋友赠送", "其他"];
  var SWATCHES = ["#3fbf8a", "#e0a84a", "#e07a5f", "#5a9ad9", "#b57ae0", "#d95a5a", "#4fc0a0", "#c9a24b"];

  /* ───────── 像素图标 ───────── */
  var PX = {
    back:  ["..#....", ".##....", "###....", "#######", "###....", ".##....", "..#...."],
    plus:  ["..###..", "..###..", "#######", "#######", "#######", "..###..", "..###.."],
    close: ["##...##", "###.###", ".#####.", "..###..", ".#####.", "###.###", "##...##"],
    check: [".......#", "......##", ".....##.", "#...##..", "##.##...", ".###....", "..#....."],
    star:  ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##."],
    book:  [".######.", "#..##..#", "#..##..#", "#..##..#", "#..##..#", "#..##..#", "#..##..#", ".######."],
    chart: ["........", "......##", "......##", "...##.##", "...##.##", "##.##.##", "##.##.##", "##.##.##"],
    gear:  ["########", "..#.....", "..#.....", "########", ".....#..", ".....#..", ".....#..", "########"],
    logo:  ["############", "#.#......#.#", "#...####...#", "#..#....#..#", "#..#....#..#", "#...####...#", "#.#......#.#", "############"],
    trash: ["..####..", "########", "........", ".######.", ".#.##.#.", ".#.##.#.", ".#.##.#.", "..####.."]
  };

  function px(name) {
    var rows = PX[name] || [];
    var w = rows[0] ? rows[0].length : 0;
    var body = "";
    for (var y = 0; y < rows.length; y++) {
      var row = rows[y], x = 0;
      while (x < w) {
        if (row.charAt(x) === "#") {
          var s = x;
          while (x < w && row.charAt(x) === "#") x++;
          body += '<rect x="' + s + '" y="' + y + '" width="' + (x - s) + '" height="1"/>';
        } else x++;
      }
    }
    return '<svg class="px-icon" viewBox="0 0 ' + w + " " + rows.length + '" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">' + body + "</svg>";
  }

  /* ───────── 小工具 ───────── */
  function $(sel) { return document.querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function money(n) {
    n = Math.round(num(n) * 100) / 100;
    var s = (Math.abs(n % 1) > 0.001) ? n.toFixed(2) : String(Math.round(n));
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return "¥" + s;
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h || 1;
  }
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); setTimeout(function () { el.hidden = true; }, 220); }, 1900);
  }

  /* ───────── 状态 ───────── */
  var state = loadState();
  var sync = loadSync();          // { uid, last }
  var pushing = false, dirty = false, homeFilter = "all";

  function newState() {
    return { v: 1, updatedAt: 0, owned: {}, hidden: [], extraNotes: {}, extraCountries: [] };
  }
  function normalizeState(raw) {
    var s = newState();
    if (!raw || typeof raw !== "object") return s;
    s.v = 1;
    s.updatedAt = num(raw.updatedAt);
    if (raw.owned && typeof raw.owned === "object") s.owned = raw.owned;
    if (Array.isArray(raw.hidden)) s.hidden = raw.hidden;
    if (raw.extraNotes && typeof raw.extraNotes === "object") s.extraNotes = raw.extraNotes;
    if (Array.isArray(raw.extraCountries)) s.extraCountries = raw.extraCountries;
    return s;
  }
  function loadState() {
    try { return normalizeState(JSON.parse(localStorage.getItem(LS_STATE) || "null")); }
    catch (e) { return newState(); }
  }
  function loadSync() {
    try { var o = JSON.parse(localStorage.getItem(LS_SYNC) || "null") || {}; return { uid: o.uid || "", last: o.last || 0 }; }
    catch (e) { return { uid: "", last: 0 }; }
  }
  function saveSync() { try { localStorage.setItem(LS_SYNC, JSON.stringify(sync)); } catch (e) {} }
  function save(opts) {
    opts = opts || {};
    state.updatedAt = Date.now();
    try { localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) {}
    if (!opts.noSync) { dirty = true; queuePush(); }
    updateLed();
  }

  /* ───────── 图鉴目录 ───────── */
  function catalog() {
    var base = (window.NOTEDEX_DATA && window.NOTEDEX_DATA.countries) || [];
    var extraC = state.extraCountries || [];
    var hidden = {};
    (state.hidden || []).forEach(function (k) { hidden[k] = true; });
    var seen = {};
    var out = [];
    base.concat(extraC).forEach(function (c) {
      if (!c || !c.id || seen[c.id]) return;
      seen[c.id] = true;
      var list = (c.notes || []).concat((state.extraNotes || {})[c.id] || []);
      var notes = [];
      var used = {};
      list.forEach(function (n) {
        if (!n || !n.id) return;
        var key = c.id + ":" + n.id;
        if (str_has(used, key) || hidden[key]) return;
        used[key] = true;
        notes.push(Object.assign({}, n, { key: key, color: n.color || "#6f8fa8" }));
      });
      out.push(Object.assign({}, c, { notes: notes, custom: extraC.indexOf(c) >= 0 }));
    });
    return out;
  }
  function str_has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function findCountry(id) { return catalog().filter(function (c) { return c.id === id; })[0] || null; }

  function catalogStats() {
    var cat = catalog();
    var total = 0, owned = 0, completed = 0, spent = 0;
    cat.forEach(function (c) {
      var o = 0;
      c.notes.forEach(function (n) {
        total++;
        if (state.owned[n.key]) { owned++; o++; spent += num(state.owned[n.key].price); }
      });
      c._owned = o;
      c._spent = c.notes.reduce(function (acc, n) { return acc + (state.owned[n.key] ? num(state.owned[n.key].price) : 0); }, 0);
      if (c.notes.length > 0 && o === c.notes.length) completed++;
    });
    return { cat: cat, total: total, owned: owned, completed: completed, countries: cat.length, spent: spent };
  }

  /* ───────── 像素纸币插画 ───────── */
  function noteArt(n, country, owned) {
    var r = rng(hashStr(n.key || n.id || "note"));
    var s = "";
    // 外框
    s += '<rect x="0.5" y="0.5" width="35" height="21" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>';
    s += '<rect x="2.5" y="2.5" width="31" height="17" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1"/>';
    // 四角像素块
    [[3, 3], [30, 3], [3, 16], [30, 16]].forEach(function (p) {
      s += '<rect x="' + p[0] + '" y="' + p[1] + '" width="3" height="3" fill="rgba(255,255,255,.30)"/>';
      s += '<rect x="' + (p[0] + 1) + '" y="' + (p[1] + 1) + '" width="1" height="1" fill="rgba(0,0,0,.28)"/>';
    });
    // 中央像素椭圆（浮雕底纹）
    var rows = [10, 14, 18, 20, 20, 22, 22, 22, 22, 20, 20, 18, 14, 10];
    for (var i = 0; i < rows.length; i++) {
      var w = rows[i];
      s += '<rect x="' + ((36 - w) / 2) + '" y="' + (4 + i) + '" width="' + w + '" height="1" fill="rgba(255,255,255,' + (i % 2 ? ".10" : ".16") + ')"/>';
    }
    // 椭圆内横线装饰
    for (var k = 0; k < 3; k++) {
      s += '<rect x="' + (12 + Math.floor(r() * 4)) + '" y="' + (7 + k * 3) + '" width="' + (8 + Math.floor(r() * 5)) + '" height="1" fill="rgba(255,255,255,.16)"/>';
    }
    // 左右竖纹
    for (var v = 0; v < 4; v++) {
      var yy = 5 + Math.floor(r() * 10);
      var hh = 1 + Math.floor(r() * 3);
      s += '<rect x="' + (5 + v) + '" y="' + yy + '" width="1" height="' + (2 + hh) + '" fill="rgba(0,0,0,.16)"/>';
      s += '<rect x="' + (30 - v) + '" y="' + yy + '" width="1" height="' + (2 + hh) + '" fill="rgba(0,0,0,.16)"/>';
    }
    // 随机细点（防伪网纹感）
    for (var d = 0; d < 8; d++) {
      var dx = 4 + Math.floor(r() * 28), dy = 4 + Math.floor(r() * 14);
      var light = r() > 0.45;
      s += '<rect x="' + dx + '" y="' + dy + '" width="1" height="1" fill="' + (light ? "rgba(255,255,255,.35)" : "rgba(0,0,0,.25)") + '"/>';
    }
    if (!owned) {
      s += '<rect x="0" y="0" width="36" height="22" fill="#0b1622" opacity=".45"/>';
    }
    return '<svg class="note-svg" viewBox="0 0 36 22" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">' + s + "</svg>";
  }

  /* ───────── 路由 ───────── */
  function route() {
    var hash = location.hash || "#/";
    var m = hash.match(/^#\/c\/([^/?#]+)/);
    var views = ["home", "country", "stats", "settings"];
    views.forEach(function (v) { $("#view-" + v).classList.remove("active"); });
    var tab = "home";
    if (hash.indexOf("#/stats") === 0) { renderStats(); tab = "stats"; $("#view-stats").classList.add("active"); }
    else if (hash.indexOf("#/settings") === 0) { renderSettings(); tab = "settings"; $("#view-settings").classList.add("active"); }
    else if (m) { renderCountry(decodeURIComponent(m[1])); tab = "home"; $("#view-country").classList.add("active"); }
    else { renderHome(); $("#view-home").classList.add("active"); }
    document.querySelectorAll("#tabbar a").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-tab") === tab);
    });
    window.scrollTo(0, 0);
  }

  /* ───────── 首页：图鉴 ───────── */
  function symClass(c) {
    var s = String(c.symbol || "?");
    var ascii = /^[\x20-\x7E]+$/.test(s);
    return (s.length > 2 ? " long" : "") + (ascii ? "" : " uni");
  }
  function countryCard(c, idx) {
    var total = c.notes.length, o = c._owned || 0;
    var pct = total ? Math.round(o / total * 100) : 0;
    var badge;
    if (total && o === total) badge = '<span class="cc-badge done">' + px("check") + ' 集齐</span>';
    else if (o > 0) badge = '<span class="cc-badge doing">' + o + "/" + total + "</span>";
    else badge = '<span class="cc-badge todo">未开始</span>';
    var symCls = symClass(c);
    return '<a class="country-card" href="#/c/' + encodeURIComponent(c.id) + '" style="--tint:' + esc(c.tint || "#3fbf8a") + '">' +
      '<div class="cc-top"><span class="cc-no">No.' + pad2(idx + 1) + "</span>" + badge + "</div>" +
      '<div class="cc-emblem"><i class="cc-disc"></i><span class="cc-sym' + symCls + '">' + esc(c.symbol || "?") + "</span></div>" +
      '<div class="cc-name">' + esc(c.name) + "<small>" + esc(c.en || c.code || "") + "</small></div>" +
      '<div class="pbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="cc-meta"><span class="cc-count">' + o + " / " + total + "</span>" +
      '<span class="cc-spent">' + (c._spent ? money(c._spent) : (total && o === total ? "COMPLETE" : "")) + "</span></div>" +
      "</a>";
  }

  function renderHome() {
    var st = catalogStats();
    var pct = st.total ? Math.round(st.owned / st.total * 100) : 0;
    var filtered = st.cat.map(function (c, i) { return { c: c, i: i }; }).filter(function (x) {
      var o = x.c._owned || 0, t = x.c.notes.length;
      if (homeFilter === "done") return t > 0 && o === t;
      if (homeFilter === "doing") return o > 0 && o < t;
      if (homeFilter === "todo") return o === 0;
      return true;
    });
    var html =
      '<div class="hero">' +
        '<div class="hero-title"><span class="cursor">▶</span> 我的纸币图鉴</div>' +
        '<div class="stat-row">' +
          '<div class="stat"><b>' + st.owned + "<small>/" + st.total + "</small></b><span>收录张数</span></div>" +
          '<div class="stat"><b>' + pct + "<small>%</small></b><span>完成度</span></div>" +
          '<div class="stat"><b>' + st.completed + "<small>/" + st.countries + "</small></b><span>集齐地区</span></div>" +
          '<div class="stat"><b>' + money(st.spent) + "</b><span>累计花费</span></div>" +
        "</div>" +
      "</div>" +
      '<div class="filters">' +
        ["all", "doing", "done", "todo"].map(function (f) {
          var label = { all: "全部", doing: "收集中", done: "已集齐", todo: "未开始" }[f];
          return '<button class="chip' + (homeFilter === f ? " on" : "") + '" data-filter="' + f + '">' + label + "</button>";
        }).join("") +
      "</div>" +
      '<div class="country-grid">' +
        (filtered.length ? filtered.map(function (x) { return countryCard(x.c, x.i); }).join("")
          : '<div class="empty">这个筛选下没有地区</div>') +
      "</div>" +
      '<button class="btn btn-ghost wide" id="addCountry">' + px("plus") + " 添加自定义地区</button>";

    var el = $("#view-home");
    el.innerHTML = html;

    el.querySelectorAll(".chip[data-filter]").forEach(function (b) {
      b.addEventListener("click", function () { homeFilter = b.getAttribute("data-filter"); renderHome(); });
    });
    var addBtn = el.querySelector("#addCountry");
    if (addBtn) addBtn.addEventListener("click", openAddCountrySheet);
  }

  /* ───────── 地区详情 ───────── */
  function noteCard(c, n, j) {
    var o = state.owned[n.key];
    var cls = o ? "owned" : "locked";
    var lenCls = n.label.length >= 6 ? "v-sm" : (n.label.length >= 5 ? "v-md" : "v-lg");
    var tags = "";
    if (n.mat) tags += "<i>" + esc(n.mat) + "</i>";
    if (n.rare) tags += '<i class="rare">少见</i>';
    var foot;
    if (o) {
      foot = '<span class="nc-rank">' + esc(o.cond || "UNC") + "</span>" +
        (num(o.price) ? '<span class="nc-price">' + money(o.price) + "</span>" : "");
    } else {
      foot = '<span class="nc-rank dim">未收录</span>';
    }
    return '<button class="note-card ' + cls + '" data-key="' + esc(n.key) + '" data-note="' + esc(n.id) + '" style="--art:' + esc(o ? n.color : "#22364a") + '">' +
      '<div class="nc-top"><span class="nc-no">No.' + pad2(j + 1) + "</span><span class=\"nc-tags\">" + tags + "</span></div>" +
      '<div class="nc-art">' + noteArt(n, c, !!o) + '<span class="nc-val ' + lenCls + '">' + esc(n.label) + "</span>" +
        (o ? '<span class="nc-stamp">' + px("check") + "</span>" : "") +
      "</div>" +
      '<div class="nc-foot">' +
        '<span class="nc-name">' + esc(n.label) + " " + esc(c.symbol || "") + (n.issuer ? ' <em>· ' + esc(n.issuer) + "</em>" : "") + "</span>" +
        '<span class="nc-sub">' + foot + "</span>" +
      "</div>" +
      "</button>";
  }

  function renderCountry(id) {
    var st = catalogStats();
    var c = st.cat.filter(function (x) { return x.id === id; })[0];
    var el = $("#view-country");
    if (!c) {
      el.innerHTML = '<div class="empty">没有找到这个地区。<br><a class="link" href="#/">返回图鉴</a></div>';
      return;
    }
    var total = c.notes.length, o = c._owned || 0;
    var pct = total ? Math.round(o / total * 100) : 0;
    var spent = c._spent || 0;
    var symCls = symClass(c);
    var isDone = total > 0 && o === total;
    var html =
      '<div class="page-head">' +
        '<a class="icon-btn" href="#/" aria-label="返回图鉴">' + px("back") + "</a>" +
        '<div class="ph-title">图鉴<small>No.' + pad2(st.cat.indexOf(c) + 1) + " · " + esc(c.en || c.code || "") + "</small></div>" +
        (c.custom ? '<button class="icon-btn danger" id="delCountry" aria-label="删除地区">' + px("trash") + "</button>" : "") +
      "</div>" +
      '<div class="cd-hero" style="--tint:' + esc(c.tint || "#3fbf8a") + '">' +
        '<div class="cd-emb"><span class="cc-sym' + symCls + '">' + esc(c.symbol || "?") + "</span></div>" +
        "<div class=\"cd-info\">" +
          '<div class="cd-name">' + esc(c.name) + "<small>" + esc(c.en || "") + "</small></div>" +
          '<div class="cd-cur">' + esc(c.cur || "货币") + " · " + esc(c.code || "") + " · " + total + " 个面额</div>" +
          (c.note ? '<div class="cd-note">' + esc(c.note) + "</div>" : "") +
        "</div>" +
        (isDone ? '<span class="stamp-done">' + px("star") + " 集齐</span>" : "") +
      "</div>" +
      '<div class="cd-bar" style="--tint:' + esc(c.tint || "#3fbf8a") + '">' +
        '<span class="cd-count">已收录 <b>' + o + "</b> / " + total + "</span>" +
        '<div class="pbar"><i style="width:' + pct + '%"></i></div>' +
        '<span class="cd-spent">' + (spent ? "花费 " + money(spent) : "") + "</span>" +
      "</div>" +
      '<div class="notes-grid">' + c.notes.map(function (n, j) { return noteCard(c, n, j); }).join("") + "</div>" +
      (c.notes.length ? "" : '<div class="empty">这个地区还没有面额，点下面添加。</div>') +
      '<button class="btn btn-ghost wide" id="addNote">' + px("plus") + " 添加面额</button>";

    el.innerHTML = html;

    el.querySelectorAll(".note-card").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openNoteSheet(c.id, btn.getAttribute("data-note"));
      });
    });
    el.querySelector("#addNote").addEventListener("click", function () { openAddNoteSheet(c.id); });
    var del = el.querySelector("#delCountry");
    if (del) del.addEventListener("click", function () {
      if (!confirm("删除地区「" + c.name + "」及其全部面额和收录记录？")) return;
      state.extraCountries = state.extraCountries.filter(function (x) { return x.id !== c.id; });
      delete state.extraNotes[c.id];
      Object.keys(state.owned).forEach(function (k) { if (k.indexOf(c.id + ":") === 0) delete state.owned[k]; });
      state.hidden = state.hidden.filter(function (k) { return k.indexOf(c.id + ":") !== 0; });
      save(); location.hash = "#/";
    });
  }

  /* ───────── 底部弹层 ───────── */
  var sheetOpen = false;
  function openSheet(html, mount) {
    var wrap = $("#sheetWrap");
    $("#sheet").innerHTML = html;
    wrap.hidden = false;
    document.body.classList.add("no-scroll");
    void wrap.offsetWidth;
    wrap.classList.add("open");
    sheetOpen = true;
    var closeBtn = $("#sheet .js-close");
    if (closeBtn) closeBtn.addEventListener("click", closeSheet);
    if (mount) mount();
  }
  function closeSheet() {
    var wrap = $("#sheetWrap");
    if (!sheetOpen) return;
    sheetOpen = false;
    wrap.classList.remove("open");
    document.body.classList.remove("no-scroll");
    setTimeout(function () { if (!sheetOpen) { wrap.hidden = true; $("#sheet").innerHTML = ""; } }, 200);
  }

  /* ── 面额详情 / 编辑 ── */
  function openNoteSheet(countryId, noteId) {
    var c = findCountry(countryId);
    if (!c) return;
    var n = c.notes.filter(function (x) { return x.id === noteId; })[0];
    if (!n) return;
    var key = n.key;
    var o = state.owned[key];
    var j = c.notes.indexOf(n);
    var lenCls = n.label.length >= 6 ? "v-sm" : (n.label.length >= 5 ? "v-md" : "v-lg");
    var presetCountry = window.NOTEDEX_DATA.countries.filter(function (x) { return x.id === c.id; })[0];
    var isPresetNote = !!(presetCountry && presetCountry.notes.some(function (x) { return x.id === noteId; }));

    var condChips = CONDS.map(function (x) {
      return '<button type="button" class="chip' + ((o && (o.cond || "UNC") === x) ? " on" : "") + '" data-cond="' + x + '">' + x + "</button>";
    }).join("");
    var sourceOpts = SOURCES.map(function (x) { return "<option value=\"" + esc(x) + "\">"; }).join("");

    var html =
      '<div class="sheet-head">' +
        '<div class="sh-title">No.' + pad2(j + 1) + ' <span class="sh-sub">' + esc(c.name) + " · " + esc(n.label) + " " + esc(c.symbol || "") + (n.issuer ? " · " + esc(n.issuer) : "") + "</span></div>" +
        '<button class="icon-btn js-close" aria-label="关闭">' + px("close") + "</button>" +
      "</div>" +
      '<div class="nd-detail">' +
        '<div class="nd-art" style="--art:' + esc(o ? n.color : "#22364a") + '">' + noteArt(n, c, !!o) + '<span class="nc-val ' + lenCls + '">' + esc(n.label) + "</span>" + (o ? '<span class="nc-stamp">' + px("check") + "</span>" : "") + "</div>" +
        '<div class="nd-meta">' +
          '<div class="nd-name">' + esc(c.name) + " " + esc(n.label) + " " + esc(c.symbol || "") + "</div>" +
          '<div class="nd-tags">' +
            (n.mat ? "<i>" + esc(n.mat) + "</i>" : "") +
            (n.issuer ? "<i>" + esc(n.issuer) + "</i>" : "") +
            (n.rare ? '<i class="rare">少见</i>' : "") +
            '<i class="live">现行流通</i>' +
          "</div>" +
          '<div class="nd-state' + (o ? "" : " todo") + '" id="ndState">' + (o ? "已收录 · " + esc(o.cond || "UNC") : "尚未收录") + "</div>" +
        "</div>" +
      "</div>" +
      '<button class="btn wide ' + (o ? "btn-ghost" : "btn-gold") + '" id="ndToggle">' + (o ? px("check") + " 已收录 · 点击取出" : px("plus") + " 收进图鉴") + "</button>" +
      '<div class="nd-fields"' + (o ? "" : " hidden") + ">" +
        '<div class="field"><span class="flabel">品相</span><div class="chips" id="condChips">' + condChips + "</div></div>" +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">到手价（¥）</span><input id="fPrice" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="' + esc(o ? (o.price === undefined ? "" : o.price) : "") + '"></label>' +
          '<label class="field"><span class="flabel">到手日期</span><input id="fDate" type="date" value="' + esc(o && o.date ? o.date : today()) + '"></label>' +
        "</div>" +
        '<label class="field"><span class="flabel">入手渠道</span><input id="fSource" list="sourceList" maxlength="30" placeholder="纵原 / 闲鱼 / 淘宝 / 旅行…" value="' + esc(o ? o.source || "" : "") + '"><datalist id="sourceList">' + sourceOpts + "</datalist></label>" +
        '<label class="field"><span class="flabel">备注</span><input id="fMemo" maxlength="80" placeholder="冠字号、价格心得…" value="' + esc(o ? o.memo || "" : "") + '"></label>' +
      "</div>" +
      '<div class="sheet-foot"><button class="btn-text danger" id="ndRemove">' +
        (isPresetNote ? "移除该面额（从图鉴中隐藏）" : "删除自定义面额") +
      "</button></div>";

    openSheet(html, function () {
      var toggle = $("#ndToggle");
      toggle.addEventListener("click", function () {
        if (state.owned[key]) {
          var cur = state.owned[key];
          if ((num(cur.price) || cur.memo || cur.source) && !confirm("取出后会丢掉这张的到手价 / 日期 / 备注，确定？")) return;
          delete state.owned[key];
          save();
        } else {
          state.owned[key] = { date: today(), price: "", cond: "UNC", source: "", memo: "" };
          save();
        }
        openNoteSheet(countryId, noteId);
        route();
      });

      var chips = $("#condChips");
      if (chips) chips.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-cond]");
        if (!b || !state.owned[key]) return;
        state.owned[key].cond = b.getAttribute("data-cond");
        save();
        chips.querySelectorAll(".chip").forEach(function (x) { x.classList.toggle("on", x === b); });
        $("#ndState").textContent = "已收录 · " + state.owned[key].cond;
      });

      function bindField(sel, field, numeric) {
        var input = $(sel);
        if (!input) return;
        var handler = function () {
          if (!state.owned[key]) return;
          state.owned[key][field] = numeric ? (input.value === "" ? "" : num(input.value)) : input.value;
          save();
        };
        input.addEventListener("input", handler);
        input.addEventListener("change", handler);
      }
      bindField("#fPrice", "price", true);
      bindField("#fDate", "date", false);
      bindField("#fSource", "source", false);
      bindField("#fMemo", "memo", false);

      var rm = $("#ndRemove");
      rm.addEventListener("click", function () {
        if (state.owned[key] && !confirm("移除这张面额的同时会删掉收录记录，确定？")) return;
        delete state.owned[key];
        if (isPresetNote) {
          if (state.hidden.indexOf(key) < 0) state.hidden.push(key);
        } else {
          state.extraNotes[c.id] = (state.extraNotes[c.id] || []).filter(function (x) { return x.id !== noteId; });
        }
        save(); closeSheet(); route(); toast("已移除");
      });
    });
  }

  /* ── 添加自定义面额 ── */
  function swatchRow(selected) {
    return SWATCHES.map(function (col, i) {
      return '<button type="button" class="swatch' + ((selected ? selected === col : i === 0) ? " on" : "") + '" data-color="' + col + '" style="background:' + col + '" aria-label="配色"></button>';
    }).join("");
  }
  function bindSwatches(scope) {
    scope.querySelectorAll(".swatch").forEach(function (b) {
      b.addEventListener("click", function () {
        scope.querySelectorAll(".swatch").forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    });
  }

  function openAddNoteSheet(countryId) {
    var c = findCountry(countryId);
    if (!c) return;
    var html =
      '<div class="sheet-head"><div class="sh-title">添加面额 <span class="sh-sub">' + esc(c.name) + "</span></div>" +
      '<button class="icon-btn js-close" aria-label="关闭">' + px("close") + "</button></div>" +
      '<div class="form">' +
        '<label class="field"><span class="flabel">面额（如 500,000 或 50 元）</span><input id="aLabel" maxlength="20" placeholder="500,000" autocomplete="off"></label>' +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">排序数值（可空）</span><input id="aValue" type="number" inputmode="decimal" placeholder="自动从面额读取"></label>' +
          '<label class="field"><span class="flabel">材质</span><select id="aMat"><option value="">不标</option><option>纸</option><option>聚合物</option></select></label>' +
        "</div>" +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">发行方 / 版别（可空）</span><input id="aIssuer" maxlength="20" placeholder="如 汇丰"></label>' +
          '<label class="field check-field"><span class="flabel">标记</span><span class="check-line"><input id="aRare" type="checkbox"> 少见面额</span></label>' +
        "</div>" +
        '<div class="field"><span class="flabel">卡片配色</span><div class="swatches" id="aSwatches">' + swatchRow() + "</div></div>" +
        '<button class="btn btn-gold wide" id="aSave">' + px("plus") + " 添加</button>" +
      "</div>";
    openSheet(html, function () {
      bindSwatches($("#sheet"));
      $("#aSave").addEventListener("click", function () {
        var label = $("#aLabel").value.trim();
        if (!label) { toast("请填写面额"); $("#aLabel").focus(); return; }
        var digits = label.replace(/[^\d.]/g, "");
        var value = num($("#aValue").value) || num(digits);
        var on = document.querySelector("#aSwatches .swatch.on");
        var note = {
          id: "x" + Date.now().toString(36) + Math.floor(Math.random() * 99),
          value: value,
          label: label,
          mat: $("#aMat").value || "",
          issuer: $("#aIssuer").value.trim() || "",
          rare: $("#aRare").checked,
          color: on ? on.getAttribute("data-color") : SWATCHES[0]
        };
        if (!state.extraNotes[countryId]) state.extraNotes[countryId] = [];
        state.extraNotes[countryId].push(note);
        // 按面额数值排序插入不必要：catalog 里预设在前、自定义在后；这里保证自定义按数值排
        state.extraNotes[countryId].sort(function (a, b) { return num(a.value) - num(b.value); });
        save(); closeSheet(); route(); toast("已添加面额");
      });
    });
  }

  /* ── 添加自定义地区 ── */
  function openAddCountrySheet() {
    var html =
      '<div class="sheet-head"><div class="sh-title">添加自定义地区</div>' +
      '<button class="icon-btn js-close" aria-label="关闭">' + px("close") + "</button></div>" +
      '<div class="form">' +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">国家 / 地区名</span><input id="cName" maxlength="16" placeholder="如 日本" autocomplete="off"></label>' +
          '<label class="field"><span class="flabel">英文名（可空）</span><input id="cEn" maxlength="24" placeholder="JAPAN"></label>' +
        "</div>" +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">货币名称</span><input id="cCur" maxlength="16" placeholder="日元"></label>' +
          '<label class="field"><span class="flabel">货币代码</span><input id="cCode" maxlength="6" placeholder="JPY"></label>' +
        "</div>" +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">符号</span><input id="cSym" maxlength="5" placeholder="¥"></label>' +
          '<label class="field"><span class="flabel">主题色</span><div class="swatches" id="cSwatches">' + swatchRow() + "</div></label>" +
        "</div>" +
        '<button class="btn btn-gold wide" id="cSave">' + px("plus") + " 创建并去添加面额</button>" +
      "</div>";
    openSheet(html, function () {
      bindSwatches($("#sheet"));
      $("#cSave").addEventListener("click", function () {
        var name = $("#cName").value.trim();
        if (!name) { toast("请填写地区名"); $("#cName").focus(); return; }
        var on = document.querySelector("#cSwatches .swatch.on");
        var id = "X" + Date.now().toString(36).toUpperCase();
        var country = {
          id: id,
          name: name,
          en: $("#cEn").value.trim().toUpperCase(),
          cur: $("#cCur").value.trim() || "货币",
          code: $("#cCode").value.trim().toUpperCase() || "XXX",
          symbol: $("#cSym").value.trim() || "¤",
          tint: on ? on.getAttribute("data-color") : SWATCHES[0],
          note: "",
          notes: []
        };
        state.extraCountries.push(country);
        save(); closeSheet(); location.hash = "#/c/" + encodeURIComponent(id); toast("已创建，继续添加面额吧");
      });
    });
  }

  /* ───────── 统计 ───────── */
  function renderStats() {
    var st = catalogStats();
    var pct = st.total ? Math.round(st.owned / st.total * 100) : 0;
    var avg = st.owned ? st.spent / st.owned : 0;

    var recent = [];
    Object.keys(state.owned).forEach(function (key) {
      var parts = key.split(":");
      var c = st.cat.filter(function (x) { return x.id === parts[0]; })[0];
      if (!c) return;
      var n = c.notes.filter(function (x) { return x.id === parts.slice(1).join(":"); })[0];
      if (!n) return;
      var o = state.owned[key];
      recent.push({ c: c, n: n, o: o });
    });
    recent.sort(function (a, b) { return String(b.o.date || "").localeCompare(String(a.o.date || "")) || (b.o.date ? 0 : 1); });

    var progressRows = st.cat.slice().sort(function (a, b) {
      var pa = a.notes.length ? a._owned / a.notes.length : 0;
      var pb = b.notes.length ? b._owned / b.notes.length : 0;
      return pb - pa;
    }).map(function (c) {
      var t = c.notes.length, o = c._owned || 0, p = t ? Math.round(o / t * 100) : 0;
      return '<a class="pr-row" href="#/c/' + encodeURIComponent(c.id) + '" style="--tint:' + esc(c.tint) + '">' +
        '<span class="pr-name">' + esc(c.name) + "</span>" +
        '<span class="pbar grow"><i style="width:' + p + '%"></i></span>' +
        '<span class="pr-count">' + o + "/" + t + "</span>" +
        '<span class="pr-spent">' + (c._spent ? money(c._spent) : "") + "</span></a>";
    }).join("");

    var recentRows = recent.slice(0, 12).map(function (x) {
      return '<button class="rc-row" data-key="' + esc(x.n.key) + '" style="--tint:' + esc(x.c.tint) + '">' +
        '<i class="rc-dot"></i>' +
        '<span class="rc-name">' + esc(x.c.name) + " " + esc(x.n.label) + " " + esc(x.c.symbol) + (x.n.issuer ? " · " + esc(x.n.issuer) : "") + "</span>" +
        '<span class="rc-meta">' + esc(x.o.date || "—") + (num(x.o.price) ? " · " + money(x.o.price) : "") + "</span>" +
        "</button>";
    }).join("");

    var html =
      '<div class="hero">' +
        '<div class="hero-title"><span class="cursor">▶</span> 收藏统计</div>' +
        '<div class="big-progress">' +
          '<div class="bp-num">' + pct + "<small>%</small></div>" +
          '<div class="pbar big"><i style="width:' + pct + '%"></i></div>' +
          '<div class="bp-sub">已收录 ' + st.owned + " / " + st.total + " 张 · 集齐 " + st.completed + " / " + st.countries + " 个地区</div>" +
        "</div>" +
        '<div class="stat-row">' +
          '<div class="stat"><b>' + money(st.spent) + "</b><span>累计花费</span></div>" +
          '<div class="stat"><b>' + money(avg) + "</b><span>平均每张</span></div>" +
          '<div class="stat"><b>' + st.completed + "</b><span>集齐地区</span></div>" +
          '<div class="stat"><b>' + Math.max(0, st.total - st.owned) + "</b><span>还缺面额</span></div>" +
        "</div>" +
      "</div>" +
      '<div class="panel"><h2>最近入手</h2>' + (recentRows || '<div class="empty small">还没有收录记录。去图鉴里点一张钞收进来吧。</div>') + "</div>" +
      '<div class="panel"><h2>地区进度 <small>按完成度排序</small></h2>' + progressRows + "</div>";

    var el = $("#view-stats");
    el.innerHTML = html;
    el.querySelectorAll(".rc-row").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-key");
        var i = key.indexOf(":");
        var cid = key.slice(0, i);
        location.hash = "#/c/" + encodeURIComponent(cid);
        setTimeout(function () { openNoteSheet(cid, key.slice(i + 1)); }, 60);
      });
    });
  }

  /* ───────── 设置 & 云同步 ───────── */
  function uidFromPassword(pw) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(APP_SALT + pw)); }
  function hex(buf) { return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
  function fmtTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return d.getMonth() + 1 + "/" + d.getDate() + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function renderSettings() {
    var logged = !!sync.uid;
    var syncHtml;
    if (!SYNC_API) {
      syncHtml = '<p class="hint">尚未配置同步服务地址。部署 <code>worker/</code> 后，把地址填到 <code>assets/app.js</code> 顶部的 <code>SYNC_API</code>。</p>';
    } else if (!logged) {
      syncHtml =
        '<p class="hint">输入一个空间密码即可在任意设备上同步同一份收藏。密码只在本机用来算出空间 ID，不会上传；<b>忘了找不回</b>。</p>' +
        '<div class="sync-form"><input id="syncPw" type="password" autocomplete="new-password" placeholder="空间密码（至少 4 位）" maxlength="64">' +
        '<button class="btn btn-gold" id="syncGo">连接云端</button></div>' +
        '<p class="hint tiny">不需要云同步也完全可以离线用，数据只存在这台设备上。</p>';
    } else {
      syncHtml =
        '<div class="sync-status"><i class="led ' + (dirty ? "warn" : "ok") + '"></i>' +
        "<div><b>" + (dirty ? "有待同步的改动" : "已连接云同步") + "</b><small>空间 " + esc(sync.uid.slice(0, 8)) + "… · 上次同步 " + fmtTime(sync.last) + "</small></div></div>" +
        '<div class="btn-row"><button class="btn btn-ghost" id="syncNow">立即同步</button><button class="btn btn-ghost danger" id="syncOff">断开连接</button></div>' +
        '<p class="hint tiny">换设备时输入同一个密码即可恢复。断开后本机数据保留。</p>';
    }

    var html =
      '<div class="hero compact"><div class="hero-title"><span class="cursor">▶</span> 设置</div></div>' +

      '<div class="panel"><h2>云同步</h2>' + syncHtml + "</div>" +

      '<div class="panel"><h2>数据备份</h2>' +
        '<div class="btn-row">' +
          '<button class="btn btn-ghost" id="expBtn">导出 JSON</button>' +
          '<button class="btn btn-ghost" id="impBtn">导入 JSON</button>' +
        "</div>" +
        '<input type="file" id="impFile" accept="application/json,.json" hidden>' +
        '<p class="hint tiny">数据只保存在这台设备的浏览器里，换设备 / 清缓存前记得导出备份。</p>' +
        '<div class="btn-row"><button class="btn-text danger" id="clearBtn">清空本机数据</button></div>' +
      "</div>" +

      '<div class="panel about"><h2>关于图鉴</h2>' +
        '<ul class="about-list">' +
          "<li><b>收录范围</b>：各国家和地区当前流通的纸币面额，按国家集齐，只按面额算（不区分年份、签名版别）。</li>" +
          "<li><b>不计入</b>：纪念钞、已停止流通的旧版、硬币与辅币。</li>" +
          "<li><b>少见面额</b>：标有「少见」的面额仍计入全套，但会单独提示（如老挝 500 基普、台湾 200 / 2,000 元）。</li>" +
          "<li><b>卡片插画</b>：为像素风格示意图，不是真实纸币照片；配色仅近似该面额主色。</li>" +
          "<li><b>数据说明</b>：内置面额表为离线整理，仅供参考；发行机构调整面额时，可在地区页自行添加 / 移除面额。</li>" +
        "</ul>" +
        '<p class="hint tiny">NoteDex · 开源像素风纸币收藏图鉴 · MIT License</p>' +
      "</div>";

    var el = $("#view-settings");
    el.innerHTML = html;

    var go = el.querySelector("#syncGo");
    if (go) go.addEventListener("click", function () {
      var pw = el.querySelector("#syncPw").value;
      connectSync(pw);
    });
    var pwInput = el.querySelector("#syncPw");
    if (pwInput) pwInput.addEventListener("keydown", function (e) { if (e.key === "Enter") connectSync(pwInput.value); });
    var now = el.querySelector("#syncNow");
    if (now) now.addEventListener("click", function () { syncNow({}); });
    var off = el.querySelector("#syncOff");
    if (off) off.addEventListener("click", function () {
      if (!confirm("断开云同步？本机数据会保留，重新连接需再输入同一个密码。")) return;
      sync.uid = ""; saveSync(); updateLed(); renderSettings(); toast("已断开云同步");
    });

    el.querySelector("#expBtn").addEventListener("click", exportJSON);
    el.querySelector("#impBtn").addEventListener("click", function () { el.querySelector("#impFile").click(); });
    el.querySelector("#impFile").addEventListener("change", importJSON);
    el.querySelector("#clearBtn").addEventListener("click", function () {
      if (!confirm("清空这台设备上的全部收藏记录（云端不受影响）？")) return;
      state = newState();
      try { localStorage.removeItem(LS_STATE); } catch (e) {}
      dirty = false; updateLed(); route(); toast("已清空本机数据");
    });
  }

  async function connectSync(pw) {
    pw = String(pw || "");
    if (pw.length < 4) { toast("密码至少 4 位"); return; }
    if (!window.crypto || !crypto.subtle) { toast("需要通过 https 或 localhost 打开才能连接云端"); return; }
    var uid = hex(await uidFromPassword(pw)).slice(0, 40);
    sync.uid = uid; saveSync();
    updateLed();
    await syncNow({ silent: false, onLogin: true });
    route();
  }

  function setLed(kind, text) {
    var dot = $("#syncLedDot"), t = $("#syncLedTxt");
    if (!dot) return;
    dot.className = "led " + kind;
    t.textContent = text;
  }
  function updateLed() {
    if (!sync.uid || !SYNC_API) { setLed("off", "本地"); return; }
    if (pushing) { setLed("sync", "同步中"); return; }
    if (dirty) { setLed("warn", "待同步"); return; }
    setLed("ok", "已同步");
  }

  var pushTimer = null;
  function queuePush() {
    if (!sync.uid || !SYNC_API) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      if (navigator.onLine === false) { updateLed(); return; }
      syncNow({ silent: true });
    }, 1200);
  }

  async function syncNow(opts) {
    opts = opts || {};
    if (!sync.uid || !SYNC_API) { if (!opts.silent) toast("未连接云同步"); return false; }
    if (pushing) return false;
    if (navigator.onLine === false) { dirty = true; updateLed(); if (!opts.silent) toast("当前离线，联网后会自动同步"); return false; }
    var base = SYNC_API.replace(/\/+$/, "");
    pushing = true; updateLed();
    try {
      var res = await fetch(base + "/api/state", { headers: { "X-User": sync.uid }, cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var remote = {};
      try { remote = await res.json(); } catch (e) { remote = {}; }
      if (remote && remote.v && num(remote.updatedAt) > num(state.updatedAt)) {
        state = normalizeState(remote);
        try { localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) {}
        dirty = false;
        sync.last = Date.now(); saveSync();
        route();
        if (!opts.silent) toast("已从云端同步 ✓");
      } else {
        var put = await fetch(base + "/api/state", {
          method: "POST",
          headers: { "X-User": sync.uid, "Content-Type": "application/json" },
          body: JSON.stringify(state)
        });
        if (!put.ok) throw new Error("HTTP " + put.status);
        dirty = false;
        sync.last = Date.now(); saveSync();
        if (!opts.silent) toast("已同步到云端 ✓");
        else if (opts.onLogin) toast("已连接并同步 ✓");
      }
      return true;
    } catch (e) {
      dirty = true;
      if (!opts.silent) toast("同步失败：" + (e && e.message ? e.message : "网络错误"));
      if (opts.onLogin && !sync.last) { /* 保留连接，等待下次重试 */ }
      return false;
    } finally {
      pushing = false; updateLed();
    }
  }

  /* ───────── 导入导出 ───────── */
  function exportJSON() {
    var data = JSON.stringify(state, null, 2);
    var blob = new Blob([data], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "notedex-backup-" + today() + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("已导出备份");
  }
  function importJSON(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(String(reader.result));
        if (!raw || typeof raw !== "object" || typeof raw.owned !== "object") throw new Error("格式不对");
        if (!confirm("导入会覆盖当前的全部收藏记录，确定？")) return;
        state = normalizeState(raw);
        save();
        route();
        toast("已导入备份");
      } catch (e) {
        toast("导入失败：文件不是有效的 NoteDex 备份");
      } finally {
        ev.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  /* ───────── 启动 ───────── */
  function boot() {
    var mark = $("#brandMark");
    if (mark) mark.innerHTML = px("logo");
    document.querySelectorAll(".tb-ico").forEach(function (el) {
      el.innerHTML = px(el.getAttribute("data-ico"));
    });

    window.addEventListener("hashchange", function () { closeSheet(); route(); });
    $("#sheetBackdrop").addEventListener("click", closeSheet);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
    window.addEventListener("online", function () { updateLed(); if (sync.uid) syncNow({ silent: true }); });
    window.addEventListener("offline", function () { updateLed(); });

    route();
    updateLed();
    if (sync.uid && SYNC_API) syncNow({ silent: true });

    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {});
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
