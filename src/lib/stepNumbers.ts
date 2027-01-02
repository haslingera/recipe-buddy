// The numbers in a step's sentence, and which of them are the same for any servings (stepAmounts.ts, stepCounts.ts).
// Only plain features in the regular expressions, see stepTimes.ts.
export const words: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  a: 1, an: 1, eine: 1, einen: 1, einer: 1,
};
const glyphs: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

export const number = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+\s?[½¼¾⅓⅔⅛]|\d+|[½¼¾⅓⅔⅛]`;
export const half = String.raw`half\s+an?|eine[nr]?\s+halben?`;
const letter = /[\p{L}\d]/u;

/** The number as written: "2", "1 1/2", "½", "two". */
export function read(text: string, unit: string): number {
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
export function stays(text: string, start: number, end: number, unit: string, from: string): 'none' | 'size' | 'each' | null {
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
  const rest = after.split(/[.!?;:,](?:\s|$)|\n|\s(?:and|und|then|dann)\s/)[0]
    // Eggs added one at a time are still all of them
    .replace(/one (?:at a time|by one)/i, '');
  return each.test(clause) || forEach.test(sentence) || each.test(rest) ? 'each' : null;
}
