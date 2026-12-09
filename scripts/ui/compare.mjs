// Puts the approved mock and the app side by side at the same width, with an overlay of the two, so the differences can
// be listed instead of remembered. Usage (see .claude/skills/verify-ui/SKILL.md):
//
//   npm run ui:compare -- --mock docs/mocks/grocery-list.html --select '#phone' --state groceries.list --width 390
//   npm run ui:compare -- --mock mock.png --app shot.png
//
// --mock    an HTML mock (rendered at --width) or a PNG of one
// --select  the part of an HTML mock that shows the screen (a CSS selector), when the mock shows several
// --state   the atlas state to shoot from the app (screen.state), or --app a PNG already taken
// --width   default 390   --lang en or de
//
// Writes compare.png: mock | app | difference (light where they differ) and prints its path.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { dataUrl, ensureServer, launch, openState, outDir, parseArgs, pickStates, renderHtml, viewportFor } from './shared.mjs';

const args = parseArgs();
if (typeof args.mock !== 'string' || (!args.state && !args.app)) {
  console.error('Give --mock <html or png> and --state <screen.state> (or --app <png>). See scripts/ui/compare.mjs.');
  process.exit(2);
}
const width = Number(args.width ?? 390);
const language = args.lang === 'de' ? 'de' : 'en';
const dir = outDir(args, 'compare');
const browser = await launch();
let server = null;

try {
  let mock;
  if (args.mock.endsWith('.png')) mock = readFileSync(resolve(args.mock));
  else {
    const page = await browser.newPage({ viewport: viewportFor(width) });
    await page.goto(pathToFileURL(resolve(args.mock)).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(600);
    mock = typeof args.select === 'string' ? await page.locator(args.select).first().screenshot() : await page.screenshot();
    await page.close();
  }

  let app;
  if (typeof args.app === 'string') app = readFileSync(resolve(args.app));
  else {
    server = await ensureServer(typeof args.base === 'string' ? args.base : undefined);
    const [item] = await pickStates([String(args.state)]);
    const context = await browser.newContext({
      viewport: viewportFor(width),
      deviceScaleFactor: 1,
      locale: language === 'de' ? 'de-DE' : 'en-US',
      reducedMotion: 'reduce',
      hasTouch: width < 640,
    });
    const page = await context.newPage();
    await openState(page, server.base, item, { lang: language });
    app = await page.screenshot();
    await context.close();
  }

  const shown = Math.min(width, 600);
  const cell = (title, inner) => `<div><div style="margin-bottom:6px">${title}</div>${inner}</div>`;
  const image = (buffer, extra = '') => `<img src="${dataUrl(buffer)}" style="display:block;width:${shown}px;${extra}">`;
  const html = `<body style="margin:0;padding:16px;background:#222;font:13px system-ui;color:#ddd;display:flex;gap:16px;align-items:flex-start">
    ${cell('Mock', image(mock))}
    ${cell('App', image(app))}
    ${cell('Difference (light = differs)', `<div style="position:relative;width:${shown}px;background:#000">${image(mock)}${image(app, 'position:absolute;top:0;left:0;mix-blend-mode:difference')}</div>`)}
  </body>`;
  const file = join(dir, 'compare.png');
  await renderHtml(browser, html, file, shown * 3 + 80);
  console.log(`Compare: ${file}`);
  console.log('List every difference you see (spacing, type, color, radius, alignment, missing pieces), then fix or explain each.');
} finally {
  await browser.close();
  await server?.stop();
}
