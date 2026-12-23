// A substitute as it is written: its names, its amounts and the amounts inside its sentences, for the servings and
// in the units shown.
import type { Language } from '@/i18n';

import { formatShownName, formatShownPart, formatShownQuantity, parseIngredientLine } from './ingredient';
import { shortIngredientName, shownIngredientName } from './ingredientName';
import { writeAmounts, type Substitute, type Swap } from './substitutes';
import type { UnitSystem } from './unitConversion';

type T = (key: string, options?: Record<string, string | number>) => string;
/** What amounts are written for: the language, the servings shown (as a factor) and the units. */
export type Shown = { t: T; language: Language; factor: number; system: UnitSystem };

const together = (items: string[], t: T) =>
  items.length < 2 ? (items[0] ?? '') : t('swap.and', { first: items.slice(0, -1).join(', '), last: items[items.length - 1] });

/** Each thing to take, its amount apart; `share` is the part of the ingredient a step takes. */
export function swapItems({ lines, water }: Pick<Substitute, 'lines' | 'water'>, { language, factor, system }: Shown, share = 1) {
  return [...lines, ...(water ? [water] : [])].map((line) => {
    const read = parseIngredientLine(line);
    const amount =
      share === 1 || read.amount === null
        ? formatShownQuantity(read, language, factor, system).text
        : formatShownPart(read.unit, read.amount * share, language, factor, system, read.name);
    return { amount, name: formatShownName(read.name, language, system) };
  });
}

/** The ingredient's row on the page: "250 ml" and "double cream and 150 ml stock". */
export function swapRow(swap: Swap, shown: Shown): { value: string; label: string } {
  if (swap.without) return { value: '', label: shown.t('swap.left', { name: swap.name }) };
  const [first, ...rest] = swapItems(swap, shown);
  const label = together([first.name, ...rest.map(({ amount, name }) => [amount, name].filter(Boolean).join(' '))], shown.t);
  return { value: first.amount, label: shownIngredientName(label, Boolean(first.amount)) };
}

/** The sheet's choice: what is needed, then how much ("Double cream and stock" and "250 ml double cream, 150 ml stock."). */
export function substituteTexts(substitute: Substitute, shown: Shown): { title: string; amounts: string } {
  const items = swapItems({ lines: substitute.lines }, shown);
  const title = shownIngredientName(together(items.map(({ name }) => shortIngredientName(name)), shown.t), false);
  const only = items.length === 1 ? items[0] : null;
  // The name stands above already, so for a single thing only what is left of it ("300 g, in small cubes")
  const short = only ? shortIngredientName(only.name) : '';
  const written = only
    ? [only.amount, only.name.startsWith(short) ? only.name.slice(short.length).replace(/^[\s,]+/, '') : only.name].filter(Boolean).join(', ')
    : items.map(({ amount, name }) => [amount, shortIngredientName(name)].filter(Boolean).join(' ')).join(', ');
  const [water] = substitute.water ? swapItems({ lines: [substitute.water] }, shown) : [];
  const poured = water ? [water.amount, water.name].filter(Boolean).join(' ') : '';
  const amounts = poured ? (only && written ? shown.t('swap.inWater', { amount: written, water: poured }) : [written, poured].filter(Boolean).join(', ')) : written;
  return { title, amounts: amounts ? `${amounts.replace(/\.$/, '')}.` : '' };
}

/** A sentence with its `{350 ml}` for the servings and in the units shown. */
export function swapSentence(text: string, { language, factor, system }: Shown): string {
  return writeAmounts(text, (written) => {
    const read = parseIngredientLine(written);
    if (read.amount === null) return written;
    return [formatShownQuantity(read, language, factor, system).text, read.name].filter(Boolean).join(' ');
  });
}
