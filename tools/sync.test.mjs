import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const app = fs.readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
const source = app.slice(app.indexOf("  function syncHeaders("), app.indexOf("  /* ───────── 导入导出"));
function setup(fetch) {
  const ctx = {
    SYNC_API: "https://example.test", sync: { uid: "u", token: "t", rev: 1, syncedAt: 10 },
    state: { v: 1, updatedAt: 20, owned: {} }, navigator: { onLine: true },
    pushing: false, dirty: true, syncConflict: false, fetch,
    connected: () => true, toast() {}, updateLed() {}, saveSync() {}, queuePush() {},
    normalizeState: x => x, invalidateStats() {}, route() {}, confirm: () => false,
    localStorage: { setItem() {} }, storageFailed() {}, Date
  };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  return ctx;
}
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
test("background sync preserves local changes on conflict", async () => {
  let calls = 0;
  const ctx = setup(async () => { calls++; return response({ revision: 2, state: { v: 1, updatedAt: 30, owned: {} } }); });
  assert.equal(await ctx.syncNow({ silent: true }), false);
  assert.equal(ctx.state.updatedAt, 20);
  assert.equal(ctx.syncConflict, true);
  assert.equal(calls, 1);
});
test("unchanged local state adopts a newer remote revision", async () => {
  const ctx = setup(async () => response({ revision: 2, state: { v: 1, updatedAt: 30, owned: {} } }));
  ctx.state.updatedAt = 10;
  assert.equal(await ctx.syncNow({ silent: true }), true);
  assert.equal(ctx.state.updatedAt, 30);
  assert.equal(ctx.sync.rev, 2);
});
test("a write conflict retains local state", async () => {
  const ctx = setup(async (_, options) => options.method === "POST"
    ? response({}, 409) : response({ revision: 1, state: { v: 1, updatedAt: 10, owned: {} } }));
  assert.equal(await ctx.syncNow({ silent: true }), false);
  assert.equal(ctx.syncConflict, true);
  assert.equal(ctx.state.updatedAt, 20);
});
test("disconnecting during a request prevents a later write", async () => {
  let finish, calls = 0;
  const ctx = setup(async () => { calls++; return new Promise(r => { finish = r; }); });
  const pending = ctx.syncNow({ silent: true });
  ctx.sync = { uid: "", token: "" };
  finish(response({ revision: 1, state: { v: 1, updatedAt: 10, owned: {} } }));
  assert.equal(await pending, false);
  assert.equal(calls, 1);
});
