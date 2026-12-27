// 静态校验：版本号一致性 + 数据完整性 + 图片/缩略图/国旗文件存在
// 用法：node tools/check.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (msg) => errors.push(msg);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function webpSize(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  if (b.length < 30 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;
  const type = b.toString("ascii", 12, 16);
  if (type === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (type === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a)
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (type === "VP8L" && b[20] === 0x2f) {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)];
  }
  return null;
}

// 1) 版本号：sw.js 的 SHELL_VERSION 必须与 index.html 的所有 ?v= 一致
const sw = read("sw.js");
const vm2 = sw.match(/notedex-shell-v(\d+)/);
const idx = read("index.html");
const htmlVersions = [...idx.matchAll(/\?v=(\d+)/g)].map((m) => m[1]);
if (!vm2) fail("sw.js 里找不到 notedex-shell-vNN 版本号");
if (!htmlVersions.length) fail("index.html 里没有任何 ?v= 版本号");
if (new Set(htmlVersions).size > 1) fail("index.html 的 ?v= 不一致: " + [...new Set(htmlVersions)].join(", "));
if (vm2 && htmlVersions.length && htmlVersions[0] !== vm2[1]) {
  fail("版本号不一致: sw.js=v" + vm2[1] + " index.html=v" + htmlVersions[0]);
}

// 2) 数据完整性
const ctx = { window: {} };
vm.createContext(ctx);
try {
  vm.runInContext(read("assets/data.js"), ctx, { filename: "assets/data.js" });
} catch (e) {
  fail("assets/data.js 无法执行: " + e.message);
}
const data = ctx.window.NOTEDEX_DATA;
if (!data || !Array.isArray(data.countries)) {
  fail("window.NOTEDEX_DATA.countries 不存在");
} else {
  const credits = JSON.parse(read("assets/img/notes/CREDITS.json"));
  const imagePaths = new Set();
  const keys = new Set();
  let notes = 0, withImg = 0, withThumb = 0;
  const missingImg = [], missingThumb = [], missingFlag = [], badIds = [], dupKeys = [];
  for (const c of data.countries) {
    if (!/^[A-Za-z0-9._-]{1,32}$/.test(c.id)) badIds.push("country " + c.id);
    if (c.flagImg && !exists(c.flagImg)) missingFlag.push(c.flagImg);
    if (!Array.isArray(c.notes) || !c.notes.length) { fail(c.id + " 没有任何面额"); continue; }
    for (const n of c.notes) {
      notes++;
      if (!/^[A-Za-z0-9._-]{1,64}$/.test(n.id)) badIds.push(c.id + ":" + n.id);
      const key = c.id + ":" + n.id;
      if (keys.has(key)) dupKeys.push(key);
      keys.add(key);
      if (!n.img) { missingImg.push(key + "（无 img）"); continue; }
      if (imagePaths.has(n.img)) fail("多个面额共用照片: " + n.img);
      imagePaths.add(n.img);
      const credit = credits[key];
      if (!credit || credit.img !== n.img) fail("照片署名与面额不匹配: " + key);
      else if (!credit.source && !/自摄/.test(credit.license || "")) fail("照片缺少来源: " + key);
      if (!exists(n.img)) { missingImg.push(n.img); continue; }
      if (String(webpSize(n.img)) !== "640,320") fail("原图格式或尺寸异常: " + n.img);
      withImg++;
      const m = n.img.match(/^(assets\/img\/notes\/.+)\.webp$/);
      if (m) {
        const tp = m[1] + "-400.webp";
        if (exists(tp)) {
          withThumb++;
          if (String(webpSize(tp)) !== "400,200") fail("缩略图格式或尺寸异常: " + tp);
        }
        else missingThumb.push(tp);
      } else {
        missingThumb.push(n.img + "（不是 webp，无法生成 -400 缩略图）");
      }
    }
  }
  if (dupKeys.length) fail("重复的 note key (" + dupKeys.length + "): " + dupKeys.slice(0, 5).join(", "));
  if (badIds.length) fail("非法 id (" + badIds.length + "): " + badIds.slice(0, 5).join(", "));
  if (missingImg.length) fail("缺少照片 (" + missingImg.length + "): " + missingImg.slice(0, 5).join(", "));
  if (missingThumb.length) fail("缺少 400w 缩略图 (" + missingThumb.length + "): " + missingThumb.slice(0, 5).join(", ") + "；请运行 python tools/make_thumbs.py");
  if (missingFlag.length) fail("缺少国旗 (" + missingFlag.length + "): " + missingFlag.slice(0, 5).join(", "));
  if (data.continents && data.continents.length !== 6) fail("大洲数量不是 6: " + (data.continents ? data.continents.length : "无"));
  for (const key of Object.keys(credits)) if (!keys.has(key)) fail("署名缺少对应面额: " + key);
  // 根据发行机构资料维护的面额下限。来源见 docs/image-audit.md。
  const required = {
    US: ["1","2","5","10","20","50","100"],
    JP: ["1000","2000","5000","10000"],
    EU: ["5","10","20","50","100","200","500-old"],
    AW: ["10","25","50","100","200"],
    BB: ["2","5","10","20","50","100"]
  };
  for (const [id, ids] of Object.entries(required))
    for (const nid of ids) if (!keys.has(id + ":" + nid)) fail("基准面额缺失: " + id + ":" + nid);
  console.log("数据: " + data.countries.length + " 个地区 / " + notes + " 个面额 / " + withImg + " 张照片 / " + withThumb + " 张 400w 缩略图");
}

// 3) 入口与关键文件
for (const rel of [
  "index.html", "sw.js", "manifest.webmanifest",
  "assets/app.css", "assets/app.js", "assets/data.js",
  "assets/fonts/fonts.css", "assets/icon-192.png", "assets/icon-512.png",
  "assets/apple-touch-icon.png", "assets/app.ico",
  "tools/make_thumbs.py", "tools/fetch_photos.py"
]) {
  if (!exists(rel)) fail("缺少文件: " + rel);
}
for (const rel of ["assets/app.css", "assets/app.js"]) {
  if (exists(rel) && read(rel).length < 1000) fail(rel + " 内容异常短");
}

if (errors.length) {
  console.error("FAIL");
  errors.forEach((e) => console.error(" - " + e));
  process.exit(1);
}
console.log("PASS  版本 v" + (vm2 ? vm2[1] : "?") + "，入口、数据、照片与缩略图全部通过");
