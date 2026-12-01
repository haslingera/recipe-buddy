import type { Ingredient, StepIngredient } from '@/types/recipe';

/** The links of all steps, by step, as the form holds them. */
export type StepLinks = (StepIngredient[] | undefined)[];

/** The words of an ingredient's name, without plural endings, to find it in a step's text. */
function stems(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length >= 3)
    .map((word) => word.replace(/(es|en|s|n|e)$/, ''))
    .filter((stem) => stem.length >= 3);
}

/**
 * Whether a step's text mentions an ingredient: a word of its name (without a plural ending) starts a word of the text.
 * Only for sorting the list it is picked from, so a miss or a false match costs nothing.
 */
export function mentions(text: string, ingredient: Ingredient): boolean {
  const words = text.toLowerCase().split(/[^\p{L}]+/u);
  return stems(ingredient.name).some((stem) => words.some((word) => word.startsWith(stem)));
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
