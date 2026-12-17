// 本地预览截图脚本（开发用，不参与站点运行）
// 需要：先启动 headless Edge 带 --remote-debugging-port=9223，且本地 http 服务在 8899
import fs from "node:fs";

const BASE = process.env.CDP_PORT ? "http://127.0.0.1:" + process.env.CDP_PORT : "http://127.0.0.1:9223";
const SITE = "http://127.0.0.1:8899/";
const OUT = process.argv[2] || "C:/Users/chx/AppData/Local/Temp/notedex-shots";
const W = Number(process.argv[3] || 390);
const H = Number(process.argv[4] || 844);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newTab(url) {
  const r = await fetch(BASE + "/json/new?" + encodeURIComponent(url), { method: "PUT" });
  return await r.json();
}

function cdp(wsUrl) {
  return new Promise((resolve) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    ws.onopen = () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const i = ++id;
          const t = setTimeout(() => { pending.delete(i); rej(new Error("CDP timeout " + method)); }, 15000);
          pending.set(i, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
          ws.send(JSON.stringify({ id: i, method, params }));
        });
      },
      close() { ws.close(); }
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
      }
    };
  });
}

const owned = {
  "VN:1000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:2000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:5000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:10000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:20000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:50000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:100000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:200000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "VN:500000": { date: "2026-11-20", price: "", cond: "UNC", source: "旅行", memo: "" },
  "LA:1000": { date: "2026-12-01", price: 8, cond: "UNC", source: "闲鱼", memo: "" },
  "LA:5000": { date: "2026-12-01", price: 12, cond: "UNC", source: "闲鱼", memo: "" },
  "LA:50000": { date: "2026-12-10", price: 35, cond: "UNC", source: "微拍堂", memo: "" },
  "KH:1000": { date: "2026-12-12", price: 6, cond: "UNC", source: "淘宝", memo: "" },
  "KH:2000": { date: "2026-12-12", price: 6, cond: "UNC", source: "淘宝", memo: "" },
  "TH:100": { date: "2026-11-28", price: 22, cond: "UNC", source: "纵原邮币卡市场", memo: "" },
  "US:1": { date: "2026-12-15", price: 8, cond: "UNC", source: "闲鱼", memo: "" },
  "US:100": { date: "2026-12-15", price: 745, cond: "UNC", source: "闲鱼", memo: "" },
  "JP:1000": { date: "2026-12-16", price: 65, cond: "UNC", source: "闲鱼", memo: "" }
};
const stateObj = { v: 1, updatedAt: 1765999999999, owned, hidden: [], extraNotes: {}, extraCountries: [], want: { "JP:5000": true, "US:2": true } };
const stateJs = "localStorage.setItem('notedex-state-v1', " + JSON.stringify(JSON.stringify(stateObj)) + "); localStorage.removeItem('notedex-sync-v1');";

const tab = await newTab("about:blank");
const c = await cdp(tab.webSocketDebuggerUrl);
await c.send("Page.enable");
await c.send("Runtime.enable");
await c.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 2, mobile: true });
await c.send("Page.navigate", { url: SITE });
await sleep(1500);
if (!process.env.NO_SEED) {
  await c.send("Runtime.evaluate", { expression: stateJs });
  await c.send("Page.reload", { ignoreCache: true });
  await sleep(1500);
}

async function shot(name, hash, js, scrollY) {
  await c.send("Runtime.evaluate", { expression: "location.hash = " + JSON.stringify(hash) + "; 0" });
  await sleep(700);
  if (js) { await c.send("Runtime.evaluate", { expression: js + "; 0" }); await sleep(700); }
  await c.send("Runtime.evaluate", { expression: "window.scrollTo(0, " + (scrollY || 0) + "); 0" });
  await sleep(250);
  const { data } = await c.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(OUT + "/" + name + ".png", Buffer.from(data, "base64"));
  console.log("saved", name);
}

await shot("01-home", "#/");
await sleep(700);
await shot("02-home-list", "#/", "window.scrollTo(0, 470)", 470);
await shot("03-la", "#/c/LA");
await shot("04-vn", "#/c/VN");
await shot("05-us", "#/c/US");
await shot("06-sheet-us", "#/c/US", "document.querySelector('.note-card.owned[data-note=\"100\"]').click()");
await shot("07-sheet-la", "#/c/LA", "document.querySelector('.note-card.owned').click()");
await shot("08-sheet-locked", "#/c/LA", "document.querySelector('.note-card.locked').click()");
await shot("09-stats", "#/stats");
await shot("10-settings", "#/settings");
await shot("11-search", "#/", "document.getElementById('q').value='jap'; document.getElementById('q').dispatchEvent(new Event('input'))");
await shot("12-home-scroll", "#/", "window.scrollTo(0,0)", 1100);
c.close();
