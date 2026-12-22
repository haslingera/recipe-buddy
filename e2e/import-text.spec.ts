import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

const recipe = "Mum's lentil soup (serves 4)\n\n250 g brown lentils\n1 onion, diced\n1 l vegetable stock\n\nSoften the onion in a little oil. Add the lentils and the stock and simmer for 30 minutes.";

/** The server's answer to a text: the recipe in it, or none. */
async function answerTexts(page: Page, found: boolean) {
  const sent: string[] = [];
  await page.route('**/import-text', async (route) => {
    sent.push((route.request().postDataJSON() as { text: string }).text);
    await route.fulfill(
      found
        ? {
            json: {
              draft: {
                title: "Mum's lentil soup",
                description: null,
                servings: 4,
                prepTime: null,
                cookTime: 30,
                ingredients: ['250 g brown lentils', '1 onion, diced', '1 l vegetable stock'],
                steps: ['Soften the onion in a little oil.', 'Add the lentils and the stock and simmer for 30 minutes.'],
                imageUrl: null,
                language: 'en',
              },
            },
          }
        : { status: 422, json: { error: 'no_recipe_in_text' } },
    );
  });
  return sent;
}

test("a recipe's text pasted into the link field is read into the form", async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  const sent = await answerTexts(page, true);
  await page.goto('/add');
  const field = page.getByRole('textbox', { name: 'From a link or text' });
  // A link stays a link, also while it is typed
  await field.pressSequentially('https://www.ex');
  await expect(page.getByRole('button', { name: 'Import recipe' })).toBeVisible();
  await field.fill('https://www.example.com/lentil-soup');
  await expect(page.getByRole('button', { name: 'Import recipe' })).toBeVisible();

  // A recipe's text: the note says so, the button reads it, and Enter starts a new line in it
  await field.fill(recipe);
  await expect(page.getByText('Text, not a link: the recipe is read from it.', { exact: false })).toBeVisible();
  await field.press('End');
  await field.press('Enter');
  await expect(field).toHaveValue(`${recipe}\n`);
  // On a computer Ctrl+Enter reads it; a phone has its button
  if (testInfo.project.name === 'computer') await field.press('Control+Enter');
  else await page.getByRole('button', { name: 'Read recipe' }).click();

  await expect(page).toHaveURL(/\/recipe\/new\?from=import/);
  await expect(page.getByText('Read from your text')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue("Mum's lentil soup");
  expect(sent[0]).toContain('250 g brown lentils');
  expect(errors).toEqual([]);
});

test('a text without a recipe says so beside the field', async ({ page }) => {
  const errors = collectErrors(page);
  await answerTexts(page, false);
  await page.goto('/add');
  const field = page.getByRole('textbox', { name: 'From a link or text' });
  await field.fill('You have to try this, so good!!');
  await page.getByRole('button', { name: 'Read recipe' }).click();
  await expect(page.getByText('No recipe in this text')).toBeVisible();
  await expect(page.getByText('Paste the whole recipe: its ingredients and its steps.')).toBeVisible();
  await expect(page).toHaveURL(/\/add/);
  expect(errors).toEqual([]);
});
