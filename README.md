<div align="center">

<img src="assets/icon-192.png" width="92" alt="NoteDex 图标：一张像素风味金框纸币">

# NoteDex · 世界纸币图鉴

### 把全世界的流通纸币，一张一张收进卡册。

**152 个国家和地区 · 936 个现行流通面额 · 541 张统一规格真钞照片**

[💴 **立即打开在线图鉴**](https://miras-1688.github.io/NoteDex/)　·　[🖥️ 桌面启动器](#windows-桌面启动器)　·　[🖼️ 照片规范](#照片规范)

[![Regions](https://img.shields.io/badge/regions-152-ff7a6b?style=for-the-badge)](#)
[![Denominations](https://img.shields.io/badge/denominations-936-ffb03b?style=for-the-badge)](#)
[![Photos](https://img.shields.io/badge/real_photos-523-3ddc97?style=for-the-badge)](#)
[![PWA](https://img.shields.io/badge/PWA-offline_ready-5ab8ff?style=for-the-badge)](#)
[![License](https://img.shields.io/badge/license-MIT-9b7bff?style=for-the-badge)](LICENSE)

<sub>纯静态 HTML / CSS / JavaScript · 零依赖 · 不用注册 · 本地优先 · 可选云同步 · MIT</sub>

<a href="https://miras-1688.github.io/NoteDex/">
  <img src="docs/hero.png" width="920" alt="NoteDex 首页：我的纸币图鉴，大洲分类、国旗卡片与进度条">
</a>

<sub>打开网页就能用；手机 / 平板浏览器里「添加到主屏幕」，离线也能翻卡册。</sub>

简体中文 · [English](#english)

</div>

| 🌍 按大洲逛全世界 | 🗂️ 收进图鉴 | 📸 拍下你自己的钞 |
|---|---|---|
| 152 个国家和地区按六大洲分组，带国旗、地区编号和进度条；可按洲筛选、按状态筛选、搜索国家或货币代码 | 点开一张卡：勾选已有，记录品相（默认 UNC）、到手价、到手日期、入手渠道、备注；没收录的可以先加心愿单 | 点「收进图鉴」后卡片显示真钞照片——纯白底、摆正平视、统一 640×320，外圈是取纸币自身主色的卡框，和照片之间留一圈白边 |

## 卡面展示｜真钞照片

<table>
  <tr>
    <td align="center"><strong>美国 · 100 美元</strong><br><img src="assets/img/notes/US-100.webp" width="210" alt="美国 100 美元纸币正面"></td>
    <td align="center"><strong>越南 · 500,000 盾</strong><br><img src="assets/img/notes/VN-500000.webp" width="210" alt="越南 500,000 盾聚合物钞"></td>
    <td align="center"><strong>老挝 · 100,000 基普</strong><br><img src="assets/img/notes/LA-100000.webp" width="210" alt="老挝 100,000 基普纸币正面"></td>
  </tr>
  <tr>
    <td align="center"><strong>欧元区 · 100 欧元</strong><br><img src="assets/img/notes/EU-100.webp" width="210" alt="欧元区 100 欧元纸币正面"></td>
    <td align="center"><strong>日本 · 1,000 日元</strong><br><img src="assets/img/notes/JP-1000.webp" width="210" alt="日本 1,000 日元纸币正面"></td>
    <td align="center"><strong>中国 · 100 元</strong><br><img src="assets/img/notes/CN-100.webp" width="210" alt="中国 100 元人民币纸币正面"></td>
  </tr>
</table>

> 内置 **541 张**正面实拍照片，覆盖 **77 个国家 / 地区**；全部走同一套处理管线（见[照片规范](#照片规范)），所以每一张都是白底、摆正、大小一致。

## 页面一览

| 越南：12 个现行面额 + 上一版单独一栏 | 欧元区：每个地区按主色套卡框 |
|---|---|
| ![越南页预览：100–500,000 盾卡片网格，下方「⟲ 上一版 / 往期版别」单独一行](docs/m-vn.png) | ![欧元区页面预览：5–200 欧元卡片，每张卡框按纸币主色](docs/m-eu.png) |
| **面额详情：换照片 / 图片链接 / 批量加照片** | **统计：完成度、大洲进度、最近入手、心愿单** |
| ![面额详情弹层预览：纸币照片、品相、到手价、到手日期、入手渠道、备注](docs/m-note.png) | ![统计页预览：完成度进度条、累计花费、大洲进度与最近入手](docs/m-stats.png) |

<p align="center">
  <img src="docs/grid.png" width="920" alt="桌面端图鉴列表：大洲分组、国旗和收藏进度卡片">
</p>

## 核心体验

- **全世界 152 个国家和地区、936 个现行流通面额**，按亚洲 / 欧洲 / 非洲 / 北美洲 / 南美洲 / 大洋洲六大洲分组；共用货币（欧元区、西非法郎区等）合并为一张地区卡
- **内置 541 张真实纸币照片**（正面），每张自动识别四角 → 透视矫正摆正 → 去掉原背景只留纯白底 → 等比放进 640×320 统一内容框；卡框颜色取这张钞自己的主色，框与照片之间留白边
- **只按面额算**：不区分年份、签名、发行版别；纪念钞、已非现行流通的旧版、硬币与辅币不计
- **往期版别（特殊面额）**：标 `legacy` 的卡（如越南旧版 10,000 盾纸钞、日本 E 系列、委内瑞拉主权/强势玻利瓦尔）每个版别单独一行显示在「⟲」栏，用金色年代胶囊（编号右侧 `✦ 年代`）和暖色卡底与现行版区分；**计入总张数、完成度和「还缺」**
- **记录每张钞**：品相（默认 UNC，可选 AUNC / XF / VF / F）、到手价（¥）、到手日期、入手渠道、备注、心愿单 ♡
- **自由增删改**：任意地区「＋ 添加面额」、新建自定义地区、移除不想要的面额（首页 / 设置可一键恢复被隐藏的预设面额）
- **照片三件套**：面额详情里 **📷 换照片**（调用相机/相册，自动统一成 2:1 640×320）、**🔗 图片链接**（随状态云同步）、地区页 **📷 批量加照片**（一次多选，按文件名里的面额数字自动匹配）；本机上传的照片只存在设备 IndexedDB 里
- **统计**：总完成度、累计花费、平均每张、分大洲进度、最近入手、心愿单
- **PWA**：可安装到主屏、离线缓存（Service Worker 网络优先，更新即时生效）
- **本地优先 + 可选云同步**：数据存在浏览器 `localStorage`；输入一个空间密码即可通过 Cloudflare Worker 多设备同步；支持导出 / 导入 JSON 备份

## 怎么用

打开 [在线版](https://miras-1688.github.io/NoteDex/)，无需注册或安装。

1. 首页按大洲浏览，或用搜索（国家名 / 英文名 / 货币代码，如 `日本`、`JP`、`EUR`）和「收集中 / 已集齐 / 未开始」筛选
2. 点进一个地区，点任意面额卡：**收进图鉴**，填品相、到手价、日期、渠道
3. 卡片右下角绿色 **＋** 可一键快速收录；没收录的先加 ♡ 心愿单
4. 统计页看完成度、花费与大洲进度
5. 手机 / 平板浏览器菜单里「添加到主屏幕」，像 App 一样离线使用

## 内置地区分布

| 大洲 | 地区数 | 现行面额数 | 已内置真实照片 |
| --- | --- | --- | --- |
| 亚洲 | 49 | 333 | 越南 12+1、老挝 8、柬埔寨 11、缅甸 8、泰国 5、马来西亚 6、印尼 7、菲律宾 5、新加坡 6、文莱 7、中国 6、香港 16、澳门 12、台湾 5、日本 4+3、韩国 4、朝鲜 6、蒙古 9、巴林 4/5、亚美尼亚 8、阿塞拜疆 7、格鲁吉亚 6、伊朗 5/6、伊拉克 6/7、以色列 4、约旦 5、科威特 6、黎巴嫩 5、阿曼 7、卡塔尔 7、沙特 5、叙利亚 6、土耳其 6、阿联酋 8、也门 6、哈萨克斯坦 7/8、吉尔吉斯斯坦 8、塔吉克斯坦 6、土库曼斯坦 7、乌兹别克斯坦 7/8 |
| 欧洲 | 20 | 123 | 欧元区 6、英国 5、瑞士 6、瑞典 6、挪威 5、丹麦 4、波兰 6、捷克 4/6、匈牙利 7、罗马尼亚 7/8、塞尔维亚 8/9、阿尔巴尼亚 7、波黑 4/5、白俄罗斯 6/7、摩尔多瓦 6、北马其顿 5/7、冰岛 4/5、直布罗陀 5、俄罗斯 9、乌克兰 7 |
| 非洲 | 42 | 231 | — |
| 北美洲 | 20 | 130 | 美国 7 |
| 南美洲 | 12 | 72 | — |
| 大洋洲 | 9 | 47 | — |
| **合计** | **152** | **936** | **541 张 / 77 个地区** |

> 暂缺 10 个面额（先显示卡通插画）：巴林 10、伊朗 5,000,000、乌兹别克斯坦 2,000、波黑 200、捷克 200 / 5,000、冰岛 10,000、北马其顿 50、罗马尼亚 50、塞尔维亚 5,000；尼泊尔、叙利亚、黎巴嫩等少数用的是仍在流通的较早版别。非洲、美洲（除美国）、大洋洲的照片待补，可以在对应地区页用「批量加照片」自己补。

## 照片规范

每张内置照片都由 `tools/fetch_photos.py` 的 `normalize()` 统一处理：

1. OpenCV 找纸币四角（背景色差 → 最大轮廓 → 四点近似；找不到时退回高饱和 / 暗部前景 + 最小外接矩形，适配活页册实拍）
2. 透视矫正，把纸币拉平摆正，镜头角度统一为扫描件一样的平视
3. 去掉照片里的桌面、纸页、背景，只留**纯白底**
4. 纸币等比放进 640×320 画布的 596×276 内容框，四周留 **22px 白边** 与卡框区分
5. 前端按每张钞的主色生成动漫风卡框（色块渐变描边 + 墨线内框 + 小星星 + 反光）

**图片来源与版权**（详见 [CREDITS.json](assets/img/notes/CREDITS.json)）：
- 美国 7 张：美国印钞局作品，公共领域（Wikimedia Commons）
- 老挝 8 张：Wikimedia Commons，CC BY-SA 4.0（署名：Panxang rachavong 3000 / 老挝央行）
- 越南 13 张：作者自摄（含上一版 10,000 盾）
- 其余：公开网页上的清晰正面参考图 / 商品图，版权归原站点与发行方，仅作收藏识别参考；如需商用或介意版权，可在面额详情里「换照片」或直接替换 `assets/img/notes/<地区>-<面额>.webp`

## 云同步（可选）

不接也能离线用。本仓库前端已指向作者部署的 Worker（`https://notedex-api.saobi203086.workers.dev`）；自建：

```bash
cd worker
cp wrangler.toml.example wrangler.toml
npx wrangler kv namespace create NOTES   # 把返回的 id 填进 wrangler.toml
npx wrangler deploy
```

再把地址填到 `assets/app.js` 顶部的 `SYNC_API`。使用：设置页 → 云同步 → 输入至少 4 位的空间密码 → 连接云端。

- 密码只在本机用于 `SHA-256("notedex|" + 密码)` 派生空间 ID（`X-User`），不上传；**忘了找不回**
- 整份状态「最后修改者胜出」，单人自用足够；本机上传的照片不同步，图片链接随状态同步

## Windows 桌面启动器

> 启动器每次启动会读取 `sw.js` 的 `CACHE_NAME`，自动以 `?v=NN` 打开最新版（发版改版本号即可，启动器自动跟进）。

仓库里带了 [`desktop/`](desktop/)：双击 `launcher.vbs`（或桌面上的 **NoteDex** 快捷方式），会以 Edge / Chrome 的**应用窗口模式**打开 NoteDex——没有地址栏和标签页，像独立桌面 App，可固定到任务栏；和浏览器共享收藏数据与云同步状态。

- 图标：`desktop/NoteDex.ico`（由 `assets/icon-512.png` 生成）
- 手动创建快捷方式：右键 `launcher.vbs` → 发送到 → 桌面快捷方式，再把图标换成 `NoteDex.ico`
- 改打开地址：编辑 `launcher.vbs` 里的 `url`

## 目录结构

```
NoteDex/
├── index.html              入口
├── manifest.webmanifest    PWA 清单
├── sw.js                   离线缓存（网络优先 + 更新自动刷新）
├── assets/
│   ├── app.css / app.js    动漫卡册风样式与全部交互（零依赖）
│   ├── data.js             152 地区 / 936 现行面额（生成文件）
│   ├── flags/              147 面国旗 SVG（lipis/flag-icons, MIT）
│   └── img/notes/          541 张 640×320 WebP + CREDITS.json
├── desktop/                Windows 桌面启动器 + 图标
├── worker/                 云同步 Worker（Cloudflare KV）
├── tools/
│   ├── build_world.py      生成 assets/data.js
│   ├── curated.json        人工校对的 15 个地区（含往期版别）
│   ├── fetch_photos.py     照片下载 + 摆正/白底/统一尺寸管线
│   ├── photo_sources.json  全部照片来源登记
│   ├── fetch_flags.py      国旗 SVG 下载
│   ├── make_icons.py       生成应用图标
│   └── smoke.mjs / shot.mjs  冒烟测试与截图（CDP 驱动 headless Edge）
└── docs/                   README 截图
```

## 开发说明

- 数据：`python tools/build_world.py`（依赖 `tools/.cache/` 缓存的 mledoze/countries 与 iso4217-currencies-data）
- 照片：`python tools/fetch_photos.py [--force]`（需 `pip install pillow numpy opencv-python-headless`），再跑 `build_world.py` 合并
- 改了 `assets/*` 或 `data.js` 后，同步更新 `sw.js` 的 `CACHE_NAME` 与 `index.html` 的 `?v=`
- `tools/smoke.mjs`：37 项交互测试（CDP 驱动 headless Edge，需本地 `python -m http.server 8899`）

## 数据来源 & License

- 国家/地区、中文名、大洲、货币符号：[mledoze/countries](https://github.com/mledoze/countries)（ODbL）
- 现行面额表：[iso4217-currencies-data](https://www.npmjs.com/package/iso4217-currencies-data)（ODbL）
- 国旗：[lipis/flag-icons](https://github.com/lipis/flag-icons)（MIT）
- 代码与文档：[MIT](LICENSE)
- 内置照片：美元 7 张公共领域；老挝 8 张 CC BY-SA 4.0（处理后图片同许可）；越南 13 张作者自摄；其余来自公开网页参考图（版权归原站点与发行方，仅作收藏图鉴参考，如需再分发请自行替换）

## English

**NoteDex** is an anime card-binder style world banknote collection dex (PWA, pure static, zero dependencies). It covers **152 countries/regions and 936 currently circulating denominations** grouped by six continents, with **523 real banknote photos** processed to a uniform spec (OpenCV corner detection → perspective rectified → background removed to pure white → fitted into 640×320), coloured card frames derived from each note's own colour, quality/price/date/source/memo tracking, wishlist, previous-edition ("legacy") notes kept in a separate non-counted row, custom notes/regions, batch photo import, JSON backup, optional Cloudflare Worker cloud sync, and a Windows desktop launcher (`desktop/`). Photos mostly come from public web pages for reference only; USD photos are public domain and LAK photos are CC BY-SA 4.0 (see `CREDITS.json`). Code is MIT licensed.
