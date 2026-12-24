// Sync and sharing between two people, on a deployed preview with test login (see playwright.shared.config.ts and
// docs/how-to-test.md). Each run makes two throwaway test users of its own (`ci-<run>-a@recipe-buddy.test` and `-b`),
// each in a browser of their own, so runs of different pull requests never meet; they are deleted at the end.
import { expect, test, type Browser, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from '../helpers';

const run = `${process.env.GITHUB_RUN_ID ?? Date.now().toString(36)}-${process.env.GITHUB_RUN_ATTEMPT ?? '1'}`;
// Test login takes 1 to 24 lower case letters, digits and hyphens
const people = { a: `ci-${run}-a`.slice(-24), b: `ci-${run}-b`.slice(-24) };
// Sync passes a change on 1.5s after it is made, and the other device hears of it at once (a broadcast ping)
const synced = { timeout: 30_000 };

// Test login's key (TEST_LOGIN_KEY of the EAS preview environment); in CI the repository secret of the same name
const key = process.env.E2E_TEST_LOGIN_KEY ?? '';

/** A device of its own, signed in as the test user `name` (test login signs the tab in by itself). */
async function device(browser: Browser, name: string) {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  // As if entered in the screen atlas (setTestLoginKey in src/lib/testProfile.web.ts)
  await context.addInitScript((value) => window.localStorage.setItem('recipebuddy.testLoginKey', value), key);
  // The model isn't part of this: asking the real one on every preview used up its quota for everyone
  for (const path of ['**/translate', '**/nutrition']) await context.route(path, (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
  const page = await context.newPage();
  const errors = collectErrors(page);
  await page.goto(`/settings?testProfile=${name}`);
  await expect(page.getByText(`${name}@recipe-buddy.test`)).toBeVisible({ timeout: 60_000 });
  return { page, errors };
}

async function remove(page: Page, name: string) {
  await page.request.post('/test-login', { data: { name, remove: true }, headers: { 'x-test-login-key': key } }).catch(() => undefined);
}

test('two people share their recipes and grocery list, and see each other’s changes', async ({ browser }) => {
  test.setTimeout(240_000);
  const a = await device(browser, people.a);
  const b = await device(browser, people.b);
  try {
    // A invites B with the link (copied, as on a computer) and B joins
    await a.page.goto('/sharing');
    await a.page.getByRole('button', { name: 'Copy invite link' }).click();
    // Without a name yet (test login sets it a moment after signing in) the invite sheet asks for one first
    const nameField = a.page.getByRole('textbox', { name: 'Your name' });
    await expect(a.page.getByText('Link copied').first().or(nameField)).toBeVisible();
    if (await nameField.isVisible()) {
      await nameField.fill('Ann');
      await a.page.getByRole('button', { name: 'Copy invite link' }).last().click();
      await expect(a.page.getByText('Link copied').first()).toBeVisible();
    }
    // The copied text is the invitation with the link at its end
    const copied = await a.page.evaluate(() => navigator.clipboard.readText());
    const link = copied.match(/https?:\/\/\S+\/invite\/[A-Za-z0-9_-]+/)?.[0];
    expect(link, copied).toBeTruthy();
    await b.page.goto(new URL(link!).pathname);
    await b.page.getByRole('button', { name: 'Join' }).click();
    await expect(b.page.getByRole('button', { name: 'Join' })).toHaveCount(0, synced);

    // A recipe A writes shows up for B
    await writeRecipe(a.page);
    await b.page.goto('/');
    await expect(b.page.getByText('Butter bean curry')).toBeVisible(synced);

    // B renames it, and A sees the new title
    await b.page.getByText('Butter bean curry').click();
    await b.page.getByRole('button', { name: 'More actions' }).click();
    await b.page.getByRole('menuitem', { name: 'Edit' }).click();
    await b.page.getByRole('textbox', { name: 'Title' }).fill('Bean curry for two');
    await b.page.getByRole('button', { name: 'Save changes' }).click();
    await expect(b.page.getByRole('heading', { name: 'Bean curry for two', level: 1 })).toBeVisible();
    await a.page.goto('/');
    await expect(a.page.getByText('Bean curry for two')).toBeVisible(synced);

    // B puts its ingredients on the shared grocery list; A sees them and ticks one off; B sees the tick
    await b.page.getByRole('button', { name: 'Add to grocery list' }).click();
    await b.page.getByRole('button', { name: 'Add 3 items' }).click();
    await expect(b.page.getByText('3 items added')).toBeVisible();
    await a.page.goto('/groceries');
    await expect(a.page.getByRole('checkbox', { name: '400 ml coconut milk' })).toBeVisible(synced);
    await a.page.getByRole('checkbox', { name: '400 ml coconut milk' }).click();
    // Crossed off, it stays in its place on A's list until A leaves the list
    await expect(a.page.getByRole('checkbox', { name: '400 ml coconut milk' })).toBeChecked();
    await b.page.goto('/groceries');
    await expect(b.page.getByRole('button', { name: 'Recently ticked off' })).toBeVisible(synced);
    await expect(b.page.getByRole('checkbox', { name: '2 tbsp olive oil' })).toBeVisible();

    expect(a.errors).toEqual([]);
    expect(b.errors).toEqual([]);
  } catch (error) {
    // What each person's page showed, in the job's log (its artifacts may not be at hand)
    for (const [who, { page }] of Object.entries({ a, b })) {
      console.log(`--- ${who} at ${page.url()}:\n${(await page.locator('body').innerText().catch(() => '')).slice(0, 3000)}`);
    }
    throw error;
  } finally {
    await remove(a.page, people.a);
    await remove(b.page, people.b);
  }
});
