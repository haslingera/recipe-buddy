// Food preferences and the quiet hints they put after a recipe's ingredients. The model is stood in for: /nutrition says
// what the ingredients of the recipe written here contain.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

const recipe = { title: 'Mushroom soup', ingredients: ['40 g butter', '500 ml chicken stock', '300 g mushrooms'], steps: ['Cook it all.'] };

const contents: Record<string, object> = {
  butter: { contains: ['dairy'], instead: [{ en: 'margarine', de: 'Margarine', contains: [] }] },
  'chicken stock': { contains: ['meat'], instead: [{ en: 'vegetable stock', de: 'Gemüsebrühe', contains: [] }] },
  mushrooms: { contains: [] },
};

type Asked = { lines: { id: string }[]; diet?: { id: string; name: string }[] };

async function answerNutrition(page: Page) {
  const asked: Asked[] = [];
  await page.route('**/nutrition', async (route) => {
    const body = route.request().postDataJSON() as Asked;
    asked.push(body);
    await route.fulfill({
      json: {
        ingredients: body.lines.map(({ id }) => ({ id, values: { kcal: 100, protein: 1, carbs: 1, fat: 1 } })),
        ...(body.diet ? { diet: body.diet.map(({ id, name }) => ({ id, ...contents[name] })) } : {}),
      },
    });
  });
  return asked;
}

/** From the recipe to the preferences and back, as a person goes: the recipe's page is never loaded anew. */
async function openPreferences(page: Page) {
  await page.goto('/settings');
  await page.getByText('Diet and dislikes', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Food preferences', level: 1 })).toBeVisible();
}

test('what someone eats puts quiet hints after the ingredients, asked once and kept', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  const asked = await answerNutrition(page);
  await writeRecipe(page, recipe);
  const url = page.url();
  await expect(page.getByText(/^Per serving|^The whole recipe/)).toBeVisible();
  // Nothing set: nothing asked about it, nothing said
  expect(asked).toHaveLength(1);
  expect(asked[0].diet).toBeUndefined();
  await expect(page.getByText(/\(not /)).toHaveCount(0);

  await openPreferences(page);
  await expect(page.getByRole('radio', { name: 'Everything' })).toBeChecked();
  await page.getByRole('radio', { name: 'Vegetarian' }).click();
  await page.goto(url);
  await expect(page.getByRole('checkbox', { name: '500 ml chicken stock (not vegetarian, try vegetable stock)' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '40 g butter', exact: true })).toBeVisible();
  // Only what was missing was asked, by the ingredients' names and nothing about the person
  expect(asked).toHaveLength(2);
  expect(asked[1].lines).toEqual([]);
  expect(asked[1].diet?.map((each) => each.name)).toEqual(['butter', 'chicken stock', 'mushrooms']);
  expect(JSON.stringify(asked[1])).not.toContain('egetarian');

  // Something else set: known already
  await openPreferences(page);
  await page.getByRole('radio', { name: 'Everything' }).click();
  await page.getByRole('button', { name: 'dairy', exact: true }).click();
  await page.goto(url);
  await expect(page.getByRole('checkbox', { name: '40 g butter (not dairy-free, try margarine)' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '500 ml chicken stock', exact: true })).toBeVisible();
  expect(asked).toHaveLength(2);
  expect(errors).toEqual([]);
});

test('a swapped ingredient has no hint, and one the person has after all has it back', async ({ page }) => {
  const errors = collectErrors(page);
  await answerNutrition(page);
  const answer = {
    does: 'It gives the soup its taste.', place: null, without: { needed: true, note: 'It would taste of little.', changes: [] },
    substitutes: [{ lines: ['500 ml vegetable stock'], note: 'Milder.', changes: [] }],
  };
  await page.route('**/substitutes', (route) => route.fulfill({ json: { answer } }));
  await openPreferences(page);
  await page.getByRole('radio', { name: 'Vegetarian' }).click();
  await writeRecipe(page, recipe);
  const hint = page.getByText('(not vegetarian, try vegetable stock)');
  await expect(hint.first()).toBeVisible();

  await page.getByText('Swap it out', { exact: true }).click();
  await page.getByRole('button', { name: '500 ml chicken stock', exact: true }).click();
  await page.getByRole('radio', { name: /vegetable stock/i }).click();
  await page.getByRole('button', { name: 'Use this instead' }).click();
  await expect(page.getByText('instead of chicken stock')).toBeVisible();
  await expect(hint).toHaveCount(0);

  await page.getByText('Swap it out', { exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^500 ml vegetable stock/ }).click();
  await page.getByRole('button', { name: 'I have it after all' }).click();
  await expect(page.getByRole('checkbox', { name: '500 ml chicken stock (not vegetarian, try vegetable stock)' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('food preferences are kept, and settings say what is set', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/settings');
  await expect(page.getByText('Nothing set yet')).toBeVisible();
  await openPreferences(page);
  await page.getByRole('radio', { name: 'Vegan' }).click();
  await page.getByRole('button', { name: 'soy', exact: true }).click();
  await page.getByRole('button', { name: 'nuts', exact: true }).click();
  await page.getByRole('textbox', { name: "You don't like" }).click();
  await page.keyboard.type('celeriac, mushrooms');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove celeriac' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove mushrooms' }).click();

  await page.reload();
  await expect(page.getByRole('radio', { name: 'Vegan' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'nuts', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Remove celeriac' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove mushrooms' })).toHaveCount(0);
  await page.goto('/settings');
  await expect(page.getByText('Vegan, always without nuts and soy')).toBeVisible();
  expect(errors).toEqual([]);
});
