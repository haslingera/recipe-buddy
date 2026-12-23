// Just cook, steps 1 to 3: from what is at home to a flavour. Nothing here asks the server.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/** Things bought before on this device, as the grocery list keeps them. */
const bought = (page: Page, names: string[]) =>
  page.addInitScript((list) => localStorage.setItem('groceries.boughtBefore', JSON.stringify(list.map((name) => ({ name, unit: '' })))), names);

const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 2 });

test('from what was bought to a flavour and back, and it is all still there', async ({ page }) => {
  const errors = collectErrors(page);
  await bought(page, ['Tomatoes', 'Kitchen roll', 'Celeriac', 'Gouda']);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Just cook' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'gouda', exact: true })).toBeVisible();
  await expect(page.getByText(/kitchen roll/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('button', { name: 'celeriac', exact: true }).click();

  // Something of one's own that the table doesn't know
  await page.getByRole('textbox', { name: 'Add an ingredient' }).fill('Kohlrabi');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'kohlrabi', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Next/ }).click();

  await expect(heading(page, 'Build your dish')).toBeVisible();
  await expect(page.getByText('Tomatoes and celeriac')).toBeVisible();
  await expect(page.getByText('Also in it: kohlrabi')).toBeVisible();
  // The first part without anything is open; what is chosen fills it and nothing closes
  const protein = page.getByRole('button', { name: /^Protein/ });
  await expect(protein).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'eggs', exact: true }).click();
  await expect(protein).toContainText('Eggs');
  await expect(protein).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('button', { name: 'tofu', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Next/ }).click();

  await expect(heading(page, 'Pick your flavour')).toBeVisible();
  await expect(page.getByText(/suit tomatoes and celeriac/)).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Smoky/ })).toBeChecked();
  await page.getByRole('button', { name: 'cumin', exact: true }).click();
  await page.getByRole('button', { name: 'More flavours' }).click();
  await page.getByRole('radio', { name: /^Curried/ }).click();
  await expect(page.getByRole('button', { name: 'curry powder', exact: true })).toBeVisible();

  // Opened anew it is where it was, and the jar that isn't there stays away
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Curried/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Smoky/ }).click();
  await expect(page.getByRole('button', { name: 'cumin', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Protein/ })).toContainText('Eggs');

  // The tab already shown goes to the first step, with everything still chosen
  await page.getByRole('tab', { name: 'Just cook' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'tomatoes', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('the first time there is nothing to go on with until something is added', async ({ page, hasTouch }) => {
  await page.goto('/just-cook');
  await expect(page.getByText(/^Add two or three things/)).toBeVisible();
  const next = page.getByRole('button', { name: /^Next/ });
  if (hasTouch) await expect(next).toHaveCount(0);
  else await expect(next).toBeDisabled();
  await page.getByRole('textbox', { name: 'Add an ingredient' }).fill('200 g spinach');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'spinach', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(next).toBeEnabled();
  await page.keyboard.press('Control+Enter');
  await expect(heading(page, 'Build your dish')).toBeVisible();
});

test('something typed but not yet added comes along to the next step', async ({ page }) => {
  await bought(page, ['Tomatoes']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('textbox', { name: 'Add an ingredient' }).fill('spinach');
  await page.keyboard.press('Control+Enter');
  await expect(page.getByText('Tomatoes and spinach')).toBeVisible();
});

test('suggestions keep to what someone eats', async ({ page }) => {
  await bought(page, ['Chicken breast', 'Leeks']);
  await page.addInitScript(() =>
    localStorage.setItem('foodPreferences', JSON.stringify({ preferences: { diet: 'vegan', without: ['nuts'], dislikes: ['lentils'] }, updatedAt: '2026-01-01T00:00:00.000Z' })),
  );
  await page.goto('/just-cook');
  await expect(page.getByText('Suggestions are vegan and without nuts.')).toBeVisible();
  await expect(page.getByText('chicken breast')).toHaveCount(0);
  await page.getByRole('button', { name: 'leeks', exact: true }).click();
  await page.getByRole('button', { name: /^Next/ }).click();
  await expect(page.getByRole('button', { name: 'tofu', exact: true })).toBeVisible();
  // The four that are left are all there is: nothing more to show
  await expect(page.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
  for (const name of ['eggs', 'lentils', 'salmon']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
});
