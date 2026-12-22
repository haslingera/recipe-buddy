// Tidying up the tags, one question at a time (/tidy-tags). The model is stood in for: /tag-suggestions answers with
// suggestions for the recipes written here.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

const recipes = [
  { title: 'Lentil soup', tags: ['dinner', 'soup'] },
  { title: 'Tomato soup', tags: ['dinner', 'veggie'] },
  { title: 'Greek salad', tags: ['dinner', 'vegetarian'] },
  { title: 'Lemon chicken', tags: ['dinner'] },
  { title: 'Pancakes', tags: ['breakfast'] },
];

type Asked = { language: string; keep: string[]; recipes: { title: string; tags: string[]; ingredients: string[] }[] };

/** Writes the recipes and opens the page the way a person does. `offline`: the server can't be reached. */
async function openTidy(page: Page, { asked = [], offline = false }: { asked?: Asked[]; offline?: boolean } = {}) {
  await page.route('**/tag-suggestions', async (route) => {
    if (offline) return route.abort();
    const body = route.request().postDataJSON() as Asked;
    asked.push(body);
    const place = (title: string) => body.recipes.findIndex((recipe) => recipe.title === title);
    await route.fulfill({
      json: {
        suggestions: [
          { kind: 'merge', from: 'veggie', to: 'vegetarian' },
          { kind: 'remove', tag: 'dinner', why: 'It fits most of what you cook.' },
          { kind: 'add', tag: 'soup', other: 'suppe', why: 'They are soups.', recipes: [place('Tomato soup'), place('Lemon chicken')] },
        ],
      },
    });
  });
  for (const recipe of recipes) await writeRecipe(page, { ...recipe, ingredients: ['1 onion'], steps: ['Cook.'] });
  await page.goto('/settings');
  await page.getByRole('button', { name: /^Tags/ }).click();
  await page.getByRole('button', { name: 'Tidy up' }).click();
  await expect(page).toHaveURL(/\/tidy-tags$/);
}

const question = (page: Page, text: string) => page.getByText(text, { exact: true });
const answer = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const row = (page: Page, tag: string) => page.getByRole('link', { name: new RegExp(`^${tag} \\d`) });

test('tags are tidied one question at a time, with a way back, and a no is remembered', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  const asked: Asked[] = [];
  await openTidy(page, { asked });
  // What changes the most comes first
  await expect(question(page, 'Take “dinner” off?')).toBeVisible();
  expect(asked[0].recipes[0]).toEqual({ title: 'Pancakes', tags: ['breakfast'], ingredients: ['onion'] });
  await expect(page.getByText('It is on 4 recipes. It fits most of what you cook.')).toBeVisible();
  await expect(page.getByText('and 1 more', { exact: true })).toBeVisible();
  await expect(page.getByText('2 more after this')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go back' })).toHaveCount(0);
  await answer(page, 'Take it off');

  // One recipe left out, and the ticks are still there after going back
  await expect(question(page, 'Does “soup” fit these too?')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Lemon chicken' }).click();
  await answer(page, 'Add the tag');
  await expect(question(page, 'Are “veggie” and “vegetarian” the same?')).toBeVisible();
  await expect(page.getByText('The last one')).toBeVisible();
  await answer(page, 'Go back');
  await expect(question(page, 'Does “soup” fit these too?')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Lemon chicken' })).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Tomato soup' }).click();
  await expect(page.getByRole('button', { name: 'Add the tag' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Tomato soup' }).click();
  await answer(page, 'Add the tag');
  await expect(question(page, 'Are “veggie” and “vegetarian” the same?')).toBeVisible();
  await answer(page, 'Keep both');
  await expect(page.getByText('All tidy')).toBeVisible();

  await page.goto('/tags');
  await expect(row(page, 'soup')).toContainText('2 recipes');
  await expect(row(page, 'veggie')).toContainText('1 recipe');
  await expect(row(page, 'dinner')).toHaveCount(0);

  // Everything left was answered with no, so there is nothing to ask
  await page.getByRole('button', { name: 'Tidy up' }).click();
  await expect(page.getByText('Your tags are tidy')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a whole round is undone at its end', async ({ page }) => {
  test.slow();
  await openTidy(page);
  await expect(question(page, 'Take “dinner” off?')).toBeVisible();
  await answer(page, 'Take it off');
  await expect(question(page, 'Does “soup” fit these too?')).toBeVisible();
  // In a low window the card is scrolled to its end; the next question starts at the page's top again
  await page.setViewportSize({ width: 390, height: 420 });
  const line = async (text: string) => (await page.getByText(text, { exact: true }).boundingBox())!.y;
  const top = await line('1 more after this');
  await page.mouse.move(200, 250);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => line('1 more after this')).toBeLessThan(top - 20);
  // The arrow keys answer on the buttons' sides
  await page.keyboard.press('ArrowRight');
  await expect(question(page, 'Are “veggie” and “vegetarian” the same?')).toBeInViewport();
  await expect.poll(() => line('The last one')).toBeGreaterThan(top - 2);
  await page.keyboard.press('ArrowRight');
  await answer(page, 'Undo everything');
  await expect(page.getByText('Your tags are as they were before.')).toBeVisible();
  await page.goto('/tags');
  await expect(row(page, 'dinner')).toContainText('4 recipes');
  await expect(row(page, 'soup')).toContainText('1 recipe');
  await expect(row(page, 'veggie')).toContainText('1 recipe');
});

test('without a connection the page says so, and tries again', async ({ page }) => {
  test.slow();
  await openTidy(page, { offline: true });
  await expect(page.getByText('Your recipes couldn’t be read')).toBeVisible();
  await page.unroute('**/tag-suggestions');
  await page.route('**/tag-suggestions', (route) => route.fulfill({ status: 429, json: { error: 'limit' } }));
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Not right now')).toBeVisible();
});
