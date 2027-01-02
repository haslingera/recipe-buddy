import { localeFor, type Language } from '@/i18n';

import { formatAmount } from './format';
import { convertNameUnits } from './nameUnits';
import { pinchOf, splitPackedSize, splitRangeEnd, tidyName } from './ingredientText';
import { convertAmount, roundAmount, type UnitSystem } from './unitConversion';
import { findUnitKey, unitLabel } from './units';

export type IngredientParts = { amount: number | null; /** The upper end of a range ("1-2 tsp"). */ amountMax?: number; unit: string; name: string };

const vulgarFractions: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

// "1 1/2", "1/2", "1,5", "1.5", "1½", "½", "2". The longer forms come first.
const leadingAmount = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+\s*[½¼¾⅓⅔⅛]|\d+|[½¼¾⅓⅔⅛])/;

function toNumber(text: string): number {
  const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const vulgar = text.match(/^(\d*)\s*([½¼¾⅓⅔⅛])$/);
  if (vulgar) return Number(vulgar[1] || 0) + vulgarFractions[vulgar[2]];
  return Number(text.replace(',', '.'));
}

/**
 * Splits one typed line such as "2 tbsp olive oil" or "400g Tomaten" into amount, unit and name.
 * The unit is only taken from our table of known units (plus `ownUnits`, the units the user typed themselves in
 * this recipe), and only after an amount, but for "Pinch of sugar", which is one pinch. Anything else stays in the
 * name ("Salz nach Geschmack"), so nothing the user typed is lost.
 */
export function parseIngredientLine(line: string, ownUnits: string[] = []): IngredientParts {
  const text = line.trim();
  const amountMatch = text.match(leadingAmount);
  if (!amountMatch) {
    const pinch = pinchOf(text);
    return pinch ? { amount: 1, unit: 'pinch', name: tidyName(pinch) } : { amount: null, unit: '', name: tidyName(text) };
  }

  const amount = toNumber(amountMatch[0]);
  let rest = text.slice(amountMatch[0].length);
  // "2-3 EL Tomatenmark": the amount is the first number and the range's end is kept beside it, so both scale and it reads
  // "2–3 EL Tomatenmark". An end that is not above the start isn't a range
  const range = splitRangeEnd(rest);
  if (range) rest = range.rest;
  const amountMax = range && toNumber(range.end) > amount ? toNumber(range.end) : undefined;
  rest = rest.trim();

  // "1 28-ounce can tomatoes": one can, its size kept in the name
  const packed = splitPackedSize(rest);
  if (packed) return { amount, amountMax, unit: packed.unit, name: tidyName(packed.name) };

  let unit = '';
  const word = rest.match(/^[\p{L}]+\.?/u);
  if (word) {
    const spelled = word[0].toLowerCase().replace(/\.$/, '');
    const found = findUnitKey(word[0]) ?? ownUnits.find((own) => own.toLowerCase() === spelled);
    if (found) {
      unit = found;
      rest = rest.slice(word[0].length).trim();
    }
  }
  // "2 cups of flour", "400 g von den Tomaten" read better as just the name
  if (unit) rest = rest.replace(/^(of|von)\s+/i, '');
  const name = tidyName(rest);

  return { amount, amountMax, unit, name };
}

/**
 * The typed form of an ingredient again, as its field shows it: "2 EL Olivenöl". It must read back as the same amount
 * when the line is typed in again, so no thousands separator ("1000 g", never "1,000 g", which reads as one gram), and
 * quarters below ten as a person writes them ("¾ tbsp", "1½"). Numbers follow `language`, the app's; the unit is written in
 * `unitLanguage` where the recipe is in another one (`unitLanguageOf`).
 */
export function formatIngredientLine({ amount, amountMax, unit, name }: IngredientParts, language: Language, unitLanguage: Language = language): string {
  const typed = amountMax !== undefined && amount !== null ? `${typedAmount(amount, language)}–${typedAmount(amountMax, language)}` : typedAmount(amount, language);
  return [typed, unitLabel(unit, unitLanguage, amountMax ?? amount), name].filter(Boolean).join(' ');
}

function typedAmount(amount: number | null, language: Language): string {
  if (amount === null) return '';
  if (amount < 10 && !Number.isInteger(amount) && Number.isInteger(amount * 4)) return formatScaledAmount(amount, language);
  return amount.toLocaleString(localeFor(language), { maximumFractionDigits: 2, useGrouping: false });
}

/** "400 g", "2 EL" or "4": the quantity part of an ingredient, empty if there is none. `unitLanguage` as in `formatIngredientLine`. */
export function formatQuantity(
  { amount, amountMax, unit }: Pick<IngredientParts, 'amount' | 'amountMax' | 'unit'>,
  language: Language,
  unitLanguage: Language = language,
): string {
  const shown = amountMax !== undefined && amount !== null ? `${formatAmount(amount, language)}–${formatAmount(amountMax, language)}` : formatAmount(amount, language);
  return [shown, unitLabel(unit, unitLanguage, amountMax ?? amount)].filter(Boolean).join(' ');
}

const quarters = ['', '¼', '½', '¾'];

/**
 * An amount for a different number of servings, rounded the way a person measures: to the quarter below ten, to a
 * whole number from ten, and to five from fifty for weights and volumes. Never to nothing, so a pinch of something stays
 * a quarter.
 */
export function scaleAmount(amount: number | null, unit: string, factor: number): number | null {
  if (amount === null || factor === 1) return amount;
  return roundAmount(amount * factor, unit);
}

/** Metric units, which are written in decimals ("1,25 l", "1,5 kg") as metric cookbooks write them, not in quarters. */
const decimalUnits = new Set(['g', 'kg', 'ml', 'l']);

/** A scaled amount as a person writes it: "1½", "¾", "12"; in g, kg, ml and l "1.25", "1.5". */
export function formatScaledAmount(amount: number, language: Language, unit = ''): string {
  if (decimalUnits.has(unit)) return formatAmount(amount, language);
  const whole = Math.floor(amount);
  const part = quarters[Math.round((amount - whole) * 4)];
  if (!part) return formatAmount(whole, language);
  return `${whole || ''}${part}`;
}

/**
 * The quantity of an ingredient for `factor` times the recipe's servings. Written as typed while the factor is 1,
 * and in rounded, written-out form ("1½ tbsp") once it is not.
 */
export function formatScaledQuantity(
  { amount, amountMax, unit }: Pick<IngredientParts, 'amount' | 'amountMax' | 'unit'>,
  language: Language,
  factor: number,
): string {
  if (factor === 1 || amount === null) return formatQuantity({ amount, amountMax, unit }, language);
  const scaled = scaleAmount(amount, unit, factor);
  if (scaled === null) return '';
  const scaledMax = amountMax === undefined ? null : scaleAmount(amountMax, unit, factor);
  const shown = scaledMax === null ? formatScaledAmount(scaled, language, unit) : `${formatScaledAmount(scaled, language, unit)}–${formatScaledAmount(scaledMax, language, unit)}`;
  return [shown, unitLabel(unit, language, scaledMax ?? scaled)].filter(Boolean).join(' ');
}

/**
 * The part of an ingredient a step uses ("1 tbsp", "½ onion" reads "½"), written in quarters like a scaled amount, for
 * `factor` times the recipe's servings. `unitLanguage` as in `formatIngredientLine`.
 */
export function formatPartQuantity(unit: string, amount: number, language: Language, factor = 1, unitLanguage: Language = language): string {
  const scaled = factor === 1 ? amount : (scaleAmount(amount, unit, factor) ?? amount);
  return [formatScaledAmount(scaled, language, unit), unitLabel(unit, unitLanguage, scaled)].filter(Boolean).join(' ');
}

/**
 * The quantity as shown on the recipe page: for `factor` times the servings, and in the chosen unit system where it
 * converts (`converted` then says so). Otherwise exactly as `formatScaledQuantity`.
 */
export function formatShownQuantity(
  { amount, amountMax, unit, name }: Pick<IngredientParts, 'amount' | 'amountMax' | 'unit' | 'name'>,
  language: Language,
  factor: number,
  system: UnitSystem,
): { text: string; converted: boolean } {
  const other = amount === null ? null : convertAmount(amount * factor, unit, system, name);
  if (!other) return { text: formatScaledQuantity({ amount, amountMax, unit }, language, factor), converted: false };
  const otherMax = amountMax === undefined ? null : convertAmount(amountMax * factor, unit, system, name);
  if (otherMax) {
    const low = formatScaledAmount(other.amount, language, other.unit);
    const high = formatScaledAmount(otherMax.amount, language, otherMax.unit);
    // "240–480 ml"; if the ends land in different units (ml and l) each keeps its own
    const text = other.unit === otherMax.unit ? `${low}–${high} ${unitLabel(otherMax.unit, language, otherMax.amount)}` : `${low} ${unitLabel(other.unit, language, other.amount)}–${high} ${unitLabel(otherMax.unit, language, otherMax.amount)}`;
    return { text, converted: true };
  }
  return { text: [formatScaledAmount(other.amount, language, other.unit), unitLabel(other.unit, language, other.amount)].join(' '), converted: true };
}

/** An ingredient's name with the sizes written in it ("14-ounce can") in the chosen unit system. */
export function formatShownName(name: string, language: Language, system: UnitSystem): string {
  return convertNameUnits(name, system, localeFor(language));
}

/**
 * The part of an ingredient a step uses, like `formatPartQuantity`, in the chosen unit system where it converts.
 * `name` is the ingredient's, so a cup of a dry food is shown in grams as in the list.
 */
export function formatShownPart(unit: string, amount: number, language: Language, factor: number, system: UnitSystem, name = ''): string {
  const other = convertAmount(amount * factor, unit, system, name);
  if (!other) return formatPartQuantity(unit, amount, language, factor);
  return [formatScaledAmount(other.amount, language, other.unit), unitLabel(other.unit, language, other.amount)].join(' ');
}

/**
 * How much of a row of the grocery list: "500 g", "1½ l", "3". Amounts added up from scaled ones are written in quarters
 * below ten, like a scaled amount.
 */
export function groceryQuantity({ amount, unit }: Pick<IngredientParts, 'amount' | 'unit'>, language: Language): string {
  if (amount === null) return '';
  if (amount < 10 && !Number.isInteger(amount) && Number.isInteger(amount * 4)) return formatPartQuantity(unit, amount, language);
  return formatQuantity({ amount: Math.round(amount * 100) / 100, unit }, language);
}
