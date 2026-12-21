// A test profile turns a browser tab into a device of its own, for trying things with several accounts at once:
// open the app with `?testProfile=lena` and that tab keeps its own recipes, sign-in and settings, apart from every
// other tab. The profile is kept for the tab (sessionStorage), so it stays through navigating and reloading;
// `?testProfile=` (empty) leaves it. With `&testReset=1` the profile starts over: its stored data goes and, where test
// login is on, so do its test user and the test world's other users, which are made again (see src/lib/testLogin).
// Without the parameters nothing changes.

const parameter = 'testProfile';
const tabKey = 'recipebuddy.testProfile';

let cached: string | null | undefined;
let resetRequested = false;

/** The tab's test profile (lower case letters, digits and hyphens), or null for the browser's own data. */
export function testProfile(): string | null {
  if (cached !== undefined) return cached;
  // The server render has no tab
  if (typeof window === 'undefined') return null;
  let profile: string | null = null;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(parameter);
    if (fromUrl !== null) {
      const clean = fromUrl
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '')
        .slice(0, 24);
      // A frame of the screen atlas shares the tab's sessionStorage, so it keeps its profile to itself
      if (inFrame()) {
        cached = clean || null;
        return cached;
      }
      if (clean) sessionStorage.setItem(tabKey, clean);
      else sessionStorage.removeItem(tabKey);
    }
    // A frame without the parameter is the browser's own data, whatever the tab around it uses
    profile = inFrame() ? null : sessionStorage.getItem(tabKey);
  } catch {
    profile = null;
  }
  cached = profile;
  return profile;
}

function inFrame(): boolean {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
}

/**
 * Whether the profile signs itself in where test login is on. The screen atlas's signed-out profiles (`atlas-out-…`)
 * never do, so they show the app as someone without an account sees it.
 */
export function signsInByItself(profile: string): boolean {
  return !profile.startsWith('atlas-out-');
}

/** Keys and names of the tab's profile: unchanged without one. */
export function profiled(name: string): string {
  const profile = testProfile();
  return profile ? `test-${profile}.${name}` : name;
}

/**
 * Gives the tab a `localStorage` of its own: every key gets the profile's prefix, so the session, the chosen
 * collection, the name and the settings are the profile's. Also puts the profile in front of the tab's title.
 */
// The browser's own storage, which a profile's tab replaces for the app; the test login key isn't the profile's
let realStorage: Storage | null = null;
const keyStorageKey = 'recipebuddy.testLoginKey';

/** The key for test login on a deployment that asks for one (set once in the screen atlas), or null. */
export function testLoginKey(): string | null {
  try {
    return (realStorage ?? window.localStorage).getItem(keyStorageKey);
  } catch {
    return null;
  }
}

export function setTestLoginKey(key: string | null) {
  try {
    const storage = realStorage ?? window.localStorage;
    if (key) storage.setItem(keyStorageKey, key);
    else storage.removeItem(keyStorageKey);
  } catch {
    // Not kept: asked for again
  }
}

export function installTestProfile() {
  const profile = testProfile();
  if (!profile) return;
  const real = window.localStorage;
  realStorage = real;
  const prefix = profiled('');
  // Only when the address was opened (typed, a link, our own button), not when the page is reloaded or gone back to,
  // so the parameter staying in the address (the router keeps it) doesn't reset again
  const opened = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate';
  const reset = opened && new URLSearchParams(window.location.search).get('testReset') === '1';
  const ownKeys = () => {
    const keys: string[] = [];
    for (let index = 0; index < real.length; index++) {
      const key = real.key(index);
      if (key?.startsWith(prefix)) keys.push(key.slice(prefix.length));
    }
    return keys;
  };
  const storage: Storage = {
    getItem: (key) => real.getItem(prefix + key),
    setItem: (key, value) => real.setItem(prefix + key, value),
    removeItem: (key) => real.removeItem(prefix + key),
    clear: () => ownKeys().forEach((key) => real.removeItem(prefix + key)),
    key: (index) => ownKeys()[index] ?? null,
    get length() {
      return ownKeys().length;
    },
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, get: () => storage });

  if (reset) {
    // Before anything opens them: the profile's session, settings and recipes. The test user itself goes at sign-in.
    storage.clear();
    indexedDB.deleteDatabase(profiled('recipebuddy'));
    resetRequested = true;
  }

  // Which tab is which: "lena · RecipeBuddy". The router sets the title on every page, so it is put back each time.
  const mark = `${profile} · `;
  const keepMark = () => {
    // The browser trims the title, so a mark on an empty title is the profile alone
    const title = document.title;
    if (title === profile || title.startsWith(mark)) return;
    document.title = title ? mark + title : profile;
  };
  keepMark();
  new MutationObserver(keepMark).observe(document.head, { subtree: true, childList: true, characterData: true });
}

/** Whether this start was a reset (once): the sign-in then also makes the test user and its world new. */
export function takeResetRequest(): boolean {
  const requested = resetRequested;
  resetRequested = false;
  return requested;
}

/** Reloads the tab as a reset of its profile. */
export function resetTestProfile() {
  const profile = testProfile();
  if (!profile) return;
  window.location.assign(`/?${parameter}=${profile}&testReset=1`);
}

/** The browser's own storage, whichever profile the tab has: for what belongs to the tab, not the profile (the dev panerlay). */
export function browserStorage(): Storage | null {
  try {
    return realStorage ?? window.localStorage;
  } catch {
    return null;
  }
}
