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
 * A source note as shown in a line of text: a web address is cut down to its host, without scheme, "www." and
 * anything after the domain ("https://cooking.nytimes.com/recipes/1019911-curry" is "cooking.nytimes.com"); the note
 * itself keeps the full address. Any other note is shown as it is.
 */
export function shortSource(note: string | null): string | null {
  const text = note?.trim();
  if (!text) return null;
  if (!/^https?:\/\/\S+$/i.test(text)) return note;
  return text.replace(/^https?:\/\/(www\.)?/i, '').replace(/[/?#:].*$/, '');
}
