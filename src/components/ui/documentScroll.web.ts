import { smallWindow } from './browserWindow';

// A phone's browser hides its address bar only while the document scrolls. Chrome on Android lets a page's own scroll view
// stand in for it (`browserBar.web.ts`), Safari (and every browser on an iPhone) and Firefox don't. There the page in
// front lets the document scroll for it: its scroll view and what is around it stop clipping (`WebStyles`, by the marks
// set here), so the page is as tall as its content and the document has something to scroll. Its scroll view goes on
// answering for it: where it is scrolled, how tall it is and where in the window, and its scroll events. So nothing that
// reads or moves a page's scroll has to know. The pages behind keep their own scroll views, with their place in them.
//
// While something is written the page is back in its scroll view: the phone's keyboard is fitted to that (`WebStyles`
// pins the page to what is visible on an iPhone), and the browser shows its bar then anyway.

const front = 'data-scrolls-document';
const holder = 'data-page-holder';

function wanted(): boolean {
  if (typeof window === 'undefined' || typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false;
  // Installed on the home screen there is no bar
  if (matchMedia('(display-mode: standalone)').matches) return false;
  const iPhone = CSS.supports('-webkit-touch-callout', 'none');
  const firefoxOnPhone = CSS.supports('-moz-appearance', 'none') && matchMedia('(pointer: coarse)').matches;
  return iPhone || firefoxOnPhone;
}

const on = wanted();

/** Where pages were left, for coming back to them. */
const places = new WeakMap<HTMLElement, number>();
/** The page in front, whether or not it is in its scroll view just now. */
let page: HTMLElement | null = null;
/** The page the document scrolls for now. */
let shown: HTMLElement | null = null;
let holders: HTMLElement[] = [];

/** Whether the document scrolls now, for the page in front. */
export function documentScrolls(): boolean {
  return shown !== null;
}

const typing = () => {
  const node = document.activeElement as HTMLElement | null;
  return !!node && (/^(INPUT|TEXTAREA)$/.test(node.tagName) || node.isContentEditable);
};

function give(node: HTMLElement) {
  const root = document.documentElement;
  const top = places.get(node) ?? node.scrollTop;
  shown = node;
  holders = [];
  for (let outer = node.parentElement; outer && outer !== document.body; outer = outer.parentElement) holders.push(outer);
  holders.forEach((outer) => outer.setAttribute(holder, ''));
  node.setAttribute(front, '');
  root.setAttribute(front, '');
  // The browser's own timeline along the page's scroll (`useScrollTimeline`) is the document's now
  root.style.setProperty('scroll-timeline', node.style.getPropertyValue('scroll-timeline'));
  const scroll = (to?: ScrollToOptions | number, y?: number) => window.scrollTo(typeof to === 'object' ? { ...to, left: 0 } : { top: y ?? 0 });
  // As tall as the window with the address bar there, as a page's own scroll view is
  const height = { configurable: true, get: () => smallWindow() };
  Object.defineProperties(node, {
    scrollTop: { configurable: true, get: () => window.scrollY, set: (y: number) => window.scrollTo(0, y) },
    scrollHeight: { configurable: true, get: () => root.scrollHeight },
    offsetHeight: height,
    clientHeight: height,
    // Not `scrollTo`: React Native Web has put its own there (`{ y, animated }`), which calls this
    scroll: { configurable: true, value: scroll },
    getBoundingClientRect: { configurable: true, value: () => new DOMRect(0, 0, node.offsetWidth, smallWindow()) },
  });
  window.scrollTo(0, top);
}

function takeBack() {
  const node = shown;
  if (!node) return;
  const root = document.documentElement;
  const top = window.scrollY;
  shown = null;
  for (const name of ['scrollTop', 'scrollHeight', 'offsetHeight', 'clientHeight', 'scroll', 'getBoundingClientRect']) delete (node as unknown as Record<string, unknown>)[name];
  holders.forEach((outer) => outer.removeAttribute(holder));
  holders = [];
  node.removeAttribute(front);
  root.removeAttribute(front);
  root.style.removeProperty('scroll-timeline');
  places.set(node, top);
  window.scrollTo(0, 0);
  node.scrollTop = top;
}

let listening = false;
let later: ReturnType<typeof setTimeout> | undefined;

function listen() {
  if (listening) return;
  listening = true;
  // Each page's place is kept here: on the way back the browser would put the document where it was at that step itself,
  // a moment after
  history.scrollRestoration = 'manual';
  window.addEventListener('scroll', () => shown?.dispatchEvent(new Event('scroll')), { passive: true });
  document.addEventListener('focusin', () => {
    clearTimeout(later);
    if (typing()) takeBack();
  });
  document.addEventListener('focusout', () => {
    // From one field to the next the page stays as it is
    clearTimeout(later);
    later = setTimeout(() => {
      if (page && !shown && page.isConnected && !typing()) {
        places.set(page, page.scrollTop);
        give(page);
      }
    }, 100);
  });
}

/** The page in front, by its scroll view: gives back what says it no longer is. */
export function scrollWithDocument(scroller: unknown): () => void {
  const view = scroller as { getScrollableNode?: () => HTMLElement } | HTMLElement | null;
  const node = (view && 'getScrollableNode' in view && view.getScrollableNode?.()) || (view as HTMLElement | null);
  if (!on || !node) return () => {};
  listen();
  takeBack();
  page = node;
  if (!typing()) give(node);
  return () => {
    if (page !== node) return;
    takeBack();
    page = null;
  };
}
