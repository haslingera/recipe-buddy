import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

// From the repository's root, where the tests run: a one-page PDF with the recipe's title on it
const pdf = 'assets/samples/lentil-soup.pdf';

/** Pastes a PDF of `size` bytes like ⌘V / Ctrl+V would (the clipboard can't be written in a test). */
async function pastePdf(page: Page, name: string, size: number) {
  await page.evaluate(
    ({ name, size }) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(size)], name, { type: 'application/pdf' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    },
    { name, size },
  );
}

/** The server's answer to the photo page: the recipe it read. Gives back what was sent. */
async function answerPages(page: Page) {
  const sent: unknown[][] = [];
  await page.route('**/import-photos', async (route) => {
    sent.push((route.request().postDataJSON() as { photos: unknown[] }).photos);
    await route.fulfill({
      json: {
        draft: {
          title: 'Lentil soup',
          description: null,
          servings: 4,
          prepTime: null,
          cookTime: 30,
          ingredients: ['250 g brown lentils', '1 onion, diced'],
          steps: ['Soften the onion.', 'Add the lentils and simmer.'],
          imageUrl: null,
          language: 'en',
        },
        // Even if the model boxed something on the PDF, it is never the cover
        dish: { photo: 0, top: 0, left: 0, bottom: 800, right: 800 },
      },
    });
  });
  return sent;
}

/**
 * Opens the file picker the way this width does: on a computer the photo page's Add a page tile; on a phone the
 * sheet's Choose a file row, opening the sheet first from the photo page (`sheetOpen` when the Add page opened it).
 */
async function chooseFiles(page: Page, computer: boolean, files: string[], sheetOpen = false) {
  if (!computer && !sheetOpen) await page.getByRole('button', { name: 'Add a page' }).click();
  const chooser = page.waitForEvent('filechooser');
  if (computer) await page.getByRole('button', { name: 'Add a page' }).click();
  else await page.getByRole('button', { name: /Choose a file/ }).click();
  await (await chooser).setFiles(files);
}

test('a PDF chosen on the photo page is read into the form, without a cover', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  const computer = testInfo.project.name === 'computer';
  const sent = await answerPages(page);
  await page.goto('/add');
  await page.getByRole('button', { name: /Photo or file/ }).click();
  if (computer) await expect(page).toHaveURL(/\/from-photo$/);
  else await expect(page.getByText('A photo or file of the recipe')).toBeVisible();

  await chooseFiles(page, computer, [pdf], true);
  await expect(page).toHaveURL(/\/from-photo$/);
  await expect(page.getByRole('img', { name: 'PDF 1: lentil-soup' })).toBeVisible();
  await expect(page.getByText('PDF', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Read recipe' }).click();
  await expect(page).toHaveURL(/\/recipe\/new\?from=photo/);
  await expect(page.getByText('Read from a PDF')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Lentil soup');
  // Sent whole, as a PDF, and no cover was made from it
  expect(sent[0]).toEqual([{ pdf: expect.stringMatching(/^JVBERi0xLjQK/) }]);
  await expect(page.getByRole('button', { name: 'Change photo' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a PDF over 10 MB is not added, and the page says what to do instead', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/from-photo');
  await expect(page.getByRole('button', { name: 'Read recipe' })).toBeDisabled();
  await pastePdf(page, 'Whole cookbook.pdf', 11 * 1024 * 1024);
  await expect(page.getByText('This PDF is too big (over 10 MB).', { exact: false })).toBeVisible();
  await expect(page.getByRole('img', { name: /PDF 1/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Read recipe' })).toBeDisabled();
  expect(errors).toEqual([]);
});
