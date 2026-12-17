/* NoteDex 离线壳：静态资源走缓存优先 + 后台刷新；个人数据在 localStorage / 同步 API，不进缓存 */
const CACHE_NAME = "notedex-shell-v10";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/app.css",
  "./assets/app.js",
  "./assets/data.js",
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
    const network = fetch(request).then((response) => {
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

  const cached = caches.match(request, { ignoreSearch: true });
  const refresh = fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(() => null);

  event.waitUntil(refresh.then(() => undefined));
  event.respondWith(
    cached.then((response) => response || refresh).then((response) => response || Response.error())
  );
});
