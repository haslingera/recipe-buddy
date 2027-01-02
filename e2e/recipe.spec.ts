import { expect, test } from '@playwright/test';

import { collectErrors, curry, ratingStored, writeRecipe } from './helpers';

test('write a recipe by hand, find it in the overview, still there after a reload', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  for (const line of ['olive oil', 'onion, sliced', 'coconut milk']) await expect(page.getByText(line, { exact: false }).first()).toBeVisible();
  await expect(page.getByText(curry.steps[0])).toBeVisible();

  await page.goto('/');
  await expect(page.getByText(curry.title)).toBeVisible();
  await page.reload();
  await expect(page.getByText(curry.title)).toBeVisible();
  expect(errors).toEqual([]);
});

test('servings scale the amounts; ticks, servings and rating survive a reload', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  await page.getByRole('button', { name: 'One serving more' }).click();
  await page.getByRole('button', { name: 'One serving more' }).click();
  await expect(page.getByRole('textbox', { name: 'Servings' })).toHaveValue('4');
  await expect(page.getByRole('checkbox', { name: '4 tbsp olive oil' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '800 ml coconut milk' })).toBeVisible();

  await page.getByRole('checkbox', { name: '4 tbsp olive oil' }).click();
  await expect(page.getByRole('checkbox', { name: '4 tbsp olive oil' })).toBeChecked();
  await page.getByRole('radio', { name: '4 of 5 stars' }).click();
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();
  await ratingStored(page, curry.title, 4);

  await page.reload();
  await expect(page.getByRole('checkbox', { name: '4 tbsp olive oil' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '2 onion, sliced' })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: '4 of 5 stars' })).toBeChecked();
  expect(errors).toEqual([]);
});

test('the amounts in the steps follow the servings', async ({ page }) => {
  await writeRecipe(page, { ...curry, steps: ['Boil for 10 minutes and reserve 2 cups pasta water.'] });
  await page.getByRole('button', { name: 'One serving more' }).click();
  await page.getByRole('button', { name: 'One serving more' }).click();
  await expect(page.getByText('Boil for 10 minutes and reserve 4 cups pasta water.')).toBeVisible();
  await page.getByRole('switch', { name: 'Cooking mode' }).click();
  await expect(page.getByText(/reserve 4 cups pasta water/)).toBeVisible();
  await expect(page.getByText('10 minutes', { exact: true })).toBeVisible();
});

test('the amounts in the steps are in the units chosen in the settings', async ({ page }) => {
  await writeRecipe(page, { ...curry, steps: ['Grease a 9-inch pan, then add 2 cups water and boil for 10 minutes.'] });
  await page.evaluate(() => localStorage.setItem('unitSystem', 'metric'));
  await page.reload();
  await expect(page.getByText('Grease a 23-cm pan, then add 475 ml water and boil for 10 minutes.')).toBeVisible();
  await page.getByRole('button', { name: 'One serving more' }).click();
  await page.getByRole('button', { name: 'One serving more' }).click();
  await expect(page.getByText('Grease a 23-cm pan, then add 945 ml water and boil for 10 minutes.')).toBeVisible();
});

test('the ingredients counted in the steps follow the servings', async ({ page }) => {
  await writeRecipe(page, { ...curry, steps: ['Cut 1 onion into 8 wedges and cook for 10 minutes.'] });
  await page.getByRole('button', { name: 'One serving more' }).click();
  await page.getByRole('button', { name: 'One serving more' }).click();
  await expect(page.getByText('Cut 2 onions into 8 wedges and cook for 10 minutes.')).toBeVisible();
  await page.getByRole('switch', { name: 'Cooking mode' }).click();
  await expect(page.getByText(/Cut 2 onions into 8 wedges/)).toBeVisible();
});

test('the stars answer a press at once, before the rating is stored', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  // Storage is kept busy: a transaction that stays open holds back every write and read after it
  await page.evaluate(async () => {
    const name = (await indexedDB.databases()).map((each) => each.name ?? '').find((each) => each.startsWith('recipebuddy'))!;
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open(name);
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    const held = window as unknown as { releaseStorage?: () => void };
    let holding = true;
    held.releaseStorage = () => {
      holding = false;
    };
    const store = database.transaction('recipes', 'readwrite').objectStore('recipes');
    await new Promise<void>((resolve) => {
      const keep = () => {
        store.count().onsuccess = () => {
          resolve();
          if (holding) keep();
          else database.close();
        };
      };
      keep();
    });
  });

  const star = (count: number) => page.getByRole('radio', { name: `${count} of 5 stars` });
  await star(3).click();
  await expect(star(3)).toBeChecked();
  await star(5).click();
  await expect(star(5)).toBeChecked();
  // Pressing the current star again clears it, and that too shows at once
  await star(5).click();
  await expect(star(5)).not.toBeChecked();
  await star(4).click();
  await expect(star(4)).toBeChecked();

  await page.evaluate(() => (window as unknown as { releaseStorage: () => void }).releaseStorage());
  // Every press was saved in turn; the last one is what stays
  await ratingStored(page, curry.title, 4);
  await page.reload();
  await expect(star(4)).toBeChecked();
  expect(errors).toEqual([]);
});

test('the focus ring of an ingredient stays whole while the next one is hovered', async ({ page }) => {
  await writeRecipe(page);
  const focused = page.getByRole('checkbox', { name: '2 tbsp olive oil' });
  const next = page.getByRole('checkbox', { name: '1 onion, sliced' });
  await focused.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(focused).toBeFocused();
  await next.hover();
  // The focused row is painted over the one after it, ring included
  const layer = (row: typeof next) => row.evaluate((element) => Number(getComputedStyle(element).zIndex) || 0);
  expect(await layer(focused)).toBeGreaterThan(await layer(next));
});

test('cooking mode shows what each step uses and starts a timer from a time in the step', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  const cooking = page.getByRole('switch', { name: 'Cooking mode' });
  await cooking.click();
  await expect(cooking).toBeChecked();

  await page.getByText('5 minutes', { exact: true }).click();
  await expect(page.getByText(/of 5 minutes/)).toBeVisible();
  await expect(page.getByText(/^4:5\d$/).first()).toBeVisible();

  // On another tab the running timer is a chip over the tab bar (the recipe stays open, out of view), and the chip
  // leads back to its step
  const chip = page.getByRole('button', { name: new RegExp(`^${curry.title}, step 1, .* left$`) });
  await expect(chip).toHaveCount(0);
  await page.getByRole('tab', { name: /^Grocery list/ }).click();
  await expect(chip).toBeVisible();
  // Right above the tabs (and, there, the grocery list's line on a phone), not somewhere over the page
  await expect.poll(async () => page.viewportSize()!.height - (await chip.boundingBox())!.y).toBeLessThan(220);
  await chip.click();
  await expect(page.getByRole('tab', { name: 'Recipes' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: curry.title, level: 1 })).toBeVisible();
  await expect(chip).toHaveCount(0);

  // The page glides to the timer's step; the switch is pressed once it has come to rest
  let last = -1;
  await expect
    .poll(async () => {
      const y = (await cooking.boundingBox())?.y ?? -1;
      const still = y === last;
      last = y;
      return still;
    }, { intervals: [150] })
    .toBe(true);
  await cooking.click();
  await expect(cooking).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('stopping a timer keeps the ticks of a recipe opened again hours later', async ({ page }) => {
  await writeRecipe(page);
  await page.getByRole('checkbox', { name: /olive oil/ }).click();
  const cooking = page.getByRole('switch', { name: 'Cooking mode' });
  await cooking.click();
  await page.getByText('5 minutes', { exact: true }).click();
  await expect(page.getByText(/of 5 minutes/)).toBeVisible();

  // Four hours later, which only the timer still being there has kept
  await page.evaluate(() => {
    const progress = JSON.parse(localStorage.getItem('cooking.progress')!) as Record<string, { touchedAt: number }>;
    for (const each of Object.values(progress)) each.touchedAt -= 4 * 3_600_000;
    localStorage.setItem('cooking.progress', JSON.stringify(progress));
  });
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /olive oil/ })).toBeChecked();
  await page.getByRole('button', { name: 'Stop timer' }).click();
  await expect(page.getByText(/of 5 minutes/)).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /olive oil/ })).toBeChecked();
  await expect(cooking).toBeChecked();
});

test('notes are written in their sheet and shown on the page', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByRole('textbox').last().fill('Half the oil next time.');
  await page.getByRole('button', { name: 'Save notes' }).click();
  // The sheet plays its way out first
  await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveCount(0);
  await expect(page.getByText('Half the oil next time.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('editing asks before throwing changes away, and saves the new title', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const title = page.getByRole('textbox', { name: 'Title' });
  await expect(title).toHaveValue(curry.title);
  await title.fill('Quick bean curry');

  await page.goBack();
  await expect(page.getByText('Save your changes?')).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByText('Save your changes?')).toHaveCount(0);
  await expect(title).toHaveValue('Quick bean curry');

  // Save stays in reach at the page's end: docked at the bottom on a phone, in the bar once the title has scrolled away
  await page.getByRole('button', { name: 'Add step' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Quick bean curry', level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('deleting a recipe asks first and takes it out of the overview', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);

  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: /Delete/ }).click();
  await expect(page.getByText('Delete recipe?')).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(curry.title)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('what is in a recipe is said under its ingredients, worked out once and kept', async ({ page }) => {
  const errors = collectErrors(page);
  // The model's answer, as the server would give it for these lines
  const known: Record<string, { values: { kcal: number; protein: number; carbs: number; fat: number }; name?: { en: string; de: string } }> = {
    'olive oil': { values: { kcal: 239, protein: 0, carbs: 0, fat: 27 } },
    onion: { values: { kcal: 60, protein: 2, carbs: 14, fat: 0 } },
    'coconut milk': { values: { kcal: 788, protein: 8, carbs: 11, fat: 85 }, name: { en: 'the coconut milk', de: 'der Kokosmilch' } },
  };
  let asked = 0;
  await page.route('**/nutrition', async (route) => {
    asked++;
    const { lines } = route.request().postDataJSON() as { lines: { id: string; line: string }[] };
    const ingredients = lines.map(({ id, line }) => {
      const food = Object.keys(known).find((name) => line.includes(name));
      return { id, values: food ? known[food].values : null, ...(food && known[food].name ? { name: known[food].name } : {}) };
    });
    await route.fulfill({ json: { ingredients } });
  });
  await writeRecipe(page);

  // A number stays on the line of its unit
  const sentence = 'Per serving about 544\u00a0kcal, with 5\u00a0g protein, 13\u00a0g carbs and 56\u00a0g fat. Most of it comes from the coconut milk. Estimated from the ingredients.';
  await expect(page.getByText(sentence)).toBeVisible();
  // Per serving, so more servings change the amounts but not the sentence
  await page.getByRole('button', { name: 'One serving more' }).click();
  await expect(page.getByText(sentence)).toBeVisible();

  // Stored with the recipe: a reload shows it without asking again
  await page.reload();
  await expect(page.getByText(sentence)).toBeVisible();
  expect(asked).toBe(1);
  expect(errors).toEqual([]);
});

test("the menu shows each ingredient's calories for the servings shown, and hides them again", async ({ page }) => {
  const errors = collectErrors(page);
  await page.route('**/nutrition', async (route) => {
    const { lines } = route.request().postDataJSON() as { lines: { id: string; line: string }[] };
    const kcal: Record<string, number> = { 'olive oil': 239, onion: 60, 'coconut milk': 788 };
    const ingredients = lines.map(({ id, line }) => {
      const food = Object.keys(kcal).find((name) => line.includes(name));
      return { id, values: food ? { kcal: kcal[food], protein: 1, carbs: 1, fat: 1 } : null };
    });
    await route.fulfill({ json: { ingredients } });
  });
  await writeRecipe(page);
  await expect(page.getByText(/^Per serving about/)).toBeVisible();

  await page.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByRole('menuitem', { name: 'Show calories per ingredient' }).click();
  await expect(page.getByText('239\u00a0kcal', { exact: true })).toBeVisible();
  // No total: the sentence below the list says what a serving has
  await expect(page.getByText(/kcal for 2 servings/)).toHaveCount(0);
  await expect(page.getByText(/^Per serving about/)).toBeVisible();

  // For the servings shown, like the amounts
  await page.getByRole('button', { name: 'One serving more' }).click();
  await expect(page.getByText('1,182\u00a0kcal', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByRole('menuitem', { name: 'Hide calories per ingredient' }).click();
  await expect(page.getByText('1,182\u00a0kcal', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a recipe goes into cookbooks from its menu: found by name, or started with the name searched for', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page);
  const openSheet = async () => {
    await page.getByRole('button', { name: 'More actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Add to cookbook' }).click();
  };
  const search = page.getByRole('searchbox', { name: 'Search cookbooks' });
  const boxes = page.getByRole('dialog').getByRole('checkbox');
  await openSheet();
  // With a few there is no search; each new one comes back ticked, on top
  for (const name of ['Soups', 'Summer', 'Baking', 'Camping', 'Pasta', 'Christmas']) {
    await expect(search).toHaveCount(0);
    await page.getByRole('button', { name: 'New cookbook' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(boxes.first()).toHaveAccessibleName(name);
    await expect(boxes.first()).toBeChecked();
  }

  // From six on: found by name, and ticking moves nothing
  // …while the sheet keeps its size
  const done = page.getByRole('button', { name: 'Done' });
  const top = async () => (await search.boundingBox())!.y;
  // Once it has stopped rising
  await expect.poll(async () => { const before = await top(); await page.waitForTimeout(100); return Math.abs((await top()) - before); }).toBeLessThan(0.1);
  const [searchAt, doneAt] = [await top(), (await done.boundingBox())!.y];
  await search.fill('su');
  await expect(boxes).toHaveCount(1);
  expect(await top()).toBeCloseTo(searchAt, 0);
  expect((await done.boundingBox())!.y).toBeCloseTo(doneAt, 0);
  await boxes.first().click();
  await expect(boxes.first()).not.toBeChecked();
  await page.getByRole('button', { name: 'Clear search' }).last().click();
  await expect(boxes).toHaveCount(6);

  // Nothing found: the button starts one with that name
  await search.fill('Easter');
  await expect(boxes).toHaveCount(0);
  await page.getByRole('button', { name: 'New cookbook “Easter”' }).click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Easter');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(boxes.first()).toHaveAccessibleName('Easter');
  await expect(search).toHaveValue('');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('link', { name: 'Easter' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Summer' })).toHaveCount(0);

  // Opened again: the ones it is in first, the rest after them
  await openSheet();
  await expect(boxes.last()).toHaveAccessibleName('Summer');
  expect(errors).toEqual([]);
});

test('turning cooking mode off at the end of the page leaves the page where it is', async ({ page }) => {
  await writeRecipe(page, { ...curry, tags: ['weeknight'] });
  const cooking = page.getByRole('switch', { name: 'Cooking mode' });
  const edit = page.getByRole('button', { name: 'Add a note' });
  // The switch in view with the page scrolled to its end, whatever the window's width
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 640 });
  await edit.scrollIntoViewIfNeeded();
  await cooking.hover();
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(400);
  await cooking.click();
  await expect(edit).toHaveCount(0);
  // What goes with cooking mode has closed its room (a click on a page still moving scrolls it)
  await page.waitForTimeout(600);

  // Where the switch is on every frame from here until everything has come back
  await cooking.evaluate((element) => {
    const tops: number[] = [];
    const follow = () => {
      tops.push(Math.round(element.getBoundingClientRect().top));
      if (tops.length < 40) requestAnimationFrame(follow);
    };
    follow();
    (window as unknown as { tops: number[] }).tops = tops;
  });
  await cooking.click();
  await expect(edit).toBeVisible();
  const tops = () => page.evaluate(() => (window as unknown as { tops: number[] }).tops);
  await expect.poll(async () => (await tops()).length).toBe(40);
  expect(Math.max(...(await tops())) - Math.min(...(await tops()))).toBeLessThanOrEqual(1);
});

test("a step's line of ingredients opens in one go while typing goes on", async ({ page }) => {
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  await page.keyboard.type('1 onion');
  await page.getByRole('button', { name: 'Add step' }).click();
  const step = page.getByRole('textbox', { name: 'Step 1' });
  await expect(step).toBeFocused();
  // Every height the field has, with when it got it
  await step.evaluate((element) => {
    const seen: [number, number][] = [];
    (window as unknown as { heights: typeof seen }).heights = seen;
    const look = () => {
      const { height } = element.getBoundingClientRect();
      if (seen.at(-1)?.[1] !== height) seen.push([performance.now(), height]);
      requestAnimationFrame(look);
    };
    look();
  });
  // Well past the time the line takes to open (250ms): it used to start over with each letter, and crept open
  await page.keyboard.type('mix it all very well', { delay: 70 });
  await expect(page.getByText('Add ingredients', { exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  const heights = await page.evaluate(() => (window as unknown as { heights: [number, number][] }).heights);
  const [, ...moves] = heights;
  expect(moves.length).toBeGreaterThan(0);
  expect(heights.at(-1)![1]).toBeGreaterThan(heights[0][1] + 20);
  expect(moves.at(-1)![0] - moves[0][0]).toBeLessThan(700);
});
