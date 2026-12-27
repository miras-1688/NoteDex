import test from "node:test";
import assert from "node:assert/strict";
import worker, { NoteDexSpace } from "../worker/src/index.js";

const token = "a".repeat(64);
const uid = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), x => x.toString(16).padStart(2, "0")).join("");
const state = { v: 1, updatedAt: 1, owned: {} };
function environment() {
  const spaces = new Map();
  return {
    RATE_LIMITER: { limit: async () => ({ success: true }) },
    SPACES: {
      idFromName: x => x,
      get(id) {
        if (!spaces.has(id)) {
          const values = new Map();
          let queue = Promise.resolve();
          const storage = {
            get: async k => values.get(k),
            put: async (k, v) => { values.set(k, v); },
            transaction(fn) {
              const next = queue.then(() => fn({
                get: async k => values.get(k),
                put: async (k, v) => { values.set(k, v); }
              }));
              queue = next.catch(() => {});
              return next;
            }
          };
          spaces.set(id, new NoteDexSpace({ storage }));
        }
        return spaces.get(id);
      }
    }
  };
}
function request(env, method = "GET", body, headers = {}, path = "/api/state") {
  return worker.fetch(new Request("https://example.test" + path, {
    method, headers: { "X-User": uid, "X-Token": token, ...headers },
    ...(body === undefined ? {} : { body })
  }), env);
}
test("requires the matching secret token", async () => {
  assert.equal((await request(environment(), "GET", undefined, { "X-Token": "b".repeat(64) })).status, 401);
  assert.equal((await request(environment())).status, 200);
});
test("concurrent writes use revisions", async () => {
  const env = environment();
  const headers = { "X-Revision": "0" };
  const results = await Promise.all([
    request(env, "POST", JSON.stringify(state), headers),
    request(env, "POST", JSON.stringify({ ...state, updatedAt: 2 }), headers)
  ]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const entry = await (await request(env)).json();
  assert.equal(entry.revision, 1);
  assert.equal((await request(env, "POST", JSON.stringify(state), { "X-Revision": "1" })).status, 200);
});
test("rejects invalid JSON, invalid state and oversized UTF-8 bodies", async () => {
  const env = environment(), h = { "X-Revision": "0" };
  assert.equal((await request(env, "POST", "{", h)).status, 400);
  assert.equal((await request(env, "POST", "null", h)).status, 400);
  assert.equal((await request(env, "POST", JSON.stringify({ ...state, memo: "汉".repeat(200000) }), h)).status, 413);
  assert.equal((await request(env, "POST", JSON.stringify(state))).status, 400);
});
test("rate limiting and legacy access are enforced", async () => {
  const env = environment();
  env.RATE_LIMITER.limit = async () => ({ success: false });
  assert.equal((await request(env)).status, 429);
  assert.equal((await request(environment(), "GET", undefined, { "X-User": "a".repeat(40) }, "/api/legacy")).status, 404);
});
