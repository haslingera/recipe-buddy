// Small text helpers for reading an ingredient line, kept apart from ingredient.ts so the tests can load them.

import type { IngredientParts } from './ingredient';
import { findUnitKey, unitLabel } from './units';

// "-3", " – 3", " to 3", " bis 3", "-1/2", "-1,5": the upper end of a range like "2-3", right after the amount. Not where
// the number belongs to a word ("1 to 2-inch piece"), nor only the start of a longer number
const rangeEnd =
  /^(?:\s*[-–—]|\s+(?:to|bis)\s)\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+\s*[½¼¾⅓⅔⅛]|\d+|[½¼¾⅓⅔⅛])(?![\d/]|\s*[½¼¾⅓⅔⅛]|[.,]\d|\s+\d+\/\d|-\p{L})/iu;

/**
 * The upper end of a range that follows the amount ("2-3 EL Tomatenmark", "2 to 3 tbsp": "3"), and the line after it. Null when
 * there is no range, so "2 Eier" and "3-Minuten-Ei" stay as they are.
 */
export function splitRangeEnd(rest: string): { end: string; rest: string } | null {
  const match = rest.match(rangeEnd);
  return match ? { end: match[1].replace(/\s+/g, ' '), rest: rest.slice(match[0].length) } : null;
}

/** "Fisolen , TK" becomes "Fisolen, TK": no space before a comma or semicolon, and single spaces. */
export function tidyName(name: string): string {
  return name
    .replace(/\s+([,;])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** "Pinch of sugar", "A pinch of salt", "Eine Prise Zucker": one pinch, and what of. Null for any other line. */
export function pinchOf(line: string): string | null {
  return line.match(/^(?:(?:an?|one|eine)\s+)?(?:pinch|prise)\s+(?:(?:of|von)\s+)?(\S.*)$/i)?.[1] ?? null;
}

// "28-ounce can", "(400 g) tin", "800-g-Dose": a size and what is packed in it
const packedSize = /^\(?(\d+(?:[.,]\d+)?)[\s-]*(\p{L}+)\.?\)?[\s-]+(\p{L}+)(?:\s+(?:of|von))?\s+(\S.*)$/u;
const sizeUnits = ['g', 'kg', 'ml', 'l', 'oz', 'lb'];
const packs = ['can', 'pack'];

/**
 * What follows the count in "1 28-ounce can chopped tomatoes": the can is the unit, and its size goes in front of the
 * name as "(28 oz)", written the same in both languages. Null when the line has no such size.
 */
export function splitPackedSize(rest: string): { unit: string; name: string } | null {
  const match = rest.match(packedSize);
  if (!match) return null;
  const size = findUnitKey(match[2]);
  const unit = findUnitKey(match[3]);
  if (!size || !sizeUnits.includes(size) || !unit || !packs.includes(unit)) return null;
  return { unit, name: `(${match[1]} ${size}) ${match[4]}` };
}

/**
 * A translated name with the size in front of it as the recipe has it: a model likes to turn "(28 oz)" into the can
 * German shops sell, "(800 g)", but only the unit view in Settings converts.
 */
export function withWrittenSize(written: string, translated: string): string {
  const size = written.match(/^\(\d+(?:[.,]\d+)? (?:g|kg|ml|l|oz|lb)\)/)?.[0];
  return size ? translated.replace(/^\([^)]*\d[^)]*\)/, size) : translated;
}

/**
 * The name for an ingredient from its translated line, which is shown behind the ingredient's own amount and unit. What
 * the line says in its amount or unit but the ingredient has nowhere else stays in the name, so no word is lost
 * ("2 Knoblauchzehen" is "cloves garlic" from "2 cloves garlic").
 */
export function nameFromTranslatedLine(item: IngredientParts, line: string, read: IngredientParts, language: 'de' | 'en'): string {
  if (!read.name) return item.name;
  if (item.amount === null && read.amount !== null) return tidyName(line);
  const unit = read.unit && !item.unit ? `${unitLabel(read.unit, language, item.amountMax ?? item.amount)} ` : '';
  return withWrittenSize(item.name, unit + read.name);
}
