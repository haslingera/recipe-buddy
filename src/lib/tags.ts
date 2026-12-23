// A recipe's tags: lower case, single spaces, no leading "#", each once. Pure, so it is tested with `npm test`.
import { cardStamp, isForeign, validCard, type AppLanguage } from './translation';

import type { Recipe, RecipeTranslations } from '@/types/recipe';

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

/**
 * Every tag used in the recipes as it reads in `language`, the most used first: a recipe in another language gives its
 * translated card's tags, and none while it has no card yet (they would be in the other language). One whose language
 * isn't known gives its tags as written. For the tags the recipe form offers, in the language it is written in.
 */
export function tagsIn(recipes: Recipe[], language: AppLanguage): string[] {
  return allTags(
    recipes.map((recipe) => (recipe.language === null || !isForeign(recipe, language) ? recipe : { tags: validCard(recipe, language)?.tags ?? [] })),
  );
}

/** Tags to offer while typing: used before, not on this recipe yet, starting with what is typed (all while nothing is). */
export function tagSuggestions(known: string[], chosen: string[], typed: string, limit = 8): string[] {
  const start = cleanTag(typed);
  return known.filter((tag) => !chosen.includes(tag) && tag.startsWith(start)).slice(0, limit);
}

/** A tag and how many of the recipes have it, for the Tags page. */
export type TagCount = { tag: string; count: number };

/** Every tag of the recipes (as shown, so translated where they are) with its count, A to Z in the app's language. */
export function tagCounts(recipes: Pick<Recipe, 'tags'>[], language: AppLanguage): TagCount[] {
  const counts = new Map<string, number>();
  for (const recipe of recipes) for (const tag of new Set(recipe.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => a.tag.localeCompare(b.tag, language));
}

/** What a change to a tag writes on one recipe: its tags, and its translations with the card kept up to date. */
export type TagChange = { id: string; basedOn: string; tags: string[]; translations: RecipeTranslations };

/** A change that was written, with what the recipe had before, so it can be undone. */
export type AppliedTagChange = TagChange & { before: Pick<Recipe, 'tags' | 'translations'> };

/**
 * Renames the tag `from` (as shown in `language`) to `to` on every recipe that has it, or takes it off (`to` null).
 * Renaming to a tag a recipe already has merges them: it keeps it once. A recipe shown in its translation is matched
 * by its card's tag, and the tag stored on it (in the same place) is changed; its card is changed along with it and
 * stamped anew, so it stays in use and isn't translated again. Recipes without the tag are left out.
 * `other` is what `to` is called in the other language, for recipes written in it; without it they get `to` as well.
 */
export function changeTag(recipes: Recipe[], language: AppLanguage, from: string, to: string | null, other: string | null = null): TagChange[] {
  const target = to === null ? null : cleanTag(to);
  if (target === '' || target === from) return [];
  const changes: TagChange[] = [];
  for (const recipe of recipes) {
    const card = isForeign(recipe, language) ? validCard(recipe, language) : null;
    // The card's tags stand in the same places as the recipe's own
    const translatedTags = card && card.tags.length === recipe.tags.length ? card.tags : null;
    const shown = translatedTags ?? recipe.tags;
    if (!shown.includes(from)) continue;
    // Each tag as stored and as shown, the changed one in its place, then each once
    const pairs: [string, string][] = [];
    recipe.tags.forEach((stored, index) => {
      const pair: [string, string] | null = shown[index] === from ? (target ? [translatedTags && other ? other : target, target] : null) : [stored, shown[index]];
      if (pair && !pairs.some(([own, seen]) => own === pair[0] || seen === pair[1])) pairs.push(pair);
    });
    const tags = pairs.map(([own]) => own);
    const translations = recipe.translations ?? {};
    changes.push({
      id: recipe.id,
      basedOn: recipe.updatedAt,
      tags,
      translations:
        card && translatedTags
          ? { ...translations, [language]: { ...translations[language], card: { ...card, tags: pairs.map(([, seen]) => seen), stamp: cardStamp({ ...recipe, tags }) } } }
          : translations,
    });
  }
  return changes;
}

/**
 * Undoing changes that were written: each recipe back to its tags and translations from before, if it still has what
 * the change wrote (one edited since then is left as it is).
 */
export function revertTagChanges(current: Recipe[], applied: AppliedTagChange[]): TagChange[] {
  const byId = new Map(current.map((recipe) => [recipe.id, recipe]));
  return applied.flatMap((change) => {
    const recipe = byId.get(change.id);
    if (!recipe || JSON.stringify(recipe.tags) !== JSON.stringify(change.tags)) return [];
    return [{ id: recipe.id, basedOn: recipe.updatedAt, tags: change.before.tags, translations: change.before.translations }];
  });
}
