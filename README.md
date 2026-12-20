<div align="center">

<img src="assets/icon-192.png" width="88" alt="NoteDex 图标：一张像素风味金框纸币">

# NoteDex · 世界纸币图鉴

### 把全世界的流通纸币，一张一张收进卡册。

**152 个国家和地区 · 964 个面额 · 546 张真钞照片**

[💴 **立即打开在线图鉴**](https://miras-1688.github.io/NoteDex/)　·　[🖼️ 照片规范](#照片规范)　·　[☁️ 云同步](#云同步可选)

[![Regions](https://img.shields.io/badge/regions-152-ff7a6b?style=for-the-badge)](#)
[![Denominations](https://img.shields.io/badge/denominations-964-ffb03b?style=for-the-badge)](#)
[![Photos](https://img.shields.io/badge/real_photos-546-3ddc97?style=for-the-badge)](#)
[![PWA](https://img.shields.io/badge/PWA-offline_ready-5ab8ff?style=for-the-badge)](#)
[![License](https://img.shields.io/badge/license-MIT-9b7bff?style=for-the-badge)](LICENSE)

<sub>纯静态 HTML / CSS / JavaScript · 零依赖 · 不用注册 · 本地优先 · 可选云同步 · MIT</sub>

<a href="https://miras-1688.github.io/NoteDex/">
  <img src="docs/us.png" width="920" alt="NoteDex 美国地区页：1 / 2 / 5 / 10 / 20 / 50 / 100 美元 + 金箔 2 美元纪念版">
</a>

<sub>打开网页就能用；手机 / 平板浏览器里「添加到主屏幕」，离线也能翻卡册。<br>觉得好用的话，点个 ⭐ Star 支持一下～</sub>

</div>

## 展示界面｜九大货币

<table>
  <tr>
    <td align="center"><strong>美元 · 100</strong><br><img src="docs/cartoon/usd.svg" width="190" alt="卡通 100 美元纸币"></td>
    <td align="center"><strong>欧元 · 100</strong><br><img src="docs/cartoon/eur.svg" width="190" alt="卡通 100 欧元纸币"></td>
    <td align="center"><strong>英镑 · 50</strong><br><img src="docs/cartoon/gbp.svg" width="190" alt="卡通 50 英镑纸币"></td>
  </tr>
  <tr>
    <td align="center"><strong>日元 · 10,000</strong><br><img src="docs/cartoon/jpy.svg" width="190" alt="卡通 10,000 日元纸币"></td>
    <td align="center"><strong>人民币 · 100</strong><br><img src="docs/cartoon/cny.svg" width="190" alt="卡通 100 元人民币纸币"></td>
    <td align="center"><strong>瑞士法郎 · 100</strong><br><img src="docs/cartoon/chf.svg" width="190" alt="卡通 100 瑞士法郎纸币"></td>
  </tr>
  <tr>
    <td align="center"><strong>澳元 · 100</strong><br><img src="docs/cartoon/aud.svg" width="190" alt="卡通 100 澳元纸币"></td>
    <td align="center"><strong>加元 · 100</strong><br><img src="docs/cartoon/cad.svg" width="190" alt="卡通 100 加元纸币"></td>
    <td align="center"><strong>港币 · 1,000</strong><br><img src="docs/cartoon/hkd.svg" width="190" alt="卡通 1,000 港元纸币"></td>
  </tr>
</table>

<p align="center"><sub>九大货币卡通卡面：美元 · 欧元 · 英镑 · 日元 · 人民币 · 瑞士法郎 · 澳元 · 加元 · 港币（<code>tools/make_cartoon.py</code> 生成）</sub></p>

> 内置 **546 张**真钞正面照片，覆盖 **81 个国家 / 地区**，全部走同一套处理管线（见[照片规范](#照片规范)）。

## 核心体验

- **按大洲逛全世界**：152 个国家和地区、964 个面额（现行流通 936 + 往期版别 28，全部计入进度）；可按大洲 / 状态筛选，搜索国家、英文名或货币代码
- **记录每张钞**：品相（UNC / AUNC / XF / VF / F）、到手价、到手日期、入手渠道、备注、心愿单；同一面额可加多张副本分开记
- **自由增删**：任意地区可添加自定义面额、新建自定义地区；隐藏预设面额后一键恢复
- **照片三件套**：📷 换照片（自动统一成 640×320）、🔗 图片链接（随云同步）、📷 批量加照片（按文件名里的面额数字自动匹配）；本机照片存在 IndexedDB，不上传
- **统计**：总完成度、累计花费、平均每张、分大洲进度、最近入手、心愿单
- **PWA + 本地优先**：可安装到主屏、离线可用；数据存在 `localStorage`，支持 JSON 导出 / 导入，可选 Cloudflare Worker 云同步

## 怎么用

1. 打开 [在线版](https://miras-1688.github.io/NoteDex/)，无需注册或安装
2. 点进地区，点面额卡「收进图鉴」；卡片右下角绿色 **＋** 可一键快速收录
3. 没收录的先加 ♡ 心愿单；统计页看完成度与花费
4. 手机 / 平板浏览器菜单里「添加到主屏幕」，像 App 一样离线使用

## 内置地区分布

| 大洲 | 地区 | 面额 | 已内置照片 |
| --- | ---: | ---: | --- |
| 亚洲 | 49 | 339 | 333 张（48 个地区） |
| 欧洲 | 20 | 123 | 119 张（20 个地区） |
| 非洲 | 42 | 231 | 21 张（4 个地区） |
| 北美洲 | 20 | 131 | 19 张（3 个地区） |
| 南美洲 | 12 | 93 | 44 张（4 个地区） |
| 大洋洲 | 9 | 47 | 10 张（2 个地区） |
| **合计** | **152** | **964** | **546 张 / 81 个地区** |

> 暂缺 7 个面额（所在地区其它面额有照片）：巴林 10、伊朗 5,000,000、乌兹别克斯坦 2,000、波黑 200、冰岛 10,000、北马其顿 50、塞尔维亚 5,000。其余没有内置照片的面额：未收录时显示「?」占位卡，收录后显示卡通卡面，可在地区页用「批量加照片」自己补。

## 照片规范

每张内置照片都由 `tools/fetch_photos.py` 的 `normalize()` 统一处理：OpenCV 找纸币四角 → 透视矫正摆平 → 去背景只留纯白底 → 等比放进 640×320 画布（596×276 内容框 + 22px 白边）。

前端再按每张钞的主色生成动漫风卡框（色块渐变描边 + 墨线内框 + 小星星 + 反光）。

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

再把地址填到 `assets/app.js` 顶部的 `SYNC_API`。设置页 → 云同步 → 输入至少 4 位的空间密码 → 连接云端。

- 密码只在本机用于 `SHA-256("notedex|" + 密码)` 派生空间 ID，不上传；**忘了找不回**
- 整份状态「最后修改者胜出」；本机上传的照片不同步，图片链接随状态同步

## 目录结构

```
NoteDex/
├── index.html / sw.js / manifest.webmanifest   入口与离线壳
├── assets/
│   ├── app.css / app.js    样式与全部交互（零依赖）
│   ├── data.js             152 地区 / 964 面额（build_world.py 生成）
│   ├── fonts/              自托管 Baloo 2 + ZCOOL KuaiLe（OFL，按需分片）
│   ├── flags/              147 面国旗 SVG（MIT）
│   └── img/notes/          546 张 640×320 WebP + CREDITS.json
├── desktop/                Windows 应用窗口启动器
├── worker/                 云同步 Worker（Cloudflare KV）
├── tools/                  build_world / fetch_photos / make_icons / make_cartoon / smoke / shot
└── docs/                   README 截图 + cartoon/ 九大货币卡通卡面（make_cartoon.py 生成）
```

## 开发说明

- 数据：`python tools/build_world.py`；照片：`python tools/fetch_photos.py [--force]`，再跑 `build_world.py`
- 改了 `assets/*` 或 `data.js` 后，同步更新 `sw.js` 的 `CACHE_NAME` 与 `index.html` 的 `?v=`
- `tools/smoke.mjs`：42 项交互测试（CDP 驱动 headless Edge，需本地 `python -m http.server 8899`）
- `desktop/launcher.vbs` 每次启动读取 `sw.js` 的 `CACHE_NAME`，自动以最新版本号打开

## 数据来源 & License

- 国家 / 货币：mledoze/countries、iso4217-currencies-data（ODbL）；国旗：lipis/flag-icons（MIT）；字体：Baloo 2、ZCOOL KuaiLe（OFL 1.1，见 `assets/fonts/OFL-*.txt`）
- 代码与文档：[MIT](LICENSE)
- 内置照片：见上方「图片来源与版权」

## English

**NoteDex** is a lightweight anime card-binder style world banknote collection dex — a pure static, zero-dependency PWA covering **152 countries/regions, 964 denominations and 546 real banknote photos** (pure white background, rectified, uniform 640×320). Track condition, price, date, source and notes; wishlist; custom notes/regions; batch photo import; JSON backup; optional Cloudflare Worker sync. Code MIT licensed; see `CREDITS.json` for photo credits.

<sub>Keywords: world banknote collection · paper money · banknotes · foreign currency · numismatics · currency collector · world currencies · collection tracker · money collection app · offline PWA · 世界纸币图鉴 · 纸币收藏 · 外币收藏 · 钱币收藏 · 纸币图鉴 · 集钞 · 世界货币 · 收藏管理 · 离线应用</sub>
