// A recipe someone sent, opened from its link by someone new to the app (the atlas's made-up ones, so no server is asked).
import { expect, test } from '@playwright/test';

test('without a sender name it still says what it is, and its button shows its whole label', async ({ page }) => {
  await page.goto('/sent/atlas-sample-anonymous');
  await expect(page.getByText('A recipe for you')).toBeVisible();
  await expect(page.getByText('From', { exact: true })).toHaveCount(0);

  const label = page.getByRole('button', { name: 'Save it and start your own' }).getByText('Save it and start your own');
  await label.scrollIntoViewIfNeeded();
  await expect(label).toBeVisible();
  expect(await label.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('with a sender name it says who it is from', async ({ page }) => {
  await page.goto('/sent/atlas-sample');
  await expect(page.getByText('From Andreas')).toBeVisible();
});
