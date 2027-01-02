// The browser extension itself (docs/features/browser-extension.md): built from the running app, loaded in Chromium,
// its popup shown for a page with a recipe and one without, a recipe saved behind the page, and one opened in the form. Playwright can't
// press a toolbar icon, which is what lets the extension read the page: so the test's copy is allowed to read the
// made-up site from the start, and the popup is opened in a tab and told which tab is in front. JavaScript, as the
// project has no types for Node.
/* global chrome */
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { chromium, expect, test } from '@playwright/test';

const site = 'https://recipes.example.com';
const recipe = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Members-only shakshuka',
  prepTime: 'PT10M',
  cookTime: 'PT1H25M',
  recipeIngredient: ['4 eggs', '400 g tomatoes'],
  recipeInstructions: [{ '@type': 'HowToStep', text: 'Simmer the tomatoes.' }, { '@type': 'HowToStep', text: 'Crack in the eggs.' }],
  review: [{ '@type': 'Review', reviewBody: 'A long review' }],
};
const pages = {
  '/shakshuka': `<script type="application/ld+json">${JSON.stringify(recipe)}</script><h1>Shakshuka</h1><form><input value="typed in"></form>`,
  '/about': '<h1>About us</h1><p>We cook.</p>',
  // Recipes in a list, each only a name: an overview, not a recipe
  '/soups': `<script type="application/ld+json">${JSON.stringify({ '@type': 'ItemList', itemListElement: [{ '@type': 'Recipe', name: 'Leek soup' }] })}</script><h1>Soups</h1>`,
  // Its recipe data comes with JavaScript, after the page has loaded
  '/late': `<h1>Late</h1><script>addEventListener('load', () => setTimeout(() => { const data = document.createElement('script'); data.type = 'application/ld+json'; data.textContent = ${JSON.stringify(JSON.stringify(recipe))}; document.head.append(data); }, 700));</script>`,
  // The whole page in one form, and an editor somebody typed into
  '/form': '<form><p>Fry the leeks.</p><input value="typed in a field"><div contenteditable>typed in an editor</div></form>',
  // More recipe data than the app takes: the recipe comes first and has to stay. Its first sharing tag is no address
  '/heavy': `<meta property="og:image:width" content="1200"><meta property="og:image" content="/dish.svg"><script type="application/ld+json">${JSON.stringify({ ...recipe, description: 'a'.repeat(120_000) })}</script><script type="application/ld+json">${JSON.stringify({ '@type': 'ItemList', name: 'Recipe '.repeat(15_000) })}</script>`,
};

// One extension, built once, for all the tests here
test.describe.configure({ mode: 'default' });
let context;
let popupUrl;

test.beforeAll(async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'computer', 'Browsers on phones take no extensions');
  test.setTimeout(180_000);
  const folder = mkdtempSync(join(tmpdir(), 'recipe-buddy-extension-'));
  const base = baseURL;
  await promisify(execFile)('node', ['--no-warnings', 'scripts/extension/build.mjs', '--base', base, '--app', base, '--out', folder]);
  const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
  expect(manifest.permissions).toEqual(['activeTab', 'scripting', 'contextMenus', 'storage', 'alarms']);
  expect(manifest.host_permissions).toBeUndefined();
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify({ ...manifest, host_permissions: [`${site}/*`] }));

  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    locale: 'en-US',
    args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`, '--lang=en-US'],
  });
  await context.route(`${site}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/dish.svg') return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>' });
    const body = pages[pathname];
    return body ? route.fulfill({ contentType: 'text/html; charset=utf-8', body }) : route.fulfill({ status: 404, body: '' });
  });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  popupUrl = `chrome-extension://${new URL(worker.url()).host}/popup.html`;
});

test.afterAll(async () => {
  await context?.close();
});

async function openPopup(path) {
  const page = await context.newPage();
  await page.goto(site + path);
  const popup = await context.newPage();
  await popup.addInitScript((url) => {
    const tabs = globalThis.chrome?.tabs;
    if (!tabs) return;
    const query = tabs.query.bind(tabs);
    tabs.query = async () => (await query({})).filter((tab) => tab.url === url).slice(-1);
  }, site + path);
  await popup.setViewportSize({ width: 336, height: 600 });
  await popup.goto(popupUrl);
  return popup;
}

test('a page with a recipe: the popup shows it, and editing opens it in the review form', async () => {
  const popup = await openPopup('/shakshuka');
  await expect(popup.getByTestId('popup:title')).toHaveText('Members-only shakshuka');
  await expect(popup.getByText('recipes.example.com')).toBeVisible();
  // The page has no picture: there is no room for one
  await expect(popup.getByTestId('popup:photo')).toHaveCount(0);
  await expect(popup.getByRole('button', { name: 'Yes, please.' })).toBeVisible();

  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Edit before saving' }).click();
  const app = await opened;
  await expect(app).toHaveURL(/\/recipe\/new\?from=import$/, { timeout: 30_000 });
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Members-only shakshuka');
  await expect(app.getByText('Crack in the eggs.').first()).toBeVisible();
});

const recipePages = () => context.pages().filter((page) => page.url().includes('/extension-save'));
const badge = () => context.serviceWorkers()[0].evaluate(() => chrome.action.getBadgeText({}));

test('Save keeps the recipe behind the page, and the list says it is not checked until it is opened', async ({ baseURL }) => {
  const popup = await openPopup('/shakshuka');
  await popup.getByRole('button', { name: 'Save to RecipeBuddy' }).click();
  await expect(popup.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  // The spinner turns: its keyframes came along with its styles
  expect(await popup.evaluate(() => document.getAnimations().some((animation) => animation.playState === 'running' && animation.effect.target.closest('[role="progressbar"]')))).toBe(true);
  await expect(popup.getByTestId('popup:title')).toHaveText('Members-only shakshuka');
  // Nobody is signed in here
  await expect(popup.getByTestId('popup:outcome').getByText('Saved in this browser.')).toBeVisible({ timeout: 40_000 });
  await expect(popup.getByRole('button', { name: 'Sign in.' })).toBeVisible();
  // The tab that did it is gone
  await expect.poll(() => recipePages().length).toBe(0);
  expect(await badge()).toBe('');

  // Opened again on the same page, it still says so; once the page is loaded again, it can be saved again
  await popup.reload();
  await expect(popup.getByTestId('popup:outcome').getByText('Saved in this browser.')).toBeVisible();
  const source = context.pages().findLast((page) => page.url() === `${site}/shakshuka`);
  await source.reload();
  await popup.reload();
  await expect(popup.getByRole('button', { name: 'Save to RecipeBuddy' })).toBeVisible();

  const app = await context.newPage();
  await app.goto(baseURL);
  await expect(app.getByText('Not checked yet')).toBeVisible({ timeout: 30_000 });
  await app.getByText('Members-only shakshuka').first().click();
  await expect(app.getByText('Crack in the eggs.').first()).toBeVisible();
  await app.goto(baseURL);
  await expect(app.getByText('Members-only shakshuka').first()).toBeVisible();
  await expect(app.getByText('Not checked yet')).toHaveCount(0);
});

test('a save that fails after the popup was closed: the icon says so, and the popup offers to try again', async () => {
  await context.route('**/import', (route) => route.fulfill({ status: 500, json: { error: 'unavailable' } }));
  const popup = await openPopup('/heavy');
  await popup.getByRole('button', { name: 'Save to RecipeBuddy' }).click();
  await expect(popup.getByRole('button', { name: 'Saving…' })).toBeVisible();
  await popup.close();
  await expect.poll(badge, { timeout: 40_000 }).toBe('!');
  await expect.poll(() => recipePages().length).toBe(0);

  // Whatever page is in front by then
  const again = await openPopup('/about');
  await expect(again.getByTestId('popup:outcome').getByText('Couldn’t save this recipe.')).toBeVisible();
  await expect(again.getByTestId('popup:title')).toHaveText('Members-only shakshuka');
  await expect.poll(badge).toBe('');

  // The day's limit: nothing to press but writing it down
  await context.unroute('**/import');
  await context.route('**/import', (route) => route.fulfill({ status: 429, json: { error: 'limit' } }));
  await again.getByRole('button', { name: 'Try again' }).click();
  await expect(again.getByRole('button', { name: 'type it in.' })).toBeVisible({ timeout: 40_000 });
  await expect(again.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await context.unroute('**/import');

  // Seen, so the popup is about the page in front again
  await again.reload();
  await expect(again.getByText('No recipe spotted here').first()).toBeVisible();
});

test("the tab that saves stays open for someone who went on in it, and a reload halfway ends the save", async () => {
  let release;
  const held = new Promise((done) => (release = done));
  await context.route('**/import', async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  const saving = async () => {
    const opened = context.waitForEvent('page', (page) => !page.url().startsWith('chrome-extension'));
    const popup = context.pages().at(-1);
    await popup.getByRole('button', { name: 'Save to RecipeBuddy' }).click();
    const app = await opened;
    await expect(app.getByText('This tab closes by itself')).toBeVisible({ timeout: 30_000 });
    return { popup, app };
  };

  await openPopup('/shakshuka');
  const first = await saving();
  // Its import is waiting, so the page has asked for its job
  await first.app.waitForTimeout(500);
  await first.app.reload();
  await expect(first.popup.getByTestId('popup:outcome').getByText('Couldn’t save this recipe.')).toBeVisible();
  await expect.poll(() => new URL(first.app.url()).pathname).toBe('/');
  expect(first.app.isClosed()).toBe(false);

  await openPopup('/heavy');
  const second = await saving();
  await second.app.getByRole('link', { name: /recipes/i }).or(second.app.getByRole('button', { name: /recipes/i })).first().click();
  await expect.poll(() => new URL(second.app.url()).pathname).toBe('/');
  release();
  await expect(second.popup.getByTestId('popup:outcome').getByText('Saved in this browser.')).toBeVisible({ timeout: 40_000 });
  await second.app.waitForTimeout(500);
  expect(second.app.isClosed()).toBe(false);
  await context.unroute('**/import');
});

test('the saving tab closes too when the recipe page was left before its upload was done', async () => {
  const worker = context.serviceWorkers()[0];
  // Stands in for a signed-in save: saved, and still uploading
  const forgotten = await worker.evaluate(async () => {
    const [from, tab] = await Promise.all([chrome.tabs.create({ url: 'about:blank', active: false }), chrome.tabs.create({ url: 'about:blank', active: false })]);
    await chrome.storage.session.set({ 'job:test': { id: 'test', from: from.id, tab: tab.id, given: true, page: { url: 'https://x.example/', html: '' }, shown: { title: 'x', site: 'x', photo: null }, state: 'saved' } });
    await chrome.tabs.remove(from.id);
    await new Promise((done) => setTimeout(done, 500));
    const after = (await chrome.storage.session.get('job:test'))['job:test'];
    await chrome.tabs.remove(tab.id);
    await new Promise((done) => setTimeout(done, 500));
    return { after: after?.left, end: (await chrome.storage.session.get('job:test'))['job:test'] ?? null };
  });
  expect(forgotten).toEqual({ after: true, end: null });
});

test('without a connection it says so at once', async () => {
  const popup = await openPopup('/shakshuka');
  await popup.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }));
  await popup.getByRole('button', { name: 'Save to RecipeBuddy' }).click();
  await expect(popup.getByTestId('popup:outcome').getByText('You seem to be offline.')).toBeVisible();
  await popup.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true }));
  // With the keyboard, which is then on what comes next
  await popup.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(popup.getByTestId('popup:outcome').getByText('Saved in this browser.')).toBeVisible({ timeout: 40_000 });
  await expect(popup.getByRole('button', { name: 'Sign in.' })).toBeFocused();
});

test('a link to the saving page that the extension knows nothing of saves nothing', async ({ baseURL }) => {
  const requests = [];
  const app = await context.newPage();
  app.on('request', (request) => request.url().endsWith('/import') && requests.push(request.url()));
  await app.goto(`${baseURL}/extension-save#extension-job=${new URL(popupUrl).host}.${crypto.randomUUID()}`);
  await expect.poll(() => new URL(app.url()).pathname, { timeout: 30_000 }).toBe('/');
  expect(requests).toEqual([]);
});

test('a page without recipe data can still be read', async () => {
  const popup = await openPopup('/about');
  await expect(popup.getByText('No recipe spotted here').first()).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Take a closer look' })).toBeVisible();
});

test('what is read: a page inside a form, nothing typed, and the recipe of a heavy page', async () => {
  const read = async (path) => {
    const popup = await openPopup(path);
    await expect(popup.getByRole('button', { name: 'Yes, please.' })).toBeVisible();
    return popup.evaluate(async () => {
      // By a name the linter doesn't look for: it is in the built extension
      const reader = '/extension/src/readPage.js';
      const { readPage } = await import(reader);
      const [tab] = await globalThis.chrome.tabs.query({});
      const [{ result }] = await globalThis.chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
      return result.html;
    });
  };
  const form = await read('/form');
  expect(form).toContain('Fry the leeks.');
  expect(form).not.toContain('typed in');
  const popup = await openPopup('/heavy');
  await expect(popup.getByTestId('popup:title')).toHaveText('Members-only shakshuka');
  await expect(popup.getByTestId('popup:photo').locator('img')).toHaveAttribute('src', `${site}/dish.svg`);
});

test('turned on while the page is still read: the offer goes and stays away', async () => {
  const page = await context.newPage();
  await page.goto(`${site}/shakshuka`);
  const popup = await context.newPage();
  await popup.addInitScript((url) => {
    const { tabs, permissions } = globalThis.chrome ?? {};
    if (!tabs) return;
    const query = tabs.query.bind(tabs);
    tabs.query = async () => {
      await new Promise((done) => (globalThis.finishReading = done));
      return (await query({})).filter((tab) => tab.url === url).slice(-1);
    };
    // Stands in for Chrome's own dialog
    permissions.request = async () => true;
  }, `${site}/shakshuka`);
  await popup.goto(popupUrl);
  await expect(popup.getByRole('button', { name: 'Having a look' })).toBeDisabled();
  await popup.getByRole('button', { name: 'Yes, please.' }).press('Enter');
  await expect(popup.getByTestId('popup:offer')).toHaveCount(0);
  await popup.evaluate(() => globalThis.finishReading());
  await expect(popup.getByText('Members-only shakshuka').first()).toBeVisible();
  await expect(popup.getByTestId('popup:offer')).toHaveCount(0);
});

test("Chrome's no leaves the offer where it was", async () => {
  const popup = await openPopup('/shakshuka');
  await popup.evaluate(() => (globalThis.chrome.permissions.request = async () => false));
  await popup.getByRole('button', { name: 'Yes, please.' }).click();
  await popup.waitForTimeout(400);
  await expect(popup.getByRole('button', { name: 'Yes, please.' })).toBeVisible();
});

test('while pages are marked, the hat fills only on one with a recipe, and the popup offers it no more', async () => {
  // The test's copy may read the made-up site, which stands in for the permission the switch asks for
  const worker = context.serviceWorkers()[0];
  await worker.evaluate(() => {
    globalThis.icons = [];
    chrome.permissions.contains = async () => true;
    // Chrome still sets it, so a picture it can't find fails here too
    const setIcon = chrome.action.setIcon.bind(chrome.action);
    chrome.action.setIcon = async (options) => {
      await setIcon(options);
      globalThis.icons.push(options.path[16]);
    };
  });
  const page = await context.newPage();
  await page.goto(`${site}/about`);
  await expect.poll(() => worker.evaluate(() => globalThis.icons.at(-1))).toBe('/icons/icon-outline-16.png');
  await page.goto(`${site}/shakshuka`);
  await expect.poll(() => worker.evaluate(() => globalThis.icons.at(-1))).toBe('/icons/icon-16.png');
  await page.goto(`${site}/soups`);
  await expect.poll(() => worker.evaluate(() => globalThis.icons.at(-1))).toBe('/icons/icon-outline-16.png');
  await page.goto(`${site}/late`);
  await expect.poll(() => worker.evaluate(() => globalThis.icons.at(-1))).toBe('/icons/icon-16.png');
  const popup = await context.newPage();
  await popup.addInitScript(() => {
    if (globalThis.chrome?.permissions) globalThis.chrome.permissions.contains = async () => true;
  });
  await popup.goto(popupUrl);
  await expect(popup.locator('#root')).toHaveAttribute('data-state', /./);
  await expect(popup.getByTestId('popup:offer')).toHaveCount(0);
});
