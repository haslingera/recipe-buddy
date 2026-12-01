import type { Ingredient, StepIngredient } from '@/types/recipe';

/** The links of all steps, by step, as the form holds them. */
export type StepLinks = (StepIngredient[] | undefined)[];

// Plural endings, taken off a word of a name so "Zwiebel" finds "Zwiebeln" and "egg" finds "eggs"
const endings = /(es|en|er|s|n|e)$/;
// Words of a name that say nothing about which ingredient it is ("salt, to taste")
const filler = new Set(['to', 'taste', 'and', 'of', 'nach', 'und', 'zum', 'zu']);

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);

/** The words of an ingredient's name, without plural endings, to find it in a step's text. */
function stems(name: string): string[] {
  return wordsOf(name)
    .filter((word) => word.length >= 2 && !filler.has(word))
    .map((word) => {
      const cut = word.replace(endings, '');
      return cut.length >= 3 ? cut : word;
    });
}

/**
 * Whether a word of a step's text is a word of a name. A long one matches the start of a word (Zwiebel, Zwiebeln,
 * Zwiebelringe); a short one (Ei, Öl) only the whole word or the word plus a plural ending (Eier), not "eine".
 */
function fits(stem: string, word: string): boolean {
  if (stem.length > 3) return word.startsWith(stem);
  return word === stem || (word.startsWith(stem) && word.length - stem.length <= 2 && endings.test(word));
}

/**
 * Whether a step's text mentions an ingredient: a word of its name is a word of the text. For sorting the list it is
 * picked from, so a word that fits two ingredients counts for both.
 */
export function mentions(text: string, ingredient: Ingredient): boolean {
  const words = wordsOf(text);
  return stems(ingredient.name).some((stem) => words.some((word) => fits(stem, word)));
}

/**
 * The ingredients a step's text clearly mentions, by id, to link them by themselves. A word that fits more than one
 * ingredient links none of them ("pepper" with red peppers and black pepper), unless the words around it settle it
 * ("red peppers").
 */
export function clearlyMentioned(text: string, ingredients: Ingredient[]): Set<string> {
  const words = wordsOf(text);
  const named = ingredients.map((item) => ({ id: item.id, stems: stems(item.name) })).filter((item) => item.stems.length);
  const found = new Set<string>();
  words.forEach((word, index) => {
    const fitting = named.filter((item) => item.stems.some((stem) => fits(stem, word)));
    if (fitting.length === 1) {
      found.add(fitting[0].id);
      return;
    }
    const near = words.slice(Math.max(0, index - 2), index + 3);
    const settled = fitting.filter((item) => item.stems.length > 1 && item.stems.every((stem) => near.some((other) => fits(stem, other))));
    if (settled.length === 1) found.add(settled[0].id);
  });
  return found;
}

/** How much of an ingredient the other steps use, and which steps those are. An amount of null means all of it. */
export function otherUses(links: StepLinks, stepIndex: number, ingredientId: string): { step: number; amount: number | null }[] {
  return links.flatMap((list, index) =>
    index === stepIndex ? [] : (list ?? []).filter((link) => link.ingredientId === ingredientId).map((link) => ({ step: index + 1, amount: link.amount ?? null })),
  );
}

/**
 * How much a step starts with when an ingredient is ticked: what the other steps leave of it, or all of it when they
 * leave nothing (or use none). Undefined means all of it.
 */
export function startingAmount(links: StepLinks, stepIndex: number, ingredient: Ingredient): number | undefined {
  if (ingredient.amount === null) return undefined;
  const uses = otherUses(links, stepIndex, ingredient.id);
  if (!uses.length) return undefined;
  const used = uses.reduce((sum, use) => sum + (use.amount ?? ingredient.amount ?? 0), 0);
  const rest = ingredient.amount - used;
  return rest > 0 ? rest : undefined;
}

/** The size of one press of the amount's stepper: ten for grams and millilitres, a half otherwise, one from ten on. */
export function amountStep(ingredient: Ingredient): number {
  if (ingredient.unit === 'g' || ingredient.unit === 'ml') return 10;
  return (ingredient.amount ?? 0) >= 10 ? 1 : 0.5;
}
