// A recipe's tags: lower case, single spaces, no leading "#", each once. Pure, so it is tested with `npm test`.
import type { Recipe } from '@/types/recipe';

/** A tag as typed, the way it is stored: "  #Quick  Dinner " becomes "quick dinner". Empty if nothing is left. */
export function cleanTag(text: string): string {
  return text.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

/** Adds the tags in `text` (several, separated by commas) to `tags`, leaving out empty ones and ones already there. */
export function addTags(tags: string[], text: string): string[] {
  const next = [...tags];
  for (const part of text.split(',')) {
    const tag = cleanTag(part);
    if (tag && !next.includes(tag)) next.push(tag);
  }
  return next;
}

/** Every tag used in the recipes, the most used first, then alphabetically. */
export function allTags(recipes: Pick<Recipe, 'tags'>[]): string[] {
  const counts = new Map<string, number>();
  for (const recipe of recipes) for (const tag of recipe.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b));
}

/** Tags to offer while typing: used before, not on this recipe yet, starting with what is typed (all while nothing is). */
export function tagSuggestions(known: string[], chosen: string[], typed: string, limit = 8): string[] {
  const start = cleanTag(typed);
  return known.filter((tag) => !chosen.includes(tag) && tag.startsWith(start)).slice(0, limit);
}
