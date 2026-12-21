import { expect, test } from '@playwright/test';

import { collectErrors } from './helpers';

test.use({ locale: 'de-DE' });

test('an imported recipe shown in German keeps its units, pinches, ranges and can sizes', async ({ page }) => {
  const errors = collectErrors(page);
  // The server's answer for a US recipe, with a model that turned the can into the one German shops sell
  await page.route('**/import', (route) =>
    route.request().method() !== 'POST'
      ? route.continue()
      : route.fulfill({
          json: {
            sourceUrl: 'https://example.com/pasta-e-fagioli',
            draft: {
              title: 'Pasta e fagioli',
              description: null,
              servings: 4,
              prepTime: null,
              cookTime: null,
              ingredients: ['1 28-ounce can chopped tomatoes', 'Pinch of sugar', '6 ounces elbow macaroni', '2 to 3 tablespoons chopped parsley'],
              steps: ['Simmer everything.'],
              imageUrl: null,
              language: 'en',
              cards: {
                de: {
                  title: 'Pasta e fagioli',
                  tags: [],
                  ingredients: ['1 Dose (800 g) gehackte Tomaten', '1 Prise Zucker', '6 oz Hörnchennudeln', '2 bis 3 EL gehackte Petersilie'],
                  groups: [null, null, null, null],
                },
              },
            },
          },
        }),
  );
  await page.goto('/add');
  await page.getByRole('textbox').first().fill('https://example.com/pasta-e-fagioli');
  await page.getByRole('button', { name: 'Rezept übernehmen' }).click();
  // The form shows the recipe as written: its units are in English like its names, though the app is in German
  for (const line of ['1 can (28 oz) chopped tomatoes', '1 pinch sugar', '6 oz elbow macaroni', '2–3 tbsp chopped parsley']) {
    await expect.poll(() => page.locator('textarea, input').evaluateAll((all) => all.map((field) => (field as HTMLInputElement).value))).toContain(line);
  }
  await page.getByRole('button', { name: 'Rezept speichern' }).click();
  await expect(page).toHaveURL(/\/recipe\/[0-9a-f-]{36}$/);

  for (const name of ['1 Dose (28 oz) gehackte Tomaten', '1 Prise Zucker', '6 oz Hörnchennudeln', '2–3 EL gehackte Petersilie']) {
    await expect(page.getByRole('checkbox', { name, exact: true })).toBeVisible();
  }

  // Only the unit view converts, and then everything; the kept "can" isn't a unit it touches
  await page.evaluate(() => localStorage.setItem('unitSystem', 'metric'));
  await page.reload();
  await expect(page.getByRole('checkbox', { name: '1 Dose (800 g) gehackte Tomaten', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '170 g Hörnchennudeln', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
