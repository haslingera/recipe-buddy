// What the phone keeps of a page before it sends it to the import (src/lib/pageFromPhone.ts). Pure, so it is tested
// with `npm test`. No lookbehind or named groups: it runs on Hermes.

/** The most of a page the import reads, on the server and from the phone. */
export const maxPageBytes = 2 * 1024 * 1024;

/**
 * The page without what the import never reads: styles, inline drawings, comments and scripts other than the recipe
 * data (`application/ld+json`). A recipe page is often a megabyte of that around a few kilobytes of recipe, and the
 * phone sends it over a mobile connection.
 */
export function trimPage(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, '')
    .replace(/<script\b([^>]*)>[\s\S]*?<\/script>/gi, (whole, attributes: string) => (/application\/ld\+json/i.test(attributes) ? whole : ''));
}
