// Silverlake Industrial — no-JS resilience check.
// With script execution disabled, reveal content must still be visible.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.argv[2] || 'http://127.0.0.1:8100';
const PORT = 9224;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
  '--disable-extensions', '--user-data-dir=E:\\Temp\\chrome-prof-silverlake-nojs',
  `--remote-debugging-port=${PORT}`, 'about:blank'
], { stdio: 'ignore' });

let failures = 0;
try {
  let target = null;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* retry */ }
    await sleep(500);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
  };
  const send = (method, params = {}) => {
    const id = ++seq;
    return new Promise((res, rej) => { pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => rej(new Error(method + ' timeout')), 20000); });
  };
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setScriptExecutionDisabled', { value: true });
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(2500);

  const r = await evaluate(`(() => {
    const reveals = [...document.querySelectorAll('.reveal, .stagger > *')];
    const hidden = reveals.filter(el => parseFloat(getComputedStyle(el).opacity) < 0.9).length;
    return {
      htmlClass: document.documentElement.className,
      total: reveals.length,
      hidden: hidden,
      bodyText: document.body.innerText.replace(/\\s+/g, ' ').length,
      hasBusinessCopy: document.body.innerText.includes('Industrial Investment') && document.body.innerText.includes('Supply Chain'),
      hasAppCopy: document.body.innerText.toLowerCase().includes('management app'),
      images: document.images.length
    };
  })()`);

  const add = (l, p, d) => { console.log((p ? '  OK   ' : '  FAIL ') + l + (d !== undefined ? '  [' + d + ']' : '')); if (!p) failures++; };
  add('no .js class without script', !r.htmlClass.includes('js'), r.htmlClass);
  add('reveal content visible without JS', r.hidden === 0, r.hidden + '/' + r.total + ' hidden');
  add('business copy present', r.hasBusinessCopy, 'chars=' + r.bodyText);
  add('app copy present', r.hasAppCopy, '');
  add('images still load', r.images > 0, r.images);
} catch (e) {
  console.error('ERROR: ' + e.message);
  failures++;
} finally {
  try { chrome.kill(); } catch { /* gone */ }
}
console.log('\n' + (failures ? 'FAILED: ' + failures : 'NO-JS RESILIENCE OK'));
process.exit(failures ? 1 : 0);
