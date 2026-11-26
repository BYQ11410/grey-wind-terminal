# grey-wind-terminal

通过 **Chrome DevTools Protocol（CDP）** 给 ChatGPT / Codex 桌面端注入一套深空主题：
壁纸、金色标题、右侧「星区状态」面板（人物竖幅 + 实时监控 + 日历 + 事件流）。

> **这不是官方或授权工具。** 本项目只修改**本地客户端的渲染**，不触碰服务端、
> 不绕过付费、不读取聊天内容。修改客户端可能违反服务条款，使用前请自行判断风险。

![界面效果](docs/preview.png)

法医级细节说明：右侧「星区状态」面板里的 CPU / 内存 / 磁盘 / GPU / 上下行
全部来自 Windows 性能计数器，不是装饰数据。

![右侧面板特写](docs/preview-rail.png)

---

## ⚠️ 目前还不完善，欢迎一起完善

这个项目是**一个人在自己机器上做出来的**，能跑通，但离"完备"差得远。
把短板写在这里，省得你踩了坑才发现：

| 已知不足 | 说明 |
|---|---|
| **只验证过一个客户端版本** | 当前只在 `26.1120.6357.0` 上跑过；别的版本大概率要用 devtools 重新找选择器 |
| **仅支持 Windows** | 启动/守护是 PowerShell 脚本，macOS 需要重写（CDP 部分其实通用） |
| **依赖 DOM 注入** | 客户端大版本更新后选择器会失效，这是这类方案的根本代价 |
| **接管会重启一次** | 从"开始菜单"这种无法携带参数的入口打开时，守护会关掉再重启才有主题 |
| **GPU 数值是近似** | 取所有 `engtype_3D` 引擎占用之和，多进程会重复累加，偏高 |
| **没有自动化测试** | 只有 `tools/probe.mjs` 手动探针，改完靠肉眼验证 |
| **主题只有一套** | 配色硬编码在 `inject.mjs` 里，还没有多主题切换 |
| **没有安装器** | 需要手动 `config.json` + 双击脚本 |

### 想参与的话，这些是我最想要的

- [ ] **多版本适配**：把你的客户端版本 + 四个锚点的实际类名提成 Issue，就能扩充兼容表
- [ ] **macOS 支持**：`open -a` + 同样的 CDP 逻辑，脚本换成 shell
- [ ] **配置文件化**：把配色、面板宽度、要不要日历/监控都挪进 `config.json`
- [ ] **多主题**：抽出 palette 层，让 `灰风/星港/发射塔` 变成可选预设
- [ ] **选择器自愈**：注入失败时自动尝试相似的类名并记录，降低更新后的维护成本
- [ ] **更准的 GPU 占用**：按 adapter 聚合去重，而不是简单求和

**任何形式的贡献都欢迎**：提 Issue 报错、补文档、改一行选择器、加一个截图，
都算。不知道怎么开始就看 [CONTRIBUTING.md](CONTRIBUTING.md)，
或者直接开个 Issue 说"我想做 X"，我会给方向和边界。

不用怕改坏——这个项目的维护成本本来就很低，改错了回退也容易。

---

## 为什么不用现成的换肤工具

市面上有 [OpenChatGPTSkin](https://github.com/u2bo/OpenChatGPTSkin) 这类工具，它通过一个
「适配器」对接客户端。问题在于**客户端一更新，适配器的 DOM 选择器就失效**：

```
THEME_APPLY_FAILED: Theme verification failed
```

它的安全设计是「注入后校验自己挂的图层是否存在」，校验不过就整体回滚，
所以表现为「主题装不上、一点就退出」。

本项目换了个思路：**不依赖适配器的选择器推断**，而是

1. 用 CDP 直接连上客户端
2. 自己写样式与图层（`<style id="gw-style">` + `#gw-deco` + `#gw-rail`）
3. 每 6 秒重连一次重注入，抗页面重载

代价是需要自己维护选择器（本文档记录了当前用到的那几个），好处是**不受适配器版本限制**。

---

## 安装

### 0. 前置

| 项 | 要求 |
|---|---|
| 系统 | Windows 10 / 11 |
| Node.js | ≥ 22（需要全局 `WebSocket` 与 `fetch`） |
| 客户端 | ChatGPT / Codex 桌面端（Appx 安装） |

### 1. 取仓库

```powershell
git clone https://github.com/<you>/grey-wind-terminal.git
cd grey-wind-terminal
```

### 2. 配置

```powershell
Copy-Item config.example.json config.json
```

按需修改：

| 字段 | 说明 |
|---|---|
| `cdpPort` | 调试端口，默认 9223 |
| `nodePath` | `node` 的路径，默认走 PATH |
| `appxPackage` | 客户端 Appx 包名，用 `Get-AppxPackage *Codex*` 查 |
| `assetsDir` | 自备素材目录，默认 `../assets`（相对 `src/`） |

### 3. 素材

仓库**已包含**可直接使用的主题素材（`assets/` 与 `theme/assets.example/`），
克隆后无需额外准备即可运行。

`assets/` 里可以替换成你自己的图：

| 文件 | 用途 | 建议尺寸 |
|---|---|---|
| `background.jpg` | 壁纸 | ≥1920×1080 |
| `banner-face.jpg` | 右侧面板顶部竖幅 | 竖构图 |
| `profile-avatar.png` | 账户头像 | 256×256 |
| `deco-*.png` | 几何装饰，可覆盖 | — |

仓库还附带两张备选壁纸：`background-city.jpg`（星港远景）、
`background-pad.jpg`（发射塔），在 `src/inject.mjs` 里改 `BG` 常量即可切换。

素材缺失时会自动回退到 `theme/assets.example/` 的程序生成占位图。

### 4. 运行

```powershell
powershell -ExecutionPolicy Bypass -File src\launch.ps1
```

它会：关闭现有客户端 → 带 `--remote-debugging-port` 启动 → 等 CDP 就绪 → 注入并常驻。

### 5. 常驻守护（推荐）

```powershell
powershell -ExecutionPolicy Bypass -File src\guard.ps1
```

守护每 5 秒检查一次，三种状态：

| 状态 | 行为 |
|---|---|
| 有 CDP 端口 | 只保证注入器在线，**不动窗口** |
| 无 CDP 端口 | 默认只记一条日志（`-Takeover` 才会重启，重启即"卡退"） |
| App 未运行 | **保活**：5 秒后自动以受管模式拉起，等 CDP 就绪 |

**默认行为是接管**：主题必须从调试端口启动，而运行中的进程无法后加参数，
所以遇到"无端口实例"时守护会**先尝试正常关窗、再重启为受管实例**，
观感是一次短暂重启（约 20~25 秒）。

不想让窗口被关掉，加 `-NoTakeover`：

```powershell
powershell -ExecutionPolicy Bypass -File src\guard.ps1 -NoTakeover
```

代价是：从开始菜单那种**无法携带参数**的入口打开时，该次会话没有主题。
日常想零重启，就把 `src\launch.ps1` 的快捷方式固定到任务栏／开始菜单。

### 6. 开机自启

```powershell
# 让 boot.ps1 在登录时运行：带主题启动 + 拉起守护（不接管）
$lnk = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\grey-wind.lnk"
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = "powershell.exe"
$s.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Resolve-Path src\boot.ps1) + '"'
$s.WindowStyle = 7
$s.Save()
```

`boot.ps1` 逻辑：端口已在听 → 复用不重启；否则带主题启动；守护没跑就拉起。

---

## 它长什么样

| 位置 | 内容 |
|---|---|
| 壁纸 | 全窗口，`background-position` 可在 `inject.mjs` 里调 |
| 首页标题 | 替换为「已成功接入终端」，`MutationObserver` 防 React 覆盖 |
| 右侧面板 | 人物竖幅（Ken Burns + 扫描光带 + 星点呼吸）／状态 3 行／实时监控／月历／事件流 |
| 左下角 | 账户头像改为方框金边样式 |

### 实时监控是真数据

浏览器拿不到系统 CPU，所以数据由注入器采集后推给页面：

```
注入器（Node）
  └─ 每 6 秒 PowerShell 采一次性能计数器 → window.__gwMetrics = {...}
页面 tick()（每秒）
  └─ 读 window.__gwMetrics → 更新进度条
```

| 指标 | 数据源 |
|---|---|
| CPU | `Win32_PerfFormattedData_PerfOS_Processor` |
| 内存 | `Win32_OperatingSystem` 空闲/总量 |
| 磁盘 | `Win32_PerfFormattedData_PerfDisk_PhysicalDisk` |
| GPU | `GPUEngine` 中 `engtype_3D` 之和（近似值） |
| 上下行 | `Get-NetAdapterStatistics` 两次采样差 |

页面侧**永远不执行系统命令**；注入器断线时保留上次数值。

---

## 目录结构

```
src/inject.mjs     注入器：CDP 连接 + 样式注入 + 面板构建 + 监控渲染
src/launch.ps1     启动：定位 Appx → 带端口启动 → 等 CDP → 注入
src/guard.ps1      守护：端口探测 + 保活重启 + 可选接管
src/boot.ps1       登录自启：带主题启动 + 拉起守护
theme/             OpenChatGPTSkin Schema v4 主题（可选，给现成工具用）
theme/assets.example/  占位素材（MIT）
tools/make-assets.py   占位素材生成脚本
docs/原理.md        CDP 注入原理与关键选择器
docs/素材与授权.md  素材来源与授权说明
```

---

## 已知问题

| 现象 | 原因 / 处理 |
|---|---|
| 主题不出现 | 先看 `curl http://127.0.0.1:<port>/json` 有没有 `"type":"page"` |
| 面板结构改了不生效 | `RAIL_VER` 要 +1，否则 rail 不重建 |
| 改了 `inject.mjs` 没变化 | 注入器读的是启动时的代码，需重启注入器 |
| GPU 数值偏高 | 按引擎求和，多进程会累加，属近似值 |
| 窗口最小化时截图失败 | 合成器不出帧，属正常现象 |
| 内容偏右 | 右侧面板占位后 App 仍按视口居中，已用 `main { translateX(-railW/2) }` 补偿 |
| 打开后窗口"闪退" | 那是接管重启（默认行为）。加 `-NoTakeover` 即不会动你的窗口 |
| 从开始菜单打开没主题 | Store 应用激活无法携带参数；改用 `launch.ps1` 的快捷方式 |

## 兼容性

客户端更新后可能改 DOM。当前依赖的选择器集中在这几处，失效时改这里即可：

```js
.bg-surface                // 主体面板（背景透明化）
.app-shell-left-panel      // 左侧栏
.heading-xl                // 首页大标题
button[aria-label="打开个人资料菜单"]   // 账户头像
```

## 许可

代码与自绘素材：MIT。
人物立绘、壁纸、第三方字体：**不在仓库内**，需自备并自行确认授权。
详见 [LICENSE](LICENSE) 与 [docs/素材与授权.md](docs/素材与授权.md)。

## 免责声明

本项目与 OpenAI、Paradox Interactive 均无关联。
仓库内主题素材由项目维护者提供，其授权情况见 [docs/素材与授权.md](docs/素材与授权.md)。
仅供学习与个人美化使用；因使用本项目导致的账号风险、条款违规或版权纠纷，
由使用者自行承担。
