import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

const pasta = { title: 'Lemon pasta', ingredients: ['200 g spaghetti', '1 lemon', '2 onions'], steps: ['Cook the pasta.'], tags: ['quick'] };
const openButton = 'Filters';
const changeButton = 'Change filters';

/** The filter button at the end of the search, by the name it has with or without filters on. */
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

const row = (page: Page, title: string) => page.getByText(title, { exact: true }).filter({ visible: true }).first();

/** The filters' sheet, the same on a phone and a computer. */
const filters = (page: Page) => page.getByRole('dialog').filter({ has: page.getByText('Ingredients', { exact: true }) }).last();

/** Closes them with the button that keeps count. */
async function close(page: Page, show: string) {
  await page.getByRole('button', { name: show }).click();
  await expect(page.getByPlaceholder('Find an ingredient')).toHaveCount(0);
}

test('recipes are filtered by stars, an ingredient and a tag, the sentence says so, and Clear filters clears it', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, curry);
  await writeRecipe(page, pasta);
  await page.getByRole('radio', { name: '4 of 5 stars' }).click();
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();
  await page.goto('/');
  await expect(row(page, curry.title)).toBeVisible();

  await button(page, openButton).click();
  await expect(filters(page)).toBeVisible();
  // Both have onions, one written "onion", the other "onions"
  const find = page.getByPlaceholder('Find an ingredient');
  await find.fill('oni');
  await page.getByRole('button', { name: /^onions?$/ }).click();
  await expect(find).toHaveValue('');
  await expect(find).toBeFocused();
  await expect(page.getByRole('button', { name: 'Show 2 recipes' })).toBeVisible();
  // Three stars or more: only the pasta is rated
  await page.getByRole('radio', { name: '3 of 5 stars' }).click();
  await page.getByRole('button', { name: 'quick', exact: true }).click();
  // The list behind stays as it is until the button is pressed
  await expect(page.getByRole('button', { name: 'Show 1 recipe' })).toBeVisible();
  await expect(page.getByText(curry.title, { exact: true })).not.toHaveCount(0);
  await close(page, 'Show 1 recipe');

  const sentence = page.getByText(/^I’m looking for something with onions?, with 3.stars or more, tagged quick\.$/);
  await expect(sentence).toBeVisible();
  await expect(row(page, pasta.title)).toBeVisible();
  await expect(page.getByText(curry.title, { exact: true })).toHaveCount(0);

  // The same button opens them again with what is chosen; a time asked for leaves out a recipe without one
  await button(page, changeButton).click();
  await expect(page.getByRole('button', { name: 'quick', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '30 min', exact: true }).click();
  await close(page, 'No recipes like that');
  await expect(page.getByText('Fewer filters find more.')).toBeVisible();

  // Cleared in the sheet, the only place that does it
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
  await button(page, changeButton).click();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  // Nothing counts before the button is pressed
  await expect(page.getByText('Fewer filters find more.')).toBeAttached();
  await close(page, 'Show 2 recipes');
  await expect(row(page, curry.title)).toBeVisible();
  await expect(row(page, pasta.title)).toBeVisible();
  await expect(button(page, openButton)).toBeVisible();
  // Nothing chosen, nothing said over the recipes
  await expect(page.getByText(/^I’m looking for/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('an ingredient no recipe has says so, and Escape closes the filters', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await writeRecipe(page, curry);
  await page.goto('/');
  await button(page, openButton).click();
  const find = page.getByPlaceholder('Find an ingredient');
  await find.fill('lasagne');
  await expect(page.getByText('None of your recipes use that.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(find).toHaveCount(0);
  await expect(row(page, curry.title)).toBeVisible();

  // With a keyboard on a computer, the focus is on the filter button again, whatever was chosen
  if (testInfo.project.name === 'computer') {
    await button(page, openButton).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'onion', exact: true }).click();
    await page.keyboard.press('Escape');
    // Closed without the button, so nothing is filtered
    await expect(button(page, openButton)).toBeFocused();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'onion', exact: true }).click();
    await page.getByRole('button', { name: 'Show 1 recipe' }).focus();
    await page.keyboard.press('Enter');
    await expect(button(page, changeButton)).toBeFocused();
  }
  expect(errors).toEqual([]);
});
