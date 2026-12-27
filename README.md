<div align="center">

<img src="assets/icon-192.png" width="80" alt="NoteDex 图标">

# NoteDex · 世界纸币图鉴

把世界纸币收进自己的数字卡册。

[**打开在线图鉴**](https://miras-1688.github.io/NoteDex/) · [功能介绍](#功能) · [本地运行](#本地运行) · [云同步部署](#云同步部署) · [图片来源](#数据与图片来源)

[![检查](https://github.com/miras-1688/NoteDex/actions/workflows/check.yml/badge.svg)](https://github.com/miras-1688/NoteDex/actions/workflows/check.yml) [![MIT](https://img.shields.io/badge/代码许可-MIT-blue)](LICENSE) ![PWA](https://img.shields.io/badge/PWA-本地优先-2b2d5b)

[![美国纸币卡册界面](docs/og-cover.jpg)](https://miras-1688.github.io/NoteDex/)

<sub>152 个国家和地区 · 1811 个面额 · 纯静态网页 · 支持安装到主屏幕</sub>

</div>

## 功能

- 按地区、货币代码和收藏状态查找纸币，浏览现行与往期版别。
- 为同面额的多张纸币分别记录品相、价格、日期与备注，管理心愿单。
- 添加自定义地区和面额，上传本机照片或填写图片链接。
- 查看收藏进度与花费统计，导出包含本机照片的 JSON 备份。
- 支持 PWA 和可选云同步。离线时可使用已缓存的内容，首次访问的图片和字体需要联网加载。

<details>
<summary>查看界面截图</summary>

![图鉴首页](docs/hero.png)

| 地区详情 | 手机界面 |
| --- | --- |
| ![美国地区页](docs/us.png) | ![手机首页](docs/m-home.png) |

</details>

## 本地运行

项目无需构建步骤。使用任意静态 HTTP 服务从仓库根目录启动，例如

```bash
python -m http.server 8899
```

打开 http://localhost:8899/ 。Service Worker 和云同步需要安全上下文，开发时可使用 localhost。

## 开发与检查

Node.js 22 或更新版本可运行无第三方依赖的检查。

```bash
npm run check
npm test
```

检查包括版本一致性、图片尺寸、署名映射和关键面额，以及同步冲突、凭证验证和请求限制的模拟测试。图片核对范围和待确认事项见[图片审核记录](docs/image-audit.md)。浏览器交互测试见 `tools/smoke.mjs`，需要单独启动带调试端口的隔离浏览器和本地静态服务。

发布静态资源时同步递增 `sw.js` 的 `SHELL_VERSION` 与 `index.html` 的 `?v=`，并更新 `sw.js` 中的预缓存资源版本。图片与字体按需缓存。

## 云同步部署

默认前端指向项目维护者的 Worker。自建服务需要 Cloudflare Workers、SQLite Durable Objects 和 Rate Limiting 绑定，使用 Wrangler 4.36.0 或更新版本。

1. 新部署可将 `worker/wrangler.toml.example` 复制为 `worker/wrangler.toml`。已有配置时请合并 Durable Objects、迁移和限流绑定，保留原有 KV ID。检查 Worker 名称和账户内唯一的限流 `namespace_id`。
2. 在 `worker` 目录运行 `npx wrangler deploy`，把部署地址填入 `assets/app.js` 的 `SYNC_API`。
3. 在设置页输入较长的随机空间口令连接。多设备使用相同口令。

口令在本机通过 PBKDF2 派生凭证。凭证保存在浏览器本地存储中，持有凭证即可访问空间。云端状态为明文，未提供端到端加密。同步使用服务端版本检查，冲突时需要手动选择保留哪一份。

### 从旧版迁移

**升级前先在每台设备导出备份。** 新版 Worker 与旧版客户端的接口不兼容。先部署 Worker，再更新网页客户端。

如需从旧 KV 空间迁移，在新 Worker 配置中保留原 `NOTES` KV 绑定，并临时设置 `ALLOW_LEGACY_SYNC = "true"`。使用原口令连接，新空间为空时可选择载入旧数据。确认迁移成功后关闭该开关。旧 KV 数据不会由迁移流程删除。无法访问旧 KV 时，可通过本机备份恢复。

## 数据与图片来源

- 国家与货币数据来自 mledoze/countries 和 iso4217-currencies-data。国旗来自 lipis/flag-icons，字体许可见 `assets/fonts/`。
- 每张图片的来源记录见 [CREDITS.json](assets/img/notes/CREDITS.json)。部分图片只有公开网页来源记录，使用前需核实相应授权。代码的 MIT 许可不涵盖第三方图片。
- 代码与文档使用 [MIT 许可](LICENSE)。

## 项目结构

```text
assets/      页面样式、交互、数据与图片
desktop/     Windows 启动器
worker/      云同步服务与部署示例
tools/       数据构建、完整性检查与测试
docs/        界面截图
```

## English

NoteDex is a static, local-first banknote collection PWA. Browse 152 regions and 1,811 denominations, track individual copies and conditions, and back up collections with local photos. [Open NoteDex](https://miras-1688.github.io/NoteDex/). Optional Cloudflare sync requires the Worker configuration described above.
