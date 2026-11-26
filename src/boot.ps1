# 登录自启入口：带主题启动 App + 拉起守护（不接管，绝不杀窗口）
$ErrorActionPreference = 'Continue'

$HERE   = Split-Path -Parent $MyInvocation.MyCommand.Path
$LAUNCH = Join-Path $HERE 'launch.ps1'
$GUARD  = Join-Path $HERE 'guard.ps1'
$LOG    = Join-Path $HERE 'boot.log'

$CFG = @{ cdpPort = 9223 }
$cfgFile = Join-Path (Split-Path -Parent $HERE) 'config.json'
if (Test-Path $cfgFile) {
    try {
        $j = Get-Content $cfgFile -Raw | ConvertFrom-Json
        if ($j.cdpPort) { $CFG.cdpPort = [int]$j.cdpPort }
    } catch { }
}
$PORT = $CFG.cdpPort

function Log($m) {
    $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $m
    try { Add-Content -Path $LOG -Value $line -Encoding UTF8 } catch { }
}

Log '-------- 登录自启 --------'

# 1. 若已有受管实例（端口在听），直接复用，不重启
$hasCdp = Get-NetTCPConnection -LocalPort $PORT -State Listen -ErrorAction SilentlyContinue
if ($hasCdp) {
    Log "已有受管实例（端口 $PORT），跳过启动"
} else {
    Log '启动受管实例 ...'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $LAUNCH
}

# 2. 守护（默认不接管）
$guardRunning = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
                  Where-Object { $_.CommandLine -like '*-File*guard.ps1*' -and $_.CommandLine -notlike '*-NoLogo*' }).Count
if ($guardRunning -eq 0) {
    Start-Process -FilePath 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' `
        -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "`"$GUARD`"" `
        -WindowStyle Hidden
    Log '守护已拉起（不接管模式）'
} else {
    Log "守护已在运行（$guardRunning 个）"
}

Log '自启完成'
