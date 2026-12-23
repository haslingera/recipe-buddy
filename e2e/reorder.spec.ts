import { expect, test, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/**
 * Brings the handle to the middle of the window and waits until it stands still: the page's title shrinks into its bar
 * as the page scrolls, which moves everything for a moment, and a press then would land on the next row's handle.
 */
async function steadyBox(page: Page, handle: Locator) {
  // Again at every look: while rooms are still opening the page may be too short to scroll that far yet, which left a
  // handle under the window's bottom edge
  const center = () => handle.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await center();
  // Still for three looks in a row (150ms): one slow frame in the middle of a room opening isn't standing still
  let box = (await handle.boundingBox())!;
  for (let tries = 0, still = 0; tries < 60 && still < 3; tries += 1) {
    await page.waitForTimeout(50);
    await center();
    const now = (await handle.boundingBox())!;
    still = now.y === box.y && now.x === box.x ? still + 1 : 0;
    box = now;
  }
  // The press lands on this handle, not on what is over it or next to it
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  expect(await handle.evaluate((element, [left, top]) => element.contains(document.elementFromPoint(left, top)), [x, y])).toBe(true);
  return box;
}

/**
 * Holds a row by its handle and moves it `by` pixels down (up when negative) in small steps with a beat between them,
 * the way a hand does, then lets go. The handle is brought to the middle of the window first: at its edge the floating
 * Save could be over it.
 */
async function drag(page: Page, handle: Locator, by: number) {
  const box = await steadyBox(page, handle);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const steps = 12;
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(x, y + (by * step) / steps);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  await page.mouse.up();
}

/**
 * For a failure seen only in CI: records when a drag starts and ends, presses, clicks, focus, and every change of the
 * fields' order, frame by frame, so `explained` can print what happened around the drop.
 */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { reorderLog: string[] }).reorderLog = []);
    const at = () => Math.round(performance.now());
    new MutationObserver(() => log.push(`${at()} reordering=${document.documentElement.hasAttribute('data-reordering')}`)).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-reordering'] });
    for (const type of ['mousedown', 'mouseup', 'click', 'focusin']) {
      window.addEventListener(type, (event) => log.push(`${at()} ${type} ${(event.target as Element)?.getAttribute?.('aria-label') ?? (event.target as Element)?.tagName}`), true);
    }
    let order = '';
    const frame = () => {
      const now = [...document.querySelectorAll('textarea')].map((field) => field.value).join(' | ');
      if (now !== order) log.push(`${at()} order ${(order = now)}`);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

/** Runs the check, and when it fails prints `facts` and what `watch` recorded before failing as before. */
async function explained(page: Page, facts: object, check: () => Promise<unknown>) {
  try {
    await check();
  } catch (error) {
    const log = await page.evaluate(() => (window as unknown as { reorderLog?: string[] }).reorderLog ?? []);
    console.log('reorder diagnostics', JSON.stringify({ ...facts, log }, null, 1));
    throw error;
  }
}

const valuesOf = (fields: Locator) => fields.evaluateAll((elements) => elements.map((element) => (element as HTMLTextAreaElement).value));

test('steps and ingredients are reordered by dragging, also while a step links its ingredients', async ({ page }) => {
  const errors = collectErrors(page);
  await watch(page);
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
  // Held past the last step, it lands after it, though the rows changed height as it was grabbed (the focused step's hint
  // closes, its ingredients line changes)
  // Measured once the handle stands still: rows that just came in may still be opening
  await steadyBox(page, page.getByRole('button', { name: 'Move Step 1', exact: true }));
  const first = (await steps.nth(0).boundingBox())!;
  const third = (await steps.nth(2).boundingBox())!;
  await drag(page, page.getByRole('button', { name: 'Move Step 1', exact: true }), third.y + third.height - first.y + 24);
  await explained(page, { first, third }, () => expect.poll(() => valuesOf(steps)).toEqual(['Beat the eggs', 'Fold in the sugar', 'Sift the flour and the sugar']));

  // The last ingredient to the top
  const ingredients = page.getByRole('textbox', { name: 'Ingredient' });
  await steadyBox(page, page.getByRole('button', { name: 'Move eggs', exact: true }));
  const top = await ingredients.nth(0).boundingBox();
  const last = await ingredients.nth(2).boundingBox();
  await drag(page, page.getByRole('button', { name: 'Move eggs', exact: true }), top!.y - last!.y - 30);
  await expect.poll(() => valuesOf(ingredients)).toEqual(['eggs', 'flour', 'sugar']);
  expect(errors).toEqual([]);
});

test('a group is dragged with its ingredients, also when leaving the line being typed in takes it away', async ({ page }) => {
  const errors = collectErrors(page);
  await watch(page);
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  // A line ending in a colon starts a group; the last Enter leaves an empty line waiting, which goes once it is left
  for (const line of ['Dough:', 'flour', 'water', 'Glaze:', 'sugar']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  const fields = page.getByRole('textbox', { name: /^(Group title|Ingredient)/ });
  await expect.poll(() => valuesOf(fields)).toEqual(['Dough', 'flour', 'water', 'Glaze', 'sugar', '']);

  // Measured once the handle stands still: the rows typed last may still be opening, and on a slow machine the drag was
  // then too short to pass Dough, so the group went back where it was
  await steadyBox(page, page.getByRole('button', { name: 'Move Glaze', exact: true }));
  const dough = (await page.getByRole('textbox', { name: 'Group title' }).nth(0).boundingBox())!;
  const glaze = (await page.getByRole('textbox', { name: 'Group title' }).nth(1).boundingBox())!;
  await drag(page, page.getByRole('button', { name: 'Move Glaze', exact: true }), dough.y - glaze.y - 30);
  await explained(page, { dough, glaze }, () => expect.poll(() => valuesOf(fields)).toEqual(['Glaze', 'sugar', 'Dough', 'flour', 'water']));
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
  const box = await steadyBox(page, handle);
  const salt = (await fields.nth(0).boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  // Up past the top of the list
  const to = salt.y - 30;
  for (let step = 1; step <= 12; step += 1) {
    await page.mouse.move(x, box.y + box.height / 2 + ((to - box.y - box.height / 2) * step) / 12);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  // Over another field on the way, the cursor is still the grabbing hand
  const cursor = await page.evaluate(([left, top]) => getComputedStyle(document.elementFromPoint(left, top)!).cursor, [salt.x + 20, salt.y + salt.height / 2]);
  expect(cursor).toBe('grabbing');
  // Over another row's remove button, nothing lights up: the page itself is the only thing hovered
  const remove = (await page.getByRole('button', { name: 'Remove ingredient salt' }).boundingBox())!;
  await page.mouse.move(remove.x + remove.width / 2, remove.y + remove.height / 2);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => [...document.querySelectorAll(':hover')].map((element) => element.tagName))).toEqual(['HTML']);
  // Back above the list, and let go there
  await page.mouse.move(x, to);
  await page.waitForTimeout(300);
  await page.mouse.up();

  await expect.poll(() => valuesOf(fields)).toEqual(['sugar', 'salt', 'Glaze', 'lemon']);
  await expect(page.getByRole('textbox', { name: 'Group title' })).toHaveAttribute('data-was-here', 'yes');
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('grabbing');
  expect(errors).toEqual([]);
});

test('a row pulled past the end of the list gives only a little, on a rubber band', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  for (const line of ['flour', 'sugar', 'eggs']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Enter');
  const ingredients = page.getByRole('textbox', { name: /^Ingredient/ });
  await expect.poll(() => valuesOf(ingredients)).toEqual(['flour', 'sugar', 'eggs']);

  const handle = page.getByRole('button', { name: 'Move sugar', exact: true });
  const box = await steadyBox(page, handle);
  const add = page.getByRole('button', { name: 'Add ingredient' });
  const flour = (await ingredients.nth(0).boundingBox())!;
  // From the list's top to the line under it, measured together so the page may scroll while the row is held
  const list = (await add.boundingBox())!.y - flour.y;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Far above the list: 300px past its top
  const to = flour.y - 300;
  for (let step = 1; step <= 12; step += 1) {
    await page.mouse.move(x, y + ((to - y) * step) / 12);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  // It stays near the list: a little above its first row, nowhere near the finger
  const held = (await ingredients.nth(1).boundingBox())!;
  const past = (await add.boundingBox())!.y - held.y - list;
  expect(past).toBeGreaterThan(0);
  expect(past).toBeLessThan(100);
  await page.mouse.up();
  await expect.poll(() => valuesOf(ingredients)).toEqual(['sugar', 'flour', 'eggs']);
  expect(errors).toEqual([]);
});
