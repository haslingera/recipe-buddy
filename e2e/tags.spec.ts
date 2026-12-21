import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

const pasta = { title: 'Lemon pasta', ingredients: ['200 g spaghetti', '1 lemon'], steps: ['Cook the pasta.'], tags: ['vegetarian'] };

/** A row of the Tags page: the tag, then how many recipes have it. */
const row = (page: Page, tag: string) => page.getByRole('link', { name: new RegExp(`^${tag} \\d`) });

test('a tag is renamed, merged and deleted on every recipe from Settings, with Undo, and the overview keeps its order', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, { ...curry, tags: ['veggie', 'quick'] });
  await writeRecipe(page, pasta);

  await page.goto('/settings');
  await page.getByRole('button', { name: /^Tags/ }).click();
  await expect(page).toHaveURL(/\/tags$/);
  await expect(row(page, 'quick')).toBeVisible();
  await expect(row(page, 'vegetarian')).toBeVisible();
  await expect(row(page, 'veggie')).toBeVisible();

  // Another tag's name merges the two, and says so first
  await row(page, 'veggie').click();
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Vegetarian');
  await expect(page.getByText('“vegetarian” is already on 1 recipe. They become one tag.')).toBeVisible();
  await page.getByRole('button', { name: 'Merge tags' }).click();
  await expect(page.getByText('Tags merged')).toBeVisible();
  await expect(row(page, 'veggie')).toHaveCount(0);
  await expect(row(page, 'vegetarian')).toContainText('2 recipes');

  // Undo puts it back as it was
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row(page, 'veggie')).toBeVisible();
  await expect(row(page, 'vegetarian')).toContainText('1 recipe');

  // A new name, with Return
  await row(page, 'quick').click();
  await name.fill('fast');
  await name.press('Enter');
  await expect(page.getByText('Tag renamed')).toBeVisible();
  await expect(row(page, 'quick')).toHaveCount(0);
  await expect(row(page, 'fast')).toBeVisible();

  // Deleting takes it off the recipe, which stays
  await row(page, 'fast').click();
  await page.getByRole('button', { name: 'Delete tag' }).click();
  await expect(page.getByText('Tag deleted')).toBeVisible();
  await expect(row(page, 'fast')).toHaveCount(0);

  // Changing tags isn't editing the recipes: the overview keeps the newest first
  await page.goto('/');
  // The pasta was written last and its tags weren't changed after; the curry's were
  const titles = page.getByText(new RegExp(`^(${pasta.title}|${curry.title})$`));
  await expect(titles.first()).toHaveText(pasta.title);
  await page.getByText(curry.title).first().click();
  const recipeTags = page.getByLabel('Tags', { exact: true });
  await expect(recipeTags.getByText('veggie', { exact: true })).toBeVisible();
  await expect(recipeTags.getByText('fast', { exact: true })).toHaveCount(0);
  await expect(recipeTags.getByText('quick', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});
