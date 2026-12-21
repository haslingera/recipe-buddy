// Builds the browser extension (docs/features/browser-extension.md) into extension/dist, ready to load in Chrome
// ("Load unpacked") or to zip for a store:
//
//   npm run extension:build
//   npm run extension:build -- --app https://recipe-buddy--abc123.expo.app   (opens a pull request's preview instead)
//   npm run extension:build -- --base http://localhost:8090 --out <folder>
//
// The popup is the app's own: the build opens /dev/extension in the running web app (started if there is none at
// `--base`), in both languages, and copies the markup and styles of each state. Its scripts are the files in
// extension/src with their types taken out, and the app's own readers they import; nothing is bundled or minified, so
// the stores can read what they review.
import { Buffer } from 'node:buffer';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

import ts from 'typescript';

import { ensureServer, launch, parseArgs, root, settle } from '../ui/shared.mjs';

register('../ui/stubFonts.mjs', import.meta.url);
const { colors, motion } = await import(join(root, 'src/theme.ts'));
const { translations } = await import(join(root, 'src/i18n/translations.ts'));

export const productionApp = 'https://recipe-buddy.expo.app';
const states = ['found', 'reading', 'none', 'blocked'];
const languages = ['en', 'de'];

const args = parseArgs();
const app = new URL(typeof args.app === 'string' ? args.app : productionApp).origin;
const out = resolve(typeof args.out === 'string' ? args.out : join(root, 'extension/dist'));
// Only a folder this build wrote is replaced: --out may point anywhere
if (existsSync(out) && readdirSync(out).length && !existsSync(join(out, 'extension/src/built.js'))) throw new Error(`${out} holds something else; choose an empty folder`);
// Written here first, so a build that fails leaves the last one as it was
const draft = mkdtempSync(join(tmpdir(), 'recipe-buddy-extension-build-'));
process.on('exit', () => rmSync(draft, { recursive: true, force: true }));
const { version } = JSON.parse(readFileSync(join(root, 'extension/package.json'), 'utf8'));

// ---------- the popup, out of the running app ----------
const server = await ensureServer(typeof args.base === 'string' ? args.base : undefined);
const browser = await launch();
const popups = {};
const rules = new Set();
const fontFaces = new Map();
try {
  for (const language of languages) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, locale: language === 'de' ? 'de-DE' : 'en-US', reducedMotion: 'reduce' });
    await page.goto(`${server.base}/dev/extension`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="extension-popup:blocked"]', { timeout: 120_000 });
    // The busy button shows its spinner after `motion.busyDelay`
    await page.waitForSelector('[data-testid="extension-popup:reading"] [role="progressbar"] svg', { timeout: 10_000 });
    await settle(page);
    popups[language] = await page.evaluate(
      (names) => Object.fromEntries(names.map((name) => [name, document.querySelector(`[data-testid="extension-popup:${name}"]`).innerHTML])),
      states,
    );
    // The line in place of the switch once pages are marked, the same in every state
    popups[language].marked = await page.evaluate(() => document.querySelector('[data-testid="extension-popup:marked"] [data-testid="popup:marked"]').outerHTML);
    const css = await page.evaluate(() => {
      const found = { rules: [], fonts: [] };
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (rule instanceof CSSFontFaceRule) found.fonts.push([rule.style.getPropertyValue('font-family').replace(/["']/g, ''), new URL(rule.style.getPropertyValue('src').match(/url\(["']?([^"')]+)/)[1], location.href).href]);
            else found.rules.push(rule.cssText);
          }
        } catch {
          // A sheet from another origin: not ours
        }
      }
      return found;
    });
    css.rules.forEach((rule) => rules.add(rule));
    css.fonts.forEach(([family, url]) => fontFaces.set(family, url));
    await page.close();
  }

  // Only what the popup uses: the rules of its classes, the kit's focus ring and the fonts those name
  const markup = Object.values(popups).flatMap((byState) => Object.values(byState)).join('\n');
  const used = new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/)));
  const kept = [...rules].filter((rule) => {
    if (rule.startsWith(':focus-visible')) return true;
    if (rule.startsWith('@keyframes')) return used.has(`r-animationKeyframes-${rule.match(/-(\w+) /)?.[1]}`) || markup.includes('r-animationKeyframes');
    return !rule.startsWith('@') && [...rule.slice(0, rule.indexOf('{')).matchAll(/\.([\w-]+)/g)].some((match) => used.has(match[1]));
  });
  const fonts = [...fontFaces].filter(([family]) => markup.includes(family) || kept.some((rule) => rule.includes(family)));
  if (!fonts.length || !kept.length) throw new Error('The popup came without its styles or fonts');

  // ---------- the files ----------
  mkdirSync(join(draft, 'fonts'), { recursive: true });

  for (const [family, url] of fonts) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${family}: ${response.status}`);
    writeFileSync(join(draft, 'fonts', `${family}.ttf`), Buffer.from(await response.arrayBuffer()));
  }
  const faces = fonts.map(([family]) => `@font-face { font-family: ${family}; src: url(fonts/${family}.ttf); }`);
  writeFileSync(join(draft, 'popup.css'), `${[...faces, ...kept, ownCss()].join('\n')}\n`);
  const templates = languages.flatMap((language) => [...states, 'marked'].map((state) => `<template id="${language}:${state}">${popups[language][state]}</template>`));
  writeFileSync(
    join(draft, 'popup.html'),
    `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>RecipeBuddy</title>\n<link rel="stylesheet" href="popup.css">\n<script type="module" src="extension/src/popup.js"></script>\n</head>\n<body>\n<div id="root"></div>\n<div id="status" role="status"></div>\n${templates.join('\n')}\n</body>\n</html>\n`,
  );
} finally {
  await browser.close();
  await server.stop();
}

// Each script and whatever it imports, at the same place as in the repository
const done = new Set();
function script(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = file.endsWith('extension/src/built.ts') ? built() : readFileSync(file, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, verbatimModuleSyntax: true } });
  const target = join(draft, relative(root, file).replace(/\.ts$/, '.js'));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    outputText.replace(/(from\s+')(\.[^']+)(')/g, (_, before, path, after) => {
      script(resolve(dirname(file), `${path}.ts`));
      return `${before}${path}.js${after}`;
    }),
  );
}
script(join(root, 'extension/src/popup.ts'));
script(join(root, 'extension/src/background.ts'));

cpSync(join(root, 'extension/icons'), join(draft, 'icons'), { recursive: true });
for (const language of languages) {
  mkdirSync(join(draft, '_locales', language), { recursive: true });
  const { description, save } = translations[language].extension;
  writeFileSync(join(draft, '_locales', language, 'messages.json'), json({ description: { message: description }, action: { message: save } }));
}
const icons = Object.fromEntries([16, 32, 48, 128].map((size) => [size, `icons/icon-${size}.png`]));
writeFileSync(
  join(draft, 'manifest.json'),
  json({
    manifest_version: 3,
    name: 'RecipeBuddy',
    description: '__MSG_description__',
    version,
    default_locale: 'en',
    minimum_chrome_version: '111',
    icons,
    action: { default_title: '__MSG_action__', default_popup: 'popup.html', default_icon: { 16: 'icons/icon-outline-16.png', 32: 'icons/icon-outline-32.png' } },
    background: { service_worker: 'extension/src/background.js', type: 'module' },
    // The page in front, and only once the icon is pressed; all pages only if "Mark pages with a recipe" is turned on
    permissions: ['activeTab', 'scripting'],
    optional_host_permissions: ['<all_urls>'],
    externally_connectable: { matches: [`${app}/*`] },
  }),
);
rmSync(out, { recursive: true, force: true });
cpSync(draft, out, { recursive: true });
console.log(`The extension, opening ${app}: ${out}`);

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function built() {
  const texts = Object.fromEntries(
    languages.map((language) => {
      const { time, detail } = translations[language];
      return [language, { ...time, prep: detail.prepLabel, cook: detail.cookLabel }];
    }),
  );
  return `export const appUrl = ${JSON.stringify(app)};\nexport const texts = ${JSON.stringify(texts, null, 2)};\n`;
}

/** What the app does with its own script: hover and pressed, the switch, the photo's fade, the lines' breath. */
function ownCss() {
  return `html, body { margin: 0; background: ${colors.frame}; }
#root { display: flex; width: 336px; min-height: 60px; }
#status { position: absolute; top: 0; left: 0; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
#root button, #root [role="switch"], #root [role="button"] { user-select: none; }
[data-testid="popup:save"] button:enabled:hover { background-color: ${colors.accentHover}; }
[data-testid="popup:save"] button:enabled:active { background-color: ${colors.accentPressed}; }
[data-testid="popup:toggle"] [role="switch"] > :first-child { background-color: ${colors.borderStrong} !important; transition: background-color ${motion.snap}ms ease-in-out; }
[data-testid="popup:toggle"] [role="switch"]:hover > :first-child { background-color: ${colors.borderStrongHover} !important; }
[data-testid="popup:toggle"] [role="switch"]:active > :first-child { background-color: ${colors.borderStrongPressed} !important; }
[data-testid="popup:toggle"] [aria-checked="true"] > :first-child { background-color: ${colors.green} !important; }
[data-testid="popup:toggle"] [aria-checked="true"]:hover > :first-child { background-color: ${colors.greenHover} !important; }
[data-testid="popup:toggle"] [aria-checked="true"]:active > :first-child { background-color: ${colors.greenPressed} !important; }
[data-testid="popup:toggle"] [role="switch"] > :first-child > :first-child { transition: transform ${motion.snap}ms ease-in-out; }
[data-testid="popup:toggle"] [aria-checked="true"] > :first-child > :first-child { transform: translateX(18px) !important; }
[data-testid="popup:toggle"] [data-refused] * { transition-duration: ${motion.back}ms !important; }
[data-testid="popup:photo"] { overflow: hidden; transition: height ${motion.base}ms ease-in-out; }
[data-testid="popup:photo"].gone { height: 0; }
[data-testid="popup:photo"] img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity linear; }
[data-testid="popup:photo"] img.shown { opacity: 1; }
[data-testid="popup:lines"] > * { animation: breath 1400ms ease-in-out infinite; }
@keyframes breath { 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { [data-testid], [data-testid] * { transition: none !important; } [data-testid="popup:lines"] > * { animation: none; } }`;
}
