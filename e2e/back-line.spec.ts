import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, writeRecipe, type TestRecipe } from './helpers';

// Long enough to scroll its title away, at both widths
const longCurry: TestRecipe = {
  title: 'Butter bean curry',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} tbsp spice number ${index + 1}`),
  steps: Array.from({ length: 8 }, (_, index) => `Step ${index + 1}: stir, taste and let it simmer for a few more minutes.`),
};

/**
 * Whether the page's name is in the line beside the way back (not only its large title further down). Until it joins,
 * the line has no name. Measured against the way back's button, not the window: a click while a sheet moves can make
 * Playwright scroll the page's frame a little, which moves the whole line.
 */
async function nameInLine(page: Page, name: string, back: string) {
  return page.evaluate(
    ({ text, back }) => {
      const button = Array.from(document.querySelectorAll<HTMLElement>(`[aria-label="${back}"]`)).find(
        (element) => element.getBoundingClientRect().width > 0 && getComputedStyle(element).visibility === 'visible',
      );
      if (!button) return false;
      const line = button.getBoundingClientRect();
      return Array.from(document.querySelectorAll<HTMLElement>('div')).some((element) => {
        if (element.childElementCount || element.textContent !== text) return false;
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.top >= line.top &&
          box.bottom <= line.bottom &&
          getComputedStyle(element).visibility === 'visible' &&
          !element.closest('[aria-hidden="true"]')
        );
      });
    },
    { text: name, back },
  );
}

/** Scrolls the page with this title (the document itself doesn't scroll on the web). */
async function scrollPage(page: Page, title: string, y: number) {
  await page.evaluate(
    ({ title, to }) => {
      const scrollers = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]'));
      // The page shown, not a hidden tab's or one under it in its stack, which are still laid out
      const shown = scrollers.find(
        (element) =>
          getComputedStyle(element).visibility === 'visible' &&
          element.getBoundingClientRect().width > 0 &&
          Array.from(element.querySelectorAll('[role="heading"]')).some((heading) => heading.textContent === title),
      );
      if (shown) shown.scrollTop = to;
    },
    { title, to: y },
  );
  // The name fades in over a few frames
  await page.waitForTimeout(400);
}

test('a page deeper than a tab starts with the way back, and its name joins the line once scrolled', async ({ page }) => {
  const errors = collectErrors(page);
  const phone = test.info().project.name === 'phone';
  await writeRecipe(page, longCurry);

  // A cookbook with the recipe in it
  await page.goto('/cookbooks');
  await page.getByRole('button', { name: 'Add cookbook' }).first().click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Weeknight dinners');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page).toHaveURL(/\/cookbook\//);
  const cookbook = page.url();
  // Its way back is the list of cookbooks
  await expect(page.getByRole('button', { name: 'Back to Cookbooks' })).toBeVisible();
  await page.getByRole('button', { name: 'Add recipe' }).first().click();
  // Once the sheet is up (its button at its foot all in view): a click while a sheet slides makes Playwright scroll the
  // page's frame to reach what it clicks, which moves the line out of the window
  await expect(page.getByRole('button', { name: 'Nothing selected' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('checkbox', { name: longCurry.title }).click();
  await page.getByRole('button', { name: 'Add 1 recipe' }).click();
  // And once it has gone again
  await expect(page.getByRole('button', { name: 'Add 1 recipe' })).toBeHidden();
  await page.waitForTimeout(500);
  await page.getByRole('link', { name: longCurry.title }).click();
  await expect(page).toHaveURL(/\/recipe\//);

  // The recipe leads back to the cookbook; from 900px the whole way is there, the cookbooks too
  await expect(page.getByRole('button', { name: 'Back to Weeknight dinners' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cookbooks', exact: true })).toHaveCount(phone ? 0 : 1);
  // Its name joins the line once the title has scrolled under it, and goes again with the title back
  await expect.poll(() => nameInLine(page, longCurry.title, 'Back to Weeknight dinners')).toBe(false);
  await scrollPage(page, longCurry.title, 2000);
  await expect.poll(() => nameInLine(page, longCurry.title, 'Back to Weeknight dinners')).toBe(true);
  await scrollPage(page, longCurry.title, 0);
  await expect.poll(() => nameInLine(page, longCurry.title, 'Back to Weeknight dinners')).toBe(false);

  if (phone) {
    // One step back: the cookbook
    await page.getByRole('button', { name: 'Back to Weeknight dinners' }).click();
    await expect(page).toHaveURL(cookbook);
  } else {
    // A step further back leaves both pages behind
    await page.getByRole('button', { name: 'Cookbooks', exact: true }).click();
    await expect(page).toHaveURL(/\/cookbooks$/);
  }
  expect(errors).toEqual([]);
});

test('a cookbook opened from a recipe leads back to the cookbooks, not to the recipe', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  const recipe = page.url();
  // Into two cookbooks, from the recipe's own menu
  for (const name of ['Weeknight dinners', 'Christmas']) {
    await page.getByRole('button', { name: 'More actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Add to cookbook' }).click();
    await page.getByRole('button', { name: 'New cookbook' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await page.getByRole('button', { name: 'Create' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('link', { name })).toBeVisible();
    await page.waitForTimeout(500);
  }
  const step = (name: string) => page.getByRole('button', { name, exact: true });

  // Opened afresh, so the Cookbooks tab has never been shown
  await page.goto(recipe);
  await page.getByRole('link', { name: 'Weeknight dinners' }).click();
  await expect(page).toHaveURL(/\/cookbook\//);
  await expect(page.getByRole('heading', { name: 'Weeknight dinners', level: 1 })).toBeVisible();
  await expect(step('Back to Cookbooks')).toBeVisible();
  await expect(step('My recipes')).toHaveCount(0);
  await expect(step(`Back to ${curry.title}`)).toHaveCount(0);

  // From there into the recipe and to its cookbook again: back to the page already open, not a second one
  await page.getByRole('link', { name: curry.title }).click();
  await expect(step('Back to Weeknight dinners')).toBeVisible();
  await page.getByRole('link', { name: 'Weeknight dinners' }).click();
  await expect(page).toHaveURL(/\/cookbook\//);
  await expect(step('Back to Cookbooks')).toBeVisible();
  await expect(step('Weeknight dinners')).toHaveCount(0);

  // And to its other cookbook: beside the first, not under it
  await page.getByRole('link', { name: curry.title }).click();
  await page.getByRole('link', { name: 'Christmas' }).click();
  await expect(page.getByRole('heading', { name: 'Christmas', level: 1 })).toBeVisible();
  await expect(step('Back to Cookbooks')).toBeVisible();
  await expect(step('Weeknight dinners')).toHaveCount(0);

  // The recipe stayed open in the Recipes tab
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await expect(page).toHaveURL(recipe);
  await expect(step('Back to My recipes')).toBeVisible();

  // The browser's own back is still where one was before
  await page.getByRole('link', { name: 'Weeknight dinners' }).click();
  await expect(page).toHaveURL(/\/cookbook\//);
  await page.goBack();
  await expect(page).toHaveURL(recipe);
  await expect(page.getByRole('heading', { name: curry.title, level: 1 })).toBeVisible();

  expect(errors).toEqual([]);
});

test('a recipe opened from its address leads back to the recipes', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  const recipe = page.url();
  await page.goto(recipe);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Back to My recipes' }).click();
  // The overview (it may keep the recipe's id as a search parameter)
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  await expect(page.getByRole('heading', { name: 'My recipes', level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a page over the tabs leads back to the page it was opened from, and the form takes Add recipe\'s place', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Add recipe' }).first().click();
  await expect(page).toHaveURL(/\/add/);
  await expect(page.getByRole('button', { name: 'Back to My recipes' })).toBeVisible();
  await page.getByText('Write it yourself', { exact: true }).first().click();
  await expect(page).toHaveURL(/\/recipe\/new/);
  // Add recipe gives its place to the form, so its way back is the recipes
  await expect(page.getByRole('button', { name: 'Back to My recipes' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to Add recipe' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to My recipes' }).click();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  expect(errors).toEqual([]);
});

test('a page of Settings leads back to Settings, also when opened from its address', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/settings');
  await page.getByText('Credits', { exact: true }).click();
  await expect(page).toHaveURL(/\/credits/);
  await page.getByRole('button', { name: 'Back to Settings' }).click();
  await expect(page).toHaveURL(/\/settings/);
  await page.goto('/credits');
  await page.getByRole('button', { name: 'Back to Settings' }).click();
  await expect(page).toHaveURL(/\/settings/);
  expect(errors).toEqual([]);
});

/** Where the page shown has its large title and its sheet's edge, from the window's top. */
async function heights(page: Page, title: string) {
  const heading = page.getByRole('heading', { name: title, level: 1 }).filter({ visible: true });
  await expect(heading).toBeVisible();
  const top = (await heading.boundingBox())!.y;
  const sheet = await page.evaluate(() => {
    const edges = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll] div'))
      .filter((element) => element.checkVisibility({ visibilityProperty: true }) && getComputedStyle(element).borderTopLeftRadius === '32px')
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width === window.innerWidth && box.height > 300);
    return edges[0]?.top;
  });
  // To a tenth of a pixel: a tab's title is tilted by 0.02° (`ShrinkingTitle`), so its box starts 0.03px higher
  return { title: Math.round(top * 10) / 10, sheet };
}

test('the title and the sheet stay where they are between a tab and a page in it', async ({ page }) => {
  const errors = collectErrors(page);
  const phone = test.info().project.name === 'phone';
  await page.goto('/cookbooks');
  await page.getByRole('button', { name: 'Add cookbook' }).first().click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Soups');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page).toHaveURL(/\/cookbook\//);
  const expected = phone ? { title: 48, sheet: 104 } : { title: 60, sheet: 124 };
  await expect.poll(() => heights(page, 'Soups')).toEqual(expected);

  // The way back has an arrow only on a phone; without it its words start on the title's edge
  const back = page.getByRole('button', { name: 'Back to Cookbooks' });
  if (phone) {
    await expect(back.locator('svg').first()).toBeVisible();
  } else {
    await expect(back.locator('svg')).toHaveCount(0);
    const words = (await back.getByText('Cookbooks').boundingBox())!;
    const title = (await page.getByRole('heading', { name: 'Soups', level: 1 }).boundingBox())!;
    expect(Math.abs(words.x - title.x)).toBeLessThan(1);
  }

  await back.click();
  await expect(page).toHaveURL(/\/cookbooks$/);
  await expect.poll(() => heights(page, 'Cookbooks')).toEqual(expected);
  expect(errors).toEqual([]);
});
