import { expect, test } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

test('search finds recipes by title and ingredient, and says when nothing matches', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  await writeRecipe(page, { title: 'Lemon pasta', ingredients: ['200 g spaghetti', '1 lemon'], steps: ['Cook the pasta.'] });
  await page.goto('/');

  const search = page.getByRole('searchbox', { name: 'Search recipes' });
  await search.fill('coconut');
  await expect(page.getByText(curry.title)).toBeVisible();
  await expect(page.getByText('Lemon pasta')).toHaveCount(0);

  await search.fill('lemn');
  await expect(page.getByText('No recipes for “lemn”')).toBeVisible();
  await expect(page.getByText('Try another word.')).toBeVisible();
  await expect(page.getByText(curry.title)).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear search' }).first().click();
  await expect(search).toHaveValue('');
  await expect(page.getByText(curry.title)).toBeVisible();
  await expect(page.getByText('Lemon pasta')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a row says its rating on the picture, its time written out, and that it has no details yet', async ({ page }) => {
  await writeRecipe(page);
  await page.goto('/');
  await expect(page.getByText('No details yet')).toBeVisible();
  await expect(page.getByRole('img', { name: /of 5 stars/ })).toHaveCount(0);

  await page.getByText(curry.title).click();
  await page.getByRole('radio', { name: '4 of 5 stars' }).click();
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();
  await page.goto(page.url().replace('/recipe/', '/recipe/edit/'));
  await page.getByRole('textbox', { name: /Cook/ }).fill('65');
  await page.getByRole('button', { name: 'Save' }).click();
  // Opened by its address, the form goes to the overview once saved
  await expect(page.getByText('1 hour 5 minutes')).toBeVisible();
  await expect(page.getByRole('img', { name: /4 of 5 stars/ })).toHaveText('4');
  await expect(page.getByText('No details yet')).toHaveCount(0);
});

test('with no recipes yet, the empty state has no button of its own: the page\'s add button adds the first one', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByText('No recipes yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add recipe' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Add recipe' }).click();
  await expect(page).toHaveURL(/\/add/);
  expect(errors).toEqual([]);
});

test('the tabs lead to their pages', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  for (const [tab, path, heading] of [
    ['Cookbooks', /\/cookbooks$/, 'Cookbooks'],
    ['Grocery list', /\/groceries$/, 'Grocery list'],
    ['Settings', /\/settings$/, 'Settings'],
  ] as const) {
    await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole('tab', { name: new RegExp(`^${tab}`) })).toHaveAttribute('aria-selected', 'true');
    if (page.viewportSize()!.width >= 640) await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test('a tab opens where it was left, and choosing it again goes to its start', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  // The saved recipe opens in the Recipes tab (not in a second set of tabs over the form): its tab leads to the overview
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(curry.title)).toBeVisible();
  // A page over the tabs names the tab it goes back to
  await page.getByRole('button', { name: 'Add recipe' }).first().click();
  await expect(page).toHaveURL(/\/add$/);
  await expect(page.getByRole('button', { name: 'Back to My recipes' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to My recipes' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/cookbooks');
  await page.getByRole('button', { name: 'Add cookbook' }).first().click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Weeknight dinners');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page).toHaveURL(/\/cookbook\//);
  const cookbook = page.url();

  // Away to the grocery list and back: the cookbook is still open, in the Cookbooks tab
  const cookbooksTab = page.getByRole('tab', { name: /^Cookbooks/ });
  await page.getByRole('tab', { name: /^Grocery list/ }).click();
  await expect(page).toHaveURL(/\/groceries$/);
  await cookbooksTab.click();
  await expect(page).toHaveURL(cookbook);
  await expect(cookbooksTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Nothing in it yet')).toBeVisible();

  // Its tab again: back to the list of cookbooks
  await cookbooksTab.click();
  await expect(page).toHaveURL(/\/cookbooks$/);
  await expect(page.getByText('Weeknight dinners')).toBeVisible();

  // The recipe is opened in the Recipes tab; leaving and coming back keeps it open there
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await page.getByText(curry.title).click();
  await expect(page.getByRole('heading', { name: curry.title, level: 1 })).toBeVisible();
  const recipe = page.url();
  await page.getByRole('tab', { name: /^Settings/ }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await expect(page).toHaveURL(recipe);
  await expect(page.getByRole('heading', { name: curry.title, level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a cookbook gathers recipes picked from its sheet', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  await writeRecipe(page, { title: 'Lemon pasta', ingredients: ['200 g spaghetti'], steps: ['Cook the pasta.'] });
  await page.goto('/cookbooks');
  await expect(page.getByText('No cookbooks yet')).toBeVisible();
  await page.getByRole('button', { name: 'Add cookbook' }).first().click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Weeknight dinners');
  await page.getByRole('button', { name: 'Create' }).click();

  // Creating it opens it
  await expect(page).toHaveURL(/\/cookbook\//);
  await expect(page.getByText('Nothing in it yet')).toBeVisible();
  await page.getByRole('button', { name: 'Add recipe' }).first().click();
  await page.getByRole('checkbox', { name: curry.title }).click();
  await page.getByRole('button', { name: 'Add 1 recipe' }).click();
  await expect(page.getByRole('button', { name: 'Add 1 recipe' })).toHaveCount(0);

  await expect(page.getByRole('link', { name: curry.title })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lemon pasta' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Cookbooks' }).click();
  await expect(page.getByText('1 recipe').first()).toBeVisible();
  expect(errors).toEqual([]);
});

// On a phone the search is the line at the bottom and its plus adds; on a computer a field under the title, the add
// button by the title
test('the cookbooks can be searched by name, at every width', async ({ page }) => {
  const errors = collectErrors(page);
  // A cookbook's name, as a row of the list: the link the row is. Its page's titles can still be there as the tab comes
  // back (the large one, and from 640px the small copy in the bar, which is no heading)
  const row = (name: string) => page.getByRole('link').filter({ has: page.getByText(name, { exact: true }) });
  await page.goto('/cookbooks');
  for (const name of ['Weeknight dinners', 'Sunday baking']) {
    await page.getByRole('button', { name: 'Add cookbook' }).first().click();
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL(/\/cookbook\//);
    await page.getByRole('tab', { name: 'Cookbooks' }).click();
    await expect(row(name)).toBeVisible();
  }

  const search = page.getByRole('searchbox', { name: 'Search cookbooks' });
  await search.fill('bak');
  await expect(row('Sunday baking')).toBeVisible();
  await expect(row('Weeknight dinners')).toHaveCount(0);

  await search.fill('xyz');
  await expect(page.getByText('No cookbooks for “xyz”')).toBeVisible();

  await page.getByRole('button', { name: 'Clear search' }).last().click();
  await expect(search).toHaveValue('');
  await expect(row('Weeknight dinners')).toBeVisible();
  await expect(row('Sunday baking')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Tab goes from one text field straight into the next', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/cookbooks');
  await page.getByRole('button', { name: 'Add cookbook' }).first().click();
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Weeknight dinners');
  await page.keyboard.press('Tab');
  // Not first onto the field's frame
  await expect(page.getByRole('textbox', { name: 'About it (optional)' })).toBeFocused();
  await page.keyboard.type('Quick ones');
  await expect(page.getByRole('textbox', { name: 'About it (optional)' })).toHaveValue('Quick ones');
  expect(errors).toEqual([]);
});

test('a row and its ⋯ stay lit while its menu opens and closes, without a blink', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 640, 'hover is for a mouse');
  const errors = collectErrors(page);
  await writeRecipe(page);
  await page.goto('/');
  const row = page.locator('[data-hover-row="pill"]').filter({ hasText: curry.title });
  const more = row.getByRole('button', { name: /actions/i });
  await more.hover();
  const fill = () => more.evaluate((button) => getComputedStyle(button).backgroundColor);
  await expect.poll(fill).not.toBe('rgba(0, 0, 0, 0)');

  // Every frame from here on in which the row, its ⋯ or the round fill behind it isn't there
  await row.evaluate((element) => {
    const clear = 'rgba(0, 0, 0, 0)';
    const button = [...element.querySelectorAll('[role="button"]')].pop()!;
    const reveal = element.querySelector('[data-hover-reveal]') ?? button.parentElement!;
    const blinks: string[] = [];
    Object.assign(window, { blinks });
    const look = () => {
      const lit = [element, ...element.children].some((part) => getComputedStyle(part).backgroundColor !== clear);
      if (!lit) blinks.push('row');
      if (getComputedStyle(button).backgroundColor === clear) blinks.push('button fill');
      if (getComputedStyle(reveal).opacity !== '1') blinks.push('button');
      requestAnimationFrame(look);
    };
    look();
  });
  const { x, y, width, height } = (await more.boundingBox())!;
  for (let round = 0; round < 2; round++) {
    await page.mouse.click(x + width / 2, y + height / 2);
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    await page.waitForTimeout(300);
    // The mouse is still over the ⋯, on the menu's backdrop: this closes it
    await page.mouse.click(x + width / 2, y + height / 2);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await page.waitForTimeout(200);
  }
  expect(await page.evaluate(() => (window as unknown as { blinks: string[] }).blinks)).toEqual([]);

  // Left with the mouse elsewhere, the row lets go
  await page.mouse.click(x + width / 2, y + height / 2);
  // The menu opens a moment after the click (its place is measured first): until then a click elsewhere lands on the page
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
  await page.mouse.move(x - 300, y + 300);
  await page.mouse.click(x - 300, y + 300);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect.poll(fill).toBe('rgba(0, 0, 0, 0)');
  expect(errors).toEqual([]);
});

test('a long list has its last recipe at its end, and as many rows as were scrolled past', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  // Two hundred more, straight into the device's storage, older than the one written
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open('recipebuddy');
      request.onsuccess = () => done(request.result);
    });
    await new Promise<void>((done) => {
      const transaction = database.transaction('recipes', 'readwrite');
      const recipes = transaction.objectStore('recipes');
      const all = recipes.getAll();
      all.onsuccess = () => {
        for (let index = 1; index <= 200; index += 1) {
          recipes.put({ ...all.result[0], id: crypto.randomUUID(), title: `Recipe number ${index}`, updatedAt: new Date(Date.UTC(2020, 0, 1) - index * 60_000).toISOString() });
        }
      };
      transaction.oncomplete = () => done();
    });
    database.close();
  });
  await page.goto('/');
  await expect(page.getByText('Recipe number 1', { exact: true })).toBeVisible();
  // Only what is on the screen and a little more is there at first
  await expect(page.getByText('Recipe number 200', { exact: true })).toHaveCount(0);

  // The page is as long as with every row, so its end is the last recipe
  const scroller = page.locator('[data-page-scroll="true"]:visible').first();
  const length = await scroller.evaluate((element) => element.scrollHeight);
  await scroller.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(page.getByText('Recipe number 200', { exact: true })).toBeInViewport();
  expect(Math.abs((await scroller.evaluate((element) => element.scrollHeight)) - length)).toBeLessThan(40);

  // A search still looks through all of them
  await page.getByRole('searchbox', { name: 'Search recipes' }).fill('number 137');
  await expect(page.getByText('Recipe number 137', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a row\'s menu is simply there and simply gone: neither its dots nor its card move', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  await page.goto('/');
  const button = page.getByRole('button', { name: `Actions for “${curry.title}”` });
  await button.hover();
  // From before the press until well after the menu has closed: every size the dots and the card were drawn at, and how
  // visible the card was
  const seen = page.evaluate(
    (label) =>
      new Promise<{ dots: number[]; heights: number[]; opacities: string[] }>((resolve) => {
        const dots = document.querySelector(`[aria-label="${label}"] svg`)!;
        const all = { dots: new Set<number>(), heights: new Set<number>(), opacities: new Set<string>() };
        const start = performance.now();
        const look = () => {
          all.dots.add(dots.getBoundingClientRect().width);
          const card = document.querySelector('[role="menu"]');
          if (card) {
            all.heights.add(Math.round(card.getBoundingClientRect().height));
            all.opacities.add(getComputedStyle(card).opacity);
          }
          if (performance.now() - start < 2000) requestAnimationFrame(look);
          else resolve({ dots: [...all.dots], heights: [...all.heights], opacities: [...all.opacities] });
        };
        look();
      }),
    `Actions for “${curry.title}”`,
  );
  await button.click();
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toHaveCount(0);

  const { dots, heights, opacities } = await seen;
  expect(dots).toHaveLength(1);
  expect(heights).toHaveLength(1);
  expect(opacities).toEqual(['1']);
  expect(errors).toEqual([]);
});

test('the add button slides back in beside the search, solid and never over it, when the search is left', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'from 640px the search is at the top, without the add button beside it');
  const errors = collectErrors(page);
  await writeRecipe(page);
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search recipes' });
  const add = page.getByRole('button', { name: 'Add recipe' });
  await expect(add).toBeVisible();
  const place = (await add.boundingBox())!;
  await search.click();
  // Aside: a screen reader doesn't find it, and the line has the whole width
  await expect(add).toHaveCount(0);
  await page.waitForTimeout(400);
  // Every way it is drawn from leaving the search on: how visible, where, and where the line beside it ends
  const seen = page.evaluate(
    () =>
      new Promise<{ opacity: number; x: number; lineEnd: number }[]>((resolve) => {
        const button = document.querySelector('[aria-label="Add recipe"]')!;
        const line = document.activeElement!.closest('[data-field-frame]')!;
        const all: { opacity: number; x: number; lineEnd: number }[] = [];
        const start = performance.now();
        const look = () => {
          let opacity = 1;
          for (let element: Element | null = button; element; element = element.parentElement) opacity *= Number(getComputedStyle(element).opacity);
          all.push({ opacity, x: button.getBoundingClientRect().x, lineEnd: line.getBoundingClientRect().right });
          if (performance.now() - start < 1000) requestAnimationFrame(look);
          else resolve(all);
        };
        look();
      }),
  );
  await search.press('Escape');
  const frames = await seen;
  expect([...new Set(frames.map((frame) => frame.opacity))]).toEqual([0, 1]);
  const back = frames.filter((frame) => frame.opacity > 0);
  // It is seen on its way, only ever moving in, beside the line all along, and ends where it was
  expect(back.some((frame) => frame.x > place.x + 2 && frame.x < 390)).toBe(true);
  back.forEach((frame, index) => {
    if (index > 0) expect(frame.x).toBeLessThanOrEqual(back[index - 1].x + 0.5);
    expect(frame.x).toBeGreaterThanOrEqual(frame.lineEnd);
  });
  expect(Math.abs(back[back.length - 1].x - place.x)).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test('a row\'s ⋯ is a button of its own that isn\'t disabled, and while selecting its place ticks the row', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  await writeRecipe(page, { title: 'Lemon pasta', ingredients: ['1 lemon'], steps: ['Cook the pasta.'] });
  await page.goto('/');
  const more = page.getByRole('button', { name: `Actions for “${curry.title}”` });
  // Enabled counts what is around it as well (aria-disabled), as a screen reader does
  await expect(more).toBeEnabled();
  const other = page.getByRole('button', { name: 'Actions for “Lemon pasta”' });
  await other.hover();
  const place = (await other.boundingBox())!;
  await more.click();
  await page.getByRole('menuitem', { name: 'Select multiple' }).click();

  // The rows are checkboxes now, and their ⋯ are gone for a screen reader
  await expect(other).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: curry.title })).toBeChecked();
  const row = page.getByRole('checkbox', { name: 'Lemon pasta' });
  await expect(row).not.toBeChecked();
  // The menu fades out first, and a tap until then does nothing
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.waitForTimeout(100);
  for (const ticked of [true, false]) {
    await page.mouse.click(place.x + place.width / 2, place.y + place.height / 2);
    await expect(row).toBeChecked({ checked: ticked });
  }

  await page.getByRole('button', { name: 'Cancel' }).first().click();
  await expect(more).toBeEnabled();
  expect(errors).toEqual([]);
});

test('rating a recipe or writing a note leaves it where it is in the list', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  const older = page.url();
  await writeRecipe(page, { title: 'Lemon pasta', ingredients: ['200 g spaghetti', '1 lemon'], steps: ['Cook the pasta.'] });

  await page.goto(older);
  await page.getByRole('radio', { name: '4 of 5 stars' }).click();
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByRole('textbox').last().fill('Half the oil next time.');
  await page.getByRole('button', { name: 'Save notes' }).click();
  await expect(page.getByText('Half the oil next time.')).toBeVisible();
  // The note kept the rating
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();

  await page.goto('/');
  const top = async (title: string) => (await page.getByText(title).first().boundingBox())!.y;
  await expect(page.getByText(curry.title).first()).toBeVisible();
  await expect(page.getByText('Lemon pasta').first()).toBeVisible();
  expect(await top('Lemon pasta')).toBeLessThan(await top(curry.title));
  expect(errors).toEqual([]);
});
