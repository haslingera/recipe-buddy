// The popup: reads the page, shows what it found and opens RecipeBuddy with it. How it looks is the kit's: popup.html
// holds the popup's states as the app draws them (`src/components/extension/ExtensionPopup.tsx`, copied out by
// `npm run extension:build`), in both languages, and this only puts them up and fills in the recipe.
import { encodeHandoff } from '../../src/lib/extensionHandoff';
import { recipeFromJsonLd } from '../../src/lib/recipeImport/jsonLd';
import { appUrl } from './built';
import { readPage, type ReadPage } from './readPage';

type State = 'found' | 'reading' | 'none' | 'blocked';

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
  const link = offer?.querySelector<HTMLElement>('[role="button"]');
  link?.addEventListener('click', () => void turnOn());
  link?.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    // Held down, it presses once
    if (!event.repeat) void turnOn();
  });
  if (focused) link?.focus();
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

/** The page's photo fades in like the kit's `Photo`; without one, or if it won't load, the popup starts with the title. */
function fillPhoto(address: string | null, title: string) {
  const frame = part('photo');
  if (!frame) return;
  if (!address) {
    frame.remove();
    return;
  }
  const image = document.createElement('img');
  image.alt = title;
  image.style.transitionDuration = `${fade}ms`;
  image.addEventListener('load', () => image.classList.add('shown'));
  image.addEventListener('error', () => {
    // Its room closes, so Save doesn't jump
    frame.addEventListener('transitionend', () => frame.remove());
    frame.classList.add('gone');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) frame.remove();
  });
  image.src = address;
  frame.firstElementChild?.append(image);
}

/** The title of a state without a recipe. */
const heading = () => root.querySelector('[dir="auto"]')?.textContent ?? '';

function saveWith(page: ReadPage) {
  part('save')?.querySelector('button')?.addEventListener('click', async () => {
    await chrome.tabs.create({ url: `${appUrl}/add${encodeHandoff({ url: page.url, page: page.html })}` });
    window.close();
  });
}

async function start() {
  marking = await chrome.permissions.contains(everySite);
  const reading = setTimeout(() => show('reading'), busyDelay);
  let page: ReadPage | null = null;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id !== undefined) {
      const [read] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
      page = read?.result ?? null;
    }
  } catch {
    // One of Chrome's own pages, or the Web Store: closed to extensions
  }
  clearTimeout(reading);
  // The app itself has nothing to save from
  if (!page || new URL(page.url).origin === appUrl || !/^https?:/.test(page.url)) {
    show('blocked');
    announce(heading());
    return;
  }
  const draft = recipeFromJsonLd(page.html, page.url);
  if (!draft) {
    show('none');
    announce(heading());
    saveWith(page);
    return;
  }
  show('found');
  write('title', draft.title);
  announce(draft.title);
  write('site', new URL(page.url).hostname.replace(/^www\./, ''));
  fillPhoto(draft.imageUrl ?? pagePicture(page), draft.title);
  saveWith(page);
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
