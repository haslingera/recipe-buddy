import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

/** Scrolls the page in front by `by`, in small steps like a finger. */
async function scrollBy(page: Page, by: number) {
  await page.evaluate(async (distance) => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find(
      (element) => element.checkVisibility({ visibilityProperty: true }) && element.scrollHeight > element.clientHeight,
    );
    if (!scroller) throw new Error('No page to scroll');
    for (let step = 0; step < 20; step += 1) {
      scroller.scrollTop += distance / 20;
      await new Promise((done) => requestAnimationFrame(done));
    }
  }, by);
  // The tabs' way out or back
  await page.waitForTimeout(650);
}

/** Flicks the page in front as fast as a thumb does (3.5px a millisecond) to `left` from its end; how far under their place the tabs ever were. */
async function flickTo(page: Page, left: number) {
  return page.evaluate(async (rest) => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find(
      (element) => element.checkVisibility({ visibilityProperty: true }) && element.scrollHeight > element.clientHeight,
    )!;
    const tab = document.querySelector('[role="tab"]')!;
    const from = scroller.scrollTop;
    const to = Math.max(0, scroller.scrollHeight - scroller.clientHeight - rest);
    const start = performance.now();
    let furthest = 0;
    let done = 0;
    while (performance.now() - (done || Infinity) < 600) {
      const way = Math.min(Math.abs(to - from), (performance.now() - start) * 3.5);
      scroller.scrollTop = from + Math.sign(to - from) * way;
      if (!done && way === Math.abs(to - from)) done = performance.now();
      await new Promise((next) => requestAnimationFrame(next));
      furthest = Math.max(furthest, tab.getBoundingClientRect().top - (window.innerHeight - 20 - 46));
    }
    return Math.round(furthest);
  }, left);
}

/** How many of the fades over the page's end (`DockBand`) show in the window. */
function fadesInView(page: Page) {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll('[id^="dockBand"]')).filter((gradient) => {
        const svg = gradient.closest('svg')!;
        const box = svg.getBoundingClientRect();
        return svg.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box.top < window.innerHeight && box.bottom > 0;
      }).length,
  );
}

const long = {
  title: 'Slow stew',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`),
  steps: Array.from({ length: 5 }, (_, index) => `Stir the pot well and wait for a while, round ${index + 1}.`),
};

test('on a phone the tabs step away as the page scrolls down, and a little up brings them back', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  const errors = collectErrors(page);
  await writeRecipe(page, long);
  const tab = page.getByRole('tab', { name: /^Groceries|^Grocery/ });
  await expect(tab).toBeInViewport();
  // A page that has just changed its size isn't scrolled by the person for a moment
  await page.waitForTimeout(700);

  await scrollBy(page, 200);
  if (!phone) {
    // A computer has room for them
    await expect(tab).toBeInViewport();
    expect(errors).toEqual([]);
    return;
  }
  await expect(tab).not.toBeInViewport();
  // Their fade goes with them, with nothing else floating there
  await expect.poll(() => fadesInView(page)).toBe(0);

  await scrollBy(page, -30);
  await expect.poll(() => fadesInView(page)).toBe(1);
  await expect(tab).toBeInViewport();

  // They come up with the end of the page, and stay as it scrolls back up
  await scrollBy(page, 100);
  await expect(tab).not.toBeInViewport();
  await scrollBy(page, 9000);
  await expect(tab).toBeInViewport();
  await scrollBy(page, -30);
  await expect(tab).toBeInViewport();

  // Reached with the keyboard while they are away (well away from the end again), they are back
  await scrollBy(page, -9000);
  await scrollBy(page, 200);
  await expect(tab).not.toBeInViewport();
  await tab.focus();
  await expect(tab).toBeInViewport();
  // In their own place, with nothing of the page pushed out of the window for them
  await expect.poll(async () => Math.round((await tab.boundingBox())!.y)).toBe(844 - 20 - 46);

  // Another tab has them at once, and so does coming back to the page where it was left
  await tab.click();
  await expect(tab).toBeInViewport();
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await expect(tab).toBeInViewport();
  expect(errors).toEqual([]);
});

for (const timeline of [true, false]) {
  test(`on a phone the tabs come up with the page's end as far as it scrolls, ${timeline ? 'along the scroll' : 'by the scroll events'}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
    if (!timeline) await page.addInitScript(() => delete (window as { ScrollTimeline?: unknown }).ScrollTimeline);
    await writeRecipe(page, long);
    const tab = page.getByRole('tab', { name: 'Recipes' });
    await expect(tab).toBeInViewport();
    await page.waitForTimeout(700);
    await scrollBy(page, 200);
    await expect(tab).not.toBeInViewport();
    // How far under their place the tabs are with this much of the page left
    const under = (left: number) =>
      page.evaluate(async (rest) => {
        const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find(
          (element) => element.checkVisibility({ visibilityProperty: true }) && element.scrollHeight > element.clientHeight,
        )!;
        scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight - rest;
        // The last scroll event comes a moment after
        await new Promise((done) => setTimeout(done, 200));
        return Math.round(document.querySelector('[role="tab"]')!.getBoundingClientRect().top - (window.innerHeight - 20 - 46));
      }, left);
    expect(await under(110)).toBe(90);
    expect(await under(60)).toBe(60);
    expect(await under(25)).toBe(25);
    // Back a little, and they go back with it
    expect(await under(30)).toBe(30);
    expect(await under(0)).toBe(0);
    // All the way in, they stay
    expect(await under(40)).toBe(0);
    expect(await under(200)).toBe(0);
    // Flicking up and down near the end they don't leave only to come back
    for (const left of [100, 400, 250, 700, 300, 0]) expect(await under(left)).toBe(0);
    // Turned round halfway in, a little up has them glide in from where they are
    await scrollBy(page, -9000);
    await scrollBy(page, 200);
    await expect(tab).not.toBeInViewport();
    expect(await under(40)).toBe(40);
    await under(60);
    await page.waitForTimeout(500);
    expect(await under(60)).toBe(0);
  });
}

test('on a phone the tabs stay where they are while the page is flicked to its end and around it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  await writeRecipe(page, long);
  await expect(page.getByRole('tab', { name: 'Recipes' })).toBeInViewport();
  await page.waitForTimeout(700);
  // From the top to the end, up most of the page and down again, and back from the top
  for (const left of [0, 700, 0, 400, 0, 1000, 0, 9000, 0]) expect(await flickTo(page, left), `flicked to ${left} from the end`).toBe(0);
});

test('on a phone scrolling up has the tabs back at once, and small moves of the thumb don\'t have them flicker', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  await writeRecipe(page, long);
  const tab = page.getByRole('tab', { name: 'Recipes' });
  await expect(tab).toBeInViewport();
  await page.waitForTimeout(700);
  await scrollBy(page, 100);
  // Scrolls by each distance over 80ms, one right after the other, and says how far under their place the tabs were in each frame
  const thumb = (moves: number[]) =>
    page.evaluate(async (distances) => {
      const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find(
        (element) => element.checkVisibility({ visibilityProperty: true }) && element.scrollHeight > element.clientHeight,
      )!;
      const element = document.querySelector('[role="tab"]')!;
      const under: number[] = [];
      const times: number[] = [];
      const began = performance.now();
      const start = scroller.scrollTop;
      while (performance.now() - began < distances.length * 80 + 1300) {
        const at = (performance.now() - began) / 80;
        scroller.scrollTop = start + distances.reduce((sum, distance, index) => sum + distance * Math.min(1, Math.max(0, at - index)), 0);
        await new Promise((next) => requestAnimationFrame(next));
        times.push(performance.now() - began);
        under.push(element.getBoundingClientRect().top - (window.innerHeight - 20 - 46));
      }
      return { under, times };
    }, moves);
  /** How often they turned round. */
  const turns = (under: number[]) => {
    const steps = under.map((value, index) => Math.sign(Math.round(value - (under[index - 1] ?? value)))).filter(Boolean);
    return steps.filter((step, index) => index > 0 && step !== steps[index - 1]).length;
  };
  // Down for 240ms, and up again while they are still on their way out: they turn round there and then
  const once = await thumb([25, 25, 25, -30]);
  expect(Math.max(...once.under)).toBeGreaterThan(0);
  expect(once.times[once.under.indexOf(Math.max(...once.under))]).toBeLessThan(420);
  expect(turns(once.under)).toBe(1);
  expect(Math.round(once.under.at(-1)!)).toBe(0);
  // Down again while they come back: they come all the way
  const wobble = await thumb([25, 25, 25, -20, 40, -20, 40]);
  expect(turns(wobble.under)).toBeLessThanOrEqual(1);
  expect(Math.round(wobble.under.at(-1)!)).toBe(0);
});

test('on a phone the tabs and the search move as one piece', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  await page.goto('/groceries');
  await expect(page.getByPlaceholder('What do you need?')).toBeVisible();
  // The room between the two at points of the way, both ways: the transitions are held there, so a slow computer
  // measures the same
  const rooms = await page.evaluate(() => {
    const root = document.documentElement;
    const tab = document.querySelector('[role="tab"]')!;
    const line = document.querySelector('[placeholder="What do you need?"]')!;
    const measured: { room: number; moved: number }[] = [];
    const start = tab.getBoundingClientRect().top;
    const measure = () => {
      const top = tab.getBoundingClientRect().top;
      measured.push({ room: Math.round(top - line.getBoundingClientRect().bottom), moved: Math.round(top - start) });
    };
    measure();
    root.removeAttribute('data-tabs-still');
    for (const away of [true, false]) {
      root.toggleAttribute('data-tabs-away', away);
      const moves = document.getAnimations().filter((move) => (move.effect as KeyframeEffect).target?.matches('[data-tabs-move]'));
      for (const at of [100, 200, 300]) {
        moves.forEach((move) => {
          move.pause();
          move.currentTime = at;
        });
        measure();
      }
      moves.forEach((move) => move.finish());
    }
    return measured;
  });
  // It was on its way at each of them, not there already
  expect(rooms.slice(1).every(({ moved }) => moved > 0 && moved < 66)).toBe(true);
  expect(new Set(rooms.map(({ room }) => room)).size).toBe(1);
});

test('on a phone the tabs slide out of the window and back without fading', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  await writeRecipe(page, long);
  await expect(page.getByRole('tab', { name: 'Recipes' })).toBeInViewport();
  const seen = await page.evaluate(() => {
    const root = document.documentElement;
    const tab = document.querySelector('[role="tab"]')!;
    const measured: { opacity: number; top: number }[] = [];
    const measure = () => {
      let opacity = 1;
      for (let at: Element | null = tab; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
      measured.push({ opacity, top: tab.getBoundingClientRect().top });
    };
    root.removeAttribute('data-tabs-still');
    for (const away of [true, false]) {
      root.toggleAttribute('data-tabs-away', away);
      const moves = document.getAnimations().filter((move) => (move.effect as KeyframeEffect).target?.matches('[data-tabs-move]'));
      for (const at of [100, 200, 300]) {
        moves.forEach((move) => {
          move.pause();
          move.currentTime = at;
        });
        measure();
      }
      moves.forEach((move) => move.finish());
      measure();
    }
    return measured;
  });
  expect(seen.every(({ opacity }) => opacity === 1)).toBe(true);
  // Away they are below the window's edge, and then back in their place
  expect(seen[3].top).toBeGreaterThanOrEqual(844);
  expect(seen[7].top).toBe(844 - 20 - 46);
});

test('on a phone the line to write in stays in reach while the tabs are away, and brings them back once it is done', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  const errors = collectErrors(page);
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  for (let index = 1; index <= 24; index += 1) {
    await page.keyboard.type(`thing ${index}`);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  // The list glides to its top for each line added
  await page.waitForTimeout(1000);
  const before = (await line.boundingBox())!;
  // The line's backdrop is solid along its outline: no fade over the list
  expect(await fadesInView(page)).toBe(0);
  const tab = page.getByRole('tab', { name: 'Recipes' });

  await scrollBy(page, 200);
  await expect(tab).not.toBeInViewport();
  await expect(line).toBeInViewport();
  // Down into the tabs' place: their height and the gap over them
  expect((await line.boundingBox())!.y - before.y).toBeCloseTo(66, 0);

  await line.click();
  await page.keyboard.type('one more');
  await page.keyboard.press('Enter');
  await expect(page.getByText('one more')).toBeVisible();
  await expect(tab).toBeInViewport();
  expect(errors).toEqual([]);
});
