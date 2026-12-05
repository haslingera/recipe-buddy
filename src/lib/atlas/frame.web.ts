// The screen atlas (/dev/screens) shows the app in frames: each opens /dev/frame with the profile, language and
// state it is to show, and that page sends it on to the screen. What the frame was opened with is read here once, when
// the app starts, because the address changes as soon as the frame moves on. Only where the developer tools show.
import { showDevTools } from '@/lib/devTools';

export type AtlasMessage = { atlas: 'ready'; profile: string | null };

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

/** Tells the atlas around the frame that it is ready (signed in and filled), so the other widths can start. */
export function notifyAtlas(message: AtlasMessage) {
  if (!framed) return;
  window.parent.postMessage(message, window.location.origin);
}
