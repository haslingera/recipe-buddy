// A missing ingredient on the recipe page: what it does, what can replace it, and what choosing it changes. The model
// is stood in for: /substitutes answers for the coconut milk of the recipe written here.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

const answer = {
  does: 'It makes the sauce **creamy**. Without it, the curry is thin.',
  place: 'the UK',
  substitutes: [
    { lines: ['250 ml double cream', '150 ml stock'], note: 'Creamy, but not sweet.', changes: [{ step: 1, words: 'coconut milk', use: 'stock', advice: 'Stir in the cream at the end.' }] },
    { lines: ['3 tbsp cashew butter'], water: '350 ml water', note: 'Creamy and nutty.', changes: [{ step: 1, words: 'coconut milk', use: 'cashew butter' }] },
  ],
  without: { needed: false, note: 'Use {350 ml} water.', changes: [{ step: 1, words: 'coconut milk', use: 'water', advice: 'Use {350 ml} water.' }] },
};

type Asked = { index: number; ingredients: string[]; country: string | null };

async function open(page: Page, reply: () => { status?: number; json: unknown } | 'offline' = () => ({ json: { answer } })) {
  const asked: Asked[] = [];
  await page.route('**/substitutes', async (route) => {
    const now = reply();
    if (now === 'offline') return route.abort();
    asked.push(route.request().postDataJSON() as Asked);
    await route.fulfill(now);
  });
  await writeRecipe(page, curry);
  return asked;
}

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click({ timeout: 10_000 });
const choice = (page: Page, name: RegExp) => page.getByRole('radio', { name });
/** Presses the sheet's button and waits until the sheet is gone. */
async function decide(page: Page, name: string) {
  await press(page, name);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
const ask = (page: Page) => page.getByText('Swap it out', { exact: true });

test('a missing ingredient is explained and swapped, and comes back', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  const asked = await open(page);
  await ask(page).click();
  await expect(page.getByText('What are you missing?')).toBeVisible();
  // It listens for Escape from the moment it is the dialog in front, a little after its words are there
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await ask(page).click();
  await press(page, '400 ml coconut milk');
  await expect(page.getByText('Without it, the curry is thin.')).toBeVisible();
  expect(asked[0].index).toBe(2);
  expect(asked[0].ingredients).toEqual(curry.ingredients);
  // Nothing to press before something is chosen; having none of them is the last choice
  await expect(page.getByRole('button', { name: 'Use this instead' })).toBeDisabled();
  await expect(page.getByRole('radio').last()).toHaveAccessibleName(/I have none of these/);
  await choice(page, /Double cream and stock/).click();
  await decide(page, 'Use this instead');

  await expect(page.getByRole('checkbox', { name: /250 ml double cream and 150 ml stock/ })).toBeVisible();
  await expect(page.getByText('instead of coconut milk')).toBeVisible();
  await expect(page.getByText('Stir in the cream at the end.')).toBeVisible();

  // Still there after a reload, and the second look asks nothing
  await page.reload();
  await expect(page.getByText('instead of coconut milk')).toBeVisible();
  await ask(page).click();
  await page.getByRole('dialog').getByRole('button', { name: /^250 ml double cream and 150 ml stock/ }).click({ timeout: 10_000 });
  await expect(choice(page, /Double cream and stock/)).toBeChecked();
  expect(asked).toHaveLength(1);
  await decide(page, 'I have it after all');
  await expect(page.getByRole('checkbox', { name: /400 ml coconut milk/ })).toBeVisible();
  await expect(page.getByText('Stir in the cream at the end.')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('having none of the substitutes, the step says what to do', async ({ page }) => {
  await open(page);
  await ask(page).click();
  await press(page, '400 ml coconut milk');
  await choice(page, /I have none of these/).click();
  await decide(page, 'Make it without');
  // It stays in the list, crossed out, with what to do; nothing to tick, but pressing it brings it back
  const out = page.getByRole('button', { name: '400 ml coconut milk, Left out. Use 350 ml water.', exact: true });
  await expect(out).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /coconut milk/ })).toHaveCount(0);
  await expect(page.getByText('Use 350 ml water.', { exact: true })).toBeVisible();
  await out.click();
  await decide(page, 'I have it after all');
  await expect(page.getByRole('checkbox', { name: /400 ml coconut milk/ })).toBeVisible();
});

test('with a mouse, an ingredient has a menu to swap it or put it on the grocery list', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 600, 'a phone has no hover');
  await open(page);
  const more = page.getByRole('button', { name: 'More for coconut milk' });
  await page.getByRole('checkbox', { name: /coconut milk/ }).hover();
  await more.click();
  // The card lies over the row: it ends where the ⋯ does
  const card = (await page.getByRole('menuitem', { name: 'Swap it out' }).boundingBox())!;
  const dots = (await more.boundingBox())!;
  expect(card.x + card.width).toBeLessThanOrEqual(dots.x + dots.width + 1);
  await page.getByRole('menuitem', { name: 'Add to grocery list' }).click();
  await expect(page.getByText('1 item added')).toBeVisible();
  await more.click();
  await page.getByRole('menuitem', { name: 'Swap it out' }).click();
  await expect(choice(page, /Cashew butter/)).toBeVisible();
});

test('on a computer the sheet stays where it is as its content changes', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 600, 'a sheet from the bottom on a phone');
  let answerNow = () => {};
  const held = new Promise<void>((done) => (answerNow = done));
  await page.route('**/substitutes', async (route) => {
    await held;
    await route.fulfill({ json: { answer } });
  });
  await writeRecipe(page, curry);
  await ask(page).click();
  await press(page, '400 ml coconut milk');
  const title = page.getByRole('dialog').getByText('Coconut milk', { exact: true });
  await expect(title).toBeVisible();
  await page.waitForTimeout(600);
  const top = async () => Math.round((await title.boundingBox())!.y);
  const before = await top();
  answerNow();
  await expect(choice(page, /Cashew butter/)).toBeVisible();
  await page.waitForTimeout(500);
  expect(await top()).toBe(before);
  // Everything is said before anything is chosen, and choosing moves nothing
  await expect(page.getByText(/Stir in the cream at the end/)).toBeVisible();
  const last = async () => Math.round((await choice(page, /I have none of these/).boundingBox())!.y);
  const lastBefore = await last();
  await choice(page, /Double cream and stock/).click();
  await page.waitForTimeout(500);
  expect(await top()).toBe(before);
  expect(await last()).toBe(lastBefore);
});

test('a dish that can’t do without it offers the grocery list', async ({ page }) => {
  await open(page, () => ({ json: { answer: { ...answer, substitutes: [], without: { needed: true, note: 'It is the dish.', changes: [] } } } }));
  await ask(page).click();
  await press(page, '400 ml coconut milk');
  await choice(page, /I don’t have it/).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add to grocery list' }).click();
  // Said once it is stored: leaving the page before would take it along
  await expect(page.getByText('1 item added')).toBeVisible();
  await page.goto('/groceries');
  await expect(page.getByText(/coconut milk/i).first()).toBeVisible();
});

test('without a connection the sheet says so, and trying again works', async ({ page }) => {
  let offline = true;
  await open(page, () => (offline ? 'offline' : { json: { answer } }));
  await ask(page).click();
  await press(page, '400 ml coconut milk');
  await expect(page.getByText(/There’s no connection right now/)).toBeVisible();
  offline = false;
  await press(page, 'Try again');
  await expect(choice(page, /Cashew butter/)).toBeVisible();
});
