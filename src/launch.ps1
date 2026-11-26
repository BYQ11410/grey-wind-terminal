# 灰风·虚境终端 —— 一键启动并注入主题
# 流程：关闭普通 ChatGPT -> 带调试端口直接启动 -> 等 CDP -> 注入并常驻自愈
param([int]$DelaySeconds = 0)

if ($DelaySeconds -gt 0) {
    Write-Host "[灰风] 等待 $DelaySeconds 秒（开机自启用）..." -ForegroundColor DarkYellow
    Start-Sleep -Seconds $DelaySeconds
}

$ErrorActionPreference = 'Continue'

$HERE   = Split-Path -Parent $MyInvocation.MyCommand.Path
$INJECT = Join-Path $HERE 'inject.mjs'

$CFG = @{ cdpPort = 9223; nodePath = 'node'; appxPackage = 'OpenAI.Codex' }
$cfgFile = Join-Path (Split-Path -Parent $HERE) 'config.json'
if (Test-Path $cfgFile) {
    try {
        $j = Get-Content $cfgFile -Raw | ConvertFrom-Json
        if ($j.cdpPort)     { $CFG.cdpPort = [int]$j.cdpPort }
        if ($j.nodePath)    { $CFG.nodePath = $j.nodePath }
        if ($j.appxPackage) { $CFG.appxPackage = $j.appxPackage }
    } catch { }
}
$NODE = $CFG.nodePath
$PORT = $CFG.cdpPort

function Write-Step($msg) { Write-Host "[灰风] $msg" -ForegroundColor Yellow }

Write-Step '关闭已运行的 ChatGPT / codex ...'
Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.MainWindowTitle -ne '') { [void]$_.CloseMainWindow() }
}
Start-Sleep -Seconds 4
Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 5
Write-Step "剩余 ChatGPT 进程: $((Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Measure-Object).Count)"

# --- 1. 定位 App（走 Appx 包注册信息） ---
$exe = $null
$pkg = Get-AppxPackage -Name $CFG.appxPackage -ErrorAction SilentlyContinue
if ($pkg) { $exe = Join-Path $pkg.InstallLocation 'app\ChatGPT.exe' }
if (-not ($exe -and (Test-Path $exe))) {
    $exe = Get-ChildItem 'C:\Program Files\WindowsApps' -Directory -Filter 'OpenAI.Codex*' -ErrorAction SilentlyContinue |
           Sort-Object Name -Descending | Select-Object -First 1 |
           ForEach-Object { Join-Path $_.FullName 'app\ChatGPT.exe' }
}
if (-not ($exe -and (Test-Path $exe))) {
    Write-Step '找不到 ChatGPT.exe，请确认 ChatGPT 桌面端已安装。'
    exit 1
}
Write-Step "App: $exe"

# --- 2. 带调试端口启动 ---
Write-Step "启动（CDP 端口 $PORT）..."
Start-Process -FilePath $exe -ArgumentList "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=$PORT"
Start-Sleep -Seconds 3

# --- 3. 等 CDP 就绪：端口监听 + 页面目标 ---
$cdpPort = $null
for ($i = 1; $i -le 45; $i++) {
    Start-Sleep -Seconds 2
    $listen = Get-NetTCPConnection -LocalPort $PORT -State Listen -ErrorAction SilentlyContinue
    if ($listen) {
        $probe = & curl.exe -sS --max-time 3 "http://127.0.0.1:$PORT/json" 2>&1
        if ($probe -match '"type"') { $cdpPort = $PORT; break }
        if ($i % 5 -eq 0) { Write-Step "端口已监听，等待页面目标 ... ($($i*2)s)" }
    } elseif ($i % 5 -eq 0) {
        Write-Step "等待 App 启动 ... ($($i*2)s)"
    }
}
if (-not $cdpPort) {
    Write-Step '等待 CDP 超时。ChatGPT 可能未正常启动。'
    exit 1
}
Write-Step "CDP 就绪: 端口 $cdpPort"

# --- 4. 清掉旧的注入器进程 ---
$old = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
       Where-Object { $_.CommandLine -and $_.CommandLine -like '*inject.mjs*' }
foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }

# --- 5. 注入（--watch 常驻自愈） ---
Write-Step '注入主题 ...'
Start-Process -FilePath $NODE -ArgumentList "`"$INJECT`"", "$cdpPort", '--watch' -WindowStyle Hidden
Start-Sleep -Seconds 5

$probe2 = & curl.exe -sS --max-time 4 "http://127.0.0.1:$cdpPort/json" 2>&1
$m2 = [regex]::Match($probe2, '"title"\s*:\s*"([^"]+)"')
if ($m2.Success) { Write-Step "已连接页面: $($m2.Groups[1].Value)" }
$watching = (Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
             Where-Object { $_.CommandLine -and $_.CommandLine -like '*inject.mjs*' } | Measure-Object).Count
Write-Step "常驻注入器进程数: $watching"
Write-Step '完成。ChatGPT 窗口应已套上「灰风·虚境终端」。'
