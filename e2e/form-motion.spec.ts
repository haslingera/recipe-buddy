import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

// What moves in the recipe form as its hints and lines come and go moves one way, once: nothing dips and comes back.

/** Records where the element is in every frame from now on. */
async function record(page: Page, selector: string) {
  await page.evaluate((wanted) => {
    const tops: number[] = [];
    (window as unknown as { tops: number[] }).tops = tops;
    const channel = new MessageChannel();
    // Read after everything else in the frame has run, so it is where the frame is painted
    channel.port1.onmessage = () => {
      const node = document.querySelector(wanted);
      if (node) tops.push(node.getBoundingClientRect().top);
    };
    const frame = () => {
      channel.port2.postMessage(0);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, selector);
}

/** How far it was from where it began and ended, at most, once it has come to rest. */
async function strayed(page: Page) {
  await page.waitForTimeout(700);
  return page.evaluate(() => {
    const { tops } = window as unknown as { tops: number[] };
    const ends = [tops[0], tops[tops.length - 1]];
    return Math.max(Math.min(...ends) - Math.min(...tops), Math.max(...tops) - Math.max(...ends));
  });
}

test('going from one ingredient to the next moves nothing below, and a step’s ingredients line opens without shaking', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/recipe/new');
  await page.getByRole('button', { name: 'Add ingredient', exact: true }).click();
  for (const line of ['200 g flour', '2 eggs', '300 ml milk']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  const ingredients = page.getByRole('textbox', { name: 'Ingredient with amount and unit' });
  await ingredients.nth(1).click();
  await expect(ingredients).toHaveCount(3);
  await page.waitForTimeout(700);

  // The hint under the field goes as the next field's comes: what is below both stays where it is
  const add = page.getByRole('button', { name: 'Add ingredient', exact: true });
  await add.evaluate((node) => node.setAttribute('data-watched', ''));
  await record(page, '[data-watched]');
  await ingredients.nth(0).click();
  expect(await strayed(page)).toBeLessThan(2);

  // The line opens under the step's text, where it stays
  await add.evaluate((node) => node.removeAttribute('data-watched'));
  await page.getByRole('button', { name: 'Add step' }).click();
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    // Marked as soon as it is there, to see its first frames too
    new MutationObserver(() => {
      for (const node of document.querySelectorAll('[role=button]')) if (node.textContent === 'Add ingredients') node.setAttribute('data-watched', '');
    }).observe(document.body, { childList: true, subtree: true });
  });
  await record(page, '[data-watched]');
  await page.keyboard.type('x');
  await expect(page.getByRole('button', { name: 'Add ingredients' })).toBeVisible();
  expect(await strayed(page)).toBeLessThan(2);
  expect(errors).toEqual([]);
});
