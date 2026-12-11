// The screen atlas (/dev/screens) shows the app in frames: each opens /dev/frame with the profile, language and
// state it is to show, and that page sends it on to the screen. What the frame was opened with is read here once, when
// the app starts, because the address changes as soon as the frame moves on. Only where the developer tools show.
import { showDevTools } from '@/lib/devTools';

const search = typeof window !== 'undefined' && showDevTools ? new URLSearchParams(window.location.search) : null;

let framed = false;
try {
  framed = typeof window !== 'undefined' && window.top !== window.self;
} catch {
  // A parent of another origin: still a frame
  framed = true;
}

let scenePath: string | null = null;

/** The language the frame shows, whatever the profile's setting (nothing is stored). */
export function atlasLanguage(): 'de' | 'en' | null {
  const value = search?.get('atlasLang');
  return value === 'de' || value === 'en' ? value : null;
}

/** A parameter of the frame's address, e.g. `to` or `data`. */
export function atlasParam(name: string): string | null {
  return search?.get(name) ?? null;
}

/** Where the frame was sent: its state (`atlasScene`) applies on that page only, not on pages opened from it. */
export function setScenePath(path: string) {
  scenePath = path.split('?')[0];
}

/**
 * Whether the frame was opened to show this state of its screen, such as an error or an open sheet, so it shows
 * without having to bring it about. False once the frame has moved on to another page.
 */
export function atlasScene(name: string): boolean {
  if (!search || search.get('atlasScene') !== name || scenePath === null) return false;
  const path = window.location.pathname;
  return path === scenePath || path === '/dev/frame';
}

export function inAtlasFrame(): boolean {
  return framed;
}

// A state about the end of a long page (the band under a sent recipe), or the start of one that opens at its end: once
// the page has its content, every scroller of the frame goes there, for a few seconds while the page is still filling,
// and never against the person scrolling.
const atlasScroll = search?.get('atlasScroll');
if (framed && (atlasScroll === 'end' || atlasScroll === 'start') && typeof document !== 'undefined') {
  let stop = false;
  const stopNow = () => {
    stop = true;
  };
  for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(event, stopNow, { once: true, passive: true });
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (stop || tries > 16) return clearInterval(timer);
    if (tries < 4) return;
    for (const element of Array.from(document.querySelectorAll<HTMLElement>('*'))) {
      if (element.scrollHeight > element.clientHeight + 50 && getComputedStyle(element).overflowY !== 'visible') element.scrollTop = atlasScroll === 'end' ? element.scrollHeight : 0;
    }
  }, 500);
}
