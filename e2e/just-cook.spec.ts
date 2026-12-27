// Just cook, steps 1 to 3: from what is at home to a flavour. Nothing here asks the server.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/** Things bought before on this device, as the grocery list keeps them. */
const bought = (page: Page, names: string[]) =>
  page.addInitScript((list) => localStorage.setItem('groceries.boughtBefore', JSON.stringify(list.map((name) => ({ name, unit: '' })))), names);

/** The on-screen keyboard takes the window's lower part, as a phone's browser does. */
const keyboardUp = async (page: Page, left = 420) => {
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: left });
  return () => page.setViewportSize(size);
};

const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 2 });

test('its tab is there once it is turned on in the settings, and goes with it', async ({ page }) => {
  await page.goto('/settings');
  const tab = page.getByRole('tab', { name: 'Just cook' });
  const on = page.getByRole('switch', { name: /^Just cook/ });
  await expect(page.getByRole('tab')).toHaveCount(4);
  await expect(on).not.toBeChecked();
  await on.click();
  await expect(on).toBeChecked();
  await expect(tab).toBeVisible();
  await page.reload();
  await tab.click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await on.click();
  await expect(tab).toHaveCount(0);
});

test('from what was bought to a flavour and back, and it is all still there', async ({ page, hasTouch }) => {
  const errors = collectErrors(page);
  await bought(page, ['Tomatoes', 'Kitchen roll', 'Celeriac', 'Gouda']);
  await page.addInitScript(() => localStorage.setItem('beta.justCook', 'on'));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Just cook' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'gouda', exact: true })).toBeVisible();
  await expect(page.getByText(/kitchen roll/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('button', { name: 'celeriac', exact: true }).click();

  // Something of one's own that the table doesn't know
  await page.getByRole('textbox', { name: 'Type an ingredient' }).fill('Kohlrabi');
  if (hasTouch) await page.keyboard.press('Enter');
  else await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'kohlrabi', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('textbox', { name: 'Type an ingredient' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /^Next/ }).click();

  await expect(heading(page, 'Build your dish')).toBeVisible();
  await expect(page.getByText('Tomatoes and celeriac')).toBeVisible();
  await expect(page.getByText('Also in it: kohlrabi')).toBeVisible();
  // The first part without anything is open; what is chosen fills it and nothing closes by itself
  const protein = page.getByRole('button', { name: /^Protein/ });
  await expect(protein).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'eggs', exact: true }).click();
  await expect(protein).toContainText('Eggs');
  await expect(protein).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('button', { name: 'tofu', exact: true })).toBeVisible();
  // One open row in each card: opening another closes only the one in its own
  const row = (name: RegExp) => page.getByRole('button', { name });
  await row(/^Fat/).click();
  await expect(row(/^Fat/)).toHaveAttribute('aria-expanded', 'true');
  await expect(protein).toHaveAttribute('aria-expanded', 'true');
  await row(/^Carbs/).click();
  await expect(row(/^Carbs/)).toHaveAttribute('aria-expanded', 'true');
  await expect(protein).toHaveAttribute('aria-expanded', 'false');
  await expect(row(/^Fat/)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: 'tofu', exact: true })).toHaveCount(0);
  await row(/^Carbs/).click();
  await expect(row(/^Carbs/)).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: /^Next/ }).click();

  await expect(heading(page, 'Pick your flavour')).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Smoky/ })).toBeChecked();
  await expect(page.getByRole('radio')).toHaveCount(6);
  await page.getByRole('button', { name: 'cumin', exact: true }).click();
  await expect(page.getByRole('radio', { name: /^Smoky/ })).toContainText('Smoked paprika, chilli flakes');
  await page.getByRole('radio', { name: /^Curried/ }).click();
  await expect(page.getByRole('button', { name: 'curry powder', exact: true })).toBeVisible();

  // Opened anew it is where it was, and the jar that isn't there stays away
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Curried/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Smoky/ }).click();
  await expect(page.getByRole('button', { name: 'cumin', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Protein/ })).toContainText('Eggs');

  // The tab already shown goes to the first step, with everything still chosen
  await page.getByRole('tab', { name: 'Just cook' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'tomatoes', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'celeriac', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // What the dish got in step 2 isn't said to be at home
  await expect(page.getByRole('button', { name: 'eggs', exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the first time there is nothing to go on with until something is added', async ({ page }) => {
  await page.goto('/just-cook');
  await expect(page.getByText('Two or three things are enough.')).toBeVisible();
  await expect(page.getByText(/what you bought recently/)).toHaveCount(0);
  const next = page.getByRole('button', { name: /^Next/ });
  await expect(next).toBeDisabled();
  await page.getByRole('textbox', { name: 'Type an ingredient' }).fill('200 g spinach');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'spinach', exact: true })).toBeVisible();
  await expect(next).toBeEnabled();
  await page.keyboard.press('Control+Enter');
  await expect(heading(page, 'Build your dish')).toBeVisible();
});

test('something typed but not yet added comes along to the next step', async ({ page }) => {
  await bought(page, ['Tomatoes']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('textbox', { name: 'Type an ingredient' }).fill('spinach');
  await page.keyboard.press('Control+Enter');
  await expect(page.getByText('Tomatoes and spinach')).toBeVisible();
});

test('suggestions keep to what someone eats', async ({ page }) => {
  await bought(page, ['Chicken breast', 'Leeks']);
  await page.addInitScript(() =>
    localStorage.setItem('foodPreferences', JSON.stringify({ preferences: { diet: 'vegan', without: ['nuts'], dislikes: ['lentils'] }, updatedAt: '2026-01-01T00:00:00.000Z' })),
  );
  await page.goto('/just-cook');
  await expect(page.getByText('chicken breast')).toHaveCount(0);
  await page.getByRole('button', { name: 'leeks', exact: true }).click();
  await page.getByRole('button', { name: /^Next/ }).click();
  await expect(page.getByText('Suggestions are vegan and without nuts.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'tofu', exact: true })).toBeVisible();
  // The four that are left are all there is: nothing more to show
  await expect(page.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
  for (const name of ['eggs', 'lentils', 'salmon']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
});

test('what is typed is added as it is, or as the name it could become', async ({ page, hasTouch }) => {
  await page.goto('/just-cook');
  const field = page.getByRole('textbox', { name: 'Type an ingredient' });
  const chip = (name: string) => page.getByRole('button', { name, exact: true });
  await field.click();
  if (hasTouch) await keyboardUp(page);
  await field.pressSequentially('tom');
  if (hasTouch) await chip('tomatoes').click();
  else await page.keyboard.press('Tab');
  await expect(chip('tomatoes')).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await field.pressSequentially('tom');
  // As it is typed: the first chip over the line on a phone, Enter with a real keyboard
  if (hasTouch) await chip('tom').click();
  else await page.keyboard.press('Enter');
  await expect(chip('tom')).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toBeFocused();
  // Tapped away it is gone
  await chip('tom').click();
  await expect(chip('tom')).toHaveCount(0);
});

test('Back and Next are in the same place in every step', async ({ page }) => {
  await bought(page, ['Tomatoes']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  const next = page.getByRole('button', { name: /^Next/ });
  const right = async (name: RegExp) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!;
    return { y: Math.round(box.y), right: Math.round(box.x + box.width) };
  };
  const first = await right(/^Next/);
  await next.click();
  await expect(heading(page, 'Build your dish')).toBeVisible();
  expect(await right(/^Next/)).toEqual(first);
  await next.click();
  await expect(heading(page, 'Pick your flavour')).toBeVisible();
  expect(await right(/^Show ideas/)).toEqual(first);
});

test('a slip in step 2 put straight back changes nothing in step 1', async ({ page }) => {
  await bought(page, ['Tomatoes', 'Leeks']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('button', { name: /^Next/ }).click();
  await page.getByRole('button', { name: /^Vegetable/ }).click();
  const tomatoes = page.getByRole('button', { name: 'tomatoes', exact: true });
  await tomatoes.click();
  await expect(tomatoes).toHaveAttribute('aria-pressed', 'false');
  await tomatoes.click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(tomatoes).toHaveAttribute('aria-pressed', 'true');
});

test('with the keyboard the focus stays on Next from step to step', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'a real keyboard');
  await bought(page, ['Tomatoes']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  const next = page.getByRole('button', { name: /^Next/ });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Build your dish')).toBeVisible();
  await expect(next).toBeFocused();
});

test('the line and Next ride on the on-screen keyboard side by side, the names over them', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'an on-screen keyboard');
  await page.goto('/just-cook');
  const field = page.getByRole('textbox', { name: 'Type an ingredient' });
  await field.tap();
  // What is left is as little as on a small phone
  const left = 340;
  const away = await keyboardUp(page, left);
  await page.keyboard.type('tom');
  const next = page.getByRole('button', { name: /^Next/ });
  await expect(async () => {
    const box = (await next.boundingBox())!;
    expect(Math.round(left - box.y - box.height)).toBe(20);
    const line = (await field.boundingBox())!;
    expect(line.x + line.width).toBeLessThan(box.x);
    expect(Math.abs(line.y + line.height / 2 - box.y - box.height / 2)).toBeLessThan(2);
    const name = (await page.getByRole('button', { name: 'tomatoes', exact: true }).boundingBox())!;
    expect(name.y + name.height).toBeLessThanOrEqual(box.y);
  }).toPass();
  // One tap takes what is typed along
  await next.tap();
  await expect(heading(page, 'Build your dish')).toBeVisible();
  await away();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'tom', exact: true })).toBeVisible();
});

type IdeasAsked = { things: string[]; flavour: string; jars: string[]; seen: string[]; diet: string };
const ideaOf = (title: string) => ({ title, minutes: 35, note: 'Quick, in one wide pan.' });
const firstIdeas = ['Smoky tomato pan', 'Roasted tomatoes', 'Tomato soup'].map(ideaOf);
const moreIdeas = ['Tomato salad', 'Tomato bake', 'Tomato stew'].map(ideaOf);

/** Stands in for the model, and goes to step 4 with tomatoes. */
async function toIdeas(page: Page, reply: (asked: IdeasAsked) => { status?: number; json: unknown } | 'offline') {
  const asked: IdeasAsked[] = [];
  await page.route('**/dish-ideas', async (route) => {
    const body = route.request().postDataJSON() as IdeasAsked;
    asked.push(body);
    const now = reply(body);
    if (now === 'offline') return route.abort();
    await route.fulfill(now);
  });
  await bought(page, ['Tomatoes']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('button', { name: /^Next/ }).click();
  await page.getByRole('button', { name: /^Next/ }).click();
  await page.getByRole('button', { name: 'cumin', exact: true }).click();
  await page.getByRole('button', { name: /^Show ideas/ }).click();
  await expect(heading(page, 'What sounds good?')).toBeVisible();
  return asked;
}

test('six ideas come at once: three are shown, and the others without asking again', async ({ page }) => {
  const asked = await toIdeas(page, () => ({ json: { ideas: [...firstIdeas, ...moreIdeas] } }));
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(page.getByText('Tomato salad', { exact: true })).toHaveCount(0);
  const more = page.getByRole('button', { name: 'More ideas' });
  await more.click();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeVisible();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(more).toBeDisabled();
  await page.reload();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeVisible();
  expect(asked).toHaveLength(1);
});

test('fewer came: three more are asked for, and the same ones stay until something changes', async ({ page }) => {
  const asked = await toIdeas(page, ({ seen }) => ({ json: { ideas: seen.length ? moreIdeas : firstIdeas } }));
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(page.getByText('35 min. Quick, in one wide pan.')).toHaveCount(3);
  // The jar tapped away isn't counted on
  expect(asked[0]).toMatchObject({ things: ['tomatoes'], flavour: 'Smoky', seen: [], diet: 'everything' });
  expect(asked[0].jars).toContain('smoked paprika');
  expect(asked[0].jars).not.toContain('cumin');

  const more = page.getByRole('button', { name: 'More ideas' });
  await more.click();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeVisible();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  expect(asked[1].seen).toEqual(firstIdeas.map(({ title }) => title));
  await expect(more).toBeDisabled();

  // Back and on without a change, and after a reload: nothing is asked again
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: /^Show ideas/ }).click();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeVisible();
  expect(asked).toHaveLength(2);

  // Another flavour is another dish
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('radio', { name: /^Curried/ }).click();
  await page.getByRole('button', { name: /^Show ideas/ }).click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(page.getByText('Tomato stew', { exact: true })).toHaveCount(0);
  expect(asked[2]).toMatchObject({ flavour: 'Curried', seen: [] });
  await expect(more).toBeEnabled();
});

test('the model out of quota says to come back later, and trying again works once it is back', async ({ page }) => {
  let out = true;
  await toIdeas(page, () => (out ? { status: 502, json: { error: 'busy' } } : { json: { ideas: firstIdeas } }));
  await expect(page.getByText('RecipeBuddy is out of ideas for now. Try again later.')).toBeVisible();
  out = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
});

test('no connection says so and tries again, and the limit of the day has no more', async ({ page }) => {
  let now: 'offline' | 'works' | 'limit' = 'offline';
  await toIdeas(page, () => (now === 'offline' ? 'offline' : now === 'limit' ? { status: 429, json: { error: 'limit' } } : { json: { ideas: firstIdeas } }));
  await expect(page.getByText('No ideas came back.', { exact: false })).toBeVisible();
  now = 'works';
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(page.getByText('No ideas came back.', { exact: false })).toHaveCount(0);
  now = 'limit';
  await page.getByRole('button', { name: 'More ideas' }).click();
  await expect(page.getByText("That's all the ideas for today.", { exact: false })).toBeVisible();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'More ideas' })).toBeDisabled();
});

test('a question that failed while the step was closed is asked again on coming back', async ({ page }) => {
  let works = false;
  let answered = 0;
  await toIdeas(page, () => ({ json: {} }));
  await page.unroute('**/dish-ideas');
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/dish-ideas', async (route) => {
    if (!works) await held;
    await (works && answered > 0 ? route.fulfill({ json: { ideas: firstIdeas } }) : route.abort());
    answered += 1;
  });
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  works = true;
  release();
  await expect.poll(() => answered).toBe(1);
  await page.getByRole('button', { name: /^Show ideas/ }).click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
});

test('a food preference changed meanwhile asks for ideas only once the page is in front again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('beta.justCook', 'on'));
  const asked = await toIdeas(page, ({ diet }) => ({ json: { ideas: diet === 'vegan' ? moreIdeas : firstIdeas } }));
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByText('Diet and dislikes', { exact: true }).click();
  await page.getByRole('radio', { name: 'Vegetarian' }).click();
  await page.getByRole('radio', { name: 'Vegan' }).click();
  await expect(page.getByRole('radio', { name: 'Vegan' })).toBeChecked();
  expect(asked).toHaveLength(1);
  await page.getByRole('tab', { name: 'Just cook' }).click();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeVisible();
  expect(asked.map(({ diet }) => diet)).toEqual(['everything', 'vegan']);
});

const soupDraft = {
  title: 'Tomato soup',
  description: 'Quick, in one wide pan.',
  servings: 2,
  prepTime: 10,
  cookTime: 25,
  ingredients: ['400 g tomatoes', '1 tsp cumin'],
  steps: ['Chop the tomatoes.', 'Simmer for 20 minutes with the cumin.'],
  stepIngredients: [[0], [1]],
  imageUrl: null,
  language: 'en',
};

/** Stands in for the model that writes an idea's recipe. */
async function writesRecipes(page: Page, reply: () => { status?: number; json: unknown } | 'offline' = () => ({ json: { draft: soupDraft } })) {
  const asked: { idea: { title: string }; things: string[] }[] = [];
  await page.route('**/idea-recipe', async (route) => {
    const now = reply();
    if (now === 'offline') return route.abort();
    asked.push(route.request().postDataJSON());
    await route.fulfill(now);
  });
  return asked;
}

test('an idea opens as a recipe, is cooked, saved and found among the recipes', async ({ page }) => {
  const asked = await writesRecipes(page);
  await toIdeas(page, () => ({ json: { ideas: firstIdeas } }));
  await page.getByRole('link', { name: /^Tomato soup/ }).click();
  await expect(page.getByRole('heading', { name: 'Tomato soup', level: 1 })).toBeVisible();
  await expect(page.getByText('From RecipeBuddy')).toBeVisible();
  await expect(page.getByText('35 min in all')).toBeVisible();
  await expect(page.getByText('Chop the tomatoes.')).toBeVisible();
  expect(asked[0]).toMatchObject({ idea: { title: 'Tomato soup' }, things: ['tomatoes'] });

  // Ticked off, it is still ticked after a reload, and nothing is written again
  await page.getByRole('checkbox', { name: /tomatoes/ }).click();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /tomatoes/ })).toBeChecked();
  expect(asked).toHaveLength(1);

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved in your recipes', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL(/\/recipe\//);
  await expect(page.getByText('Source: RecipeBuddy').filter({ visible: true })).toBeVisible();

  // Back in the list of ideas it says so
  await page.goBack();
  await expect(page).toHaveURL(/\/cook\//);
  await page.goBack();
  await expect(page.getByText('35 min. Saved in your recipes.')).toHaveCount(1);
  // Opened again later, there is a new dish to build, and the recipe is among the others
  await page.goto('/');
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await page.goto('/just-cook');
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'tomatoes', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/');
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
});

test('starting over clears the dish, and Undo brings it back', async ({ page }) => {
  const asked = await toIdeas(page, () => ({ json: { ideas: firstIdeas } }));
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Next/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  // The same ideas, not new ones
  expect(asked).toHaveLength(1);
  // On every other step it is in the menu beside the title
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'More actions' }).click();
  // It opens to the left, as in the grocery list, however short the title is
  const dots = (await page.getByRole('button', { name: 'More actions' }).boundingBox())!;
  await expect(async () => {
    const entry = (await page.getByRole('menuitem', { name: 'Start over' }).boundingBox())!;
    expect(entry.x).toBeLessThan(dots.x);
    expect(entry.x + entry.width).toBeLessThanOrEqual(dots.x + dots.width + 1);
  }).toPass();
  await page.getByRole('menuitem', { name: 'Start over' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(heading(page, 'Pick your flavour')).toBeVisible();
  await page.getByRole('button', { name: /^Show ideas/ }).click();
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Next/ })).toBeEnabled();
});

test('a timer of an idea leads back to it from another tab', async ({ page }) => {
  await writesRecipes(page);
  await toIdeas(page, () => ({ json: { ideas: firstIdeas } }));
  await page.getByRole('link', { name: /^Tomato soup/ }).click();
  await page.getByRole('switch', { name: /Cooking mode/ }).click();
  await page.getByRole('button', { name: /20 minutes/ }).first().click();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings/);
  await page.getByRole('button', { name: /Tomato soup/ }).first().click();
  await expect(page).toHaveURL(/\/cook\//);
  await expect(page.getByRole('heading', { name: 'Tomato soup', level: 1 })).toBeVisible();
  // The page that was open, not a second one on top of it
  await page.goBack();
  await expect(page).not.toHaveURL(/\/cook\//);
});

test('a recipe that could not be written is tried again, and the limit of the day says so', async ({ page }) => {
  let now: 'offline' | 'works' | 'limit' = 'offline';
  await writesRecipes(page, () => (now === 'offline' ? 'offline' : now === 'limit' ? { status: 429, json: { error: 'limit' } } : { json: { draft: soupDraft } }));
  await toIdeas(page, () => ({ json: { ideas: firstIdeas } }));
  await page.getByRole('link', { name: /^Tomato soup/ }).click();
  await expect(page.getByText('No connection')).toBeVisible();
  // Tried again without luck, the page stays as it is
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No connection')).toBeVisible();
  now = 'works';
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Chop the tomatoes.')).toBeVisible();
  now = 'limit';
  await page.goto('/just-cook');
  await page.getByRole('link', { name: /^Roasted tomatoes/ }).click();
  await expect(page.getByText('That’s it for today')).toBeVisible();
});
