import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

// What moves as a phone's keyboard comes and goes does it in one step: the page never glides or corrects itself while
// the keys are moving. The keyboard is stood in for by the window shrinking, as Chrome on Android does it.
const keyboard = 300;

type Place = { top: number; width: number };

/** Where each thing is in every frame from now on. */
async function record(page: Page, things: Record<string, string>) {
  await page.evaluate((wanted) => {
    const seen: Record<string, { top: number; width: number }[]> = Object.fromEntries(Object.keys(wanted).map((name) => [name, []]));
    const frame = () => {
      for (const [name, selector] of Object.entries(wanted)) {
        const node = document.querySelector(selector);
        if (!node) continue;
        const { top, width } = node.getBoundingClientRect();
        seen[name].push({ top: Math.round(top), width: Math.round(width) });
      }
      requestAnimationFrame(frame);
    };
    (window as unknown as { seen: typeof seen }).seen = seen;
    requestAnimationFrame(frame);
  }, things);
}

/** The places each thing has been in since the last time, one after the other. */
async function places(page: Page) {
  await page.waitForTimeout(600);
  return page.evaluate(() => {
    const seen = (window as unknown as { seen: Record<string, Place[]> }).seen;
    return Object.fromEntries(
      Object.entries(seen).map(([name, all]) => {
        const steps = all.filter((place, index) => index === 0 || place.top !== all[index - 1].top || place.width !== all[index - 1].width);
        all.splice(0, all.length - 1);
        return [name, steps];
      }),
    );
  });
}

test('the empty grocery list and its line jump up with the keyboard, and back, in one step', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'An on-screen keyboard');
  const errors = collectErrors(page);
  await page.goto('/groceries');
  await expect(page.getByText('Nothing on the list')).toBeVisible();
  await page.waitForTimeout(800);
  await page.getByText('Nothing on the list').evaluate((node) => node.setAttribute('data-title', ''));
  await record(page, { line: '[placeholder="What do you need?"]', title: '[data-title]', tab: '[role=tab]' });
  const size = page.viewportSize()!;

  await page.getByPlaceholder('What do you need?').tap();
  // The browser's own bar goes first, so for a moment the window is taller: the line hangs from its bottom, the rest stays
  await page.setViewportSize({ width: size.width, height: size.height + 50 });
  expect((await places(page)).title).toHaveLength(1);
  await page.setViewportSize(size);
  await places(page);
  await page.setViewportSize({ width: size.width, height: size.height - keyboard });
  const up = await places(page);
  expect(up.line).toHaveLength(2);
  expect(up.title).toHaveLength(2);
  expect(up.title[1].top).toBeLessThan(up.title[0].top);

  // Android's back: the keyboard goes, the focus stays
  await page.setViewportSize(size);
  const down = await places(page);
  expect(down.line).toEqual([up.line[1], up.line[0]]);
  expect(down.title).toEqual([up.title[1], up.title[0]]);
  expect(down.tab.at(-1)).toEqual(up.tab[0]);
  expect(down.tab.length).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('the search jumps up with the keyboard, the plus making room for it in the same step', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'An on-screen keyboard');
  await writeRecipe(page, { title: 'Lentil soup', ingredients: ['200 g lentils'], steps: ['Cook.'] });
  await page.goto('/');
  const line = page.getByPlaceholder('Search recipes');
  await expect(line).toBeVisible();
  await page.waitForTimeout(800);
  await record(page, { line: '[placeholder="Search recipes"]' });
  const size = page.viewportSize()!;

  await line.tap();
  await page.setViewportSize({ width: size.width, height: size.height - keyboard });
  const up = await places(page);
  expect(up.line).toHaveLength(2);
  expect(up.line[1].top).toBeLessThan(up.line[0].top);
  expect(up.line[1].width).toBeGreaterThan(up.line[0].width);
  await expect(page.getByRole('button', { name: 'Add recipe' })).toHaveCount(0);

  await page.setViewportSize(size);
  const down = await places(page);
  expect(down.line).toEqual([up.line[1], up.line[0]]);
  await expect(page.getByRole('button', { name: 'Add recipe' })).toBeVisible();
});
