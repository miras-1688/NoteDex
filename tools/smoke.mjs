// 冒烟测试：用 CDP 驱动 headless Edge 验证核心交互（开发用）
// 需要：headless Edge --remote-debugging-port=9223，本地静态服务 8899
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const BASE = process.env.CDP_PORT ? "http://127.0.0.1:" + process.env.CDP_PORT : "http://127.0.0.1:9223";
const SITE = process.env.SITE_URL || "http://127.0.0.1:8899/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 测试用照片：2:1 的纯色 PNG，写入系统临时目录，不依赖本机绝对路径 / Python
const testImg = path.join(os.tmpdir(), "notedex-test-photo.png");
if (!fs.existsSync(testImg)) {
  fs.writeFileSync(testImg, Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAAFElEQVR4nGOMmnaJARtgwipKlgQArcAByoUEMCQAAAAASUVORK5CYII=",
    "base64"
  ));
}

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
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; const t = setTimeout(() => { pending.delete(i); rej(new Error("CDP timeout " + method)); }, 20000); pending.set(i, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error("eval failed: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
const ok = (cond, name) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const state = async () => JSON.parse(await ev("localStorage.getItem('notedex-state-v1') || '{}'"));

await send("Page.enable");
await send("Runtime.enable");
await send("DOM.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: SITE });
await sleep(1200);
await ev("(async()=>{try{const rs=await navigator.serviceWorker.getRegistrations(); for(const r of rs) await r.unregister(); const ks=await caches.keys(); for(const k of ks) await caches.delete(k);}catch(e){} localStorage.clear(); window.confirm = () => true; try{await new Promise(res=>{const r=indexedDB.open('notedex-photos',1); r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('photos')) r.result.createObjectStore('photos');}; r.onsuccess=()=>{const db=r.result; const tx=db.transaction('photos','readwrite'); tx.objectStore('photos').clear(); tx.oncomplete=()=>res(1); tx.onerror=()=>res(1);}; r.onerror=()=>res(1);});}catch(e){} return 1})()");
await sleep(300);
await send("Page.reload", { ignoreCache: true });
await sleep(1800);

ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 152, "首页渲染 152 个地区卡片");
ok((await ev("document.querySelectorAll('#homeList .cont-sec').length")) === 6, "按 6 个大洲分组");
ok((await ev("document.querySelector('.hero .stat b').textContent.trim()")) === "0/1811", "初始 0/1811");
ok((await ev("!!document.querySelector('#contChips [data-cont=\"EU\"]')")) === true, "大洲分类 chips 存在");
ok((await ev("document.querySelectorAll('link[href*=\"googleapis\"], link[href*=\"gstatic\"], script[src*=\"googleapis\"]').length")) === 0, "页面不依赖外部 Google 字体");
ok((await ev("document.fonts.size > 0 && [...document.styleSheets].some(s => (s.href || '').indexOf('assets/fonts/fonts.css') >= 0)")) === true, "自托管字体样式表已加载");

// 大洲筛选
await ev("document.querySelector('#contChips [data-cont=\"EU\"]').click(); 0"); await sleep(250);
ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 20, "欧洲分类 20 个地区");
await ev("document.querySelector('#contChips [data-cont=\"all\"]').click(); 0"); await sleep(250);

// 搜索
await ev("const q=document.getElementById('q'); q.value='jap'; q.dispatchEvent(new Event('input')); 0"); await sleep(250);
ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 1, "搜索 jap 命中 1 个地区");
ok((await ev("document.querySelector('#homeList .cc-name').textContent")) === "日本", "搜索结果是日本");
await ev("document.getElementById('qClear').click(); 0"); await sleep(250);
ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 152, "清除搜索恢复 152");

// 状态筛选
await ev("document.querySelector('#statusChips [data-status=\"done\"]').click(); 0"); await sleep(250);
ok((await ev("!!document.querySelector('#homeList .empty')")) === true, "已集齐筛选为空时显示空状态");
await ev("document.querySelector('#statusChips [data-status=\"all\"]').click(); 0"); await sleep(250);

// 老挝详情 + 快速收录
await ev("location.hash = '#/c/LA'; 0"); await sleep(450);
ok((await ev("document.querySelectorAll('.note-card.locked').length")) === 15, "老挝 15 个未收录面额");
await ev("document.querySelector('.note-card.locked .quick-add').click(); 0"); await sleep(500);
ok((await state()).owned?.["LA:500"]?.cond === "UNC", "快捷按钮收录 LA:500");
ok((await ev("document.querySelectorAll('.note-card.owned').length")) === 1, "老挝已有 1 张卡");
ok((await ev("!document.getElementById('sheetWrap').hidden")) === false, "快捷收录不弹层");
await ev("var qb2=document.querySelector('.note-card.locked .quick-add'); qb2.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); 0"); await sleep(300);
ok((await ev("document.getElementById('sheetWrap').hidden")) === true, "快捷按钮按 Enter 不误开详情层");

// 打开已收录卡片编辑
await ev("document.querySelector('.note-card.owned').click(); 0"); await sleep(400);
ok((await ev("!!document.getElementById('ndToggle') && !!document.querySelector('#sheet .nd-fields:not([hidden])')")) === true, "已收录卡片打开编辑弹层");
await ev("const p=document.getElementById('fPrice'); p.value='15'; p.dispatchEvent(new Event('input')); const s=document.getElementById('fSource'); s.value='闲鱼'; s.dispatchEvent(new Event('input')); 0"); await sleep(200);
ok((await state()).owned["LA:500"].price === 15, "到手价写入 state");
await ev("document.querySelector('[data-cond=\"XF\"]').click(); 0"); await sleep(200);
ok((await state()).owned["LA:500"].cond === "XF", "品相切换为 XF");
ok((await ev("!!document.getElementById('fPhoto') && !!document.getElementById('btnUrl')")) === true, "已收录后有照片工具");
ok((await ev("!document.getElementById('btnPhotoDel')")) === true, "内置照片不显示删照片按钮");
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(350);
ok((await ev("document.querySelector('.note-card.owned[data-note=\"500\"] .nc-price')?.textContent")) === "¥15", "关闭弹层后卡片同步显示新价格");
ok((await ev("document.querySelector('.note-card.owned[data-note=\"500\"] .nc-rank')?.textContent")) === "XF", "关闭弹层后卡片同步显示新品相");

// 同面额副本：数字标 + 品相总览 + 自动封面
await ev("document.querySelector('.note-card.owned[data-note=\"500\"]').click(); 0"); await sleep(400);
await ev("document.getElementById('addCopyBtn').click(); 0"); await sleep(400);
ok((await state()).owned["LA:500"].cond === "UNC" && (await state()).owned["LA:500"].extras.length === 1 && (await state()).owned["LA:500"].extras[0].cond === "XF" && !(await state()).owned["LA:500"].coverManual, "新增更好品相副本会自动成为封面");
await ev("document.getElementById('addCopyBtn').click(); 0"); await sleep(400);
ok((await state()).owned["LA:500"].extras.length === 2, "可添加两张同面额副本");
ok((await ev("!!document.getElementById('ndCopies')")) === true, "详情页共 N 张可点击");
await ev("document.getElementById('ndCopies').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.copies-grid .copy-card').length")) === 3, "详情页数字标显示 3 张品相卡");
ok((await ev("document.querySelectorAll('.copies-grid .copy-card .note-photo').length")) === 3, "品相卡共用原钞票图片");
await ev("document.querySelector('.copies-grid [data-set-cover]').click(); 0"); await sleep(400);
ok((await state()).owned["LA:500"].cond === "XF" && (await state()).owned["LA:500"].extras[0].cond === "UNC" && (await state()).owned["LA:500"].coverManual === true, "手动设为封面后保留，不被自动替换");
await ev("document.querySelector('[data-auto-cover]').click(); 0"); await sleep(400);
ok((await state()).owned["LA:500"].cond === "UNC" && (await state()).owned["LA:500"].extras[0].cond === "XF" && !(await state()).owned["LA:500"].coverManual, "恢复自动后按品相选回 UNC 封面");
await ev("document.querySelector('.copy-card[data-copy-index=\"1\"]').click(); 0"); await sleep(450);
ok((await ev("!!document.querySelector('#copiesList .copy-item[data-ci=\"0\"].open')")) === true, "点品相卡打开对应副本编辑");
await ev("document.querySelector('#condChips [data-cond=\"VF\"]').click(); 0"); await sleep(450);
ok((await state()).owned["LA:500"].cond === "UNC" && (await state()).owned["LA:500"].extras[1].cond === "VF", "修改封面品相后，更好副本自动成为封面");
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(350);
ok((await ev("document.querySelector('#dupChip')?.textContent.trim()")) === "重复多出 2", "地区页显示重复多出数量");
await ev("document.querySelector('#dupChip').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.note-card.dup-card').length")) === 2 && (await ev("JSON.stringify([...document.querySelectorAll('.note-card.dup-card .nc-rank')].map(x=>x.textContent))")) === '["XF","VF"]' && (await ev("document.querySelectorAll('.note-card.dup-card .nc-dup').length")) === 2, "重复多出视图只显示非封面副本");
await ev("document.querySelector('.note-card.dup-card').click(); 0"); await sleep(450);
ok((await ev("!!document.querySelector('#copiesList .copy-item[data-ci=\"0\"].open')")) === true, "重复多出卡片可打开对应副本");
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(350);
await ev("document.querySelector('#cfSeg [data-cf=\"all\"]').click(); 0"); await sleep(350);
ok((await ev("document.querySelector('.note-card.owned[data-note=\"500\"] .nc-cnt')?.textContent")) === "3", "卡片数字标显示 3 张");
await ev("document.querySelector('.note-card.owned[data-note=\"500\"] .nc-cnt').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.copies-grid .copy-card').length")) === 3, "卡片数字标也能打开品相总览");
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(350);

// 心愿单 + 收录（未收录卡片）
await ev("document.querySelector('.note-card.locked').click(); 0"); await sleep(400); // LA:1000
await ev("document.getElementById('ndWant').click(); 0"); await sleep(400);
ok((await state()).want?.["LA:1000"] === true, "加入心愿单");
ok((await ev("document.getElementById('ndWant').classList.contains('on')")) === true, "心愿单按钮高亮");
await ev("document.getElementById('ndToggle').click(); 0"); await sleep(450);
ok((await state()).owned?.["LA:1000"]?.cond === "UNC" && !(await state()).want?.["LA:1000"], "收进图鉴并移出心愿单");

// 上传照片
const doc = await send("DOM.getDocument", { depth: -1 });
const qn = await send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#fPhoto" });
await send("DOM.setFileInputFiles", { files: [testImg], nodeId: qn.nodeId });
await sleep(1400);
ok((await ev("!!document.querySelector('#sheet .nd-art img.note-photo') && document.querySelector('#sheet .nd-art img.note-photo').src.startsWith('blob:')")) === true, "上传照片后显示本机图片");
ok((await ev("!!document.getElementById('btnPhotoDel')")) === true, "出现删照片按钮");
// 打开大图
await ev("document.getElementById('ndArt').click(); 0"); await sleep(300);
ok((await ev("!document.getElementById('lightbox').hidden && document.getElementById('lbImg').src.startsWith('blob:')")) === true, "点照片打开大图预览");
await ev("document.getElementById('lbClose').click(); 0"); await sleep(250);
ok((await ev("document.getElementById('lightbox').hidden")) === true, "大图可关闭");
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(400);
ok((await ev("!!document.querySelector('.note-card.owned[data-note=\"1000\"] img.note-photo')")) === true, "卡片上也显示本机照片");

// 地区内筛选
await ev("document.querySelector('#cfSeg [data-cf=\"owned\"]').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.note-card').length")) === 2, "地区内『已有』筛选 2 张");
await ev("document.querySelector('#cfSeg [data-cf=\"missing\"]').click(); 0"); await sleep(350);
ok((await ev("document.querySelectorAll('.note-card').length")) === 13, "地区内『还缺』筛选 13 张");
await ev("document.querySelector('#cfSeg [data-cf=\"all\"]').click(); 0"); await sleep(300);

// 添加自定义面额
await ev("document.getElementById('addNote').click(); 0"); await sleep(350);
await ev("document.getElementById('aLabel').value='200,000'; document.getElementById('aSave').click(); 0"); await sleep(450);
ok((await ev("document.querySelectorAll('.note-card').length")) === 16, "添加自定义面额后 16 张");
ok(((await state()).extraNotes?.LA || []).length === 1, "extraNotes 写入");

// 添加自定义国家
await ev("location.hash='#/'; 0"); await sleep(500);
await ev("document.getElementById('addCountry').click(); 0"); await sleep(350);
await ev("document.getElementById('cName').value='日本'; document.getElementById('cCur').value='日元'; document.getElementById('cCode').value='JPY'; document.getElementById('cSym').value='¥'; document.getElementById('cSave').click(); 0"); await sleep(600);
ok((await ev("location.hash.startsWith('#/c/X')")) === true, "创建自定义地区并跳转");
ok((await ev("document.querySelector('.cd-name').textContent.includes('日本')")) === true, "自定义地区详情渲染");
await ev("location.hash='#/'; 0"); await sleep(500);
ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 153, "首页 153 个地区");

// 统计 / 设置
await ev("location.hash='#/stats'; 0"); await sleep(400);
ok((await ev("document.querySelectorAll('.pr-row').length")) === 6, "统计页 6 个大洲进度行");
ok((await ev("!!document.querySelector('.rc-row')")) === true, "最近入手有记录");
await ev("document.querySelector('.pr-row[data-cont=\"EU\"]').click(); 0"); await sleep(500);
ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 20, "点大洲进度跳回图鉴并筛选");
await ev("location.hash='#/settings'; 0"); await sleep(400);
ok((await ev("!!document.getElementById('syncGo') && !!document.getElementById('expBtn')")) === true, "设置页同步与导出入口存在");
ok((await ev("(function(){var t=document.querySelector('#view-settings .about-list').textContent;var cs=window.NOTEDEX_DATA.countries;var n=cs.reduce(function(a,c){return a+c.notes.length;},0);var p=cs.reduce(function(a,c){return a+c.notes.filter(function(x){return x.img;}).length;},0);return t.indexOf(n+' 个纸币面额')>=0 && t.indexOf(p+' 张参考照片')>=0;})()")) === true, "关于图鉴的数字随数据实时统计");

// 任一版集齐即算集齐（菲律宾纸钞版）
await ev("location.hash='#/c/PH'; 0"); await sleep(500);
for (let i = 0; i < 6; i++) { await ev("var b=document.querySelector('.note-card.locked .quick-add'); if(b) b.click(); 0"); await sleep(350); }
await ev("document.querySelector('.note-card.owned').click(); 0"); await sleep(400);
await ev("document.getElementById('addCopyBtn').click(); 0"); await sleep(400);
await ev("document.querySelector('#sheet .js-close').click(); 0"); await sleep(400);
ok((await ev("document.querySelector('#dupChip')?.textContent.trim()")) === "重复多出 1", "其他国家的多出副本也会自动出现");
ok((await ev("!!document.querySelector('.cd-hero .stamp-done')")) === true, "任一版集齐（菲律宾纸钞版）显示集齐印章");
await ev("location.hash='#/'; 0"); await sleep(500);
await ev("var c=document.querySelector('#contChips [data-cont=\"all\"]'); if(c) c.click(); 0"); await sleep(350);
ok((await ev("(function(){var ph=[].slice.call(document.querySelectorAll('#homeList .country-card')).filter(function(c){return c.getAttribute('href')==='#/c/PH';})[0];return !!(ph && ph.querySelector('.cc-badge.done'));})()")) === true, "首页菲律宾显示⭐集齐（只收齐纸钞版）");

// 刷新后本地数据仍在（回归：normalizeState 依赖的常量必须在 loadState 之前初始化）
await send("Page.reload", { ignoreCache: false }); await sleep(1800);
ok((await ev("document.querySelectorAll('#homeList .country-card').length")) === 153, "刷新后自定义地区仍在");
await ev("location.hash='#/c/LA'; 0"); await sleep(500);
ok((await ev("document.querySelectorAll('.note-card.owned').length")) === 2 && (await ev("document.querySelector('.note-card.owned[data-note=\"500\"] .nc-cnt')?.textContent")) === "3", "刷新后收藏与副本仍在");

// Full backup includes local photos and can restore them.
await ev("location.hash='#/settings'; 0"); await sleep(400);
await ev(`window.__backupText = ""; window.__oldCreateURL = URL.createObjectURL;
URL.createObjectURL = function(blob) {
  if (blob.type === 'application/json') blob.text().then(t => window.__backupText = t);
  return window.__oldCreateURL.call(URL, blob);
};
window.__oldAnchorClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function() { if (!this.download) return window.__oldAnchorClick.call(this); };
document.getElementById('expBtn').click(); 0`);
await sleep(1000);
ok((await ev("!!JSON.parse(window.__backupText || '{}').photos?.['LA:1000']")) === true, "完整备份包含本机照片");
await ev("URL.createObjectURL = window.__oldCreateURL; HTMLAnchorElement.prototype.click = window.__oldAnchorClick; 0");
await ev(`window.confirm = () => true; var dt = new DataTransfer();
dt.items.add(new File([window.__backupText], 'backup.json', {type:'application/json'}));
var input = document.getElementById('impFile'); input.files = dt.files;
input.dispatchEvent(new Event('change')); 0`);
await sleep(1000);
await ev("location.hash='#/c/LA'; 0"); await sleep(600);
ok((await ev("!!document.querySelector('.note-card[data-note=\"1000\"] img.note-photo[src^=\"blob:\"]')")) === true, "完整备份可恢复本机照片");
await ev("location.hash='#/c/JP'; 0"); await sleep(500);
ok((await ev("!!document.querySelector('.note-card[data-note=\"2000\"] img.note-photo')")) === true, "日本 2000 日元有照片");
await ev("location.hash='#/c/VE'; 0"); await sleep(500);
ok((await ev("!!document.querySelector('.note-card .portrait-frame.turn-cw img.note-photo')")) === true, "竖版照片按阅读方向显示");
await ev("document.querySelector('.note-card').click(); 0"); await sleep(350);
await ev("document.getElementById('ndArt').click(); 0"); await sleep(400);
ok((await ev("!document.getElementById('lightbox').hidden && document.getElementById('lbImg').src.startsWith('data:image/')")) === true, "竖版大图可旋转预览");
await ev("document.getElementById('lbClose').click(); document.querySelector('#sheet .js-close').click(); 0"); await sleep(300);
// 私人条目只合并到已连接的空间。测试使用假的凭证并拦截远程请求。
await send("Page.addScriptToEvaluateOnNewDocument", { source: `{
  const originalFetch = window.fetch;
  window.fetch = function(input, ...args) {
    if (String(input).includes("workers.dev")) return Promise.reject(new Error("test offline"));
    return originalFetch.call(this, input, ...args);
  };
}` });
await ev("(function(){localStorage.setItem('notedex-sync-v1',JSON.stringify({uid:'a'.repeat(64),token:'b'.repeat(64)}));})()");
await send("Page.reload", { ignoreCache: true }); await sleep(1600);
await ev("location.hash='#/settings'; 0"); await sleep(400);
await ev(`(function(){
  window.confirm=()=>true;
  const item={format:'notedex-private-item',version:1,countryId:'US',note:{id:'private-test',value:2,label:'2',legacy:'私人条目',img:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAAFElEQVR4nGOMmnaJARtgwipKlgQArcAByoUEMCQAAAAASUVORK5CYII='}};
  const dt=new DataTransfer(); dt.items.add(new File([JSON.stringify(item)],'item.json',{type:'application/json'}));
  const input=document.getElementById('impFile'); input.files=dt.files; input.dispatchEvent(new Event('change'));
})()`);
await sleep(600);
ok((await state()).extraNotes?.US?.some(n => n.id === "private-test" && n.img.startsWith("data:image/")) === true, "私人条目合并并保留图片");
ok(!!(await state()).owned?.["LA:1000"], "私人导入保留已有收藏");
await ev("location.hash='#/c/US'; 0"); await sleep(400);
ok((await ev("!!document.querySelector('.note-card[data-note=\"private-test\"] img.note-photo')")) === true, "私人条目可在图鉴中展示");
ok(errors.length === 0, "无 JS 运行时错误" + (errors.length ? "：" + errors.join(" | ") : ""));
ws.close();
