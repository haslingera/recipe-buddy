// What the browser extension hands the web app: it opens `/add#extension=<payload>` with the recipe page's address and
// the page as the browser showed it (docs/features/browser-extension.md). The fragment never reaches a server.
/** The recipe's address and the page the browser read, as HTML (its recipe data, title, sharing tags and text). */
export type ExtensionHandoff = { url: string; page: string };

const marker = '#extension=';
/** The most the extension hands over: recipe data, title, sharing tags and text, not the whole page. The import takes more. */
const maxPage = 200_000;

/**
 * Reads a hand-off from an address's fragment: `#extension=` and then base64url of the JSON
 * `{ "v": 1, "url": "https://…", "page": "<html>…" }` in UTF-8. Null for anything else.
 */
export function decodeHandoff(hash: string): ExtensionHandoff | null {
  if (!hash.startsWith(marker)) return null;
  try {
    const base64 = hash.slice(marker.length).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const value = JSON.parse(new TextDecoder().decode(bytes)) as { v?: unknown; url?: unknown; page?: unknown };
    if (value.v !== 1 || typeof value.url !== 'string' || !/^https?:\/\//i.test(value.url) || value.url.length > 2048) return null;
    if (typeof value.page !== 'string' || !value.page || value.page.length > maxPage) return null;
    return { url: value.url, page: value.page };
  } catch {
    return null;
  }
}

/** The other way round, as the extension writes it (its build uses this too, and the flow tests). */
export function encodeHandoff(handoff: ExtensionHandoff): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, ...handoff }));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return marker + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Read when the app starts, before the router touches the address, and taken off it at once: reloading the page or
// going back to it never reads the same recipe twice
let pending: ExtensionHandoff | null = null;
// Only in a browser: iOS and Android have a `window` without an address
if (typeof window !== 'undefined' && typeof window.location?.hash === 'string') {
  pending = decodeHandoff(window.location.hash);
  if (window.location.hash.startsWith(marker)) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
}

/**
 * The hand-off the app was opened with, until `finishExtensionHandoff`; null on iOS and Android. Asked rather than
 * taken, as React may run a state's first value twice while developing.
 */
export function pendingExtensionHandoff(): ExtensionHandoff | null {
  return pending;
}

/** The Add page has started reading it: coming back to the page doesn't start it again. */
export function finishExtensionHandoff() {
  pending = null;
}
