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

/** Whether the end of the page's sheet (`SheetEnd`), which the tabs stand under, shows in the window. */
function sheetEndInView(page: Page) {
  return page.evaluate(() => {
    const end = Array.from(document.querySelectorAll('[data-tabs-move="further"]')).find((element) => !element.querySelector('[role="tab"]'))!;
    return end.checkVisibility({ visibilityProperty: true }) && end.getBoundingClientRect().top < window.innerHeight;
  });
}

const ingredients = Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`);
const stir = 'Stir the pot well and wait for a while';
const long = { title: 'Slow stew', ingredients, steps: Array.from({ length: 5 }, (_, index) => `${stir}, round ${index + 1}.`) };
/** On a computer the preparation is beside the ingredients, so it takes longer steps to have as much to scroll. */
const longWide = { ...long, steps: long.steps.map((step) => `${step} ${`${stir}. `.repeat(28).trim()}`) };
const longFor = (page: Page) => (page.viewportSize()!.width < 640 ? long : longWide);

test('the tabs step away as the page scrolls down, and a little up brings them back', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, longFor(page));
  const tab = page.getByRole('tab', { name: /^Groceries|^Grocery/ });
  await expect(tab).toBeInViewport();
  // A page that has just changed its size isn't scrolled by the person for a moment
  await page.waitForTimeout(700);

  await scrollBy(page, 200);
  await expect(tab).not.toBeInViewport();
  // The sheet's end goes with them, its round corners too
  await expect.poll(() => sheetEndInView(page)).toBe(false);

  await scrollBy(page, -60);
  await expect.poll(() => sheetEndInView(page)).toBe(true);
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
  await expect.poll(async () => Math.round((await tab.boundingBox())!.y)).toBe(page.viewportSize()!.height - 20 - 46);

  // Another tab has them at once, and so does coming back to the page where it was left
  await tab.click();
  await expect(tab).toBeInViewport();
  await page.getByRole('tab', { name: 'Recipes' }).click();
  await expect(tab).toBeInViewport();
  expect(errors).toEqual([]);
});

for (const timeline of [true, false]) {
  test(`the tabs come up with the page's end as far as it scrolls, ${timeline ? 'along the scroll' : 'by the scroll events'}`, async ({ page }) => {
      if (!timeline) await page.addInitScript(() => delete (window as { ScrollTimeline?: unknown }).ScrollTimeline);
    await writeRecipe(page, longFor(page));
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
    expect(await under(130)).toBe(120);
    expect(await under(110)).toBe(110);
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
    await under(95);
    await page.waitForTimeout(500);
    expect(await under(95)).toBe(0);
  });
}

test('the tabs stay where they are while the page is flicked to its end and around it', async ({ page }) => {
  await writeRecipe(page, longFor(page));
  await expect(page.getByRole('tab', { name: 'Recipes' })).toBeInViewport();
  await page.waitForTimeout(700);
  // From the top to the end, up most of the page and down again, and back from the top
  for (const left of [0, 700, 0, 400, 0, 1000, 0, 9000, 0]) expect(await flickTo(page, left), `flicked to ${left} from the end`).toBe(0);
});

test('small ups and downs of the thumb leave the tabs as they are', async ({ page }) => {
  await writeRecipe(page, longFor(page));
  const tab = page.getByRole('tab', { name: 'Recipes' });
  await expect(tab).toBeInViewport();
  await page.waitForTimeout(700);
  // Scrolls by each distance over 130ms, one right after the other, and says how far under their place the tabs were at least and at most
  const thumb = (moves: number[]) =>
    page.evaluate(async (distances) => {
      const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find(
        (element) => element.checkVisibility({ visibilityProperty: true }) && element.scrollHeight > element.clientHeight,
      )!;
      const element = document.querySelector('[role="tab"]')!;
      const under: number[] = [];
      const began = performance.now();
      const start = scroller.scrollTop;
      while (performance.now() - began < distances.length * 130 + 600) {
        const at = (performance.now() - began) / 130;
        scroller.scrollTop = start + distances.reduce((sum, distance, index) => sum + distance * Math.min(1, Math.max(0, at - index)), 0);
        await new Promise((next) => requestAnimationFrame(next));
        under.push(Math.round(element.getBoundingClientRect().top - (window.innerHeight - 20 - 46)));
      }
      return [Math.min(...under), Math.max(...under)];
    }, moves);
  // As the owner's thumb moved: there they stay there, away they stay away
  const small = [37, -22, 28, -22, 36, -47, 37, -37];
  // Down and back up a little first: from the very top the way down counts from there
  await scrollBy(page, 300);
  await expect(tab).not.toBeInViewport();
  await scrollBy(page, -60);
  await expect(tab).toBeInViewport();
  await page.waitForTimeout(500);
  expect(await thumb(small)).toEqual([0, 0]);
  await scrollBy(page, 150);
  await expect(tab).not.toBeInViewport();
  await page.waitForTimeout(500);
  expect(await thumb([-37, 22, -28, 40, -22, 36, -40])).toEqual([120, 120]);
});

test('the tabs and the search move as one piece', async ({ page }) => {
  await page.goto('/groceries');
  await expect(page.getByPlaceholder('What do you need?')).toBeVisible();
  // The room between the two over the first 60% of the way and back over the same (only after that do the tabs go on, out
  // of the window), both ways: the transitions are held there, so a slow computer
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
      for (const at of away ? [60, 100, 140] : [260, 300, 340]) {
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
  expect(rooms.slice(1).every(({ moved }) => moved > 0 && moved < 60)).toBe(true);
  expect(new Set(rooms.map(({ room }) => room)).size).toBe(1);
});

test('turned back midway, the tabs, the search and the sheet’s end still move as one piece', async ({ page }) => {
  await page.goto('/groceries');
  await expect(page.getByPlaceholder('What do you need?')).toBeVisible();
  const rooms = await page.evaluate(async () => {
    const root = document.documentElement;
    const tab = document.querySelector('[role="tab"]')!;
    const line = document.querySelector('[placeholder="What do you need?"]')!;
    const start = tab.getBoundingClientRect().top;
    const hold = (at: number) => {
      const moves = document.getAnimations().filter((move) => (move.effect as KeyframeEffect).target?.matches('[data-tabs-move]'));
      moves.forEach((move) => {
        move.pause();
        move.currentTime = at;
      });
      const top = tab.getBoundingClientRect().top;
      return { room: Math.round(top - line.getBoundingClientRect().bottom), moved: Math.round(top - start) };
    };
    root.removeAttribute('data-tabs-still');
    root.toggleAttribute('data-tabs-away', true);
    const out = hold(140);
    root.toggleAttribute('data-tabs-away', false);
    return [out, hold(40), hold(80)];
  });
  expect(rooms.every(({ moved }) => moved > 0)).toBe(true);
  expect(rooms[2].moved).toBeLessThan(rooms[0].moved);
  expect(new Set(rooms.map(({ room }) => room))).toEqual(new Set([rooms[0].room]));
  expect(rooms[0].room).toBe(await page.evaluate(() => 20 + 20 + Math.round((document.querySelector('[placeholder="What do you need?"]')!.closest('[data-field-frame]')!.getBoundingClientRect().bottom) - document.querySelector('[placeholder="What do you need?"]')!.getBoundingClientRect().bottom)));
});

test('the tabs slide out of the window and back without fading', async ({ page }) => {
  await writeRecipe(page, longFor(page));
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
  expect(seen[3].top).toBeGreaterThanOrEqual(page.viewportSize()!.height);
  expect(seen[7].top).toBe(page.viewportSize()!.height - 20 - 46);
});

test('the line to write in stays in reach while the tabs are away, and brings them back once it is done', async ({ page }) => {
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
  // As far from the sheet's end as from the window's sides on a phone
  const end = await page.evaluate(() => window.innerHeight - 20 - 46 - 20);
  const paper = (await page.locator('[data-field-frame]').filter({ has: line }).boundingBox())!;
  expect(end - (paper.y + paper.height)).toBeCloseTo(20, 0);
  if (page.viewportSize()!.width < 640) expect(paper.x).toBeCloseTo(20, 0);
  const tab = page.getByRole('tab', { name: 'Recipes' });

  await scrollBy(page, 200);
  await expect(tab).not.toBeInViewport();
  await expect(line).toBeInViewport();
  // Down to the window's bottom, as far above it as it was above the sheet's end
  expect((await line.boundingBox())!.y - before.y).toBeCloseTo(86, 0);

  await line.click();
  await page.keyboard.type('one more');
  await page.keyboard.press('Enter');
  await expect(page.getByText('one more')).toBeVisible();
  await expect(tab).toBeInViewport();
  expect(errors).toEqual([]);
});

for (const smooth of [true, false]) {
  test(`with a mouse wheel ${smooth ? 'that scrolls smoothly' : 'that jumps with each notch'} the tabs step away and come back`, async ({ page }, info) => {
    test.skip(info.project.name !== 'computer', 'A phone has no wheel');
    await writeRecipe(page, longFor(page));
    const tab = page.getByRole('tab', { name: 'Recipes' });
    await expect(tab).toBeInViewport();
    await page.waitForTimeout(700);
    const box = page.viewportSize()!;
    await page.mouse.move(box.width / 2, box.height / 2);
    // Notches of 100px, slowly, one by one
    const notches = async (count: number, by: number) => {
      for (let notch = 0; notch < count; notch += 1) {
        for (let part = 0; part < (smooth ? 10 : 1); part += 1) {
          await page.mouse.wheel(0, smooth ? by / 10 : by);
          if (smooth) await page.waitForTimeout(16);
        }
        await page.waitForTimeout(300);
      }
      await page.waitForTimeout(500);
    };
    await notches(3, 100);
    await expect(tab).not.toBeInViewport();
    await notches(1, -100);
    await expect(tab).toBeInViewport();
  });
}
