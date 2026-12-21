import { expect, test, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/** Holds a row by its handle and moves it `by` pixels down (up when negative) in small steps, the way a hand does. */
async function drag(page: Page, handle: Locator, by: number) {
  await handle.scrollIntoViewIfNeeded();
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const steps = 12;
  for (let step = 1; step <= steps; step += 1) await page.mouse.move(x, y + (by * step) / steps);
  await page.mouse.up();
}

const valuesOf = (fields: Locator) => fields.evaluateAll((elements) => elements.map((element) => (element as HTMLTextAreaElement).value));

test('steps and ingredients are reordered by dragging, also while a step links its ingredients', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  for (const line of ['flour', 'sugar', 'eggs']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  await page.getByRole('button', { name: 'Add step' }).click();
  for (const [index, text] of ['Sift the flour', 'Beat the eggs', 'Fold in the sugar'].entries()) {
    await page.keyboard.type(text);
    if (index < 2) await page.keyboard.press('Enter');
  }
  const steps = page.getByRole('textbox', { name: /^Step \d$/ });
  await expect(page.getByText('Uses eggs')).toBeVisible();

  // Typed into, then dragged at once: the step's ingredients line changes while the row is held
  await steps.nth(0).focus();
  await page.keyboard.press('End');
  await page.keyboard.type(' and the sugar');
  // Held just past the middle of the last step, it lands after it: where the finger is, not where the rows were when it
  // was grabbed (the focused step's hint closes as it is held)
  const first = (await steps.nth(0).boundingBox())!;
  const third = (await steps.nth(2).boundingBox())!;
  await drag(page, page.getByRole('button', { name: 'Move Step 1', exact: true }), third.y + third.height / 2 - (first.y + first.height / 2) + 12);
  await expect.poll(() => valuesOf(steps)).toEqual(['Beat the eggs', 'Fold in the sugar', 'Sift the flour and the sugar']);

  // The last ingredient to the top
  const ingredients = page.getByRole('textbox', { name: 'Ingredient' });
  const top = await ingredients.nth(0).boundingBox();
  const last = await ingredients.nth(2).boundingBox();
  await drag(page, page.getByRole('button', { name: 'Move eggs', exact: true }), top!.y - last!.y - 10);
  await expect.poll(() => valuesOf(ingredients)).toEqual(['eggs', 'flour', 'sugar']);
  expect(errors).toEqual([]);
});

test('a group is dragged with its ingredients, also when leaving the line being typed in takes it away', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  // A line ending in a colon starts a group; the last Enter leaves an empty line waiting, which goes once it is left
  for (const line of ['Dough:', 'flour', 'water', 'Glaze:', 'sugar']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  const fields = page.getByRole('textbox', { name: /^(Group title|Ingredient)/ });
  await expect.poll(() => valuesOf(fields)).toEqual(['Dough', 'flour', 'water', 'Glaze', 'sugar', '']);

  const dough = (await page.getByRole('textbox', { name: 'Group title' }).nth(0).boundingBox())!;
  const glaze = (await page.getByRole('textbox', { name: 'Group title' }).nth(1).boundingBox())!;
  await drag(page, page.getByRole('button', { name: 'Move Glaze', exact: true }), dough.y - glaze.y - 10);
  await expect.poll(() => valuesOf(fields)).toEqual(['Glaze', 'sugar', 'Dough', 'flour', 'water']);
  expect(errors).toEqual([]);
});

test('dragging the first ingredient out of a group keeps its title in place, and the cursor stays grabbing', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  for (const line of ['salt', 'Glaze:', 'sugar', 'lemon']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Enter');
  const fields = page.getByRole('textbox', { name: /^(Group title|Ingredient)/ });
  await expect.poll(() => valuesOf(fields)).toEqual(['salt', 'Glaze', 'sugar', 'lemon']);
  // Marked, to see that the same title field is still there afterwards rather than a new one in its place
  await page.getByRole('textbox', { name: 'Group title' }).evaluate((element) => element.setAttribute('data-was-here', 'yes'));

  const handle = page.getByRole('button', { name: 'Move sugar', exact: true });
  const box = (await handle.boundingBox())!;
  const salt = (await fields.nth(0).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let step = 1; step <= 12; step += 1) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + ((salt.y + salt.height / 2 - box.y) * step) / 12);
  // Over another field on the way, the cursor is still the grabbing hand
  const cursor = await page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, [salt.x + 20, salt.y + salt.height / 2]);
  expect(cursor).toBe('grabbing');
  await page.mouse.up();

  await expect.poll(() => valuesOf(fields)).toEqual(['sugar', 'salt', 'Glaze', 'lemon']);
  await expect(page.getByRole('textbox', { name: 'Group title' })).toHaveAttribute('data-was-here', 'yes');
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('grabbing');
  expect(errors).toEqual([]);
});
