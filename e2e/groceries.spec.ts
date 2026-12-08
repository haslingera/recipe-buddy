import { expect, test } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

test('typed items of the same name add up, tick off into their own line and can be removed', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/groceries');
  await expect(page.getByText('Nothing on the list')).toBeVisible();

  await page.getByRole('button', { name: 'Add item' }).click();
  const field = page.getByPlaceholder('Item, e.g. 500 g flour');
  await field.fill('500 g flour');
  await field.press('Enter');
  await field.fill('200 g flour');
  await field.press('Enter');
  await field.fill('Milk');
  await field.press('Enter');
  await field.press('Enter');

  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Grocery list, 2' })).toBeVisible();

  await page.getByRole('checkbox', { name: '700 g flour' }).click();
  await expect(page.getByText('Ticked off · 1')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Grocery list, 1' })).toBeVisible();

  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toBeChecked();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '700 g flour' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  await expect(page.getByText(/Ticked off/)).toHaveCount(0);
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
