# 灰风·虚境终端 —— 常驻守护（安全接管版）
# 核心原则：绝不把用户"卡退"到一个没有窗口的状态。
#   1) 端口探测判活（不看命令行）
#   2) 发现无端口实例：等宽限期 -> 杀 -> 启动受管 -> 等 CDP
#   3) 等不到 CDP 就回退普通启动，并进入冷却，避免反复折腾
param(
    [int]$IntervalSeconds = 5,
    [int]$GraceSeconds = 20,
    [int]$CooldownAfterLaunch = 45,
    [int]$CdpWaitSeconds = 40,
    [int]$MaxAttempts = 3,
    [int]$BackoffSeconds = 600,
    [switch]$NoTakeover,
    [switch]$NoKeepAlive,
    [int]$AutoStartDelaySeconds = 5,
    [int]$AutoStartCooldownSeconds = 30
)

$ErrorActionPreference = 'Continue'

$HERE   = Split-Path -Parent $MyInvocation.MyCommand.Path
$INJECT = Join-Path $HERE 'inject.mjs'
$LOG    = Join-Path $HERE 'guard.log'

# ---- 配置 ----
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

function Log($msg) {
    $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $msg
    try { Add-Content -Path $LOG -Value $line -Encoding UTF8 } catch { }
}

function AppProcs {
    @(Get-CimInstance Win32_Process -Filter "Name='ChatGPT.exe'" -ErrorAction SilentlyContinue)
}
function InjectorProcs {
    @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -and $_.CommandLine -like '*inject.mjs*' })
}
function CdpReady {
    if (-not (Get-NetTCPConnection -LocalPort $PORT -State Listen -ErrorAction SilentlyContinue)) { return $false }
    $r = & curl.exe -sS --max-time 3 "http://127.0.0.1:$PORT/json" 2>&1
    return ($r -match '"type"')
}
function WaitCdp([int]$seconds) {
    for ($i = 0; $i -lt [int]($seconds / 2); $i++) {
        Start-Sleep -Seconds 2
        if (CdpReady) { return $true }
    }
    return $false
}
function AppExe {
    $pkg = Get-AppxPackage -Name $CFG.appxPackage -ErrorAction SilentlyContinue
    if ($pkg) {
        $p = Join-Path $pkg.InstallLocation 'app\ChatGPT.exe'
        if (Test-Path $p) { return $p }
    }
    return $null
}
function StartManaged {
    $exe = AppExe
    if (-not $exe) { return $false }
    Start-Process -FilePath $exe -ArgumentList '--remote-debugging-address=127.0.0.1', "--remote-debugging-port=$PORT"
    Log '以受管模式启动 App'
    return $true
}
function StartPlain {
    $exe = AppExe
    if ($exe) {
        Start-Process -FilePath $exe
        Log '以普通模式启动 App（回退）'
    }
}
function StartInjector {
    Start-Process -FilePath $NODE -ArgumentList "`"$INJECT`"", "$PORT", '--watch' -WindowStyle Hidden
    Log "已拉起注入器 (端口 $PORT)"
}
function StopApp {
    $procs = AppProcs
    if ($procs.Count -eq 0) { return }
    # 先尝试正常关闭窗口（观感像"关闭"而不是"消失"）
    $closed = 0
    foreach ($p in $procs) {
        try {
            $proc = Get-Process -Id $p.ProcessId -ErrorAction SilentlyContinue
            if ($proc -and $proc.MainWindowHandle -ne 0) {
                if ($proc.CloseMainWindow()) { $closed++ }
            }
        } catch { }
    }
    if ($closed -gt 0) {
        Log "已请求关闭窗口 $closed 个，等待退出"
        for ($i = 0; $i -lt 6; $i++) {
            Start-Sleep -Milliseconds 800
            if ((AppProcs).Count -eq 0) { Log '已正常退出'; break }
        }
    }
    $left = AppProcs
    foreach ($p in $left) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
    if ($left.Count -gt 0) { Log "强制结束剩余 $($left.Count) 个进程" }
}

Log ('======== 守护启动（接管: ' + $(if ($NoTakeover) { '关' } else { '开' }) + ' / 保活: ' + $(if ($NoKeepAlive) { '关' } else { '开' }) + '） ========')
$attempts = 0
$unmanagedSince = $null
$lastLaunch = [datetime]::MinValue
$backoffUntil = [datetime]::MinValue
$script:lastAuto = [datetime]::MinValue
$script:emptySince = $null
$script:autoStarts = 0

while ($true) {
    Start-Sleep -Seconds $IntervalSeconds

    if ((AppProcs).Count -eq 0) {
        $unmanagedSince = $null
        $attempts = 0
        $script:autoStarts = if ($null -eq $script:autoStarts) { 0 } else { $script:autoStarts }

        if (-not $NoKeepAlive) {
            if (-not $script:emptySince) {
                $script:emptySince = Get-Date
                Log "App 未运行，$AutoStartDelaySeconds 秒后拉起受管实例"
            }
            $waited = ((Get-Date) - $script:emptySince).TotalSeconds
            $cool = ((Get-Date) - $script:lastAuto).TotalSeconds
            if ($waited -ge $AutoStartDelaySeconds -and $cool -ge $AutoStartCooldownSeconds) {
                $script:lastAuto = Get-Date
                $script:emptySince = $null
                $script:autoStarts++
                if (StartManaged) {
                    if (WaitCdp 40) {
                        Log "已拉起受管实例并确认 CDP（累计 $($script:autoStarts) 次）"
                        StartInjector
                    } else {
                        Log '拉起后 40 秒内未见 CDP'
                    }
                } else {
                    Log 'App 定位失败'
                }
            }
        }
        continue
    }

    if (CdpReady) {
        $unmanagedSince = $null
        $attempts = 0
        $script:warned = $false
        if ((InjectorProcs).Count -eq 0) { Log '受管实例在线，但注入器不在，拉起'; StartInjector }
        continue
    }

    # ---- 无调试端口的实例：默认只提示，不动它 ----
    if ($NoTakeover) {
        if (-not $script:warned) {
            Log '检测到无主题实例；未开启接管，不会结束你的窗口。需要主题请用桌面快捷方式启动。'
            $script:warned = $true
        }
        $unmanagedSince = $null
        continue
    }

    if ((Get-Date) -lt $backoffUntil) { continue }
    if (((Get-Date) - $lastLaunch).TotalSeconds -lt $CooldownAfterLaunch) { continue }

    if (-not $unmanagedSince) {
        $unmanagedSince = Get-Date
        Log "发现无调试端口的实例，宽限期 $GraceSeconds 秒后尝试接管"
    }
    if (((Get-Date) - $unmanagedSince).TotalSeconds -lt $GraceSeconds) { continue }
    if (CdpReady) { $unmanagedSince = $null; continue }

    if ($attempts -ge $MaxAttempts) {
        Log "接管次数达上限($MaxAttempts)，冷却 $BackoffSeconds 秒内不再尝试"
        $backoffUntil = (Get-Date).AddSeconds($BackoffSeconds)
        $attempts = 0
        $unmanagedSince = $null
        continue
    }

    Log "尝试接管（第 $($attempts + 1) 次）"
    $attempts++
    $unmanagedSince = $null
    $lastLaunch = Get-Date

    StopApp
    Start-Sleep -Seconds 5

    if (-not (StartManaged)) { Log 'App 定位失败，放弃本次接管'; continue }

    if (WaitCdp $CdpWaitSeconds) {
        Log '接管成功：CDP 已就绪，主题将自动注入'
        $attempts = 0
        $lastLaunch = Get-Date
    } else {
        Log "接管后 $CdpWaitSeconds 秒内无 CDP，回退为普通启动（不留空窗口）"
        StopApp
        Start-Sleep -Seconds 3
        StartPlain
        $lastLaunch = Get-Date
        if ($attempts -ge $MaxAttempts) {
            Log "连续失败，冷却 $BackoffSeconds 秒"
            $backoffUntil = (Get-Date).AddSeconds($BackoffSeconds)
            $attempts = 0
        }
    }
}
