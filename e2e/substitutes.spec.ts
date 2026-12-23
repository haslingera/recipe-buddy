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

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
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
  await expect(page.getByRole('checkbox', { name: /coconut milk/ })).toHaveCount(0);
  await page.getByText('Never mind', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /coconut milk/ })).toBeVisible();

  await ask(page).click();
  await press(page, '400 ml coconut milk');
  await expect(page.getByText('Without it, the curry is thin.')).toBeVisible();
  expect(asked[0].index).toBe(2);
  expect(asked[0].ingredients).toEqual(curry.ingredients);
  // Nothing to press before something is chosen; having none of them is the last choice
  await expect(page.getByRole('button', { name: 'Use this instead' })).toHaveCount(0);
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
  await press(page, '250 ml double cream and 150 ml stock, instead of coconut milk');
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
  await expect(page.getByText('No coconut milk')).toBeVisible();
  await expect(page.getByText('Step 2 says what to do')).toBeVisible();
  await expect(page.getByText('Use 350 ml water.')).toBeVisible();
});

test('a dish that can’t do without it offers the grocery list', async ({ page }) => {
  await open(page, () => ({ json: { answer: { ...answer, substitutes: [], without: { needed: true, note: 'It is the dish.', changes: [] } } } }));
  await ask(page).click();
  await press(page, '400 ml coconut milk');
  await choice(page, /I don’t have it/).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add to grocery list' }).click();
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
