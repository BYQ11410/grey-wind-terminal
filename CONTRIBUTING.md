# 参与贡献

**这个项目还很粗糙，非常欢迎你来补。** 不论是一行选择器、一段文档、一张截图，
还是把整个 macOS 分支写出来，都有价值。

下面有几条**踩过坑的硬规则**——不是流程要求，是为了让你少踩我踩过的坑。
先看完再动手，能省双方时间。

> 当前已知短板与"最想要的贡献"清单见
> [README 的项目状态一节](README.md#️-目前还不完善欢迎一起完善)。

---

## 一、环境

| 项 | 要求 |
|---|---|
| 系统 | Windows 10 / 11 |
| Node.js | ≥ 22（需要全局 `WebSocket`、`fetch`） |
| 客户端 | ChatGPT / Codex 桌面端（Appx 安装） |
| git | 无特殊要求；不想装可用 [MinGit](https://github.com/git-for-windows/git/releases) 便携版 |

`.ps1` 脚本不需要管理员权限。

---

## 二、编码铁律（最容易翻车的地方）

### ① `.ps1` 必须存成 **UTF-8 带 BOM**

PowerShell 5.1 对无 BOM 的 UTF-8 会按 GBK 解析，结果是整篇中文变乱码、并且**报语法错误**：

```
字符串缺少终止符: "。
```

这不是代码错，是编码错。保存时选「UTF-8 with BOM」，或用命令转换：

```powershell
$p = 'src\guard.ps1'
$t = [IO.File]::ReadAllText($p)          # 以 UTF-8 读
[IO.File]::WriteAllText($p, $t, (New-Object System.Text.UTF8Encoding($true)))   # $true = 带 BOM
```

### ② `.mjs` / `.md` / `.json` 用 **UTF-8 无 BOM**

Node 不认 BOM 在 `.mjs` 里会报 `Unexpected token`。
提交信息也别用带 BOM 的文件，否则 GitHub 上会看到 `﻿feat:` 这种脏字符。

### ③ 换行统一 **LF**

仓库里 `.gitattributes` 未强制，请自行保持 LF，避免整文件 diff。

---

## 三、改面板结构的规则

### 改了 `RAIL_HTML` 或面板 CSS，必须把 `RAIL_VER` 加一

```js
var RAIL_VER = '6';   // ← 改成 '7'
```

原因：注入是「节点已存在就复用」，只有版本号不同才会重建：

```js
if (rail.getAttribute('data-ver') !== RAIL_VER) {
  rail.innerHTML = RAIL_HTML;
  rail.setAttribute('data-ver', RAIL_VER);
}
```

**忘了加一的表现**：代码改了、页面没变，你会以为是热更新失效。

### 改完样式必须重启注入器

Node 只在**进程启动时**读文件。`--watch` 每 6 秒重连时用的仍是内存里的旧代码：

```powershell
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like '*inject.mjs*' } | Stop-Process -Force
```

守护会在 5 秒内用新代码把它拉起来。

---

## 四、两个不要踩的坑（都是实际故障）

### ① 不要用 `MutationObserver` 做「观察 + 写入」闭环

错误写法：

```js
new MutationObserver(fix).observe(document.body, { childList: true, subtree: true, characterData: true });
// fix() 内部会写 el.textContent
```

写 `textContent` 会产生新的 mutation 记录，回调是微任务、一定会送达，于是「写 → 观察 → 再写」无限循环，**渲染进程 CPU 打满、窗口卡死**。

`busy` 标志**挡不住**——它在同步代码里立刻复位，记录送达时早已是 `false`。

正确做法：放进已有的 1 秒 `tick()` 里做定时纠正，有界、无递归。

### ② 居中补偿只能作用在**一层**容器上

右侧面板占了 268px，客户端仍按视口居中，需要补偿：

```css
html[data-gw-rail="on"] main { transform: translateX(calc(var(--gw-rail-w) * -0.5)); }
```

如果同时给 `main` + `[class*="Greeting-"]` + `[class*="Composer"]` 都加，
嵌套元素会各应用一次，累加成 `-railW`，输入框被推出屏幕（实测中心变成 `-48px`）。

---

## 五、素材不要提交

`assets/` 已在 `.gitignore` 中。**人物立绘、游戏壁纸、第三方字体一律不要进仓库**，
理由见 [docs/素材与授权.md](docs/素材与授权.md)。

需要占位素材时用生成脚本，不要手绘后提交：

```powershell
python tools/make-assets.py
```

---

## 六、提交前自检

```powershell
# 1. 语法
node --check src/inject.mjs
powershell -NoProfile -Command "$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('src\guard.ps1',[ref]$null,[ref]$e); if($e){$e|%{$_.Message}}else{'ok'}"

# 2. 不要有个人路径
Select-String -Path src\*.mjs,src\*.ps1 -Pattern 'C:\\Users\\|D:\\Node|E:\\dsh'

# 3. 不要有素材泄漏
git status --ignored --porcelain | Select-String 'assets/' -NotMatch

# 4. 冒烟：单次注入是否成功
node src/inject.mjs 9223
```

期望 `inject: ok` 且 `verify:` 里 `rail:true`。

---

## 七、提 PR

1. Fork → 建分支：`fix/selector-2026-12` 或 `feat/xxx`
2. 一个 PR 只做一件事，别把格式化和功能混在一起
3. PR 描述里写清：
   - 客户端版本（前后对比）
   - 改了哪个选择器
   - 怎么验证的（截图或 `verify:` 输出）
4. 改了 `RAIL_VER` 请注明

---

## 八、客户端更新后怎么办

这是本项目的主要维护工作。步骤：

1. 打开客户端，F12 或 devtools 不可用，就用 `tools/probe.mjs` 探结构
2. 看四个锚点哪个失效：

| 选择器 | 用途 |
|---|---|
| `.bg-surface` | 主面板透明化 |
| `.app-shell-left-panel` | 左侧栏 |
| `.heading-xl` | 首页大标题 |
| `button[aria-label="打开个人资料菜单"]` | 账户头像 |

3. 用新类名替换，`.bg-surface` 这类工具类通常稳定，`Greeting-XXXX` 这类带哈希的容易变
4. 同步更新 `docs/原理.md` 里的表格
