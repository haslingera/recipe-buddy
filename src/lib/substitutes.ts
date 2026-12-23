// What an ingredient does in a dish and what can replace it (the recipe page's "Swap it out"): what the answer holds,
// and how a chosen substitute changes the ingredients and steps shown. Pure, so it is tested with `npm test`. The
// question is asked in src/lib/useSubstitutes.ts, the model's part is src/lib/recipeImport/substitutes.ts.

/** What a substitute changes in a step: words crossed out, what takes their place, and what to do differently. */
export type StepChange = {
  /** The step's place in the recipe, from 0. */
  step: number;
  /** The step's own words that no longer hold ("coconut milk"). */
  words?: string;
  /** What is written in their place ("stock"). */
  use?: string;
  /** A sentence added to the step's end. */
  advice?: string;
};

export type Substitute = {
  /** What to take, as ingredient lines for the recipe's own servings ("250 ml double cream", "150 ml stock"). */
  lines: string[];
  /** Water that goes with it ("300 ml hot water"): everyone has it, so it is no ingredient to look for or buy. */
  water?: string;
  /** How it compares, in the words that say what the ingredient does. */
  note: string;
  changes: StepChange[];
};

/** Having none of them: a way around it, leaving it out, or (`needed`) that the dish can't do without it. */
export type Without = { needed: boolean; note: string; changes: StepChange[] };

/** `{350 ml}` in a text is an amount for the recipe's servings, which the app writes for the servings shown. */
export type SubstituteAnswer = {
  /** What it does in this dish and what the dish is like without it; `**creamy**` is set in semibold. */
  does: string;
  /** The country the substitutes were picked for, as it reads after "shops in"; missing without a country. */
  place?: string;
  /** The best first, five at most. */
  substitutes: Substitute[];
  without: Without;
};

export type SubstituteRequest = {
  language: 'de' | 'en';
  /** The device's region ("AT"), never a location; null when it has none. */
  country: string | null;
  title: string;
  servings: number | null;
  ingredients: string[];
  steps: string[];
  /** The ingredient asked about, by its place in `ingredients`. */
  index: number;
};

/** A substitute as the person chose it, kept with the cooking progress. */
export type Swap = {
  name: string;
  without: boolean;
  /** The recipe's texts it was made for (`textKey`): shown in another language, its words are others. */
  texts?: string;
  /** Left out: how the dish is made without it. */
  note?: string;
} & Pick<Substitute, 'lines' | 'water' | 'changes'>;

export const swapWith = (name: string, { lines, water, changes }: Substitute): Swap => ({ name, without: false, lines, ...(water ? { water } : {}), changes });
export const swapOut = (name: string, { note, changes }: Without): Swap => ({ name, without: true, note, lines: [], changes });

/** Which of an answer's choices a swap is, so the sheet opens again with it chosen. */
export function chosenIn(answer: SubstituteAnswer, swap: Swap | undefined): number | 'none' | null {
  if (!swap) return null;
  if (swap.without) return 'none';
  const at = answer.substitutes.findIndex((each) => each.lines.join('\n') === swap.lines.join('\n') && each.water === swap.water);
  return at < 0 ? null : at;
}

/** A text's `{350 ml}` amounts written by `amount`. */
export function writeAmounts(text: string, amount: (written: string) => string): string {
  return text.replace(/\{([^{}]*)\}/g, (_, written: string) => amount(written));
}

/** "It is **creamy**." as its plain and semibold parts. */
export function strongParts(text: string): { text: string; strong: boolean }[] {
  return text
    .split('**')
    .map((part, index) => ({ text: part, strong: index % 2 === 1 }))
    .filter((part) => part.text);
}

export type StepPart = { text: string; mark?: 'crossed' | 'strong' };

/** Where `words` stand in `text` as words of their own ("oil" isn't in "boil"), or -1. */
export function wordsAt(text: string, words: string): number {
  const inText = text.toLocaleLowerCase();
  const wanted = words.toLocaleLowerCase();
  // Letters whose lower case is longer would shift every place after them
  if (!wanted || inText.length !== text.length) return -1;
  const letter = (at: number) => at >= 0 && at < text.length && /[\p{L}\p{N}]/u.test(text[at]);
  for (let at = inText.indexOf(wanted); at >= 0; at = inText.indexOf(wanted, at + 1)) {
    if (!letter(at - 1) && !letter(at + wanted.length)) return at;
  }
  return -1;
}

/** A step's text with what was swapped written into it; null when nothing in it changes. */
export function changedStep(text: string, changes: StepChange[]): StepPart[] | null {
  if (!changes.length) return null;
  let parts: StepPart[] = [{ text }];
  const advice: string[] = [];
  for (const { words, use, advice: added } of changes) {
    if (words) {
      // Every time it is named
      for (let index = 0; index < parts.length; index++) {
        if (parts[index].mark || wordsAt(parts[index].text, words) < 0) continue;
        const part = parts[index].text;
        const at = wordsAt(part, words);
        const put: StepPart[] = [
          { text: part.slice(0, at) },
          { text: part.slice(at, at + words.length), mark: 'crossed' },
          ...(use ? [{ text: ' ' }, { text: use, mark: 'strong' as const }] : []),
          { text: part.slice(at + words.length) },
        ];
        parts = [...parts.slice(0, index), ...put.filter((each) => each.text), ...parts.slice(index + 1)];
      }
    }
    if (added) advice.push(added);
  }
  if (advice.length) parts = [...parts, { text: ' ' }, { text: advice.join(' '), mark: 'strong' }];
  return parts.some((part) => part.mark) ? parts : null;
}

/** The changes of every swap by step. */
export function changesByStep(swaps: Record<number, Swap>): Record<number, StepChange[]> {
  const byStep: Record<number, StepChange[]> = {};
  for (const swap of Object.values(swaps)) for (const change of swap.changes) (byStep[change.step] ??= []).push(change);
  return byStep;
}

/**
 * The recipe's ingredients with the swaps in their places, for sharing them and the grocery list: a substitute's
 * lines (without its water) instead of the ingredient, nothing for one that is left out.
 */
export function swappedIngredients<T extends { id: string }>(ingredients: T[], swaps: Record<number, Swap>, read: (line: string) => Partial<T>): T[] {
  return ingredients.flatMap((ingredient, index) => {
    const swap = swaps[index];
    if (!swap) return [ingredient];
    return swap.lines.map((line, place) => ({ ...ingredient, amountMax: undefined, ...read(line), id: `${ingredient.id}~${place}` }));
  });
}

/** A short key for a question, so the same one (recipe, ingredient, language, country) finds its kept answer. */
export const requestKey = (request: SubstituteRequest) => textKey(request);

/** A short key for anything written, to tell it from another. */
export function textKey(value: unknown): string {
  const text = JSON.stringify(value);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${text.length.toString(36)}`;
}
