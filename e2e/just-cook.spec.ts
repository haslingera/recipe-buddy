// Just cook: a conversation from what is at home to three ideas, and an idea's recipe. The model is stood in for.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

type Asked = { turns: { from: string; text: string }[]; known: { have: string[]; place: string | null; shopping: boolean | null }; stage: string; ideasNow: boolean; seen: string[]; diet: string };
type Reply = { status?: number; json: unknown } | 'offline';

const hello = /^Hello! What do you have at home\?/;
const field = (page: Page) => page.getByRole('textbox', { name: 'Say it in your own words' });
const answer = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const known = { have: ['tomatoes'], place: 'Thai', shopping: true, dish: {}, taste: null, missing: [], wishes: [] };
const said = (given: object) => ({ json: { answer: { known, answers: [], ...given } } });

const ideaOf = (title: string) => ({ title, minutes: 35, note: 'Quick, in one wide pan.', kind: 'pan', buy: [] as string[] });
const firstIdeas = ['Smoky tomato pan', 'Roasted tomatoes', 'Tomato soup'].map(ideaOf);
const otherIdeas = ['Tomato salad', 'Tomato bake', 'Tomato stew'].map(ideaOf);
const meal = { kind: 'meal', rows: [{ part: 'vegetable', name: 'tomatoes' }, { part: 'protein', name: 'eggs' }, { part: 'carbs', name: null }] };
const interesting = { kind: 'interesting', rows: [{ part: 'fat', name: 'coconut milk' }, { part: 'acid', name: 'limes' }, { part: 'crunch', name: 'peanuts' }] };
const taste = { kind: 'taste', groups: [{ name: 'Like a curry', spices: 'Curry powder, ginger' }, { name: 'Fresh and green', spices: 'Lemongrass, basil' }] };

async function replies(page: Page, reply: (asked: Asked) => Reply | Promise<Reply>) {
  const asked: Asked[] = [];
  await page.route('**/cook-chat', async (route) => {
    const body = route.request().postDataJSON() as Asked;
    asked.push(body);
    const now = await reply(body);
    await (now === 'offline' ? route.abort() : route.fulfill(now)).catch(() => {});
  });
  return asked;
}

async function say(page: Page, words: string) {
  await field(page).fill(words);
  await field(page).press('Enter');
}

/** Stands in for the model, and has the first ideas. */
async function toIdeas(page: Page, reply: (asked: Asked) => Reply = () => said({ say: 'With tomatoes:', next: 'ideas', ideas: firstIdeas })) {
  const asked = await replies(page, reply);
  await page.goto('/just-cook');
  await say(page, 'Tomatoes, just show me something');
  return asked;
}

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
  await expect(page.getByText(hello)).toBeVisible();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await on.click();
  await expect(tab).toHaveCount(0);
});

test('from what is at home over the parts of a dish to three ideas, and it is all still there', async ({ page }) => {
  const errors = collectErrors(page);
  const steps = [
    said({ say: 'What soaks up the sauce?', next: 'meal', card: meal, answers: ['Rice'] }),
    said({ say: 'For Thai I’d take these:', next: 'interesting', card: interesting, answers: ['Why something sour?'] }),
    said({ say: 'It cuts through the coconut.', next: 'talk' }),
    said({ say: 'Last, the taste.', next: 'taste', card: taste, answers: ['Like a curry'] }),
    said({ say: 'With tomatoes, Thai:', next: 'ideas', ideas: [{ ...firstIdeas[0], buy: ['limes', 'rice'] }, ...firstIdeas.slice(1)] }),
  ];
  const asked = await replies(page, () => steps.shift()!);
  // The first of the conversations, whose places are known
  await page.addInitScript(() => localStorage.getItem('justCook.session') ?? localStorage.setItem('justCook.session', JSON.stringify({ at: Date.now(), session: { chat: { seed: 0, messages: [], known: {}, stage: 'home', answers: [], talked: false }, before: [] } })));
  await page.goto('/just-cook');
  await expect(page.getByText(hello)).toBeVisible();
  // Nothing said yet: nothing to clear, nothing to send
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0);

  // The first three questions are answered without asking the server
  await answer(page, 'Eggs and potatoes').click();
  await expect(page.getByText('Where to tonight?', { exact: false })).toBeVisible();
  await answer(page, 'Thai').click();
  await expect(page.getByText(/^Thai it is\. Can you still go shopping/)).toBeVisible();
  expect(asked).toHaveLength(0);
  await answer(page, 'I can go shopping').click();

  await expect(page.getByText('Carbs: still missing')).toBeVisible();
  await expect(page.getByText('They soak up the sauce.')).toBeVisible();
  expect(asked[0].known).toMatchObject({ place: 'Thai', shopping: true });
  expect(asked[0].known.have).toHaveLength(2);
  await answer(page, 'Rice').click();
  await expect(page.getByText('Acid: limes')).toBeVisible();
  // Asking why leaves the question open
  await answer(page, 'Why something sour?').click();
  await expect(page.getByText('It cuts through the coconut.')).toBeVisible();
  await answer(page, 'Sounds good').click();
  await expect(page.getByText('Lemongrass, basil')).toBeVisible();
  expect(asked[3].stage).toBe('interesting');
  await answer(page, 'Like a curry').last().click();
  await expect(page.getByText('To buy: limes, rice')).toBeVisible();
  expect(asked[4].ideasNow).toBe(true);
  await expect(page.getByText('Tomato soup', { exact: true })).toBeInViewport();

  await page.reload();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeInViewport();
  await expect(answer(page, 'Milder')).toBeVisible();
  expect(asked).toHaveLength(5);
  expect(errors).toEqual([]);
});

test('said in one message, only what is missing is asked; Return sends, and Shift+Return is a new line', async ({ page }) => {
  const asked = await replies(page, () => said({ say: 'Georgian. What goes with it?', next: 'meal', card: meal, answers: ['Bread'] }));
  await page.goto('/just-cook');
  await field(page).click();
  await page.keyboard.type('Leeks and eggs');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('something Georgian');
  await page.keyboard.press('Enter');
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).toBeFocused();
  await expect(answer(page, 'Bread')).toBeVisible();
  expect(asked[0].turns.at(-1)).toEqual({ from: 'me', text: 'Leeks and eggs\nsomething Georgian' });
  // The arrow sends as well, and leaves the line ready
  await page.keyboard.type('Bread');
  const arrow = page.getByRole('button', { name: 'Send', exact: true });
  await expect(arrow).toHaveCSS('opacity', '1');
  await page.waitForTimeout(300);
  await arrow.click();
  await expect(field(page)).toBeFocused();
  await expect(arrow).toHaveCount(0);
  await expect.poll(() => asked.length).toBe(2);
  // Only spaces are nothing to send
  await page.keyboard.type('   ');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0);
  expect(asked).toHaveLength(2);
});

test('while an answer is on its way the suggestions are gone, and a new message takes its place', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const asked = await replies(page, async ({ turns }) => {
    if (turns.length === 1) await held;
    return said({ say: turns.length === 1 ? 'The first answer.' : 'The second answer.', next: 'talk' });
  });
  await page.goto('/just-cook');
  await say(page, 'Tomatoes');
  await expect(page.getByLabel('RecipeBuddy is thinking')).toBeVisible();
  await expect(answer(page, 'Eggs and potatoes')).toHaveCount(0);
  await say(page, 'And eggs');
  await expect(page.getByText('The second answer.')).toBeVisible();
  release();
  await page.waitForTimeout(300);
  await expect(page.getByText('The first answer.')).toHaveCount(0);
  expect(asked[1].turns.map(({ text }) => text)).toEqual(['Tomatoes', 'And eggs']);
});

test('other ideas come below the first ones, and none is offered twice', async ({ page }) => {
  const asked = await toIdeas(page, ({ seen }) => said({ say: 'How about these:', next: 'ideas', ideas: seen.length ? otherIdeas : firstIdeas }));
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await answer(page, 'Other ideas').click();
  await expect(page.getByText('Tomato stew', { exact: true })).toBeInViewport();
  await expect(page.getByText('Tomato soup', { exact: true })).toHaveCount(1);
  expect(asked[1].seen).toEqual(firstIdeas.map(({ title }) => title));
});

test('someone reading further up is left there as an answer comes', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let count = 0;
  await replies(page, async () => {
    count += 1;
    if (count === 3) await held;
    return said({ say: `Answer ${count}`, next: 'ideas', ideas: firstIdeas.map((idea) => ({ ...idea, title: `${idea.title} ${count}` })) });
  });
  await page.goto('/just-cook');
  await say(page, 'Tomatoes');
  await expect(page.getByText('Answer 1')).toBeVisible();
  await answer(page, 'Other ideas').click();
  await expect(page.getByText('Answer 2')).toBeInViewport();
  await answer(page, 'Milder').click();
  await expect(page.getByText('Give me a moment.')).toBeInViewport();
  await page.waitForTimeout(700);
  const box = (await page.getByRole('log').boundingBox())!;
  await page.mouse.move(box.x + 100, 300);
  await page.mouse.wheel(0, -3000);
  await expect(page.getByText(hello)).toBeInViewport();
  release();
  await expect(page.getByText('Answer 3')).toBeAttached();
  await page.waitForTimeout(500);
  await expect(page.getByText(hello)).toBeInViewport();
});

test('no connection says so and tries again, and the limit of the day closes the line', async ({ page }) => {
  let now: 'offline' | 'busy' | 'works' | 'limit' = 'offline';
  await toIdeas(page, () =>
    now === 'offline' ? 'offline' : now === 'busy' ? { status: 502, json: { error: 'busy' } } : now === 'limit' ? { status: 429, json: { error: 'limit' } } : said({ say: 'With tomatoes:', next: 'ideas', ideas: firstIdeas }),
  );
  await expect(page.getByText(/^That didn’t get through/)).toBeVisible();
  now = 'busy';
  await answer(page, 'Try again').click();
  await expect(page.getByText(/^That didn’t get through/)).toHaveCount(0);
  now = 'works';
  await answer(page, 'Try again').click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  now = 'limit';
  await answer(page, 'Quicker').click();
  await expect(page.getByText(/The ideas stay here/)).toBeVisible();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await expect(page.getByRole('textbox')).not.toBeEditable();
  await expect(answer(page, 'Quicker')).toHaveCount(0);
});

test('what someone eats goes along with every question', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('foodPreferences', JSON.stringify({ preferences: { diet: 'vegan', without: ['nuts'], dislikes: ['lentils'] }, updatedAt: '2026-01-01T00:00:00.000Z' })),
  );
  const asked = await toIdeas(page);
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  expect(asked[0]).toMatchObject({ diet: 'vegan', without: ['nuts'], dislikes: ['lentils'] });
});

test('the line rides on the on-screen keyboard with the answers over it, and a tap on one keeps the keyboard', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'an on-screen keyboard');
  await page.goto('/just-cook');
  await field(page).tap();
  const left = 340;
  await page.setViewportSize({ width: 390, height: left });
  await page.keyboard.type('Leeks');
  await expect(async () => {
    const send = (await page.getByRole('button', { name: 'Send', exact: true }).boundingBox())!;
    expect(Math.round(left - send.y - send.height)).toBe(20);
    const line = (await field(page).boundingBox())!;
    expect(line.x + line.width).toBeLessThan(send.x);
    const chip = (await answer(page, 'Eggs and potatoes').boundingBox())!;
    expect(chip.y + chip.height).toBeLessThanOrEqual(send.y);
  }).toPass();
  await answer(page, 'Eggs and potatoes').tap();
  await expect(page.getByText(/^Where to tonight/)).toBeInViewport();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('Leeks');
});

test('starting over clears the conversation, and Undo brings it back', async ({ page }) => {
  const asked = await toIdeas(page);
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  const startOver = async () => {
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Start over' }).click();
    await expect(page.getByText('Tomato soup', { exact: true })).toHaveCount(0);
  };
  await startOver();
  await expect(page.getByText(hello)).toBeInViewport();
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  expect(asked).toHaveLength(1);
  // Something said since: nothing to undo any more
  await startOver();
  await answer(page, 'Surprise me').click();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(page.getByText('What do you have at home?', { exact: false }).last()).toBeVisible();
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
  const asked: { idea: { title: string }; known: { have: string[] } }[] = [];
  await page.route('**/idea-recipe', async (route) => {
    const now = reply();
    if (now === 'offline') return route.abort();
    asked.push(route.request().postDataJSON());
    await route.fulfill(now);
  });
  return asked;
}

test('an answer on its way as a new day begins, and the error before it, stay in the old conversation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('beta.justCook', 'on'));
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let offline = false;
  await page.clock.install();
  await replies(page, async () => {
    if (offline) return 'offline';
    await held;
    return said({ say: 'Too late.', next: 'talk' });
  });
  await page.goto('/just-cook');
  await say(page, 'Tomatoes');
  await expect(page.getByLabel('RecipeBuddy is thinking')).toBeVisible();
  const awayFor = async (hours: number) => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/settings/);
    await page.clock.setSystemTime(Date.now() + hours * 3_600_000);
    await page.getByRole('tab', { name: 'Just cook' }).click();
    await expect(page.getByText(hello)).toBeVisible();
  };
  await awayFor(30);
  release();
  await expect(answer(page, 'Surprise me')).toBeVisible();
  await expect(page.getByText('Too late.')).toHaveCount(0);
  offline = true;
  await say(page, 'Eggs');
  await expect(answer(page, 'Try again')).toBeVisible();
  await awayFor(60);
  await expect(answer(page, 'Surprise me')).toBeVisible();
  await expect(answer(page, 'Try again')).toHaveCount(0);
});

test('starting over and Undo: the limit stays, and a question broken off is asked again', async ({ page }) => {
  let now: 'waits' | 'works' | 'limit' = 'waits';
  await replies(page, () => (now === 'waits' ? new Promise<Reply>(() => {}) : now === 'limit' ? { status: 429, json: { error: 'limit' } } : said({ say: 'Here I am.', next: 'talk' })));
  const startOver = async () => {
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Start over' }).click();
  };
  await page.goto('/just-cook');
  await say(page, 'Tomatoes');
  await startOver();
  now = 'works';
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Here I am.')).toBeVisible();
  now = 'limit';
  await say(page, 'Eggs');
  await expect(page.getByRole('textbox')).not.toBeEditable();
  await startOver();
  await expect(page.getByRole('textbox')).not.toBeEditable();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText(/^That didn’t get through/)).toHaveCount(0);
  await expect(page.getByText('Eggs', { exact: true })).toBeVisible();
});

test('an idea opens as a recipe, is cooked, saved and found among the recipes', async ({ page }) => {
  const asked = await writesRecipes(page);
  await toIdeas(page);
  await page.getByRole('link', { name: /^Tomato soup/ }).click();
  await expect(page.getByRole('heading', { name: 'Tomato soup', level: 1 })).toBeVisible();
  await expect(page.getByText('From RecipeBuddy')).toBeVisible();
  await expect(page.getByText('35 min in all')).toBeVisible();
  await expect(page.getByText('Chop the tomatoes.')).toBeVisible();
  expect(asked[0]).toMatchObject({ idea: { title: 'Tomato soup' }, known: { have: ['tomatoes'] } });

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
  // Opened again later, there is a new conversation, and the recipe is among the others
  await page.goto('/');
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
  await page.goto('/just-cook');
  await expect(page.getByText(hello)).toBeVisible();
  await expect(page.getByText('With tomatoes:')).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByText('Tomato soup', { exact: true })).toBeVisible();
});

test('only what an idea asks one to buy goes on the grocery list', async ({ page }) => {
  await writesRecipes(page, () => ({ json: { draft: { ...soupDraft, ingredients: ['400 g tomatoes', '1 tsp cumin', 'juice of 2 limes', '400 ml coconut milk'], stepIngredients: [[0, 3], [1, 2]] } } }));
  await toIdeas(page, () => said({ say: 'With tomatoes:', next: 'ideas', ideas: [{ ...firstIdeas[2], buy: ['limes', 'coconut milk'] }] }));
  await page.getByRole('link', { name: /^Tomato soup/ }).click();
  await page.getByRole('button', { name: 'Add to grocery list' }).click();
  await expect(page.getByRole('button', { name: 'Add 2 items' })).toBeVisible();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('checkbox', { name: /coconut milk/i })).toBeChecked();
  await expect(sheet.getByRole('checkbox', { name: /tomatoes/i })).not.toBeChecked();
  await page.getByRole('button', { name: 'Add 2 items' }).click();
  await expect(page.getByText('2 items', { exact: false }).first()).toBeVisible();
  await page.getByRole('tab', { name: /^Grocery list/ }).click();
  await expect(page.getByRole('checkbox', { name: /coconut milk/i }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /tomatoes/i }).filter({ visible: true })).toHaveCount(0);
  // A recipe's ingredients are no suggestions for the list
  expect(await page.evaluate(() => localStorage.getItem('groceries.boughtBefore') ?? '[]')).not.toMatch(/coconut/i);
});

test('a timer of an idea leads back to it from another tab', async ({ page }) => {
  await writesRecipes(page);
  await toIdeas(page);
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

test('a page left while a running timer is being looked for on it still shows the timer in the other tab', async ({ page }) => {
  await writesRecipes(page);
  await toIdeas(page);
  await page.getByRole('link', { name: /^Tomato soup/ }).click();
  await page.getByRole('switch', { name: /Cooking mode/ }).click();
  await page.getByRole('button', { name: /20 minutes/ }).first().click();
  const stop = page.getByRole('button', { name: 'Stop timer' });
  await expect(stop).toBeVisible();
  await page.waitForTimeout(600);
  // Scrolling looks for it again; the tab is pressed before there is an answer
  await stop.evaluate((button) => {
    let scroller = button.parentElement;
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    scroller!.dispatchEvent(new Event('scroll', { bubbles: true }));
    [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) => tab.getAttribute('aria-label') === 'Settings')!.click();
  });
  await expect(page).toHaveURL(/\/settings/);
  await expect(page.getByRole('button', { name: /Tomato soup/ }).first()).toBeVisible();
});

test('a recipe that could not be written is tried again, and the limit of the day says so', async ({ page }) => {
  let now: 'offline' | 'works' | 'limit' = 'offline';
  await writesRecipes(page, () => (now === 'offline' ? 'offline' : now === 'limit' ? { status: 429, json: { error: 'limit' } } : { json: { draft: soupDraft } }));
  await toIdeas(page);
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
