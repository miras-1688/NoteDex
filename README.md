<div align="center">

<img src="assets/icon-192.png" width="88" alt="NoteDex 图标：一张像素风味金框纸币">

# NoteDex · 世界纸币图鉴

### 把全世界的流通纸币，一张一张收进卡册。

**152 个国家和地区 · 1811 个面额 · 1811 张真钞照片**

[💴 **立即打开在线图鉴**](https://miras-1688.github.io/NoteDex/)　·　[🖼️ 照片规范](#照片规范)　·　[☁️ 云同步](#云同步可选)

<p align="center">
  <img src="docs/cartoon/regions.svg" height="60" alt="€ 152 个国家 / 地区">
  <img src="docs/cartoon/denominations.svg" height="60" alt="$ 1811 个纸币面额">
  <img src="docs/cartoon/photos.svg" height="60" alt="¥ 1811 张真钞照片">
  <img src="docs/cartoon/current.svg" height="60" alt="₩ 941 个现行流通面额"><br>
  <img src="docs/cartoon/covered.svg" height="60" alt="₹ 152 个地区有真钞照片">
  <img src="docs/cartoon/pwa.svg" height="60" alt="£ PWA 离线可用">
  <img src="docs/cartoon/license.svg" height="60" alt="Fr MIT 开源许可">
  <img src="docs/cartoon/deps.svg" height="60" alt="₫ 0 第三方依赖">
</p>

<sub>纯静态 HTML / CSS / JavaScript · 零依赖 · 不用注册 · 本地优先 · 可选云同步 · MIT</sub>

<a href="https://miras-1688.github.io/NoteDex/">
  <img src="docs/us.png" width="920" alt="NoteDex 美国地区页：1 / 2 / 5 / 10 / 20 / 50 / 100 美元 + 金箔 2 美元纪念版">
</a>

<sub>打开网页就能用；手机 / 平板浏览器里「添加到主屏幕」，离线也能翻卡册。<br>觉得好用的话，点个 ⭐ Star 支持一下～</sub>

</div>

## 展示界面｜九大货币

<table>
  <tr>
    <td align="center"><strong>美元 · 100</strong><br><img src="assets/img/notes/US-100.webp" width="190" alt="美国 100 美元纸币正面"></td>
    <td align="center"><strong>欧元 · 100</strong><br><img src="assets/img/notes/EU-100.webp" width="190" alt="欧元区 100 欧元纸币正面"></td>
    <td align="center"><strong>英镑 · 50</strong><br><img src="assets/img/notes/GB-50.webp" width="190" alt="英国 50 英镑纸币正面"></td>
  </tr>
  <tr>
    <td align="center"><strong>日元 · 10,000</strong><br><img src="assets/img/notes/JP-10000.webp" width="190" alt="日本 10,000 日元纸币正面"></td>
    <td align="center"><strong>人民币 · 100</strong><br><img src="assets/img/notes/CN-100.webp" width="190" alt="中国 100 元人民币纸币正面"></td>
    <td align="center"><strong>瑞士法郎 · 100</strong><br><img src="assets/img/notes/CH-100.webp" width="190" alt="瑞士 100 法郎纸币正面"></td>
  </tr>
  <tr>
    <td align="center"><strong>澳元 · 100</strong><br><img src="assets/img/notes/AU-100.webp" width="190" alt="澳大利亚 100 澳元纸币正面"></td>
    <td align="center"><strong>加元 · 100</strong><br><img src="assets/img/notes/CA-100.webp" width="190" alt="加拿大 100 加元纸币正面"></td>
    <td align="center"><strong>港币 · 1,000</strong><br><img src="assets/img/notes/HK-1000-hsbc.webp" width="190" alt="香港 1,000 港元纸币正面"></td>
  </tr>
</table>

<p align="center"><sub>九大货币真钞正面：美元 · 欧元 · 英镑 · 日元 · 人民币 · 瑞士法郎 · 澳元 · 加元 · 港币 —— 纯白底、摆正平视、统一 640×320</sub></p>

> 内置 **1811 张**真钞正面照片，覆盖 **152 个国家 / 地区**（全部地区 100% 配图），全部走同一套处理管线（见[照片规范](#照片规范)）。

## 核心体验

- **按大洲逛全世界**：152 个国家和地区、1811 个面额（现行流通 941 + 往期版别 870，全部计入收藏张数；每个地区分现行版与各上一版，任意一版集齐即算该地区集齐）；可按大洲 / 状态筛选，搜索国家、英文名或货币代码
- **记录每张钞**：品相（UNC / AUNC / XF / VF / F）、到手价、到手日期、入手渠道、备注、心愿单；同一面额可加多张副本分开记，点卡片上的数字标可一次看全部品相，默认自动把更好品相设为封面；手动指定后以你的选择为准，可随时恢复自动；地区页的「重复多出」会汇总该国所有非封面副本，按面额顺序与主图鉴同款卡片展示
- **自由增删**：任意地区可添加自定义面额、新建自定义地区；隐藏预设面额后一键恢复
- **照片三件套**：📷 换照片（自动统一成 640×320）、🔗 图片链接（随云同步）、📷 批量加照片（按文件名里的面额数字自动匹配）；本机照片存在 IndexedDB，不上传
- **统计**：总完成度、累计花费、平均每张（按实物张数，含副本）、分大洲进度、最近入手、心愿单
- **PWA + 本地优先**：可安装到主屏、离线可用；数据存在 `localStorage`，支持 JSON 导出 / 导入，可选 Cloudflare Worker 云同步

## 怎么用

1. 打开 [在线版](https://miras-1688.github.io/NoteDex/)，无需注册或安装
2. 点进地区，点面额卡「收进图鉴」；卡片右下角绿色 **＋** 可一键快速收录
3. 没收录的先加 ♡ 心愿单；统计页看完成度与花费
4. 手机 / 平板浏览器菜单里「添加到主屏幕」，像 App 一样离线使用

## 内置地区分布

| 大洲 | 地区 | 面额 | 已内置照片 |
| --- | ---: | ---: | --- |
| 亚洲 | 49 | 653 | 653 张（49 个地区） |
| 欧洲 | 20 | 233 | 233 张（20 个地区） |
| 非洲 | 42 | 433 | 433 张（42 个地区） |
| 北美洲 | 20 | 255 | 255 张（20 个地区） |
| 南美洲 | 12 | 145 | 145 张（12 个地区） |
| 大洋洲 | 9 | 92 | 92 张（9 个地区） |
| **合计** | **152** | **1811** | **1811 张 / 152 个地区** |

> 全部 1811 个内置面额均已配有真钞正面照片；自定义新增的面额未收录时显示「?」占位卡，可在地区页用「批量加照片」自己补。

## 照片规范

每张内置照片都由 `tools/fetch_photos.py` 的 `normalize()` 统一处理：OpenCV 找纸币四角 → 透视矫正摆平 → 去背景只留纯白底 → 等比放进 640×320 画布（596×276 内容框 + 22px 白边）。

前端再按每张钞的主色生成动漫风卡框（色块渐变描边 + 墨线内框 + 小星星 + 反光）。

每张照片还会由 `tools/make_thumbs.py` 生成一张 400×200 的 `-400.webp` 缩略图：列表卡片用 `<img srcset>` 在 400w / 640w 之间按屏幕选择，详情页和大图仍用 640w 原图，省流量又不牺牲放大清晰度。

**图片来源与版权**（详见 [CREDITS.json](assets/img/notes/CREDITS.json)）：

- 美元 7 张：美国印钞局作品，公共领域（另 1 张 2 美元金箔特别版为作者自摄）
- 老挝 7 张：Wikimedia Commons，CC BY-SA 4.0（处理后图片同许可）
- 越南 14 张及其他 3 张：作者自摄
- 其余：公开网页上的清晰正面参考图 / 商品图，版权归原站点与发行方，仅作收藏识别参考；如需商用或介意版权，可在面额详情里「换照片」或替换 `assets/img/notes/<地区>-<面额>.webp`

## 云同步（可选）

不接也能离线用。前端已指向作者部署的 Worker；自建：

```bash
cd worker
cp wrangler.toml.example wrangler.toml
npx wrangler kv namespace create NOTES   # 把返回的 id 填进 wrangler.toml
npx wrangler deploy
```

再把地址填到 `assets/app.js` 顶部的 `SYNC_API`；如果自建 Worker 设置了 `SHARED_KEY`，把同一个值再填到 `SYNC_KEY`（前端会随请求发送 `X-Key`）。设置页 → 云同步 → 输入至少 8 位的空间口令 → 连接云端。

- 口令只在本机用于 `SHA-256("notedex|" + 口令)` 派生空间 ID，不上传；**忘了找不回**
- 同步数据在云端 KV 中是明文存储，不是端到端加密；请使用足够长的口令，不要用生日、手机号等易猜数字
- 整份状态「最后修改者胜出」；本机上传的照片不同步，图片链接随状态同步

## 目录结构

```
NoteDex/
├── index.html / sw.js / manifest.webmanifest   入口与离线壳
├── assets/
│   ├── app.css / app.js    样式与全部交互（零依赖）
│   ├── data.js             152 地区 / 1811 面额（build_world.py 生成）
│   ├── fonts/              自托管 Baloo 2 + ZCOOL KuaiLe（OFL，按需分片）
│   ├── flags/              147 面国旗 SVG（MIT）
│   └── img/notes/          1811 张 640×320 WebP + CREDITS.json
├── desktop/                Windows 应用窗口启动器
├── worker/                 云同步 Worker（Cloudflare KV）
├── tools/                  build_world / fetch_photos / make_thumbs / make_icons / make_cartoon / check / smoke / shot
└── docs/                   README 截图 + cartoon/ 钞票风标签（make_cartoon.py 生成）
```

## 开发说明

- 数据：`python tools/build_world.py`；照片：`python tools/fetch_photos.py [--force]`，缩略图：`python tools/make_thumbs.py`，再跑 `build_world.py`
- 改了 `assets/*` 或 `data.js` 后，同步更新 `sw.js` 的 `SHELL_VERSION` 与 `index.html` 的 `?v=`；`node tools/check.mjs` 会校验版本号、数据、照片与缩略图
- `tools/smoke.mjs`：63 项交互测试（CDP 驱动 headless Edge，需本地 `python -m http.server 8899`）
- `desktop/launcher.vbs` 每次启动读取 `sw.js` 的 `SHELL_VERSION`，自动以最新版本号打开

## 数据来源 & License

- 国家 / 货币：mledoze/countries、iso4217-currencies-data（ODbL）；国旗：lipis/flag-icons（MIT）；字体：Baloo 2、ZCOOL KuaiLe（OFL 1.1，见 `assets/fonts/OFL-*.txt`）
- 代码与文档：[MIT](LICENSE)
- 内置照片：见上方「图片来源与版权」

## 贡献者

- **[@miras-1688](https://github.com/miras-1688)** — 设计、数据整理与校对、照片采集与拍摄、测试
- **DeepSeek** — 代码实现

## English

**NoteDex** is a lightweight anime card-binder style world banknote collection dex — a pure static, zero-dependency PWA covering **152 countries/regions, 1811 denominations and 1811 real banknote photos** (pure white background, rectified, uniform 640×320). Track condition, price, date, source and notes; wishlist; custom notes/regions; batch photo import; JSON backup; optional Cloudflare Worker sync. Code MIT licensed; see `CREDITS.json` for photo credits.

<sub>Keywords: world banknote collection · paper money · banknotes · foreign currency · numismatics · currency collector · world currencies · collection tracker · money collection app · offline PWA · 世界纸币图鉴 · 纸币收藏 · 外币收藏 · 钱币收藏 · 纸币图鉴 · 集钞 · 世界货币 · 收藏管理 · 离线应用</sub>
