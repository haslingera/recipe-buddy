// Sharing a recipe's ingredients: the icon beside "Add to grocery list" copies them on a computer.
import { expect, test } from '@playwright/test';

import { curry, writeRecipe } from './helpers';

test('on a computer the icon copies the ingredients', async ({ page, context }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 600, 'a phone opens its share sheet');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await writeRecipe(page, curry);
  await expect(page.getByRole('button', { name: 'Add to grocery list', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Copy ingredients', exact: true }).click();
  await expect(page.getByText(/ingredients copied/)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('400 ml coconut milk');
});
