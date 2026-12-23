// How smoothly the web app animates on a slow phone: plays the interactions where motion is heavy (scrolling, the tab
// bar folding, ticking groceries, folding the ticked ones) on a production build with the CPU slowed down, and counts
// the frames that were missed and what the main thread spent its time on. Run it before and after a change to motion,
// so "smoother" is a number. Usage (see .claude/skills/verify-ui/SKILL.md):
//
//   npm run ui:perf -- --out <folder>                                  the baseline: every scenario, 3 runs each
//   npm run ui:perf -- --scenarios tick,fold --against <folder>/results.json --out <folder2>
//
// --scenarios  comma separated, default all: scroll, navbar, tick, fold, tabs, tabsAgain, add, sheetNew, sheetPick,
//              sheetFilter, cook, ingredient, timerUp
// --runs       runs per scenario, each on a fresh profile (default 3); the report shows the median
// --cpu        how many times slower the CPU runs (default 4, roughly a mid-range Android phone against this machine)
// --profile    also save a CPU profile of each run (<scenario>-<run>.cpuprofile, opens in Chrome's DevTools)
// --dpr        the screen's pixel ratio (default 1; a phone's is 2.6 or so, which makes paint count far more here)
// --against    an earlier results.json: the report shows the change against it
// --dist       an exported build to reuse (from an earlier run's out folder); default: exports the current code
// --dev        measure the dev server instead (port 8081, React's dev mode: much slower, only for a quick look)
// --renders    count instead of time: which components rendered during each scenario, and where each update started
//              (on the dev server, for the components' names; one run, CPU not slowed). Writes renders.md
//
// Writes report.md (read this) and results.json (keep it for --against). Headless Chromium paints without a GPU, so
// the paint part of a frame costs more here than on a phone; the main thread's script, style and layout are what this
// measures well, and what animations driven from JavaScript cost.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

import { ensureServer, launch, list, openState, outDir, parseArgs, pickStates, root, settle } from './shared.mjs';

const args = parseArgs();
const runs = Number(args.runs ?? 3);
const cpu = Number(args.cpu ?? 4);
const dpr = Number(args.dpr ?? 1);
const dir = outDir(args, 'perf');
const frameMs = 1000 / 60;

/**
 * What each scenario opens and does. `prepare` runs before the slowed-down window (scrolling a target into view),
 * `act` inside it; the window stays open `after` ms past the last action, so the animations it started are counted.
 */
const scenarios = {
  scroll: {
    about: 'Overview with many recipes: a long swipe down, then back up (the tab bar folds and unfolds on the way)',
    state: 'overview.list',
    data: 'many',
    after: 600,
    act: async (page) => {
      await swipe(page, 1600, 1200);
      await page.waitForTimeout(300);
      await swipe(page, -1600, 1200);
    },
  },
  navbar: {
    about: 'Overview: a short swipe down that folds the tab bar, a pause, a short swipe up that unfolds it',
    state: 'overview.list',
    data: 'many',
    after: 800,
    act: async (page) => {
      await swipe(page, 400, 600);
      await page.waitForTimeout(800);
      await swipe(page, -300, 600);
    },
  },
  tick: {
    about: 'Grocery list: tapping three items one after another (each draws its check and is crossed out in place; the count on the tab changes)',
    state: 'groceries.list',
    after: 900,
    act: async (page) => {
      for (let index = 0; index < 3; index += 1) {
        await page.getByRole('checkbox', { checked: false }).first().tap({ timeout: 5000 });
        await page.waitForTimeout(700);
      }
    },
  },
  fold: {
    about: 'Grocery list: showing the ticked items, then hiding them again',
    state: 'groceries.list',
    after: 900,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Recently ticked off' }).scrollIntoViewIfNeeded({ timeout: 5000 });
    },
    act: async (page) => {
      const fold = page.getByRole('button', { name: 'Recently ticked off' });
      await fold.tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await fold.tap({ timeout: 5000 });
    },
  },
  tabs: {
    about: 'From the overview to the grocery list and back by the tab bar (the add button goes out and comes back)',
    state: 'overview.list',
    after: 900,
    act: async (page) => {
      await page.getByRole('tab', { name: /Grocery list/ }).tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await page.getByRole('tab', { name: /Recipes/ }).tap({ timeout: 5000 });
    },
  },
  tabsAgain: {
    about: 'The same, once both tabs have been opened before (not measured): coming back to a tab rather than opening it',
    state: 'overview.list',
    after: 900,
    prepare: async (page) => {
      await page.getByRole('tab', { name: /Grocery list/ }).tap({ timeout: 5000 });
      await page.waitForTimeout(1500);
      await page.getByRole('tab', { name: /Recipes/ }).tap({ timeout: 5000 });
      await page.waitForTimeout(1500);
    },
    act: async (page) => {
      await page.getByRole('tab', { name: /Grocery list/ }).tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await page.getByRole('tab', { name: /Recipes/ }).tap({ timeout: 5000 });
    },
  },
  add: {
    about: 'Grocery list: tapping the line to write in, and the window shrinking for a phone keyboard as a browser does',
    state: 'groceries.list',
    after: 1000,
    act: async (page) => {
      await page.getByRole('textbox', { name: 'What do you need?' }).tap({ timeout: 5000 });
      // Android Chrome makes the page smaller once the keyboard is up; no keyboard comes up here
      await page.waitForTimeout(120);
      const { width, height } = page.viewportSize();
      await page.setViewportSize({ width, height: height - 330 });
    },
  },
  sheetNew: {
    about: 'Cookbooks: the sheet for a new cookbook comes up (its name field takes the focus), then goes',
    state: 'cookbooks.list',
    data: 'many',
    after: 700,
    act: async (page) => {
      await page.getByRole('button', { name: 'Add cookbook' }).first().tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await closeSheet(page);
    },
  },
  sheetPick: {
    about: 'A recipe: the sheet with the cookbooks to add it to comes up from the menu, then goes',
    state: 'recipe.full',
    data: 'many',
    after: 700,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'More actions' }).first().tap({ timeout: 5000 });
      await page.waitForTimeout(600);
    },
    act: async (page) => {
      await page.getByText('Add to cookbook', { exact: true }).last().tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await closeSheet(page);
    },
  },
  sheetFilter: {
    about: 'Overview with many recipes: the sheet with the filters comes up, then goes',
    state: 'overview.list',
    data: 'many',
    after: 700,
    act: async (page) => {
      await page.getByRole('button', { name: 'Filters', exact: true }).tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await closeSheet(page);
    },
  },
  cook: {
    about: 'A long recipe: cooking mode switched on, then off again',
    state: 'recipe.long',
    after: 900,
    act: async (page) => {
      const cooking = page.getByRole('switch', { name: 'Cooking mode' }).first();
      await cooking.tap({ timeout: 5000 });
      await page.waitForTimeout(900);
      await cooking.tap({ timeout: 5000 });
    },
  },
  ingredient: {
    about: 'A long recipe: ticking off three ingredients one after another',
    state: 'recipe.long',
    after: 900,
    act: async (page) => {
      for (let index = 0; index < 3; index += 1) {
        await page.getByRole('checkbox', { checked: false }).first().tap({ timeout: 5000 });
        await page.waitForTimeout(700);
      }
    },
  },
  timerUp: {
    about: 'A recipe with a timer that is up, left alone for two seconds: what its pulse costs while nobody does anything',
    state: 'recipe.timerUp',
    after: 2000,
    act: async () => {},
  },
};

/** Taps the dimmed page above a sheet, which closes it. */
async function closeSheet(page) {
  await page.touchscreen.tap(200, 60);
}

const chosen = list(args.scenarios, Object.keys(scenarios));
for (const name of chosen) {
  if (!scenarios[name]) {
    console.error(`No scenario "${name}". Known: ${Object.keys(scenarios).join(', ')}`);
    process.exit(2);
  }
}

/**
 * A finger dragging the page: touches sent one by one, a move every frame, in strokes of at most 500px (a phone's
 * screen) at `speed` px/s; positive scrolls down. Chromium's own synthesized scroll gesture holds the finger still long
 * enough to count as a long press, which on the overview starts selecting instead of scrolling.
 */
async function swipe(page, distance, speed) {
  const cdp = page.__cdp;
  const { width, height } = page.viewportSize();
  const x = Math.round(width / 2);
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: Math.round(y) }] });
  let left = Math.abs(distance);
  while (left > 0) {
    const stroke = Math.min(500, left);
    left -= stroke;
    // Scrolling down, the finger moves up, from low on the screen; scrolling up, the other way
    const from = distance > 0 ? height * 0.8 : height * 0.2;
    const way = distance > 0 ? -1 : 1;
    const steps = Math.max(2, Math.round(((stroke / speed) * 1000) / frameMs));
    await touch('touchStart', from);
    for (let step = 1; step <= steps; step += 1) {
      await touch('touchMove', from + (way * stroke * step) / steps);
      await page.waitForTimeout(frameMs);
    }
    await touch('touchEnd');
  }
}

// --- The app to measure --------------------------------------------------------------------------------------------

const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.wasm': 'application/wasm' };

function run(command, commandArgs, env) {
  return new Promise((done, fail) => {
    const child = spawn(command, commandArgs, { cwd: root, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    child.stdout.on('data', (chunk) => (log = (log + chunk).slice(-4000)));
    child.stderr.on('data', (chunk) => (log = (log + chunk).slice(-4000)));
    child.on('exit', (code) => (code === 0 ? done() : fail(new Error(`${command} ${commandArgs.join(' ')} failed:\n${log}`))));
  });
}

/** A production build of the current code (with the developer tools, which the atlas's /dev/frame needs), served here. */
async function productionServer() {
  let dist = typeof args.dist === 'string' ? resolve(args.dist) : join(tmpdir(), 'recipe-buddy-ui', `perf-dist-${process.pid}`);
  if (typeof args.dist !== 'string') {
    console.log('Exporting a production build (expo export, about a minute) …');
    await run('npx', ['expo', 'export', '--platform', 'web', '--output-dir', dist], { EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_HIDE_DEV_TOOLS: '' });
  }
  if (!existsSync(join(dist, 'client'))) throw new Error(`No exported build in ${dist} (expected client/ and server/)`);
  const require = createRequire(join(root, 'package.json'));
  const { createRequestHandler } = require('expo-server/adapter/http');
  const handle = createRequestHandler({ build: join(dist, 'server') });
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(dist, 'client', path);
    if (path !== '/' && existsSync(file) && statSync(file).isFile()) {
      response.writeHead(200, { 'content-type': mime[extname(file)] ?? 'application/octet-stream' });
      createReadStream(file).pipe(response);
      return;
    }
    handle(request, response, (error) => {
      response.statusCode = error ? 500 : 404;
      response.end(String(error ?? 'not found'));
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, dist, stop: () => new Promise((done) => server.close(done)) };
}

// --- Measuring -----------------------------------------------------------------------------------------------------

/** Starts counting in the page: every frame's time, and the long animation frames with where their time went. */
async function startRecording(page) {
  await page.evaluate(() => {
    const record = { frames: [], long: [], running: true };
    window.__perf = record;
    const tick = (time) => {
      record.frames.push(time);
      if (record.running) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    if (PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) {
      const observer = new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          const end = entry.startTime + entry.duration;
          record.long.push({
            duration: entry.duration,
            blocking: entry.blockingDuration,
            script: entry.scripts.reduce((sum, script) => sum + script.duration, 0),
            styleLayout: entry.styleAndLayoutStart ? end - entry.styleAndLayoutStart : 0,
            scripts: entry.scripts.map((script) => ({ kind: script.invokerType, invoker: script.invoker, duration: script.duration })),
          });
        }
      });
      observer.observe({ type: 'long-animation-frame', buffered: false });
      record.observer = observer;
    }
  });
}

async function stopRecording(page) {
  return page.evaluate(() => {
    const record = window.__perf;
    record.running = false;
    record.observer?.disconnect();
    return { frames: record.frames, long: record.long };
  });
}

const metricNames = ['ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'TaskDuration', 'LayoutCount', 'RecalcStyleCount'];
async function metrics(cdp) {
  const { metrics: all } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(all.filter((metric) => metricNames.includes(metric.name)).map((metric) => [metric.name, metric.value]));
}

/** One run of a scenario on a fresh profile. */
async function measure(browser, base, name, index) {
  const scenario = scenarios[name];
  const context = await browser.newContext({
    // A common Android phone's screen; the pixel ratio stays 1 unless asked, as the GPU-less paint here would dominate
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: dpr,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  page.__cdp = cdp;
  const [item] = await pickStates([scenario.state]);
  await openState(page, base, item, { data: scenario.data ?? 'some', profile: `perf-${process.pid}-${name}-${index}` });
  await scenario.prepare?.(page);
  await settle(page, { max: 3000 });

  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await startRecording(page);
  if (args.profile) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    await cdp.send('Profiler.start');
  }
  const before = await metrics(cdp);
  const started = Date.now();
  let failed = null;
  try {
    await scenario.act(page);
  } catch (error) {
    failed = error.message.split('\n')[0];
  }
  await page.waitForTimeout(scenario.after);
  const after = await metrics(cdp);
  const recorded = await stopRecording(page);
  if (args.profile) {
    const { profile } = await cdp.send('Profiler.stop');
    writeFileSync(join(dir, `${name}-${index + 1}.cpuprofile`), JSON.stringify(profile));
  }
  const wall = Date.now() - started;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await context.close();

  // Missed frames: a gap of two frames' time means one was missed, and so on
  const gaps = recorded.frames.slice(1).map((time, at) => time - recorded.frames[at]);
  const missed = gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / frameMs) - 1), 0);
  const sorted = [...gaps].sort((a, b) => a - b);
  const delta = (key) => (after[key] ?? 0) - (before[key] ?? 0);
  const invokers = {};
  for (const frame of recorded.long) {
    for (const script of frame.scripts) {
      const key = `${script.kind}: ${script.invoker}`.slice(0, 80);
      invokers[key] = (invokers[key] ?? 0) + script.duration;
    }
  }
  return {
    failed,
    wall,
    frames: recorded.frames.length,
    missed,
    // The share of frames shown on time, as a phone's "smoothness": 100% is every frame
    smooth: recorded.frames.length ? (100 * recorded.frames.length) / (recorded.frames.length + missed) : 0,
    p95: sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0,
    worst: sorted.length ? sorted[sorted.length - 1] : 0,
    longFrames: recorded.long.length,
    blocking: recorded.long.reduce((sum, frame) => sum + frame.blocking, 0),
    scriptMs: delta('ScriptDuration') * 1000,
    layoutMs: delta('LayoutDuration') * 1000,
    styleMs: delta('RecalcStyleDuration') * 1000,
    taskMs: delta('TaskDuration') * 1000,
    layouts: delta('LayoutCount'),
    styles: delta('RecalcStyleCount'),
    invokers,
  };
}

// --- Counting renders ------------------------------------------------------------------------------------------

/**
 * Stands in for React DevTools before the app loads: React hands every commit to it, and this counts the components
 * that rendered in it. A subtree whose child is the one it had before bailed out as a whole and is skipped (as DevTools
 * does); inside the rest a component rendered when it is new or did work (`PerformedWork`). Where an update started is a
 * component that rendered while the component above it didn't: its own state changed, or a context it reads.
 */
function renderHook() {
  const components = new Set([0, 1, 11, 14, 15]); // function, class, forwardRef, memo, simple memo
  const nameOf = (fiber) => {
    const type = fiber.type?.render ?? fiber.type?.type ?? fiber.type;
    const own = fiber.type?.displayName || type?.displayName || type?.name;
    if (own) return own;
    // A component without a name (Animated's wrappers are) is named after the one that created it
    for (let owner = fiber._debugOwner; owner; owner = owner._debugOwner) {
      const ownerType = owner.type?.render ?? owner.type?.type ?? owner.type;
      const ownerName = owner.type?.displayName || ownerType?.displayName || ownerType?.name;
      if (ownerName) return `Anonymous in ${ownerName}`;
    }
    return 'Anonymous';
  };
  const add = (map, key) => (map[key] = (map[key] ?? 0) + 1);
  window.__renders = null;
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    isDisabled: false,
    renderers: new Map(),
    inject(renderer) {
      const id = this.renderers.size + 1;
      this.renderers.set(id, renderer);
      return id;
    },
    checkDCE() {},
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(_id, root) {
      const counts = window.__renders;
      if (!counts) return;
      counts.commits += 1;
      let inCommit = 0;
      const startedHere = {};
      // [fiber, whether the nearest component above it rendered]
      const stack = [[root.current.child, true]];
      while (stack.length) {
        const [first, parentRendered] = stack.pop();
        for (let fiber = first; fiber; fiber = fiber.sibling) {
          const before = fiber.alternate;
          let rendered = parentRendered;
          if (components.has(fiber.tag)) {
            rendered = !before || (fiber.flags & 1) === 1;
            if (rendered) {
              const name = nameOf(fiber);
              inCommit += 1;
              add(counts.renders, name);
              if (!before) add(counts.mounts, name);
              else if (!parentRendered) {
                add(counts.origins, name);
                add(startedHere, name);
              }
            }
          }
          if (fiber.child && (!before || fiber.child !== before.child)) stack.push([fiber.child, rendered]);
        }
      }
      counts.perCommit.push(inCommit);
      // The biggest commits, with where they started, as those are the long frames
      counts.biggest.push({ renders: inCommit, startedAt: startedHere });
      counts.biggest.sort((a, b) => b.renders - a.renders);
      counts.biggest.length = Math.min(counts.biggest.length, 3);
    },
  };
}

/** One run of a scenario on the dev server, counting renders instead of timing frames. */
async function countRenders(browser, base, name) {
  const scenario = scenarios[name];
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-US' });
  await context.addInitScript(renderHook);
  const page = await context.newPage();
  page.__cdp = await context.newCDPSession(page);
  const [item] = await pickStates([scenario.state]);
  await openState(page, base, item, { data: scenario.data ?? 'some', profile: `renders-${process.pid}-${name}` });
  await scenario.prepare?.(page);
  await settle(page, { max: 3000 });
  await page.evaluate(() => (window.__renders = { commits: 0, renders: {}, mounts: {}, origins: {}, perCommit: [], biggest: [] }));
  let failed = null;
  try {
    await scenario.act(page);
  } catch (error) {
    failed = error.message.split('\n')[0];
  }
  await page.waitForTimeout(scenario.after);
  const counts = await page.evaluate(() => window.__renders);
  await context.close();
  return { failed, ...counts };
}

function rendersReport(all) {
  const top = (map, count) =>
    Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, count)
      .map(([key, value]) => `${key} ${value}`)
      .join(', ') || 'none';
  const sum = (map) => Object.values(map).reduce((total, value) => total + value, 0);
  return [
    '# Renders during each scenario (dev server, one run)\n',
    'Commits: how often React changed the page. Renders: components that ran. Started at: components that rendered',
    'while the one above them didn\'t, so the update began there (their own state, or a context they read). New: mounted.\n',
    '| Scenario | Commits | Renders | Biggest commit | New |',
    '| --- | --- | --- | --- | --- |',
    ...Object.entries(all).map(([name, counts]) => `| ${name} | ${counts.commits} | ${sum(counts.renders)} | ${Math.max(0, ...counts.perCommit)} | ${sum(counts.mounts)} |`),
    '',
    ...Object.entries(all).flatMap(([name, counts]) => [
      `## ${name}`,
      `- **Started at**: ${top(counts.origins, 12)}`,
      `- **Rendered most**: ${top(counts.renders, 20)}`,
      `- **New**: ${top(counts.mounts, 8)}`,
      `- **Biggest commits**: ${counts.biggest.map((commit) => `${commit.renders} renders, started at ${top(commit.startedAt, 6)}`).join('; ') || 'none'}`,
      ...(counts.failed ? [`- **Problem**: ${counts.failed}`] : []),
      '',
    ]),
  ].join('\n');
}

if (args.renders) {
  const server = await ensureServer();
  const browser = await launch();
  const all = {};
  try {
    for (const name of chosen) {
      process.stdout.write(`${name} … `);
      all[name] = await countRenders(browser, server.base, name);
      console.log(`${all[name].commits} commits`);
    }
  } finally {
    await browser.close();
    await server.stop();
  }
  const report = rendersReport(all);
  writeFileSync(join(dir, 'renders.md'), report);
  writeFileSync(join(dir, 'renders.json'), JSON.stringify(all, null, 2));
  console.log(`\n${report}\nWritten to ${dir}`);
  process.exit(0);
}

// --- The report ----------------------------------------------------------------------------------------------------

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const columns = [
  ['smooth', 'Frames on time', (value) => `${value.toFixed(0)}%`, 'higher'],
  ['missed', 'Missed frames', (value) => value.toFixed(0), 'lower'],
  ['p95', 'p95 frame', (value) => `${value.toFixed(0)} ms`, 'lower'],
  ['worst', 'Worst frame', (value) => `${value.toFixed(0)} ms`, 'lower'],
  ['scriptMs', 'Script', (value) => `${value.toFixed(0)} ms`, 'lower'],
  ['styleMs', 'Style', (value) => `${value.toFixed(0)} ms`, 'lower'],
  ['layoutMs', 'Layout', (value) => `${value.toFixed(0)} ms`, 'lower'],
  ['layouts', 'Layouts', (value) => value.toFixed(0), 'lower'],
];

function summarize(results) {
  return Object.fromEntries(
    Object.entries(results).map(([name, list]) => [name, Object.fromEntries(columns.map(([key]) => [key, median(list.map((result) => result[key]))]))]),
  );
}

const server = args.dev ? await ensureServer() : await productionServer();
const browser = await launch();
const results = {};
const problems = [];
try {
  for (const name of chosen) {
    results[name] = [];
    for (let index = 0; index < runs; index += 1) {
      process.stdout.write(`${name} ${index + 1}/${runs} … `);
      const result = await measure(browser, server.base, name, index);
      if (result.failed) problems.push(`${name} run ${index + 1}: ${result.failed}`);
      console.log(`${result.smooth.toFixed(0)}% on time, ${result.missed} missed, script ${result.scriptMs.toFixed(0)} ms, layout ${result.layoutMs.toFixed(0)} ms`);
      results[name].push(result);
    }
  }
} finally {
  await browser.close();
  await server.stop();
}

const summary = summarize(results);
const earlier = typeof args.against === 'string' ? JSON.parse(readFileSync(args.against, 'utf8')) : null;
const cell = (name, [key, , format, better]) => {
  const now = summary[name][key];
  const was = earlier?.summary?.[name]?.[key];
  if (was === undefined) return format(now);
  const change = now - was;
  const good = better === 'higher' ? change > 0 : change < 0;
  // Runs of the same code differ by up to a quarter (more for single runs), so a smaller change is marked as noise
  const real = Math.abs(change) > Math.max(0.25 * Math.abs(was), key === 'smooth' ? 2 : 1);
  return `${format(now)} (${change >= 0 ? '+' : ''}${format(change)}${real ? (good ? ' ✓' : ' ✗') : ' ≈'})`;
};

const report = [
  `# Animation performance on the web (${args.dev ? 'dev server' : 'production build'}, CPU ${cpu}× slower, 412×915 touch at ${dpr}×)\n`,
  `Median of ${runs} runs per scenario, each on a fresh profile.${earlier ? ` Changes against ${args.against}.` : ''}`,
  'Frames on time: the share of the 60 per second that were shown. Script, style and layout: main-thread time over the',
  'whole scenario (slowed down). Layouts: how often the page was laid out; an animation of a size runs one per frame.\n',
  `| Scenario | ${columns.map(([, label]) => label).join(' | ')} |`,
  `| --- | ${columns.map(() => '---').join(' | ')} |`,
  ...chosen.map((name) => `| ${name} | ${columns.map((column) => cell(name, column)).join(' | ')} |`),
  '',
  '## Scenarios',
  ...chosen.map((name) => `- **${name}**: ${scenarios[name].about}`),
  '',
  '## Where the long frames spent their script time (all runs)',
  'MessagePort.onmessage is React rendering (its scheduler runs there); FrameRequestCallback is code run once a frame',
  '(Animated on the web); DIV#root.on… are React event handlers (a tap, a focus).\n',
  ...chosen.flatMap((name) => {
    const totals = {};
    for (const result of results[name]) for (const [key, value] of Object.entries(result.invokers)) totals[key] = (totals[key] ?? 0) + value;
    const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return [`- **${name}**: ${top.length ? top.map(([key, value]) => `${key} ${value.toFixed(0)} ms`).join('; ') : 'no long frames'}`];
  }),
  '',
  '## Problems',
  ...(problems.length ? problems.map((problem) => `- ${problem}`) : ['- none']),
  '',
  args.dev ? '' : `Build: ${server.dist} (reuse with --dist)`,
];
writeFileSync(join(dir, 'report.md'), report.join('\n'));
writeFileSync(join(dir, 'results.json'), JSON.stringify({ cpu, dpr, runs, dev: !!args.dev, summary, results }, null, 2));
console.log(`\n${report.join('\n')}\nWritten to ${dir}`);
