// NoteDex sync v2. Each space is addressed by SHA-256 of its secret token.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-User, X-Token, X-Revision",
  "Access-Control-Max-Age": "86400"
};
const MAX_BYTES = 512 * 1024;
const HEX64 = /^[a-f0-9]{64}$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function equalHex(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function digest(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

// Bound the stream before decoding, including chunked requests.
async function readBody(request) {
  const length = request.headers.get("Content-Length");
  if (length && Number(length) > MAX_BYTES) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function validState(value) {
  return value && value.v === 1 && value.owned && typeof value.owned === "object" &&
    !Array.isArray(value.owned) && Number.isFinite(value.updatedAt) && value.updatedAt >= 0;
}

// One object per space. The transaction makes revision checks and writes atomic.
export class NoteDexSpace {
  constructor(ctx) { this.storage = ctx.storage; }
  async fetch(request) {
    if (request.method === "GET") {
      const entry = await this.storage.get("entry");
      return json(entry || { revision: 0, state: null });
    }
    if (request.method !== "POST") return json({ error: "method" }, 405);
    const revision = Number(request.headers.get("X-Revision"));
    const state = await request.json();
    if (!Number.isSafeInteger(revision) || revision < 0 || !validState(state)) return json({ error: "invalid state" }, 400);
    const result = await this.storage.transaction(async () => {
      const old = await this.storage.get("entry");
      const current = old ? old.revision : 0;
      if (current !== revision) return null;
      const next = { revision: current + 1, state };
      await this.storage.put("entry", next);
      return next;
    });
    return result ? json({ revision: result.revision }) : json({ error: "revision conflict" }, 409);
  }
}

export default {
  async fetch(request, env) {
    try {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
      const path = new URL(request.url).pathname;
      if (path !== "/api/state" && path !== "/api/legacy") return json({ error: "not found" }, 404);
      if (!env.RATE_LIMITER) return json({ error: "rate limiter not configured" }, 503);
      // Approximate per-IP limit also covers unauthenticated attempts.
      const limit = await env.RATE_LIMITER.limit({ key: request.headers.get("CF-Connecting-IP") || "local" });
      if (!limit.success) return json({ error: "rate limited" }, 429);
      const uid = request.headers.get("X-User") || "";
      if (path === "/api/legacy") {
        if (request.method !== "GET" || env.ALLOW_LEGACY_SYNC !== "true" || !env.NOTES) return json({ error: "not found" }, 404);
        if (!/^[a-f0-9]{40}$/.test(uid)) return json({ error: "unauthorized" }, 401);
        const old = await env.NOTES.get("u" + uid + ":state");
        return old ? new Response(old, { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } }) : json({ error: "not found" }, 404);
      }
      if (request.method !== "GET" && request.method !== "POST") return json({ error: "method" }, 405);
      const token = request.headers.get("X-Token") || "";
      if (!HEX64.test(uid) || !HEX64.test(token) || !equalHex(await digest(token), uid)) return json({ error: "unauthorized" }, 401);
      if (!env.SPACES) return json({ error: "storage not configured" }, 503);
      const headers = new Headers();
      let body;
      if (request.method === "POST") {
        const revision = request.headers.get("X-Revision");
        if (!revision || !/^(0|[1-9]\d{0,14})$/.test(revision)) return json({ error: "revision required" }, 400);
        try { body = await readBody(request); }
        catch { return json({ error: "invalid encoding" }, 400); }
        if (body === null) return json({ error: "too large" }, 413);
        try { if (!validState(JSON.parse(body))) return json({ error: "invalid state" }, 400); }
        catch { return json({ error: "invalid JSON" }, 400); }
        headers.set("X-Revision", revision);
        headers.set("Content-Type", "application/json");
      }
      const space = env.SPACES.get(env.SPACES.idFromName(uid));
      return await space.fetch(new Request("https://space/state", { method: request.method, headers, body }));
    } catch {
      return json({ error: "service unavailable" }, 500);
    }
  }
};
