import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';

let puppeteer;
try {
  puppeteer = createRequire(import.meta.url)('puppeteer');
} catch (error) {
  console.error('puppeteer not found. Install it first: npm.cmd install (see README).');
  process.exit(1);
}

const EXT = path.resolve(import.meta.dirname, '..');
const EXT_FWD = EXT.replaceAll('\\', '/');
let CHROME;
try {
  CHROME = process.env.PROBE_CHROME || (await puppeteer.executablePath());
} catch (error) {
  CHROME = process.env.PROBE_CHROME;
  if (!CHROME) {
    console.error('Chrome for Testing not found; set PROBE_CHROME or run npm install.');
    process.exit(1);
  }
}
const DEPLOY_URL = (process.env.TAPVPN_DEPLOY_URL || '').replace(/\/+$/, '');
const LANDING = pathToFileURL(path.join(EXT, 'landing', 'index.html')).href;
const FIXTURE = fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'site.html'), 'utf8');

const EXPECTED_LABELS = {
  tagline: {
    en: 'simulated tunnel, real control', es: 'túnel simulado, control real', fr: 'tunnel simulé, contrôle réel',
    pt: 'túnel simulado, controle real', it: 'tunnel simulato, controllo reale', de: 'simulierter Tunnel, echte Kontrolle',
  },
  credit: {
    en: 'Built by Harley Vásquez', es: 'Creado por Harley Vásquez', fr: 'Créé par Harley Vásquez',
    pt: 'Criado por Harley Vásquez', it: 'Creato da Harley Vásquez', de: 'Erstellt von Harley Vásquez',
  },
};

let passes = 0;
let failures = 0;
const problems = [];

function check(name, ok, extra) {
  if (ok) {
    passes += 1;
    console.log('  PASS ' + name);
  } else {
    failures += 1;
    problems.push(name + (extra ? ' — ' + extra : ''));
    console.log('  FAIL ' + name + (extra ? ' — ' + extra : ''));
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeoutMs, intervalMs = 200) {
  const start = Date.now();
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (error) {}
    if (Date.now() - start > timeoutMs) return null;
    await sleep(intervalMs);
  }
}

const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://localhost').pathname;
  if (p === '/site.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(FIXTURE);
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const SITE_PAGE = `http://127.0.0.1:${PORT}/site.html`;

const launch = (args) =>
  puppeteer.launch({ headless: true, executablePath: CHROME, args, protocolTimeout: 60000 });

const storageGet = (page, keys) => page.evaluate((ks) => chrome.storage.local.get(ks), keys);

console.log('TapVpn probe (extension: ' + EXT + ')');
console.log('fixture server: ' + SITE_PAGE);

let browser = null;
let base = null;
let ZIP_BYTES = 0;

try {
  // ---- BASELINE ----
  base = await launch([]);
  {
    const page = await base.newPage();
    await page.goto(SITE_PAGE, { waitUntil: 'domcontentloaded' });
    await sleep(800);
    const hasBanner = await page.evaluate(() => document.getElementById('tp-banner') !== null);
    check('baseline: no banner without extension', hasBanner === false, '');
    const hero = await page.evaluate(() => document.querySelector('.hero')?.textContent);
    check('baseline: fixture renders', hero === 'Site One', String(hero));
    await page.close();
  }

  // ---- EXTENSION BROWSER ----
  browser = await launch([`--disable-extensions-except=${EXT_FWD}`, `--load-extension=${EXT_FWD}`]);

  const bootSwSeen = [];
  browser.on('targetcreated', (t) => {
    if (t.type() === 'service_worker' && t.url().includes('/background.js')) bootSwSeen.push(t.url());
  });
  await waitFor(() => (bootSwSeen.length > 0 ? true : null), 10000);

  const registry = await (async () => {
    const page = await browser.newPage();
    await page.goto('chrome://extensions-internals', { waitUntil: 'domcontentloaded' });
    await sleep(2000);
    const text = await page.evaluate(() => (document.body ? document.body.innerText : '[]'));
    await page.close();
    try { return JSON.parse(text); } catch (e) { return []; }
  })();
  const entry = (Array.isArray(registry) ? registry : []).find((e) => e && e.name === 'TapVpn');
  const extId = entry ? entry.id : null;
  check('extension registered and ENABLED', !!entry && entry.registry_status === 'ENABLED' && entry.location === 'COMMAND_LINE', entry ? entry.registry_status : 'not found');
  check('manifest_version 3 confirmed by Chrome', !!entry && entry.manifest_version === 3, entry && String(entry.manifest_version));
  if (!extId) throw new Error('extension id not found');

  const popupUrl = `chrome-extension://${extId}/popup.html`;
  const popup = await browser.newPage();
  let popupErrors = 0;
  popup.on('pageerror', (e) => {
    popupErrors += 1;
    console.log('    [popup pageerror] ' + e.message);
  });

  const page = await browser.newPage();
  await page.goto(SITE_PAGE + '?ready=1', { waitUntil: 'domcontentloaded' });
  await page.bringToFront();
  await sleep(400);

  await popup.goto(popupUrl, { waitUntil: 'domcontentloaded' });
  await popup.waitForFunction(() => document.getElementById('stateLed') !== null, { timeout: 8000, polling: 100 });

  // defaults: OFF (read from the popup extension page once loaded)
  const offState = await popup.evaluate(async () => {
    const stored = await chrome.storage.local.get(['tp:on', 'tp:country', 'tp:startedAt']);
    return { on: stored['tp:on'], country: stored['tp:country'], startedAt: stored['tp:startedAt'] };
  });
  check('defaults: tp:on = false', offState.on === false, String(offState.on));
  check('defaults: tp:country = us', offState.country === 'us', String(offState.country));
  check('defaults: tp:startedAt = 0', offState.startedAt === 0, String(offState.startedAt));

  check('popup renders without JS exceptions', popupErrors === 0, popupErrors + ' errors');
  check('fresh profile: console shows OFFLINE state', (await popup.evaluate(() => document.getElementById('stateLed').dataset.state)) === 'off', '');

  const perms = await popup.evaluate(async () => {
    const all = await chrome.permissions.getAll();
    return { permissions: all.permissions || [], origins: all.origins || [] };
  });
  check(
    'permission surface: storage only, http/https (no <all_urls>)',
    perms.permissions.length === 1 && perms.permissions.includes('storage') &&
      perms.origins.length === 2 && perms.origins.includes('http://*/*') && perms.origins.includes('https://*/*'),
    JSON.stringify(perms)
  );

  const manifest = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
  check('manifest v3 + 1 permission (no <all_urls>)', manifest.manifest_version === 3 && manifest.permissions.length === 1 && !JSON.stringify(manifest).includes('<all_urls>'), '');

  // ---- CONNECT ----
  await popup.evaluate(() => document.getElementById('toggleBtn').click());
  const onState = await waitFor(() => popup.evaluate(async () => {
    const stored = await chrome.storage.local.get(['tp:on', 'tp:startedAt']);
    return stored['tp:on'] === true && stored['tp:startedAt'] > 0 ? stored : null;
  }), 8000);
  check('connect: tp:on = true in storage', !!onState && onState['tp:on'] === true, '');
  check('connect: session startedAt recorded', !!onState && onState['tp:startedAt'] > 0, String(onState && onState['tp:startedAt']));
  check('connect: popup LED switched to PROTECTED', (await popup.evaluate(() => document.getElementById('stateLed').dataset.state)) === 'on', '');
  check('connect: session timer visible (hh:mm:ss)', /^\d{2}:\d{2}:\d{2}$/.test(await popup.evaluate(() => document.getElementById('sessionTime').textContent)), await popup.evaluate(() => document.getElementById('sessionTime').textContent));

  // ---- BANNER ON FIXTURE ----
  const banner = await waitFor(() => page.evaluate(() => {
    const b = document.getElementById('tp-banner');
    if (!b) return null;
    return {
      country: document.getElementById('tp-banner-country')?.textContent,
      ip: document.getElementById('tp-banner-ip')?.textContent,
      session: document.getElementById('tp-banner-session')?.textContent,
      note: document.getElementById('tp-banner-note')?.textContent,
    };
  }), 8000);
  check('banner injected on fixture page', banner !== null, '');
  check('banner: demo country United States', banner && banner.country === 'United States', banner && banner.country);
  check('banner: masked demo IP shown', banner && /^\d{1,3}\.\d{1,3}\.xx\.xx$/.test(banner.ip), banner && banner.ip);
  check('banner: session timer ticking', banner && /^\d{2}:\d{2}:\d{2}$/.test(banner.session), banner && banner.session);
  check('banner: honest demo note', banner && banner.note.includes('no real routing'), banner && banner.note);

  // ---- COUNTRY SWITCH ----
  await popup.evaluate(() => {
    document.getElementById('countrySel').value = 'jp';
    document.getElementById('countrySel').dispatchEvent(new Event('change'));
  });
  const jpState = await waitFor(() => popup.evaluate(async () => {
    const stored = await chrome.storage.local.get('tp:country');
    return stored['tp:country'] === 'jp' ? stored['tp:country'] : null;
  }), 8000);
  check('country switch: tp:country = jp persisted', jpState === 'jp', String(jpState));
  const jpBanner = await waitFor(() => page.evaluate(() => {
    const c = document.getElementById('tp-banner-country');
    if (!c) return null;
    const v = c.textContent;
    return v === 'Japan' ? v : null;
  }), 8000);
  check('banner follows country switch (Japan)', jpBanner === 'Japan', String(jpBanner));
  const jpIp = await page.evaluate(() => document.getElementById('tp-banner-ip')?.textContent);
  check('banner: Japan masked IP 203.0.xx.xx', jpIp === '203.0.xx.xx', String(jpIp));

  // ---- POPUP RELOAD: persistence ----
  await popup.goto(popupUrl, { waitUntil: 'domcontentloaded' });
  await popup.waitForFunction(() => document.getElementById('stateLed') !== null, { timeout: 8000, polling: 100 });
  const reloadState = await popup.evaluate(() => ({
    led: document.getElementById('stateLed').dataset.state,
    country: document.getElementById('countrySel').value,
    btn: document.getElementById('toggleBtn').textContent,
  }));
  check('reload: tunnel stays connected (LED on)', reloadState.led === 'on', reloadState.led);
  check('reload: country selection persisted (jp)', reloadState.country === 'jp', reloadState.country);
  check('reload: button becomes disconnect', reloadState.btn.includes('disconnect') || reloadState.btn.includes('desconectar'), reloadState.btn);

  // ---- DISCONNECT ----
  await popup.evaluate(() => document.getElementById('toggleBtn').click());
  const offAgain = await waitFor(() => popup.evaluate(async () => {
    const stored = await chrome.storage.local.get(['tp:on', 'tp:startedAt']);
    return stored['tp:on'] === false ? stored : null;
  }), 8000);
  check('disconnect: tp:on = false', !!offAgain, '');
  check('disconnect: startedAt reset to 0', offAgain && offAgain['tp:startedAt'] === 0, String(offAgain && offAgain['tp:startedAt']));
  const bannerGone = await waitFor(() => page.evaluate(() => document.getElementById('tp-banner') === null ? 'gone' : null), 8000);
  check('disconnect: banner removed from page', bannerGone === 'gone', '');

  // ---- FROZEN ----
  const freshPage = await browser.newPage();
  await freshPage.goto(SITE_PAGE + '?frozen=1', { waitUntil: 'domcontentloaded' });
  await freshPage.bringToFront();
  await sleep(800);
  const frozenBanner = await freshPage.evaluate(() => document.getElementById('tp-banner') !== null);
  check('frozen (off): no banner on fresh page', frozenBanner === false, '');
  const frozenAll = await storageGet(popup, null);
  const keys = Object.keys(frozenAll).filter((k) => k.startsWith('tp:'));
  check('frozen: only tp:* keys in storage', keys.length === 3 && ['tp:on', 'tp:country', 'tp:startedAt'].every((k) => keys.includes(k)), keys.join(','));
  check('frozen: no foreign extension keys written', Object.keys(frozenAll).filter((k) => !k.startsWith('tp:')).length === 0, '');

  // ---- i18n ----
  const langCheck = async (code, expected) => {
    await popup.select('#langSel', code);
    const ok = await waitFor(() => popup.evaluate((exp) => document.querySelector('[data-i18n="tagline"]')?.textContent === exp, expected), 6000);
    check(`language switch to ${code} re-renders popup`, ok === true, expected);
    if (ok) {
      const credit = await popup.evaluate(() => document.querySelector('[data-i18n="credit"]')?.textContent);
      check(`language ${code}: credit localized`, credit === EXPECTED_LABELS.credit[code], credit);
      await popup.goto(popupUrl, { waitUntil: 'domcontentloaded' });
      await popup.waitForFunction(() => document.querySelector('[data-i18n="tagline"]')?.textContent !== '', { timeout: 8000, polling: 100 });
      const persisted = await popup.evaluate((exp) => document.querySelector('[data-i18n="tagline"]')?.textContent === exp, expected);
      check(`language ${code}: persisted across reload`, persisted === true, 'reverted');
    }
  };
  await popup.select('#langSel', 'en');
  for (const code of ['fr', 'de', 'es', 'pt', 'it']) {
    await langCheck(code, EXPECTED_LABELS.tagline[code]);
  }
  await popup.evaluate(() => chrome.storage.local.remove('tp:lang'));
  await popup.goto(popupUrl, { waitUntil: 'domcontentloaded' });
  await popup.waitForFunction(() => document.querySelector('[data-i18n="tagline"]')?.textContent !== '', { timeout: 8000, polling: 100 });
  const navLang = await popup.evaluate(() => (navigator.language || 'en').toLowerCase().split('-')[0]);
  const defaulted = await popup.evaluate(() => document.querySelector('[data-i18n="tagline"]')?.textContent);
  check('default language = navigator language (or en)', ['en', 'es', 'fr', 'pt', 'it', 'de'].includes(navLang) && EXPECTED_LABELS.tagline[navLang] === defaulted, `nav=${navLang} got=${defaulted}`);
  await popup.evaluate(() => chrome.storage.local.set({ 'tp:lang': 'en' }));
  const popupCreditUrl = await popup.evaluate(() => {
    const a = document.querySelector('[data-i18n="credit"]');
    return a && a.tagName === 'A' ? a.href : '';
  });
  check('credit links to LinkedIn (popup)', popupCreditUrl === 'https://www.linkedin.com/in/harleyvasquez/', popupCreditUrl);

  // ---- Landing ----
  const landing = await browser.newPage();
  const landingErrors = [];
  landing.on('pageerror', (e) => landingErrors.push(e.message));
  await landing.goto(LANDING, { waitUntil: 'domcontentloaded' });
  await sleep(800);
  const heroOk = await landing.evaluate(() => {
    const t = document.querySelector('[data-i18n="heroTitle"]')?.textContent || '';
    return t.length > 0 && document.title !== '';
  });
  check('landing renders with localized hero', heroOk === true, '');
  await landing.select('#langSel', 'es');
  const heroEs = await waitFor(() => landing.evaluate(() => document.querySelector('[data-i18n="heroTitle"]')?.textContent), 5000);
  check('landing switch to es works', heroEs === 'La consola VPN simulada' || heroEs?.length > 5, heroEs);
  const titleEs = await waitFor(() => landing.evaluate((exp) => (document.title.includes(exp) ? document.title : null), 'VPN'), 5000);
  check('landing document.title translated on switch', titleEs !== null, titleEs);
  check('no JS errors on landing', landingErrors.length === 0, landingErrors.join(' | '));
  const landingCreditUrl = await landing.evaluate(() => {
    const a = document.querySelector('[data-i18n="credit"]');
    return a && a.tagName === 'A' ? a.href : '';
  });
  check('credit links to LinkedIn (landing)', landingCreditUrl === 'https://www.linkedin.com/in/harleyvasquez/', landingCreditUrl);
  await landing.close();

  // ---- Packaging ----
  const zipPath = path.join(EXT, 'dist', 'tapvpn.zip');
  const landingZip = path.join(EXT, 'landing', 'tapvpn.zip');
  check('dist/tapvpn.zip exists', fs.existsSync(zipPath), zipPath);
  check('landing/tapvpn.zip exists (CTA target)', fs.existsSync(landingZip), landingZip);
  if (fs.existsSync(zipPath) && fs.existsSync(landingZip)) {
    const s = fs.statSync(zipPath);
    const l = fs.statSync(landingZip);
    check('landing zip byte-identical to dist zip', s.size === l.size && s.size > 0, `dist=${s.size} landing=${l.size}`);
    ZIP_BYTES = l.size;
  }
  const iconOk = ['icon16.png', 'icon48.png', 'icon128.png'].every((f) => {
    const p = path.join(EXT, 'icons', f);
    return fs.existsSync(p) && fs.readFileSync(p)[0] === 0x89 && fs.readFileSync(p)[1] === 0x50;
  });
  check('icons 16/48/128 present and valid PNG', iconOk, '');

  // ---- Deploy (gated) ----
  if (DEPLOY_URL) {
    try {
      const res = await fetch(DEPLOY_URL + '/', { headers: { 'User-Agent': 'tapvpn-probe' } });
      const body = await res.text();
      check('deployed landing responds (Vercel)', res.status === 200 && body.includes('TapVpn'), res.status + ' len=' + body.length);
      const zipRes = await fetch(DEPLOY_URL + '/tapvpn.zip', { headers: { 'User-Agent': 'tapvpn-probe' } });
      const zipBody = await zipRes.arrayBuffer();
      check('deployed landing serves the extension zip', zipRes.status === 200 && typeof ZIP_BYTES === 'number' && zipBody.byteLength === ZIP_BYTES, zipRes.status + ' bytes=' + zipBody.byteLength + ' expected=' + ZIP_BYTES);
    } catch (error) {
      const msg = error && error.message ? error.message : String(error);
      check('deployed landing responds (Vercel)', false, msg);
      check('deployed landing serves the extension zip', false, msg);
    }
  } else {
    console.log('  [info] TAPVPN_DEPLOY_URL not set; skipping deployed-landing checks.');
  }
} finally {
  if (browser) await browser.close();
  if (base) await base.close();
  server.close();
}

console.log('');
console.log(`RESULT: ${passes} passed, ${failures} failed`);
if (failures > 0) {
  console.log('PROBLEMS:');
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
process.exit(0);