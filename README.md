# NoteDex · 世界纸币图鉴

> 像素风的世界纸币收藏图鉴：按国家／地区收齐「现行流通纸币」，像宝可梦图鉴和《潜水员戴夫》的 Marinca 卡册一样，一张一张点亮。

纯静态网页（PWA），手机／平板优先；本地优先，不需要账号；想要多设备同步可以接一个 Cloudflare Worker。

**在线体验**：<https://miras-1688.github.io/NoteDex/>（地址大小写敏感）

<p align="center">
  <img src="docs/home.png" width="260" alt="图鉴首页">
  <img src="docs/country.png" width="260" alt="地区详情">
  <img src="docs/note-sheet.png" width="260" alt="面额详情">
</p>

<p align="center">
  <img src="docs/stats.png" width="260" alt="统计">
</p>

## 特性

- **图鉴式收藏**：每个国家／地区是一张地区卡，每个面额是一张钞票卡。未收录是暗色剪影，收录后点亮成彩色卡片并盖上 ✓ 章。
- **按面额算的全套进度**：每个地区显示 `x / y` 与像素进度条，集齐后盖上「★ 集齐」章。
- **记录每张钞的细节**：品相（默认 UNC，可选 AUNC / XF / VF / F）、到手价（¥）、到手日期、入手渠道、备注。
- **统计**：总完成度、累计花费、平均每张、地区进度排行、最近入手。
- **内置 14 个国家和地区、111 个现行面额**（详见下表），覆盖中国周边主要流通纸币；纪念钞、已停止流通的旧版、硬币辅币不计。
- **可自由增删改**：任何地区都能「添加面额」，也能新建自定义地区（比如日本、韩国）；预设面额可以隐藏。
- **本地优先 + 可选云同步**：数据存在浏览器 `localStorage`；输入一个空间密码即可通过 Cloudflare Worker 在手机／平板／电脑之间同步；支持导出／导入 JSON 备份。
- **可安装到主屏**：带 `manifest` 与 Service Worker，离线也能打开；像素风图标。
- **像素纸币插画**：每张卡片用程序化像素图案绘制（配色近似该面额主色调），不使用任何真实纸币图片，无版权问题、可离线。

## 内置地区与面额

| No. | 地区 | 货币 | 面额 | 备注 |
| --- | --- | --- | --- | --- |
| 01 | 越南 | 越南盾 VND | 9 | 1,000–500,000；10,000 以上为聚合物钞 |
| 02 | 老挝 | 老挝基普 LAK | 8 | 500–100,000；500 标为少见 |
| 03 | 柬埔寨 | 瑞尔 KHR | 11 | 50–200,000；50 与 200,000 标为少见；15,000／30,000／100,000 为纪念钞不计 |
| 04 | 缅甸 | 缅甸元 MMK | 8 | 50–20,000；20,000 为限量发行 |
| 05 | 泰国 | 泰铢 THB | 5 | 20–1,000 |
| 06 | 马来西亚 | 林吉特 MYR | 6 | 1–100；现行系列为聚合物钞 |
| 07 | 印度尼西亚 | 印尼盾 IDR | 7 | 1,000–100,000 |
| 08 | 菲律宾 | 菲律宾比索 PHP | 5 | 20–1,000；纸钞与聚合物钞并行，只按面额算 |
| 09 | 新加坡 | 新加坡元 SGD | 6 | 2–1,000 |
| 10 | 文莱 | 文莱元 BND | 7 | 1–1,000 |
| 11 | 中国 | 人民币 CNY | 6 | 1–100 元 |
| 12 | 香港 | 港元 HKD | 16 | 10 元（政府）+ 汇丰／中银／渣打各 5 个面额 |
| 13 | 澳门 | 澳门元 MOP | 12 | 大西洋银行／中国银行各 6 个面额 |
| 14 | 台湾 | 新台币 TWD | 5 | 100–2,000；200 与 2,000 标为少见 |

> 面额表为离线整理，仅供参考；各地发行机构调整面额时，直接在应用里增删即可（或改 `assets/data.js`）。

## 快速开始

不需要构建工具，纯静态文件。

```bash
# 方式一：直接双击 index.html
# 方式二：起一个本地静态服务器（推荐，云同步与 Service Worker 需要 http/https）
python -m http.server 8899
# 打开 http://127.0.0.1:8899/
```

部署到 GitHub Pages：把仓库推到 GitHub → Settings → Pages → Source 选 `main` 分支根目录即可。
**注意**：Pages 地址大小写敏感，请按仓库实际命名访问。

## 云同步（可选）

不接也能离线用。想多设备同步同一份收藏，部署自带的 Cloudflare Worker：

```bash
cd worker
cp wrangler.toml.example wrangler.toml

# 1. 创建 KV 命名空间，把返回的 id 填进 wrangler.toml
npx wrangler kv namespace create NOTES

# 2. 部署
npx wrangler deploy
```

本仓库 `assets/app.js` 里已填好作者部署的 Worker 地址（`https://notedex-api.saobi203086.workers.dev`，可直接使用）；自己部署时，把新地址填到 `assets/app.js` 顶部的：

```js
var SYNC_API = "https://notedex-api.xxx.workers.dev";
```

使用方式：设置页 → 云同步 → 输入一个至少 4 位的空间密码 → 连接云端。
换设备时输入**同一个密码**即可恢复同一份收藏。

- 密码只在本机通过 `SHA-256("notedex|" + 密码)` 派生成空间 ID（`X-User`），密码本身不上传；**忘了找不回**。
- 同步策略是整份状态「最后修改者胜出」，适合单人自用。
- 可选的 `SHARED_KEY` 机密与 `X-Key` 请求头用于保护接口，普通自用不需要。

## 数据与备份

- 本机数据存在 `localStorage` 的 `notedex-state-v1`；设置了云同步时空间 ID 存在 `notedex-sync-v1`。
- 设置页可导出 `notedex-backup-YYYY-MM-DD.json`，换设备／清缓存前记得备份。
- 状态结构（`v: 1`）：
  - `owned`：`"国家ID:面额ID": { date, price, cond, source, memo }`
  - `hidden`：被移除的预设面额 key 列表
  - `extraNotes`：`国家ID: [自定义面额]`
  - `extraCountries`：`[自定义地区]`
  - `updatedAt`：最后修改时间戳（用于同步比较新旧）

## 目录结构

```
NoteDex/
├── index.html              入口
├── manifest.webmanifest    PWA 清单
├── sw.js                   离线缓存
├── assets/
│   ├── app.css             像素风样式
│   ├── app.js              全部交互逻辑（零依赖）
│   ├── data.js             内置地区与面额数据
│   └── icon-*.png / app.ico
├── worker/                 云同步 Worker（Cloudflare KV）
├── tools/                  开发辅助脚本（截图、冒烟测试、生成图标）
└── docs/                   预览截图
```

## 设计参考与路线

- **视觉**：像素 + 高清字体混排、硬边阴影、无模糊渐变（参考《潜水员戴夫》的像素／高清混合与 Marinca 卡册）；卡册收集感参考宝可梦集换式卡牌图鉴（未收录＝剪影槽位，收录＝点亮卡面 + 印章）。
- **下一步可以做的**（慢慢优化）：
  - 参考网易 BUFF 库存的深色物品格视图：搜索、排序（按面额／到手价／日期）、地区内筛选、收藏品估值与「成本 vs 参考价」；
  - 为每张钞上传实拍照片（正／背面），沿用本机压缩 + 云端附件的方式；
  - 内置面额参考价区间与心愿单；
  - 「套装完成度」成就徽章、图鉴分享长图；
  - 更多国家／地区面额表与英文界面。

## 开发说明

- 运行 `tools/smoke.mjs`、`tools/shot.mjs` 需要先启动 headless Edge（`--remote-debugging-port=9222 --headless=new`）并本地起 `8899` 端口的静态服务。
- 图标由 `tools/make_icons.py`（Pillow）生成。
- 修改 `assets/data.js` 内置数据后，记得同步更新 `sw.js` 里的 `CACHE_NAME` 版本号，让已安装的 PWA 拿到新资源。

## License

[MIT](LICENSE)
