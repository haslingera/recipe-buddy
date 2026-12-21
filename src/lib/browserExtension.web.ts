// Whether the Add page offers the browser extension (docs/features/browser-extension.md): only in a desktop browser
// that can install it (Chrome and the browsers built on it, through `navigator.userAgentData`), and only while it isn't
// installed. The extension answers the app when asked (its `externally_connectable`), and the answer is kept on this
// device, so the next visit knows before the page draws.
import { useSyncExternalStore } from 'react';

import { atlasScene } from './atlas/frame';
import type { ExtensionOffer } from './browserExtension';
import { showDevTools } from './devTools';

export type { ExtensionOffer } from './browserExtension';

type Store = 'chrome' | 'edge';

/**
 * The extension's page in each store and its id there, once it is listed. Until then nothing is offered: a line that
 * leads nowhere would be worse than none.
 */
const listings: Record<Store, { url: string; id: string } | null> = { chrome: null, edge: null };

/**
 * Whether the app takes a recipe from this extension to save without the form: once it is in a store, only the listed
 * one (another extension could otherwise put recipes into the account), and any on previews and while developing, where
 * it is loaded by hand under an id of its own.
 */
export function trustedExtension(id: string): boolean {
  const listed = Object.values(listings).flatMap((listing) => (listing ? [listing.id] : []));
  return showDevTools || !listed.length || listed.includes(id);
}

const installedKey = 'browserExtension.installed';

type Brand = { brand: string };
type UserAgentData = { brands?: Brand[]; mobile?: boolean };

/** The browser's own name and the store it installs from, or null if it can't take the extension. */
function detectBrowser(): { name: string; store: Store } | null {
  if (typeof navigator === 'undefined') return null;
  const data = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  // Safari and Firefox have no userAgentData; phones and tablets can't install extensions
  if (!data || data.mobile) return null;
  const brands = (data.brands ?? []).map((item) => item.brand);
  if (!brands.includes('Chromium')) return null;
  if (brands.includes('Microsoft Edge')) return { name: 'Edge', store: 'edge' };
  for (const name of ['Opera', 'Brave']) if (brands.includes(name)) return { name, store: 'chrome' };
  return { name: 'Chrome', store: 'chrome' };
}

const browser = detectBrowser();
let installed = readInstalled();
const listeners = new Set<() => void>();

function readInstalled(): boolean {
  try {
    return localStorage.getItem(installedKey) === '1';
  } catch {
    return false;
  }
}

function setInstalled(value: boolean) {
  try {
    if (value) localStorage.setItem(installedKey, '1');
    else localStorage.removeItem(installedKey);
  } catch {
    // Private windows may refuse: asked again on the next visit
  }
  if (value === installed) return;
  installed = value;
  for (const listener of listeners) listener();
}

type ChromeRuntime = {
  sendMessage: (id: string, message: unknown, reply: (answer: unknown) => void) => void;
  lastError?: unknown;
};

// Asked once when the app starts. An extension that was removed since is noticed here too, and the line comes back.
const listing = browser ? listings[browser.store] : null;
const runtime = (globalThis as unknown as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime;
if (listing && runtime?.sendMessage) {
  try {
    runtime.sendMessage(listing.id, { type: 'recipebuddy:hello' }, (answer) => {
      // Reading lastError tells the browser the missing extension was expected, so it logs no error
      setInstalled(!runtime.lastError && (answer as { ok?: unknown } | undefined)?.ok === true);
    });
  } catch {
    setInstalled(false);
  }
}
// Without `chrome.runtime` (the extension doesn't list this address as one that may ask it) the last answer stays

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getInstalled = () => installed;

/** Where to get the extension, for the line under the link field; null where it can't be installed, or already is. */
export function useExtensionOffer(): ExtensionOffer | null {
  const isInstalled = useSyncExternalStore(subscribe, getInstalled, () => false);
  // The screen atlas shows the line as Chrome on a computer sees it
  if (atlasScene('extensionHint') || atlasScene('extensionHintNoRecipe') || atlasScene('extensionHintBlocked')) {
    return { browser: 'Chrome', storeUrl: 'https://chromewebstore.google.com/' };
  }
  if (!browser || !listing || isInstalled) return null;
  return { browser: browser.name, storeUrl: listing.url };
}
