# DSH ESP32 Connect · 0.2.0

可导入 DeepSeek Harness 的 ESP32 串口日志与板型配置助手。作者 / 团队：看山有颗星。

## 0.2.0 新增

- **AI Passport USB**：新增 ESP32-C3 板型，可沿用串口日志连接。
- **AI Passport 蓝牙**：用户在设备选择器选择硬件后，连接 GATT 并探测通行证、安装模式、BluFi 三类实际服务。支持主动断开、无线断线和页面卸载清理。设备选择器可能显示其他蓝牙设备，请选择自己的 AI Passport；相同服务 UUID 不等于身份认证。
- **项目预设**：内置 USB 日志、蓝牙连接、小智开发、S3 方屏、C6 圆屏方案；支持导入/导出 JSON，并随包提供 presets/*.json。
- **玩法详情兼容**：可导入 AI Passport `{ "ok": true, "play": {...} }` 详情 JSON，仅提取名称和项目链接，忽略固件、命令与其他未知字段。

先断开连接，再点击预设或导入 JSON（上限 64 KB）。导入后展示项目与推荐连接方式，再由用户手动点击连接。不会自动连接、写入设备、下载固件或执行代码。预设是本插件的连接项目格式，不是官方可刷写固件包。

蓝牙连接要求浏览器支持 Web Bluetooth、系统蓝牙开启、设备固件正在广播对应服务。使用支持此 API 的 Chrome/Edge；Desktop 权限由宿主决定。此版本只建立连接和识别服务，不发送 BluFi 配网、身份资料、OTA 或工卡写入命令。小智/其他玩法固件不一定暴露上述服务，找不到服务时会断开并提示。

协议依据：FoloToy/ai-passport-desktop 的 frontend/passport-ble/index.js、workcard.js、recovery.js、blufi.js。通行证服务 54524145-4341-5244-0000-000000000000；安装模式 FFF0；BluFi FFFF。未读取身份特征中的序列号或密钥。

## 当前功能

- 设置 → ESP32 硬件：用户授权 Web Serial 串口，选择波特率，实时查看日志、断开连接。
- 手动板型预设：AI Passport（ESP32-C3）、微雪 S3 方形 AMOLED 1.8 V2、C6 圆形 AMOLED 1.32、S3 ePaper、小智兼容板。
- 下载本地 JSON 连接方案，包含手动选择的板型、波特率和 USB 标识；不保存 Wi-Fi 密码，不写入设备。
- DSH AI 工具 `esp32_list_board_profiles`、`esp32_get_board_profile`：板型知识与检查清单，不把预设冒充已连接设备。

没有自动识别芯片、配网、刷写固件、浏览器日志转发到 AI 或设备远程控制。Web Serial 读取的是浏览器所在电脑的串口，不是云服务器串口。打开串口可能触发某些板卡重启。

## 导入测试

建议使用 Node.js ≥22.13、DSH 0.2.x Web profile，Chrome/Edge 打开本机 DSH 页面。插件无运行时 npm 依赖，无安装脚本。

在已有 `dsh` 命令的 PowerShell 中，从 GitHub 安装固定版本：

```powershell
dsh plugin --profile web add "github:wangxingweiwxw/DSH-ESP32-Connect#v0.2.0"
```

安装后在 DSH 插件页**启用 dsh-esp32-connect bundle**，重启 DSH Web，打开「设置 → ESP32 硬件」。只安装包不等于启用 bundle。

Desktop 用户先运行过 Desktop 以初始化 profile，再完全退出 Desktop：

```powershell
dsh plugin --profile desktop add "github:wangxingweiwxw/DSH-ESP32-Connect#v0.2.0"
```

重新打开 Desktop 并启用插件。Desktop 是否允许串口选择取决于其 Electron 权限配置；若提示不支持或无法授权，请改用 Chrome/Edge 中的 DSH Web。本次不修改 Desktop 权限代码。

若 `dsh` 未加入 PATH，请在你实际安装的 DSH 终端运行，或使用其 CLI 绝对路径。本包未发布到 npm，不能直接通过包名从 npm 安装。

## 验收步骤

1. 在设置中看到「ESP32 硬件」。
2. 手动选板型和波特率（默认 115200），点击连接，选择对应 COM 设备。
3. 观察设备日志。没有日志不代表未连接；USB 标识不证明芯片型号，乱码需核对波特率。
4. 断开后重新连接；拔掉 USB 应退出连接状态。
5. 导出 JSON，确认 `appliedToDevice` 为 false。
6. 对 AI 说：调用 `esp32_get_board_profile`，id 为 `s3-amoled-v2`。应获得板型检查清单，不应声称读取了硬件。

浏览器会话卸载时释放串口；日志仅在当前页面内存保留最近约 32000 字符，不传给 AI 或云端。设备日志可能含私密信息，请自行审阅后再分享。

## 不安装 DSH 时预览界面

源码目录运行 `npm run preview`，浏览器打开 http://127.0.0.1:4186 。独立预览从 esm.sh 加载 React，需要网络；正式 DSH 插件使用宿主共享 React，不使用该 CDN。预览服务只监听本机。

## 验证与兼容范围

`npm test` 检查插件注册/卸载、设置入口注册、串口流读取/取消/重连、权限拒绝与卸载竞态。串口测试使用模拟流，不代表真机测试。

基于本地归档 DSH 官方工具协议及 hxlog/dsh-mcp-tools 的公开插件结构实现；本机 PATH 未发现 dsh，尚未在用户 DSH 宿主或真实板卡验收。当前 14 项自动化测试通过，蓝牙使用模拟 GATT 服务验证，尚未进行 AI Passport 真机验收。请先按以上步骤测试，反馈 DSH 版本与错误信息。

参考：https://github.com/hxlog/dsh-mcp-tools 、https://github.com/deepseek-ai/deepseek-harness 、https://developer.chrome.com/docs/capabilities/serial 。本插件自行实现，未打包参考仓库或其依赖。
