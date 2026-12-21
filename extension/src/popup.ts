// The popup: reads the page, shows what it found and opens RecipeBuddy with it. How it looks is the kit's: popup.html
// holds the popup's states as the app draws them (`src/components/extension/ExtensionPopup.tsx`, copied out by
// `npm run extension:build`), in both languages, and this only puts them up and fills in the recipe.
import { encodeHandoff } from '../../src/lib/extensionHandoff';
import { recipeFromJsonLd, type ImportedDraft } from '../../src/lib/recipeImport/jsonLd';
import { appUrl, texts } from './built';
import { readPage, type ReadPage } from './readPage';

type State = 'found' | 'reading' | 'none' | 'blocked';

/** `motion.busyDelay` and `motion.base` in src/theme.ts. */
const busyDelay = 300;
const fade = 250;

const everySite = { origins: ['<all_urls>'] };
const language = chrome.i18n.getUILanguage().toLowerCase().startsWith('de') ? 'de' : 'en';
const words = texts[language];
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

function show(state: State, marking: boolean) {
  const template = document.getElementById(`${language}:${state}`) as HTMLTemplateElement;
  root.replaceChildren(template.content.cloneNode(true));
  root.dataset.state = state;
  const control = part('toggle')?.firstElementChild as HTMLElement | undefined;
  if (!control) return;
  setSwitch(control, marking);
  const turn = async () => {
    const on = control.getAttribute('aria-checked') !== 'true';
    setSwitch(control, on);
    // Chrome asks the person itself, and may close the popup for it: the service worker marks the pages either way
    const done = await (on ? chrome.permissions.request(everySite) : chrome.permissions.remove(everySite)).catch(() => false);
    if (!done) setSwitch(control, !on);
  };
  control.addEventListener('click', () => void turn());
  control.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    void turn();
  });
}

function setSwitch(control: HTMLElement, on: boolean) {
  control.setAttribute('aria-checked', String(on));
}

/** As `formatMinutes` in src/lib/format.ts. */
function duration(minutes: number): string {
  const fill = (text: string) => text.replace('%{hours}', String(Math.floor(minutes / 60))).replace('%{minutes}', String(minutes % 60));
  return fill(minutes < 60 ? words.minutes : minutes % 60 ? words.hoursMinutes : words.hours);
}

function fillFacts({ prepTime, cookTime }: ImportedDraft) {
  const facts = [
    { minutes: prepTime, label: words.prep },
    { minutes: cookTime, label: words.cook },
  ].filter((fact): fact is { minutes: number; label: string } => Boolean(fact.minutes));
  const sentence = part('facts')?.firstElementChild?.lastElementChild;
  const example = sentence?.firstElementChild;
  if (!sentence || !example || !facts.length) {
    part('facts')?.remove();
    return;
  }
  sentence.replaceChildren(
    ...facts.map(({ minutes, label }, index) => {
      const fact = example.cloneNode(true) as Element;
      const value = fact.firstElementChild as Element;
      value.textContent = `${duration(minutes)} `;
      fact.replaceChildren(value, index < facts.length - 1 ? `${label}, ` : label);
      return fact;
    }),
  );
}

/** The page's photo fades into the card like the kit's `Photo`; without one, or if it won't load, the card has none. */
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
  image.addEventListener('error', () => frame.remove());
  image.src = address;
  frame.firstElementChild?.append(image);
}

function saveWith(page: ReadPage) {
  part('save')?.querySelector('button')?.addEventListener('click', async () => {
    await chrome.tabs.create({ url: `${appUrl}/add${encodeHandoff({ url: page.url, page: page.html })}` });
    window.close();
  });
}

async function start() {
  const marking = await chrome.permissions.contains(everySite);
  const reading = setTimeout(() => show('reading', marking), busyDelay);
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
    show('blocked', marking);
    return;
  }
  const draft = recipeFromJsonLd(page.html, page.url);
  if (!draft) {
    show('none', marking);
    saveWith(page);
    return;
  }
  show('found', marking);
  write('title', draft.title);
  write('site', new URL(page.url).hostname.replace(/^www\./, ''));
  fillFacts(draft);
  fillPhoto(draft.imageUrl ?? pagePicture(page), draft.title);
  saveWith(page);
}

/** The picture the page names for sharing, where its recipe data has none. */
function pagePicture({ html, url }: ReadPage): string | null {
  const meta = new DOMParser().parseFromString(html, 'text/html').querySelector('meta[property^="og:image"], meta[property^="twitter:image"]');
  try {
    const address = new URL(meta?.getAttribute('content') ?? '', url);
    return meta && /^https?:$/.test(address.protocol) ? address.href : null;
  } catch {
    return null;
  }
}

void start();
