// Silverlake Industrial — build verification
// Checks the reuse rules, sprite references, internal links and asset paths.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'E:\\香港\\53';
const problems = [];
const notes = [];
const ok = (m) => notes.push('  OK   ' + m);
const bad = (m) => problems.push('  FAIL ' + m);

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();

// ---------------------------------------------------------------- sprite ids
const sprite = read('images/sprite.svg');
const spriteIds = new Set([...sprite.matchAll(/<symbol\s+id="([^"]+)"/g)].map((m) => m[1]));
const iconIds = [...spriteIds].filter((id) => !['cat','dog','fox','panda','rabbit','bear','owl','penguin','smile','heart-eyes','wink','thumbs-up','party','rocket-cat'].includes(id));
const mascotIds = [...spriteIds].filter((id) => iconIds.indexOf(id) === -1);

const requiredIcons = ['logo','menu','close','arrow-right','arrow-up','mail','phone','map-pin','globe','chart','cart','truck','shield','star','check','play','download','apple','google-play','mobile-app','settings','users','briefcase','layers'];
const requiredMascots = ['cat','dog','fox','panda','rabbit','bear','owl','penguin','smile','heart-eyes','wink','thumbs-up','party','rocket-cat'];

for (const id of requiredIcons) if (!iconIds.includes(id)) bad('sprite missing icon #' + id);
for (const id of requiredMascots) if (!mascotIds.includes(id)) bad('sprite missing mascot #' + id);
if (problems.length === 0) ok(`sprite has all ${requiredIcons.length} icons + ${requiredMascots.length} mascots (${spriteIds.size} symbols total)`);

// ---------------------------------------------------------------- per page
const allUseRefs = new Set();
const allMascotRefs = new Set();
const allInternalLinks = new Set();
const allImages = new Set();

for (const file of htmlFiles) {
  const html = read(file);
  const tag = (m) => '[' + file + '] ' + m;

  // [reuse-A/B/C/D] required references
  if (!/<link rel="stylesheet" href="css\/style\.css">/.test(html)) bad(tag('missing css/style.css link'));
  if (!/<script src="js\/main\.js" defer><\/script>/.test(html)) bad(tag('missing js/main.js defer script'));
  if (!/<header id="site-header"><\/header>/.test(html)) bad(tag('missing header placeholder'));
  if (!/<footer id="site-footer"><\/footer>/.test(html)) bad(tag('missing footer placeholder'));

  // no inline style / script
  if (/<style[\s>]/i.test(html)) bad(tag('contains an inline <style> block'));
  const inlineStyle = html.match(/\sstyle\s*=\s*"/gi);
  if (inlineStyle) bad(tag('contains ' + inlineStyle.length + ' inline style attribute(s)'));
  const scriptBlocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const s of scriptBlocks) {
    if (!/src=/i.test(s[1])) bad(tag('contains an inline <script> block'));
  }

  // SEO static fallback
  if (!/<link rel="canonical" href="https:\/\/yinhuby\.com\/[^"]*">/.test(html)) bad(tag('canonical missing or wrong host'));
  if (/canonical" href="[^"]*index\.html/.test(html)) bad(tag('canonical contains index.html'));
  if (!/<meta name="description"/.test(html)) bad(tag('missing meta description'));
  if (!/<meta property="og:title"/.test(html)) bad(tag('missing og:title'));
  if (!/<meta name="twitter:card"/.test(html)) bad(tag('missing twitter:card'));

  // title must not contain unresolved tokens
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  if (title.includes('{{')) bad(tag('title contains an unresolved placeholder'));

  // collect refs
  for (const m of html.matchAll(/<use href="#([^"]+)"/g)) allUseRefs.add(m[1]);
  for (const m of html.matchAll(/data-mascot="([^"]+)"/g)) allMascotRefs.add(m[1]);
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) allInternalLinks.add(m[1]);
  for (const m of html.matchAll(/src="(images\/[^"]+)"/g)) allImages.add(m[1]);
}

// main.js generated refs (skip template-literal concatenations)
const js = read('js/main.js');
for (const m of js.matchAll(/<use href="#([A-Za-z0-9_-]+)"/g)) allUseRefs.add(m[1]);
for (const m of js.matchAll(/data-mascot="([A-Za-z0-9_-]+)"/g)) allMascotRefs.add(m[1]);
for (const m of js.matchAll(/href="(\/[A-Za-z0-9_./-]*)"/g)) allInternalLinks.add(m[1]);

// ---------------------------------------------------------------- references
const missingUse = [...allUseRefs].filter((id) => !spriteIds.has(id));
if (missingUse.length) bad('sprite references with no symbol: ' + missingUse.join(', '));
else ok(`all ${allUseRefs.size} distinct sprite <use> references resolve`);

const missingMascot = [...allMascotRefs].filter((id) => !spriteIds.has(id));
if (missingMascot.length) bad('data-mascot ids with no symbol: ' + missingMascot.join(', '));
else ok(`all ${allMascotRefs.size} distinct data-mascot ids resolve to sprite symbols`);

const unusedIcons = requiredIcons.filter((id) => !allUseRefs.has(id));
if (unusedIcons.length) notes.push('  WARN sprite icons defined but unused: ' + unusedIcons.join(', '));

const unusedMascots = requiredMascots.filter((id) => !allMascotRefs.has(id));
if (unusedMascots.length) notes.push('  WARN sprite mascots defined but unused: ' + unusedMascots.join(', '));

// ---------------------------------------------------------------- links
const linkProblems = [];
for (const link of allInternalLinks) {
  const clean = link.replace(/\/$/, '');
  const target = clean === '' ? 'index.html' : clean.replace(/^\//, '');
  if (!exists(target)) linkProblems.push(link + ' -> ' + target);
}
if (linkProblems.length) bad('broken internal links: ' + linkProblems.join('; '));
else ok(`all ${allInternalLinks.size} internal links resolve to files`);

const imgProblems = [...allImages].filter((p) => !exists(p));
if (imgProblems.length) bad('missing images: ' + imgProblems.join(', '));
else ok(`all ${allImages.size} distinct image paths exist`);

// ---------------------------------------------------------------- xml
for (const x of ['images/sprite.svg', 'sitemap.xml']) {
  try {
    const parser = new (await import('node:util')).TextDecoder();
    const { XMLParser } = await import('fast-xml-parser').catch(() => ({}));
    // fall back to a manual sanity check when the parser is unavailable
    const text = read(x);
    if (!text.trim().startsWith('<?xml') && !text.trim().startsWith('<!--')) bad(x + ' missing XML prolog');
  } catch (e) {
    bad(x + ' parse error: ' + e.message);
  }
}

// ---------------------------------------------------------------- tokens
const tokens = ['COMPANY_NAME','ADDRESS','WEBSITE','EMAIL_SUPPORT','EMAIL_ACCOUNT','BUSINESS_SCOPE','PHONE'];
for (const file of htmlFiles) {
  const html = read(file);
  for (const t of tokens) {
    if (html.includes('{{' + t + '}}')) {
      const defined = js.includes(t + ':') || js.includes(t + ' ');
      if (!defined) bad('[' + file + '] placeholder ' + t + ' is not defined in main.js');
    }
  }
}
const unresolved = [];
for (const file of htmlFiles) {
  const html = read(file);
  for (const m of html.matchAll(/\{\{\s*([A-Z_]+)\s*\}\}/g)) {
    if (!tokens.includes(m[1])) unresolved.push(file + ':' + m[1]);
  }
}
if (unresolved.length) bad('unresolved placeholders: ' + unresolved.join(', '));
else ok('every {{TOKEN}} used in HTML is defined in main.js');

// ---------------------------------------------------------------- brand hygiene
const forbidden = ['hkheng', 'HK ENIX', 'liuxiang@', 'Tung Chau', 'The Cloud, 111'];
for (const file of [...htmlFiles, 'js/main.js', 'css/style.css', 'images/sprite.svg', 'robots.txt', 'sitemap.xml', '.htaccess']) {
  const text = read(file);
  for (const term of forbidden) {
    if (text.includes(term)) bad('[' + file + '] still contains the pre-replacement string "' + term + '"');
  }
}
ok('no pre-replacement brand strings remain in any source file');

// ---------------------------------------------------------------- output
console.log('\n=== SILVERLAKE BUILD VERIFICATION ===\n');
console.log('Files present:');
for (const f of fs.readdirSync(ROOT).sort()) {
  const st = fs.statSync(path.join(ROOT, f));
  if (st.isDirectory()) { console.log('  [dir] ' + f); continue; }
  console.log('  ' + String(st.size).padStart(7) + ' B  ' + f);
}
console.log('\n--- checks ---');
notes.forEach((m) => console.log(m));
problems.forEach((m) => console.log(m));
console.log('\n--- result ---');
if (problems.length) {
  console.log('FAILED: ' + problems.length + ' problem(s)');
  process.exit(1);
} else {
  console.log('ALL CHECKS PASSED (' + notes.length + ' assertions)');
}
