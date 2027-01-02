// Shared steps of the flow tests. Every test starts on an empty device: a fresh browser context has its own IndexedDB
// and localStorage, and the app is signed out, so nothing reaches the server.
import { expect, type Page } from '@playwright/test';

/** Errors the page throws or logs; a test ends by expecting none. Server routes without keys here answer 503. */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text());
  });
  return errors;
}

export type TestRecipe = { title: string; ingredients: string[]; steps: string[]; tags?: string[] };

export const curry: TestRecipe = {
  title: 'Butter bean curry',
  ingredients: ['2 tbsp olive oil', '1 onion, sliced', '400 ml coconut milk'],
  steps: ['Soften the onion in the olive oil for 5 minutes.', 'Add the coconut milk and simmer.'],
};

/** Writes a recipe by hand through the form, the way a person types it (Enter moves on), and saves it. */
export async function writeRecipe(page: Page, recipe: TestRecipe = curry) {
  await page.goto('/recipe/new');
  await page.getByRole('textbox', { name: 'Title' }).fill(recipe.title);
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  for (const [index, line] of recipe.ingredients.entries()) {
    await page.keyboard.type(line);
    if (index < recipe.ingredients.length - 1) await page.keyboard.press('Enter');
  }
  await page.getByRole('button', { name: 'Add step' }).click();
  for (const [index, text] of recipe.steps.entries()) {
    // A very long step goes in at once, as pasted: typed key by key it takes most of a minute
    if (text.length > 200) await page.keyboard.insertText(text);
    else await page.keyboard.type(text);
    if (index < recipe.steps.length - 1) await page.keyboard.press('Enter');
  }
  if (recipe.tags?.length) {
    // A comma adds each tag as a chip
    await page.getByRole('textbox', { name: 'Tags' }).click();
    await page.keyboard.type(`${recipe.tags.join(', ')},`);
  }
  // A long form also has its Save floating at the bottom on a computer: either saves
  await page.getByRole('button', { name: 'Save recipe' }).first().click();
  await expect(page).toHaveURL(/\/recipe\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: recipe.title, level: 1 })).toBeVisible();
}

/**
 * Waits until the recipe's rating is in the browser's storage. The stars show a press before it is stored, and loading
 * a page anew right then (`goto`, `reload`) would cut the write off.
 */
export async function ratingStored(page: Page, title: string, rating: number | null) {
  await expect
    .poll(() =>
      page.evaluate(async (wanted) => {
        const name = (await indexedDB.databases()).map((each) => each.name ?? '').find((each) => each.startsWith('recipebuddy'))!;
        const done = <T>(request: IDBRequest<T>) =>
          new Promise<T>((resolve, reject) => {
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
        const database = await done(indexedDB.open(name));
        const recipes: { title: string; rating?: number | null }[] = await done(database.transaction('recipes').objectStore('recipes').getAll());
        database.close();
        return recipes.find((recipe) => recipe.title === wanted)?.rating ?? null;
      }, title),
    )
    .toBe(rating);
}
