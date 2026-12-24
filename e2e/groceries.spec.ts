import { expect, test } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

test('items are written into the list, each a line of its own, cross off in place, fold away under their line and come back with Undo', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await page.goto('/groceries');

  // The list is empty: a card says so, over the line to write in with its own question; the first item takes its place
  const line = page.getByPlaceholder('What do you need?');
  await expect(page.getByText('Nothing on the list')).toBeVisible();
  await line.click();
  await line.pressSequentially('500 g flour');
  await line.press('Enter');
  await expect(page.getByText('Nothing on the list')).toHaveCount(0);
  const next = line;
  await next.pressSequentially('200 g flour');
  await next.press('Enter');
  await next.pressSequentially('Milk');
  await next.press('Enter');
  // Return on the empty line puts the keyboard away
  await next.press('Enter');

  // Written by hand, the same thing twice is two lines, as on paper: nothing adds up
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '200 g flour' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Grocery list, 3' })).toBeVisible();

  // Crossed off, it stays where it is until the list is left
  await page.getByRole('checkbox', { name: '500 g flour' }).click();
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toBeChecked();
  await expect(page.getByRole('tab', { name: 'Grocery list, 2' })).toBeVisible();
  await page.getByRole('tab', { name: /Recipes/ }).click();
  await page.getByRole('tab', { name: /Grocery list/ }).click();
  // Then it is folded under its labelled line after the rows still to buy, folded whenever the list opens
  const fold = page.getByRole('button', { name: 'Recently ticked off' });
  await expect(fold).toBeVisible();
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toHaveCount(0);
  expect((await fold.boundingBox())!.y).toBeGreaterThan((await page.getByRole('checkbox', { name: 'Milk' }).boundingBox())!.y);
  const before = await fold.boundingBox();
  // Pressing the label unfolds the ticked rows under it; the label stays where it is
  await fold.click();
  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toBeChecked();
  expect((await fold.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  const [flour, milk, rule] = [
    await page.getByRole('checkbox', { name: '500 g flour' }).boundingBox(),
    await page.getByRole('checkbox', { name: 'Milk' }).boundingBox(),
    await fold.boundingBox(),
  ];
  expect(milk!.y < rule!.y && rule!.y < flour!.y).toBe(true);

  // The menu's "Clear recently ticked off" takes what was ticked off away, and Undo brings it back as it was, still open
  await page.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByText('Clear recently ticked off').click();
  await expect(fold).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toBeChecked();

  // Unticked from the recently ticked off, it goes to the very top of the list, and the labelled line goes with the
  // last of them
  await page.getByRole('checkbox', { name: '500 g flour' }).click();
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).not.toBeChecked();
  await expect.poll(async () => (await page.getByRole('checkbox').first().getAttribute('aria-label')) ?? (await page.getByRole('checkbox').first().textContent())).toContain('500 g flour');
  await expect(fold).toHaveCount(0);
  // Ticked again it stays in its place, and is folded away on the next visit
  await page.getByRole('checkbox', { name: '500 g flour' }).click();
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toBeChecked();

  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('checkbox', { name: '500 g flour' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Return on a row opens a new line under it, where items go in their place', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'computer', 'The pencil to change a row is for a mouse');
  const errors = collectErrors(page);
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  // The newest at the top
  for (const name of ['Milk', 'Cocoa', 'Salt']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  const names = () => page.getByRole('checkbox').evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label') ?? box.textContent));

  // Return on a row being changed saves it and opens a new line right under it, a row's own box with no words
  await page.getByRole('button', { name: 'Edit Salt' }).click();
  await page.keyboard.press('Enter');
  const inserted = page.getByRole('textbox', { name: 'New item' });
  await expect(inserted).toBeFocused();
  await expect(inserted).toHaveAttribute('placeholder', '');
  // What is written there goes there, and the line moves under it to go on
  await page.keyboard.type('Eggs');
  await page.keyboard.press('Enter');
  await expect.poll(names).toEqual(['Salt', 'Eggs', 'Cocoa', 'Milk']);
  await expect(inserted).toBeFocused();
  await page.keyboard.type('Butter');
  await page.keyboard.press('Enter');
  await expect.poll(names).toEqual(['Salt', 'Eggs', 'Butter', 'Cocoa', 'Milk']);

  // Tab in a row's line only finishes the name: nothing is added until Return or leaving the line
  await page.keyboard.type('Hone');
  await page.keyboard.press('Tab');
  await expect(inserted).toBeFocused();
  await expect(inserted).not.toHaveValue('Hone');
  expect(await names()).toHaveLength(5);
  // Escape closes the new line without adding
  await page.keyboard.press('Escape');
  await expect(inserted).toHaveCount(0);
  expect(await names()).toHaveLength(5);

  // Return on an empty new line closes it
  await page.getByRole('button', { name: 'Edit Cocoa' }).click();
  await page.keyboard.press('Enter');
  await expect(inserted).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(inserted).toHaveCount(0);

  // Leaving it with something written adds it there
  await page.getByRole('button', { name: 'Edit Eggs' }).click();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Flour');
  await page.getByRole('heading', { name: 'Grocery list' }).click();
  await expect.poll(names).toEqual(['Salt', 'Eggs', 'Flour', 'Butter', 'Cocoa', 'Milk']);

  // Return on the last row opens a line under it too (the docked line adds at the top)
  await page.getByRole('button', { name: 'Edit Milk' }).click();
  await page.keyboard.press('Enter');
  await expect(inserted).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(inserted).toHaveCount(0);

  // The order is kept, and comes back the same
  await page.reload();
  await expect.poll(names).toEqual(['Salt', 'Eggs', 'Flour', 'Butter', 'Cocoa', 'Milk']);
  expect(errors).toEqual([]);
});

test('the line to write in is docked above the tab bar, the newest goes to the top, and the page glides up to it', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  const many = ['Salt', 'Milk', 'Eggs', 'Flour', 'Butter', 'Sugar', 'Rice', 'Oats', 'Basil', 'Lemons', 'Apples', 'Pears', 'Carrots', 'Leeks', 'Tea', 'Coffee', 'Honey', 'Jam', 'Bread', 'Cheese', 'Kale', 'Limes', 'Mint', 'Nuts', 'Olives', 'Pasta', 'Quinoa', 'Radish', 'Soap', 'Tofu'];
  for (const name of many) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  const names = () => page.getByRole('checkbox').evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label') ?? box.textContent));
  await expect.poll(names).toEqual([...many].reverse());
  // At the bottom of the window, just above the tab bar
  const window = page.viewportSize()!;
  const tabs = await page.getByRole('tab', { name: /Grocery list/ }).boundingBox();
  const docked = (await line.boundingBox())!;
  expect(docked.y).toBeGreaterThan(window.height - 160);
  expect(docked.y).toBeLessThan(tabs!.y);

  // Scrolled down, an addition glides the page back up to it, at the top
  await page.getByRole('checkbox', { name: 'Salt' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('checkbox', { name: 'Tofu' })).not.toBeInViewport();
  // A press anywhere on the line's paper writes in it, its mark too
  const field = (await line.boundingBox())!;
  await page.mouse.click(field.x - 24, field.y + field.height / 2);
  await expect(line).toBeFocused();
  await page.keyboard.type('Wine');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Wine' })).toBeInViewport();
  await expect(page.getByRole('checkbox', { name: 'Tofu' })).toBeInViewport();
  await expect.poll(names).toEqual(['Wine', ...[...many].reverse()]);

  // With a real keyboard there are no chips: Tab takes the name that shows faintly in the line
  await page.keyboard.type('oat');
  await expect(page.getByRole('button', { name: 'Oat milk' })).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('checkbox', { name: 'Oat milk' })).toBeVisible();
  await expect(line).toBeFocused();
  expect(errors).toEqual([]);
});

test('with a real keyboard, Tab takes the suggestion, a line is changed in place, and a ticked one is not', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'computer', 'A real keyboard');
  const errors = collectErrors(page);
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  await line.pressSequentially('2 chickp');
  // The rest of the name shows faintly after the caret, with the key that takes it; Tab adds it
  await expect(page.getByText(/^tab$/i)).toBeVisible();
  await line.press('Tab');
  await expect(page.getByRole('checkbox', { name: '2 chickpeas' })).toBeVisible();

  // ↑ and ↓ stay in the line: they never move into a row
  const next = page.getByPlaceholder('What do you need?');
  await next.press('ArrowUp');
  await expect(next).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toHaveCount(0);

  // The pencil on a hovered row changes it in place; Return saves it there
  await page.getByRole('checkbox', { name: '2 chickpeas' }).hover();
  await page.getByRole('button', { name: 'Edit chickpeas' }).click();
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('3 chickpeas');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeVisible();

  // Escape leaves the line as it was
  await page.getByRole('checkbox', { name: '3 chickpeas' }).hover();
  await page.getByRole('button', { name: 'Edit chickpeas' }).click();
  await page.keyboard.type(' and more');
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeVisible();

  // With a mouse, a click anywhere on the row ticks it, its words too. Ticked, it is done: no pencil, only the cross
  await page.getByRole('checkbox', { name: '3 chickpeas' }).click({ position: { x: 120, y: 18 } });
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeChecked();
  await page.getByRole('checkbox', { name: '3 chickpeas' }).hover();
  await expect(page.getByRole('button', { name: 'Remove chickpeas' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit chickpeas' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: '3 chickpeas' }).click();
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).not.toBeChecked();

  // The cross on a hovered row removes it, with Undo
  await page.getByRole('checkbox', { name: '3 chickpeas' }).hover();
  // It sits as far from the row's end as from its top and bottom
  const room = await page.getByRole('button', { name: 'Remove chickpeas' }).evaluate((element) => {
    const button = element.getBoundingClientRect();
    const row = element.closest('[data-hover-row]')!.getBoundingClientRect();
    return { end: row.right - button.right, top: button.top - row.top, bottom: row.bottom - button.bottom };
  });
  expect(room.end).toBeCloseTo(room.top, 0);
  expect(room.end).toBeCloseTo(room.bottom, 0);
  await page.getByRole('button', { name: 'Remove chickpeas' }).click();
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeVisible();

  // A name without an amount is saved with its capital, and changing it starts from what the row shows
  await next.click();
  await page.keyboard.type('basil');
  // Return adds what was typed, not the name the faint rest would finish
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Basil' })).toBeVisible();
  // Basil went to the top
  await page.getByRole('checkbox', { name: 'Basil' }).hover();
  await page.getByRole('button', { name: 'Edit Basil' }).click();
  await expect(page.getByRole('textbox', { name: 'Edit Basil' })).toHaveValue('Basil');

  // A line emptied and left is removed, without a toast: the person cleared it themselves
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.getByRole('heading', { name: 'Grocery list' }).click();
  await expect(page.getByRole('checkbox', { name: 'Basil' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);

  // Held, a ticked row doesn't open to be changed either (a touch screen has no pencil)
  await page.getByRole('checkbox', { name: '3 chickpeas' }).click();
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeChecked();
  await page.getByRole('checkbox', { name: '3 chickpeas' }).click({ delay: 900 });
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a recipe puts its ingredients on the list, for the servings shown', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  await page.getByRole('button', { name: 'One serving more' }).click();
  await page.getByRole('button', { name: 'One serving more' }).click();

  await page.getByRole('button', { name: 'Add to grocery list' }).click();
  await page.getByRole('button', { name: 'Add 3 items' }).click();
  await expect(page.getByText('3 items added')).toBeVisible();

  await page.getByRole('tab', { name: /Grocery list/ }).click();
  await expect(page).toHaveURL(/\/groceries$/);
  await expect(page.getByRole('checkbox', { name: '4 tbsp olive oil' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '800 ml coconut milk' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a recipe shown in metric units goes on the list in metric units', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/settings');
  await page.getByRole('radio', { name: /^Metric/ }).click();
  await writeRecipe(page, { title: 'Orecchiette', ingredients: ['16 oz cherry tomatoes', '1 lb orecchiette', '2 tbsp olive oil'], steps: ['Cook it.'] });
  // The amounts are converted on the page, without a note: the view was chosen in Settings
  await expect(page.getByText('455 g').first()).toBeVisible();
  await expect(page.getByText('Shown in metric units')).toHaveCount(0);

  await page.getByRole('button', { name: 'Add to grocery list' }).click();
  await expect(page.getByRole('dialog').getByRole('checkbox', { name: '455 g cherry tomatoes' })).toBeVisible();
  await page.getByRole('button', { name: 'Add 3 items' }).click();

  await page.getByRole('tab', { name: /Grocery list/ }).click();
  await expect(page).toHaveURL(/\/groceries$/);
  await expect(page.getByRole('checkbox', { name: '455 g cherry tomatoes' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '455 g orecchiette' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '2 tbsp olive oil' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the list starts under the title on every device, and a long one scrolls down to the line', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/groceries');
  // Empty: the card is in the middle of the sheet, between the title's band and the line
  const card = page.getByText('Nothing on the list');
  await expect(card).toBeVisible();
  const cardBox = (await card.boundingBox())!;
  const height = page.viewportSize()!.height;
  expect(cardBox.y + cardBox.height / 2).toBeGreaterThan(height * 0.3);
  expect(cardBox.y + cardBox.height / 2).toBeLessThan(height * 0.7);

  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  for (const name of ['Milk', 'Eggs', 'Flour']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  const rows = page.getByRole('checkbox');
  await expect(rows).toHaveCount(3);
  await expect(card).toHaveCount(0);
  // The newest first, under the title
  const docked = async () => (await line.boundingBox())!;
  expect((await rows.first().boundingBox())!.y).toBeLessThan(300);

  // A list longer than the window opens at its top, whatever the device, and scrolls down to the line
  await line.click();
  for (const name of ['Salt', 'Sugar', 'Rice', 'Oats', 'Basil', 'Lemons', 'Apples', 'Pears', 'Carrots', 'Leeks', 'Tea', 'Coffee', 'Honey', 'Jam', 'Bread', 'Cheese', 'Kale', 'Limes']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  await expect(rows).toHaveCount(21);
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Limes' })).toBeInViewport();
  expect((await page.getByRole('checkbox', { name: 'Limes' }).boundingBox())!.y).toBeLessThan(200);
  // Its end is behind the line until one scrolls down
  expect((await rows.last().boundingBox())!.y).toBeGreaterThan((await docked()).y);
  expect(errors).toEqual([]);
});

test('ticking a row while writing in the line ticks it and keeps the line, so the keyboard stays up', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  const touch = testInfo.project.name === 'phone';
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await expect(page.getByText('Nothing on the list')).toBeVisible();
  if (touch) await line.tap();
  else await line.click();
  // On a phone the keyboard takes the window's lower part, as a phone's browser does
  const size = page.viewportSize()!;
  if (touch) await page.setViewportSize({ width: size.width, height: size.height - 300 });
  for (const name of ['Radishes', 'Tomatoes']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  const tomatoes = page.getByRole('checkbox', { name: 'Tomatoes' });
  if (touch) await tomatoes.tap();
  else await tomatoes.click();
  await expect(tomatoes).toBeChecked();
  // Still writing: the next line goes straight in
  await expect(line).toBeFocused();
  await page.keyboard.type('salad');
  // On the phone the chip of what was typed shows the row it will make, with its capital
  if (touch) await expect(page.getByText('Salad', { exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Salad' })).toBeVisible();
  if (touch) {
    // The keyboard put away (the browser keeps the focus in the line): a tick then leaves it down, the line no longer
    // holding on to the focus
    await page.setViewportSize(size);
    const radishes = page.getByRole('checkbox', { name: 'Radishes' });
    await radishes.tap();
    await expect(radishes).toBeChecked();
    await expect(line).not.toBeFocused();
    await page.getByRole('checkbox', { name: 'Salad' }).tap();
    await expect(page.getByRole('checkbox', { name: 'Salad' })).toBeChecked();
    await expect(line).not.toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('Add at the end of the line adds exactly what is written, and the writing goes on', async ({ page }) => {
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  const add = page.getByRole('button', { name: 'Add', exact: true });
  await line.click();
  await expect(add).toHaveCount(0);
  await line.pressSequentially('tom');
  await add.click();
  await expect(page.getByRole('checkbox', { name: 'Tom', exact: true })).toBeVisible();
  await expect(line).toHaveValue('');
  await expect(line).toBeFocused();
  await expect(add).toHaveCount(0);
  await line.pressSequentially('2 l milk');
  await add.click();
  await expect(page.getByRole('checkbox', { name: /milk/ })).toBeVisible();
});
