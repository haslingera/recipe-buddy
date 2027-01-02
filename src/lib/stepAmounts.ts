// The amounts written in a step's sentence ("Reserve 2 cups pasta water"), for other servings. Only an amount with a
// unit of measure is one; times, temperatures, lengths, the size of a pan or a can, and what goes on each piece ("1 tbsp
// per pancake") stay as written. Both app languages. Pure, so it is tested with `npm test`.
import type { Language } from '@/i18n';

import { formatScaledAmount, scaleAmount } from './ingredient';

/** A unit as sentences write it: its key (which says how it is rounded), for one or less, and for more. */
type Spelling = { key: string; one: string; more: string };

const spellings = new Map<string, Spelling>();
for (const [key, one, more = one] of [
  ['g', 'g'], ['g', 'gr'], ['g', 'gramm'], ['g', 'gram', 'grams'],
  ['kg', 'kg'], ['kg', 'kilo'], ['kg', 'kilogramm'], ['kg', 'kilogram', 'kilograms'],
  ['ml', 'ml'], ['ml', 'milliliter', 'milliliters'], ['ml', 'millilitre', 'millilitres'],
  ['l', 'l'], ['l', 'liter', 'liters'], ['l', 'litre', 'litres'],
  ['tbsp', 'tbsp'], ['tbsp', 'tbs'], ['tbsp', 'EL'], ['tbsp', 'Esslöffel'], ['tbsp', 'Esslöffel', 'Esslöffeln'], ['tbsp', 'tablespoon', 'tablespoons'],
  ['tsp', 'tsp'], ['tsp', 'TL'], ['tsp', 'Teelöffel'], ['tsp', 'Teelöffel', 'Teelöffeln'], ['tsp', 'teaspoon', 'teaspoons'],
  ['cup', 'cup', 'cups'], ['cup', 'Tasse', 'Tassen'],
  ['oz', 'oz'], ['oz', 'ounce', 'ounces'], ['lb', 'lb'], ['lb', 'lb', 'lbs'], ['lb', 'pound', 'pounds'],
  ['quart', 'quart', 'quarts'], ['pint', 'pint', 'pints'],
  ['pinch', 'pinch', 'pinches'], ['pinch', 'Prise', 'Prisen'],
  ['handful', 'handful', 'handfuls'], ['handful', 'Handvoll'],
  ['bunch', 'bunch', 'bunches'], ['bunch', 'Bund'],
  ['can', 'can', 'cans'], ['can', 'tin', 'tins'], ['can', 'Dose', 'Dosen'],
  ['clove', 'clove', 'cloves'], ['clove', 'Zehe', 'Zehen'],
]) {
  // The first to spell a word keeps it, so "Esslöffel" stays "Esslöffel" and only "Esslöffeln" loses its n for one
  for (const word of [one, more]) if (!spellings.has(word.toLowerCase())) spellings.set(word.toLowerCase(), { key, one, more });
}

/** The unit's word for the new amount ("2 cups" and then "1 cup"), left as it is written where it fits. */
function unitFor(written: string, { one, more }: Spelling, many: boolean): string {
  // "2 Liter" is German, which has no plural for it, where "2 liter" would be "2 liters"
  if (/^(?:Milli)?[Ll]iter$/.test(written) && /^[A-Z]/.test(written)) return written;
  const wanted = many ? more : one;
  return wanted.toLowerCase() === written.toLowerCase() ? written : wanted;
}

const words: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  a: 1, an: 1, eine: 1, einen: 1, einer: 1,
};
const glyphs: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

const number = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+\s?[½¼¾⅓⅔⅛]|\d+|[½¼¾⅓⅔⅛]`;
const half = String.raw`half\s+an?|eine[nr]?\s+halben?`;
const unitWords = [...spellings.keys()].sort((a, b) => b.length - a.length).join('|');
// Plain features only (see stepTimes.ts). Groups: 1 half, 2 from, 3 what joins a range, 4 to, 5 the space, 6 unit
const pattern = (() => {
  try {
    return new RegExp(
      String.raw`(?:(${half})|(${number}|${Object.keys(words).join('|')})(?:(\s*[–—-]\s*|\s+(?:to|or|bis|oder)\s+)(${number}))?)(\s*)(${unitWords})(?![\p{L}\d-])`,
      'giu',
    );
  } catch {
    return null;
  }
})();
const letter = /[\p{L}\d]/u;

function read(text: string, unit: string): number {
  const written = text.trim().toLowerCase();
  if (written in words) return words[written];
  const fraction = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(written);
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  const glyph = /^(\d*)\s?([½¼¾⅓⅔⅛])$/.exec(written);
  if (glyph) return Number(glyph[1] || 0) + glyphs[glyph[2]];
  // "1,000 g" and "1.000 ml" are a thousand
  if ((unit === 'g' || unit === 'ml') && /^[1-9]\d{0,2}[.,]\d{3}$/.test(written)) return Number(written.replace(/[.,]/, ''));
  return Number(written.replace(',', '.'));
}

// The size of a thing, not an amount: "a 400 g can", "a 2 quart heavy pot", "500 ml measuring cup"
const vessel =
  /^\s*\)?\s*(?:(?:large|small|medium|heavy|deep|glass|baking|großer?|großen|kleinen?)\s+)*(?:measur\w*|scoops?|(?:sauce|frying )?pans?|pots?|bowls?|jugs?|jars?|dish(?:es)?|ramekins?|mou?lds?|bottles?|cans?|tins?|packs?|packages?|packets?|bags?|box(?:es)?|topf|töpfe|schüsseln?|gläser|glas|dosen?|formen|form|packung(?:en)?|päckchen|beutel|flaschen?|messbecher|nocken|nockerln?|mulden)(?![\p{L}])/iu;
const packed = /(?:cans?|tins?|jars?|packs?|packages?|packets?|bags?|dosen?|gläser|glas|packung(?:en)?|päckchen|beutel)\s*\(\s*$/i;

// What goes on or into each piece stays the same however many there are ("each side" and the like say nothing about it)
const each =
  /(?:^|[^\p{L}])(?:(?:each|every|per)(?!\s+(?:side|of|other|addition|time)(?![\p{L}]))|apiece|at a time|(?:je|jeweils|pro)(?!\s+(?:nach|seite)(?![\p{L}]))|à)(?![\p{L}])/iu;
const forEach = /(?:^|[^\p{L}])(?:(?:for|in|into|onto|on|to)\s+(?:each|every)|pro|per)\s+(?!side|seite|addition)/iu;

function stays(text: string, start: number, end: number, unit: string, from: string): boolean {
  const before = text.slice(0, start);
  const after = text.slice(end);
  if (letter.test(before.slice(-1)) || /\d\s*[.,/–—-]\s*$/.test(before) || /(?:^|[^\p{L}])[x×]\s*$/iu.test(before)) return true;
  if (vessel.test(after) || packed.test(before)) return true;
  // "The other 2 can be frozen"
  if (unit === 'can' && /^\s+(?:be|also|go|stay|then)(?![\p{L}])/iu.test(after)) return true;
  // "a 300 g steak" is its size; "a ½ cup of water" isn't
  const spoonOrCup = unit === 'cup' || unit === 'tbsp' || unit === 'tsp';
  if (!spoonOrCup && /(?:^|[^\p{L}])(?:an?|eine[nmr]?|ein)\s+$/iu.test(before)) return true;
  // "a cup of water" and "eine Tasse Wasser" are amounts, "fill a cup" isn't; nor the cup in "a quarter of a cup of water"
  if (/^(?:an?|eine[nr]?)$/i.test(from)) {
    if (!/^(?:\s+of\s|\s+\p{Lu})/u.test(after) || /(?:half|quarters?|thirds?|of)\s+$/i.test(before)) return true;
  }
  const sentence = before.split(/[.!?;:]\s|\n/).pop() ?? '';
  const clause = sentence.split(/,\s/).pop() ?? '';
  const rest = after.split(/[.!?;:,](?:\s|$)|\n|\s(?:and|und|then|dann)\s/)[0];
  return each.test(clause) || forEach.test(sentence) || each.test(rest);
}

/** A step's text with the amounts in it for `factor` times the recipe's servings; exactly as written while that is 1. */
export function scaledStepText(text: string, factor: number, language: Language): string {
  if (factor === 1 || !pattern) return text;
  return text.replace(pattern, (match: string, halfOf: string | undefined, from = '', join = '', to: string | undefined, space: string, unitWord: string, at: number) => {
    const unit = spellings.get(unitWord.toLowerCase());
    if (!unit || stays(text, at, at + match.length, unit.key, from)) return match;
    const low = halfOf ? 0.5 : read(from, unit.key);
    const high = to === undefined ? low : read(to, unit.key);
    if (!(low > 0) || high < low) return match;
    // Rounded like the ingredient list; both ends of a range can round to the same
    const ends = [low, high].map((amount) => scaleAmount(amount, unit.key, factor)!);
    const [first, last] = ends.map((amount) => formatScaledAmount(amount, language, unit.key));
    return `${first}${first === last ? '' : `${join}${last}`}${space || (halfOf ? ' ' : '')}${unitFor(unitWord, unit, ends[1] > 1)}`;
  });
}
