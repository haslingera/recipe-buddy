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

/** Whether pages are marked, as the switch shows it: it can be turned while the page is still being read. */
let marking = false;

/** Already on when the popup opened: it is set once, so a quiet line that can turn it off stands in for the switch. */
let quiet = false;

function show(state: State) {
  const focused = ['toggle', 'marked'].find((name) => part(name)?.contains(document.activeElement));
  root.replaceChildren(copyOf(state));
  root.dataset.state = state;
  const option = part('option');
  if (!option) return;
  if (quiet) {
    option.replaceWith(copyOf('marked'));
    const link = part('marked')?.querySelector<HTMLElement>('[role="button"]');
    if (link) onPress(link, () => void turnOff(option));
    if (focused) link?.focus();
    return;
  }
  readySwitch();
  if (focused) switchControl()?.focus();
}

function copyOf(name: State | 'marked') {
  return (document.getElementById(`${language}:${name}`) as HTMLTemplateElement).content.cloneNode(true);
}

const switchControl = () => part('toggle')?.firstElementChild as HTMLElement | null | undefined;

function readySwitch() {
  const control = switchControl();
  if (!control) return;
  setMarking(marking);
  const hint = part('toggle')?.nextElementSibling;
  if (hint) {
    hint.id = 'mark-hint';
    control.setAttribute('aria-describedby', hint.id);
  }
  onPress(control, async () => {
    const on = !marking;
    setMarking(on);
    // Chrome asks the person itself, and may close the popup for it: the service worker marks the pages either way
    const done = await (on ? chrome.permissions.request(everySite) : chrome.permissions.remove(everySite)).catch(() => false);
    if (!done) setMarking(!on, true);
  });
}

/** "Turn it off": the switch takes the line's place, its room opening at the bottom of the popup. */
async function turnOff(option: HTMLElement) {
  if (!(await chrome.permissions.remove(everySite).catch(() => false))) return;
  quiet = false;
  marking = false;
  const line = part('marked');
  if (!line) return;
  const from = line.offsetHeight;
  line.replaceWith(option);
  readySwitch();
  switchControl()?.focus();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  option.style.overflow = 'hidden';
  const opening = option.animate([{ height: `${from}px` }, { height: `${option.offsetHeight}px` }], { duration: fade, easing: 'ease-in-out' });
  opening.onfinish = () => option.style.removeProperty('overflow');
}

/** A click, or Space or Enter; held down, a key presses once. */
function onPress(control: HTMLElement, press: () => void) {
  control.addEventListener('click', press);
  control.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) press();
  });
}

/** On the switch that is up now: another state may have taken the place of the one it was pressed in. */
function setMarking(on: boolean, refused = false) {
  marking = on;
  const control = part('toggle')?.firstElementChild;
  // Going back after a refusal is a little slower (`motion.back`)
  control?.toggleAttribute('data-refused', refused);
  control?.setAttribute('aria-checked', String(on));
}

/** Read out by screen readers, which don't notice that the popup has changed. */
function announce(text: string) {
  (document.getElementById('status') as HTMLElement).textContent = text;
}

/** As `formatMinutes` in src/lib/format.ts. */
function duration(minutes: number): string {
  const fill = (text: string) => text.replace('%{hours}', String(Math.floor(minutes / 60))).replace('%{minutes}', String(minutes % 60));
  // One figure never breaks between its words
  return fill(minutes < 60 ? words.minutes : minutes % 60 ? words.hoursMinutes : words.hours).replace(/ /g, '\u00a0');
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
  quiet = marking;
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
  fillFacts(draft);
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
