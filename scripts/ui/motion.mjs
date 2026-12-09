// Records an interaction frame by frame, so motion can be checked instead of guessed: a filmstrip of what the screen
// showed (with the time of each frame), the layout shifts the browser saw, and a video. Usage
// (see .claude/skills/verify-ui/SKILL.md):
//
//   npm run ui:motion -- --state recipe.full --width 390 --do 'click=role=switch[name="Cooking mode"]'
//   npm run ui:motion -- --state groceries.list --do 'click=role=button[name="Add item"]' --do 'type=Milk' --do 'press=Enter'
//
// --state  one screen.state from src/lib/atlas/screens.ts (or --url a path of the app, e.g. /add)
// --do     a step, repeatable, done in order while recording:
//            click=<selector>  tap=<selector>  hover=<selector>  type=<text>  press=<key>
//            wait=<ms>  scroll=<px or end>  (selectors are Playwright's: text=Save, role=button[name="Save"], css)
// --ms     how long to keep recording after the last step (default 1200)
// --width  default 390   --lang en or de   --slow  play animations at a quarter of their speed (CSS and Web
//          animations only; Reanimated runs on its own clock)
// --tiles  frames on the filmstrip (default 18, spread over the recording, always including every layout shift)
//
// Writes filmstrip.png (look at this), frames/, motion.webm and report.md.
import { Buffer } from 'node:buffer';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  dataUrl,
  ensureServer,
  escapeHtml,
  launch,
  list,
  openState,
  outDir,
  parseArgs,
  pickStates,
  renderHtml,
  scrollTo,
  settle,
  viewportFor,
  watchErrors,
} from './shared.mjs';

const args = parseArgs();
const steps = list(args.do, []);
if (!args.state && !args.url) {
  console.error('Name a state (--state recipe.full) or a path (--url /add), and the steps (--do click=…). See scripts/ui/motion.mjs.');
  process.exit(2);
}
const width = Number(args.width ?? 390);
const language = args.lang === 'de' ? 'de' : 'en';
const after = Number(args.ms ?? 1200);
const tiles = Number(args.tiles ?? 18);
const dir = outDir(args, 'motion');
mkdirSync(join(dir, 'frames'), { recursive: true });

const server = await ensureServer(typeof args.base === 'string' ? args.base : undefined);
const browser = await launch();
const notes = [];

try {
  const context = await browser.newContext({
    viewport: viewportFor(width),
    deviceScaleFactor: 1,
    locale: language === 'de' ? 'de-DE' : 'en-US',
    hasTouch: width < 640,
    recordVideo: { dir, size: viewportFor(width) },
  });
  const page = await context.newPage();
  const errors = watchErrors(page);

  if (args.state) {
    const [item] = await pickStates([String(args.state)]);
    await openState(page, server.base, item, { lang: language });
  } else {
    await page.goto(`${server.base}${args.url}`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts?.ready).catch(() => {});
    await settle(page);
  }

  // Layout shifts: the browser reports every box that moved without being asked to (no transform), which is how a
  // jump shows up. Shifts within half a second of a step count as caused by it.
  await page.evaluate(() => {
    window.__shifts = [];
    new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries()) {
        window.__shifts.push({
          time: entry.startTime,
          value: entry.value,
          sources: (entry.sources ?? []).slice(0, 3).map((source) => {
            const node = source.node;
            const label = node?.getAttribute?.('aria-label') || node?.textContent || node?.nodeName || '?';
            return `${label.trim().slice(0, 40)}: y ${Math.round(source.previousRect.y)}→${Math.round(source.currentRect.y)}, h ${Math.round(source.previousRect.height)}→${Math.round(source.currentRect.height)}`;
          }),
        });
      }
    }).observe({ type: 'layout-shift', buffered: false });
  });

  // A click scrolls its target into view first; do that before recording, so the strip shows the interaction only
  const [firstKind, ...firstRest] = (steps[0] ?? '').split('=');
  if (['click', 'tap', 'hover'].includes(firstKind)) {
    await page.locator(firstRest.join('=')).first().scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
    await settle(page, { max: 3000 });
  }

  const cdp = await context.newCDPSession(page);
  if (args.slow) {
    await cdp.send('Animation.enable');
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  }
  const frames = [];
  cdp.on('Page.screencastFrame', async (frame) => {
    frames.push({ time: frame.metadata.timestamp * 1000, data: frame.data });
    await cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await page.waitForTimeout(200);

  const start = Date.now();
  const pageStart = await page.evaluate(() => performance.now());
  const marks = [];
  for (const step of steps) {
    const [kind, ...rest] = step.split('=');
    const value = rest.join('=');
    marks.push({ at: Date.now() - start, step });
    try {
      if (kind === 'click') await page.locator(value).first().click({ timeout: 5000 });
      else if (kind === 'tap') await page.locator(value).first().tap({ timeout: 5000 });
      else if (kind === 'hover') await page.locator(value).first().hover({ timeout: 5000 });
      else if (kind === 'type') await page.keyboard.type(value, { delay: 40 });
      else if (kind === 'press') await page.keyboard.press(value);
      else if (kind === 'wait') await page.waitForTimeout(Number(value));
      else if (kind === 'scroll') await scrollTo(page, value === 'end' ? 'end' : Number(value));
      else throw new Error(`unknown step "${kind}"`);
    } catch (error) {
      notes.push(`step "${step}" failed: ${error.message.split('\n')[0]}`);
    }
  }
  await page.waitForTimeout(after);
  await cdp.send('Page.stopScreencast');
  const shifts = await page.evaluate(() => window.__shifts);

  // Frame times from the screencast are wall clock, like `start`: 0 ms is the first step
  const timed = frames.map((frame, index) => ({ ...frame, ms: Math.round(frame.time - start), index }));
  timed.forEach((frame) => writeFileSync(join(dir, 'frames', `${String(frame.index).padStart(3, '0')}-${frame.ms}ms.png`), Buffer.from(frame.data, 'base64')));

  // The filmstrip: frames spread evenly, plus the ones nearest each layout shift
  const shiftMs = shifts.map((shift) => Math.round(shift.time - pageStart));
  const chosen = new Set();
  for (let index = 0; index < Math.min(tiles, timed.length); index += 1) chosen.add(Math.round((index * (timed.length - 1)) / Math.max(1, Math.min(tiles, timed.length) - 1)));
  for (const ms of shiftMs) {
    const near = timed.reduce((best, frame) => (Math.abs(frame.ms - ms) < Math.abs(best.ms - ms) ? frame : best), timed[0] ?? { index: 0, ms: 0 });
    chosen.add(near.index);
  }
  const strip = [...chosen].sort((a, b) => a - b).map((index) => timed[index]).filter(Boolean);
  const tileWidth = Math.min(width, 320);
  const html = `<body style="margin:0;padding:12px;background:#222;font:12px system-ui;color:#ddd;display:flex;flex-wrap:wrap;gap:10px">${strip
    .map((frame) => {
      const shifted = shiftMs.some((ms) => Math.abs(ms - frame.ms) < 40);
      return `<div><div style="margin-bottom:4px;${shifted ? 'color:#ff8a65;font-weight:bold' : ''}">${frame.ms} ms${shifted ? ' · layout shift' : ''}</div><img src="${dataUrl(Buffer.from(frame.data, 'base64'))}" style="display:block;width:${tileWidth}px;${shifted ? 'outline:3px solid #ff8a65' : ''}"></div>`;
    })
    .join('')}</body>`;
  await renderHtml(browser, html, join(dir, 'filmstrip.png'), Math.min(2000, (tileWidth + 10) * 6 + 24));

  const total = shifts.reduce((sum, shift) => sum + shift.value, 0);
  const report = [
    `# Motion: ${args.state ?? args.url} at ${width}px (${language})\n`,
    `Filmstrip: ${join(dir, 'filmstrip.png')}`,
    `Frames: ${timed.length} in ${timed.length ? timed[timed.length - 1].ms : 0} ms (${join(dir, 'frames')}); the screencast sends a frame only when something changed, so gaps mean stillness.`,
    `Video: ${join(dir, 'motion.webm')}\n`,
    '## Steps',
    ...marks.map((mark) => `- ${mark.at} ms: ${escapeHtml(mark.step)}`),
    '',
    `## Layout shifts (total ${total.toFixed(3)})`,
    ...(shifts.length
      ? shifts.map((shift) => `- ${Math.round(shift.time - pageStart)} ms, ${shift.value.toFixed(3)}: ${shift.sources.join(' | ')}`)
      : ['- none: everything that moved was animated (or nothing moved)']),
    '',
    '## Problems',
    ...(notes.length || errors.length ? [...notes, ...errors].map((note) => `- ${escapeHtml(note)}`) : ['- none']),
  ];
  writeFileSync(join(dir, 'report.md'), report.join('\n'));

  const video = page.video();
  await context.close();
  if (video) renameSync(await video.path(), join(dir, 'motion.webm'));
  console.log(report.join('\n'));
} finally {
  await browser.close();
  await server.stop();
}
