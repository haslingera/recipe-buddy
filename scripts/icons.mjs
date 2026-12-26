// Draws the app's icons from one drawing: the empty overview's chef hat with its quiet, happy face (`ChefHatDrawing` in
// src/components/ui/drawings.tsx), white on eucalyptus (the theme's `accent`), with the drawing's honey shape set down
// and to the right like a two-color print. Approved in docs/mocks/app-icon.html.
// Run it after changing the drawing: `npm run icons`. It writes the PNGs into assets/ (see `targets`).
//
// Two weights, by size:
// - Where the icon is big (iOS, Android's launcher and themed icons), it is the drawing itself: its lines (1.6 of the
//   64-unit box, the face as heavy as the hat) and its small face.
// - Where it is icon-sized (the notification icon, the favicon, the browser extension's), its lines are 1.5 of 24 and it
//   has the bigger face of `ChefHatFaceIcon` (whose lines are heavier, 2 of 24, to sit with the app's icon set), since the drawing's lines and face vanish there.
// The honey is left out where the system draws one shape in its own color (Android's themed and notification icons).
//
// The hat takes 44/64 of the icon's square. On Android the launcher shows only the middle 72 of the adaptive icon's
// 108dp, so there the hat is that share of the visible part.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const accent = '#5A716C';
const honey = '#DFA73A';
const white = '#FFFFFF';

// The drawing, in its 64-unit box (keep in step with `ChefHatDrawing`)
const outline = 'M20 46V38a10 10 0 0 1-2-19 14 14 0 0 1 28 0 10 10 0 0 1-2 19v8z';
const band = 'M20 40h24';
const drawingFace = 'M27 30a1.6 1.6 0 0 1 3 0M34 30a1.6 1.6 0 0 1 3 0M29 34c2 2 4 2 6 0';
// The face at icon size: the drawing's, 1.6 times bigger (as in `ChefHatFaceIcon`)
const iconFace = 'M24.6 30Q27 27.6 29.4 30M34.6 30Q37 27.6 39.4 30M28.3 34Q32 36.9 35.7 34';
/** How far the honey shape sits down and right of the lines, as in the drawing. */
const shift = 2.5;

// The hat spans 41 units of the box; drawn at 20 of 24 like an icon, the glyph's square is 49.2 units.
// Centred on its outline...
const outlineBox = '7.4 0.9 49.2 49.2';
// ...or, with the honey, optically: halfway between the middle of everything drawn (lines and honey, 32.8, 26.3) and
// its centre of weight (32.7, 27.6), which is 0.75 units left and 1.45 up from the outline's centre.
const opticalBox = '8.15 2.35 49.2 49.2';

const weights = {
  /** The drawing's: 1.6 units, the face as heavy. */
  drawing: { line: 1.6, face: 1.6, d: drawingFace },
  /** At icon size: 1.5 of 24 for the hat, 1.0 for the face, in units of the 49.2-unit glyph. */
  icon: { line: 1.5 * (49.2 / 24), face: 1.0 * (49.2 / 24), d: iconFace },
};

/** The hat, as an SVG of `px` pixels. */
function hat({ px, color, withHoney, weight, box = withHoney ? opticalBox : outlineBox }) {
  const w = weights[weight];
  const fill = withHoney ? `<path d="${outline}" fill="${honey}" transform="translate(${shift} ${shift})"/>` : '';
  return `<svg width="${px}" height="${px}" viewBox="${box}" fill="none"
    stroke-linecap="round" stroke-linejoin="round">${fill}
    <path d="${outline}${band}" stroke="${color}" stroke-width="${w.line}"/>
    <path d="${w.d}" stroke="${color}" stroke-width="${w.face}"/></svg>`;
}

/**
 * One icon: a square of `size` with the hat at `share` of it, centered.
 * `background` null leaves it transparent; `radius` rounds the square (a share of the size). `box` places the hat
 * otherwise than `hat` would; `margin` leaves room around the square.
 */
function icon({ size, share, color = white, background = null, radius = 0, withHoney = false, weight = 'drawing', box: viewBox, margin = 0 }) {
  const box = size * share;
  const offset = (size - box) / 2;
  const fill = background
    ? `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${background}"/>`
    : '';
  const glyph = share ? hat({ px: box, color, withHoney, weight, box: viewBox }).replace('<svg ', `<svg x="${offset}" y="${offset}" `) : '';
  // `margin` pixels on each side, in units of a drawing that is then that much smaller
  const unit = size / (size - 2 * margin);
  const view = `${-margin * unit} ${-margin * unit} ${size * unit} ${size * unit}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}">${fill}${glyph}</svg>`;
}

const hatShare = 44 / 64;
const adaptiveShare = hatShare * (72 / 108);

const targets = [
  // iOS and the stores: full bleed, the system rounds the corners
  { file: 'assets/icon.png', size: 1024, share: hatShare, background: accent, withHoney: true },
  // Android's adaptive icon: the hat with its honey on its own layer, the eucalyptus behind it, and the lines alone
  // for themed icons (the system colors them)
  { file: 'assets/android-icon-foreground.png', size: 512, share: adaptiveShare, withHoney: true },
  { file: 'assets/android-icon-background.png', size: 512, share: 0, background: accent },
  { file: 'assets/android-icon-monochrome.png', size: 432, share: adaptiveShare },
  // Android's notification icon (the timers): a white shape only, the system colors it (expo-notifications `color`)
  { file: 'assets/notification-icon.png', size: 96, share: 0.92, weight: 'icon' },
  // The browser tab: rounded, the hat larger in the square so it holds at 16 and 32px
  { file: 'assets/favicon.png', size: 48, share: 0.76, background: accent, radius: 0.25, withHoney: true, weight: 'icon' },
  // The web app on a home screen (public/manifest.json, src/app/+html.tsx): rounded where the system shows it as it is;
  // full bleed where the system cuts it to its own shape, which may leave only the middle 80%; and iOS's own
  { file: 'public/icons/icon-192.png', size: 192, share: hatShare, background: accent, radius: 0.25, withHoney: true },
  { file: 'public/icons/icon-512.png', size: 512, share: hatShare, background: accent, radius: 0.25, withHoney: true },
  { file: 'public/icons/icon-maskable-512.png', size: 512, share: hatShare * 0.8, background: accent, withHoney: true },
  { file: 'public/icons/apple-touch-icon.png', size: 180, share: hatShare, background: accent, withHoney: true },
];

// The browser extension's icon (extension/icons): the favicon's drawing. In the toolbar it is the
// lines alone, and the hat fills with honey (information from the app) on a page with a recipe. The stores want the
// large one with room around it
const extensionIcon = { share: 0.76, background: accent, radius: 0.25, withHoney: true, weight: 'icon' };
targets.push(
  ...[16, 32, 48].map((size) => ({ ...extensionIcon, file: `extension/icons/icon-${size}.png`, size })),
  // The lines stay exactly where they are when the honey comes
  ...[16, 32].map((size) => ({ ...extensionIcon, file: `extension/icons/icon-outline-${size}.png`, size, withHoney: false, box: opticalBox })),
  { ...extensionIcon, file: 'extension/icons/icon-128.png', size: 128, margin: 16 },
);

for (const folder of ['extension/icons', 'public/icons']) mkdirSync(join(root, folder), { recursive: true });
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
