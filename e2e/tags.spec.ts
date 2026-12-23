import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

const pasta = { title: 'Lemon pasta', ingredients: ['200 g spaghetti', '1 lemon'], steps: ['Cook the pasta.'], tags: ['vegetarian'] };

/** A row of the Tags page: the tag, then how many recipes have it. */
const row = (page: Page, tag: string) => page.getByRole('link', { name: new RegExp(`^${tag} \\d`) });

test('a tag is renamed, merged and deleted on every recipe from Settings, with Undo, and the overview keeps its order', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, { ...curry, tags: ['veggie', 'quick'] });
  await writeRecipe(page, pasta);

  await page.goto('/settings');
  await page.getByRole('button', { name: /^Tags/ }).click();
  await expect(page).toHaveURL(/\/tags$/);
  await expect(row(page, 'quick')).toBeVisible();
  await expect(row(page, 'vegetarian')).toBeVisible();
  await expect(row(page, 'veggie')).toBeVisible();

  // Another tag's name merges the two, and says so first
  await row(page, 'veggie').click();
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Vegetarian');
  await expect(page.getByText('“vegetarian” is already on 1 recipe. They become one tag.')).toBeVisible();
  await page.getByRole('button', { name: 'Merge tags' }).click();
  await expect(page.getByText('Tags merged')).toBeVisible();
  await expect(row(page, 'veggie')).toHaveCount(0);
  await expect(row(page, 'vegetarian')).toContainText('2 recipes');

  // Undo puts it back as it was
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row(page, 'veggie')).toBeVisible();
  await expect(row(page, 'vegetarian')).toContainText('1 recipe');

  // A new name, with Return
  await row(page, 'quick').click();
  await name.fill('fast');
  await name.press('Enter');
  await expect(page.getByText('Tag renamed')).toBeVisible();
  await expect(row(page, 'quick')).toHaveCount(0);
  await expect(row(page, 'fast')).toBeVisible();

  // Deleting takes it off the recipe, which stays
  await row(page, 'fast').click();
  await page.getByRole('button', { name: 'Delete tag' }).click();
  await expect(page.getByText('Tag deleted')).toBeVisible();
  await expect(row(page, 'fast')).toHaveCount(0);

  // Changing tags isn't editing the recipes: the overview keeps the newest first
  await page.goto('/');
  // The pasta was written last and its tags weren't changed after; the curry's were
  const titles = page.getByText(new RegExp(`^(${pasta.title}|${curry.title})$`));
  await expect(titles.first()).toHaveText(pasta.title);
  await page.getByText(curry.title).first().click();
  const recipeTags = page.getByLabel('Tags', { exact: true });
  await expect(recipeTags.getByText('veggie', { exact: true })).toBeVisible();
  await expect(recipeTags.getByText('fast', { exact: true })).toHaveCount(0);
  await expect(recipeTags.getByText('quick', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** Holds what `locator` finds the way a finger does on a touch screen, or with a long click where there is a mouse. */
async function hold(page: Page, locator: ReturnType<Page['locator']>) {
  await locator.scrollIntoViewIfNeeded();
  // The page's scroll settles a moment after the jump, and a press that a scroll runs into is let go, as a finger's would be.
  await page.evaluate(
    () =>
      new Promise<void>((settled) => {
        let quiet = setTimeout(done, 400);
        function done() {
          document.removeEventListener('scroll', moved, true);
          settled();
        }
        function moved() {
          clearTimeout(quiet);
          quiet = setTimeout(done, 400);
        }
        document.addEventListener('scroll', moved, true);
      }),
  );
  const box = (await locator.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.waitForTimeout(800);
    // A phone's browser takes a held finger as a long press, so no click follows as it lifts. Lifted here with touchEnd,
    // the desktop browser adds one, which lands on whatever is under the finger by then (a sheet's backdrop)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    return;
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
}

test('holding a tag on a recipe page opens its sheet, and the change is made on every recipe', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, { ...curry, tags: ['veggie'] });
  await writeRecipe(page, { ...pasta, tags: ['veggie', 'quick'] });

  // The recipe written last is open: its tags are at the end of its ingredients
  const recipeTags = page.getByLabel('Tags', { exact: true });
  await hold(page, recipeTags.getByText('veggie', { exact: true }));
  await expect(page.getByText('On 2 recipes. A new name changes it on each.')).toBeVisible();
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('green');
  await page.getByRole('button', { name: 'Rename' }).click();
  await expect(page.getByText('Tag renamed')).toBeVisible();
  await expect(recipeTags.getByText('green', { exact: true })).toBeVisible();
  await expect(recipeTags.getByText('veggie', { exact: true })).toHaveCount(0);

  // The other recipe has it too
  await page.goto('/');
  await page.getByText(curry.title).first().click();
  await expect(page.getByLabel('Tags', { exact: true }).getByText('green', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('holding a tag in the overview’s filters opens its sheet, a chosen one follows the new name, and Undo puts it back', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, { ...curry, tags: ['veggie'] });
  await writeRecipe(page, pasta);
  await page.goto('/');

  await page.getByRole('button', { name: 'What do you feel like?' }).click();
  await page.getByRole('button', { name: 'veggie', exact: true }).click();
  await page.getByRole('button', { name: 'Show 1 recipe' }).click();
  await expect(page.getByText(pasta.title)).toHaveCount(0);
  await page.getByRole('button', { name: 'I’m looking for something tagged veggie.' }).click();

  // The filters go, and the tag's sheet comes
  await hold(page, page.getByRole('button', { name: 'veggie', exact: true }));
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name).toBeVisible();
  await expect(page.getByPlaceholder('Find an ingredient')).toHaveCount(0);
  await name.fill('vegetarian');
  await page.getByRole('button', { name: 'Merge tags' }).click();
  await expect(page.getByText('Tags merged')).toBeVisible();

  // Still filtering, now by the tag it became: both recipes have it
  await expect(page.getByRole('button', { name: 'I’m looking for something tagged vegetarian.' })).toBeVisible();
  await expect(page.getByText(pasta.title).first()).toBeVisible();
  await expect(page.getByText(curry.title).first()).toBeVisible();

  // Undo puts the tags and the chosen filter back as they were
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'I’m looking for something tagged veggie.' })).toBeVisible();
  await expect(page.getByText(pasta.title)).toHaveCount(0);
  expect(errors).toEqual([]);
});
