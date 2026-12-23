import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/**
 * Pastes like ⌘V / Ctrl+V does: `pictures` image files and, if given, text, on whatever has the focus. Browsers
 * don't let a test write to the real clipboard, so the paste event is made here with what it would carry.
 */
async function paste(page: Page, { pictures = 1, text }: { pictures?: number; text?: string } = {}) {
  await page.evaluate(
    async ({ pictures, text }) => {
      const data = new DataTransfer();
      for (let index = 0; index < pictures; index += 1) {
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 300;
        const context = canvas.getContext('2d')!;
        context.fillStyle = `hsl(${index * 70}, 60%, 60%)`;
        context.fillRect(0, 0, 400, 300);
        const blob = await new Promise<Blob>((done) => canvas.toBlob((made) => done(made!), 'image/png'));
        data.items.add(new File([blob], `picture-${index + 1}.png`, { type: 'image/png' }));
      }
      if (text !== undefined) data.setData('text/plain', text);
      const target = document.activeElement ?? document.body;
      target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    },
    { pictures, text },
  );
}

test('on a computer Photo opens the photo page, where pasted pictures become the photos to read', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'computer', 'Pasting with the keyboard');
  const errors = collectErrors(page);
  await page.goto('/add');
  // The Add page itself takes no picture: a paste there stays where it is
  await paste(page);
  await expect(page).toHaveURL(/\/add$/);

  // Photo leads straight to the photo page, empty
  await page.getByRole('button', { name: /Photo/ }).first().click();
  await expect(page).toHaveURL(/\/from-photo$/);
  // The key as this computer names it: ⌘V on a Mac
  await expect(page.getByText(/You can also paste \((Ctrl\+V|⌘V)\) or drop photos and PDFs here\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read recipe' })).toBeDisabled();

  await paste(page);
  await expect(page.getByRole('button', { name: 'Remove page 1' })).toBeVisible();

  // Each paste is the next page; what doesn't fit is left out, and the page says why
  await paste(page);
  await expect(page.getByRole('button', { name: 'Remove page 2' })).toBeVisible();
  await paste(page, { pictures: 3 });
  await expect(page.getByRole('button', { name: 'Remove page 4' })).toBeVisible();
  await expect(page.getByText("That's 4 pages already. Remove one to add another.")).toBeVisible();
  await page.getByRole('button', { name: 'Remove page 4' }).click();
  await expect(page.getByText("That's 4 pages already.", { exact: false })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('on a computer a pasted picture becomes the cover, a second one replaces it with Undo, and text stays text', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'computer', 'Pasting with the keyboard');
  const errors = collectErrors(page);
  await page.goto('/recipe/new');
  await expect(page.getByText('Drop or paste a photo')).toBeVisible();

  // The title has the cursor, and a picture-only paste is still taken
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
  await paste(page);
  await expect(page.getByRole('button', { name: 'Change photo' })).toBeVisible();
  await expect(page.getByText('Drop or paste a photo')).toHaveCount(0);
  // With a photo, the label says a paste replaces it
  await expect(page.getByText('optional · paste to replace')).toBeVisible();

  await paste(page);
  await expect(page.getByText('Cover photo replaced')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Cover photo replaced')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change photo' })).toBeVisible();

  // Text that comes with a picture goes into the field being typed in, and the cover stays
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await page.getByRole('textbox', { name: 'Title' }).focus();
  await paste(page, { text: 'Shakshuka' });
  await expect(page.getByText('Drop or paste a photo')).toBeVisible();
  expect(errors).toEqual([]);
});

test('on a phone the photo sheet is as before when nothing can be pasted', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'A touch screen');
  const errors = collectErrors(page);
  await page.goto('/add');
  await expect(page.getByText('Ctrl+V')).toHaveCount(0);
  // A phone still asks first: camera, library and, while a picture is copied, paste
  await page.getByRole('button', { name: /Photo/ }).first().click();
  await expect(page.getByRole('button', { name: 'Choose photos' })).toBeVisible();
  await expect(page.getByText('Paste picture')).toHaveCount(0);
  expect(errors).toEqual([]);
});
