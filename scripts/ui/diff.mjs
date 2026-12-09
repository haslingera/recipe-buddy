// Compares two folders of screenshots of the screen atlas (from `npm run ui:shoot`), e.g. `main` against a pull
// request, and lists which states look different, so a change to one screen that moves another is seen. Usage:
//
//   npm run ui:diff -- --before <folder> --after <folder> --out <folder>
//
// Compares the PNGs of the same name (not the sheets) pixel by pixel in the browser (no image library), and writes, per
// state that changed, `<name>.diff.png`: before | after | the difference (red where they differ), plus report.md with
// the changed, new and gone states. A changed state is not a failure: a change is often meant. Exits 0.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { dataUrl, escapeHtml, launch, outDir, parseArgs, renderHtml } from './shared.mjs';

const args = parseArgs();
if (typeof args.before !== 'string' || typeof args.after !== 'string') {
  console.error('Give --before <folder> and --after <folder> of ui:shoot screenshots. See scripts/ui/diff.mjs.');
  process.exit(2);
}
const before = resolve(args.before);
const after = resolve(args.after);
const dir = outDir(args, 'diff');
// Share of pixels that may differ before a shot counts as changed: text antialiasing moves a few
const threshold = Number(args.threshold ?? 0.002);

const shots = (folder) => new Set(readdirSync(folder).filter((file) => file.endsWith('.png') && !file.endsWith('.sheet.png')));
const was = shots(before);
const is = shots(after);
const browser = await launch();
const page = await browser.newPage();
const changed = [];

try {
  for (const file of [...is].filter((name) => was.has(name)).sort()) {
    const a = readFileSync(join(before, file));
    const b = readFileSync(join(after, file));
    if (a.equals(b)) continue;
    const result = await page.evaluate(
      async ([one, two]) => {
        const load = (src) => new Promise((done, fail) => Object.assign(new Image(), { onload() { done(this); }, onerror: fail, src }));
        const [x, y] = await Promise.all([load(one), load(two)]);
        const width = Math.max(x.width, y.width);
        const height = Math.max(x.height, y.height);
        const pixels = (image) => {
          const canvas = Object.assign(document.createElement('canvas'), { width, height });
          const context = canvas.getContext('2d');
          context.fillStyle = '#fff';
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, width, height);
        };
        const p = pixels(x);
        const q = pixels(y);
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const context = canvas.getContext('2d');
        const out = context.createImageData(width, height);
        let differing = 0;
        for (let i = 0; i < p.data.length; i += 4) {
          const delta = Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]);
          const gray = (q.data[i] + q.data[i + 1] + q.data[i + 2]) / 3;
          if (delta > 48) {
            differing += 1;
            out.data.set([220, 30, 30, 255], i);
          } else out.data.set([gray, gray, gray, 70], i);
        }
        context.putImageData(out, 0, 0);
        return { share: differing / (width * height), diff: canvas.toDataURL('image/png'), sized: x.width !== y.width || x.height !== y.height };
      },
      [dataUrl(a), dataUrl(b)],
    );
    if (result.share < threshold && !result.sized) continue;
    const name = file.replace(/\.png$/, '');
    const width = 420;
    const html = `<body style="margin:0;padding:16px;background:#222;font:13px system-ui;color:#ddd">
      <div style="margin-bottom:8px">${escapeHtml(name)} · ${(result.share * 100).toFixed(2)}% of pixels differ</div>
      <div style="display:flex;gap:16px;align-items:flex-start">${[
        ['before', dataUrl(a)],
        ['after', dataUrl(b)],
        ['difference', result.diff],
      ]
        .map(([label, src]) => `<div><div style="margin-bottom:6px">${label}</div><img src="${src}" style="display:block;width:${width}px;background:#fff"></div>`)
        .join('')}</div></body>`;
    await renderHtml(browser, html, join(dir, `${name}.diff.png`), width * 3 + 80);
    changed.push({ name, share: result.share });
    console.log(`${name}: changed (${(result.share * 100).toFixed(2)}%)`);
  }
} finally {
  await browser.close();
}

const added = [...is].filter((file) => !was.has(file)).sort();
const gone = [...was].filter((file) => !is.has(file)).sort();
const report = [
  '# Screen atlas: what looks different',
  '',
  changed.length || added.length || gone.length
    ? `${changed.length} changed, ${added.length} new, ${gone.length} gone (of ${is.size} screenshots).`
    : `Nothing looks different (${is.size} screenshots).`,
  '',
  ...(changed.length ? ['## Changed', '', ...changed.map(({ name, share }) => `- ${name} (${(share * 100).toFixed(2)}%): ${name}.diff.png`), ''] : []),
  ...(added.length ? ['## New', '', ...added.map((file) => `- ${file}`), ''] : []),
  ...(gone.length ? ['## Gone', '', ...gone.map((file) => `- ${file}`), ''] : []),
];
writeFileSync(join(dir, 'report.md'), report.join('\n'));
console.log(`\n${report[2]} See ${join(dir, 'report.md')}`);
