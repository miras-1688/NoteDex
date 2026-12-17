// 冒烟测试：用 CDP 驱动 headless Edge 验证核心交互（开发用）
const BASE = "http://127.0.0.1:9222";
const SITE = "http://127.0.0.1:8899/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tab = await (await fetch(BASE + "/json/new?" + encodeURIComponent("about:blank"), { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res) => (ws.onopen = res));
let id = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
  else if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text + " " + (m.params.exceptionDetails.exception?.description || ""));
  else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console.error: " + m.params.args.map((a) => a.value || a.description).join(" "));
};
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error("eval failed: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
const ok = (cond, name) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };

await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: SITE });
await sleep(1000);
await ev("localStorage.clear(); window.confirm = () => true; 0");
await send("Page.reload", { ignoreCache: true });
await sleep(1000);

ok((await ev("document.querySelectorAll('.country-card').length")) === 14, "首页渲染 14 个地区卡片");
ok((await ev("document.querySelector('.hero .stat b').textContent.trim()")) === "0/111", "初始 0/111");

// 打开老挝，收录 500 基普
await ev("location.hash = '#/c/LA'; 0"); await sleep(400);
ok((await ev("document.querySelectorAll('.note-card.locked').length")) === 8, "老挝 8 个未收录面额");
await ev("document.querySelector('.note-card').click(); 0"); await sleep(300);
ok((await ev("!document.getElementById('sheetWrap').hidden && !!document.getElementById('ndToggle')")) === true, "面额详情弹层打开");
await ev("document.getElementById('ndToggle').click(); 0"); await sleep(400);
ok((await ev("JSON.parse(localStorage.getItem('notedex-state-v1')).owned['LA:500']?.cond")) === "UNC", "收录后状态为 UNC");
await ev("const p = document.getElementById('fPrice'); p.value='15'; p.dispatchEvent(new Event('input')); const s = document.getElementById('fSource'); s.value='闲鱼'; s.dispatchEvent(new Event('input')); 0");
await sleep(200);
ok((await ev("JSON.parse(localStorage.getItem('notedex-state-v1')).owned['LA:500'].price")) === 15, "到手价写入 state");
ok((await ev("document.getElementById('ndState').textContent")) === "已收录 · UNC", "弹层状态刷新");

// 品相切换
await ev("document.querySelector('[data-cond=\"XF\"]').click(); 0"); await sleep(150);
ok((await ev("JSON.parse(localStorage.getItem('notedex-state-v1')).owned['LA:500'].cond")) === "XF", "品相切换为 XF");

// 关闭弹层 → 卡片变 owned
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.note-card.owned').length")) === 1, "关闭后老挝已有 1 张卡");
ok((await ev("document.querySelector('.cd-count b').textContent")) === "1", "地区页计数 1/8");

// 取出
await ev("window.confirm = () => true; document.querySelector('.note-card.owned').click(); 0"); await sleep(300);
await ev("document.getElementById('ndToggle').click(); 0"); await sleep(350);
ok((await ev("JSON.parse(localStorage.getItem('notedex-state-v1')).owned['LA:500']")) === undefined, "取出后 owned 清空");
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(300);

// 添加自定义面额
await ev("document.getElementById('addNote').click(); 0"); await sleep(300);
await ev("document.getElementById('aLabel').value='200,000'; document.getElementById('aSave').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.note-card').length")) === 9, "添加自定义面额后 9 张");
ok((await ev("(JSON.parse(localStorage.getItem('notedex-state-v1')).extraNotes['LA']||[]).length")) === 1, "extraNotes 写入");

// 添加自定义国家
await ev("location.hash='#/'; 0"); await sleep(400);
await ev("document.getElementById('addCountry').click(); 0"); await sleep(300);
await ev("document.getElementById('cName').value='日本'; document.getElementById('cCur').value='日元'; document.getElementById('cCode').value='JPY'; document.getElementById('cSym').value='¥'; document.getElementById('cSave').click(); 0"); await sleep(500);
ok((await ev("location.hash.startsWith('#/c/X')")) === true, "创建自定义地区并跳转");
ok((await ev("document.querySelector('.cd-name').textContent.includes('日本')")) === true, "自定义地区详情渲染");
await ev("location.hash='#/'; 0"); await sleep(400);
ok((await ev("document.querySelectorAll('.country-card').length")) === 15, "首页 15 个地区");

// 统计 / 设置
await ev("location.hash='#/stats'; 0"); await sleep(300);
ok((await ev("document.querySelectorAll('.pr-row').length")) === 15, "统计页地区进度 15 行");
await ev("location.hash='#/settings'; 0"); await sleep(300);
ok((await ev("!!document.getElementById('syncGo') && !!document.getElementById('expBtn')")) === true, "设置页同步与导出入口存在");

ok(errors.length === 0, "无 JS 运行时错误" + (errors.length ? "：" + errors.join(" | ") : ""));
ws.close();
