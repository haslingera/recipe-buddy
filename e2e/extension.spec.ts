// The browser extension's hand-off (docs/features/browser-extension.md): it opens the Add page with the recipe page's
// address and the page as the browser showed it, and the recipe opens in the review form. The page here is one our
// server could never fetch (an address that doesn't exist), so the draft can only come from what was handed over.
import { expect, test } from '@playwright/test';

import { encodeHandoff } from '../src/lib/extensionHandoff';
import { collectErrors } from './helpers';

const recipe = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Members-only lemon pasta',
  recipeYield: '2',
  recipeIngredient: ['200 g spaghetti', '1 lemon'],
  recipeInstructions: [{ '@type': 'HowToStep', text: 'Boil the spaghetti.' }, { '@type': 'HowToStep', text: 'Toss with the lemon.' }],
};
const sourceUrl = 'https://members.recipe-buddy-test.invalid/recipes/lemon-pasta';
const page = `<html><head><title>Lemon pasta</title><script type="application/ld+json">${JSON.stringify(recipe)}</script></head><body></body></html>`;

test('the extension hands over a page: its recipe opens in the review form, and the address is cleaned', async ({ page: tab }) => {
  const errors = collectErrors(tab);
  await tab.goto(`/add${encodeHandoff({ url: sourceUrl, page })}`);

  await expect(tab).toHaveURL(/\/recipe\/new\?from=import$/);
  await expect(tab.getByRole('textbox', { name: 'Title' })).toHaveValue('Members-only lemon pasta');
  await expect(tab.getByText('Toss with the lemon.').first()).toBeVisible();

  // The hand-off was taken off the address: going back never reaches it again (the import took the Add page's place,
  // so back leaves the app, as after a link shared from another app)
  await tab.goBack();
  expect(tab.url()).not.toContain('#extension');
  expect(errors).toEqual([]);
});

test('without a listed extension, the Add page offers none', async ({ page: tab }) => {
  await tab.goto('/add');
  await expect(tab.getByRole('textbox', { name: 'From a link' })).toBeVisible();
  await expect(tab.getByRole('link', { name: /extension for/ })).toHaveCount(0);
});
