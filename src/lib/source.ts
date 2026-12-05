/**
 * Where a recipe's source can be opened, or null if it is not a website: the address an import saved, else a source
 * typed as a web address ("glorreiche-familienkueche.com", "www.example.com/pasta" or with https://). A note like
 * "Grandma's cookbook, p. 12" stays plain text.
 */
export function sourceLink(note: string | null, url: string | null): string | null {
  if (url && /^https?:\/\/\S+$/i.test(url.trim())) return url.trim();
  const text = note?.trim();
  if (!text) return null;
  if (/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(text)) return text;
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i.test(text)) return `https://${text}`;
  return null;
}

/**
 * A source note as shown in a line of text: a web address loses its scheme, "www." and trailing slash and is cut after
 * 40 characters ("cooking.nytimes.com/recipes/1019911-cauliflo…"); the note itself keeps the full address.
 */
export function shortSource(note: string | null): string | null {
  const text = note?.trim();
  if (!text) return null;
  if (!/^https?:\/\/\S+$/i.test(text)) return note;
  const short = text.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  return short.length > 40 ? `${short.slice(0, 39)}…` : short;
}
