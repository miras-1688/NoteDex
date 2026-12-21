/* NoteDex 离线壳：页面与静态资源都走「网络优先，失败回退缓存」，保证更新后立刻生效；个人数据在 localStorage / 同步 API，不进缓存 */
const CACHE_NAME = "notedex-shell-v80";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/app.css",
  "./assets/app.js",
  "./assets/data.js",
  "./assets/fonts/fonts.css",
  "./assets/app.ico",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("notedex-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // 只接管本站静态资源；同步 API、字体 CDN 等直接走网络
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    const network = fetch(request, { cache: "no-store" }).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
      }
      return response;
    });
    event.respondWith(network.catch(() => caches.match("./index.html")));
    return;
  }

  const basePath = new URL("./", self.location.href).pathname;
  const isAsset = url.pathname.startsWith(basePath + "assets/") ||
    SHELL.some((path) => new URL(path, self.location.href).pathname === url.pathname);
  if (!isAsset) return;

  // 网络优先：在线时永远拿最新文件并更新缓存；离线时回退缓存
  event.respondWith(
    fetch(request, { cache: "no-cache" }).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request, { ignoreSearch: true }))
  );
});
