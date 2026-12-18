# NoteDex · 世界纸币图鉴

> 动漫卡册风的世界纸币收藏图鉴：按大洲分类，像宝可梦图鉴和《潜水员戴夫》的 Marinca 卡册一样，把全世界 150+ 国家和地区的现行流通纸币一张一张点亮、拍进卡册。

纯静态网页（PWA），手机／平板优先；本地优先，不需要账号；想要多设备同步可以接一个 Cloudflare Worker。

**在线体验**：<https://miras-1688.github.io/NoteDex/>（地址大小写敏感）

<p align="center">
  <img src="docs/home.png" width="260" alt="图鉴首页：大洲分类">
  <img src="docs/country.png" width="260" alt="地区详情">
  <img src="docs/photos.png" width="260" alt="收录后显示照片">
</p>

<p align="center">
  <img src="docs/note-sheet.png" width="260" alt="面额详情与照片">
  <img src="docs/stats.png" width="260" alt="统计">
</p>

## 特性

- **全世界 152 个国家和地区、937 个现行流通面额**，按 **亚洲 / 欧洲 / 非洲 / 北美洲 / 南美洲 / 大洋洲** 六大洲分组；共用货币（欧元区、西非/中非法郎区、东加勒比元区、太平洋法郎区、加勒比盾区）合并为一张地区卡。
- **图鉴式收藏**：每个地区是一张带国旗的卡片，每个面额是一张卡。未收录是虚线空槽，收录后点亮，盖上 ✓ 章，集齐后盖上「⭐ 集齐」章。每个国家还有国旗 SVG（[lipis/flag-icons](https://github.com/lipis/flag-icons)，MIT），离线可用。
- **收录后显示统一照片**：点「收进图鉴」后，卡片会显示这张钞的真实照片——**纯白底、摆正平直（和扫描件同一个角度）**，外面套 **按这张钞主色（纸币色块色）配色的动漫卡框**（色块描边 + 墨线内框 + 小星星 + 一道反光），照片与卡框之间留一圈白边区分；统一为 **2:1 横版（640×320）**，纸币大小比例一致。
  - 内置真实照片（共 **196 张、27 个国家/地区**，均为正面；**统一规格**：OpenCV 自动找出纸币四角 → 透视矫正摆正 → 去掉原照片里的一切背景 → 纯白底 → 纸币等比放进统一的 640×320 内容框，四周留一圈白边与卡框区分；出处见 [assets/img/notes/CREDITS.json](assets/img/notes/CREDITS.json)）：
    - **美国 7 张**：美元 1/2/5/10/20/50/100，美国印钞局作品，公共领域（Wikimedia Commons）；
    - **老挝 8 张**：500–100,000 基普，CC BY-SA 4.0（Wikimedia Commons）；
    - **越南 12 + 1 张**：100–500,000 盾 12 个现行面额，外加一张「⟲ 上一版」旧版 10,000 盾纸钞（单独一栏展示、不计入总张数），均为作者自拍实拍（白底摆正处理）；
    - **东南亚 55 张**：柬埔寨 11、缅甸 8、泰国 5、马来西亚 6、印度尼西亚 7、菲律宾 5、新加坡 6、文莱 7；
    - **东亚 60 张**：中国 6、香港 15（中银 100 元暂缺）、澳门 12、台湾 5、日本 3、韩国 4、朝鲜 6、蒙古 9；
    - **南亚 57 张**：印度 6、巴基斯坦 7、孟加拉国 9、斯里兰卡 7、尼泊尔 7、不丹 8、马尔代夫 7、阿富汗 6。
    - **中东 / 中亚 / 高加索 / 欧洲 250 张（42 个地区）**：巴林、亚美尼亚、阿塞拜疆、格鲁吉亚、伊朗、伊拉克、以色列、约旦、科威特、黎巴嫩、阿曼、卡塔尔、沙特、叙利亚、土耳其、阿联酋、也门、哈萨克斯坦、吉尔吉斯斯坦、塔吉克斯坦、土库曼斯坦、乌兹别克斯坦、阿尔巴尼亚、白俄罗斯、波黑、捷克、丹麦、欧元区、直布罗陀、匈牙利、冰岛、摩尔多瓦、北马其顿、挪威、波兰、罗马尼亚、俄罗斯、塞尔维亚、瑞典、瑞士、乌克兰、英国（暂缺 10 个面额：BH 10、IR 5,000,000、UZ 2,000、BA 200、CZ 200 / 5,000、IS 10,000、MK 50、RO 50、RS 5,000，先显示卡通插画）；
    - 以上除美/老挝外均取自公开网页上的清晰正面图（来源站点与原始链接记录在 CREDITS.json）；部分小国用的是较早仍在流通的版别，如发现不对可在面额详情里换图。
  - 其他币种：可在面额详情页里点 **📷 加照片**（调用手机相机／相册，自动裁进统一 2:1 画框并居中留暖白边）或 **🔗 图片链接**（贴一个图片地址）；地区页还有 **📷 批量加照片**（一次多选，文件名带面额数字会自动匹配，可手动改）；点照片可放大看大图。
- **记录每张钞**：品相（默认 UNC，可选 AUNC / XF / VF / F）、到手价（¥）、到手日期、入手渠道、备注。
- **心愿单**：没收录的钞可以先点 ♡ 加入心愿单，统计页会单独列出。
- **好用的筛选**：首页按大洲分类 + 状态筛选（全部 / 收集中 / 已集齐 / 未开始）+ 搜索（国家、地区、货币代码，如「日本」「JP」「EUR」）；地区页内可筛选 全部 / 已有 / 还缺；卡片右下角的绿色 ＋ 可以一键快速收录。
- **统计**：总完成度、累计花费、平均每张、六大洲进度（点击跳回该洲）、最近入手、心愿单。
- **可自由增删改**：任何地区都能「添加面额」，也能新建自定义地区；预设面额可以隐藏，设置页可一键恢复。
- **本地优先 + 可选云同步**：数据存在浏览器 `localStorage`（照片存在 IndexedDB）；输入一个空间密码即可通过 Cloudflare Worker 在手机／平板／电脑之间同步；支持导出／导入 JSON 备份。
- **可安装到主屏**：带 `manifest` 与 Service Worker，离线也能打开。

## 内置地区分布

| 大洲 | 地区数 | 面额数 |
| --- | --- | --- |
| 亚洲 | 49 | 333 |
| 欧洲 | 20 | 123 |
| 非洲 | 42 | 231 |
| 北美洲 | 20 | 130 |
| 南美洲 | 12 | 72 |
| 大洋洲 | 9 | 47 |
| **合计** | **152** | **936** |

收录规则：
- 只按面额算（不区分年份、签名、发行版别）；纪念钞、已停止流通旧版、硬币与辅币不计。
- 「少见」面额（如老挝 500 基普、美国 2 美元、台湾 200 / 2,000 元、200 欧元、5000 捷克克朗等）仍计入全套，只是卡片上标 `少见`。
- 面额表整理自开源数据并人工校对 15 个常见地区；仅供参考，以发行机构公布为准，发现出入可在应用内自行增删改。

### 数据来源

- 国家/地区、中文名、大洲、货币符号：[mledoze/countries](https://github.com/mledoze/countries)（ODbL）
- 各货币现行面额：[iso4217-currencies-data](https://www.npmjs.com/package/iso4217-currencies-data)（ODbL，整理自维基百科货币信息框）
- 国旗：[lipis/flag-icons](https://github.com/lipis/flag-icons)（MIT）
- 内置真实照片：USD 公共领域 / LAK CC BY-SA 4.0（Wikimedia Commons）；VND、KHR、MMK、THB、MYR、IDR、PHP、SGD、BND 为公开网页参考图 —— 均见 `assets/img/notes/CREDITS.json`
- 重新生成面额表：`python tools/build_world.py`（缓存下载到 `tools/.cache/`，手工校对项在 `tools/curated.json`）

## 关于纸币照片

现行流通纸币的图案在绝大多数国家和地区受发行机构版权保护；可自由使用的公开图源（Wikimedia Commons 的公共领域 / CC 文件）只覆盖少数币种。因此本项目的做法是：

1. 内置能够合法打包的真实照片，统一处理成 640×320 WebP，卡片上套动漫镭射卡框显示：
   - **美元 7 张**：美国印钞局作品，公共领域；
   - **老挝 8 张**：Wikimedia Commons 用户 Panxang rachavong 3000 及老挝央行（100,000 基普 2020 版）上传，**CC BY-SA 4.0**，署名与原始链接见 [assets/img/notes/CREDITS.json](assets/img/notes/CREDITS.json)，归一化后的图片同样按 CC BY-SA 4.0 提供。
   - **越南 9 张 + 东南亚 55 张**：Wikimedia Commons 上没有这些国家现行钞票的可自由使用图片，它们取自公开网页（钱币商店、电商、eBay 等）上的清晰正面图，逐张人工核对（面额、现行版别、正面无遮挡、避开评级壳 / SPECIMEN / 背面 / 水印图）；**图片版权归原站点与各国发行方**，在本项目里仅作收藏识别参考，如果你要商用或介意版权，可以在面额详情里用 **📷 换照片 / 🗑 删照片** 逐张替换，或直接替换 `assets/img/notes/<国家>-*.webp`。
   - **其他 100 多个国家/地区**：同样可以用面额详情页的 **📷 加照片 / 🔗 图片链接**，或地区页的 **📷 批量加照片**（一次多选，文件名里写 500000.jpg 之类会自动匹配面额，对不上可以下拉手动选），统一裁成 2:1 并显示同样的卡框；照片只存本机，不进仓库。想内置照片的话，把来源登记到 [tools/photo_sources.json](tools/photo_sources.json)（支持 Wikimedia 文件名或直链 URL + 可选 crop 裁切框），再运行 `python tools/fetch_photos.py` + `python tools/build_world.py` 即可（`normalize()` 会自动裁出纸币本体并放进统一内容框）。
2. 每个面额收录后都可以 **自己拍照 / 选图 / 贴图片链接**，应用自动把任意图片统一成相同的 2:1 比例和尺寸；
   - 本机上传的照片存在浏览器 IndexedDB 里，不上传服务器、不随 JSON 备份导出；
   - 图片链接会随收藏记录一起云同步。
3. 没有照片时显示卡通纸币插画（程序绘制的示意图，不是真实纸币图案）。

如果你想给内置照片补充某个币种，把 Wikimedia Commons 上公共领域 / CC 授权的文件登记到 [tools/photo_sources.json](tools/photo_sources.json)，再运行 `python tools/fetch_photos.py` 即可。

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
- 本机上传的照片不同步；图片链接随收藏同步。
- 可选的 `SHARED_KEY` 机密与 `X-Key` 请求头用于保护接口，普通自用不需要。

## 数据与备份

- 本机数据存在 `localStorage` 的 `notedex-state-v1`；设置了云同步时空间 ID 存在 `notedex-sync-v1`；本机照片存在 IndexedDB `notedex-photos`。
- 设置页可导出 `notedex-backup-YYYY-MM-DD.json`，换设备／清缓存前记得备份（照片不含在 JSON 里）。
- 状态结构（`v: 1`）：
  - `owned`：`"地区ID:面额ID": { date, price, cond, source, memo, photoUrl? }`
  - `want`：`"地区ID:面额ID": true`（心愿单）
  - `hidden`：被移除的预设面额 key 列表
  - `extraNotes`：`地区ID: [自定义面额]`
  - `extraCountries`：`[自定义地区]`
  - `updatedAt`：最后修改时间戳（用于同步比较新旧）

## 目录结构

```
NoteDex/
├── index.html              入口
├── manifest.webmanifest    PWA 清单
├── sw.js                   离线缓存
├── assets/
│   ├── app.css             动漫卡册风样式
│   ├── app.js              全部交互逻辑（零依赖）
│   ├── data.js             内置地区与面额数据（生成文件）
│   ├── flags/              国旗 SVG（147 个）
│   ├── img/notes/          内置真实照片（640×320 WebP）+ CREDITS.json
│   └── icon-*.png / app.ico
├── worker/                 云同步 Worker（Cloudflare KV）
├── tools/
│   ├── build_world.py      生成 assets/data.js
│   ├── curated.json        人工校对的地区与面额
│   ├── fetch_flags.py      下载国旗 SVG
│   ├── fetch_photos.py     下载并归一化内置照片
│   ├── photo_sources.json  内置照片来源登记
│   ├── make_icons.py       生成应用图标
│   ├── smoke.mjs           冒烟测试（CDP 驱动 headless Edge）
│   └── shot.mjs            截图脚本
└── docs/                   预览截图
```

## 设计参考与路线

- **视觉**：动漫／卡通卡册风——明亮天空渐变底、云朵和星星点缀、粗描边圆角贴纸卡、厚底阴影按钮、国旗色块；圆润中文字体（站酷快乐体）+ 数字（Baloo 2）。收集感参考宝可梦集换式卡牌图鉴与《潜水员戴夫》Marinca 卡册（未收录＝虚线空槽，收录＝点亮 + 印章）。
- **下一步可以做的**（慢慢优化）：
  - 参考网易 BUFF 库存的深色物品格视图：按到手价 / 日期排序、价格统计与「成本 vs 参考价」；
  - 批量拍照录入（一次拍多张，自动匹配面额）；
  - 内置更多币种的合法授权照片；
  - 「套装完成度」成就徽章、生成图鉴分享长图；
  - 英文界面。

## 开发说明

- 运行 `tools/smoke.mjs`、`tools/shot.mjs` 需要先启动 headless Edge（`--remote-debugging-port=9223 --headless=new`）并本地起 `8899` 端口的静态服务。
- 修改 `assets/data.js`、`assets/app.js`、`assets/app.css` 后，记得同步更新 `sw.js` 里的 `CACHE_NAME` 版本号与 `index.html` 里的 `?v=` 参数，让已安装的 PWA 拿到新资源。

## License

- 代码与文档：[MIT](LICENSE)
- 国旗 SVG：[lipis/flag-icons](https://github.com/lipis/flag-icons)（MIT）
- 内置照片：美元 7 张为公共领域；老挝 8 张为 CC BY-SA 4.0（署名见 [CREDITS.json](assets/img/notes/CREDITS.json)），相应处理后的图片同样按 CC BY-SA 4.0 提供；其余 184 张（东南亚、东亚、南亚等）；越南 13 张为作者自摄取自公开网页（版权归原站点与发行方，仅作收藏图鉴参考；如需再分发请自行替换）
- 面额数据：mledoze/countries 与 iso4217-currencies-data（ODbL）
