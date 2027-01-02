// Counts in a step's sentence ("Add 2 eggs"), for other servings. A bare number is only one when an ingredient of the
// recipe follows it, so "cut into 4 wedges", "make 4 wells" and "step 2" stay. The word follows the number ("1 egg",
// "2 eggs"). Both app languages. Pure, so it is tested with `npm test`.
import type { Language } from '@/i18n';

import { formatScaledAmount, scaleAmount } from './ingredient';
import { shortIngredientName } from './ingredientName';
import { half, number, read, stays, words } from './stepNumbers';

type Forms = { one: string; more: string };
/** German nouns by the end of the word, with their gender, which an adjective before a single one shows. */
type Noun = Forms & { gender: 'm' | 'f' | 'n' };

const german: Noun[] = (
  [
    ['n', 'Ei Eier, Eigelb Eigelb, Eiweiß Eiweiß, Eiklar Eiklar, Blatt Blätter, Radieschen Radieschen, Brötchen Brötchen, Würstchen Würstchen, Filet Filets, Steak Steaks, Schnitzel Schnitzel, Kotelett Koteletts'],
    ['m', 'Apfel Äpfel, Pfirsich Pfirsiche, Champignon Champignons, Pilz Pilze, Zweig Zweige, Kopf Köpfe, Kürbis Kürbisse, Kohlrabi Kohlrabi, Stängel Stängel, Stiel Stiele, Keks Kekse, Maiskolben Maiskolben'],
    [
      'f',
      'Zwiebel Zwiebeln, Schalotte Schalotten, Zehe Zehen, Karotte Karotten, Möhre Möhren, Tomate Tomaten, Kartoffel Kartoffeln, Zitrone Zitronen, Limette Limetten, Orange Orangen, Birne Birnen, Banane Bananen, Paprika Paprika, Schote Schoten, Chili Chilis, Gurke Gurken, Zucchini Zucchini, Aubergine Auberginen, Avocado Avocados, Mango Mangos, Stange Stangen, Knolle Knollen, Pflaume Pflaumen, Zwetschge Zwetschgen, Feige Feigen, Dattel Datteln, Aprikose Aprikosen, Nelke Nelken, Sardelle Sardellen, Garnele Garnelen, Olive Oliven, Wurst Würste, Brust Brüste, Keule Keulen, Tortilla Tortillas, Scheibe Scheiben, Rübe Rüben, Nuss Nüsse, Erdbeere Erdbeeren, Beere Beeren',
    ],
  ] as const
).flatMap(([gender, nouns]) =>
  nouns.split(', ').map((pair) => {
    const [one, more] = pair.split(' ');
    return { one, more, gender };
  }),
);

// What is counted of an ingredient, said after it: "3 garlic cloves", "2 egg yolks"
const partNames = /^(?:cloves?|yolks?|whites?|breasts?|thighs?|legs?|wings?|fillets?|rashers?|stalks?|sticks?|leaf|leaves|sprigs?|heads?|bulbs?|ears?|chops?)$/i;
// What it is cut into, which isn't how many of it there are: "4 onion wedges"
const cutNames = /^(?:wedges?|slices?|halves|half|quarters?|rings?|strips?|cubes?|rounds?|chunks?|pieces?|batches|layers?)$/i;

const describing =
  /^(?:of|the|large|small|medium|medium-sized|big|whole|ripe|fresh|dried|raw|cooked|boiled|hard-boiled|beaten|peeled|unpeeled|chopped|sliced|cold|warm|red|green|yellow|white|brown|black|sweet|free-range|organic|remaining|more|extra|additional|other|(?:groß|klein|mittelgroß|mittler|ganz|reif|frisch|getrocknet|hartgekocht|gekocht|geschält|rot|grün|gelb|weiß|weiter|übrig|restlich)e[rsn]?)$/iu;

const irregular: [string, string][] = [['leaf', 'leaves'], ['loaf', 'loaves']];
// The same for one and for more
const unchanging = /(?:fish|salmon|shrimp|squid|asparagus|couscous|hummus|ss)$/;

function english(word: string): Forms {
  const lower = word.toLowerCase();
  for (const [one, more] of irregular) if (lower === one || lower === more) return { one, more };
  if (unchanging.test(lower)) return { one: word, more: word };
  if (lower.endsWith('s')) {
    if (lower.endsWith('ies') && !/(?:cook|brown|smooth)ies$/.test(lower)) return { one: `${word.slice(0, -3)}y`, more: word };
    return { one: word.slice(0, /(?:ch|sh|x|ss|o)es$/.test(lower) ? -2 : -1), more: word };
  }
  if (/[^aeiou]y$/.test(lower)) return { one: word, more: `${word.slice(0, -1)}ies` };
  return { one: word, more: `${word}${/(?:ch|sh|x|tomato|potato|mango)$/.test(lower) ? 'es' : 's'}` };
}

/** A German noun's forms, also as the end of a compound ("Frühlingszwiebeln", "Knoblauchzehe"); "Eiern" is for more. */
function germanNoun(word: string): (Noun & { base: string }) | null {
  let best: (Noun & { base: string } & { length: number }) | null = null;
  for (const { one, more, gender } of german) {
    for (const form of [one, more, more.endsWith('n') || more.endsWith('s') ? more : `${more}n`]) {
      // "Brei" is no egg: a word this short only on its own
      const fits = word === form || (form.length >= 4 && word.length - form.length > 2 && (word.endsWith(form.toLowerCase()) || word.endsWith(`-${form}`)));
      if (!fits || (best && best.length >= form.length)) continue;
      const front = word.slice(0, word.length - form.length);
      const joined = (each: string) => (front ? front + (front.endsWith('-') ? each : each.toLowerCase()) : each);
      best = { base: one, one: joined(one), more: form === one ? joined(more) : word, gender, length: form.length };
    }
  }
  return best;
}

const formsOf = (word: string): Forms => germanNoun(word) ?? english(word);
const sameThing = (word: string) => formsOf(word).one.toLowerCase();

/** An adjective for one ("großes Ei", "rote Zwiebel") or for more ("große Eier"); English ones never change. */
function adjective(word: string, noun: Noun | null, many: boolean): string {
  const stem = /^(\p{Ll}+e)[rsn]?$/u.exec(word)?.[1];
  if (!noun || !stem) return word;
  return many ? stem : `${stem}${noun.gender === 'm' ? 'r' : noun.gender === 'n' ? 's' : ''}`;
}

// Groups: 1 half, 2 from, 3 what joins a range, 4 to, 5 the words after it
const pattern = (() => {
  try {
    const written = Object.keys(words).filter((word) => !/^(?:an?|eine[nr]?)$/.test(word));
    return new RegExp(
      String.raw`(?:(${half})|(${number}|${written.join('|')})(?:(\s*[–—-]\s*|\s+(?:to|or|bis|oder)\s+)(${number}))?)((?:\s+[\p{L}][\p{L}'’-]*){1,4})`,
      'giu',
    );
  } catch {
    return null;
  }
})();

/** The text with the counts of `ingredients` (their names, in the text's language) for `factor` times the servings. */
export function scaledCounts(text: string, factor: number, language: Language, ingredients: string[]): string {
  if (factor === 1 || !pattern || !ingredients.length) return text;
  const own = new Set<string>();
  const ownWords = new Set<string>();
  for (const name of ingredients) {
    const named = shortIngredientName(name).split(/[^\p{L}'’-]+/u).filter(Boolean);
    const last = named.pop();
    if (last) {
      own.add(sameThing(last));
      // "1 Zitrone" is the Bio-Zitrone, "1 yolk" one of the eggs
      const base = germanNoun(last)?.base;
      if (base) own.add(base.toLowerCase());
      if (sameThing(last) === 'egg') own.add('yolk').add('white');
    }
    for (const word of named) ownWords.add(word.toLowerCase());
  }

  let shown = '';
  let done = 0;
  pattern.lastIndex = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const [, halfOf, from = '', join = '', to, tail] = match;
    const numberEnd = match.index + match[0].length - tail.length;
    // The words after this number can hold the next one's ("2 eggs and two onions")
    pattern.lastIndex = numberEnd;
    const pieces = tail.match(/\s+|\S+/g)!;
    // Words at the odd places, the space before each at the even ones
    let at = 1;
    const isOwn = (word: string) => own.has(sameThing(word)) || isPartOfOwn(word, own);
    while (at < pieces.length && !isOwn(pieces[at]) && (describing.test(pieces[at]) || ownWords.has(pieces[at].toLowerCase()))) at += 2;
    if (at >= pieces.length || !isOwn(pieces[at])) continue;
    // The ingredient's name can go on ("2 chicken breasts"), or what is counted of it follows ("3 garlic cloves")
    const next = pieces[at + 2];
    if (next && cutNames.test(next)) continue;
    if (next && (partNames.test(next) || (isOwn(next) && ownWords.has(pieces[at].toLowerCase())))) at += 2;
    const end = numberEnd + pieces.slice(0, at + 1).join('').length;

    const before = text.slice(0, match.index);
    // "Step 2", "gas mark 4", "cut into 4 onion pieces", "in 2 Zwiebelhälften"
    if (/(?:^|[^\p{L}])(?:steps?|mark|level|number|schritte?|stufe|into|in)\s+$/iu.test(before) || stays(text, match.index, end, '', from)) continue;
    const low = halfOf ? 0.5 : read(from, '');
    const high = to === undefined ? low : read(to, '');
    if (!(low > 0) || high < low) continue;

    const ends = [low, high].map((amount) => scaleAmount(amount, '', factor)!);
    const [first, last] = ends.map((amount) => formatScaledAmount(amount, language));
    const many = ends[1] > 1;
    const noun = germanNoun(pieces[at]);
    const forms = formsOf(pieces[at]);
    // Left as written where the number doesn't ask for the other form, and a German noun that isn't on the list
    const changes = many !== high > 1 && (noun !== null || language !== 'de' || !/^\p{Lu}/u.test(pieces[at]));
    const said = pieces.slice(0, at + 1).map((piece, place) => {
      if (!changes || place % 2 === 0) return piece;
      return place === at ? (many ? forms.more : forms.one) : adjective(piece, noun, many);
    });
    shown += `${text.slice(done, match.index)}${first}${first === last ? '' : `${join}${last}`}${said.join('')}`;
    done = end;
    pattern.lastIndex = end;
  }
  return shown + text.slice(done);
}

/** "Knoblauchzehen" is of Knoblauch, "Eigelb" of Eier, "Paprika" the Paprikaschoten. */
function isPartOfOwn(word: string, own: Set<string>): boolean {
  const whole = /^(\p{Lu}\p{L}*?)(?:zehen?|gelb|weiß|klar)$/u.exec(word)?.[1];
  if (whole && own.has(whole.toLowerCase())) return true;
  const noun = germanNoun(word)?.one.toLowerCase();
  return Boolean(noun && noun.length > 4 && [...own].some((each) => each.startsWith(noun)));
}
