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
 * How well a word of a step's text fits a word of a name: 2 when it is that word, 1 when it is only part of a compound,
 * 0 when not at all. A long word matches the start of a word (Zwiebel, Zwiebeln, Zwiebelringe); a short one (Ei, Öl)
 * only the whole word or the word plus a plural ending (Eier), not "eine". German joins words, so a word of the text
 * that ends a name's word (Öl in Olivenöl, Mehl in Weizenmehl) or begins it (Knoblauch in Knoblauchzehen) fits too, but
 * less: an ingredient that fits fully wins over it ("milk" with milk and buttermilk).
 */
function fit(stem: string, word: string): 0 | 1 | 2 {
  if (stem.length > 3 ? word.startsWith(stem) : word === stem || (word.startsWith(stem) && word.length - stem.length <= 2 && endings.test(word))) return 2;
  const cut = word.replace(endings, '');
  const base = cut.length >= 3 ? cut : word;
  // What the compound adds in front is a word of its own (three letters at least), so "rice" is no compound of "ice"
  if (base.length >= 2 && stem.length - base.length >= 3 && stem.endsWith(base)) return 1;
  // ...and what it adds behind as well, from a word long enough to be one (Knoblauch, not "Ei" in "Eis")
  if (base.length >= 5 && stem.length - base.length >= 3 && stem.startsWith(base)) return 1;
  return 0;
}

function fits(stem: string, word: string): boolean {
  return fit(stem, word) > 0;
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
 * ("red peppers"), or they are the same ingredient listed twice (sugar for the dough and for the glaze): then the first
 * one no earlier step uses (`usedBefore`), as a recipe uses them in order.
 */
export function clearlyMentioned(text: string, ingredients: Ingredient[], usedBefore: ReadonlySet<string> = new Set()): Set<string> {
  const words = wordsOf(text);
  const named = ingredients
    .map((item) => ({ id: item.id, stems: stems(item.name), same: wordsOf(item.name).join(' ') }))
    .filter((item) => item.stems.length);
  const found = new Set<string>();
  words.forEach((word, index) => {
    const strength = named.map((item) => Math.max(...item.stems.map((stem) => fit(stem, word))));
    const best = Math.max(0, ...strength);
    if (!best) return;
    const fitting = named.filter((_, at) => strength[at] === best);
    if (fitting.length === 1) {
      found.add(fitting[0].id);
      return;
    }
    if (fitting.every((item) => item.same === fitting[0].same)) {
      // Said twice in one step, it is still the one ingredient
      if (fitting.some((item) => found.has(item.id))) return;
      const next = fitting.find((item) => !usedBefore.has(item.id));
      if (next) found.add(next.id);
      return;
    }
    const near = words.slice(Math.max(0, index - 2), index + 3);
    const settled = fitting.filter((item) => item.stems.length > 1 && item.stems.every((stem) => near.some((other) => fits(stem, other))));
    if (settled.length === 1) found.add(settled[0].id);
  });
  return found;
}

/** The ingredients the steps before a step use, by id: for telling apart an ingredient listed twice. */
export function usedBefore(links: StepLinks, stepIndex: number): Set<string> {
  return new Set(links.slice(0, stepIndex).flatMap((list) => (list ?? []).map((link) => link.ingredientId)));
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
