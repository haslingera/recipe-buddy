// Finding recipes on the overview: a search over titles, ingredients, tags and descriptions, and a filter by tags.
// Pure, so it is tested with `npm test`.
import type { Recipe } from '@/types/recipe';

/** Lower case without accents or umlaut dots, so "Crème" is found with "creme" and "Zitrone" with "zitrone". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss');
}

/** The words of a search, folded. Empty when there is nothing to search for. */
export function searchWords(query: string): string[] {
  return fold(query).split(/\s+/).filter(Boolean);
}

/**
 * Whether a recipe matches: every word of the search is found somewhere in it (title, ingredient names, tags,
 * description), anywhere in a word, so "zitrone" also finds "Zitronensaft"; and it has every one of the chosen tags.
 */
export function matchesRecipe(recipe: Pick<Recipe, 'title' | 'description' | 'ingredients' | 'tags'>, words: string[], tags: string[] = []): boolean {
  if (tags.some((tag) => !recipe.tags.includes(tag))) return false;
  if (words.length === 0) return true;
  const text = fold([recipe.title, recipe.description ?? '', ...recipe.ingredients.map((ingredient) => ingredient.name), ...recipe.tags].join('\n'));
  return words.every((word) => text.includes(word));
}

/**
 * Whether a cookbook matches a search (the Cookbooks tab): every word somewhere in its name or description, anywhere in
 * a word, as with recipes.
 */
export function matchesCookbook(cookbook: { name: string; description?: string | null }, words: string[]): boolean {
  if (words.length === 0) return true;
  const text = fold([cookbook.name, cookbook.description ?? ''].join('\n'));
  return words.every((word) => text.includes(word));
}

/**
 * The cookbooks in the order the "Add to cookbook" sheet lists them: the one just made, those the recipe was in when
 * the sheet opened, those only some of the recipes were in, then the rest, each part in the order given.
 */
export function cookbooksInOrder<T extends { id: string }>(cookbooks: T[], opened: { ticked: string[]; mixed: string[] }, made?: string | null): T[] {
  const rank = ({ id }: T) => (id === made ? 0 : opened.ticked.includes(id) ? 1 : opened.mixed.includes(id) ? 2 : 3);
  return [...cookbooks].sort((a, b) => rank(a) - rank(b));
}
