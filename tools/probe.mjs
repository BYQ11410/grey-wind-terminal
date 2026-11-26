// 通用 CDP 求值器：node probe.mjs <port> <jsFile>
import fs from 'node:fs';

const PORT = process.argv[2];
const JSFILE = process.argv[3];
const expr = fs.readFileSync(JSFILE, 'utf8');

const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const page = list.find((t) => t.type === 'page');
if (!page) { console.log('NO PAGE'); process.exit(2); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
function send(method, params) {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  return new Promise((res, rej) => {
    const t = setTimeout(() => { pending.delete(i); rej(new Error('timeout ' + method)); }, 15000);
    pending.set(i, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
  });
}
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
  }
});
await new Promise((r) => ws.addEventListener('open', r));

try {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  console.log(typeof r.result.value === 'string' ? r.result.value : JSON.stringify(r.result.value));
} catch (e) {
  console.log('ERR:', e.message);
}
ws.close();
setTimeout(() => process.exit(0), 120);
