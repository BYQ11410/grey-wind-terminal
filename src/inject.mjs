// 灰风·虚境终端 —— 独立注入器（绕过 OpenChatGPTSkin 失效的适配器）
// 用法: node inject.mjs <CDP端口> [--watch]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(DIR, '..');

// ---- 配置 ----（优先级：命令行参数 > config.json > 默认值）
const DEFAULTS = {
  cdpPort: 9223,
  assetsDir: '../assets',
  appxPackage: 'OpenAI.Codex',
  railWidth: 268,
};
let CFG = { ...DEFAULTS };
try {
  CFG = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(path.join(REPO, 'config.json'), 'utf8')) };
} catch (e) { /* 没有 config.json 用默认值 */ }

const PORT = process.argv[2] || String(CFG.cdpPort);
const WATCH = process.argv.includes('--watch');
const ASSETS = path.resolve(REPO, CFG.assetsDir);
const EXAMPLES = path.join(REPO, 'theme', 'assets.example');

// 优先用户自备素材，缺失时回退仓库占位图
function assetFile(name) {
  const own = path.join(ASSETS, name);
  if (fs.existsSync(own)) return own;
  const ph = path.join(EXAMPLES, name);
  if (fs.existsSync(ph)) {
    console.warn('[grey-wind] 使用占位素材:', name);
    return ph;
  }
  throw new Error('缺少素材 ' + name + '：请放入 ' + ASSETS + ' 或 theme/assets.example/');
}

function dataUrl(file, mime) {
  return 'data:' + mime + ';base64,' +
    fs.readFileSync(assetFile(file)).toString('base64');
}

const BG = dataUrl('background.jpg', 'image/jpeg');
const CORNER = dataUrl('deco-corner.png', 'image/png');
const EMBLEM = dataUrl('deco-emblem.png', 'image/png');
const FACE = dataUrl('banner-face.jpg', 'image/jpeg');


import { execFileSync } from 'node:child_process';

// 用 Windows 性能计数器采集真实指标（失败返回 null，页面保留上次值）
function readMetrics() {
  const ps = [
    "$ErrorActionPreference='SilentlyContinue';",
    "$cpu=(Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter \"Name='_Total'\").PercentProcessorTime;",
    "$os=Get-CimInstance Win32_OperatingSystem;",
    "$memUsed=[math]::Round(100*(1-$os.FreePhysicalMemory/$os.TotalVisibleMemorySize));",
    "$disk=(Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter \"Name='_Total'\").PercentDiskTime;",
    "$gpu=((Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Where-Object { $_.Name -like '*engtype_3D*' } | Measure-Object -Property UtilizationPercentage -Sum).Sum);",
    "if(-not $gpu){$gpu=0}; if($gpu -gt 100){$gpu=100};",
    "$a=Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes,SentBytes -Sum;",
    "$r1=($a | Where-Object Property -eq 'ReceivedBytes').Sum; $s1=($a | Where-Object Property -eq 'SentBytes').Sum;",
    "Start-Sleep -Milliseconds 900;",
    "$a2=Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes,SentBytes -Sum;",
    "$r2=($a2 | Where-Object Property -eq 'ReceivedBytes').Sum; $s2=($a2 | Where-Object Property -eq 'SentBytes').Sum;",
    "$dl=[math]::Round(($r2-$r1)/0.9/1KB,1); $ul=[math]::Round(($s2-$s1)/0.9/1KB,1);",
    "[pscustomobject]@{cpu=[int]$cpu;mem=[int]$memUsed;disk=[int]$disk;gpu=[int]$gpu;dl=$dl;ul=$ul} | ConvertTo-Json -Compress"
  ].join(" ");
  try {
    const out = execFileSync('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps],
      { encoding: 'utf8', timeout: 12000, windowsHide: true });
    const j = JSON.parse(out.trim());
    return { cpu: j.cpu | 0, mem: j.mem | 0, disk: j.disk | 0, gpu: j.gpu | 0, dl: j.dl || 0, ul: j.ul || 0 };
  } catch (e) {
    return null;
  }
}

const CSS = [
  'html {',
  '  background-image: url("' + BG + '") !important;',
  '  background-size: cover !important;',
  '  background-position: 72% 50% !important;',
  '  background-repeat: no-repeat !important;',
  '  background-attachment: fixed !important;',
  '  background-color: #070b14 !important;',
  '}',
  'body { background: transparent !important; }',
  '',
  '/* 主体面板：深空半透明，让壁纸透出 */',
  '.bg-surface {',
  '  background-color: rgba(11, 16, 32, 0.20) !important;',
  '  -webkit-backdrop-filter: none !important;',
  '  backdrop-filter: none !important;',
  '}',
  'body > div > div.bg-surface:first-of-type {',
  '  background-color: transparent !important;',
  '}',
  '',
  '/* 左侧星区面板 */',
  '.app-shell-left-panel {',
  '  background-color: rgba(7, 11, 22, 0.58) !important;',
  '  border-right: 1px solid rgba(224, 183, 94, 0.26) !important;',
  '  -webkit-backdrop-filter: blur(9px) !important;',
  '  backdrop-filter: blur(9px) !important;',
  '}',
  '',
  '/* 首页主标题：帝国金 */',
  '.heading-xl {',
  '  font-size: 40px !important;',
  '  letter-spacing: 0.045em !important;',
  '  color: #F2E2B8 !important;',
  '  text-shadow: 0 0 26px rgba(224,183,94,0.38), 0 2px 10px rgba(0,0,0,0.55) !important;',
  '}',
  '',
  '*:focus-visible { outline-color: #E0B75E !important; }',
  '::selection { background: rgba(224,183,94,0.32) !important; color: #FFF8E7 !important; }',
  '',
  '::-webkit-scrollbar { width: 10px; height: 10px; }',
  '::-webkit-scrollbar-track { background: rgba(7,11,22,0.35); }',
  '::-webkit-scrollbar-thumb { background: rgba(224,183,94,0.32); }',
  '::-webkit-scrollbar-thumb:hover { background: rgba(224,183,94,0.55); }',

  '',
  '/* ===== DSH 风格头像（方框 + 金边 + 呼吸点） ===== */',
  'button:has(> img.rounded-full),',
  'button[aria-label="打开个人资料菜单"],',
  'button[aria-label="Open profile menu"] {',
  '  position: relative !important;',
  '  border-radius: 4px !important;',
  '  border: 1px solid rgba(224,183,94,0.55) !important;',
  '  background: rgba(224,183,94,0.10) !important;',
  '  box-shadow: 0 0 0 1px rgba(0,0,0,0.45), 0 0 12px rgba(224,183,94,0.18) !important;',
  '  transition: box-shadow .18s ease, border-color .18s ease, background .18s ease;',
  '}',
  'button:has(> img.rounded-full):hover,',
  'button[aria-label="打开个人资料菜单"]:hover {',
  '  border-color: rgba(224,183,94,0.92) !important;',
  '  background: rgba(224,183,94,0.20) !important;',
  '  box-shadow: 0 0 18px rgba(224,183,94,0.45) !important;',
  '}',
  'button:has(> img.rounded-full) > img,',
  'button[aria-label="打开个人资料菜单"] img {',
  '  border-radius: 2px !important;',
  '  filter: saturate(1.05) contrast(1.02);',
  '}',
  'button:has(> img.rounded-full)::after,',
  'button[aria-label="打开个人资料菜单"]::after {',
  '  content: ""; position: absolute;',
  '  top: auto !important; left: auto !important;',
  '  right: -4px !important; bottom: -4px !important;',
  '  width: 9px; height: 9px; border-radius: 50%;',
  '  background: #E0B75E; border: 1.5px solid #0B1020;',
  '  box-shadow: 0 0 8px rgba(224,183,94,0.9);',
  '  animation: gw-pulse 2.2s ease-in-out infinite;',
  '  pointer-events: none;',
  '}',
  ':root { --gw-rail-w: 268px; }',
  'html[data-gw-rail="on"] body { padding-right: var(--gw-rail-w) !important; box-sizing: border-box !important; }',
  'html[data-gw-rail="on"] #gw-deco .gw-emblem { display: none; }',
  'html[data-gw-rail="off"] #gw-rail {',
  '  width: 0 !important; padding: 0 !important; border: none !important;',
  '  background: transparent !important; box-shadow: none !important;',
  '  -webkit-backdrop-filter: none !important; backdrop-filter: none !important;',
  '}',
  'html[data-gw-rail="off"] #gw-rail > *:not(.gw-toggle) { display: none !important; }',
  'html[data-gw-rail="off"] #gw-rail .gw-toggle { left: -24px !important; }',
  'html[data-gw-rail="off"] #gw-rail::after { display: none !important; }',
  'html[data-gw-rail="off"] body { padding-right: 0 !important; }',
  '',
  '/* ===== 居中补偿 ===== */',
  '/* App 内部按视口宽度居中，忽略了右侧内边距，整体偏右 railW/2；这里补回来 */',
  'html[data-gw-rail="on"] main {',
  '  transform: translateX(calc(var(--gw-rail-w, 268px) * -0.5)) !important;',
  '  transition: transform .18s ease;',
  '}',
  '',
  '#gw-rail {',
  '  position: fixed; top: 0; right: 0; bottom: 0;',
  '  width: var(--gw-rail-w);',
  '  z-index: 2147482900;',
  '  display: flex; flex-direction: column; gap: 10px;',
  '  padding: 46px 16px 14px;',
  '  box-sizing: border-box;',
  '  background: linear-gradient(180deg, rgba(9,13,24,0.90) 0%, rgba(6,9,17,0.95) 100%);',
  '  border-left: 1px solid rgba(224,183,94,0.30);',
  '  -webkit-backdrop-filter: blur(10px) saturate(120%);',
  '  backdrop-filter: blur(10px) saturate(120%);',
  '  color: #C6D2E6;',
  '  font: 12px/1.55 "Microsoft YaHei UI", "Segoe UI", sans-serif;',
  '  overflow: visible;',
  '}',
  '#gw-rail::after {',
  '  content: ""; position: absolute; inset: 0; pointer-events: none;',
  '  background: repeating-linear-gradient(180deg, rgba(224,183,94,0.045) 0px, rgba(224,183,94,0.045) 1px, transparent 1px, transparent 3px);',
  '}',
  '#gw-rail .gw-rail-head {',
  '  display: flex; align-items: center; gap: 8px;',
  '  padding-bottom: 10px; margin-bottom: 2px;',
  '  border-bottom: 1px solid rgba(224,183,94,0.22);',
  '}',
  '#gw-rail .gw-dot {',
  '  width: 7px; height: 7px; border-radius: 50%; background: #E0B75E;',
  '  box-shadow: 0 0 10px rgba(224,183,94,0.85);',
  '  animation: gw-pulse 2.2s ease-in-out infinite;',
  '}',
  '@keyframes gw-pulse { 0%,100% { opacity: 1 } 50% { opacity: 0.35 } }',
  '#gw-rail .gw-rail-title {',
  '  font-size: 13px; letter-spacing: 0.12em; color: #F2E2B8; font-weight: 600;',
  '}',
  '#gw-rail .gw-rail-sub {',
  '  margin-left: auto; font-size: 10px; letter-spacing: 0.16em; color: rgba(224,183,94,0.65);',
  '}',
  '#gw-rail .gw-rail-face {',
  '  margin: 6px -16px 10px; height: 232px; flex: none;',
  '  border-top: 1px solid rgba(224,183,94,0.22);',
  '  border-bottom: 1px solid rgba(224,183,94,0.22);',
  '  position: relative; overflow: hidden;',
  '  background: #0a0e18;',
  '}',
  '/* 底图：缓慢推拉（Ken Burns） */',
  '#gw-rail .gw-rail-face::before {',
  '  content: ""; position: absolute; inset: -3%;',
  '  background: url("' + FACE + '") center 16% / cover no-repeat;',
  '  animation: gw-kenburns 26s ease-in-out infinite alternate;',
  '  will-change: transform;',
  '}',
  '@keyframes gw-kenburns {',
  '  0%   { transform: scale(1) translate(0, 0); }',
  '  100% { transform: scale(1.09) translate(-1.2%, -1.6%); }',
  '}',
  '/* 扫描光带 */',
  '#gw-rail .gw-rail-face .gw-scan {',
  '  position: absolute; left: 0; right: 0; height: 42%; top: -45%;',
  '  background: linear-gradient(180deg,',
  '    rgba(224,183,94,0) 0%, rgba(224,183,94,0.10) 45%,',
  '    rgba(255,236,190,0.16) 50%, rgba(224,183,94,0.10) 55%, rgba(224,183,94,0) 100%);',
  '  animation: gw-scanmove 8s linear infinite;',
  '  pointer-events: none; mix-blend-mode: screen;',
  '}',
  '@keyframes gw-scanmove {',
  '  0% { top: -45%; } 100% { top: 105%; }',
  '}',
  '/* 星点呼吸 */',
  '#gw-rail .gw-rail-face .gw-stars {',
  '  position: absolute; inset: 0; pointer-events: none;',
  '  background-image:',
  '    radial-gradient(1.4px 1.4px at 22% 18%, rgba(255,255,255,0.85), transparent 60%),',
  '    radial-gradient(1.1px 1.1px at 68% 12%, rgba(200,224,255,0.75), transparent 60%),',
  '    radial-gradient(1.6px 1.6px at 84% 38%, rgba(255,255,255,0.65), transparent 60%),',
  '    radial-gradient(1.0px 1.0px at 40% 62%, rgba(224,183,94,0.55), transparent 60%);',
  '  animation: gw-twinkle 4.5s ease-in-out infinite alternate;',
  '}',
  '@keyframes gw-twinkle { 0% { opacity: 0.35; } 100% { opacity: 0.95; } }',
  '#gw-rail .gw-rail-face::after {',
  '  content: ""; position: absolute; inset: 0; pointer-events: none;',
  '  background: linear-gradient(180deg, rgba(9,13,24,0.15) 0%, rgba(9,13,24,0) 38%, rgba(9,13,24,0.94) 100%);',
  '}',
  '#gw-rail .gw-rail-face .gw-tag {',
  '  position: absolute; left: 14px; bottom: 10px; z-index: 2;',
  '  font-size: 10px; letter-spacing: 0.18em; color: rgba(224,183,94,0.9);',
  '}',
  '#gw-rail .gw-row {',
  '  display: flex; align-items: baseline; justify-content: space-between;',
  '  padding: 7px 9px;',
  '  background: rgba(255,255,255,0.028);',
  '  border-left: 2px solid rgba(224,183,94,0.30);',
  '}',
  '#gw-rail .gw-row .k { color: #8C9AB4; letter-spacing: 0.05em; }',
  '#gw-rail .gw-row .v { color: #E8EEF7; font-family: "Cascadia Code", Consolas, monospace; font-size: 11.5px; }',
  '#gw-rail .gw-row .v.ok { color: #6FCF97; }',
  '#gw-rail .gw-row .v.warn { color: #F2C14E; }',
  '#gw-rail .gw-row .v.gold { color: #E0B75E; }',
  '#gw-rail .gw-sep { height: 1px; background: rgba(224,183,94,0.14); margin: 2px 0; }',
  '#gw-rail .gw-foot { margin-top: auto; font-size: 10px; letter-spacing: 0.14em; color: rgba(140,154,180,0.75); line-height: 1.8; }',
  '#gw-rail .gw-foot b { color: rgba(224,183,94,0.85); font-weight: 600; }',
  '#gw-rail .gw-toggle {',
  '  position: absolute; left: -26px; top: 50%; transform: translateY(-50%);',
  '  width: 24px; height: 56px; cursor: pointer;',
  '  display: flex; align-items: center; justify-content: center;',
  '  background: rgba(9,13,24,0.92);',
  '  border: 1px solid rgba(224,183,94,0.30); border-right: none;',
  '  color: #E0B75E; font-size: 12px; border-radius: 3px 0 0 3px;',
  '  pointer-events: auto;',
  '}',
  '#gw-rail .gw-toggle:hover { background: rgba(224,183,94,0.16); }',

  '',
  '',
  '/* ===== 实时监控 ===== */',
  '#gw-rail { overflow-y: auto; overflow-x: hidden; }',
  '#gw-rail::-webkit-scrollbar { width: 5px; }',
  '#gw-rail::-webkit-scrollbar-thumb { background: rgba(224,183,94,0.35); }',
  '#gw-rail .gw-sec {',
  '  display: flex; align-items: baseline; justify-content: space-between;',
  '  margin: 8px 0 5px; font-size: 11px; letter-spacing: 0.1em; color: rgba(224,183,94,0.9);',
  '}',
  '#gw-rail .gw-sec .st { font-size: 10px; color: #6FCF97; letter-spacing: 0.06em; }',
  '#gw-rail .gw-mon { padding: 2px 0 4px; }',
  '#gw-rail .gw-mon .row {',
  '  display: grid; grid-template-columns: 46px 1fr 34px; align-items: center; gap: 7px;',
  '  margin: 5px 0; font-size: 11px; color: #8C9AB4;',
  '}',
  '#gw-rail .gw-mon .bar { height: 5px; background: rgba(255,255,255,0.07); position: relative; overflow: hidden; }',
  '#gw-rail .gw-mon .bar i {',
  '  position: absolute; left: 0; top: 0; bottom: 0; width: 0%;',
  '  background: linear-gradient(90deg, rgba(224,183,94,0.55), #E0B75E);',
  '  box-shadow: 0 0 8px rgba(224,183,94,0.6); transition: width .5s ease;',
  '}',
  '#gw-rail .gw-mon .bar.hot i { background: linear-gradient(90deg, rgba(224,120,94,0.6), #E0764E); }',
  '#gw-rail .gw-mon .val { text-align: right; color: #E8EEF7; font-family: "Cascadia Code", Consolas, monospace; }',
  '#gw-rail .gw-net {',
  '  display: flex; justify-content: space-between; margin-top: 6px; padding-top: 6px;',
  '  border-top: 1px solid rgba(224,183,94,0.12); font-size: 10px; color: #8C9AB4;',
  '}',
  '#gw-rail .gw-net b { color: #E8EEF7; font-family: "Cascadia Code", Consolas, monospace; font-weight: 500; }',
  '',
  '/* ===== 日历 ===== */',
  '#gw-rail .gw-cal { padding: 2px 0 4px; }',
  '#gw-rail .gw-cal .top { display: flex; align-items: flex-end; gap: 8px; margin-bottom: 4px; }',
  '#gw-rail .gw-cal .day { font-size: 26px; line-height: 1; color: #F2E2B8; font-weight: 600; }',
  '#gw-rail .gw-cal .ym { font-size: 10px; color: #8C9AB4; line-height: 1.4; }',
  '#gw-rail .gw-cal .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; }',
  '#gw-rail .gw-cal .grid span { font-size: 9.5px; padding: 2px 0; color: #C6D2E6; }',
  '#gw-rail .gw-cal .grid .hd { color: #6B7A93; }',
  '#gw-rail .gw-cal .grid .other { color: #46536B; }',
  '#gw-rail .gw-cal .grid .today {',
  '  background: rgba(224,183,94,0.9); color: #0B1020; font-weight: 700; border-radius: 2px;',
  '  box-shadow: 0 0 8px rgba(224,183,94,0.6);',
  '}',
  '',
  '/* ===== 系统消息流 ===== */',
  '#gw-rail .gw-log { padding: 2px 0; font-family: "Cascadia Code", Consolas, monospace; font-size: 10px; }',
  '#gw-rail .gw-log .ln { display: flex; gap: 6px; margin: 3px 0; color: #8C9AB4; opacity: 0.95; }',
  '#gw-rail .gw-log .ln .t { color: rgba(224,183,94,0.75); flex: none; }',
  '#gw-rail .gw-log .ln .m { color: #C6D2E6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
  '#gw-rail .gw-log .ln.new { animation: gw-fade .5s ease; }',
  '@keyframes gw-fade { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }',
  '',
  '/* 装饰层 */',
  '#gw-deco { position: fixed; inset: 0; pointer-events: none; z-index: 2147482800; }',
  '#gw-deco .gw-vignette { position: absolute; inset: 0;',
  '  background: radial-gradient(130% 100% at 50% 38%, rgba(0,0,0,0) 55%, rgba(4,6,12,0.34) 100%); }',
  '#gw-deco .gw-corner { position: absolute; left: 14px; top: 52px; width: 68px; height: 68px;',
  '  background: url("' + CORNER + '") center/contain no-repeat; opacity: 0.55; }',
  '#gw-deco .gw-portrait { display: none !important; }',
  '#gw-deco .gw-portrait-old {',
  '  position: absolute; top: 44px;',
  '  right: calc(var(--gw-rail-w, 0px) + 18px);',
  '  width: 44px; height: 44px;',
  '  background: url("' + FACE + '") center/cover no-repeat;',
  '  border-radius: 50%;',
  '  border: none;',
  '  box-shadow: 0 0 0 2px rgba(9,13,24,0.92),',
  '              0 0 0 3px rgba(224,183,94,0.52),',
  '              0 0 14px rgba(224,183,94,0.22),',
  '              0 6px 16px rgba(0,0,0,0.50);',
  '  opacity: 0.99;',
  '  transition: right .18s ease, box-shadow .18s ease, transform .18s ease;',
  '}',
  '#gw-deco .gw-portrait:hover {',
  '  box-shadow: 0 0 0 2px rgba(9,13,24,0.92),',
  '              0 0 0 3px rgba(224,183,94,0.95),',
  '              0 0 22px rgba(224,183,94,0.55),',
  '              0 8px 20px rgba(0,0,0,0.55);',
  '}',
  '#gw-deco .gw-portrait::after {',
  '  content: ""; position: absolute; right: -1px; bottom: -1px;',
  '  width: 9px; height: 9px; border-radius: 50%;',
  '  background: #E0B75E; border: 2px solid #090d18;',
  '  box-shadow: 0 0 8px rgba(224,183,94,0.9);',
  '  animation: gw-pulse 2.2s ease-in-out infinite;',
  '}',
  'html[data-gw-rail="off"] #gw-deco .gw-portrait { right: 22px; }',
  'html { --gw-rail-w: 268px; }',
  '#gw-deco .gw-emblem { position: absolute; right: 18px; bottom: 14px; width: 76px; height: 76px;',
  '  background: url("' + EMBLEM + '") center/contain no-repeat; opacity: 0.42; }'
].join('\n');

const RAIL_HTML = [
  '<div class="gw-rail-head">',
  '  <span class="gw-dot"></span>',
  '  <span class="gw-rail-title">星区状态</span>',
  '  <span class="gw-rail-sub">L-CLUSTER</span>',
  '</div>',
  '<div class="gw-rail-face"><span class="gw-stars"></span><span class="gw-scan"></span>',
  '  <span class="gw-tag">GREY WIND · HUMAN COMMONWEALTH</span></div>',
  '<div class="gw-row"><span class="k">星区网络</span><span class="v ok" data-gw="net">已接入</span></div>',
  '<div class="gw-row"><span class="k">终端分辨率</span><span class="v" data-gw="res">—</span></div>',
  '<div class="gw-row"><span class="k">在线时长</span><span class="v gold" data-gw="uptime">00:00:00</span></div>',

  '<div class="gw-sec"><span>实时监控</span><span class="st" data-gw="monstate">在线</span></div>',
  '<div class="gw-mon">',
  '  <div class="row"><span>CPU</span><span class="bar"><i data-gw="cpuBar"></i></span><span class="val" data-gw="cpuVal">--%</span></div>',
  '  <div class="row"><span>内存</span><span class="bar" data-hot="1"><i data-gw="memBar"></i></span><span class="val" data-gw="memVal">--%</span></div>',
  '  <div class="row"><span>磁盘</span><span class="bar"><i data-gw="diskBar"></i></span><span class="val" data-gw="diskVal">--%</span></div>',
  '  <div class="row"><span>GPU</span><span class="bar"><i data-gw="gpuBar"></i></span><span class="val" data-gw="gpuVal">--%</span></div>',
  '  <div class="gw-net"><span>↑ <b data-gw="ul">0</b> KB/s</span><span>↓ <b data-gw="dl">0</b> KB/s</span></div>',
  '</div>',

  '<div class="gw-sec"><span>日历</span></div>',
  '<div class="gw-cal">',
  '  <div class="top"><span class="day" data-gw="calDay">--</span><span class="ym" data-gw="calYm">----</span></div>',
  '  <div class="grid" data-gw="calGrid"></div>',
  '</div>',

  '<div class="gw-sec"><span>系统消息</span><span class="st" data-gw="logState">运行中</span></div>',
  '<div class="gw-log" data-gw="logList"></div>',

  '<div class="gw-sep"></div>',
  '<div class="gw-row"><span class="k">指挥官</span><span class="v">灰风</span></div>',
  '<div class="gw-row"><span class="k">隶属</span><span class="v">人类联邦</span></div>',
  '<div class="gw-row"><span class="k">本地时间</span><span class="v" data-gw="clock">--:--:--</span></div>',
  '<div class="gw-foot">',
  '  <div>灰风 · 虚境终端 <b>v1.5.0</b></div>',
  '  <div>SECTOR TERMINAL / ONLINE</div>',
  '</div>',
  '<div class="gw-toggle" title="收起/展开星区状态栏">◀</div>'
].join('');

const INJECT_SRC = `
(function () {
  var css = ${JSON.stringify(CSS)};
  var RAIL_HTML = ${JSON.stringify(RAIL_HTML)};

  // 状态栏开关（持久化，默认开启）
  var KEY = 'gw-rail-enabled';
  var enabled = true;
  try {
    var v = localStorage.getItem(KEY);
    if (v === null) { localStorage.setItem(KEY, '1'); enabled = true; }
    else { enabled = (v !== '0'); }
  } catch (e) {}
  document.documentElement.setAttribute('data-gw-rail', enabled ? 'on' : 'off');

  var style = document.getElementById('gw-style');
  if (!style) {
    style = document.createElement('style');
    style.id = 'gw-style';
    document.head.appendChild(style);
  }
  if (style.textContent !== css) { style.textContent = css; }

  // 装饰层
  var deco = document.getElementById('gw-deco');
  if (!deco) {
    deco = document.createElement('div');
    deco.id = 'gw-deco';
    deco.innerHTML = '<div class="gw-vignette"></div><div class="gw-corner"></div>'
      + '<div class="gw-portrait"></div><div class="gw-emblem"></div>';
    (document.body || document.documentElement).appendChild(deco);
  }

  // 右侧星区状态栏
  var RAIL_VER = '6';
  var rail = document.getElementById('gw-rail');
  if (!rail) {
    rail = document.createElement('div');
    rail.id = 'gw-rail';
    (document.body || document.documentElement).appendChild(rail);
  }
  if (rail.getAttribute('data-ver') !== RAIL_VER) {
    rail.innerHTML = RAIL_HTML;
    rail.setAttribute('data-ver', RAIL_VER);
    var btn = rail.querySelector('.gw-toggle');
    if (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var on = document.documentElement.getAttribute('data-gw-rail') === 'on';
        var next = !on;
        document.documentElement.setAttribute('data-gw-rail', next ? 'on' : 'off');
        try { localStorage.setItem(KEY, next ? '1' : '0'); } catch (e) {}
        btn.textContent = next ? '◀' : '▶';
        if (window.__gwLog) window.__gwLog(next ? '星区面板已展开' : '星区面板已收起');
      });
    }
  }
  var tg = rail.querySelector('.gw-toggle');
  if (tg) {
    tg.textContent = document.documentElement.getAttribute('data-gw-rail') === 'on' ? '◀' : '▶';
  }

  // 实时数据
  function gwPushMsg(text) {
    var list = document.querySelector('#gw-rail [data-gw="logList"]');
    if (!list) return;
    var d = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    var ln = document.createElement('div');
    ln.className = 'ln new';
    ln.innerHTML = '<span class="t">' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
      + '</span><span class="m">' + text + '</span>';
    list.insertBefore(ln, list.firstChild);
    while (list.children.length > 4) { list.removeChild(list.lastChild); }
  }

  function gwRenderCal() {
    var grid = document.querySelector('#gw-rail [data-gw="calGrid"]');
    var dayEl = document.querySelector('#gw-rail [data-gw="calDay"]');
    var ymEl = document.querySelector('#gw-rail [data-gw="calYm"]');
    if (!grid) return;
    var now = new Date();
    var y = now.getFullYear(), m = now.getMonth(), today = now.getDate();
    if (dayEl) dayEl.textContent = today < 10 ? '0' + today : '' + today;
    if (ymEl) ymEl.textContent = y + ' 年 ' + (m + 1) + ' 月';
    var heads = ['日', '一', '二', '三', '四', '五', '六'];
    var html = heads.map(function (h) { return '<span class="hd">' + h + '</span>'; }).join('');
    var first = new Date(y, m, 1).getDay();
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var prevDays = new Date(y, m, 0).getDate();
    for (var i = first - 1; i >= 0; i--) {
      html += '<span class="other">' + (prevDays - i) + '</span>';
    }
    for (var d = 1; d <= daysInMonth; d++) {
      html += (d === today) ? '<span class="today">' + d + '</span>' : '<span>' + d + '</span>';
    }
    grid.innerHTML = html;
  }

  var gwCalDone = false;
  function tick() {
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };

    gwFixHeading();

    var clock = document.querySelector('#gw-rail [data-gw="clock"]');
    if (clock) clock.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());

    var resEl = document.querySelector('#gw-rail [data-gw="res"]');
    if (resEl) resEl.textContent = innerWidth + ' × ' + innerHeight;

    var upEl = document.querySelector('#gw-rail [data-gw="uptime"]');
    if (upEl) {
      var start = (window.__gwBoot || (window.__gwBoot = (performance.timeOrigin || Date.now())));
      var s = Math.max(0, Math.floor((Date.now() - start) / 1000));
      var h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60), sec = s % 60;
      upEl.textContent = pad(h) + ':' + pad(mi) + ':' + pad(sec);
    }

    if (!gwCalDone) { gwRenderCal(); gwCalDone = true; }

    // 真实监控数据（由注入器每轮推送）
    var mm = window.__gwMetrics;
    if (mm) {
      var setBar = function (key, valKey, v) {
        var bar = document.querySelector('#gw-rail [data-gw="' + key + '"]');
        var val = document.querySelector('#gw-rail [data-gw="' + valKey + '"]');
        var pct = Math.max(0, Math.min(100, Number(v) || 0));
        if (bar) {
          bar.style.width = pct + '%';
          var host = bar.parentElement;
          if (host && host.getAttribute('data-hot') && pct >= 80) host.classList.add('hot');
          else if (host) host.classList.remove('hot');
        }
        if (val) val.textContent = pct + '%';
      };
      setBar('cpuBar', 'cpuVal', mm.cpu);
      setBar('memBar', 'memVal', mm.mem);
      setBar('diskBar', 'diskVal', mm.disk);
      setBar('gpuBar', 'gpuVal', mm.gpu);
      var ul = document.querySelector('#gw-rail [data-gw="ul"]');
      var dl = document.querySelector('#gw-rail [data-gw="dl"]');
      if (ul) ul.textContent = mm.ul;
      if (dl) dl.textContent = mm.dl;
      var ms = document.querySelector('#gw-rail [data-gw="monstate"]');
      if (ms) ms.textContent = '在线';
    }

  }
  // 暴露给外部（注入器/事件）写消息
  window.__gwLog = gwPushMsg;

  // ---- 首页大标题替换 ----
  var GW_HEAD = '已成功接入终端';
  var gwHeadBusy = false;
  function gwFixHeading() {
    if (gwHeadBusy) return;
    var nodes = document.querySelectorAll('.heading-xl');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.classList.contains('invisible')) continue;
      if ((el.textContent || '').trim() === GW_HEAD) continue;
      gwHeadBusy = true;
      el.textContent = GW_HEAD;
      gwHeadBusy = false;
    }
  }
  gwFixHeading();

  // ---- 真实事件：网络状态 ----
  if (!window.__gwNetHooked) {
    window.__gwNetHooked = true;
    try {
      addEventListener('offline', function () { window.__gwLog && window.__gwLog('星区链路中断'); });
      addEventListener('online', function () { window.__gwLog && window.__gwLog('星区链路已恢复'); });
    } catch (e) {}
  }

  tick();
  if (!window.__gwTimer) { window.__gwTimer = setInterval(tick, 1000); }

  // ---- 真实事件：首次注入 / 重连 ----
  if (!window.__gwBootLogged) {
    window.__gwBootLogged = true;
    gwPushMsg('主题投影已生效');
  } else {
    var logEl = document.querySelector('#gw-rail [data-gw="logList"]');
    if (logEl && logEl.children.length === 0) gwPushMsg('终端握手成功');
  }

  return !!(style && deco && rail);
})()`;

async function waitForPage(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json');
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
      lastErr = new Error('no page target yet');
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw lastErr || new Error('timed out waiting for page target');
}

async function connect() {
  const page = await waitForPage();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
    }
  });
  const send = (method, params) => {
    const i = ++id;
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    return new Promise((res, rej) => pending.set(i, { res, rej }));
  };
  return { ws, send };
}

const conn = await connect();
const send = conn.send;
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT_SRC });

async function apply() {
  const r = await send('Runtime.evaluate', { expression: INJECT_SRC, returnByValue: true });
  return r.result.value === true;
}

console.log('inject:', (await apply()) ? 'ok' : 'failed');

const check = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({' +
    'bg: getComputedStyle(document.documentElement).backgroundImage.slice(0,32),' +
    'rail: !!document.getElementById("gw-rail"),' +
    'railOn: document.documentElement.getAttribute("data-gw-rail"),' +
    'railWidth: (document.getElementById("gw-rail")||{getBoundingClientRect:()=>({width:0})}).getBoundingClientRect().width,' +
    'bodyPad: getComputedStyle(document.body).paddingRight' +
    '})',
  returnByValue: true,
});
console.log('verify:', check.result.value);

if (WATCH) {
  console.log('watch mode 已启动（每 6 秒重连一次，抗断线）');
  try { conn.ws.close(); } catch (e) {}
  // 常驻模式：不再复用长连接，每轮重新建连、注入、断开
  for (;;) {
    await new Promise((r) => setTimeout(r, 6000));
    let c = null;
    try {
      c = await connect();
      await c.send('Page.enable');
      await c.send('Runtime.enable');
      await c.send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT_SRC });
      const r = await c.send('Runtime.evaluate', { expression: INJECT_SRC, returnByValue: true });
      if (r.result.value !== true) console.log('re-inject failed @', new Date().toLocaleTimeString());
      const mm = readMetrics();
      if (mm) {
        await c.send('Runtime.evaluate', {
          expression: 'window.__gwMetrics=' + JSON.stringify(mm) + ';true',
          returnByValue: true,
        });
      }
    } catch (e) {
      // 页面重载 / App 重启中，静默等待下一轮
    } finally {
      if (c) { try { c.ws.close(); } catch (e) {} }
    }
  }
} else {
  conn.ws.close();
  setTimeout(() => process.exit(0), 150);
}
