/*
 * NoteDex · 世界纸币图鉴（动漫卡册风）
 * 纯静态、零依赖；本地优先（localStorage + IndexedDB 存照片），可选 Cloudflare Worker 云同步。
 */
(function () {
  "use strict";

  /* ───────── 配置 ───────── */
  var SYNC_API = "https://notedex-api.saobi203086.workers.dev";
  var LS_STATE = "notedex-state-v1";
  var LS_SYNC = "notedex-sync-v1";
  var APP_SALT = "notedex:v2:";
  var PHOTO_URL_MAX = 200000;     // 图片链接最大长度，防止 data: URL 撑爆 localStorage / 512KB 云同步上限
  var SYNC_PW_MIN = 8;            // 新建云同步空间的最小密码长度（已有连接不受影响）
  var CONDS = ["UNC", "AUNC", "XF", "VF", "F"];
  var COND_DESC = { UNC: "未流通：全新、无折痕", AUNC: "近未流通：仅极轻微痕迹", XF: "极美：轻微流通痕迹，图案清晰", VF: "优美：中等流通痕迹，细节仍清楚", F: "美品：明显流通痕迹" };
  var COND_LEGEND = "品相等级：UNC 未流通（全新） · AUNC 近未流通 · XF 极美 · VF 优美 · F 美品";
  var SOURCES = ["纵原邮币卡市场", "闲鱼", "淘宝", "微拍堂", "旅行", "朋友赠送", "其他"];
  var SWATCHES = ["#ff7a6b", "#ffb03b", "#3ddc97", "#5ab8ff", "#9b7bff", "#ff6fa5", "#2fb8c4", "#f2c14e"];
  var CONT_EMOJI = { AS: "🌏", EU: "🏰", AF: "🦁", NA: "🗽", SA: "🌎", OC: "🏝️" };
  var PHOTO_W = 640, PHOTO_H = 320, PHOTO_BG = "#f4f1ea";
  // 这些常量被 normalizeState 使用，必须放在 loadState() 之前初始化
  var ID_RE = /^[A-Za-z0-9._-]{1,64}$/;
  var COUNTRY_ID_RE = /^[A-Za-z0-9._-]{1,32}$/;
  var CONT_IDS = ["AS", "EU", "AF", "NA", "SA", "OC"];

  /* ───────── 小工具 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // 只接受 #rgb / #rrggbb / #rrggbbaa，防止导入的备份文件往 style 里注入任意 CSS
  function safeColor(v, fallback) {
    return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(v || "")) ? String(v) : fallback;
  }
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
  function pad3(n) { return String(n).padStart(3, "0"); }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h || 1;
  }
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function fmtTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return d.getMonth() + 1 + "/" + d.getDate() + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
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
  var pushing = false, dirty = false, syncConflict = false;
  var homeCont = "all", homeStatus = "all", homeQuery = "";
  var countryFilter = "all";
  var currentView = "home", currentCountryId = null;

  function newState() {
    return { v: 1, updatedAt: 0, owned: {}, hidden: [], extraNotes: {}, extraCountries: [], want: {} };
  }
  function cleanStr(v, max) {
    if (typeof v === "number") v = String(v);
    return typeof v === "string" ? v.slice(0, max) : "";
  }
  function cleanPrice(v) {
    if (typeof v === "number") return isFinite(v) ? v : "";
    return typeof v === "string" && v.length <= 20 ? v : "";
  }
  function cleanPhotoUrl(v) {
    if (typeof v !== "string" || v.length > PHOTO_URL_MAX) return "";
    return /^(https?:\/\/|data:image\/)/i.test(v) ? v : "";
  }
  function validKey(k) {
    if (typeof k !== "string") return false;
    var i = k.indexOf(":");
    return i > 0 && i === k.lastIndexOf(":") && COUNTRY_ID_RE.test(k.slice(0, i)) && ID_RE.test(k.slice(i + 1));
  }
  function cleanCopy(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    return {
      cond: CONDS.indexOf(raw.cond) >= 0 ? raw.cond : "UNC",
      price: cleanPrice(raw.price),
      date: cleanStr(raw.date, 10),
      source: cleanStr(raw.source, 30),
      memo: cleanStr(raw.memo, 80)
    };
  }
  function cleanOwned(raw) {
    var o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    var out = {
      date: cleanStr(o.date, 10),
      price: cleanPrice(o.price),
      cond: CONDS.indexOf(o.cond) >= 0 ? o.cond : "UNC",
      source: cleanStr(o.source, 30),
      memo: cleanStr(o.memo, 80)
    };
    var url = cleanPhotoUrl(o.photoUrl);
    if (url) out.photoUrl = url;
    if (Array.isArray(o.extras) && o.extras.length) {
      var extras = [];
      for (var i = 0; i < o.extras.length && extras.length < 50; i++) {
        var c = cleanCopy(o.extras[i]);
        if (c) extras.push(c);
      }
      if (extras.length) out.extras = extras;
    }
    if (out.extras && out.extras.length && o.coverManual) out.coverManual = true;
    return out;
  }
  function condRank(c) {
    var i = CONDS.indexOf(c);
    return i < 0 ? CONDS.length : i;
  }
  // 默认让更好品相的副本当封面；手动指定过封面（coverManual）后不再自动替换
  function autoCover(o) {
    if (!o || !o.extras || !o.extras.length || o.coverManual) return false;
    var best = -1, rank = condRank(o.cond);
    for (var i = 0; i < o.extras.length; i++) {
      var r = condRank(o.extras[i].cond);
      if (r < rank) { rank = r; best = i; }
    }
    if (best < 0) return false;
    var chosen = o.extras[best];
    var old = { cond: o.cond, price: o.price, date: o.date, source: o.source, memo: o.memo };
    o.cond = chosen.cond;
    o.price = chosen.price;
    o.date = chosen.date;
    o.source = chosen.source;
    o.memo = chosen.memo;
    o.extras[best] = old;
    return true;
  }
  function cleanNote(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    var id = typeof raw.id === "string" ? raw.id : "";
    if (!ID_RE.test(id)) return null;
    var value = num(raw.value);
    var out = {
      id: id,
      value: value,
      label: cleanStr(raw.label, 40) || (value ? String(value) : id),
      mat: cleanStr(raw.mat, 10),
      issuer: cleanStr(raw.issuer, 30),
      rare: !!raw.rare,
      color: safeColor(raw.color, "#6f8fa8")
    };
    if (typeof raw.img === "string" &&
        ((raw.img.length <= 200 && /^(assets\/|https?:\/\/)/i.test(raw.img)) ||
         (raw.img.length <= PHOTO_URL_MAX && /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(raw.img)))) out.img = raw.img;
    ["legacy", "era", "ver"].forEach(function (k) { var v = cleanStr(raw[k], 30); if (v) out[k] = v; });
    if (raw.vset) out.vset = true;
    return out;
  }
  function normalizeState(raw) {
    var s = newState();
    if (!raw || typeof raw !== "object") return s;
    s.v = 1;
    s.updatedAt = num(raw.updatedAt);
    var k, i;
    if (raw.owned && typeof raw.owned === "object" && !Array.isArray(raw.owned)) {
      var ownedKeys = Object.keys(raw.owned);
      for (i = 0; i < ownedKeys.length && i < 20000; i++) {
        k = ownedKeys[i];
        if (validKey(k)) { s.owned[k] = cleanOwned(raw.owned[k]); autoCover(s.owned[k]); }
      }
    }
    if (Array.isArray(raw.hidden)) s.hidden = raw.hidden.filter(function (x) { return typeof x === "string" && x.length <= 120; }).slice(0, 5000);
    if (raw.extraNotes && typeof raw.extraNotes === "object" && !Array.isArray(raw.extraNotes)) {
      Object.keys(raw.extraNotes).slice(0, 300).forEach(function (cid) {
        if (!COUNTRY_ID_RE.test(cid) || cid === "__proto__" || cid === "constructor" || cid === "prototype") return;
        if (!Array.isArray(raw.extraNotes[cid])) return;
        var list = [];
        raw.extraNotes[cid].slice(0, 500).forEach(function (x) { var note = cleanNote(x); if (note) list.push(note); });
        if (list.length) s.extraNotes[cid] = list;
      });
    }
    if (Array.isArray(raw.extraCountries)) {
      var seenIds = Object.create(null);
      raw.extraCountries.slice(0, 200).forEach(function (c) {
        if (!c || typeof c !== "object" || Array.isArray(c)) return;
        var cid = typeof c.id === "string" ? c.id : "";
        if (!COUNTRY_ID_RE.test(cid) || seenIds[cid] || cid === "__proto__" || cid === "constructor" || cid === "prototype") return;
        seenIds[cid] = true;
        var country = {
          id: cid,
          name: cleanStr(c.name, 50) || cid,
          en: cleanStr(c.en, 80),
          continent: CONT_IDS.indexOf(c.continent) >= 0 ? c.continent : "AS",
          flag: cleanStr(c.flag, 8) || "🏳️",
          cur: cleanStr(c.cur, 40),
          code: cleanStr(c.code, 10),
          symbol: cleanStr(c.symbol, 8) || "¤",
          tint: safeColor(c.tint, "#5ab8ff"),
          note: cleanStr(c.note, 300),
          notes: []
        };
        if (typeof c.flagImg === "string" && c.flagImg.length <= 200 && /^(assets\/|https?:\/\/)/i.test(c.flagImg)) country.flagImg = c.flagImg;
        if (Array.isArray(c.notes)) {
          c.notes.slice(0, 500).forEach(function (x) { var note = cleanNote(x); if (note) country.notes.push(note); });
        }
        s.extraCountries.push(country);
      });
    }
    if (raw.want && typeof raw.want === "object" && !Array.isArray(raw.want)) {
      Object.keys(raw.want).slice(0, 20000).forEach(function (key) {
        if (raw.want[key] && validKey(key)) s.want[key] = true;
      });
    }
    return s;
  }
  function loadState() {
    try { return normalizeState(JSON.parse(localStorage.getItem(LS_STATE) || "null")); }
    catch (e) { return newState(); }
  }
  function loadSync() {
    try {
      var o = JSON.parse(localStorage.getItem(LS_SYNC) || "null") || {};
      return {
        uid: typeof o.uid === "string" ? o.uid : "",
        token: typeof o.token === "string" ? o.token : "",
        rev: Number.isSafeInteger(o.rev) && o.rev >= 0 ? o.rev : null,
        syncedAt: Number.isFinite(o.syncedAt) ? o.syncedAt : null,
        last: Number.isFinite(o.last) ? o.last : 0
      };
    } catch (e) { return { uid: "", token: "", rev: null, syncedAt: null, last: 0 }; }
  }
  function connected() { return /^[a-f0-9]{64}$/.test(sync.uid) && /^[a-f0-9]{64}$/.test(sync.token); }
  function saveSync() { try { localStorage.setItem(LS_SYNC, JSON.stringify(sync)); } catch (e) { storageFailed(e); } }
  var lastStorageWarn = 0;
  function storageFailed(e) {
    // 不能静默失败：用户在界面上以为保存成功，但刷新后数据就没了
    if (Date.now() - lastStorageWarn > 30000) {
      lastStorageWarn = Date.now();
      if (typeof toast === "function") toast("保存失败：浏览器存储不可用或已满，请尽快导出备份");
    }
    if (window.console && console.warn) console.warn("NoteDex 保存失败", e);
  }
  function save(opts) {
    opts = opts || {};
    state.updatedAt = Date.now();
    invalidateStats();
    try { localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) { storageFailed(e); }
    if (!opts.noSync) { dirty = true; queuePush(); }
    updateLed();
  }

  /* ───────── 照片：本机 IndexedDB ───────── */
  var localPhotos = new Set();       // 有本机照片的 note key
  var photoURLs = new Map();         // key -> objectURL
  var idbPromise = null;

  function idb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error("no idb")); return; }
      var r = indexedDB.open("notedex-photos", 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains("photos")) r.result.createObjectStore("photos"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error("idb")); };
    });
    return idbPromise;
  }
  function photoGet(key) {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var req = db.transaction("photos", "readonly").objectStore("photos").get(key);
        req.onsuccess = function () { res(req.result || null); };
        req.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function photoPut(key, blob) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction("photos", "readwrite");
        tx.objectStore("photos").put(blob, key);
        tx.oncomplete = function () { res(true); };
        tx.onerror = function () { rej(tx.error || new Error("idb")); };
      });
    });
  }
  function photoDel(key) {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction("photos", "readwrite");
        tx.objectStore("photos").delete(key);
        tx.oncomplete = function () { res(true); };
        tx.onerror = function () { res(false); };
      });
    }).catch(function () { return false; });
  }
  function photoClearAll() {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction("photos", "readwrite");
        tx.objectStore("photos").clear();
        tx.oncomplete = function () { res(true); };
        tx.onerror = function () { res(false); };
      });
    }).catch(function () { return false; });
  }
  function loadLocalPhotoKeys() {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var req = db.transaction("photos", "readonly").objectStore("photos").getAllKeys();
        req.onsuccess = function () { (req.result || []).forEach(function (k) { localPhotos.add(k); }); res(); };
        req.onerror = function () { res(); };
      });
    }).catch(function () {});
  }
  function hydratePhotos(root) {
    $all("img[data-lpk]", root || document).forEach(function (img) {
      var key = img.getAttribute("data-lpk");
      if (!key) return;
      var ready = photoURLs.get(key);
      if (ready) { img.src = ready; return; }
      photoGet(key).then(function (blob) {
        if (!blob) return;
        var url = URL.createObjectURL(blob);
        photoURLs.set(key, url);
        $all("img[data-lpk]").forEach(function (im) { if (im.getAttribute("data-lpk") === key) im.src = url; });
      });
    });
  }
  // 把用户选的图统一成 640x320 的横版（等比缩进暖白画布），返回 JPEG Blob
  function normalizePhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement("canvas");
          c.width = PHOTO_W; c.height = PHOTO_H;
          var ctx = c.getContext("2d");
          ctx.fillStyle = PHOTO_BG; ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
          var pad = 20;
          var s = Math.min((PHOTO_W - pad * 2) / img.width, (PHOTO_H - pad * 2) / img.height);
          var w = Math.round(img.width * s), h = Math.round(img.height * s);
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, Math.round((PHOTO_W - w) / 2), Math.round((PHOTO_H - h) / 2), w, h);
          URL.revokeObjectURL(url);
          c.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error("canvas")); }, "image/jpeg", 0.86);
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("img")); };
      img.src = url;
    });
  }

  /* ───────── 图鉴目录 ───────── */
  function dataContinents() {
    return (window.NOTEDEX_DATA && window.NOTEDEX_DATA.continents) || [{ id: "AS", name: "亚洲", en: "ASIA" }];
  }
  function continentName(id) {
    var found = dataContinents().filter(function (c) { return c.id === id; })[0];
    return found ? found.name : "其他";
  }
  function flagHtml(c, cls) {
    if (c && c.flagImg) return '<img class="' + cls + ' flag-img" src="' + esc(c.flagImg) + '" alt="" loading="lazy">';
    return '<span class="' + cls + '">' + esc((c && c.flag) || "🏳️") + "</span>";
  }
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
        if (used[key] || hidden[key]) return;
        used[key] = true;
        notes.push(Object.assign({}, n, { key: key, color: safeColor(n.color, "#6f8fa8") }));
      });
      out.push(Object.assign({ continent: "AS", flag: "🏳️" }, c, { tint: safeColor(c.tint, "#5ab8ff"), notes: notes, custom: extraC.indexOf(c) >= 0 }));
    });
    return out;
  }
  var statsCache = null;
  function invalidateStats() { statsCache = null; }
  function catalogStats() {
    if (statsCache) return statsCache;
    var cat = catalog();
    var total = 0, owned = 0, copies = 0, completed = 0, spent = 0;
    var byCont = {};
    dataContinents().forEach(function (ct) { byCont[ct.id] = { countries: 0, total: 0, owned: 0, completed: 0 }; });
    cat.forEach(function (c, ci) {
      c._idx = ci;
      var o = 0, s = 0, req = 0, dups = 0;
      var vers = {}, order = [];
      c.notes.forEach(function (n) {
        var ow = state.owned[n.key];
        if (ow) {
          var ex = (ow.extras && ow.extras.length) ? ow.extras : [];
          s += num(ow.price) + ex.reduce(function (a, x) { return a + num(x.price); }, 0);
          copies += 1 + ex.length;
          dups += ex.length;
        }
        req++; // 往期版别按「特殊面额」计入总张数
        total++;
        if (ow) { owned++; o++; }
        // 版本分组：现行版（PH 分纸钞/塑料钞）与标了 vset 的往期版本；任一版集齐该地区即算集齐
        var vk = null, vlabel = "";
        if (!n.legacy) { vk = "C:" + (n.ver || ""); vlabel = n.ver || "现行"; }
        else if (n.vset) { vk = "L:" + n.legacy; vlabel = n.legacy; }
        if (vk) {
          if (!vers[vk]) { vers[vk] = { label: vlabel, total: 0, owned: 0, done: false }; order.push(vk); }
          vers[vk].total++;
          if (ow) vers[vk].owned++;
        }
      });
      var done = false;
      order.forEach(function (vk) { var v = vers[vk]; v.done = v.total > 0 && v.owned === v.total; if (v.done) done = true; });
      spent += s;
      c._owned = o; c._spent = s; c._req = req; c._dups = dups;
      c._vers = order.map(function (vk) { return vers[vk]; });
      c._done = done;
      if (done) completed++;
      var bc = byCont[c.continent] || (byCont[c.continent] = { countries: 0, total: 0, owned: 0, completed: 0 });
      bc.countries++; bc.total += req; bc.owned += o;
      if (done) bc.completed++;
    });
    var wantCount = 0;
    Object.keys(state.want || {}).forEach(function (k) {
      if (state.want[k] && !state.owned[k]) wantCount++;
    });
    var index = {};
    cat.forEach(function (c) { c.notes.forEach(function (n) { index[n.key] = { c: c, n: n }; }); });
    statsCache = { cat: cat, index: index, total: total, owned: owned, copies: copies, completed: completed, countries: cat.length, spent: spent, byCont: byCont, want: wantCount };
    return statsCache;
  }
  function findNote(key, index) {
    if (index && index[key]) return index[key];
    var i = key.indexOf(":");
    if (i < 0) return null;
    var cid = key.slice(0, i), nid = key.slice(i + 1);
    var c = catalog().filter(function (x) { return x.id === cid; })[0];
    if (!c) return null;
    var n = c.notes.filter(function (x) { return x.id === nid; })[0];
    return n ? { c: c, n: n } : null;
  }

  /* ───────── 卡片插画 / 照片 ───────── */
  function hasPhoto(n, o) {
    if (o) {
      if (localPhotos.has(n.key)) return true;
      if (o.photoUrl) return true;
    }
    return !!n.img; // 内置照片：未收录也显示
  }
  function illustrationHtml(c, n) {
    var r = rng(hashStr(n.key || n.id || "note"));
    var col = n.color || "#6f8fa8";
    var deco = "";
    for (var i = 0; i < 5; i++) {
      var x = Math.round(22 + r() * 276), y = Math.round(14 + r() * 132), rad = Math.round(8 + r() * 24);
      deco += '<circle cx="' + x + '" cy="' + y + '" r="' + rad + '" fill="rgba(255,255,255,' + (0.07 + r() * 0.09).toFixed(2) + ')"/>';
    }
    var sym = esc(c.symbol || "¤");
    return '<svg class="art-illu" viewBox="0 0 320 160" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect width="320" height="160" fill="' + esc(col) + '"/>' + deco +
      '<rect x="10" y="10" width="300" height="140" rx="18" fill="none" stroke="rgba(255,255,255,.72)" stroke-width="3"/>' +
      '<circle cx="52" cy="80" r="27" fill="rgba(255,255,255,.22)"/>' +
      '<circle cx="268" cy="80" r="27" fill="rgba(255,255,255,.22)"/>' +
      '<path d="M282 20l4.5 9 10 1.4-7.2 7 1.7 9.9-9-4.7-9 4.7 1.7-9.9-7.2-7 10-1.4z" fill="rgba(255,255,255,.55)"/>' +
      '<text x="52" y="90" text-anchor="middle" font-size="28" font-weight="800" fill="rgba(255,255,255,.95)" font-family="\'Baloo 2\', \'PingFang SC\', sans-serif">' + sym + "</text>" +
      '<text x="268" y="90" text-anchor="middle" font-size="28" font-weight="800" fill="rgba(255,255,255,.95)" font-family="\'Baloo 2\', \'PingFang SC\', sans-serif">' + sym + "</text>" +
      "</svg>" +
      '<span class="art-val' + (String(n.label).length >= 6 ? " sm" : "") + '">' + esc(n.label) + "</span>";
  }
  // 部分发行系列采用竖版设计。保留源图，展示时恢复纸币的阅读方向。
  function photoTurn(c, n) {
    if (c.id === "AW" && ["10", "25", "50", "100"].indexOf(n.id) >= 0) return "natural";
    if (c.id === "AW" && n.id === "200") return "ccw";
    if (c.id === "VE") return "cw";
    if (c.id === "BB" && ["2", "5", "10", "20", "50", "100"].indexOf(n.id) >= 0) return n.id === "5" ? "cw" : "ccw";
    if (c.id === "CV" && ["500-old", "2000-old", "5000-old"].indexOf(n.id) >= 0) return "cw";
    if (c.id === "IL" && /-old$/.test(n.id)) return "cw";
    if (c.id === "CH" && ["10-old", "50-old"].indexOf(n.id) >= 0) return "half";
    return "";
  }
  function builtinPhotoHtml(c, n, sizes) {
    var alt = esc(c.name + " " + n.label);
    var attrs = 'src="' + esc(n.img) + '" alt="' + alt + '" loading="lazy" decoding="async"';
    var m = String(n.img || "").match(/^(assets\/img\/notes\/.+)\.webp$/);
    if (m && !/-400$/.test(m[1])) {
      attrs += ' srcset="' + esc(m[1] + "-400.webp") + ' 400w, ' + esc(n.img) + ' 640w" sizes="' + esc(sizes || "220px") + '" data-fallback="' + esc(n.img) + '"';
    }
    var turn = photoTurn(c, n);
    var image = '<img class="note-photo" ' + attrs + (turn ? ' data-turn="' + turn + '"' : "") + ">";
    return turn ? '<span class="portrait-frame turn-' + turn + '">' + image + "</span>" : image;
  }
  function artHtml(c, n, o, sizes) {
    if (o && localPhotos.has(n.key)) {
      return '<img class="note-photo" data-lpk="' + esc(n.key) + '" alt="' + esc(c.name + " " + n.label) + '">';
    }
    if (o && o.photoUrl) return '<img class="note-photo" src="' + esc(o.photoUrl) + '" alt="' + esc(c.name + " " + n.label) + '" loading="lazy" decoding="async">';
    if (n.img) return builtinPhotoHtml(c, n, sizes);
    if (!o) {
      return '<div class="art-ghost"><span class="ghost-q">?</span><span class="ghost-val">' + esc(n.label) + " " + esc(c.symbol || "") + "</span></div>";
    }
    return illustrationHtml(c, n);
  }

  /* ───────── 路由 ───────── */
  function route() {
    var hash = location.hash || "#/";
    var m = hash.match(/^#\/c\/([^/?#]+)/);
    ["home", "country", "stats", "settings"].forEach(function (v) { $("#view-" + v).classList.remove("active"); });
    var tab = "home";
    if (hash.indexOf("#/stats") === 0) { currentView = "stats"; renderStats(); $("#view-stats").classList.add("active"); tab = "stats"; }
    else if (hash.indexOf("#/settings") === 0) { currentView = "settings"; renderSettings(); $("#view-settings").classList.add("active"); tab = "settings"; }
    else if (m) {
      currentView = "country";
      var cid;
      try { cid = decodeURIComponent(m[1]); }
      catch (e) {
        currentView = "home"; currentCountryId = null; renderHome();
        $("#view-home").classList.add("active"); location.hash = "#/"; return;
      }
      if (currentCountryId !== cid) { countryFilter = "all"; currentCountryId = cid; }
      renderCountry(cid);
      $("#view-country").classList.add("active");
    } else {
      currentView = "home"; currentCountryId = null;
      renderHome();
      $("#view-home").classList.add("active");
    }
    $all("#tabbar a").forEach(function (a) { var active = a.getAttribute("data-tab") === tab; a.classList.toggle("active", active); if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    window.scrollTo(0, 0);
    hydratePhotos(document);
  }

  /* ───────── 首页 ───────── */
  function countryCard(c, idx) {
    var total = (c._req != null ? c._req : c.notes.length), o = c._owned || 0;
    var done = !!c._done;
    var pct = done ? 100 : (total ? Math.round(o / total * 100) : 0);
    var badge;
    if (done) badge = '<span class="cc-badge done">⭐ 集齐</span>';
    else if (o > 0) badge = '<span class="cc-badge doing">' + o + "/" + total + "</span>";
    else badge = '<span class="cc-badge todo">未开始</span>';
    return '<a class="country-card" href="#/c/' + encodeURIComponent(c.id) + '" style="--tint:' + esc(c.tint || "#5ab8ff") + '">' +
      '<div class="cc-top"><span class="cc-no">No.' + pad3(idx + 1) + "</span>" + badge + "</div>" +
      '<div class="cc-emblem"><span class="cc-sym">' + esc(c.symbol || "¤") + "</span>" + flagHtml(c, "cc-flag") + "</div>" +
      '<div class="cc-name">' + esc(c.name) + "</div>" +
      '<div class="cc-en">' + esc(c.en || "") + " · " + esc(c.code || "") + "</div>" +
      '<div class="pbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="cc-meta"><span class="cc-count">' + o + " / " + total + "</span>" +
      '<span class="cc-spent">' + (c._spent ? money(c._spent) : (done ? "已集齐 ✨" : "")) + "</span></div>" +
      "</a>";
  }

  function renderHome() {
    var st = catalogStats();
    var pct = st.total ? Math.round(st.owned / st.total * 100) : 0;
    var conts = dataContinents();
    var contChips = '<button class="chip' + (homeCont === "all" ? " on" : "") + '" data-cont="all">全部 <i>' + st.countries + "</i></button>" +
      conts.map(function (ct) {
        var b = st.byCont[ct.id] || { countries: 0 };
        return '<button class="chip' + (homeCont === ct.id ? " on" : "") + '" data-cont="' + ct.id + '">' + (CONT_EMOJI[ct.id] || "") + " " + esc(ct.name) + " <i>" + b.countries + "</i></button>";
      }).join("");
    var statusChips = [["all", "全部"], ["doing", "收集中"], ["done", "已集齐"], ["todo", "未开始"]].map(function (x) {
      return '<button class="chip chip-status' + (homeStatus === x[0] ? " on" : "") + '" data-status="' + x[0] + '">' + x[1] + "</button>";
    }).join("");

    var hiddenN = (state.hidden || []).length;
    var hiddenBanner = hiddenN
      ? '<button class="restore-banner" id="restoreBanner">🔄 有 ' + hiddenN + ' 个预设面额被隐藏了，点这里恢复</button>'
      : "";
    var html =
      hiddenBanner +
      '<div class="hero">' +
        '<div class="hero-row">' +
          '<div><div class="hero-title">🗺️ 我的纸币图鉴</div><div class="hero-sub">收集全世界的现行流通纸币</div></div>' +
          '<div class="hero-pct"><b>' + pct + "<small>%</small></b><span>完成度</span></div>" +
        "</div>" +
        '<div class="stat-row">' +
          '<button type="button" class="stat" data-stat-act="owned" aria-label="查看已收录的纸币"><b>' + st.owned + "<small>/" + st.total + "</small></b><span>收录张数 ›</span></button>" +
          '<button type="button" class="stat" data-stat-act="done" aria-label="查看已集齐的地区"><b>' + st.completed + "<small>/" + st.countries + "</small></b><span>集齐地区 ›</span></button>" +
          '<button type="button" class="stat" data-stat-act="spent" aria-label="查看花费明细"><b>' + money(st.spent) + "</b><span>累计花费 ›</span></button>" +
          '<button type="button" class="stat" data-stat-act="want" aria-label="查看心愿单"><b>' + st.want + "</b><span>心愿单 ›</span></button>" +
        "</div>" +
      "</div>" +
      '<div class="controls">' +
        '<div class="searchbox"><span class="sb-ico">🔍</span><input id="q" type="search" placeholder="搜索国家 / 地区 / 货币代码，如 日本、JP、EUR" value="' + esc(homeQuery) + '" autocomplete="off" aria-label="搜索"><button class="sb-clear" id="qClear" hidden aria-label="清除">✕</button></div>' +
        '<div class="filter-line"><span class="filter-label" aria-hidden="true">地区</span><div class="chip-row" id="contChips" role="group" aria-label="按地区筛选">' + contChips + "</div></div>" +
        '<div class="filter-line"><span class="filter-label" aria-hidden="true">状态</span><div class="chip-row status-row" id="statusChips" role="group" aria-label="按收录状态筛选">' + statusChips + "</div></div>" +
      "</div>" +
      '<div id="homeList"></div>' +
      '<button class="btn btn-ghost wide" id="addCountry">＋ 添加自定义地区</button>';

    var el = $("#view-home");
    el.innerHTML = html;

    $all(".filter-line .chip", el).forEach(function (b) { b.setAttribute("aria-pressed", String(b.classList.contains("on"))); });
    var q = $("#q");
    q.addEventListener("input", function () {
      homeQuery = q.value;
      $("#qClear").hidden = !q.value;
      renderHomeList();
    });
    $("#qClear").addEventListener("click", function () { homeQuery = ""; q.value = ""; $("#qClear").hidden = true; renderHomeList(); q.focus(); });
    $("#contChips").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-cont]");
      if (!b) return;
      homeCont = b.getAttribute("data-cont");
      $all("#contChips .chip").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      renderHomeList();
    });
    $("#statusChips").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-status]");
      if (!b) return;
      homeStatus = b.getAttribute("data-status");
      $all("#statusChips .chip").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      renderHomeList();
    });
    $("#addCountry").addEventListener("click", openAddCountrySheet);
    $all(".hero .stat[data-stat-act]", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-stat-act");
        if (a === "owned") openOwnedSheet();
        else if (a === "spent") openSpendSheet();
        else if (a === "want") openWishSheet();
        else if (a === "done") {
          if (!st.completed) { toast("还没有集齐的地区 — 去收齐一个国家吧"); return; }
          homeStatus = "done"; homeCont = "all"; homeQuery = "";
          renderHome();
          var t = $("#homeList"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
    var rb = $("#restoreBanner");
    if (rb) rb.addEventListener("click", function () {
      state.hidden = [];
      save(); route(); toast("已恢复被隐藏的预设面额");
    });
    renderHomeList();
  }

  function renderHomeList() {
    var st = catalogStats();
    var q = homeQuery.trim().toLowerCase();
    var list = st.cat.filter(function (c) {
      if (homeCont !== "all" && c.continent !== homeCont) return false;
      var o = c._owned || 0, t = (c._req != null ? c._req : c.notes.length);
      if (homeStatus === "done" && !c._done) return false;
      if (homeStatus === "doing" && !(o > 0 && !c._done)) return false;
      if (homeStatus === "todo" && o !== 0) return false;
      if (q) {
        var hay = [c.name, c.en, c.code, c.id, c.cur, String(c.symbol || "")].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var groups = [];
    dataContinents().forEach(function (ct) {
      var items = list.filter(function (c) { return c.continent === ct.id; });
      if (items.length) groups.push({ ct: ct, items: items });
    });
    var others = list.filter(function (c) { return !dataContinents().some(function (ct) { return ct.id === c.continent; }); });
    if (others.length) groups.push({ ct: { id: "other", name: "其他" }, items: others });

    var el = $("#homeList");
    if (!list.length) {
      el.innerHTML = '<div class="empty"><span class="empty-emoji">🔍</span>没有找到匹配的地区<br><small>试试换个关键词，或点「全部」看完整图鉴</small></div>';
      return;
    }
    el.innerHTML = groups.map(function (g) {
      var gt = 0, go = 0;
      g.items.forEach(function (c) { gt += (c._req != null ? c._req : c.notes.length); go += c._owned || 0; });
      return '<section class="cont-sec">' +
        '<div class="cont-head"><span class="cont-emoji">' + (CONT_EMOJI[g.ct.id] || "🌐") + "</span><h2>" + esc(g.ct.name) + "</h2>" +
        '<span class="cont-meta">' + g.items.length + " 个地区 · 已收 " + go + "/" + gt + " 张</span></div>" +
        '<div class="country-grid">' + g.items.map(function (c) { return countryCard(c, c._idx != null ? c._idx : st.cat.indexOf(c)); }).join("") + "</div>" +
        "</section>";
    }).join("");
  }

  /* ───────── 地区详情 ───────── */
  function eraText(n) { return n.era || n.legacy || ""; }
  function copyFoot(x) {
    return '<span class="nc-rank">' + esc(x.cond || "UNC") + "</span>" +
      (num(x.price) ? '<span class="nc-price">' + money(x.price) + "</span>" : "") +
      (x.date ? '<span class="nc-date">' + esc(String(x.date).slice(5)) + "</span>" : "");
  }
  function extraCard(c, n, j, ex, exIdx) {
    var o = state.owned[n.key];
    var photo = hasPhoto(n, o);
    var tags = "";
    if (n.mat) tags += "<i>" + esc(n.mat) + "</i>";
    if (n.rare) tags += '<i class="rare">少见</i>';
    return '<div class="note-card owned' + (photo ? " has-photo" : "") + (n.legacy ? " legacy" : "") + ' dup-card" role="button" tabindex="0" data-key="' + esc(n.key) + '" data-note="' + esc(n.id) + '" data-focus="' + (exIdx + 1) + '" style="--art:' + esc(n.color || "#6f8fa8") + '">' +
      '<div class="nc-top"><span class="nc-no">No.' + pad2(j + 1) + ' <em class="nc-dup">副本 ' + (exIdx + 2) + '</em></span><span class="nc-tags">' + tags + "</span></div>" +
      '<div class="nc-art' + (photo ? " has-photo" : "") + '">' + artHtml(c, n, o, "(max-width: 520px) 45vw, (max-width: 760px) 31vw, 220px") + '<span class="nc-stamp">✓</span></div>' +
      '<div class="nc-foot">' +
        '<span class="nc-name">' + esc(n.label) + " " + esc(c.symbol || "") + (n.issuer ? ' <em>· ' + esc(n.issuer) + "</em>" : "") + "</span>" +
        '<span class="nc-sub">' + copyFoot(ex) + "</span>" +
      "</div>" +
    "</div>";
  }
  function noteCard(c, n, j) {
    var o = state.owned[n.key];
    var wanted = !o && state.want && state.want[n.key];
    var cls = o ? "owned" : "locked";
    var photo = hasPhoto(n, o);
    var tags = "";
    if (n.mat) tags += "<i>" + esc(n.mat) + "</i>";
    if (n.rare) tags += '<i class="rare">少见</i>';
    var foot;
    if (o) {
      foot = copyFoot(o);
    } else {
      foot = '<span class="nc-hint">' + (wanted ? "♥ 在心愿单" : "点击查看") + "</span>";
    }
    return '<div class="note-card ' + cls + (photo ? " has-photo" : "") + (n.legacy ? " legacy" : "") + '" role="button" tabindex="0" data-key="' + esc(n.key) + '" data-note="' + esc(n.id) + '" style="--art:' + esc(n.color || "#6f8fa8") + '">' +
      '<div class="nc-top"><span class="nc-no">No.' + pad2(j + 1) + ((o && o.extras && o.extras.length) ? ' <button type="button" class="nc-cnt" data-copies="' + esc(n.key) + '" title="查看 ' + (1 + o.extras.length) + ' 张的品相" aria-label="查看 ' + (1 + o.extras.length) + ' 张同面额纸币的品相" aria-haspopup="dialog">' + (1 + o.extras.length) + "</button>" : "") + (n.legacy ? '<em class="nc-era">✦ ' + esc(eraText(n)) + "</em>" : "") + "</span><span class=\"nc-tags\">" + tags + "</span></div>" +
      '<div class="nc-art' + (photo ? " has-photo" : "") + '">' + artHtml(c, n, o, "(max-width: 520px) 45vw, (max-width: 760px) 31vw, 220px") +
        (o ? '<span class="nc-stamp">✓</span>' : (wanted ? '<span class="nc-want">♥</span>' : "")) +
      "</div>" +
      '<div class="nc-foot">' +
        '<span class="nc-name">' + esc(n.label) + " " + esc(c.symbol || "") + (n.issuer ? ' <em>· ' + esc(n.issuer) + "</em>" : "") + "</span>" +
        '<span class="nc-sub">' + foot + "</span>" +
      "</div>" +
      (!o ? '<button class="quick-add" data-quick="' + esc(n.key) + '" aria-label="快速收录" title="快速收录">＋</button>' : "") +
      "</div>";
  }

  function renderCountry(id) {
    var st = catalogStats();
    var idx = -1;
    for (var i = 0; i < st.cat.length; i++) if (st.cat[i].id === id) { idx = i; break; }
    var el = $("#view-country");
    if (idx < 0) {
      el.innerHTML = '<div class="empty"><span class="empty-emoji">🧭</span>没有找到这个地区<br><a class="link" href="#/">← 返回图鉴</a></div>';
      return;
    }
    var c = st.cat[idx];
    var total = (c._req != null ? c._req : c.notes.length), o = c._owned || 0;
    var isDone = !!c._done;
    var pct = isDone ? 100 : (total ? Math.round(o / total * 100) : 0);
    var rows = [], mainItems = [], legacyGroups = [], legacyByLabel = {};
    var dupMode = countryFilter === "dups";
    var IT = { "汇丰": "汇丰银行", "中银": "中国银行（香港）", "渣打": "渣打银行", "政府": "香港政府", "汇丰银行": "汇丰银行", "中国银行": "中国银行", "大西洋银行": "大西洋银行" };
    var curIdx = 0;
    c.notes.forEach(function (n) {
      var owned = !!state.owned[n.key];
      if (n.legacy) {
        var lk = n.legacy + "|" + (n.issuer || "");
        var lg = legacyByLabel[lk];
        if (!lg) { lg = legacyByLabel[lk] = { label: n.legacy, issuer: n.issuer || "", items: [], total: 0, owned: 0, vset: false, eras: [] }; legacyGroups.push(lg); }
        if (n.vset) lg.vset = true;
        if (n.era) lg.eras.push(String(n.era));
        var lj = lg.total;
        lg.total++;
        if (owned) lg.owned++;
        if (dupMode) {
          var lex = (owned && state.owned[n.key].extras) || [];
          for (var li = 0; li < lex.length; li++) lg.items.push(extraCard(c, n, lj, lex[li], li));
          return;
        }
        if (countryFilter === "owned" && !owned) return;
        if (countryFilter === "missing" && owned) return;
        lg.items.push(noteCard(c, n, lj));
        return;
      }
      var j = curIdx;
      curIdx++;
      if (dupMode) {
        var cex = (owned && state.owned[n.key].extras) || [];
        for (var ci = 0; ci < cex.length; ci++) {
          var dupHtml = extraCard(c, n, j, cex[ci], ci);
          rows.push(dupHtml);
          mainItems.push({ issuer: n.issuer || "", html: dupHtml });
        }
        return;
      }
      if (countryFilter === "owned" && !owned) return;
      if (countryFilter === "missing" && owned) return;
      var cardHtml = noteCard(c, n, j); rows.push(cardHtml); mainItems.push({ issuer: n.issuer || "", html: cardHtml });
    });
    var legacyShown = legacyGroups.filter(function (g) { return g.items.length; });
    var curN = c.notes.filter(function (x) { return !x.legacy; }).length;
    var legN = c.notes.length - curN;
    var denomTxt = total + " 个面额" + (legN ? "（现行 " + curN + " + 往期 " + legN + "）" : "");
    var dupN = c._dups || 0;
    var versItems = (c._vers && c._vers.length > 1) ? c._vers.map(function (v) {
          return '<span class="ver-chip' + (v.done ? " on" : "") + '">' + (v.done ? "✓ " : "") + esc(v.label) + " " + v.owned + "/" + v.total + "</span>";
        }).join("") : "";
    if (dupN) {
      versItems += '<button type="button" class="ver-chip dup' + (countryFilter === "dups" ? " on" : "") + '" id="dupChip" aria-pressed="' + (countryFilter === "dups") + '" title="查看多出的重复钞票">重复多出 ' + dupN + "</button>";
    }
    var versHtml = versItems ? '<div class="cd-vers">' + versItems + "</div>" : "";
    var tint = esc(c.tint || "#5ab8ff");
    var html =
      '<div class="page-head">' +
        '<a class="icon-btn" href="#/" aria-label="返回图鉴">←</a>' +
        '<div class="ph-title">' + flagHtml(c, "ph-flag") + esc(c.name) + "<small>" + esc(c.en || "") + "</small></div>" +
        (c.custom ? '<button class="icon-btn danger" id="delCountry" aria-label="删除地区">🗑</button>' : "") +
      "</div>" +
      '<div class="cd-hero" style="--tint:' + tint + '">' +
        '<div class="cd-emb">' + flagHtml(c, "cd-flag") + '<span class="cd-sym">' + esc(c.symbol || "¤") + "</span></div>" +
        '<div class="cd-info">' +
          '<div class="cd-name">' + esc(c.name) + "</div>" +
          '<div class="cd-cur">' + esc(c.cur || "货币") + " · " + esc(c.code || "") + "</div>" +
          '<div class="cd-note">' + esc(c.note || denomTxt) + "</div>" +
          '<div class="cd-prog"><div class="pbar"><i style="width:' + pct + '%"></i></div><span class="cd-prog-txt">' + (isDone ? "已集齐 ✓" : o + "/" + total) + "</span></div>" +
          versHtml +
        "</div>" +
        (isDone ? '<span class="stamp-done">⭐ 集齐</span>' : "") +
      "</div>" +
      '<div class="cd-toolbar">' +
        '<div class="seg" id="cfSeg">' +
          '<button data-cf="all"' + (countryFilter === "all" ? ' class="on"' : "") + ">全部 " + total + "</button>" +
          '<button data-cf="owned"' + (countryFilter === "owned" ? ' class="on"' : "") + ">已有 " + o + "</button>" +
          '<button data-cf="missing"' + (countryFilter === "missing" ? ' class="on"' : "") + ">还缺 " + (total - o) + "</button>" +
        "</div>" +
        (c._spent ? '<span class="cd-spent">花费 ' + money(c._spent) + "</span>" : "") +
      "</div>" +
      (rows.length ? (function () {
          var names = {}; mainItems.forEach(function (x) { if (x.issuer) names[x.issuer] = 1; });
          var multi = Object.keys(names).length > 1;
          if (!multi) return '<div class="notes-grid" id="notesGrid">' + rows.join("") + "</div>";
          var secs = [], byI = {};
          mainItems.forEach(function (x) {
            var k = x.issuer || "其他";
            if (!byI[k]) { byI[k] = { issuer: k, items: [] }; secs.push(byI[k]); }
            byI[k].items.push(x.html);
          });
          return secs.map(function (sec) {
            return '<div class="issuer-head"><span class="issuer-title">' + esc(IT[sec.issuer] || sec.issuer) + '</span><span class="issuer-sub">现行流通 · ' + (dupMode ? "多出 " : "") + sec.items.length + " 张</span></div>" +
              '<div class="notes-grid issuer-grid">' + sec.items.join("") + "</div>";
          }).join("");
        })()
        : (legacyShown.length && countryFilter !== "all" ? ""
          : '<div class="empty"><span class="empty-emoji">🗂️</span>' + (countryFilter === "dups" ? "这个地区没有多出的重复钞票" : countryFilter === "owned" ? "这个地区还没有收录的纸币" : countryFilter === "missing" ? "太棒了，这个地区已经集齐！" : "这个地区还没有面额，点下面添加吧") + "</div>")) +
      (legacyShown.length ? legacyShown.map(function (g) {
          var yrs = [];
          (g.eras || []).forEach(function (t) { (String(t).match(/\d{4}/g) || []).forEach(function (y) { yrs.push(+y); }); });
          var ytxt = "";
          if (yrs.length) { var ya = Math.min.apply(null, yrs), yb = Math.max.apply(null, yrs); ytxt = ya === yb ? String(ya) : ya + "–" + yb; }
          else if (g.eras && g.eras.length) ytxt = g.eras[0];
          return '<div class="legacy-sec">' +
            '<div class="legacy-head"><span class="legacy-pill">' +
              '<span class="lp-name">⟲ ' + esc(g.label) + (g.issuer ? " · " + esc(IT[g.issuer] || g.issuer) : "") + "</span>" +
              (ytxt ? '<span class="lp-years">' + esc(ytxt) + "</span>" : "") +
              '<span class="lp-prog">' + (dupMode ? "多出 " + g.items.length + " 张" : "已收 " + g.owned + "/" + g.total) + "</span>" +
            "</span></div>" +
            '<div class="notes-grid">' + g.items.join("") + "</div>" +
          "</div>";
        }).join("") : "") +
      '<div class="cd-actions">' +
        '<button class="btn btn-sky" id="batchPhoto">📷 批量加照片</button>' +
        '<button class="btn btn-sun" id="addNote">＋ 添加面额</button>' +
      "</div>" +
      '<input type="file" id="batchPhotoInput" accept="image/*" multiple hidden>';

    el.innerHTML = html;

    var seg = $("#cfSeg");
    if (seg) seg.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-cf]");
      if (!b) return;
      countryFilter = b.getAttribute("data-cf");
      renderCountry(id);
      hydratePhotos(el);
    });
    var dupChip = $("#dupChip");
    if (dupChip) dupChip.addEventListener("click", function () {
      countryFilter = countryFilter === "dups" ? "all" : "dups";
      renderCountry(id);
      hydratePhotos(el);
    });
    $all(".notes-grid", el).forEach(function (grid) {
      grid.addEventListener("click", function (ev) {
        var cnt = ev.target.closest(".nc-cnt");
        if (cnt) {
          ev.stopPropagation();
          var cntCard = cnt.closest(".note-card");
          if (cntCard) openCopiesSheet(c.id, cntCard.getAttribute("data-note"));
          return;
        }
        var qb = ev.target.closest(".quick-add");
        if (qb) {
          ev.stopPropagation();
          var k = qb.getAttribute("data-quick");
          var ni = k.indexOf(":");
          openOrQuickCollect(c, c.notes.filter(function (x) { return x.key === k; })[0], k.slice(ni + 1));
          return;
        }
        var card = ev.target.closest(".note-card");
        if (card) openNoteSheet(c.id, card.getAttribute("data-note"), +card.getAttribute("data-focus") || 0);
      });
      grid.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        if (ev.target.closest("button, a, input, select, textarea")) return;
        var card = ev.target.closest(".note-card");
        if (card) { ev.preventDefault(); openNoteSheet(c.id, card.getAttribute("data-note"), +card.getAttribute("data-focus") || 0); }
      });
    });
    var addBtn = $("#addNote");
    if (addBtn) addBtn.addEventListener("click", function () { openAddNoteSheet(c.id); });
    var bpInput = $("#batchPhotoInput");
    var bpBtn = $("#batchPhoto");
    if (bpBtn && bpInput) {
      bpBtn.addEventListener("click", function () { bpInput.click(); });
      bpInput.addEventListener("change", function () {
        var files = Array.prototype.slice.call(bpInput.files || []);
        bpInput.value = "";
        if (files.length) openBatchAssignSheet(c.id, files);
      });
    }
    var del = $("#delCountry");
    if (del) del.addEventListener("click", function () {
      if (!confirm("删除地区「" + c.name + "」及其全部面额和收录记录？")) return;
      state.extraCountries = state.extraCountries.filter(function (x) { return x.id !== c.id; });
      delete state.extraNotes[c.id];
      Object.keys(state.owned).forEach(function (k) { if (k.indexOf(c.id + ":") === 0) delete state.owned[k]; });
      Object.keys(state.want).forEach(function (k) { if (k.indexOf(c.id + ":") === 0) delete state.want[k]; });
      state.hidden = state.hidden.filter(function (k) { return k.indexOf(c.id + ":") !== 0; });
      save(); location.hash = "#/";
    });
  }

  function openOrQuickCollect(c, n, noteId) {
    if (!n) return;
    if (!state.owned[n.key]) {
      state.owned[n.key] = { date: today(), price: "", cond: "UNC", source: "", memo: "" };
      if (state.want[n.key]) delete state.want[n.key];
      save();
      toast("已收进图鉴 ✨");
      renderCountry(c.id);
      hydratePhotos($("#view-country"));
    }
  }

  /* ───────── 弹层 ───────── */
  var sheetOpen = false;
  function openSheet(html, mount) {
    var wrap = $("#sheetWrap");
    var sheet = $("#sheet");
    sheet.innerHTML = html;
    sheet.setAttribute("tabindex", "-1");
    var titleEl = sheet.querySelector(".sh-title");
    if (titleEl) sheet.setAttribute("aria-label", titleEl.textContent.trim().slice(0, 120));
    wrap.hidden = false;
    document.body.classList.add("no-scroll");
    void wrap.offsetWidth;
    wrap.classList.add("open");
    sheetOpen = true;
    var closeBtn = $("#sheet .js-close");
    if (closeBtn) closeBtn.addEventListener("click", closeSheet);
    if (mount) mount();
    hydratePhotos($("#sheet"));
    if (!sheet.contains(document.activeElement)) sheet.focus({ preventScroll: true });
  }
  function closeSheet() {
    var wrap = $("#sheetWrap");
    if (!sheetOpen) return;
    sheetOpen = false;
    wrap.classList.remove("open");
    if ($("#lightbox").hidden) document.body.classList.remove("no-scroll");
    // 弹层里改的品相 / 价格 / 日期是即时保存的，关闭时让下面的卡片同步刷新
    refreshUnderlying();
    setTimeout(function () { if (!sheetOpen) { wrap.hidden = true; $("#sheet").innerHTML = ""; } }, 220);
  }

  var lightboxTicket = 0;
  function openLightbox(src, caption, turn) {
    if (!src) return;
    var ticket = ++lightboxTicket;
    $("#lbImg").src = src;
    if (turn) {
      var image = new Image();
      image.onload = function () {
        if (ticket !== lightboxTicket) return;
        try {
          var canvas = document.createElement("canvas");
          var ctx = canvas.getContext("2d");
          var w = image.naturalWidth, h = image.naturalHeight;
          if (turn === "natural") {
            canvas.width = Math.round(w * 180 / 640); canvas.height = h;
            ctx.drawImage(image, Math.round(w * 230 / 640), 0, canvas.width, h, 0, 0, canvas.width, h);
          } else if (turn === "half") {
            canvas.width = w; canvas.height = h;
            ctx.translate(w, h); ctx.rotate(Math.PI); ctx.drawImage(image, 0, 0);
          } else {
            canvas.width = h; canvas.height = w;
            if (turn === "cw") { ctx.translate(h, 0); ctx.rotate(Math.PI / 2); }
            else { ctx.translate(0, w); ctx.rotate(-Math.PI / 2); }
            ctx.drawImage(image, 0, 0);
          }
          $("#lbImg").src = canvas.toDataURL("image/webp", .92);
        } catch (e) { /* 保留原图 */ }
      };
      image.src = src;
    }
    $("#lbCap").textContent = caption || "";
    $("#lightbox").hidden = false;
    document.body.classList.add("no-scroll");
    $("#lbClose").focus();
  }
  function closeLightbox() {
    lightboxTicket++;
    $("#lightbox").hidden = true;
    if (!sheetOpen) document.body.classList.remove("no-scroll");
  }

  /* ── 面额详情 / 编辑 ── */
  function openNoteSheet(countryId, noteId, focusCopy) {
    var st = catalogStats();
    var c = st.cat.filter(function (x) { return x.id === countryId; })[0];
    if (!c) return;
    var n = c.notes.filter(function (x) { return x.id === noteId; })[0];
    if (!n) return;
    var key = n.key;
    var o = state.owned[key];
    var groupNotes = c.notes.filter(function (x) { return !!x.legacy === !!n.legacy && (x.legacy || "") === (n.legacy || ""); });
    var j = groupNotes.indexOf(n);
    var wanted = !!state.want[key] && !o;
    var preset = (window.NOTEDEX_DATA.countries || []).filter(function (x) { return x.id === c.id; })[0];
    var isPresetNote = !!(preset && preset.notes.some(function (x) { return x.id === noteId; }));
    var photo = hasPhoto(n, o);
    var hasOwnPhoto = !!(o && (localPhotos.has(key) || o.photoUrl));
    var cap = c.name + " " + n.label + " " + (c.symbol || "") + (n.issuer ? " · " + n.issuer : "");

    var condChips = CONDS.map(function (x) {
      return '<button type="button" class="chip' + ((o && (o.cond || "UNC") === x) ? " on" : "") + '" data-cond="' + x + '" title="' + esc(COND_DESC[x] || "") + '">' + x + "</button>";
    }).join("");
    var sourceOpts = SOURCES.map(function (x) { return "<option value=\"" + esc(x) + "\">"; }).join("");

    var photoTools = "";
    if (o) {
      photoTools =
        '<div class="photo-tools">' +
          '<label class="tool-btn">📷 ' + (photo ? "换照片" : "加照片") + '<input type="file" id="fPhoto" accept="image/*" hidden></label>' +
          '<button type="button" class="tool-btn" id="btnUrl">🔗 图片链接</button>' +
          (hasOwnPhoto ? '<button type="button" class="tool-btn danger" id="btnPhotoDel">' + (n.img ? "↩ 恢复内置图" : "🗑 删照片") + '</button>' : "") +
        "</div>" +
        '<div class="url-row" id="urlRow" hidden><input id="fPhotoUrl" type="url" placeholder="https://…/note.jpg" value="' + esc(o.photoUrl || "") + '"><button type="button" class="btn btn-sky btn-sm" id="btnUrlSave">保存</button></div>' +
        '<p class="hint tiny center">照片统一为 2:1 横版（640×320）· 本机上传不会同步到其他设备</p>';
    }

    var html =
      '<div class="sheet-head">' +
        '<div class="sh-title">' + (n.legacy ? "⟲ 往期 No." : "No.") + pad2(j + 1) + (n.legacy ? ' <span class="sh-sub">' + esc(eraText(n)) + "</span>" : "") + ' <span class="sh-sub">' + esc(c.name) + " · " + esc(n.label) + " " + esc(c.symbol || "") + (n.issuer ? " · " + esc(n.issuer) : "") + "</span></div>" +
        '<button class="icon-btn js-close" aria-label="关闭">✕</button>' +
      "</div>" +
      '<div class="nd-detail">' +
        '<div class="nd-art' + (photo ? " has-photo zoomable" : "") + '" id="ndArt" style="--art:' + esc(o ? (n.color || "#6f8fa8") : "#dfe6fa") + '">' + artHtml(c, n, o, "(max-width: 520px) 47vw, 220px") + (o ? '<span class="nc-stamp">✓</span>' : "") + "</div>" +
        '<div class="nd-meta">' +
          '<div class="nd-name">' + esc(c.name) + " " + esc(n.label) + " " + esc(c.symbol || "") + "</div>" +
          '<div class="nd-tags">' +
            (n.mat ? "<i>" + esc(n.mat) + "</i>" : "") +
            (n.issuer ? "<i>" + esc(n.issuer) + "</i>" : "") +
            (n.rare ? '<i class="rare">少见</i>' : "") +
            (n.legacy ? '<i class="legacy">✦ 往期版别 · 特殊面额 · 计入总张数</i>' : '<i class="live">现行流通</i>') +
          "</div>" +
          '<div class="nd-state' + (o ? "" : " todo") + '" id="ndState">' + (o ? "已收录 · " + esc(o.cond || "UNC") + ((o.extras && o.extras.length) ? ' <button type="button" class="nd-cnt" id="ndCopies">共 ' + (1 + o.extras.length) + " 张</button>" : "") : "尚未收录") + "</div>" +
        "</div>" +
      "</div>" +
      photoTools +
      '<button class="btn wide ' + (o ? "btn-ghost" : "btn-sun") + '" id="ndToggle">' + (o ? "✓ 已收录 · 点击取出" : "＋ 收进图鉴") + "</button>" +
      (!o ? '<button class="btn btn-wish wide' + (wanted ? " on" : "") + '" id="ndWant">' + (wanted ? "♥ 已在心愿单 · 点击取消" : "♡ 加入心愿单") + "</button>" : "") +
      '<div class="nd-fields"' + (o ? "" : " hidden") + ">" +
        '<div class="field"><span class="flabel">品相 <button type="button" class="cond-q" id="condHelp" aria-label="品相等级说明" title="品相等级怎么分？点这里">?</button></span><div class="chips" id="condChips">' + condChips + "</div></div>" +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">到手价（¥）</span><input id="fPrice" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="' + esc(o && o.price !== undefined ? o.price : "") + '"></label>' +
          '<label class="field"><span class="flabel">到手日期</span><input id="fDate" type="date" value="' + esc(o && o.date ? o.date : today()) + '"></label>' +
        "</div>" +
        '<label class="field"><span class="flabel">入手渠道</span><input id="fSource" list="sourceList" maxlength="30" placeholder="纵原 / 闲鱼 / 淘宝 / 旅行…" value="' + esc(o ? o.source || "" : "") + '"><datalist id="sourceList">' + sourceOpts + "</datalist></label>" +
        '<label class="field"><span class="flabel">备注</span><input id="fMemo" maxlength="80" placeholder="冠字号、价格心得…" value="' + esc(o ? o.memo || "" : "") + '"></label>' +
        '<div class="field" id="copiesField"' + (o ? "" : " hidden") + '>' +
          '<span class="flabel">同面额副本（可分别记品相 / 价格）</span>' +
          '<div id="copiesList"></div>' +
          '<button type="button" class="copy-add" id="addCopyBtn">＋ 加一张副本</button>' +
        '</div>' +
      "</div>" +
      '<div class="sheet-foot"><button class="btn-text danger" id="ndRemove">' + (isPresetNote ? "移除该面额（从图鉴中隐藏）" : "删除自定义面额") + "</button></div>";

    openSheet(html, function () {
      var toggle = $("#ndToggle");
      toggle.addEventListener("click", function () {
        var cur = state.owned[key];
        if (cur) {
          if ((num(cur.price) || cur.memo || cur.source || (cur.extras && cur.extras.length)) && !confirm("取出后会丢掉这张（含副本）的到手价 / 日期 / 备注，确定？")) return;
          delete state.owned[key];
          save();
        } else {
          state.owned[key] = { date: today(), price: "", cond: "UNC", source: "", memo: "" };
          if (state.want[key]) delete state.want[key];
          save();
        }
        openNoteSheet(countryId, noteId);
        refreshUnderlying();
      });

      function bindCopiesBtn() {
        var cntBtn = $("#ndCopies");
        if (cntBtn) cntBtn.addEventListener("click", function () { openCopiesSheet(countryId, noteId); });
      }
      bindCopiesBtn();

      var wantBtn = $("#ndWant");
      if (wantBtn) wantBtn.addEventListener("click", function () {
        if (state.want[key]) delete state.want[key]; else state.want[key] = true;
        save();
        openNoteSheet(countryId, noteId);
        refreshUnderlying();
      });

      (function () {
        function copiesList() { return state.owned[key] && state.owned[key].extras || []; }
        function renderCopies() {
          var box = $("#copiesList"); if (!box) return;
          var ex = copiesList();
          if (!ex.length) { box.innerHTML = '<div class="hint tiny">还没有副本 —— 点下面按钮再加一张同面额的（可不同品相）</div>'; return; }
          box.innerHTML = ex.map(function (x, i) {
            var meta = [x.cond || "UNC", num(x.price) ? money(x.price) : "", x.date || "", x.source || ""].filter(Boolean).join(" · ");
            return '<div class="copy-item" data-ci="' + i + '">' +
              '<button type="button" class="copy-sum"><span class="copy-no">副本 ' + (i + 2) + '</span><span class="copy-meta">' + esc(meta) + '</span><span class="copy-caret">▾</span></button>' +
              '<button type="button" class="copy-del" data-cdel="' + i + '" aria-label="删除副本">✕</button>' +
              '<div class="copy-edit">' +
                '<div class="chips">' + CONDS.map(function (cc) { return '<button type="button" class="chip' + ((x.cond || "UNC") === cc ? " on" : "") + '" data-copy-cond="' + cc + '" title="' + esc(COND_DESC[cc] || "") + '">' + cc + '</button>'; }).join("") + '</div>' +
                '<div class="field-row">' +
                  '<label class="field"><span class="flabel">到手价（¥）</span><input type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" data-cp="price" value="' + esc(x.price !== undefined ? x.price : "") + '"></label>' +
                  '<label class="field"><span class="flabel">到手日期</span><input type="date" data-cp="date" value="' + esc(x.date || today()) + '"></label>' +
                '</div>' +
                '<div class="field-row">' +
                  '<label class="field"><span class="flabel">渠道（选填）</span><input maxlength="30" data-cp="source" placeholder="纵原 / 闲鱼 / 淘宝…" value="' + esc(x.source || "") + '"></label>' +
                  '<label class="field"><span class="flabel">备注（选填）</span><input maxlength="80" data-cp="memo" placeholder="冠字号等…" value="' + esc(x.memo || "") + '"></label>' +
                '</div>' +
              '</div>' +
            '</div>';
          }).join("");
        }
        renderCopies();
        if (focusCopy > 0) {
          var focusRow = $('#copiesList .copy-item[data-ci="' + (focusCopy - 1) + '"]');
          if (focusRow) {
            focusRow.classList.add("open");
            setTimeout(function () { if (focusRow.isConnected && focusRow.scrollIntoView) focusRow.scrollIntoView({ block: "center", behavior: "smooth" }); }, 60);
          }
        }
        var addBtn = $("#addCopyBtn");
        if (addBtn) addBtn.addEventListener("click", function () {
          if (!state.owned[key]) { toast("先收进图鉴，再加副本"); return; }
          var ex = state.owned[key].extras || (state.owned[key].extras = []);
          ex.push({ cond: "UNC", price: "", date: today(), source: "", memo: "" });
          var auto = autoCover(state.owned[key]);
          save(); openNoteSheet(countryId, noteId); refreshUnderlying();
          toast("已添加副本 " + (ex.length + 1) + (auto ? "，" + state.owned[key].cond + " 自动成为封面" : ""));
        });
        var box = $("#copiesList");
        if (box) box.addEventListener("click", function (ev) {
          var o2 = state.owned[key]; if (!o2 || !o2.extras) return;
          var sum = ev.target.closest(".copy-sum");
          if (sum) {
            var it = sum.closest(".copy-item"); var was = it.classList.contains("open");
            $all(".copy-item", box).forEach(function (x) { x.classList.remove("open"); });
            if (!was) it.classList.add("open");
            return;
          }
          var del = ev.target.closest("[data-cdel]");
          if (del) {
            var i = +del.getAttribute("data-cdel");
            if (!confirm("删除副本 " + (i + 2) + "？")) return;
            o2.extras.splice(i, 1);
            if (!o2.extras.length) { delete o2.extras; delete o2.coverManual; }
            autoCover(o2);
            save(); openNoteSheet(countryId, noteId); refreshUnderlying(); return;
          }
          var cb = ev.target.closest("[data-copy-cond]");
          if (cb) {
            var row = cb.closest(".copy-item"); var idx = +row.getAttribute("data-ci");
            var newCond = cb.getAttribute("data-copy-cond");
            o2.extras[idx].cond = newCond;
            var auto = autoCover(o2);
            save();
            if (auto) {
              toast(newCond + " · " + (COND_DESC[newCond] || "") + "，自动成为封面");
              openNoteSheet(countryId, noteId);
              refreshUnderlying();
              return;
            }
            $all(".chip", row).forEach(function (x) { x.classList.toggle("on", x === cb); });
            row.querySelector(".copy-meta").textContent = [o2.extras[idx].cond || "UNC", num(o2.extras[idx].price) ? money(o2.extras[idx].price) : "", o2.extras[idx].date || "", o2.extras[idx].source || ""].filter(Boolean).join(" · ");
            toast(newCond + " · " + (COND_DESC[newCond] || ""));
          }
        });
        if (box) box.addEventListener("input", function (ev) {
          var inp = ev.target.closest("[data-cp]"); var o2 = state.owned[key]; if (!inp || !o2 || !o2.extras) return;
          var idx = +inp.closest(".copy-item").getAttribute("data-ci");
          o2.extras[idx][inp.getAttribute("data-cp")] = inp.value; save();
          var rr = inp.closest(".copy-item"); if (rr && rr.querySelector(".copy-meta")) { var xx = o2.extras[idx]; rr.querySelector(".copy-meta").textContent = [xx.cond || "UNC", num(xx.price) ? money(xx.price) : "", xx.date || "", xx.source || ""].filter(Boolean).join(" · "); }
        });
      })();
      var chBtn = $("#condHelp");
      if (chBtn) chBtn.addEventListener("click", openCondHelp);
      var chips = $("#condChips");
      if (chips) chips.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-cond]");
        if (!b || !state.owned[key]) return;
        var newCond = b.getAttribute("data-cond");
        var rec = state.owned[key];
        rec.cond = newCond;
        var auto = autoCover(rec);
        save();
        if (auto) {
          toast(newCond + " · " + (COND_DESC[newCond] || "") + "，封面已自动换成 " + rec.cond);
          openNoteSheet(countryId, noteId);
          refreshUnderlying();
          return;
        }
        $all(".chip", chips).forEach(function (x) { x.classList.toggle("on", x === b); });
        var ndStateEl = $("#ndState");
        if (ndStateEl) {
          ndStateEl.innerHTML = "已收录 · " + esc(rec.cond || "UNC") + ((rec.extras && rec.extras.length) ? ' <button type="button" class="nd-cnt" id="ndCopies">共 ' + (1 + rec.extras.length) + " 张</button>" : "");
          bindCopiesBtn();
        }
        toast(rec.cond + " · " + (COND_DESC[rec.cond] || ""));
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

      // 照片
      var fPhoto = $("#fPhoto");
      if (fPhoto) fPhoto.addEventListener("change", function () {
        var file = fPhoto.files && fPhoto.files[0];
        if (!file) return;
        normalizePhoto(file).then(function (blob) {
          return photoPut(key, blob).then(function () {
            localPhotos.add(key);
            if (photoURLs.has(key)) { URL.revokeObjectURL(photoURLs.get(key)); photoURLs.delete(key); }
            if (state.owned[key]) delete state.owned[key].photoUrl;
            save();
            openNoteSheet(countryId, noteId);
            refreshUnderlying();
            hydratePhotos($("#sheet"));
            toast("照片已添加 📷");
          });
        }).catch(function () { toast("这张图片没处理成功，换一张试试"); });
        fPhoto.value = "";
      });
      var btnUrl = $("#btnUrl");
      if (btnUrl) btnUrl.addEventListener("click", function () {
        var row = $("#urlRow");
        row.hidden = !row.hidden;
        if (!row.hidden) $("#fPhotoUrl").focus();
      });
      var btnUrlSave = $("#btnUrlSave");
      if (btnUrlSave) btnUrlSave.addEventListener("click", function () {
        var v = $("#fPhotoUrl").value.trim();
        if (v && !/^(https?:\/\/|data:image\/)/i.test(v)) { toast("请填写 http(s) 开头的图片地址"); return; }
        if (v.length > PHOTO_URL_MAX) { toast("图片地址太长，请改用 http(s) 链接或直接本机上传"); return; }
        if (!state.owned[key]) return;
        if (v) state.owned[key].photoUrl = v; else delete state.owned[key].photoUrl;
        save();
        openNoteSheet(countryId, noteId);
        refreshUnderlying();
        hydratePhotos($("#sheet"));
        toast(v ? "图片链接已保存 🔗" : "已清除图片链接");
      });
      var btnPhotoDel = $("#btnPhotoDel");
      if (btnPhotoDel) btnPhotoDel.addEventListener("click", function () {
        photoDel(key).then(function () {
          localPhotos.delete(key);
          if (photoURLs.has(key)) { URL.revokeObjectURL(photoURLs.get(key)); photoURLs.delete(key); }
          if (state.owned[key]) delete state.owned[key].photoUrl;
          save();
          openNoteSheet(countryId, noteId);
          refreshUnderlying();
          hydratePhotos($("#sheet"));
          toast(n.img ? "已恢复内置照片" : "已删除照片");
        });
      });
      var art = $("#ndArt");
      if (art) art.addEventListener("click", function () {
        var img = art.querySelector("img.note-photo");
        if (img && img.src) openLightbox(img.src, cap, img.getAttribute("data-turn"));
      });

      var rm = $("#ndRemove");
      rm.addEventListener("click", function () {
        if (state.owned[key] && !confirm("移除这张面额的同时会删掉收录记录，确定？")) return;
        delete state.owned[key];
        delete state.want[key];
        if (isPresetNote) {
          if (state.hidden.indexOf(key) < 0) state.hidden.push(key);
        } else {
          state.extraNotes[c.id] = (state.extraNotes[c.id] || []).filter(function (x) { return x.id !== noteId; });
        }
        save(); closeSheet(); refreshUnderlying(); toast("已移除");
      });
    });
  }

  function openCopiesSheet(countryId, noteId) {
    var st = catalogStats();
    var c = st.cat.filter(function (x) { return x.id === countryId; })[0];
    if (!c) return;
    var n = c.notes.filter(function (x) { return x.id === noteId; })[0];
    if (!n) return;
    var o = state.owned[n.key];
    if (!o) { toast("这张还没有收录"); return; }
    var extras = o.extras || [];
    var count = 1 + extras.length;
    var manual = !!o.coverManual;
    var photo = hasPhoto(n, o);
    var artSizes = "(max-width: 520px) 30vw, 160px";
    var list = [{ cond: o.cond || "UNC", price: o.price, date: o.date, source: o.source, memo: o.memo, cover: true }];
    extras.forEach(function (x, i) {
      list.push({ cond: x.cond || "UNC", price: x.price, date: x.date, source: x.source, memo: x.memo, cover: false, extraIndex: i });
    });
    var cards = list.map(function (x, i) {
      var meta = "";
      if (num(x.price)) meta += '<span class="nc-price">' + money(x.price) + "</span>";
      if (x.date) meta += '<span class="nc-date">' + esc(String(x.date).slice(5)) + "</span>";
      var setBtn = x.cover ? "" : '<button type="button" class="copy-cover-btn" data-set-cover="' + x.extraIndex + '">设为封面</button>';
      var roleTitle = x.cover && manual ? ' title="你手动指定的封面，不会被自动替换"' : "";
      return '<div class="note-card copy-card owned' + (photo ? " has-photo" : "") + (n.legacy ? " legacy" : "") + '" role="button" tabindex="0" data-copy-index="' + i + '" style="--art:' + esc(n.color || "#6f8fa8") + '">' +
        '<div class="nc-top"><span class="copy-role' + (x.cover ? " cover" : "") + '"' + roleTitle + '>' + (x.cover ? "封面" : "副本 " + (i + 1)) + '</span><span class="nc-rank copy-grade">' + esc(x.cond) + "</span></div>" +
        '<div class="nc-art' + (photo ? " has-photo" : "") + '">' + artHtml(c, n, o, artSizes) + "</div>" +
        '<div class="nc-foot"><span class="nc-name">' + esc(n.label) + " " + esc(c.symbol || "") + "</span>" +
        '<span class="nc-sub">' + (meta || '<span class="nc-hint">未记价格</span>') + "</span>" + setBtn + "</div></div>";
    }).join("");
    var intro = manual
      ? "已手动指定封面，之后不会自动替换。"
      : "点卡片看品相；默认自动选最好品相当封面。";
    var html = '<div class="sheet-head"><div class="sh-title">' + esc(c.name) + " " + esc(n.label) + " " + esc(c.symbol || "") +
      ' <span class="sh-sub">共 ' + count + " 张 · 点卡片编辑品相</span></div>" +
      '<button class="icon-btn js-close" aria-label="关闭">✕</button></div>' +
      '<div class="copies-intro"><p class="hint tiny">' + intro + '</p>' +
      (manual ? '<button type="button" class="copy-auto-btn" data-auto-cover="1">恢复自动选封面</button>' : "") + "</div>" +
      '<div class="copies-grid">' + cards + "</div>";
    openSheet(html, function () {
      var autoBtn = $("[data-auto-cover]", $("#sheet"));
      if (autoBtn) autoBtn.addEventListener("click", function () {
        var oo = state.owned[n.key];
        if (!oo) return;
        delete oo.coverManual;
        var auto = autoCover(oo);
        save();
        refreshUnderlying();
        toast(auto ? "已恢复自动选封面：" + (oo.cond || "UNC") : "已恢复自动选封面");
        openCopiesSheet(countryId, noteId);
      });
      var grid = $(".copies-grid", $("#sheet"));
      if (!grid) return;
      grid.addEventListener("click", function (ev) {
        var setBtn = ev.target.closest("[data-set-cover]");
        if (setBtn) {
          ev.stopPropagation();
          var idx = +setBtn.getAttribute("data-set-cover");
          var oo = state.owned[n.key];
          if (!oo || !oo.extras || !oo.extras[idx]) return;
          var chosen = oo.extras[idx];
          var old = { cond: oo.cond || "UNC", price: oo.price !== undefined ? oo.price : "", date: oo.date || "", source: oo.source || "", memo: oo.memo || "" };
          oo.cond = chosen.cond || "UNC";
          oo.price = chosen.price !== undefined ? chosen.price : "";
          oo.date = chosen.date || "";
          oo.source = chosen.source || "";
          oo.memo = chosen.memo || "";
          oo.extras[idx] = old;
          oo.coverManual = true;
          save();
          refreshUnderlying();
          toast("已手动把 " + (oo.cond || "UNC") + " 设为封面");
          openCopiesSheet(countryId, noteId);
          return;
        }
        var card = ev.target.closest(".copy-card");
        if (card) openNoteSheet(countryId, noteId, +card.getAttribute("data-copy-index"));
      });
      grid.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        if (ev.target.closest("[data-set-cover]")) return;
        var card = ev.target.closest(".copy-card");
        if (!card) return;
        ev.preventDefault();
        openNoteSheet(countryId, noteId, +card.getAttribute("data-copy-index"));
      });
    });
  }

  function refreshUnderlying() {
    if (currentView === "country" && currentCountryId) { renderCountry(currentCountryId); hydratePhotos($("#view-country")); }
    else if (currentView === "home") { renderHomeList(); hydratePhotos($("#view-home")); }
    else if (currentView === "stats") renderStats();
  }

  /* ── 批量加照片：多选 → 自动按文件名里的数字匹配面额 → 可手动改 → 存本机 ── */
  function openBatchAssignSheet(countryId, files) {
    var c = catalog().filter(function (x) { return x.id === countryId; })[0];
    if (!c) return;
    var order = c.notes.map(function (n, i) { return { n: n, i: i }; });
    var used = {};
    var guessed = [];
    function guess(file) {
      var digits = (String(file.name).match(/\d+/g) || []);
      var cands = [];
      digits.forEach(function (d) { cands.push(d); });
      if (digits.length > 1) cands.push(digits.join(""));
      for (var i = 0; i < cands.length; i++) {
        var v = num(cands[i]);
        if (!v) continue;
        for (var j = 0; j < order.length; j++) {
          var n = order[j].n;
          if (!used[n.key] && Math.abs(num(n.value) - v) < 1e-6) { used[n.key] = true; return n.key; }
        }
      }
      return "";
    }
    files.forEach(function (f) { guessed.push(guess(f)); });
    // 没猜出来的，顺次分配给还没有照片的面额
    files.forEach(function (f, idx) {
      if (guessed[idx]) return;
      var pick = order.filter(function (x) { return !used[x.n.key] && !hasPhoto(x.n, state.owned[x.n.key]); })[0] ||
        order.filter(function (x) { return !used[x.n.key]; })[0];
      if (pick) { used[pick.n.key] = true; guessed[idx] = pick.n.key; }
    });
    var urls = files.map(function (f) { return URL.createObjectURL(f); });
    var rows = files.map(function (f, idx) {
      var opts = '<option value="">— 跳过这张 —</option>' + order.map(function (x) {
        var k = x.n.key;
        var sel = guessed[idx] === k ? " selected" : "";
        return '<option value="' + esc(k) + '"' + sel + ">No." + pad2(x.i + 1) + " · " + esc(x.n.label) + " " + esc(c.symbol || "") + (x.n.issuer ? " · " + esc(x.n.issuer) : "") + (hasPhoto(x.n, state.owned[k]) ? "（已有照片）" : "") + "</option>";
      }).join("");
      return '<div class="bp-row"><img class="bp-thumb" src="' + urls[idx] + '" alt="">' +
        '<div class="bp-info"><b>' + esc(f.name) + "</b>" +
        '<span class="bp-size">' + Math.max(1, Math.round(f.size / 1024)) + " KB</span>" +
        '<select data-bp="' + idx + '">' + opts + "</select></div></div>";
    }).join("");
    var html =
      '<div class="sheet-head"><div class="sh-title">批量加照片 <span class="sh-sub">' + esc(c.name) + " · " + files.length + " 张</span></div>" +
      '<button class="icon-btn js-close" aria-label="关闭">✕</button></div>' +
      '<p class="hint">按面额给每张照片选好位置（文件名里带面额数字会自动对上）。保存后会统一裁成 2:1 横版并显示在卡片上；照片只存在这台设备，不会上传或进仓库。还没收录的面额会自动标记为已收录。</p>' +
      '<div class="bp-list">' + rows + "</div>" +
      '<button class="btn btn-sun wide" id="bpSave">📷 保存照片</button>';
    openSheet(html, function () {
      $("#bpSave").addEventListener("click", function () {
        var picks = [];
        $all("#sheet select[data-bp]").forEach(function (sel) {
          var idx = Number(sel.getAttribute("data-bp"));
          var val = sel.value;
          if (val) picks.push({ idx: idx, key: val });
        });
        if (!picks.length) { toast("还没有选择要保存的照片"); return; }
        var done = 0;
        var chain = Promise.resolve();
        picks.forEach(function (p) {
          chain = chain.then(function () {
            return normalizePhoto(files[p.idx]).then(function (blob) {
              return photoPut(p.key, blob).then(function () {
                localPhotos.add(p.key);
                if (photoURLs.has(p.key)) { URL.revokeObjectURL(photoURLs.get(p.key)); photoURLs.delete(p.key); }
                if (!state.owned[p.key]) {
                  state.owned[p.key] = { date: today(), price: "", cond: "UNC", source: "", memo: "" };
                  if (state.want[p.key]) delete state.want[p.key];
                }
                done++;
              });
            }).catch(function () {});
          });
        });
        chain.then(function () {
          urls.forEach(function (u) { URL.revokeObjectURL(u); });
          save();
          closeSheet();
          if (currentView === "country" && currentCountryId) { renderCountry(currentCountryId); hydratePhotos($("#view-country")); }
          hydratePhotos($("#view-country"));
          toast("已添加 " + done + " 张照片 📷");
        });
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
    $all(".swatch", scope).forEach(function (b) {
      b.addEventListener("click", function () {
        $all(".swatch", scope).forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    });
  }

  function openAddNoteSheet(countryId) {
    var c = catalog().filter(function (x) { return x.id === countryId; })[0];
    if (!c) return;
    var html =
      '<div class="sheet-head"><div class="sh-title">添加面额 <span class="sh-sub">' + esc(c.name) + "</span></div>" +
      '<button class="icon-btn js-close" aria-label="关闭">✕</button></div>' +
      '<div class="form">' +
        '<label class="field"><span class="flabel">面额（如 500,000 或 50）</span><input id="aLabel" maxlength="20" placeholder="500,000" autocomplete="off"></label>' +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">排序数值（可空）</span><input id="aValue" type="number" inputmode="decimal" placeholder="自动从面额读取"></label>' +
          '<label class="field"><span class="flabel">材质</span><select id="aMat"><option value="">不标</option><option>纸</option><option>聚合物</option></select></label>' +
        "</div>" +
        '<div class="field-row">' +
          '<label class="field"><span class="flabel">发行方 / 版别（可空）</span><input id="aIssuer" maxlength="20" placeholder="如 汇丰"></label>' +
          '<label class="field check-field"><span class="flabel">标记</span><span class="check-line"><input id="aRare" type="checkbox"> 少见面额</span></label>' +
        "</div>" +
        '<div class="field"><span class="flabel">卡片配色</span><div class="swatches" id="aSwatches">' + swatchRow() + "</div></div>" +
        '<button class="btn btn-sun wide" id="aSave">＋ 添加</button>' +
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
        state.extraNotes[countryId].sort(function (a, b) { return num(a.value) - num(b.value); });
        save(); closeSheet(); refreshUnderlying(); toast("已添加面额");
      });
    });
  }

  /* ── 添加自定义地区 ── */
  function openAddCountrySheet() {
    var contOpts = dataContinents().map(function (ct) { return '<option value="' + ct.id + '">' + esc(ct.name) + "</option>"; }).join("");
    var html =
      '<div class="sheet-head"><div class="sh-title">添加自定义地区</div>' +
      '<button class="icon-btn js-close" aria-label="关闭">✕</button></div>' +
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
          '<label class="field"><span class="flabel">大洲</span><select id="cCont">' + contOpts + "</select></label>" +
        "</div>" +
        '<div class="field"><span class="flabel">主题色</span><div class="swatches" id="cSwatches">' + swatchRow() + "</div></div>" +
        '<button class="btn btn-sun wide" id="cSave">＋ 创建并去添加面额</button>' +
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
          continent: $("#cCont").value || "AS",
          flag: "🏳️",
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
    var avg = st.copies ? st.spent / st.copies : 0;

    var contRows = dataContinents().map(function (ct) {
      var b = st.byCont[ct.id] || { countries: 0, total: 0, owned: 0, completed: 0 };
      var p = b.total ? Math.round(b.owned / b.total * 100) : 0;
      return '<button class="pr-row" data-cont="' + ct.id + '">' +
        '<span class="pr-name">' + (CONT_EMOJI[ct.id] || "") + " " + esc(ct.name) + "</span>" +
        '<span class="pbar grow"><i style="width:' + p + '%"></i></span>' +
        '<span class="pr-count">' + b.owned + "/" + b.total + "</span>" +
        "</button>";
    }).join("");

    var recent = [];
    Object.keys(state.owned).forEach(function (key) {
      var f = st.index[key];
      if (!f) return;
      recent.push({ c: f.c, n: f.n, o: state.owned[key] });
    });
    recent.sort(function (a, b) { return String(b.o.date || "").localeCompare(String(a.o.date || "")); });
    var recentRows = recent.slice(0, 12).map(function (x) {
      return '<button class="rc-row" data-key="' + esc(x.n.key) + '" style="--tint:' + esc(x.c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(x.c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(x.c.name) + " " + esc(x.n.label) + " " + esc(x.c.symbol) + (x.n.issuer ? " · " + esc(x.n.issuer) : "") + "</span>" +
        '<span class="rc-meta">' + esc(x.o.date || "—") + (num(x.o.price) ? " · " + money(x.o.price) : "") + "</span>" +
        "</button>";
    }).join("");

    var wants = Object.keys(state.want || {}).filter(function (k) { return state.want[k] && !state.owned[k]; });
    var wantRows = wants.slice(0, 12).map(function (key) {
      var f = st.index[key];
      if (!f) return "";
      return '<button class="rc-row" data-key="' + esc(key) + '" style="--tint:' + esc(f.c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(f.c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(f.c.name) + " " + esc(f.n.label) + " " + esc(f.c.symbol) + "</span>" +
        '<span class="rc-meta">♡ 想要</span></button>';
    }).join("");

    var html =
      '<div class="hero">' +
        '<div class="hero-title">📊 收藏统计</div>' +
        '<div class="big-progress">' +
          '<div class="bp-num">' + pct + "<small>%</small></div>" +
          '<div class="pbar big"><i style="width:' + pct + '%"></i></div>' +
          '<div class="bp-sub">已收录 ' + st.owned + " / " + st.total + " 张 · 集齐 " + st.completed + " / " + st.countries + " 个地区</div>" +
        "</div>" +
        '<div class="stat-row">' +
          '<button type="button" class="stat" data-stat-act="spent" aria-label="查看花费明细"><b>' + money(st.spent) + "</b><span>累计花费 ›</span></button>" +
          '<button type="button" class="stat" data-stat-act="avg" aria-label="查看花费明细"><b>' + money(avg) + "</b><span>平均每张 ›</span></button>" +
          '<button type="button" class="stat" data-stat-act="done" aria-label="查看已集齐的地区"><b>' + st.completed + "</b><span>集齐地区 ›</span></button>" +
          '<button type="button" class="stat" data-stat-act="missing" aria-label="查看还缺的面额"><b>' + Math.max(0, st.total - st.owned) + "</b><span>还缺面额 ›</span></button>" +
        "</div>" +
      "</div>" +
      '<div class="panel"><h2>🗺️ 大洲进度</h2>' + contRows + "</div>" +
      (recentRows ? '<div class="panel"><h2>🕒 最近入手</h2>' + recentRows + "</div>" : '<div class="panel"><h2>🕒 最近入手</h2><div class="empty small"><span class="empty-emoji">✨</span>还没有收录记录，去图鉴里点亮第一张吧</div></div>') +
      (wantRows ? '<div class="panel"><h2>♡ 心愿单 <small>' + wants.length + " 张</small></h2>" + wantRows + "</div>" : "");

    var el = $("#view-stats");
    el.innerHTML = html;
    $all(".pr-row", el).forEach(function (btn) {
      btn.addEventListener("click", function () {
        homeCont = btn.getAttribute("data-cont");
        homeStatus = "all"; homeQuery = "";
        location.hash = "#/";
      });
    });
    $all(".rc-row", el).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-key");
        var i = key.indexOf(":");
        var cid = key.slice(0, i);
        location.hash = "#/c/" + encodeURIComponent(cid);
        setTimeout(function () { openNoteSheet(cid, key.slice(i + 1)); }, 80);
      });
    });
    $all(".hero .stat[data-stat-act]", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-stat-act");
        if (a === "spent" || a === "avg") openSpendSheet();
        else if (a === "done") openDoneSheet();
        else if (a === "missing") openMissingSheet();
      });
    });
  }

  function openCondHelp() {
    var rows = CONDS.map(function (c) {
      return '<div class="cond-help-row"><b>' + c + '</b><span>' + esc(COND_DESC[c] || "") + '</span></div>';
    }).join("");
    openSheet(
      '<div class="sheet-head"><div class="sh-title">品相等级说明</div><button class="icon-btn js-close" aria-label="关闭">✕</button></div>' +
      '<div class="cond-help">' + rows +
      '<p class="hint tiny">按国际通行标准从高到低：UNC（未流通，全新）→ AUNC（近未流通）→ XF（极美）→ VF（优美）→ F（美品）。按到手时卖家的描述选择即可；同一面额有多张时，每张可以各记各的品相。</p></div>',
      function () {}
    );
  }
  /* ───────── 统计磁贴：点开查看 ───────── */
  function statSheet(title, sub, body) {
    return '<div class="sheet-head"><div class="sh-title">' + title + ' <span class="sh-sub">' + esc(sub || "") + "</span></div>" +
      '<button class="icon-btn js-close" aria-label="关闭">✕</button></div>' + body + '<div style="height:10px"></div>';
  }
  function ownedList() {
    var st = catalogStats();
    var rows = [];
    Object.keys(state.owned).forEach(function (key) {
      var f = st.index[key]; if (!f) return;
      rows.push({ c: f.c, n: f.n, o: state.owned[key] });
    });
    return rows;
  }
  function spendOf(o) {
    return num(o.price) + ((o.extras || []).reduce(function (a, x) { return a + num(x.price); }, 0));
  }
  function bindNoteRows(root) {
    $all(".rc-row[data-key]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-key");
        var i = key.indexOf(":");
        var cid = key.slice(0, i), nid = key.slice(i + 1);
        closeSheet();
        location.hash = "#/c/" + encodeURIComponent(cid);
        setTimeout(function () { openNoteSheet(cid, nid); }, 90);
      });
    });
  }
  function openOwnedSheet() {
    var rows = ownedList();
    if (!rows.length) { toast("还没有收录任何纸币 — 去图鉴点一张吧"); return; }
    rows.sort(function (a, b) { return String(b.o.date || "").localeCompare(String(a.o.date || "")) || a.c.name.localeCompare(b.c.name, "zh"); });
    var body = rows.map(function (x) {
      return '<button class="rc-row" data-key="' + esc(x.n.key) + '" style="--tint:' + esc(x.c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(x.c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(x.c.name) + " " + esc(x.n.label) + " " + esc(x.c.symbol || "") + "</span>" +
        '<span class="rc-meta">' + esc(x.o.cond || "UNC") + (x.o.date ? " · " + esc(x.o.date) : "") + "</span></button>";
    }).join("");
    openSheet(statSheet("🗂️ 已收录的纸币", rows.length + " 张", body), function () { bindNoteRows($("#sheet")); });
  }
  function openSpendSheet() {
    var st = catalogStats();
    var rows = ownedList();
    if (!rows.length) { toast("还没有收录记录"); return; }
    var avg = st.copies ? st.spent / st.copies : 0;
    rows.sort(function (a, b) { return spendOf(b.o) - spendOf(a.o); });
    var top = '<div class="stat-row" style="margin-bottom:12px">' +
      '<div class="stat"><b>' + money(st.spent) + "</b><span>累计花费</span></div>" +
      '<div class="stat"><b>' + money(avg) + "</b><span>平均每张</span></div>" +
      '<div class="stat"><b>' + st.copies + "</b><span>实物张数</span></div></div>";
    var body = top + rows.map(function (x) {
      var p = spendOf(x.o);
      var n = 1 + ((x.o.extras && x.o.extras.length) || 0);
      return '<button class="rc-row" data-key="' + esc(x.n.key) + '" style="--tint:' + esc(x.c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(x.c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(x.c.name) + " " + esc(x.n.label) + " " + esc(x.c.symbol || "") + "</span>" +
        '<span class="rc-meta">' + (p ? money(p) : "未记价") + (n > 1 ? " · " + n + " 张" : "") + "</span></button>";
    }).join("");
    openSheet(statSheet("💰 花费明细", st.copies + " 张 · 平均 " + money(avg), body), function () { bindNoteRows($("#sheet")); });
  }
  function openWishSheet() {
    var st = catalogStats();
    var keys = Object.keys(state.want || {}).filter(function (k) { return state.want[k] && !state.owned[k]; });
    if (!keys.length) { toast("心愿单是空的 — 在面额详情里可以加心愿单"); return; }
    var body = keys.map(function (key) {
      var f = st.index[key]; if (!f) return "";
      return '<button class="rc-row" data-key="' + esc(key) + '" style="--tint:' + esc(f.c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(f.c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(f.c.name) + " " + esc(f.n.label) + " " + esc(f.c.symbol || "") + "</span>" +
        '<span class="rc-meta">♡ 想要</span></button>';
    }).join("");
    openSheet(statSheet("♡ 心愿单", keys.length + " 张", body), function () { bindNoteRows($("#sheet")); });
  }
  function openDoneSheet() {
    var st = catalogStats();
    var done = st.cat.filter(function (c) { return c._done; });
    if (!done.length) { toast("还没有集齐的地区 — 继续加油"); return; }
    var body = done.map(function (c) {
      return '<button class="rc-row js-cid" data-cid="' + esc(c.id) + '" style="--tint:' + esc(c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(c.name) + " · " + esc(c.en || "") + "</span>" +
        '<span class="rc-meta">⭐ ' + c._owned + "/" + c._req + "</span></button>";
    }).join("");
    openSheet(statSheet("⭐ 已集齐的地区", done.length + " 个", body), function () {
      $all(".js-cid", $("#sheet")).forEach(function (b) {
        b.addEventListener("click", function () { closeSheet(); location.hash = "#/c/" + encodeURIComponent(b.getAttribute("data-cid")); });
      });
    });
  }
  function openMissingSheet() {
    var st = catalogStats();
    var rows = [];
    st.cat.forEach(function (c) {
      var miss = (c._req || 0) - (c._owned || 0);
      if (miss > 0) rows.push({ c: c, miss: miss });
    });
    if (!rows.length) { toast("太厉害了，全部集齐！"); return; }
    rows.sort(function (a, b) { return b.miss - a.miss || a.c.name.localeCompare(b.c.name, "zh"); });
    var body = rows.map(function (x) {
      return '<button class="rc-row js-miss" data-cid="' + esc(x.c.id) + '" style="--tint:' + esc(x.c.tint || "#5ab8ff") + '">' +
        '<i class="rc-dot">' + flagHtml(x.c, "rc-flag") + "</i>" +
        '<span class="rc-name">' + esc(x.c.name) + " " + esc(x.c.symbol || "") + "</span>" +
        '<span class="rc-meta">缺 ' + x.miss + " / " + (x.c._req || 0) + "</span></button>";
    }).join("");
    openSheet(statSheet("🕳️ 还缺的面额", "按地区 · " + rows.length + " 个", body), function () {
      $all(".js-miss", $("#sheet")).forEach(function (b) {
        b.addEventListener("click", function () {
          var cid = b.getAttribute("data-cid");
          closeSheet();
          location.hash = "#/c/" + encodeURIComponent(cid);
          setTimeout(function () { countryFilter = "missing"; renderCountry(cid); }, 90);
        });
      });
    });
  }

  /* ───────── 设置 & 云同步 ───────── */
  function hex(buf) { return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
  async function credentials(pw) {
    var enc = new TextEncoder();
    var key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
    var bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(APP_SALT), iterations: 600000 }, key, 256);
    var token = hex(bits);
    var uid = hex(await crypto.subtle.digest("SHA-256", enc.encode(token)));
    var legacy = hex(await crypto.subtle.digest("SHA-256", enc.encode("notedex|" + pw))).slice(0, 40);
    return { uid: uid, token: token, legacy: legacy };
  }
  function renderSettings() {
    var logged = connected();
    var syncHtml;
    if (!SYNC_API) {
      syncHtml = '<p class="hint">尚未配置同步服务地址。部署 <code>worker/</code> 后，把地址填到 <code>assets/app.js</code> 顶部的 <code>SYNC_API</code>。</p>';
    } else if (!logged) {
      syncHtml =
        '<p class="hint">' + (sync.uid ? '检测到旧版连接。请用原口令重新连接，或先导出本机备份。' : '') + '输入至少 8 位的空间口令，建议使用较长的随机口令。口令仅在本机派生凭证，无法找回。云端数据未做端到端加密。</p>' +
        '<div class="sync-form"><input id="syncPw" type="password" autocomplete="new-password" placeholder="空间口令（至少 8 位）" maxlength="64">' +
        '<button class="btn btn-sun" id="syncGo">连接云端</button></div>' +
        '<p class="hint tiny">不需要云同步也完全可以离线用，数据只存在这台设备上。</p>';
    } else {
      syncHtml =
        '<div class="sync-status"><i class="led ' + (dirty || syncConflict ? "warn" : "ok") + '"></i>' +
        "<div><b>" + (syncConflict ? "同步冲突，需手动处理" : dirty ? "有待同步的改动" : "已连接云同步") + "</b><small>空间 " + esc(sync.uid.slice(0, 8)) + "… · 上次同步 " + fmtTime(sync.last) + "</small></div></div>" +
        '<div class="btn-row"><button class="btn btn-ghost" id="syncNow">立即同步</button><button class="btn btn-ghost danger" id="syncOff">断开连接</button></div>' +
        '<p class="hint tiny">换设备时输入同一个密码即可恢复。断开后本机数据保留。图片链接随收藏同步；本机上传的照片不同步。</p>';
    }

    // 「关于图鉴」里的数字全部从当前内置数据实时统计，避免改数据后文案过时
    var baseC = (window.NOTEDEX_DATA && window.NOTEDEX_DATA.countries) || [];
    var statTotal = 0, statLegacy = 0, statPhotos = 0, statPhotoRegions = 0;
    baseC.forEach(function (c) {
      var hasPhoto = false;
      (c.notes || []).forEach(function (n) {
        statTotal++;
        if (n.legacy) statLegacy++;
        if (n.img) { statPhotos++; hasPhoto = true; }
      });
      if (hasPhoto) statPhotoRegions++;
    });
    var statCurrent = statTotal - statLegacy;

    var hiddenCount = (state.hidden || []).length;
    var html =
      '<div class="hero compact"><div class="hero-title">⚙️ 设置</div></div>' +

      '<div class="panel"><h2>☁️ 云同步</h2>' + syncHtml + "</div>" +

      '<div class="panel"><h2>💾 数据备份</h2>' +
        '<div class="btn-row">' +
          '<button class="btn btn-ghost" id="expBtn">导出 JSON</button>' +
          '<button class="btn btn-ghost" id="impBtn">导入 JSON</button>' +
        "</div>" +
        '<input type="file" id="impFile" accept="application/json,.json" hidden>' +
        '<p class="hint tiny">私人条目文件可在连接同步空间后导入，合并时保留现有收藏。</p>' +
        (hiddenCount ? '<div class="btn-row"><button class="btn btn-ghost" id="restoreHidden">恢复已隐藏的 ' + hiddenCount + " 个预设面额</button></div>" : "") +
        '<p class="hint tiny">数据保存在这台设备的浏览器里，换设备 / 清缓存前记得导出备份。完整 JSON 备份包含本机上传的照片。导入完整备份会替换本机照片。</p>' +
        '<div class="btn-row"><button class="btn-text danger" id="clearBtn">清空本机数据</button></div>' +
      "</div>" +

      '<div class="panel about"><h2>📖 关于图鉴</h2>' +
        '<ul class="about-list">' +
          "<li><b>收录范围</b>：全世界 " + baseC.length + " 个国家和地区、" + statTotal + " 个纸币面额（现行流通 " + statCurrent + " + 往期版别 " + statLegacy + "，全部计入收藏张数；按 ISO 货币归并，欧元区、西非/中非法郎区等共用货币合并为一张地区卡）。</li>" +
          "<li><b>怎么算集齐</b>：每个地区分「现行版」和各「上一版」；<b>任意一个版本收齐，该地区就算集齐</b>（例如只收齐现行版或只收齐上一版都算），往期补遗/纪念钞不计入版本。</li>" +
          "<li><b>只按面额算</b>：同一版别内不区分年份与签名；纪念钞、硬币与辅币不计入。</li>" +
          "<li><b>少见面额</b>：标有「少见」的面额仍计入全套，但会单独提示（如老挝 500 基普、美国 2 美元、台湾 200 / 2,000 元）。</li>" +
          "<li><b>纸币照片</b>：内置 " + statPhotos + " 张参考照片，覆盖 " + statPhotoRegions + " 个国家/地区。来源与授权说明见 <code>assets/img/notes/CREDITS.json</code>。部分竖版纸币按阅读方向展示。也可在面额详情中添加本机照片或图片链接。</li>" +
          "<li><b>数据说明</b>：面额表整理自开源数据（mledoze/countries、iso4217-currencies-data）并人工校对部分地区，仅供参考；发现出入可在地区页自行增删面额。</li>" +
        "</ul>" +
        '<p class="hint tiny center">NoteDex · 开源动漫卡册风纸币图鉴 · MIT License</p>' +
      "</div>";

    var el = $("#view-settings");
    el.innerHTML = html;

    var go = el.querySelector("#syncGo");
    if (go) go.addEventListener("click", function () { connectSync(el.querySelector("#syncPw").value); });
    var pwInput = el.querySelector("#syncPw");
    if (pwInput) pwInput.addEventListener("keydown", function (e) { if (e.key === "Enter") connectSync(pwInput.value); });
    var now = el.querySelector("#syncNow");
    if (now) now.addEventListener("click", function () { syncNow({}); });
    var off = el.querySelector("#syncOff");
    if (off) off.addEventListener("click", function () {
      if (!confirm("断开云同步？本机数据会保留，重新连接需再输入同一个密码。")) return;
      sync = { uid: "", token: "", rev: null, syncedAt: null, last: 0 }; syncConflict = false; dirty = false; saveSync(); updateLed(); renderSettings(); toast("已断开云同步");
    });
    el.querySelector("#expBtn").addEventListener("click", exportJSON);
    el.querySelector("#impBtn").addEventListener("click", function () { el.querySelector("#impFile").click(); });
    el.querySelector("#impFile").addEventListener("change", importJSON);
    var rh = el.querySelector("#restoreHidden");
    if (rh) rh.addEventListener("click", function () {
      state.hidden = [];
      save(); renderSettings(); toast("已恢复全部预设面额");
    });
    el.querySelector("#clearBtn").addEventListener("click", function () {
      var msg = connected()
        ? "清空这台设备上的全部收藏记录和本机照片？云端收藏不受影响，下次同步时会重新拉回来。"
        : "清空这台设备上的全部收藏记录和本机照片？此操作不可撤销。";
      if (!confirm(msg)) return;
      clearTimeout(pushTimer);
      state = newState();
      invalidateStats();
      try { localStorage.removeItem(LS_STATE); } catch (e) {}
      dirty = false;
      photoURLs.forEach(function (u) { URL.revokeObjectURL(u); });
      photoURLs.clear();
      localPhotos.clear();
      photoClearAll().then(function (ok) {
        updateLed();
        renderSettings();
        toast(ok ? "已清空本机数据" : "收藏已清空，但本机照片未能全部删除");
      });
    });
  }

  async function connectSync(pw) {
    pw = String(pw || "");
    if (pw.length < SYNC_PW_MIN) { toast("空间口令至少 " + SYNC_PW_MIN + " 位"); return; }
    if (!window.crypto || !crypto.subtle) { toast("需要通过 https 或 localhost 打开才能连接云端"); return; }
    try {
      toast("正在派生空间凭证…");
      var c = await credentials(pw);
      sync = { uid: c.uid, token: c.token, rev: null, syncedAt: null, last: 0 };
      syncConflict = false;
      saveSync(); updateLed();
      await syncNow({ onLogin: true, legacy: c.legacy });
    } catch (e) { toast("连接失败，请检查浏览器和网络"); }
    if (currentView === "settings") renderSettings();
  }
  function setLed(kind, text) {
    var dot = $("#syncLedDot"), t = $("#syncLedTxt");
    if (!dot) return;
    dot.className = "led " + kind;
    t.textContent = text;
  }
  function updateLed() {
    if (!connected() || !SYNC_API) { setLed("off", "本地"); return; }
    if (pushing) { setLed("sync", "同步中"); return; }
    if (syncConflict) { setLed("warn", "同步冲突"); return; }
    if (dirty) { setLed("warn", "待同步"); return; }
    setLed("ok", "已同步");
  }

  var pushTimer = null;
  function queuePush() {
    if (!connected() || !SYNC_API || syncConflict) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      if (navigator.onLine === false) { updateLed(); return; }
      syncNow({ silent: true });
    }, 1200);
  }
  function syncHeaders(session, extra) {
    return Object.assign({ "X-User": session.uid, "X-Token": session.token }, extra || {});
  }
  async function syncNow(opts) {
    opts = opts || {};
    if (!connected() || !SYNC_API) { if (!opts.silent) toast("未连接云同步"); return false; }
    if (pushing) return false;
    if (navigator.onLine === false) { dirty = true; updateLed(); if (!opts.silent) toast("当前离线，联网后会自动同步"); return false; }
    var session = sync, base = SYNC_API.replace(/\/+$/, ""), requeue = false;
    function active() { return sync === session && connected(); }
    function markConflict() {
      syncConflict = true; dirty = true;
      if (!opts.silent) toast("同步冲突，请在设置中再次同步并选择版本");
    }
    pushing = true; updateLed();
    try {
      var res = await fetch(base + "/api/state", { headers: syncHeaders(session), cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var remote = await res.json();
      if (!active()) return false;
      if (!Number.isSafeInteger(remote.revision) || remote.revision < 0 || (remote.revision && (!remote.state || remote.state.v !== 1))) throw new Error("云端格式错误");
      if (!remote.revision && opts.legacy) {
        var old = await fetch(base + "/api/legacy", { headers: { "X-User": opts.legacy }, cache: "no-store" });
        if (!active()) return false;
        if (old.ok) {
          var legacy = await old.json();
          if (legacy && legacy.v === 1 && confirm("发现旧版云端收藏。确定载入旧版数据？取消将保留本机数据。")) {
            state = normalizeState(legacy); save({ noSync: true }); route();
          }
        } else if (old.status !== 404) throw new Error("旧版空间检查失败");
      }
      var localChanged = session.syncedAt === null ? state.updatedAt > 0 : state.updatedAt !== session.syncedAt;
      var remoteChanged = session.rev === null ? remote.revision > 0 : remote.revision !== session.rev;
      if (remote.revision && remoteChanged && localChanged && JSON.stringify(state) !== JSON.stringify(remote.state)) {
        if (opts.silent) { markConflict(); return false; }
        if (confirm("本机和云端都有改动。确定载入云端版本？本机改动将被替换。")) {
          state = normalizeState(remote.state); invalidateStats();
          try { localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) { storageFailed(e); }
          session.rev = remote.revision; session.syncedAt = state.updatedAt; session.last = Date.now();
          dirty = false; syncConflict = false; saveSync(); route(); toast("已载入云端版本"); return true;
        }
        if (!confirm("保留本机并覆盖云端版本？此操作会替换云端收藏。")) { markConflict(); return false; }
      } else if (remote.revision && remoteChanged && !localChanged) {
        state = normalizeState(remote.state); invalidateStats();
        try { localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) { storageFailed(e); }
        session.rev = remote.revision; session.syncedAt = state.updatedAt; session.last = Date.now();
        dirty = false; syncConflict = false; saveSync(); route();
        if (!opts.silent) toast("已从云端同步"); return true;
      }
      if (remote.revision && JSON.stringify(state) === JSON.stringify(remote.state)) {
        session.rev = remote.revision; session.syncedAt = state.updatedAt; session.last = Date.now();
        dirty = false; syncConflict = false; saveSync();
        if (!opts.silent) toast("已同步"); return true;
      }
      var sending = JSON.stringify(state), sentAt = state.updatedAt;
      var put = await fetch(base + "/api/state", {
        method: "POST", headers: syncHeaders(session, { "Content-Type": "application/json", "X-Revision": String(remote.revision) }), body: sending
      });
      if (!active()) return false;
      if (put.status === 409) { markConflict(); return false; }
      if (!put.ok) throw new Error("HTTP " + put.status);
      var result = await put.json();
      if (!Number.isSafeInteger(result.revision)) throw new Error("云端格式错误");
      session.rev = result.revision; session.syncedAt = sentAt; session.last = Date.now();
      dirty = JSON.stringify(state) !== sending; syncConflict = false; requeue = dirty; saveSync();
      if (!opts.silent) toast("已同步到云端"); return true;
    } catch (e) {
      if (active()) { dirty = true; if (!opts.silent) toast("同步失败：" + (e.message || "网络错误")); }
      return false;
    } finally {
      pushing = false; updateLed();
      if (requeue && active()) queuePush();
    }
  }

  /* ───────── 导入导出 ───────── */
  var BACKUP_MAX = 64 * 1024 * 1024;
  function photoEntries() {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("photos", "readonly"), store = tx.objectStore("photos");
        var keys = store.getAllKeys(), values = store.getAll();
        tx.oncomplete = function () { resolve(keys.result.map(function (k, i) { return [k, values.result[i]]; })); };
        tx.onerror = tx.onabort = function () { reject(tx.error || new Error("IndexedDB")); };
      });
    });
  }
  function blobDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(reader.error || new Error("读取照片失败")); };
      reader.readAsDataURL(blob);
    });
  }
  async function exportJSON() {
    try {
      var entries = await photoEntries(), photos = {};
      for (var i = 0; i < entries.length; i++) {
        if (validKey(entries[i][0]) && entries[i][1] instanceof Blob) {
          photos[entries[i][0]] = await blobDataURL(entries[i][1]);
        }
      }
      var data = JSON.stringify({ format: "notedex-backup", version: 2, state: state, photos: photos });
      var blob = new Blob([data], { type: "application/json" });
      if (blob.size > BACKUP_MAX) { toast("备份超过 64 MB，请先减少本机照片"); return; }
      var url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = "notedex-backup-" + today() + ".json";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast("已导出收藏和本机照片");
    } catch (e) { toast("导出失败，请检查浏览器存储权限"); }
  }
  function decodeBackupPhotos(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("照片格式错误");
    var keys = Object.keys(raw);
    if (keys.length > 20000) throw new Error("照片数量过多");
    return keys.map(function (key) {
      var match = typeof raw[key] === "string" && raw[key].match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]*={0,2})$/);
      if (!validKey(key) || !match || match[2].length > 3 * 1024 * 1024) throw new Error("照片格式错误");
      var binary = atob(match[2]), bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return [key, new Blob([bytes], { type: "image/" + match[1] })];
    });
  }
  function restorePhotos(entries) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("photos", "readwrite"), store = tx.objectStore("photos");
        store.clear();
        entries.forEach(function (entry) { store.put(entry[1], entry[0]); });
        tx.oncomplete = function () {
          photoURLs.forEach(function (url) { URL.revokeObjectURL(url); });
          photoURLs.clear(); localPhotos.clear();
          entries.forEach(function (entry) { localPhotos.add(entry[0]); });
          resolve();
        };
        tx.onerror = tx.onabort = function () { reject(tx.error || new Error("IndexedDB")); };
      });
    });
  }
  async function importJSON(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    try {
      if (file.size > BACKUP_MAX) throw new Error("备份超过 64 MB");
      var raw = JSON.parse(await file.text()), full = raw && raw.format === "notedex-backup" && raw.version === 2;
      if (raw && raw.format === "notedex-private-item" && raw.version === 1) {
        if (!connected()) throw new Error("请先连接你的同步空间");
        var cid = raw.countryId, note = cleanNote(raw.note);
        if (!COUNTRY_ID_RE.test(cid || "") || !note ||
            !(window.NOTEDEX_DATA.countries || []).some(function (c) { return c.id === cid; })) throw new Error("私人条目格式错误");
        var list = state.extraNotes[cid] || [];
        if (list.some(function (n) { return n.id === note.id; }) ||
            window.NOTEDEX_DATA.countries.some(function (c) { return c.id === cid && c.notes.some(function (n) { return n.id === note.id; }); })) {
          toast("该条目已存在，未覆盖"); return;
        }
        if (!confirm("将此私人条目加入当前同步空间？现有收藏会保留。")) return;
        if (!state.extraNotes[cid]) state.extraNotes[cid] = [];
        state.extraNotes[cid].push(note);
        save(); route(); toast("私人条目已加入当前同步空间"); return;
      }
      var incoming = full ? raw.state : raw;
      if (!incoming || incoming.v !== 1 || !incoming.owned || typeof incoming.owned !== "object" || Array.isArray(incoming.owned)) throw new Error("格式错误");
      var normalized = normalizeState(incoming), entries = full ? decodeBackupPhotos(raw.photos) : null;
      if (!confirm(full ? "导入会替换本机收藏和照片，确定？" : "导入会替换本机收藏，现有本机照片保留，确定？")) return;
      if (entries) await restorePhotos(entries);
      state = normalized; save(); route(); toast("已导入备份");
    } catch (e) { toast("导入失败：" + (e.message || "文件格式错误")); }
    finally { ev.target.value = ""; }
  }

  /* ───────── 启动 ───────── */
  function boot() {
    $(".skip-link").addEventListener("click", function (e) {
      e.preventDefault();
      $("#app").focus();
      $("#app").scrollIntoView();
    });
    window.addEventListener("hashchange", function () { closeSheet(); closeLightbox(); route(); });
    $("#sheetBackdrop").addEventListener("click", closeSheet);
    $("#lbClose").addEventListener("click", closeLightbox);
    $("#lightbox").addEventListener("click", function (ev) { if (ev.target.id === "lightbox") closeLightbox(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { if (!$("#lightbox").hidden) closeLightbox(); else closeSheet(); return; }
      if (e.key === "Tab" && sheetOpen && $("#lightbox").hidden) {
        var box = $("#sheet");
        var items = $all('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(function (el) {
          return !el.disabled && el.offsetParent !== null;
        });
        if (!items.length) { e.preventDefault(); box.focus(); return; }
        var first = items[0], last = items[items.length - 1];
        if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // 400w 缩略图缺失时回退到 640w 原图
    document.addEventListener("error", function (ev) {
      var img = ev.target;
      if (!img || img.tagName !== "IMG") return;
      var fb = img.getAttribute("data-fallback");
      if (!fb) return;
      img.removeAttribute("data-fallback");
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.src = fb;
    }, true);
    // 其他标签页写入 localStorage 时同步状态，避免各标签页内存状态互相覆盖
    window.addEventListener("storage", function (ev) {
      if (ev.key === LS_STATE) {
        var incoming;
        try { incoming = normalizeState(JSON.parse(ev.newValue || "null")); } catch (e) { return; }
        if (incoming.updatedAt <= state.updatedAt) return;
        clearTimeout(pushTimer);
        state = incoming;
        invalidateStats();
        dirty = false;
        updateLed();
        if (sheetOpen) closeSheet(); else refreshUnderlying();
        if (currentView === "settings") renderSettings();
        toast("已载入其他标签页的最新改动");
      } else if (ev.key === LS_SYNC) {
        sync = loadSync();
        updateLed();
        if (currentView === "settings") renderSettings();
      }
    });
    window.addEventListener("online", function () { updateLed(); if (connected()) syncNow({ silent: true }); });
    window.addEventListener("offline", function () { updateLed(); });

    // 即使 IndexedDB 被其他标签页占用/不可用，也不能卡住首屏渲染；晚到的照片 key 需要补一次渲染
    var keysLoaded = false;
    var photoKeys = loadLocalPhotoKeys().then(function () { keysLoaded = true; });
    var idbReady = Promise.race([
      photoKeys,
      new Promise(function (res) { setTimeout(res, 800); })
    ]);
    idbReady.then(function () {
      var late = !keysLoaded;
      route();
      updateLed();
      if (connected() && SYNC_API) syncNow({ silent: true });
      if (late) photoKeys.then(function () {
        refreshUnderlying();
        if (currentView === "settings") renderSettings();
        hydratePhotos(document);
      });
    });

    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      window.addEventListener("load", function () {
        var hadController = !!navigator.serviceWorker.controller;
        var reloaded = false;
        // 新的 Service Worker 接管后自动刷新一次，避免一直停留在旧缓存版本
        navigator.serviceWorker.addEventListener("controllerchange", function () {
          if (!hadController || reloaded) return;
          reloaded = true;
          location.reload();
        });
        navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(function (reg) {
          if (reg && reg.update) reg.update().catch(function () {});
        }).catch(function () {});
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
