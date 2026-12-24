# NoteDex 桌面启动器（Windows）

双击 `launcher.vbs`（或桌面上的 **NoteDex** 快捷方式），会用 Edge / Chrome 的「应用窗口」模式打开 NoteDex 在线版——没有地址栏和标签页，像独立桌面 App，任务栏可固定。

- 使用系统默认浏览器配置，和网页版共享收藏数据与云同步登录。
- 没装 Edge / Chrome 时自动退回默认浏览器打开。
- 想改成自己部署的地址：编辑 `launcher.vbs` 里的 `url`。
- 手动做快捷方式：右键 `launcher.vbs` → 发送到 → 桌面快捷方式，再在属性里把图标改成 `NoteDex.ico`。

## 版本自动更新

- `launcher.vbs` 每次启动都会读取仓库根目录 `sw.js` 里的 `SHELL_VERSION`（`notedex-shell-vNN`），自动把地址打开成 `https://miras-1688.github.io/NoteDex/?v=NN`。
- 所以每次发版只要按流程改了 `sw.js` 的版本号，桌面启动器就跟着"换新地址"——应用窗口会直接加载最新版，不会停在旧缓存；无需重新创建快捷方式（桌面 NoteDex 快捷方式指向的就是本目录的 `launcher.vbs`）。
- 如果 `sw.js` 读不到（例如只拷走了 launcher），就退回不带参数的原始地址。
