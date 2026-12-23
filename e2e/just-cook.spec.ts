// Just cook, steps 1 to 3: from what is at home to a flavour. Nothing here asks the server.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/** Things bought before on this device, as the grocery list keeps them. */
const bought = (page: Page, names: string[]) =>
  page.addInitScript((list) => localStorage.setItem('groceries.boughtBefore', JSON.stringify(list.map((name) => ({ name, unit: '' })))), names);

const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 2 });

test('from what was bought to a flavour and back, and it is all still there', async ({ page }) => {
  const errors = collectErrors(page);
  await bought(page, ['Tomatoes', 'Kitchen roll', 'Celeriac', 'Gouda']);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Just cook' }).click();
  await expect(heading(page, 'What do you have at home?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'gouda', exact: true })).toBeVisible();
  await expect(page.getByText(/kitchen roll/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  await page.getByRole('button', { name: 'celeriac', exact: true }).click();

  // Something of one's own that the table doesn't know
  await page.getByRole('textbox', { name: 'Type an ingredient' }).fill('Kohlrabi');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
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
  await expect(page.getByText('Or select what you bought recently')).toHaveCount(0);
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
  await field.pressSequentially('tom');
  if (hasTouch) await chip('tomatoes').click();
  else await page.keyboard.press('Tab');
  await expect(chip('tomatoes')).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await field.pressSequentially('tom');
  await page.keyboard.press('Enter');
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

test('with the keyboard the focus stays on Next from step to step', async ({ page }) => {
  await bought(page, ['Tomatoes']);
  await page.goto('/just-cook');
  await page.getByRole('button', { name: 'tomatoes', exact: true }).click();
  const next = page.getByRole('button', { name: /^Next/ });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Build your dish')).toBeVisible();
  await expect(next).toBeFocused();
});

test('Next rides on the on-screen keyboard, and the names stay above it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'an on-screen keyboard');
  await page.goto('/just-cook');
  const field = page.getByRole('textbox', { name: 'Type an ingredient' });
  await field.tap();
  // The keyboard takes the window's lower part, as a phone's browser does; what is left is as little as on a small phone
  const size = page.viewportSize()!;
  const left = 340;
  await page.setViewportSize({ width: size.width, height: left });
  await page.keyboard.type('tom');
  const next = page.getByRole('button', { name: /^Next/ });
  await expect(async () => {
    const box = (await next.boundingBox())!;
    expect(Math.round(left - box.y - box.height)).toBe(8);
    const name = (await page.getByRole('button', { name: 'tomatoes', exact: true }).boundingBox())!;
    expect(name.y + name.height).toBeLessThanOrEqual(box.y);
    expect((await field.boundingBox())!.y).toBeGreaterThan(0);
  }).toPass();
  // One tap takes what is typed along
  await next.tap();
  await expect(heading(page, 'Build your dish')).toBeVisible();
  await page.setViewportSize(size);
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'tom', exact: true })).toBeVisible();
});
