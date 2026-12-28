# NoteDex 桌面启动器（Windows）

双击 `launcher.vbs` 或桌面上的 NoteDex 快捷方式，会启动本地项目并用 Edge / Chrome 的应用窗口打开。

## 本地运行

- 需要 Node.js。启动器会查找常见安装路径中的 `node.exe`。
- 本地地址为 `http://127.0.0.1:18765/`，服务只监听本机。首次启动后服务会在后台运行，关闭窗口不会停止服务。
- 本地地址和 GitHub Pages 使用不同的浏览器存储。已有收藏可先在网页版导出，再在本地版导入。云同步需要服务端支持当前版本。
- 修改项目文件后重新打开页面即可查看。若仍看到旧样式，先刷新页面。
- 如果没有 Edge / Chrome，启动器会尝试使用系统默认浏览器。

## 在线版

在线版地址为 https://miras-1688.github.io/NoteDex/ 。在线版随 GitHub Pages 发布更新，本地修改不会自动发布。

## 手动启动

在项目根目录执行 `node desktop/local-server.cjs`，然后打开本地地址。按 Ctrl+C 停止手动启动的服务。
