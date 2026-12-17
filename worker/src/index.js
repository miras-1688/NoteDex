/**
 * NoteDex · Cloudflare Worker（云同步）
 * KV 绑定名：NOTES
 *
 * 接口：
 *   GET  /api/state   读取当前空间的状态 JSON（X-User 头 = 空间 ID）
 *   POST /api/state   覆盖写入状态 JSON
 *   OPTIONS 预检
 *
 * 空间 ID 由前端用「密码」经 SHA-256 派生，密码本身不上传。
 * 可选机密：SHARED_KEY（保护 /api/*，用 `npx wrangler secret put SHARED_KEY` 设置，
 * 并在前端请求头里带上 X-Key；普通自用不需要）。
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Key, X-User",
  "Access-Control-Max-Age": "86400"
};

const MAX_BYTES = 512 * 1024; // 512 KB 足够存一份图鉴 JSON

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function sameSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    if (!path.startsWith("/api/")) return json({ error: "not found" }, 404);

    // 每个空间一个命名空间：X-User = sha256("notedex|密码") 的前 40 位十六进制
    const uid = (request.headers.get("X-User") || "").toLowerCase();
    if (!/^[a-f0-9]{16,64}$/.test(uid)) return json({ error: "no user" }, 401);
    if (env.SHARED_KEY && !sameSecret(request.headers.get("X-Key"), env.SHARED_KEY)) {
      return json({ error: "bad key" }, 403);
    }

    const key = "u" + uid + ":state";

    try {
      if (path === "/api/state") {
        if (request.method === "GET") {
          const s = await env.NOTES.get(key);
          return new Response(s || "{}", {
            headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
          });
        }
        if (request.method === "POST") {
          const body = await request.text();
          if (body.length > MAX_BYTES) return json({ error: "too large" }, 413);
          JSON.parse(body); // 只接受合法 JSON
          await env.NOTES.put(key, body);
          return json({ ok: true });
        }
        return json({ error: "method" }, 405);
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: String((e && e.message) || e) }, 500);
    }
  }
};
