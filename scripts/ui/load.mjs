// How fast the web app opens on a phone: opens the overview of a production build with the CPU slowed down over a
// mobile connection, and reports when the first recipe stands on the page, on a first visit (nothing cached) and on a
// later one (the browser has the files), and how much was sent. Run it before and after a change to what the app loads or
// does at its start, so "faster" is a number. Usage:
//
//   npm run ui:load -- --dist <export folder>                    the median of 5 visits with 60 and with 300 recipes
//
// --dist       an exported build (`npx expo export --platform web --output-dir <folder>`, without
//              EXPO_PUBLIC_HIDE_DEV_TOOLS, as /dev/frame makes the recipes)
// --runs       visits of each kind (default 5)
// --recipes    how many recipes, comma separated (default 60,300)
// --profile    also save the last visit's CPU profile here (a .cpuprofile, opens in Chrome's DevTools)
// --cpu        how many times slower the CPU runs (default 4, roughly a mid-range Android phone)
//
// The files are sent compressed, as EAS Hosting does (gzip here, Brotli there: about the same size). "Shown" is a
// recipe's title on the page, "still" the end of the last long task after it, so when the page answers at once.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { launch, list, parseArgs, root } from './shared.mjs';

const args = parseArgs();
if (typeof args.dist !== 'string') {
  console.error('Needs --dist, an exported build: npx expo export --platform web --output-dir <folder>');
  process.exit(2);
}
const dist = resolve(args.dist);
const runs = Number(args.runs ?? 5);
const cpu = Number(args.cpu ?? 4);
const amounts = list(args.recipes, ['60', '300']).map(Number);
const profile = 'load';
// Chrome's "Fast 4G"
const network = { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 };

const mime = { '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.wav': 'audio/wav' };

async function serve() {
  const require = createRequire(join(root, 'package.json'));
  const { createRequestHandler } = require('expo-server/adapter/http');
  const handle = createRequestHandler({ build: join(dist, 'server') });
  const files = new Map();
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    const file = join(dist, 'client', path);
    if (path !== '/' && existsSync(file) && statSync(file).isFile()) {
      if (!files.has(file)) files.set(file, extname(file) === '.js' ? gzipSync(readFileSync(file)) : readFileSync(file));
      response.writeHead(200, {
        'content-type': mime[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'public, max-age=3600',
        ...(extname(file) === '.js' ? { 'content-encoding': 'gzip' } : {}),
      });
      response.end(files.get(file));
      return;
    }
    handle(request, response, (error) => {
      response.statusCode = error ? 500 : 404;
      response.end();
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { base: `http://127.0.0.1:${server.address().port}`, stop: () => server.close() };
}

/** Fills the profile's recipes: /dev/frame makes its sixty or so, then they are copied up to `count`. */
async function fill(context, base, count) {
  const page = await context.newPage();
  await page.goto(`${base}/dev/frame?testProfile=${profile}&atlasLang=en&data=many&screen=overview&state=list&login=0`);
  await page.waitForURL((url) => !url.pathname.startsWith('/dev/frame'), { timeout: 60000 });
  await page.waitForTimeout(1000);
  await page.evaluate(
    async ([name, wanted]) => {
      const db = await new Promise((done, fail) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => done(open.result);
        open.onerror = () => fail(open.error);
      });
      const store = db.transaction('recipes', 'readwrite').objectStore('recipes');
      const all = await new Promise((done) => (store.getAll().onsuccess = (event) => done(event.target.result)));
      const live = all.filter((recipe) => !recipe.deletedAt);
      for (let index = 0; index < wanted || index < live.length; index += 1) {
        if (index >= wanted) store.delete(live[index].id);
        else if (index >= live.length) store.put({ ...live[index % live.length], id: crypto.randomUUID(), title: `${live[index % live.length].title} ${index}` });
      }
      await new Promise((done) => (store.transaction.oncomplete = done));
      db.close();
    },
    [`test-${profile}.recipebuddy`, count],
  );
  await page.close();
}

async function visit(context, base) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', network);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (args.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  let sent = 0;
  cdp.on('Network.loadingFinished', (event) => (sent += event.encodedDataLength));
  await page.addInitScript(() => {
    window.__load = { shown: 0, still: 0, blocked: 0 };
    new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries()) {
        window.__load.still = entry.startTime + entry.duration;
        window.__load.blocked += Math.max(0, entry.duration - 50);
      }
    }).observe({ type: 'longtask', buffered: true });
    // The first link of the page is the first recipe (the tabs are tabs, the add button a button)
    const look = () => {
      if (document.querySelector('[role="link"], a[href^="/recipe/"]')) requestAnimationFrame(() => (window.__load.shown = performance.now()));
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(`${base}/?testProfile=${profile}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__load?.shown > 0, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  if (args.profile) writeFileSync(String(args.profile), JSON.stringify((await cdp.send('Profiler.stop')).profile));
  const result = await page.evaluate(() => ({
    ...window.__load,
    painted: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
  }));
  await page.close();
  return { ...result, still: Math.max(result.still, result.shown), sent: sent / 1024 };
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const server = await serve();
const browser = await launch();
console.log('| Recipes | Visit | Shown | Still | Blocked | Sent |\n| --- | --- | --- | --- | --- | --- |');
try {
  for (const count of amounts) {
    const context = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'en-US' });
    await fill(context, server.base, count);
    for (const kind of ['first', 'later']) {
      const results = [];
      for (let run = 0; run < runs; run += 1) {
        if (kind === 'first') {
          const page = await context.newPage();
          const cdp = await context.newCDPSession(page);
          await cdp.send('Network.clearBrowserCache');
          await page.close();
        }
        results.push(await visit(context, server.base));
      }
      const of = (key) => Math.round(median(results.map((result) => result[key])));
      console.log(`| ${count} | ${kind} | ${of('shown')} ms | ${of('still')} ms | ${of('blocked')} ms | ${of('sent')} KB |`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
