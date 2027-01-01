import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, ratingStored, writeRecipe } from './helpers';

const pasta = { title: 'Lemon pasta', ingredients: ['200 g spaghetti', '1 lemon', '2 onions'], steps: ['Cook the pasta.'], tags: ['quick'] };
const openButton = 'Filters';
const changeButton = 'Change filters';

/** The filter button at the end of the search, by the name it has with or without filters on. */
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

const row = (page: Page, title: string) => page.getByText(title, { exact: true }).filter({ visible: true }).first();

/** The filters' sheet, the same on a phone and a computer. */
const filters = (page: Page) => page.getByRole('dialog').filter({ has: page.getByText('Ingredients', { exact: true }) }).last();

/** Closes them with the button that keeps count. */
async function close(page: Page, show: string) {
  await page.getByRole('button', { name: show }).click();
  await expect(page.getByPlaceholder('Find an ingredient')).toHaveCount(0);
}

test('recipes are filtered by stars, an ingredient and a tag, the sentence says so, and Clear filters clears it', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, curry);
  await writeRecipe(page, pasta);
  await page.getByRole('radio', { name: '4 of 5 stars' }).click();
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();
  await ratingStored(page, pasta.title, 4);
  await page.goto('/');
  await expect(row(page, curry.title)).toBeVisible();

  await button(page, openButton).click();
  await expect(filters(page)).toBeVisible();
  // Both have onions, one written "onion", the other "onions"
  const find = page.getByPlaceholder('Find an ingredient');
  await find.fill('oni');
  await page.getByRole('button', { name: /^onions?$/ }).click();
  await expect(find).toHaveValue('');
  await expect(find).toBeFocused();
  await expect(page.getByRole('button', { name: 'Show 2 recipes' })).toBeVisible();
  // Three stars or more: only the pasta is rated
  await page.getByRole('radio', { name: '3 of 5 stars' }).click();
  await page.getByRole('button', { name: 'quick', exact: true }).click();
  // The list behind stays as it is until the button is pressed
  await expect(page.getByRole('button', { name: 'Show 1 recipe' })).toBeVisible();
  await expect(page.getByText(curry.title, { exact: true })).not.toHaveCount(0);
  await close(page, 'Show 1 recipe');

  const sentence = page.getByText(/^I’m looking for something with onions?, with 3.stars or more, tagged quick\.$/);
  await expect(sentence).toBeVisible();
  await expect(row(page, pasta.title)).toBeVisible();
  await expect(page.getByText(curry.title, { exact: true })).toHaveCount(0);

  // The same button opens them again with what is chosen; a time asked for leaves out a recipe without one
  await button(page, changeButton).click();
  await expect(page.getByRole('button', { name: 'quick', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '30 min', exact: true }).click();
  await close(page, 'No recipes like that');
  await expect(page.getByText('Fewer filters find more.')).toBeVisible();

  // Cleared in the sheet
  await button(page, changeButton).click();
  await filters(page).getByRole('button', { name: 'Clear filters' }).click();
  // Nothing counts before the button is pressed
  await expect(page.getByText('Fewer filters find more.')).toBeAttached();
  await close(page, 'Show 2 recipes');
  await expect(row(page, curry.title)).toBeVisible();
  await expect(row(page, pasta.title)).toBeVisible();
  await expect(button(page, openButton)).toBeVisible();
  // Nothing chosen, nothing said over the recipes
  await expect(page.getByText(/^I’m looking for/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('an ingredient no recipe has says so, and Escape closes the filters', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await writeRecipe(page, curry);
  await page.goto('/');
  await button(page, openButton).click();
  const find = page.getByPlaceholder('Find an ingredient');
  await find.fill('lasagne');
  await expect(page.getByText('None of your recipes use that.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(find).toHaveCount(0);
  await expect(row(page, curry.title)).toBeVisible();

  // With a keyboard on a computer, the focus is on the filter button again, whatever was chosen
  if (testInfo.project.name === 'computer') {
    await button(page, openButton).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'onion', exact: true }).click();
    await page.keyboard.press('Escape');
    // Closed without the button, so nothing is filtered
    await expect(button(page, openButton)).toBeFocused();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'onion', exact: true }).click();
    await page.getByRole('button', { name: 'Show 1 recipe' }).focus();
    await page.keyboard.press('Enter');
    await expect(button(page, changeButton)).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('the cross after the sentence clears the filters at once', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, curry);
  await writeRecipe(page, pasta);
  await page.goto('/');
  await button(page, openButton).click();
  await page.getByRole('button', { name: 'quick', exact: true }).click();
  await close(page, 'Show 1 recipe');
  await expect(page.getByText(curry.title, { exact: true })).toHaveCount(0);
  await button(page, 'Clear filters').click();
  await expect(row(page, curry.title)).toBeVisible();
  await expect(page.getByText(/^I’m looking for/)).toHaveCount(0);
  await expect(button(page, openButton)).toBeVisible();
  expect(errors).toEqual([]);
});

test('the tabs stay where they are as a sheet comes and goes', async ({ page }) => {
  await writeRecipe(page, curry);
  await page.goto('/');
  await expect(button(page, openButton)).toBeVisible();
  await page.waitForTimeout(500);
  // Every place and opacity the tabs are drawn at, frame by frame
  await page.evaluate(() => {
    const seen = new Set<string>();
    (window as unknown as { tabsSeen: Set<string> }).tabsSeen = seen;
    const look = () => {
      const bar = document.querySelector('[role="tablist"]');
      let opacity = 1;
      for (let at: Element | null = bar; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
      seen.add(bar ? `${Math.round(bar.getBoundingClientRect().top)} ${opacity}` : 'none');
      requestAnimationFrame(look);
    };
    look();
  });
  await button(page, openButton).click();
  await expect(filters(page)).toBeVisible();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(filters(page)).toBeHidden();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as unknown as { tabsSeen: Set<string> }).tabsSeen.size)).toBe(1);
});

test('a sheet is dragged down with the mouse without selecting its text', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'only a sheet from the bottom is dragged');
  const errors = collectErrors(page);
  await writeRecipe(page, curry);
  await page.goto('/');
  await button(page, openButton).click();
  const heading = filters(page).getByText('What are you looking for?');
  await expect(heading).toBeVisible();
  // Once it has come up, its top is right over the heading
  await page.waitForTimeout(600);
  const box = (await heading.boundingBox())!;
  // Held by the heading, and at once faster than the sheet follows: past what it was held by
  await page.mouse.move(120, box.y + 12);
  await page.mouse.down();
  await page.mouse.move(125, box.y + 90);
  await page.mouse.move(150, box.y + 172, { steps: 5 });
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
  // The sheet has come along with the mouse
  expect((await heading.boundingBox())!.y - box.y).toBeGreaterThan(140);
  await page.mouse.up();
  await expect(heading).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a flick down the top of the sheet carries it on out of the window, without stopping where the finger let go', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Only a sheet from the bottom can be swiped down');
  await writeRecipe(page, curry);
  await page.goto('/');
  await button(page, openButton).click();
  const heading = page.getByText('What are you looking for?', { exact: true });
  await expect(heading).toBeVisible();
  await page.waitForTimeout(500);
  const box = (await heading.boundingBox())!;
  // Where the heading is in every frame from the moment the mouse lets go
  await heading.evaluate((element) => {
    const seen: { time: number; y: number }[] = [];
    Object.assign(window, { seen });
    window.addEventListener(
      'mouseup',
      () => {
        const from = performance.now();
        const frame = () => {
          if (element.isConnected) seen.push({ time: performance.now() - from, y: element.getBoundingClientRect().y });
          if (performance.now() - from < 1000) requestAnimationFrame(frame);
        };
        frame();
      },
      { capture: true },
    );
  });
  const x = box.x + 20;
  const y = box.y - 16;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 6; step += 1) await page.mouse.move(x, y + step * 15);
  await page.mouse.up();
  await expect(heading).toHaveCount(0);
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => (window as unknown as { seen: { time: number; y: number }[] }).seen);
  // Never back up, and down out of the window rather than only part of the way
  for (let index = 1; index < seen.length; index += 1) expect(seen[index].y).toBeGreaterThanOrEqual(seen[index - 1].y - 1);
  expect(seen[seen.length - 1].y).toBeGreaterThan(box.y + 250);
  // The list is as it was, and the sheet opens again where it belongs
  await expect(row(page, curry.title)).toBeVisible();
  await button(page, openButton).click();
  await expect(heading).toBeVisible();
  await page.waitForTimeout(500);
  expect(Math.abs((await heading.boundingBox())!.y - box.y)).toBeLessThan(2);
});
