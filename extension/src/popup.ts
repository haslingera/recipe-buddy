// The popup: reads the page, shows what it found and has it saved, or opens RecipeBuddy with it. How it looks is the kit's: popup.html
// holds the popup's states as the app draws them (`src/components/extension/ExtensionPopup.tsx`, copied out by
// `npm run extension:build`), in both languages, and this only puts them up and fills in the recipe.
import { encodeHandoff } from '../../src/lib/extensionHandoff';
import { recipeFromJsonLd } from '../../src/lib/recipeImport/jsonLd';
import { appUrl } from './built';
import { allJobs, isFailure, type Job, type SaveRequest, type SeenRequest, type Shown } from './jobs';
import { readPage, type ReadPage } from './readPage';

type State = 'found' | 'reading' | 'none' | 'blocked' | Job['state'];

/** `motion.busyDelay` and `motion.base` in src/theme.ts. */
const busyDelay = 300;
const fade = 250;

const everySite = { origins: ['<all_urls>'] };
const language = chrome.i18n.getUILanguage().toLowerCase().startsWith('de') ? 'de' : 'en';
const root = document.getElementById('root') as HTMLElement;
document.documentElement.lang = language;

function part(name: string): HTMLElement | null {
  return root.querySelector(`[data-testid="popup:${name}"]`);
}

/** Puts a text where the kit's `Text` has one. */
function write(name: string, text: string) {
  const target = part(name)?.firstElementChild;
  if (target) target.textContent = text;
}

/** Whether the icon already tells of pages with a recipe: turned on once, and then the popup no longer offers it. */
let marking = false;

function show(state: State) {
  const focused = part('offer')?.contains(document.activeElement);
  root.replaceChildren((document.getElementById(`${language}:${state}`) as HTMLTemplateElement).content.cloneNode(true));
  root.dataset.state = state;
  const offer = part('offer');
  if (marking) {
    offer?.remove();
    return;
  }
  const link = onLink('offer', () => void turnOn());
  if (focused) link?.focus();
}

/** The words to press in a line of text, as the kit's `TextLink` has them. */
function onLink(name: string, press: () => void): HTMLElement | null {
  const link = part(name)?.querySelector<HTMLElement>('[role="button"]') ?? null;
  link?.addEventListener('click', press);
  link?.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    // Held down, it presses once
    if (!event.repeat) press();
  });
  return link;
}

/** "Yes, please." is Chrome's permission for all sites. Turning it off again is in the icon's own menu (background.ts). */
async function turnOn() {
  // Chrome asks the person itself, and may close the popup for it: the service worker marks the pages either way
  if (!(await chrome.permissions.request(everySite).catch(() => false))) return;
  marking = true;
  const offer = part('offer');
  if (!offer) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    offer.remove();
    return;
  }
  // Its room closes, with the gap above it
  offer.style.overflow = 'hidden';
  const gap = getComputedStyle(offer.parentElement as HTMLElement).rowGap;
  const closing = offer.animate([{ height: `${offer.offsetHeight}px`, marginTop: '0px' }, { height: '0px', marginTop: `-${gap}` }], { duration: fade, easing: 'ease-in-out', fill: 'forwards' });
  closing.onfinish = () => offer.remove();
}

/** Read out by screen readers, which don't notice that the popup has changed. */
function announce(text: string) {
  (document.getElementById('status') as HTMLElement).textContent = text;
}

/** Pictures that wouldn't load, so the next state doesn't try again. */
const broken = new Set<string>();
/** The one already shown: in the next state it is there at once. */
let loaded: string | null = null;

/** The page's photo fades in like the kit's `Photo`; without one, or if it won't load, the popup starts with the title. */
function fillPhoto(address: string | null, title: string) {
  const frame = part('photo');
  if (!frame) return;
  if (!address || broken.has(address)) {
    frame.remove();
    return;
  }
  const image = document.createElement('img');
  image.alt = title;
  image.style.transitionDuration = `${fade}ms`;
  if (loaded === address) image.classList.add('shown');
  image.addEventListener('load', () => {
    loaded = address;
    image.classList.add('shown');
  });
  image.addEventListener('error', () => {
    broken.add(address);
    // Its room closes, so Save doesn't jump
    frame.addEventListener('transitionend', () => frame.remove());
    frame.classList.add('gone');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) frame.remove();
  });
  image.src = address;
  frame.firstElementChild?.append(image);
}

/** The title of a state without a recipe, or the label of its button. */
const heading = (of: 'title' | 'button' = 'title') => root.querySelector(of === 'title' ? '[dir="auto"]' : 'button')?.textContent ?? '';

async function open(path: string) {
  await chrome.tabs.create({ url: `${appUrl}${path}` });
  window.close();
}

function onButton(name: string, press: () => void) {
  part(name)?.querySelector('button')?.addEventListener('click', press);
}

/** Opens RecipeBuddy with the recipe in its form. */
const edit = (page: ReadPage) => void open(`/add${encodeHandoff({ url: page.url, page: page.html })}`);

function fill({ title, site, photo }: Shown) {
  write('title', title);
  write('site', site);
  fillPhoto(photo, title);
}

const sheet = () => root.firstElementChild?.firstElementChild as HTMLElement | null | undefined;

/** Puts up a state that follows the one shown: the sheet's room opens or closes, and the keyboard stays where it was. */
function follow(state: State, shown: Shown) {
  const before = sheet()?.offsetHeight;
  // While it is saved there is nothing to press: the action that comes after takes the focus then
  const keyboard = root.contains(document.activeElement) || root.dataset.keyboard === 'waiting';
  show(state);
  fill(shown);
  const next = root.querySelector<HTMLElement>('[data-testid="popup:save"] button, [data-testid="popup:outcome"] [role="button"]');
  root.dataset.keyboard = keyboard && !next ? 'waiting' : '';
  if (keyboard) next?.focus();
  const now = sheet();
  if (!now || !before || before === now.offsetHeight || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  now.animate([{ height: `${before}px` }, { height: `${now.offsetHeight}px` }], { duration: fade, easing: 'ease-in-out' });
}

/** The save this popup shows, or has just asked for (then without an id until the service worker has made its job). */
let shownJob: string | null = null;
let asked: { from: number; url: string } | null = null;

/** Has the service worker save it, which goes on when the popup is closed. */
function save(from: number, page: ReadPage, shown: Shown) {
  // Said at once, without a moment of "Saving…" first
  if (!navigator.onLine) {
    showJob({ id: '', from, page, shown, state: 'offline' });
    return;
  }
  shownJob = null;
  delete root.dataset.job;
  asked = { from, url: page.url };
  follow('saving', shown);
  announce(heading('button'));
  // It couldn't even be kept to work on
  const refused = () => showJob({ id: '', from, page, shown, state: 'failed' });
  chrome.runtime.sendMessage({ type: 'save', from, page, shown } satisfies SaveRequest).then((kept) => kept === false && refused(), refused);
}

function showJob(job: Job) {
  shownJob = job.id;
  asked = null;
  if (root.dataset.job === job.id && root.dataset.state === job.state) return;
  // Already there from pressing Save: the button keeps turning
  if (!(job.state === 'saving' && root.dataset.state === 'saving')) {
    follow(job.state, job.shown);
    const said = [...(part('outcome')?.querySelectorAll('[dir="auto"]') ?? [])].map((line) => line.textContent);
    announce(said.length ? said.join(' ') : heading('button'));
  }
  root.dataset.job = job.id;
  onButton('save', () => save(job.from, job.page, job.shown));
  onLink('outcome', () => {
    if (job.state === 'saved' && job.recipe) void open(`/recipe/${encodeURIComponent(job.recipe)}`);
    else if (job.state === 'saved') void open('/');
    else if (job.state === 'local') void open('/sign-in');
    else void open('/recipe/new');
  });
  // Seen: the "!" goes off the icon, and the popup starts with the page in front next time
  if (job.id && isFailure(job.state)) void chrome.runtime.sendMessage({ type: 'seen', id: job.id } satisfies SeenRequest);
}

chrome.storage.session.onChanged.addListener((changes) => {
  for (const { newValue } of Object.values(changes)) {
    const job = newValue as Job | undefined;
    if (!job?.id) continue;
    if (job.id === shownJob || (asked && job.from === asked.from && job.page.url === asked.url)) showJob(job);
  }
});

async function start() {
  marking = await chrome.permissions.contains(everySite);
  // One that failed while the popup was closed comes first, whatever page is in front now: it is what the "!" is about
  const failed = (await allJobs()).find((job) => isFailure(job.state));
  if (failed) {
    showJob(failed);
    return;
  }
  const reading = setTimeout(() => show('reading'), busyDelay);
  let page: ReadPage | null = null;
  let from: number | undefined;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id !== undefined) {
      from = tab.id;
      const [read] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
      page = read?.result ?? null;
    }
  } catch {
    // One of Chrome's own pages, or the Web Store: closed to extensions
  }
  clearTimeout(reading);
  // The app itself has nothing to save from
  if (!page || from === undefined || new URL(page.url).origin === appUrl || !/^https?:/.test(page.url)) {
    show('blocked');
    announce(heading());
    return;
  }
  // This page's recipe is being saved, or was
  const job = (await allJobs()).findLast((one) => one.from === from && one.page.url === page.url);
  if (job) {
    showJob(job);
    return;
  }
  const draft = recipeFromJsonLd(page.html, page.url);
  if (!draft) {
    show('none');
    announce(heading());
    onButton('save', () => edit(page));
    return;
  }
  show('found');
  const shown: Shown = { title: draft.title, site: new URL(page.url).hostname.replace(/^www\./, ''), photo: draft.imageUrl ?? pagePicture(page) };
  fill(shown);
  announce(draft.title);
  const tab = from;
  onButton('save', () => save(tab, page, shown));
  onButton('edit', () => edit(page));
}

/** The picture the page names for sharing, where its recipe data has none. */
function pagePicture({ html, url }: ReadPage): string | null {
  for (const meta of new DOMParser().parseFromString(html, 'text/html').querySelectorAll('meta[property]')) {
    // Not og:image:width and the like. The import takes the same ones (`pageImage` in src/lib/recipeImport/page.ts)
    if (!/^(og:image(:secure_url|:url)?|twitter:image(:src)?)$/.test(meta.getAttribute('property') ?? '')) continue;
    const content = meta.getAttribute('content')?.trim();
    if (!content) continue;
    try {
      const address = new URL(content, url);
      if (/^https?:$/.test(address.protocol)) return address.href;
    } catch {
      // Not an address: the next one may be
    }
  }
  return null;
}

void start();
