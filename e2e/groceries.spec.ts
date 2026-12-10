import { expect, test } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

test('items are written into the list, add up, cross off in place, fold away and come back with Undo', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/groceries');

  // The list is empty: only the line to write in, with its own question
  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  await line.pressSequentially('500 g flour');
  await line.press('Enter');
  const next = page.getByPlaceholder('Add…');
  await next.pressSequentially('200 g flour');
  await next.press('Enter');
  await next.pressSequentially('Milk');
  await next.press('Enter');
  // Return on the empty line puts the keyboard away
  await next.press('Enter');

  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Grocery list, 2' })).toBeVisible();

  // Crossed off, it stays where it is until the list is left
  await page.getByRole('checkbox', { name: '700 g flour' }).click();
  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toBeChecked();
  await expect(page.getByRole('tab', { name: 'Grocery list, 1' })).toBeVisible();
  await page.getByRole('tab', { name: /Recipes/ }).click();
  await page.getByRole('tab', { name: /Grocery list/ }).click();
  // Folded away under a switch, which shows it
  const fold = page.getByRole('switch', { name: 'Show ticked off items · 1' });
  await expect(fold).toBeVisible();
  await expect(fold).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toHaveCount(0);
  await fold.click();
  await expect(fold).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toBeChecked();

  // Clear, always beside the switch, takes what was ticked off away, and Undo brings it back
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByRole('switch', { name: /ticked off/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  // Back as it was before Clear: the section still open
  await expect(fold).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toBeChecked();

  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Show ticked off items · 1' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('with a real keyboard, Tab takes the suggestion and a line is changed in place', async ({ page }, testInfo) => {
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

  // From the empty line, ↑ goes into the line above; Return saves it there
  const next = page.getByPlaceholder('Add…');
  await next.press('ArrowUp');
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('3 chickpeas');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeVisible();

  // Escape leaves the line as it was
  await next.click();
  await next.press('ArrowUp');
  await page.keyboard.type(' and more');
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeVisible();

  // The cross on a hovered row removes it, with Undo
  await page.getByRole('checkbox', { name: '3 chickpeas' }).hover();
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
  await next.press('ArrowUp');
  await expect(page.getByRole('textbox', { name: 'Edit Basil' })).toHaveValue('Basil');

  // A line emptied and left is removed, without a toast: the person cleared it themselves
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.getByRole('heading', { name: 'Grocery list' }).click();
  await expect(page.getByRole('checkbox', { name: 'Basil' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);

  // A row crossed off in place is one the arrows stop at, and it keeps its check while it is changed
  await page.getByRole('checkbox', { name: '3 chickpeas' }).click();
  await next.click();
  await next.press('ArrowUp');
  await expect(page.getByRole('textbox', { name: 'Edit chickpeas' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('checkbox', { name: '3 chickpeas' })).toBeChecked();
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
