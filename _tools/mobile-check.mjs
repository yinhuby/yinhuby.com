// Silverlake Industrial — mobile (390x844) runtime verification.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.argv[2] || 'http://127.0.0.1:8100';
const CDP_PORT = 9223;
const PROFILE = 'E:\\Temp\\chrome-prof-silverlake-mobile';
const SHOTS = path.join(HERE, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(PROFILE, { recursive: true });

const PAGES = ['/', '/services.html', '/news.html', '/contact.html'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(ws) { this.ws = ws; this.seq = 0; this.pending = new Map(); this.errors = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
    const c = new CDP(ws);
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { res, rej } = c.pending.get(m.id);
        c.pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        c.errors.push(m.params.exceptionDetails.text);
      }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error(method + ' timeout')); } }, 30000);
    });
  }
  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  }
}

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--hide-scrollbars', `--user-data-dir=${PROFILE}`,
  `--remote-debugging-port=${CDP_PORT}`, 'about:blank'
], { stdio: 'ignore' });

let failures = 0;
try {
  let target = null;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* retry */ }
    await sleep(500);
  }
  if (!target) throw new Error('no devtools target');

  const cdp = await CDP.connect(target.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });

  for (const url of PAGES) {
    const name = url === '/' ? 'home' : url.replace(/^\//, '').replace('.html', '');
    cdp.errors.length = 0;
    await cdp.send('Page.navigate', { url: BASE + url });
    for (let i = 0; i < 40; i++) {
      const r = await cdp.evaluate('document.readyState').catch(() => 'loading');
      if (r === 'complete') break;
      await sleep(250);
    }
    await sleep(900);

    await cdp.evaluate(`(async () => {
      document.documentElement.style.scrollBehavior = 'auto';
      const step = Math.round(window.innerHeight * 0.7);
      const max = document.documentElement.scrollHeight;
      for (let y = 0; y <= max; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 400));
      return true;
    })()`);

    const info = await cdp.evaluate(`(() => {
      const q = (s) => document.querySelectorAll(s).length;
      const toggle = document.querySelector('.nav-toggle');
      const nav = document.querySelector('.nav');
      const clipped = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p);
          if (o.overflowX !== 'visible' || o.overflowY !== 'visible') return true;
        }
        return false;
      };
      const overflow = [...document.querySelectorAll('body *')]
        .filter(el => el.getBoundingClientRect().right > window.innerWidth + 2
          && getComputedStyle(el).position !== 'fixed' && !clipped(el))
        .slice(0, 5)
        .map(el => el.tagName + '.' + (el.className || '').toString().slice(0, 40));
      return {
        docWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        toggleVisible: toggle ? getComputedStyle(toggle).display !== 'none' : false,
        navHidden: nav ? !nav.classList.contains('is-open') : null,
        overflow: overflow,
        gridCols: (() => {
          const g = document.querySelector('.grid, .contact-grid, .steps, .stats, .app-grid');
          return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : null;
        })(),
        images: q('img'),
        brokenImages: [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src'))
      };
    })()`);

    // open the mobile drawer and verify it becomes usable
    const drawer = await cdp.evaluate(`(async () => {
      const t = document.querySelector('.nav-toggle');
      const n = document.querySelector('.nav');
      t.click();
      await new Promise(r => setTimeout(r, 500));
      const open = n.classList.contains('is-open');
      const expanded = t.getAttribute('aria-expanded');
      const visible = getComputedStyle(n).visibility;
      const link = n.querySelector('a');
      const rect = link.getBoundingClientRect();
      t.click();
      await new Promise(r => setTimeout(r, 400));
      const closed = !n.classList.contains('is-open');
      return { open, expanded, visible, linkW: Math.round(rect.width), linkH: Math.round(rect.height), closed };
    })()`);

    const checks = [];
    const add = (l, p, d) => { checks.push({ l, p, d }); if (!p) failures++; };
    add('no horizontal overflow', info.docWidth <= info.innerWidth + 1, info.docWidth + ' vs ' + info.innerWidth);
    add('no overflowing elements', info.overflow.length === 0, info.overflow.join(', ') || 'none');
    add('hamburger visible', info.toggleVisible, info.toggleVisible);
    add('drawer opens', drawer.open && drawer.visible === 'visible' && drawer.expanded === 'true', JSON.stringify(drawer));
    add('drawer closes', drawer.closed, drawer.closed);
    add('drawer link tappable', drawer.linkW >= 200 && drawer.linkH >= 40, drawer.linkW + 'x' + drawer.linkH);
    add('grid collapses to 1 col', info.gridCols === 1, info.gridCols);
    add('no broken images', info.brokenImages.length === 0, info.brokenImages.join(', ') || 'none');
    add('no JS exceptions', cdp.errors.length === 0, cdp.errors.join(' | '));

    await cdp.evaluate('window.scrollTo(0,0)');
    await sleep(300);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(SHOTS, 'mobile-' + name + '.png'), Buffer.from(shot.data, 'base64'));

    const failed = checks.filter((c) => !c.p);
    console.log((failed.length ? '  FAIL ' : '  OK   ') + ('mobile/' + name).padEnd(18) +
      ' ' + (checks.length - failed.length) + '/' + checks.length +
      (failed.length ? '  -> ' + failed.map((f) => f.l + ' [' + f.d + ']').join(', ') : ''));
  }
} catch (e) {
  console.error('ERROR: ' + e.message);
  failures++;
} finally {
  try { chrome.kill(); } catch { /* gone */ }
}
console.log('\n' + (failures ? 'FAILED: ' + failures + ' assertion(s)' : 'ALL MOBILE CHECKS PASSED'));
process.exit(failures ? 1 : 0);
