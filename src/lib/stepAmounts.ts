// The amounts written in a step's sentence ("Reserve 2 cups pasta water"), for other servings and in the unit system
// chosen in Settings, in which sizes are written too ("a 9-inch pan": 23 cm). For other servings only an amount with a
// unit of measure is one; times, temperatures, lengths, the size of a pan or a can, and what goes on each piece ("1 tbsp
// per pancake") stay as written. Both app languages. Pure, so it is tested with `npm test`.
import { localeFor, type Language } from '@/i18n';

import { gramsPerCup } from './cupWeights';
import { formatScaledAmount, formatShownQuantity, scaleAmount } from './ingredient';
import { convertNameUnits } from './nameUnits';
import type { UnitSystem } from './unitConversion';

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
  ['fl oz', 'fl oz'], ['fl oz', 'fluid ounce', 'fluid ounces'], ['quart', 'quart', 'quarts'], ['pint', 'pint', 'pints'],
  ['stick', 'stick', 'sticks'], ['pinch', 'pinch', 'pinches'], ['pinch', 'Prise', 'Prisen'],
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
  /^\s*\)?\s*(?:(?:large|small|medium|heavy|deep|glass|baking|großer?|großen|kleinen?)\s+)*(?:measur\w*|scoops?|(?:sauce|frying )?pans?|pots?|bowls?|jugs?|jars?|dish(?:es)?|ramekins?|mou?lds?|bottles?|cans?|tins?|packs?|packages?|packets?|bags?|box(?:es)?|topf|töpfe|schüsseln?|gläser|glas|dosen?|formen|form|packung(?:en)?|päckchen|beutel|flaschen?|messbecher|balls?|portions?|pieces?|patties|kugeln?|portionen|stücke?|nocken|nockerln?|mulden)(?![\p{L}])/iu;
const packed = /(?:cans?|tins?|jars?|packs?|packages?|packets?|bags?|dosen?|gläser|glas|packung(?:en)?|päckchen|beutel)\s*\(\s*$/i;

// What goes on or into each piece stays the same however many there are ("each side" and the like say nothing about it)
const each =
  /(?:^|[^\p{L}])(?:(?:each|every|per)(?!\s+(?:side|of|other|addition|time)(?![\p{L}]))|apiece|at a time|(?:je|jeweils|pro)(?!\s+(?:nach|seite)(?![\p{L}]))|à)(?![\p{L}])/iu;
const forEach = /(?:^|[^\p{L}])(?:(?:for|in|into|onto|on|to)\s+(?:each|every)|pro|per)\s+(?!side|seite|addition)/iu;

/** Why an amount is the same for any servings: no amount at all, the size of a thing, or what each piece gets. Null for one that scales. */
function stays(text: string, start: number, end: number, unit: string, from: string): 'none' | 'size' | 'each' | null {
  const before = text.slice(0, start);
  const after = text.slice(end);
  if (letter.test(before.slice(-1)) || /\d\s*[.,/–—-]\s*$/.test(before)) return 'none';
  if (/(?:^|[^\p{L}])[x×]\s*$/iu.test(before) || vessel.test(after) || packed.test(before)) return 'size';
  // "The other 2 can be frozen"
  if (unit === 'can' && /^\s+(?:be|also|go|stay|then)(?![\p{L}])/iu.test(after)) return 'none';
  // "a 300 g steak" is its size; "a ½ cup of water" isn't
  const spoonOrCup = unit === 'cup' || unit === 'tbsp' || unit === 'tsp';
  if (!spoonOrCup && /(?:^|[^\p{L}])(?:an?|eine[nmr]?|ein)\s+$/iu.test(before)) return 'size';
  // "a cup of water" and "eine Tasse Wasser" are amounts, "fill a cup" isn't; nor the cup in "a quarter of a cup of water"
  if (/^(?:an?|eine[nr]?)$/i.test(from)) {
    if (!/^(?:\s+of\s|\s+\p{Lu})/u.test(after) || /(?:half|quarters?|thirds?|of)\s+$/i.test(before)) return 'none';
  }
  const sentence = before.split(/[.!?;:]\s|\n/).pop() ?? '';
  const clause = sentence.split(/,\s/).pop() ?? '';
  const rest = after.split(/[.!?;:,](?:\s|$)|\n|\s(?:and|und|then|dann)\s/)[0];
  return each.test(clause) || forEach.test(sentence) || each.test(rest) ? 'each' : null;
}

/** Units the amount views don't know, in cups. */
const inCups: Record<string, number> = { quart: 4, pint: 2, 'fl oz': 1 / 8 };

// Where the food named after an amount ends: "1 cup flour and the salt", "1 cup of sugar until pale"
const nameEnds =
  /[.,;:!?()\n]|\s(?:and|or|to|into|in|with|then|until|over|at|for|on|from|plus|while|if|und|oder|mit|in|zu|zum|zur|dann|bis|über|unter|auf|dazu|aus|gradually|slowly|together|again)(?![\p{L}])/iu;

/** The food an amount is of, so a cup of flour is shown in grams like in the ingredient list; '' when it can't tell. */
function foodAfter(after: string): string {
  const [named] = after.split(nameEnds);
  // In German the verb follows: "1 Tasse Mehl unterrühren". Only the noun is the food
  const food = /^(.*\p{Lu}[\p{L}-]*)\s+\p{Ll}[\p{L}]*(?:\s.*)?$/u.exec(named);
  return [named, food?.[1] ?? ''].map((each) => each.trim()).find((each) => gramsPerCup(each) !== null) ?? '';
}

// An amount or a length given in both systems: "1 cup (240 ml)", "450 g/1 lb", "9-inch (23 cm)". Groups: 1 and 4 the two,
// 2 and 5 their units, 3 what opens the second
const measure = String.raw`(?:\d+(?:[.,]\d+)?\s*[x×]\s*)*(?:${number})(?:\s*[–—-]\s*(?:${number}))?[\s-]*`;
const metricUnit = String.raw`kilograms?|kilogramm|kilo|kg|grams?|gramm|gr|g|millilit(?:er|re)s?|ml|lit(?:er|re)s?|l|centimet(?:er|re)s?|cm|millimet(?:er|re)s?|mm`;
const usUnit = String.raw`cups?|tassen?|fl\.?\s?oz\.?|fluid\s+ounces?|ounces?|oz\.?|pounds?|lbs?\.?|quarts?|pints?|inch(?:es)?|in\.|["”″]`;
const spoonUnit = String.raw`tbsp|tablespoons?|tsp|teaspoons?|EL|TL|esslöffeln?|teelöffeln?`;
/** `opens`: a slash or a bracket before the second one. */
const given = (opens: string) => {
  try {
    const units = `${metricUnit}|${usUnit}|${spoonUnit}`;
    return new RegExp(String.raw`(${measure}(${units}))(?![\p{L}\d])(${opens})(?:(?:about|approx\.?|or|ca\.?|etwa)\s+)?(${measure}(${units}))(?![\p{L}\d])(\)?)`, 'giu');
  } catch {
    return null;
  }
};
// The slashes first, so "1 cup (8 oz/240 ml)" is "1 cup (240 ml)" and then "240 ml"
const twice = [given(String.raw`\s*\/\s*`), given(String.raw`\s*\(`)];
// "9 x 13 inch", whose unit is for every number
const sides = /(\d+(?:[.,]\d+)?)((?:\s*[x×]\s*\d+(?:[.,]\d+)?)+)([\s-]*)(inch(?:es)?|cm)(?![\p{L}\d])/giu;
const isMetric = new RegExp(`^(?:${metricUnit})$`, 'i');
const isSpoon = new RegExp(`^(?:${spoonUnit})$`, 'i');

/** Of an amount given in both systems only the one in the system shown, so none is said twice. */
function inOneSystem(text: string, system: UnitSystem): string {
  return twice.reduce((rest, pair) => (pair ? oneOf(rest, pair, system) : rest), text);
}

function oneOf(text: string, pair: RegExp, system: UnitSystem): string {
  return text.replace(pair, (match: string, first: string, firstUnit: string, opens: string, second: string, secondUnit: string, closes: string, at: number) => {
    const bracket = opens.includes('(');
    if ((at > 0 && /[\p{L}\d.,/]/u.test(text[at - 1])) || (bracket && !closes)) return match;
    const own = (unit: string) => (isSpoon.test(unit) ? system === 'us' : isMetric.test(unit) === (system === 'metric'));
    const end = bracket ? '' : closes;
    // A spoon is a spoon in the metric view too, so what it is in ml stays beside it
    if (own(firstUnit) === own(secondUnit)) return own(firstUnit) || isSpoon.test(firstUnit) || isSpoon.test(secondUnit) ? match : `${first}${end}`;
    if (isSpoon.test(firstUnit) && system === 'metric') return match;
    return `${own(firstUnit) ? first : second}${end}`;
  });
}

/**
 * A step's text as shown: the amounts in it for `factor` times the recipe's servings, and amounts and sizes in the unit
 * system where it converts. Exactly as written for the recipe's own servings in the view "as written".
 */
export function shownStepText(written: string, factor: number, language: Language, system: UnitSystem): string {
  if (!pattern || (factor === 1 && system === 'written')) return written;
  const text = system === 'written' ? written : inOneSystem(written, system);
  const sizes = (part: string) =>
    convertNameUnits(
      part.replace(sides, (size: string, first: string, others: string, join: string, unit: string) => {
        const metric = /^cm$/i.test(unit);
        if (system === 'written' || metric === (system === 'metric')) return size;
        const side = (each: string) => String(Math.round(Number(each.replace(',', '.')) * (metric ? 1 / 2.54 : 2.54)));
        return `${side(first)}${others.replace(/\d+(?:[.,]\d+)?/g, side)}${join}${metric ? 'inch' : 'cm'}`;
      }),
      system,
      localeFor(language),
    );
  let shown = '';
  let done = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index;
    const end = at + match[0].length;
    // Between the amounts, the sizes with a hyphen and the lengths
    shown += sizes(text.slice(done, at));
    const amount = shownAmount(text, at, end, match, factor, language, system);
    shown += amount;
    // "1 cup of flour" is "125 g flour", but "125 g of the flour"
    const weighed = /\s(?:k?g|m?l)$/.test(amount) && !isMetric.test(match[6]);
    done = end + (weighed ? (/^ of(?=\s(?!(?:the|this|that|your|it)\s))/.exec(text.slice(end))?.[0].length ?? 0) : 0);
  }
  return shown + sizes(text.slice(done));
}

function shownAmount(text: string, at: number, end: number, match: RegExpMatchArray, factor: number, language: Language, system: UnitSystem): string {
  const [whole, halfOf, from = '', join = '', to, space, unitWord] = match;
  const unit = spellings.get(unitWord.toLowerCase());
  const why = unit ? stays(text, at, end, unit.key, from) : 'none';
  if (!unit || why === 'none') return whole;
  const low = halfOf ? 0.5 : read(from, unit.key);
  const high = to === undefined ? low : read(to, unit.key);
  if (!(low > 0) || high < low) return whole;
  const times = why ? 1 : factor;
  // A can's size is rounded as it is in an ingredient's name ("a 14 oz can": 400 g)
  if (why === 'size') {
    const size = convertNameUnits(whole, system, localeFor(language));
    if (size !== whole) return size;
  }
  const cups = system === 'metric' ? inCups[unit.key] : undefined;
  const { text: converted, converted: converts } = formatShownQuantity(
    { amount: low * (cups ?? 1), amountMax: high > low ? high * (cups ?? 1) : undefined, unit: cups ? 'cup' : unit.key, name: foodAfter(text.slice(end)) },
    language,
    times,
    system,
  );
  if (converts) return converted;
  if (times === 1) return whole;
  // Rounded like the ingredient list; both ends of a range can round to the same
  const ends = [low, high].map((amount) => scaleAmount(amount, unit.key, times)!);
  const [first, last] = ends.map((amount) => formatScaledAmount(amount, language, unit.key));
  return `${first}${first === last ? '' : `${join}${last}`}${space || (halfOf ? ' ' : '')}${unitFor(unitWord, unit, ends[1] > 1)}`;
}
