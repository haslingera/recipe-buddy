// A test profile turns a browser tab into a device of its own, for trying things with several accounts at once:
// open the app with `?testProfile=lena` and that tab keeps its own recipes, sign-in and settings, apart from every
// other tab. The profile is kept for the tab (sessionStorage), so it stays through navigating and reloading;
// `?testProfile=` (empty) leaves it. Without the parameter nothing changes.

const parameter = 'testProfile';
const tabKey = 'recipebuddy.testProfile';

let cached: string | null | undefined;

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
      if (clean) sessionStorage.setItem(tabKey, clean);
      else sessionStorage.removeItem(tabKey);
    }
    profile = sessionStorage.getItem(tabKey);
  } catch {
    profile = null;
  }
  cached = profile;
  return profile;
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
export function installTestProfile() {
  const profile = testProfile();
  if (!profile) return;
  const real = window.localStorage;
  const prefix = profiled('');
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
