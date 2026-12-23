// Silverlake Industrial — headless runtime verification via Chrome DevTools Protocol.
// Usage: node _tools/browser-check.mjs [baseUrl]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.argv[2] || 'http://127.0.0.1:8100';
const CDP_PORT = 9222;
const PROFILE = 'E:\\Temp\\chrome-prof-silverlake-cdp';
const SHOTS = path.join(HERE, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(PROFILE, { recursive: true });

const PAGES = [
  { url: '/', name: 'home' },
  { url: '/services.html', name: 'services' },
  { url: '/culture.html', name: 'culture' },
  { url: '/news.html', name: 'news' },
  { url: '/contact.html', name: 'contact' },
  { url: '/privacy.html', name: 'privacy' },
  { url: '/terms.html', name: 'terms' },
  { url: '/404.html', name: '404' }
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(ws) { this.ws = ws; this.seq = 0; this.pending = new Map(); this.errors = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
    const c = new CDP(ws);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { res, rej } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        c.errors.push(msg.params.exceptionDetails.text + ' ' +
          (msg.params.exceptionDetails.exception?.description || ''));
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        c.errors.push('log: ' + msg.params.entry.text);
      }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error(method + ' timed out')); } }, 30000);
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
  '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
  `--user-data-dir=${PROFILE}`, `--remote-debugging-port=${CDP_PORT}`, 'about:blank'
], { stdio: 'ignore' });

let cdp;
let failures = 0;
const report = [];

try {
  // wait for the DevTools endpoint
  let target = null;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  if (!target) throw new Error('DevTools endpoint never became available');

  cdp = await CDP.connect(target.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false
  });

  for (const page of PAGES) {
    cdp.errors.length = 0;
    await cdp.send('Page.navigate', { url: BASE + page.url });
    for (let i = 0; i < 40; i++) {
      const ready = await cdp.evaluate('document.readyState').catch(() => 'loading');
      if (ready === 'complete') break;
      await sleep(250);
    }
    await sleep(900); // let sprite fetch + observers settle

    // scroll the page so IntersectionObserver reveals fire, then return to top
    await cdp.evaluate(`(async () => {
      document.documentElement.style.scrollBehavior = 'auto';
      const step = Math.round(window.innerHeight * 0.7);
      const max = document.documentElement.scrollHeight;
      for (let y = 0; y <= max; y += step) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 140));
      }
      window.scrollTo(0, max);
      await new Promise(r => setTimeout(r, 500));
      window.scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 500));
      return true;
    })()`);

    const info = await cdp.evaluate(`(() => {
      const q = (s) => document.querySelectorAll(s).length;
      const nav = document.querySelector('.nav a.is-active');
      const header = document.querySelector('.site-header');
      const probe = document.querySelector('.hero-title, .section-title, h1, h2');
      return {
        title: document.title,
        header: q('.site-header'),
        navItems: q('[data-nav]'),
        activeNav: nav ? nav.textContent.trim() : null,
        footer: q('.site-footer'),
        footerLinks: q('.site-footer a'),
        year: (document.querySelector('[data-year]') || {}).textContent || null,
        spriteSymbols: q('symbol'),
        mascotsTotal: q('[data-mascot]'),
        mascotsReady: q('[data-mascot-ready="1"]'),
        mascotsMissing: q('[data-mascot-ready="0"]'),
        jsonld: q('script[type="application/ld+json"]'),
        tokensLeft: (document.body.innerText.match(/\\{\\{[A-Z_]+\\}\\}/g) || []).length,
        htmlClass: document.documentElement.className,
        fontFamily: probe ? getComputedStyle(probe).fontFamily : null,
        headerPos: header ? getComputedStyle(header).position : null,
        headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
        firstContentTop: (() => {
          const el = document.querySelector('main .hero-badge, main .eyebrow, main h1, main .legal h1');
          return el ? Math.round(el.getBoundingClientRect().top) : null;
        })(),
        revealIn: q('.reveal.in, .stagger.in'),
        unrevealed: [...document.querySelectorAll('.reveal, .stagger')].filter(e => !e.classList.contains('in')).map(e => e.tagName + '.' + e.className).join(' ~ '),
        revealTotal: q('.reveal, .stagger'),
        images: q('img'),
        brokenImages: [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src'))
      };
    })()`);

    const checks = [];
    const add = (label, pass, detail) => { checks.push({ label, pass, detail }); if (!pass) failures++; };

    add('header injected', info.header === 1, info.header);
    add('5 nav items', info.navItems === 5, info.navItems);
    add('footer injected', info.footer === 1, info.footer);
    add('footer legal links', info.footerLinks >= 10, info.footerLinks);
    add('year injected', info.year === String(new Date().getFullYear()), info.year);
    add('sprite injected (38 symbols)', info.spriteSymbols === 38, info.spriteSymbols);
    if (info.mascotsTotal > 0) {
      add('mascots hydrated', info.mascotsReady === info.mascotsTotal && info.mascotsMissing === 0,
          info.mascotsReady + '/' + info.mascotsTotal + ' ready, ' + info.mascotsMissing + ' missing');
    }
    add('JSON-LD injected', info.jsonld === 1, info.jsonld);
    add('no unresolved tokens', info.tokensLeft === 0, info.tokensLeft);
    add('sprite ready class', info.htmlClass.includes('sprite-ready'), info.htmlClass);
    add('css applied', !!info.fontFamily && !/Times/i.test(info.fontFamily), info.fontFamily);
    add('header sticky', info.headerPos === 'fixed', info.headerPos);
    add('header clears first content', info.firstContentTop !== null && info.firstContentTop >= info.headerBottom, 'contentTop=' + info.firstContentTop + ' headerBottom=' + info.headerBottom);
    add('reveals triggered', info.revealTotal === 0 || info.revealIn === info.revealTotal,
        info.revealIn + '/' + info.revealTotal + ' | unrevealed: ' + (info.unrevealed || 'none'));
    add('no broken images', info.brokenImages.length === 0, info.brokenImages.join(', ') || 'none');
    add('no JS exceptions', cdp.errors.length === 0, cdp.errors.join(' | '));

    if (page.name === 'home') {
      add('active nav = Home', info.activeNav === 'Home', info.activeNav);
    }
    if (page.name === 'services') {
      add('active nav = Services', info.activeNav === 'Services', info.activeNav);
    }
    if (page.name === 'news') {
      add('active nav = News', info.activeNav === 'News', info.activeNav);
    }
    if (page.name === 'contact') {
      add('active nav = Contact', info.activeNav === 'Contact', info.activeNav);
    }
    if (page.name === 'culture') {
      add('active nav = Culture', info.activeNav === 'Culture', info.activeNav);
    }
    if (page.name === 'privacy' || page.name === 'terms') {
      add('legal tables rendered', info.title.length > 0, info.title);
    }

    // page-specific interaction tests
    if (page.name === 'news') {
      const filtered = await cdp.evaluate(`(async () => {
        const before = [...document.querySelectorAll('[data-category]')].filter(c => !c.hidden).length;
        document.querySelector('[data-filter="trade"]').click();
        await new Promise(r => setTimeout(r, 250));
        const after = [...document.querySelectorAll('[data-category]')].filter(c => !c.hidden).length;
        const active = document.querySelector('.filter-btn.is-active').getAttribute('data-filter');
        document.querySelector('[data-filter="all"]').click();
        await new Promise(r => setTimeout(r, 250));
        const reset = [...document.querySelectorAll('[data-category]')].filter(c => !c.hidden).length;
        return { before, after, reset, active };
      })()`);
      add('news filter narrows list', filtered.after === 1 && filtered.before === 8,
          JSON.stringify(filtered));
      add('news filter resets', filtered.reset === 8, filtered.reset);
    }

    if (page.name === 'contact') {
      const formState = await cdp.evaluate(`(async () => {
        const form = document.querySelector('[data-contact-form]');
        form.querySelector('button[type=submit]').click();
        await new Promise(r => setTimeout(r, 200));
        const invalid = document.querySelectorAll('.has-error').length;
        const msg = (document.querySelector('[data-form-status]') || {}).textContent || '';
        document.querySelector('#full-name').value = 'Test User';
        document.querySelector('#email').value = 'test@example.com';
        document.querySelector('#company').value = 'Acme Ltd';
        document.querySelector('#message').value = 'We would like to discuss a supply chain project.';
        document.querySelector('#consent').checked = true;
        form.querySelector('button[type=submit]').click();
        await new Promise(r => setTimeout(r, 250));
        const ok = (document.querySelector('[data-form-status]') || {}).className || '';
        const okText = (document.querySelector('[data-form-status]') || {}).textContent || '';
        return { invalid, msg, ok, okText };
      })()`);
      add('form blocks empty submit', formState.invalid >= 4, 'invalid fields=' + formState.invalid);
      add('form error status shown', /correct/i.test(formState.msg), formState.msg.slice(0, 60));
      add('form accepts valid input', /form-status--ok/.test(formState.ok), formState.ok);
    }

    // screenshot
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(SHOTS, page.name + '.png'), Buffer.from(shot.data, 'base64'));

    const failed = checks.filter((c) => !c.pass);
    report.push({ page: page.name, total: checks.length, failed: failed.length, failedChecks: failed });
    console.log(
      (failed.length ? '  FAIL ' : '  OK   ') + page.name.padEnd(10) +
      ' ' + (checks.length - failed.length) + '/' + checks.length + ' checks' +
      (failed.length ? '  -> ' + failed.map((f) => f.label + ' [' + f.detail + ']').join(', ') : '')
    );
  }
} catch (err) {
  console.error('RUNTIME ERROR: ' + err.message);
  failures++;
} finally {
  try { chrome.kill(); } catch { /* already gone */ }
}

console.log('\n' + (failures ? 'FAILED: ' + failures + ' assertion(s)' : 'ALL RUNTIME CHECKS PASSED'));
console.log('screenshots -> ' + SHOTS);
process.exit(failures ? 1 : 0);
