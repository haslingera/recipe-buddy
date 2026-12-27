// Photographs the iPhone app in the states of the screen atlas, in a simulator. Runs on a Mac only, normally GitHub's
// (.github/workflows/ios-check.yml; docs/how-to-test.md, "The iPhone app in a simulator"):
//
//   node --no-warnings scripts/ios/shoot.mjs --app <RecipeBuddy.app> --states overview,recipe.full --lang de --out <folder>
//
// --app     the app, built for the simulator with EXPO_PUBLIC_IOS_CHECK=1
// --states  as for `ui:shoot`: screen or screen.state, comma separated, or `all`
// --lang    en or de (default en)      --data   none, few, some or many recipes (default some)
// --shard   2/3: only the second third of the states, for several Macs side by side
// --pages   how many screens of a long page to capture (default 3)
// --device  default iPhone 17 Pro, on the newest iOS that has it
//
// Each state is a fresh start of the emptied app, told by launch arguments what to show (src/lib/atlas/frame.ios.ts).
// Writes a PNG per state and page, and results.json with the errors the app logged and the pages longer than --pages
// (`cut`). Fails only when a state couldn't be
// shown or the app crashed; how it looks is for a person (or Claude) to judge.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { list, parseArgs, pickStates } from '../ui/shared.mjs';

const bundle = 'com.ahaslinger.recipebuddy';
const args = parseArgs();
const names = list(args.states, null);
if (!names || typeof args.app !== 'string' || typeof args.out !== 'string') {
  console.error('Needs --app, --states and --out. See scripts/ios/shoot.mjs.');
  process.exit(2);
}
const language = args.lang === 'de' ? 'de' : 'en';
const data = typeof args.data === 'string' ? args.data : 'some';
const pages = Number(args.pages ?? 3);
const deviceName = typeof args.device === 'string' ? args.device : 'iPhone 17 Pro';
const out = resolve(args.out);
mkdirSync(out, { recursive: true });

const simctl = (...parts) => execFileSync('xcrun', ['simctl', ...parts], { encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'] });

/** The device by its name, on the newest iOS that has it. */
function findDevice() {
  const byRuntime = Object.entries(JSON.parse(simctl('list', 'devices', 'available', '--json')).devices)
    .filter(([runtime]) => runtime.includes('.iOS-'))
    .map(([runtime, devices]) => ({ version: runtime.split('.iOS-')[1].split('-').map(Number), devices }))
    .sort((a, b) => b.version[0] - a.version[0] || (b.version[1] ?? 0) - (a.version[1] ?? 0));
  for (const { version, devices } of byRuntime) {
    const device = devices.find((each) => each.name === deviceName);
    if (device) return { udid: device.udid, label: `${deviceName}, iOS ${version.join('.')}` };
  }
  throw new Error(`No simulator called "${deviceName}"`);
}

const { udid, label } = findDevice();
console.log(label);

const reduceMotion = (on) => simctl('spawn', udid, 'defaults', 'write', 'com.apple.Accessibility', 'ReduceMotionEnabled', '-bool', String(on));

function bootDevice() {
  // The on-screen keyboard rather than the Mac's
  execFileSync('defaults', ['write', 'com.apple.iphonesimulator', 'ConnectHardwareKeyboard', '-bool', 'false']);
  try {
    simctl('boot', udid);
  } catch (error) {
    if (!/current state: Booted/.test(String(error.stderr))) throw error;
  }
  execFileSync('xcrun', ['simctl', 'bootstatus', udid, '-b'], { stdio: 'inherit', timeout: 600000 });
  simctl('status_bar', udid, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4');
  // Reduced motion, so every still shows where things end up; and no introduction over the keyboard
  reduceMotion(true);
  simctl('spawn', udid, 'defaults', 'write', 'com.apple.keyboard.preferences', 'DidShowContinuousPathIntroduction', '-bool', 'true');
  simctl('install', udid, resolve(args.app));
}

const quit = () => {
  try {
    simctl('terminate', udid, bundle);
  } catch {
    // Not running
  }
};

/** Empties the app as if newly installed, so no state sees what another left behind. */
function emptyApp(home) {
  for (const folder of ['Documents', 'Library', 'tmp']) {
    if (!existsSync(join(home, folder))) continue;
    for (const entry of readdirSync(join(home, folder))) rmSync(join(home, folder, entry), { recursive: true, force: true });
  }
}

const events = (home) => {
  const file = join(home, 'Documents', 'check.log');
  if (!existsSync(file)) return [];
  // A line still being written is read the next time
  return readFileSync(file, 'utf8').split('\n').flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
};

async function waitFor(check, ms) {
  const end = Date.now() + ms;
  for (;;) {
    const found = check();
    if (found || Date.now() > end) return found;
    await sleep(150);
  }
}

const running = () => simctl('spawn', udid, 'launchctl', 'list').includes(`UIKitApplication:${bundle}`);

/** Photographs until two in a row are the same (photos loaded, sheets open), at most `max` ms: a spinner never rests. */
async function shoot(file, max = 7000) {
  const end = Date.now() + max;
  let before = null;
  for (;;) {
    simctl('io', udid, 'screenshot', '--type=png', file);
    const now = readFileSync(file);
    if ((before && before.equals(now)) || Date.now() > end) return;
    before = now;
    await sleep(400);
  }
}

/** Scrolls the page in front to `y` and says how tall it is. */
async function scrollTo(home, y) {
  const done = () => events(home).filter((each) => each.event === 'scrolled');
  const count = done().length;
  // Moved into place, so the app never reads half of it
  const file = join(home, 'Documents', 'check-scroll.txt');
  writeFileSync(`${file}.part`, String(y));
  renameSync(`${file}.part`, file);
  return waitFor(() => done()[count], 5000);
}

const neverOpened = 'the state never opened';

async function photograph(item, home, moving = false) {
  const { screen, state } = item;
  const name = `${screen.key}.${state.key}.${language}${moving ? '.moving' : ''}`;
  const result = { name, shots: [], errors: [], failed: null };
  quit();
  emptyApp(home);
  simctl(
    'launch', '--terminate-running-process', udid, bundle,
    '-atlasScreen', screen.key, '-atlasState', state.key, '-atlasLang', language, '-atlasData', state.data ?? (state.needsRecipes && data === 'none' ? 'some' : data),
    '-AppleLanguages', `(${language})`, '-AppleLocale', language === 'de' ? 'de_DE' : 'en_US',
  );
  const opened = await waitFor(() => events(home).find((each) => each.event === 'opened'), 45000);
  if (!opened) result.failed = running() ? neverOpened : 'the app crashed while opening';

  const take = async (suffix = '') => {
    const file = `${name}${suffix}.png`;
    await shoot(join(out, file));
    result.shots.push(file);
  };
  if (opened) await sleep(600);
  if (opened && state.scroll) {
    await shoot(join(out, `${name}.png`));
    await scrollTo(home, state.scroll === 'end' ? 1e6 : 0);
  }
  await take();
  // The rest of a long page, unless the state is about where it is scrolled to, or a sheet or the like is over it
  const still =
    state.scroll ||
    Object.entries(state.knobs ?? {}).some(
      ([knob, value]) =>
        ['scroll', 'tabs', 'sheet', 'viewer', 'menu', 'tag', 'filter', 'openPage'].includes(knob.split('.').pop()) ||
        value === 'writing' ||
        (knob === 'swap' && !value.startsWith('swapped')),
    );
  if (opened && !still && pages > 1) {
    const top = await scrollTo(home, 0);
    // Each picture is four fifths of a screen on from the last, the final one at the page's end
    const step = (top?.height ?? 0) * 0.8;
    const needed = top?.height ? 1 + Math.max(0, Math.ceil((top.full - top.height - 24) / step)) : 1;
    const count = Math.min(pages, needed);
    if (needed > count) result.cut = `${count} of ${needed} screens`;
    for (let index = 1; index < count; index += 1) {
      await scrollTo(home, Math.round(index * step));
      await take(`.${index + 1}`);
    }
  }
  if (!result.failed && !running()) result.failed = 'the app crashed';
  result.errors = [...new Set(events(home).filter((each) => each.event === 'error').map((each) => each.text))];
  return result;
}

const [part, parts] = (typeof args.shard === 'string' ? args.shard : '1/1').split('/').map(Number);
// Test login exists only on the web's previews
const items = (await pickStates(names)).filter((item) => !item.state.needsTestLogin).filter((_, index) => index % parts === part - 1);
console.log(`${items.length} states`);

bootDevice();
// Started once, so the app has its folders
simctl('launch', udid, bundle);
await sleep(3000);
const home = simctl('get_app_container', udid, bundle, 'data').trim();
const results = [];
// States that end up right only if their animation does: photographed a second time without reduced motion, last
const animated = ['overview.selecting', 'cookbooks.selecting', 'recipe.timerChips', 'groceries.editing', 'groceries.inserting'];
const again = items.filter(({ screen, state }) => animated.includes(`${screen.key}.${state.key}`));
for (const [index, item] of [...items, ...again].entries()) {
  const moving = index >= items.length;
  if (index === items.length) reduceMotion(false);
  const started = Date.now();
  let result;
  try {
    result = await photograph(item, home, moving);
    // A busy Mac now and then takes too long to open the app: once more. A crash is never tried again
    if (result.failed === neverOpened) result = await photograph(item, home, moving);
  } catch (error) {
    result = { name: `${item.screen.key}.${item.state.key}.${language}`, shots: [], errors: [], failed: String(error.stderr || error.message).split('\n')[0] };
  }
  results.push(result);
  const notes = [result.failed && `FAILED: ${result.failed}`, result.cut && `only ${result.cut}`, ...result.errors].filter(Boolean);
  console.log(`${result.name} (${((Date.now() - started) / 1000).toFixed(1)}s): ${notes.length ? notes.join(' | ').slice(0, 400) : 'ok'}`);
  // Kept as it goes, so a run that is stopped still says what it saw
  writeFileSync(join(out, `results.${language}.${part}.json`), JSON.stringify({ device: label, results }, null, 2));
}
quit();

const failed = results.filter((each) => each.failed);
if (failed.length) {
  console.error(`\n${failed.length} state(s) failed: ${failed.map((each) => `${each.name} (${each.failed})`).join(', ')}`);
  process.exitCode = 1;
}
