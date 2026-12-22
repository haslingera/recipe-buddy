// What the Add page takes from the clipboard: the first web address in the copied text, unless it is one of the app's own
// links or the one last cleared or imported. Pure, so `npm test` checks it.

// Characters that end a sentence around a link rather than belong to it ("Look: https://…/pasta." or "(https://…)")
const trailingPunctuation = /[.,;:!?'"»”’…)\]}>]+$/;

/** The first http(s) address in a text, without the punctuation of the sentence around it; null without one. */
export function firstWebAddress(text: string): string | null {
  const match = /https?:\/\/[^\s<>"'«»“”‘’]+/i.exec(text);
  if (!match) return null;
  let address = match[0];
  // A closing parenthesis belongs to the address when it opened one itself (Wikipedia's "Pasta_(dish)")
  while (trailingPunctuation.test(address)) {
    const last = address[address.length - 1];
    if (last === ')' && count(address, '(') >= count(address, ')')) break;
    address = address.slice(0, -1);
  }
  try {
    const url = new URL(address);
    return url.hostname.includes('.') ? address : null;
  } catch {
    return null;
  }
}

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** A link of RecipeBuddy itself (an invite, a sent recipe): it was copied to be opened, not imported. */
export function isOwnLink(address: string): boolean {
  try {
    const host = new URL(address).hostname.toLowerCase();
    return host === 'recipe-buddy.expo.app' || /^recipe-buddy--[a-z0-9-]+\.expo\.app$/.test(host) || host === 'localhost';
  } catch {
    return false;
  }
}

/** What to put in the empty link field from the copied text, or null. `used` is the link last cleared or imported. */
export function linkToOffer(copied: string, used: string | null): string | null {
  const address = firstWebAddress(copied);
  if (!address || isOwnLink(address)) return null;
  if (used && sameLink(address, used)) return null;
  return address;
}

/** The same link, written a little differently (a slash at the end, the case of the host). */
export function sameLink(a: string, b: string): boolean {
  return normalized(a) === normalized(b);
}

function normalized(address: string): string {
  try {
    const url = new URL(address.trim());
    return `${url.protocol}//${url.host.toLowerCase()}${url.pathname.replace(/\/+$/, '')}${url.search}`;
  } catch {
    return address.trim();
  }
}

/** What the link field holds: a link to import, a recipe's text to read, or nothing yet. */
export type LinkOrText = { kind: 'link'; url: string } | { kind: 'text'; text: string } | { kind: 'empty' };

/** Text around a link that still makes it a link: a post's caption as TikTok and Instagram copy it with the link. */
const maxCaption = 300;
const maxCaptionLines = 4;

/**
 * Whether the link field holds a link or a recipe's text. A link is one word (a web address, typed without "https://"
 * too, or one still being typed), or one web address with no more around it than a short caption; anything else is
 * text, read as a recipe.
 */
export function linkOrText(value: string): LinkOrText {
  const text = value.trim();
  if (!text) return { kind: 'empty' };
  const address = firstWebAddress(text);
  if (address) {
    const rest = text.split(address).join('').trim();
    const lines = rest ? rest.split(/\n+/).length : 0;
    if (rest.length <= maxCaption && lines <= maxCaptionLines && countAddresses(text) === 1) return { kind: 'link', url: address };
    return { kind: 'text', text };
  }
  // One word, without a space or a line break, is a link, typed or still being typed ("https://www.", "chefkoch.de/…"):
  // the field doesn't flip to text and back while someone types an address, and a typo is "That isn't a link"
  if (!/\s/.test(text)) return { kind: 'link', url: text };
  return { kind: 'text', text };
}

/** How many different links a text holds: the same one twice (a share with the link in its text and as its URL) is one. */
function countAddresses(text: string): number {
  const found: string[] = [];
  for (const match of text.matchAll(/https?:\/\/\S+/gi)) {
    const address = firstWebAddress(match[0]);
    if (address && !found.some((seen) => sameLink(seen, address))) found.push(address);
  }
  return found.length;
}
