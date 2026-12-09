// Screenshots of the app in the states of the screen atlas, at phone, tablet and computer width, so a change can be
// looked at before it is called done. Usage (see .claude/skills/verify-ui/SKILL.md):
//
//   npm run ui:shoot -- --states recipe.full,groceries --out <folder>
//   npm run ui:shoot -- --states all --widths 390 --lang de
//
// --states  screen or screen.state from src/lib/atlas/screens.ts, comma separated, or `all`
// --widths  default 390,768,1280      --lang   en, de or en,de (default en)
// --data    none, some or many recipes (default some)
// --pages   how many screens of a long page to capture, scrolling down (default 3)
// --motion  let animations run (default: reduced motion, so every still shows where things end up)
// --base    the web app (default http://localhost:8081, started when nothing answers)
//
// Writes one PNG per state, language, width and page, a sheet per state with every width side by side
// (`<screen>.<state>.<lang>.sheet.png`, the one to look at first) and report.md with console errors and anything
// sticking out of the window.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  dataUrl,
  ensureServer,
  escapeHtml,
  launch,
  list,
  openState,
  outDir,
  overflowing,
  parseArgs,
  pickStates,
  renderHtml,
  scrollInfo,
  scrollTo,
  settle,
  viewportFor,
  watchErrors,
} from './shared.mjs';

const args = parseArgs();
const names = list(args.states, null);
if (!names) {
  console.error('Name the states: --states recipe.full,groceries (or --states all). See scripts/ui/shoot.mjs.');
  process.exit(2);
}
const widths = list(args.widths, ['390', '768', '1280']).map(Number);
const languages = list(args.lang, ['en']);
const data = typeof args.data === 'string' ? args.data : 'some';
const pages = Number(args.pages ?? 3);
const dir = outDir(args, 'shoot');

const items = await pickStates(names);
const server = await ensureServer(typeof args.base === 'string' ? args.base : undefined);
const browser = await launch();
const report = [`# Screenshots\n`, `${items.length} states × ${languages.join(', ')} × ${widths.join(', ')} px, data: ${data}\n`];
let problems = 0;

try {
  for (const language of languages) {
    for (const item of items) {
      const name = `${item.screen.key}.${item.state.key}.${language}`;
      const columns = [];
      const notes = [];
      const info = [];
      if (item.state.needsAccount || item.state.needsTestLogin) info.push('needs an account or test login: shown signed out here');
      for (const width of widths) {
        await server.revive();
        // One context per shot: its own IndexedDB, so states never see each other's changes
        const context = await browser.newContext({
          viewport: viewportFor(width),
          deviceScaleFactor: 1,
          locale: language === 'de' ? 'de-DE' : 'en-US',
          reducedMotion: args.motion ? 'no-preference' : 'reduce',
          hasTouch: width < 640,
          isMobile: false,
        });
        const page = await context.newPage();
        const errors = watchErrors(page);
        const shots = [];
        try {
          try {
            await openState(page, server.base, item, { lang: language, data });
          } catch (error) {
            // The server went down while opening the page: start it again and try once more
            if (!/ERR_(CONNECTION_REFUSED|EMPTY_RESPONSE|CONNECTION_RESET)/.test(error.message) || !(await server.revive())) throw error;
            await openState(page, server.base, item, { lang: language, data });
          }
          const scroll = await scrollInfo(page);
          const count = scroll ? Math.min(pages, Math.ceil(scroll.full / scroll.height)) : 1;
          for (let index = 0; index < count; index += 1) {
            if (index > 0) {
              await scrollTo(page, Math.round(index * scroll.height * 0.9));
              await settle(page, { max: 2000 });
            }
            const file = `${name}.${width}${count > 1 ? `.${index + 1}` : ''}.png`;
            const buffer = await page.screenshot({ path: join(dir, file) });
            shots.push({ file, buffer });
          }
          const wide = await overflowing(page);
          if (wide.length) notes.push(`${width}px: sticks out of the window: ${wide.join('; ')}`);
          if (scroll && scroll.full > scroll.height * pages) info.push(`${width}px: longer than ${pages} screen(s); --pages ${Math.ceil(scroll.full / scroll.height)} shows all of it`);
        } catch (error) {
          notes.push(`${width}px: failed: ${error.message.split('\n')[0]}`);
        }
        for (const error of errors) notes.push(`${width}px: ${error}`);
        columns.push({ width, shots });
        await context.close();
      }

      // One sheet per state: the widths side by side, the pages of a long one under each other
      const sheet = join(dir, `${name}.sheet.png`);
      const html = `<body style="margin:0;padding:16px;background:#222;font:13px system-ui;color:#ddd;display:flex;gap:16px;align-items:flex-start">${columns
        .map(
          (column) =>
            `<div><div style="margin-bottom:6px">${column.width}px</div>${column.shots
              .map((shot) => `<img src="${dataUrl(shot.buffer)}" style="display:block;width:${Math.min(column.width, 800)}px;margin-bottom:8px">`)
              .join('')}</div>`,
        )
        .join('')}</body>`;
      await renderHtml(browser, html, sheet, 1800);

      problems += notes.length;
      report.push(`## ${name}\n`, `Sheet: ${sheet}\n`);
      report.push(...(notes.length ? notes.map((note) => `- **${escapeHtml(note)}**`) : ['- no console errors, nothing sticking out']));
      report.push(...info.map((line) => `- (${escapeHtml(line)})`), '');
      console.log(`${name}: ${notes.length ? `${notes.length} note(s)` : 'ok'}`);
    }
  }
} finally {
  await browser.close();
  await server.stop();
}

writeFileSync(join(dir, 'report.md'), report.join('\n'));
console.log(`\n${problems ? `${problems} note(s), see` : 'Done:'} ${join(dir, 'report.md')}`);
console.log(`Look at the *.sheet.png files in ${dir}`);
