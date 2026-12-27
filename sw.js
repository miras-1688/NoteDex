/* NoteDex 离线壳
 * 页面壳与代码：缓存优先 + 后台刷新（下一次打开生效），离线回退缓存
 * 图片 / 国旗 / 字体：独立长期缓存（7 天内直接命中，过期后台更新），不随程序版本清理
 * 个人数据在 localStorage / 同步 API，本机照片在 IndexedDB，均不进 Cache Storage
 */
const SHELL_VERSION = "notedex-shell-v99";
const ASSET_CACHE = "notedex-assets-v1";
const ASSET_TTL = 7 * 24 * 60 * 60 * 1000;
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/app.css?v=99",
  "./assets/app.js?v=99",
  "./assets/data.js?v=99",
  "./assets/fonts/fonts.css?v=99",
  "./assets/app.ico",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];
const SCOPE = new URL("./", self.location.href).pathname;

function isFresh(res) {
  const d = Date.parse(res.headers.get("date") || "");
  return isFinite(d) && Date.now() - d < ASSET_TTL;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("notedex-shell-") && key !== SHELL_VERSION)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 导航：网络优先，离线回退 index.html
  if (request.mode === "navigate") {
    const work = fetch(request, { cache: "no-store" }).then(async (response) => {
      if (response.ok) {
        const copy = response.clone();
        const cache = await caches.open(SHELL_VERSION);
        await cache.put("./index.html", copy);
      }
      return response;
    });
    event.waitUntil(work.catch(() => {}));
    event.respondWith(work.catch(async () => (await caches.match("./index.html")) ||
      new Response("NoteDex 离线缓存尚未就绪", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })));
    return;
  }

  const isAsset = url.pathname.startsWith(SCOPE + "assets/img/") ||
    url.pathname.startsWith(SCOPE + "assets/flags/") ||
    (url.pathname.startsWith(SCOPE + "assets/fonts/") && url.pathname.endsWith(".woff2"));

  // 图片 / 国旗 / 字体：缓存优先；缓存超过 TTL 时后台更新，不阻塞本次加载
  if (isAsset) {
    event.waitUntil((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const cached = await cache.match(request);
      if (!cached || isFresh(cached)) return;
      try {
        const res = await fetch(request, { cache: "no-cache" });
        if (res && res.ok) await cache.put(request, res);
      } catch (e) {}
    })());
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const res = await fetch(request);
        if (res && res.ok) {
          const copy = res.clone();
          await cache.put(request, copy);
        }
        return res;
      } catch (err) {
        const again = await cache.match(request);
        if (again) return again;
        throw err;
      }
    })());
    return;
  }

  const isShell = url.pathname.startsWith(SCOPE + "assets/") ||
    SHELL.some((p) => new URL(p, self.location.href).pathname === url.pathname);
  if (!isShell) return;

  // Versioned files are populated at install or on first request.
  if (url.searchParams.has("v")) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;
      const res = await fetch(request);
      if (res.ok) await cache.put(request, res.clone());
      return res;
    })());
    return;
  }
  // 页面壳与代码：先返回缓存，同时后台拿最新文件写入缓存
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_VERSION);
    const cached = await cache.match(request);
    if (!cached) return;
    try {
      const res = await fetch(request, { cache: "no-cache" });
      if (res && res.ok) await cache.put(request, res);
    } catch (e) {}
  })());
  event.respondWith((async () => {
    const cache = await caches.open(SHELL_VERSION);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const res = await fetch(request);
      if (res && res.ok) {
        const copy = res.clone();
        await cache.put(request, copy);
      }
      return res;
    } catch (err) {
      const fallback = await caches.match(request);
      if (fallback) return fallback;
      throw err;
    }
  })());
});
