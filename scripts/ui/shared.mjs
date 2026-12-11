// Shared by the UI tools in scripts/ui (shoot, motion, compare): the web server, the browser, the screen atlas's
// states and how a page is opened in one of them. See .claude/skills/verify-ui/SKILL.md for how they are used.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

export const root = resolve(fileURLToPath(import.meta.url), '../../..');

/** Phone, tablet (the narrow layout from 640px) and computer (the wide layout from 900px). */
export const viewports = {
  390: { width: 390, height: 844 },
  768: { width: 768, height: 1024 },
  1280: { width: 1280, height: 800 },
};

export function viewportFor(width) {
  return viewports[width] ?? { width, height: width < 640 ? 844 : 900 };
}

/** `--name value` and `--flag` arguments, as a map. A repeated name collects its values in a list. */
export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const part = argv[index];
    if (!part.startsWith('--')) continue;
    const name = part.slice(2);
    const next = argv[index + 1];
    const value = next === undefined || next.startsWith('--') ? true : (index += 1, next);
    if (args[name] === undefined) args[name] = value;
    else args[name] = [].concat(args[name], value);
  }
  return args;
}

export function list(value, fallback) {
  if (value === undefined || value === true) return fallback;
  return [].concat(value).flatMap((part) => String(part).split(',')).map((part) => part.trim()).filter(Boolean);
}

export function outDir(args, name) {
  const dir = resolve(typeof args.out === 'string' ? args.out : join(tmpdir(), 'recipe-buddy-ui', `${name}-${stamp()}`));
  mkdirSync(dir, { recursive: true });
  return dir;
}

function stamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
}

async function answers(url, wait = 5000) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(wait) });
    return response.status < 500;
  } catch {
    return false;
  }
}

/**
 * The web app at `base`: used as it is when something answers there, otherwise started (`expo start --web`) and
 * stopped again by `stop()`. The first page of a fresh server takes a while, as Metro bundles on demand. Metro's
 * server rendering grows with every page and can run out of memory after a hundred or so, so `revive()` starts it
 * again when it stopped answering; the tools call it before each state.
 */
export async function ensureServer(base = 'http://localhost:8081') {
  let child = null;
  const port = new URL(base).port || '8081';

  const start = async () => {
    console.log(`Starting the web app on port ${port} (expo start --web) …`);
    child = spawn('npx', ['expo', 'start', '--web', '--port', port], {
      cwd: root,
      // A bigger heap than the default, as in .claude/launch.json
      env: { ...process.env, BROWSER: 'none', EXPO_NO_TELEMETRY: '1', NODE_OPTIONS: '--max-old-space-size=8192' },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });
    let log = '';
    child.stdout.on('data', (chunk) => (log = (log + chunk).slice(-4000)));
    child.stderr.on('data', (chunk) => (log = (log + chunk).slice(-4000)));
    const end = Date.now() + 240000;
    while (!(await answers(base))) {
      if (child.exitCode !== null || Date.now() > end) throw new Error(`The web app did not start:\n${log}`);
      await new Promise((done) => setTimeout(done, 2000));
    }
  };

  const stop = async () => {
    if (!child) return;
    const group = -child.pid;
    child = null;
    for (const signal of ['SIGTERM', 'SIGKILL']) {
      try {
        process.kill(group, signal);
      } catch {
        return;
      }
      await new Promise((done) => setTimeout(done, 3000));
    }
  };

  // Whatever still holds the port (a hung server started elsewhere): its process, found through lsof
  const freePort = async () => {
    const { execSync } = await import('node:child_process');
    try {
      const pids = execSync(`lsof -ti tcp:${port} -sTCP:LISTEN`, { encoding: 'utf8' }).split(/\s+/).filter(Boolean);
      for (const pid of pids) process.kill(Number(pid), 'SIGKILL');
      if (pids.length) await new Promise((done) => setTimeout(done, 2000));
    } catch {
      // Nothing listens, or no lsof
    }
  };

  if (!(await answers(base))) await start();
  return {
    base,
    stop,
    revive: async () => {
      // A server busy collecting garbage answers slowly; only one that doesn't answer for a while is gone
      if (await answers(base, 20000)) return false;
      console.log('The web app stopped answering (Metro out of memory?); starting it again.');
      await stop();
      await freePort();
      await start();
      return true;
    },
  };
}

export async function launch() {
  return chromium.launch();
}

/** Every state of every screen in the atlas (src/lib/atlas/screens.ts), as `{ screen, state }`. */
export async function atlasStates() {
  const { atlasGroups } = await import(join(root, 'src/lib/atlas/screens.ts'));
  return atlasGroups.flatMap((group) => group.screens.flatMap((screen) => screen.states.map((state) => ({ screen, state }))));
}

/**
 * The states asked for: `screen` alone means all its states, `screen.state` one of them. Unknown names fail with the
 * list of known ones, so a typo doesn't quietly shoot nothing.
 */
export async function pickStates(names) {
  const all = await atlasStates();
  if (names.includes('all')) return all;
  const picked = [];
  for (const name of names) {
    const [screenKey, stateKey] = name.split('.');
    const matches = all.filter(({ screen, state }) => screen.key === screenKey && (!stateKey || state.key === stateKey));
    if (!matches.length) {
      const known = all.map(({ screen, state }) => `${screen.key}.${state.key}`).join(', ');
      throw new Error(`No atlas state "${name}". Known: ${known}`);
    }
    picked.push(...matches);
  }
  return picked;
}

/**
 * The address that opens a state the way the atlas does: /dev/frame fills the profile with the made-up recipes and
 * moves on to the screen. Signed out, as test login only exists on previews and the `dev` alias.
 */
export function frameUrl(base, { screen, state }, { lang = 'en', data = 'some', profile } = {}) {
  const shown = state.data ?? (state.needsRecipes && data === 'none' ? 'some' : data);
  const params = new URLSearchParams({
    // `profile` gives a fresh profile, for a tool that changes the data (ui:perf ticks groceries)
    testProfile: profile ?? `atlas-out-${shown}-${lang}`,
    atlasLang: lang,
    data: shown,
    screen: screen.key,
    state: state.key,
    login: '0',
  });
  if (state.scene) params.set('atlasScene', state.scene);
  return `${base}/dev/frame?${params}`;
}

/** Collects what the page complains about, without the noise of a server route that has no key here. */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/Failed to load resource: .*(503|401|404)/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** Opens a state and waits until its screen has settled: moved on from /dev/frame, fonts loaded, nothing moving. */
export async function openState(page, base, item, options) {
  await page.goto(frameUrl(base, item, options), { waitUntil: 'domcontentloaded' });
  await page.waitForURL((url) => !url.pathname.startsWith('/dev/frame'), { timeout: 90000 }).catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await settle(page);
  if (item.state.scroll) {
    await scrollTo(page, item.state.scroll === 'end' ? 'end' : 0);
    await settle(page);
  }
}

/** Waits until two screenshots a moment apart are the same (at most a few seconds). */
export async function settle(page, { quiet = 300, max = 6000 } = {}) {
  const end = Date.now() + max;
  let last = null;
  await page.waitForTimeout(400);
  while (Date.now() < end) {
    const shot = (await page.screenshot()).toString('base64');
    if (shot === last) return;
    last = shot;
    await page.waitForTimeout(quiet);
  }
}

/** The element the page scrolls in (the document itself never scrolls on the web, see WebStyles.web.tsx). */
export async function scrollInfo(page) {
  return page.evaluate(() => {
    let best = null;
    for (const element of Array.from(document.querySelectorAll('*'))) {
      const style = getComputedStyle(element);
      if (!/(auto|scroll)/.test(style.overflowY)) continue;
      const room = element.scrollHeight - element.clientHeight;
      if (room > 4 && (!best || element.clientHeight * element.clientWidth > best.area)) {
        best = { area: element.clientHeight * element.clientWidth, height: element.clientHeight, full: element.scrollHeight };
        document.querySelectorAll('[data-ui-scroller]').forEach((other) => other.removeAttribute('data-ui-scroller'));
        element.setAttribute('data-ui-scroller', '');
      }
    }
    return best;
  });
}

export async function scrollTo(page, where) {
  await scrollInfo(page);
  await page.evaluate((to) => {
    const element = document.querySelector('[data-ui-scroller]');
    if (!element) return;
    element.scrollTop = to === 'end' ? element.scrollHeight : to;
  }, where);
}

/** Elements that stick out of the window sideways: on a phone that is almost always a layout bug. */
export async function overflowing(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found = [];
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      // The inside of an icon counts as the icon (an svg clips its own drawing)
      if (element.ownerSVGElement) continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.right > width + 1 || box.left < -1) {
        // Something leaving off the edge on purpose (the add button) is see-through or hidden
        let hidden = false;
        for (let node = element; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (Number(style.opacity) < 0.05 || style.visibility === 'hidden' || node.getAttribute('aria-hidden') === 'true') hidden = true;
        }
        if (hidden) continue;
        // Inside something that scrolls sideways (chip rows) or clips, it is meant to be
        let parent = element.parentElement;
        let clipped = false;
        while (parent) {
          const style = getComputedStyle(parent);
          if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
            const parentBox = parent.getBoundingClientRect();
            if (parentBox.right <= width + 1 && parentBox.left >= -1) clipped = true;
            break;
          }
          parent = parent.parentElement;
        }
        if (clipped) continue;
        const named = element.closest('[aria-label]');
        const label = (named?.getAttribute('aria-label') || element.textContent || element.tagName).trim().slice(0, 40);
        found.push(`${label} (${Math.round(box.left)}–${Math.round(box.right)}px of ${width})`);
      }
    }
    return [...new Set(found)].slice(0, 8);
  });
}

/** Renders HTML to a PNG with the same browser: how the tools lay images out side by side without an image library. */
export async function renderHtml(browser, html, path, width = 1600) {
  const page = await browser.newPage({ viewport: { width, height: 400 } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path, fullPage: true });
  await page.close();
}

export function dataUrl(buffer) {
  return `data:image/png;base64,${buffer.toString('base64')}`;
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
}
