import { expect, test } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

// From the repository's root, where the tests run
const photo = 'assets/samples/curry.jpg';

test('a cover photo opens large, with its name under it, and closes again', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  // Give the recipe a cover in the form
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  // With a mouse the file picker opens straight away; with a finger a sheet offers it first
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add a photo' }).click();
  const fromSheet = page.getByRole('button', { name: 'Choose a photo' });
  const first = await Promise.race([chooser.then(() => 'picker'), fromSheet.waitFor().then(() => 'sheet')]);
  if (first === 'sheet') await fromSheet.click();
  await (await chooser).setFiles(photo);

  // In the form, the photo itself opens it
  const formPhoto = page.getByRole('button', { name: `Photo of ${curry.title}` });
  await formPhoto.click();
  const close = page.getByRole('button', { name: 'Close' });
  await expect(close).toBeVisible();
  await expect(page.getByText(curry.title, { exact: true }).last()).toBeVisible();
  await close.click();
  await expect(close).toHaveCount(0);

  await page.getByRole('button', { name: /^Save changes/ }).first().click();
  await expect(page).toHaveURL(/\/recipe\/[0-9a-f-]{36}$/);

  // On the recipe page the cover opens it; Esc closes it
  await page.getByRole('button', { name: `Photo of ${curry.title}` }).click();
  await expect(close).toBeVisible();
  await expect(page.getByText(curry.title, { exact: true }).last()).toBeVisible();
  if (testInfo.project.name === 'computer') {
    // A click on the photo zooms in and leaves only the photo, the close button too; a second click zooms back out
    const viewport = page.viewportSize()!;
    await page.mouse.click(viewport.width / 2, viewport.height / 2);
    await expect(close.locator('..')).toHaveCSS('opacity', '0');
    await page.mouse.click(viewport.width / 2, viewport.height / 2);
    await expect(close.locator('..')).toHaveCSS('opacity', '1');
  }
  await page.keyboard.press('Escape');
  await expect(close).toHaveCount(0);
  await expect(page.getByRole('heading', { name: curry.title, level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});
