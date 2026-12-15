// Draws the app's icons from one drawing: the white chef hat (Solar's, from src/components/ui/icons.tsx) with a quiet,
// happy face, on eucalyptus (the theme's `accent`).
// Run it after changing the drawing: `npm run icons`. It writes the PNGs into assets/ (see `targets`).
//
// The hat takes 44/64 of the icon's square, as approved in docs/mocks/browser-extension.html. Its lines are 1.5
// (Solar's own weight, lighter than the kit's 1.9, which is tuned for 24px buttons); the face (closed, happy eyes and a
// smile) is drawn finer still, 1.0, so it reads as a face at home screen size.
// On Android the launcher shows only the middle 72 of the adaptive icon's 108dp, so there the hat is that share of the
// visible part.
import { chromium } from 'playwright';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const accent = '#5A716C';
const cream = '#FFFFFF';

const hat = `
  <path d="M5 14.584C3.2341 13.8124 2 12.0503 2 10C2 7.23858 4.23858 5 7 5C7.25052 5 7.49673 5.01842 7.73736 5.05399"/>
  <path d="M19 14.584V18C19 19.8856 19 20.8284 18.4142 21.4142C17.8284 22 16.8856 22 15 22H9C7.11438 22 6.17157 22 5.58579 21.4142C5 20.8284 5 19.8856 5 18V14.584"/>
  <path d="M16.2627 5.05399C16.5033 5.01842 16.7495 5 17.0001 5C19.7615 5 22.0001 7.23858 22.0001 10C22.0001 12.0503 20.766 13.8124 19.0001 14.584"/>
  <path d="M16.5 7V6.5C16.5 5.99416 16.4165 5.50782 16.2626 5.05399C15.6604 3.27806 13.9794 2 12 2C10.0206 2 8.33962 3.27806 7.73736 5.05399C7.58346 5.50782 7.5 5.99416 7.5 6.5V7"/>
  <path stroke-linejoin="round" d="M5 18H19"/>
  <g stroke-width="1" stroke-linejoin="round">
    <path d="M8.4 11.4Q9.6 10.2 10.8 11.4"/>
    <path d="M13.2 11.4Q14.4 10.2 15.6 11.4"/>
    <path d="M10.2 13.9Q12 15.3 13.8 13.9"/>
  </g>`;

const hatShare = 44 / 64;
const adaptiveShare = hatShare * (72 / 108);

/**
 * One icon: a square of `size` with the hat at `share` of it, centered.
 * `background` null leaves it transparent; `radius` rounds the square (a share of the size).
 */
function icon({ size, share, color, background = null, radius = 0 }) {
  const box = size * share;
  const offset = (size - box) / 2;
  const fill = background
    ? `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${background}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${fill}
    <svg x="${offset}" y="${offset}" width="${box}" height="${box}" viewBox="0 0 24 24" fill="none" stroke="${color}"
      stroke-width="1.5" stroke-linecap="round">${hat}</svg></svg>`;
}

const targets = [
  // iOS and the stores: full bleed, the system rounds the corners
  { file: 'assets/icon.png', size: 1024, share: hatShare, color: cream, background: accent },
  // Android's adaptive icon: the hat on its own layer, the eucalyptus behind it, and the hat alone for themed icons
  { file: 'assets/android-icon-foreground.png', size: 512, share: adaptiveShare, color: cream },
  { file: 'assets/android-icon-background.png', size: 512, share: 0, color: cream, background: accent },
  { file: 'assets/android-icon-monochrome.png', size: 432, share: adaptiveShare, color: '#FFFFFF' },
  // Android's notification icon (the timers): a white shape only, the system colors it (expo-notifications `color`)
  { file: 'assets/notification-icon.png', size: 96, share: 0.92, color: '#FFFFFF' },
  // The browser tab: rounded like the toolbar icon
  { file: 'assets/favicon.png', size: 48, share: hatShare, color: cream, background: accent, radius: 0.25 },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const target of targets) {
    await page.setViewportSize({ width: target.size, height: target.size });
    await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${icon(target)}`);
    await page.locator('svg').first().screenshot({
      path: join(root, target.file),
      // iOS refuses an icon with transparency, so only a rounded or a layer icon keeps it
      omitBackground: !target.background || target.radius > 0,
    });
    console.log(`${target.file} (${target.size}px)`);
  }
} finally {
  await browser.close();
}
