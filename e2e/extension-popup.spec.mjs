// The browser extension itself (docs/features/browser-extension.md): built from the running app, loaded in Chromium,
// its popup shown for a page with a recipe and one without, and Save opening the app with the recipe. Playwright can't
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
  expect(manifest.permissions).toEqual(['activeTab', 'scripting']);
  expect(manifest.host_permissions).toBeUndefined();
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify({ ...manifest, host_permissions: [`${site}/*`] }));

  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    locale: 'en-US',
    args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`, '--lang=en-US'],
  });
  await context.route(`${site}/**`, (route) => {
    const body = pages[new URL(route.request().url()).pathname];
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
    tabs.query = async () => (await query({})).filter((tab) => tab.url === url);
  }, site + path);
  await popup.setViewportSize({ width: 336, height: 600 });
  await popup.goto(popupUrl);
  return popup;
}

test('a page with a recipe: the popup shows it, and Save opens it in the review form', async () => {
  const popup = await openPopup('/shakshuka');
  await expect(popup.getByText('Members-only shakshuka')).toBeVisible();
  await expect(popup.getByText('recipes.example.com')).toBeVisible();
  await expect(popup.getByTestId('popup:facts')).toHaveText('10 min prep, 1 h 25 min cooking');
  // The page has no picture: the card has no room for one
  await expect(popup.getByTestId('popup:photo')).toHaveCount(0);
  await expect(popup.getByRole('switch', { name: 'Mark pages with a recipe' })).toHaveAttribute('aria-checked', 'false');

  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Save to RecipeBuddy' }).click();
  const app = await opened;
  await expect(app).toHaveURL(/\/recipe\/new\?from=import$/, { timeout: 30_000 });
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Members-only shakshuka');
  await expect(app.getByText('Crack in the eggs.').first()).toBeVisible();
});

test('a page without recipe data can still be read', async () => {
  const popup = await openPopup('/about');
  await expect(popup.getByText('No recipe card on this page')).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Read this page' })).toBeVisible();
});

test('while pages are marked, the hat fills only on one with a recipe', async () => {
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
});
