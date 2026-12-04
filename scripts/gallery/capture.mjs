// Takes screenshots of every page at every viewport width from an exported web build and writes a contact sheet.
//
//   npm run screenshots                    local run into .screenshots-local (not committed)
//   node scripts/gallery/capture.mjs --out screenshots [--only list,detail]   what CI does
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright';

import { photos, recipes } from './fixtures.mjs';
import { renderGallery } from './gallery.mjs';
import { pages, viewports } from './pages.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const distDir = resolve(option('dist', 'dist'));
const outDir = resolve(option('out', '.screenshots-local'));
const photosDir = resolve('assets/samples');
const only = option('only', '')?.split(',').filter(Boolean);
// Very tall pages are cut here so a screenshot stays a reasonable size.
const MAX_HEIGHT = 12000;

// The web build renders its pages on the server (`web.output: "server"`, for the link import's API routes), so the
// exported build runs in `expo serve`. Requests go through a small server of our own that adds the fixtures' photos.
async function startExpoServe() {
  const port = 8000 + Math.floor(Math.random() * 1000);
  const child = spawn('npx', ['expo', 'serve', distDir, '--port', String(port)], { stdio: 'ignore' });
  for (let tries = 0; tries < 120; tries++) {
    try {
      await fetch(`http://127.0.0.1:${port}/`);
      return { child, port };
    } catch {
      await new Promise((done) => setTimeout(done, 500));
    }
  }
  child.kill();
  throw new Error('expo serve did not start');
}

function serve(appPort) {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    // The cover photos of the fixtures
    if (path.startsWith('/__photos/')) {
      response.writeHead(200, { 'content-type': 'image/jpeg' });
      createReadStream(join(photosDir, path.slice('/__photos/'.length))).pipe(response);
      return;
    }
    const upstream = httpRequest(
      { host: '127.0.0.1', port: appPort, path: request.url, method: request.method, headers: request.headers },
      (answer) => {
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(response);
      },
    );
    upstream.on('error', () => response.writeHead(502).end());
    request.pipe(upstream);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

// IndexedDB with the layout `src/db/index.web.tsx` expects (Dexie version 4 is IndexedDB version 40): the recipes with
// their sync bookkeeping, and the cover photos as image files.
async function seed({ records, images }) {
  const blobs = await Promise.all(images.map(async ({ id, url }) => ({ id, blob: await (await fetch(url)).blob() })));
  await new Promise((done, fail) => {
    const open = indexedDB.open('recipebuddy', 40);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore('recipes', { keyPath: 'id' });
      store.createIndex('updatedAt', 'updatedAt');
      store.createIndex('changed', 'changed');
      open.result.createObjectStore('images', { keyPath: 'id' });
    };
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction(['recipes', 'images'], 'readwrite');
      records.forEach((record) =>
        transaction.objectStore('recipes').put({ ...record, collectionId: null, deletedAt: null, changed: 1, onAccount: 0 }),
      );
      blobs.forEach((record) => transaction.objectStore('images').put(record));
      transaction.oncomplete = () => (open.result.close(), done());
      transaction.onerror = () => fail(transaction.error);
    };
  });
}

// Scrolling happens inside the page, so a full-page screenshot would not see the rest. Find how much the scrollable
// areas hide and make the window that tall instead.
const hiddenHeight = () => {
  let hidden = 0;
  for (const element of document.querySelectorAll('*')) {
    const { overflowY } = getComputedStyle(element);
    if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) {
      hidden = Math.max(hidden, element.scrollHeight - element.clientHeight);
    }
  }
  return hidden;
};

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

const expoServe = await startExpoServe();
const server = await serve(expoServe.port);
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
if (!only?.length) await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const shots = [];
const wanted = (page) => !only?.length || only.includes(page.name);

for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    locale: 'en-US',
    reducedMotion: 'reduce',
    hasTouch: viewport.width < 900,
    isMobile: viewport.width < 900,
  });
  await context.addInitScript(() => localStorage.setItem('languagePreference', 'en'));
  const page = await context.newPage();
  page.on('pageerror', (error) => console.warn(`  [${viewport.name}] page error: ${error.message}`));

  let isSeeded = false;
  for (const entry of pages.filter(wanted)) {
    if (entry.seeded && !isSeeded) {
      await page.goto(baseUrl);
      await page.evaluate(seed, {
        records: recipes,
        images: photos.map(({ id, file }) => ({ id, url: `${baseUrl}/__photos/${file}` })),
      });
      isSeeded = true;
    }
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(baseUrl + entry.path);
    await settle(page);
    for (const target of entry.click ?? []) {
      if (typeof target === 'object') {
        await page.getByRole('switch', { name: target.switch }).click();
      } else {
        // The wide button carries a key hint after its label, so the name only has to start with it; where several
        // controls have the name (one per step), the first is pressed
        await page.getByRole('button', { name: new RegExp(`^${target}`) }).first().click();
      }
      await settle(page);
    }
    const height = Math.min(viewport.height + (await page.evaluate(hiddenHeight)), MAX_HEIGHT);
    if (height !== viewport.height) {
      await page.setViewportSize({ width: viewport.width, height });
      await settle(page);
    }
    const file = `${entry.name}.${viewport.name}.png`;
    await page.screenshot({ path: join(outDir, file), animations: 'disabled' });
    shots.push({ page: entry.name, viewport: viewport.name, file });
    console.log(`${file} (${viewport.width}x${height})`);
  }
  await context.close();
}

await browser.close();
server.close();
expoServe.child.kill();
await writeFile(join(outDir, 'README.md'), renderGallery({ pages: pages.filter(wanted), viewports, shots }));
console.log(`\n${shots.length} screenshots and README.md in ${outDir}`);
