// Serve the local NoteDex interface on loopback only.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = fs.realpathSync(path.resolve(__dirname, ".."));
const port = Number(process.env.NOTEDEX_PORT || 18765);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2"
};
http.createServer((req, res) => {
  const finish = (code, body) => { res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }); res.end(body); };
  if (req.headers.host !== "127.0.0.1:" + port && req.headers.host !== "localhost:" + port) return finish(403, "Forbidden");
  if (req.method !== "GET" && req.method !== "HEAD") return finish(405, "Method not allowed");
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1:" + port).pathname); }
  catch { return finish(400, "Bad request"); }
  if (pathname === "/__notedex_health") return finish(200, "notedex-local-v1");
  const rel = pathname === "/" ? "index.html" : pathname.slice(1);
  if (!["index.html", "sw.js", "manifest.webmanifest"].includes(rel) &&
      !/^assets\/[A-Za-z0-9_./-]+$/.test(rel)) return finish(404, "Not found");
  if (rel.split("/").some(part => part === ".." || part.startsWith("."))) return finish(403, "Forbidden");
  const file = path.resolve(root, rel);
  fs.realpath(file, (err, real) => {
    if (err || !real.startsWith(root + path.sep)) return finish(404, "Not found");
    const type = types[path.extname(real).toLowerCase()];
    if (!type) return finish(404, "Not found");
    fs.stat(real, (err, stat) => {
      if (err || !stat.isFile()) return finish(404, "Not found");
      res.writeHead(200, { "Content-Type": type, "Content-Length": stat.size,
        "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(real).on("error", () => res.destroy()).pipe(res);
    });
  });
}).on("error", () => process.exit(1)).listen(port, "127.0.0.1");
