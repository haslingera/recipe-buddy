import { expect, test } from '@playwright/test';

// The web app on a home screen: what the browser needs to offer it, and to open it without an address bar
test('can be put on the home screen, where it opens in a window of its own', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'RecipeBuddy', display: 'standalone', start_url: '/' });

  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const icons: { src: string; sizes: string }[] = [...manifest.icons, { src: appleIcon!, sizes: '180x180' }];
  for (const icon of icons) {
    // As the browser reads it: a missing file would answer with the app's page
    const size = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, icon.src);
    expect(size, icon.src).toBe(icon.sizes);
  }

  // Chrome's own check: an empty list means it offers to install the app
  const devtools = await page.context().newCDPSession(page);
  const { errors } = await devtools.send('Page.getAppManifest');
  expect(errors).toEqual([]);
});

test('the status bar takes the frame when opened from the home screen, the dark in a browser', async ({ page }) => {
  const color = page.locator('meta[name="theme-color"]');
  await page.goto('/');
  await expect(color).toHaveAttribute('content', '#1F2322');
  // Headless Chromium can't open an installed app, so the page is told it is one
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const answer = real(query);
      if (query.includes('display-mode: standalone')) Object.defineProperty(answer, 'matches', { value: true });
      return answer;
    };
  });
  await page.goto('/');
  await expect(color).toHaveAttribute('content', '#E2E5E0');
});
