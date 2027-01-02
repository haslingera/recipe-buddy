import type { Ingredient, StepIngredient } from '@/types/recipe';

/** The links of all steps, by step, as the form holds them. */
export type StepLinks = (StepIngredient[] | undefined)[];

// Plural endings, taken off a word of a name so "Zwiebel" finds "Zwiebeln" and "egg" finds "eggs"
const endings = /(es|en|er|s|n|e)$/;
const wordSet = (words: string) => new Set(words.split(/\s+/).filter(Boolean));

// Words that are never an ingredient, in a name ("salt, to taste") or in a step ("ein" is no part of "Rotwein")
const filler = wordSet(`
  to taste and of or for with in the plus more as needed
  nach geschmack und oder für mit zum zur zu ein eine einen einem einer der die das den dem etwas mehr bei bedarf
`);

// Words that say how an ingredient is, not what it is: a step with "a large pot" doesn't mention "1 large lemon". They
// still help to tell two ingredients apart (fresh and dried tomatoes)
const describing = wordSet(`
  small medium large big extra thick thin long short whole half halved fresh freshly dry dried ripe raw cooked frozen
  cold warm hot boiling light dark salted unsalted finely coarsely roughly thinly lightly chopped sliced diced minced
  grated shredded crushed ground peeled pitted trimmed rinsed drained melted softened toasted roasted beaten packed
  divided optional garnish garnishing serving combination room temperature
`);
// The German ones without their ending, as they take one from the noun they stand before (großer, große, großes)
const describingGerman = wordSet(`
  klein mittler mittelgroß groß dick dünn lang kurz ganz halb halbiert frisch trocken getrocknet reif roh gekocht
  gefroren tiefgekühlt kalt warm heiß kochend hell dunkel gesalzen ungesalzen fein grob gehackt geschnitten gewürfelt
  gerieben gehobelt zerdrückt gemahlen geschält entkernt geputzt gewaschen abgetropft geschmolzen weich geröstet
  verquirlt optional garnieren garnitur servieren bestreuen zimmertemperatur raumtemperatur
`);

// The only words of two letters that end a compound (Olivenöl, Hühnerei): "al" from "al dente" is no part of "optional"
const shortBases = new Set(['öl', 'ei']);

const describes = (word: string) => describing.has(word) || describingGerman.has(word) || describingGerman.has(word.replace(/e[nrsm]?$/, ''));

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);

function stemOf(word: string): string {
  const cut = word.replace(endings, '');
  return cut.length >= 3 ? cut : word;
}

/**
 * The words of an ingredient's name, without plural endings, to find it in a step's text: `all` of them, and the
 * `naming` ones that say what it is, which are those a step can mention it by. A name with nothing but describing words
 * ("Gehacktes") is named by them.
 */
function stems(name: string): { all: string[]; naming: string[] } {
  const words = wordsOf(name).filter((word) => word.length >= 2 && !filler.has(word));
  const naming = words.filter((word) => !describes(word));
  return { all: words.map(stemOf), naming: (naming.length ? naming : words).map(stemOf) };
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
  if (filler.has(word)) return 0;
  const base = stemOf(word);
  // What the compound adds in front is a word of its own (three letters at least), so "rice" is no compound of "ice"
  if ((base.length >= 3 || shortBases.has(base)) && stem.length - base.length >= 3 && stem.endsWith(base)) return 1;
  // ...and what it adds behind as well, from a word long enough to be one (Knoblauch, not "Ei" in "Eis")
  if (base.length >= 5 && stem.length - base.length >= 3 && stem.startsWith(base)) return 1;
  return 0;
}

function fits(stem: string, word: string): boolean {
  return fit(stem, word) > 0;
}

/**
 * Whether a step's text mentions an ingredient: a word of its name that says what it is
 * ("lemon", not "large") is a word of the text. For sorting the list it is
 * picked from, so a word that fits two ingredients counts for both.
 */
export function mentions(text: string, ingredient: Ingredient): boolean {
  const words = wordsOf(text);
  return stems(ingredient.name).naming.some((stem) => words.some((word) => fits(stem, word)));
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
    .map((item) => ({ id: item.id, ...stems(item.name), same: wordsOf(item.name).join(' ') }))
    .filter((item) => item.naming.length);
  const found = new Set<string>();
  words.forEach((word, index) => {
    const strength = named.map((item) => Math.max(...item.naming.map((stem) => fit(stem, word))));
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
    const settled = fitting.filter((item) => item.all.length > 1 && item.all.every((stem) => near.some((other) => fits(stem, other))));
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
