// The browser extension is for desktop browsers only: on iOS and Android there is nothing to offer.
// The web version is browserExtension.web.ts.

/** Where to get the browser extension, for the line under the link field; null where it can't be installed. */
export type ExtensionOffer = { browser: string; storeUrl: string };

export function useExtensionOffer(_shown = false): ExtensionOffer | null {
  return null;
}

/** Nor does one hand over a recipe there. */
export const trustedExtension = (_id: string): boolean => false;
