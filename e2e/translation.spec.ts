// A recipe in the app's other language is shown translated (src/lib/useTranslations.ts). The model is stood in for
// here: /translate answers with an English version of whatever it is sent.
import { expect, test, type Route } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

const german = {
  title: 'Linsensuppe',
  ingredients: ['200 g Linsen', '1 Zwiebel, gewürfelt'],
  steps: ['Die Zwiebel andünsten.', 'Die Linsen dazugeben und köcheln lassen.'],
};

const english: Record<string, string> = {
  Linsensuppe: 'Lentil soup',
  Linsen: 'lentils',
  'Zwiebel, gewürfelt': 'onion, diced',
  'Die Zwiebel andünsten.': 'Soften the onion.',
  'Die Linsen dazugeben und köcheln lassen.': 'Add the lentils and simmer.',
};

type Asked = {
  id: string;
  card?: { title: string; tags: string[]; ingredients: { id: string; name: string; unit: string; group: string | null }[] };
  body?: { description: string | null; steps: string[] };
};

async function answerInEnglish(route: Route, delay: number) {
  const { recipes } = route.request().postDataJSON() as { recipes: Asked[] };
  await new Promise((resolve) => setTimeout(resolve, delay));
  await route.fulfill({
    json: {
      recipes: recipes.map(({ id, card, body }) => ({
        id,
        language: 'de',
        ...(card
          ? {
              card: {
                title: english[card.title] ?? card.title,
                tags: card.tags,
                ingredients: Object.fromEntries(card.ingredients.map((item) => [item.id, { name: english[item.name] ?? item.name }])),
              },
            }
          : {}),
        ...(body ? { body: { description: body.description, steps: body.steps.map((step) => english[step] ?? step) } } : {}),
      })),
    },
  });
}

test('a recipe in another language is translated, even when its nutrition is stored first', async ({ page }) => {
  const errors = collectErrors(page);
  // Opening a recipe asks for both at once; the nutrition answer comes first and is stored first
  await page.route('**/nutrition', (route) => {
    const { lines } = route.request().postDataJSON() as { lines: { id: string }[] };
    return route.fulfill({ json: { ingredients: lines.map(({ id }) => ({ id, values: null })) } });
  });
  await page.route('**/translate', (route) => answerInEnglish(route, 1500));

  await writeRecipe(page, german);

  await expect(page.getByRole('heading', { name: 'Lentil soup', level: 1 })).toBeVisible();
  await expect(page.getByText('Soften the onion.')).toBeVisible();
  await expect(page.getByText('Translated from German')).toBeVisible();
  expect(errors).toEqual([]);
});
