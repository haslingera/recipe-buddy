// Explaining an ingredient and finding substitutes for it (src/app/substitutes+api.ts). Server only, apart from the
// pure checks, which are tested.
import { wordsAt, type StepChange, type Substitute, type SubstituteAnswer, type SubstituteRequest } from '../substitutes';

import { askModel, type Options } from './llm';

export const maxSubstitutes = 5;

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;
const areTexts = (value: unknown, count: number, max: number): value is string[] => Array.isArray(value) && value.length <= count && value.every((item) => isText(item, max));

/** The request, or null if it isn't what the app sends. */
export function substitutesBody(body: unknown): SubstituteRequest | null {
  const { language, country, title, servings, ingredients, steps, index } = (body ?? {}) as Record<string, unknown>;
  if (language !== 'de' && language !== 'en') return null;
  if (country !== null && !(typeof country === 'string' && /^[A-Z]{2}$/.test(country))) return null;
  if (!isText(title, 300) || !areTexts(ingredients, 120, 300) || !areTexts(steps, 80, 4000)) return null;
  if (servings !== null && !(typeof servings === 'number' && servings > 0 && servings < 1000)) return null;
  if (typeof index !== 'number' || !Number.isInteger(index) || !ingredients[index]?.trim()) return null;
  return { language, country, title, servings, ingredients, steps, index };
}

function prompt({ language, country, title, servings, ingredients, steps, index }: SubstituteRequest): string {
  const tongue = language === 'de' ? 'German (address the cook with "du")' : 'English';
  const where = country
    ? `The cook is in the country with the ISO code ${country}. Every substitute is something ordinary supermarkets there
  sell, under the name it has there, also when that differs from other countries speaking the language: in Austria
  "Schlagobers", "Sauerrahm", "Topfen", in Germany "Sahne", "saure Sahne", "Quark"; in the UK "double cream", "stock",
  in the US "heavy cream", "broth". Never something hard to find there.`
    : 'Suggest only what ordinary supermarkets sell almost everywhere, under its most common name.';
  return `You are a friend who cooks well and helps someone cooking the RECIPE below. They ask about one ingredient:
"${ingredients[index]}". Explain what it does in this dish, and what they can use instead.
Write in ${tongue}, spelled as in their country: plain, warm, short sentences. ${where}

Answer with one JSON object and nothing else, in exactly this shape:
{"does": string, "place": string | null,
 "substitutes": [{"lines": [string], "water": string | null, "note": string, "changes": [CHANGE]}],
 "without": {"needed": boolean, "note": string, "changes": [CHANGE]}}
CHANGE is {"step": number, "words": string | null, "use": string | null, "advice": string | null}

- "does": exactly two short sentences, 30 words at most together. First what the ingredient does in THIS dish (taste,
  texture, binding, browning ...), its one to three key words between ** ("It makes the sauce **creamy** and **a
  little sweet**."). Then what the dish is like without it ("Without it, ...").
- "place": ${country ? `the country's name as it reads after "${language === 'de' ? 'Geschäfte in' : 'shops in'}" ("${language === 'de' ? 'Österreich", "der Schweiz", "den USA' : 'the UK", "the US", "Austria'}")` : 'null'}.
- "substitutes": what an experienced home cook would really use in this dish, the closest first, up to ${maxSubstitutes}. Most
  everyday ingredients have three to five: think of the same thing in another form (fresh, dried, tinned, powder), its
  closest relatives, something from the fridge, something from the cupboard, a plant-based or a dairy one. For
  crème fraîche in a soup that would be sour cream, cream with a little lemon juice, cream cheese with milk, plain
  yoghurt and oat cream. Each has a different main ingredient, named once. Give fewer only where there really are fewer, and never a stopgap most cooks would find
  strange (mayonnaise in a sweet dish). Never the ingredient itself in another amount, nor a
  part of it (yolks for eggs).
  - "lines": what to take, one or two ingredient lines, each an amount, a unit and a name ("250 ml double cream",
    "2 cans chickpeas"), for the recipe's ${servings ?? 'own'} servings, together replacing the whole amount. In the same kind of units as
    the recipe (cups stay cups, grams stay grams). Get the balance right: something much richer, saltier or thicker than
    the ingredient is thinned with a second line or water ("250 ml double cream" and "150 ml stock" for 400 ml coconut
    milk), and one that is stronger is less. ${language === 'de' ? 'German nouns are written with a capital ("50 g Sultaninen", "50 g getrocknete Marillen").' : 'A name is lower case but for proper names ("Greek yoghurt").'}
  - "water": water it has to be mixed with ("300 ml hot water"), else null. Water never goes in "lines".
  - "note": one or two very short sentences, 14 words at most, on how it compares, using the key words of "does"
    ("Creamy and mild, but not sweet. A pinch of sugar helps."), without **. No amounts of the substitute.
  - "changes": see below.
- "without": when they have none of these and can't go shopping. It never names an ingredient that isn't in the recipe,
  other than water, salt and sugar. If the dish works without it, or with only water, salt, sugar and what is in
  the recipe already, "needed" is false and "note" says how, 30 words at most ("Use {350 ml} water and mash a third of the
  beans into it: that makes it creamy."), or that it can simply be left out. If the dish is nothing without it,
  "needed" is true, "note" says so kindly and that another day is better, and "changes" is [].
- "changes": what is different in the recipe's steps, only where something is.
  - "step": the step's number.
  - "words": the words in that step that name the ingredient, copied exactly as they stand there, without an article
    or anything else before or after; null if it isn't named there.
  - "use": what stands in their place so the sentence still reads right, in the same case, only the names without articles, amounts or
    water ("cream and stock"); for "without" null unless
    something from the kitchen takes its place.
  - "advice": one short sentence, only if it is handled differently from the ingredient ("Stir in the cream for the
    last five minutes."). It belongs to a step where it can still be followed: never tell the cook to have done something
    differently in an earlier step. null if there is nothing to do differently.
  - For "without" the "advice" says in full what to do there; the cook reads only the step. If it is simply left out, only
    "words" is given, "use" and "advice" are null. Never tell the cook to skip a step.
- Every amount inside a "note" or an "advice" that depends on how many are eating is written in braces with its unit: {350 ml},
  {2 tbsp}. Times and temperatures never are.
- Never say that something is safe for an allergy or a diet.

RECIPE:
${JSON.stringify({ title, servings, ingredients, steps: steps.map((text, at) => ({ step: at + 1, text })) })}`;
}

const line = (value: unknown, max: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/\s+/g, ' ').trim();
  return text && text.length <= max ? text : undefined;
};
const objects = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter((item) => typeof item === 'object' && item !== null) : []);

/** The changes that fit the recipe: a step that is there, words that stand in it. */
function changesFrom(value: unknown, steps: string[]): StepChange[] {
  return objects(value).flatMap((item) => {
    const step = Number(item.step) - 1;
    if (steps[step] === undefined) return [];
    const words = line(String(item.words ?? '').replace(/^[\s,.;:]+|[\s,.;:]+$/g, ''), 120);
    const found = words && wordsAt(steps[step], words) >= 0 ? words : undefined;
    const use = found ? line(plain(String(item.use ?? '')).replace(/\{[^{}]*\}\s*/g, ''), 120) : undefined;
    const advice = plain(line(item.advice, 300) ?? '');
    return found || advice ? [{ step, ...(found ? { words: found } : {}), ...(use ? { use } : {}), ...(advice ? { advice } : {}) }] : [];
  });
}

const plain = (text: string) => text.replace(/\*\*/g, '');
/** A line without its amount and unit, roughly. */
const withoutAmount = (text: string) =>
  text.replace(/^[\d\s.,/½¼¾⅓⅔⅛–-]+(?:(?:g|kg|ml|cl|dl|l|oz|lb|cups?|tbsp|tsp|cans?|tins?|cloves?|el|tl|dosen?|zehen?|becher|pck)\.?\s+)?/i, '');
/** Enough to see that two substitutes are the same thing. */
const nameOf = (text: string) => withoutAmount(text).toLowerCase();
/** Whole eggs, not their yolks, whites or egg noodles. */
const isEgg = (text: string) => /(^|\s)(eggs?|ei|eier)([\s,(]|$)/i.test(text) && !/yolk|white|noodle/i.test(text);
const eggPart = /(^|\s)(eggs?|ei|eier|eigelbe?|eiweiße?|dotter|eidotter|eiklar|(egg )?(yolks?|whites?))([\s,(]|$)/i;
/** "6 tbsp warm water", which everyone has. */
const isWater = (text: string) => /(^|\s)(water|wasser)$/i.test(text);

/**
 * The changes with the ingredient's words in them, also where the model left them out: the words another choice
 * crosses out, or the ingredient's own name where it stands in a step.
 */
function withWords(changes: StepChange[], named: { step: number; words: string }[], use?: string): StepChange[] {
  if (!named.length || changes.some((change) => change.words)) return changes;
  const missing = named.map(({ step, words }) => ({ step, words, ...(use ? { use } : {}) }));
  return [...missing, ...changes].sort((a, b) => a.step - b.step);
}

/** What to do instead has to stand in the step: a way around with an amount in it that came without its advice gets it. */
function advised(changes: StepChange[], note: string): StepChange[] {
  if (!changes.length || !note.includes('{') || changes.some((change) => change.advice)) return changes;
  return changes.map((change, index) => (index === 0 ? { ...change, advice: note } : change));
}

/** The answer as the app uses it, or null if it isn't one. */
export function substitutesFrom(answer: string, { steps, ingredients, index, language }: Pick<SubstituteRequest, 'steps' | 'ingredients' | 'index' | 'language'>): SubstituteAnswer | null {
  let data: Record<string, unknown> | null;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  const does = line(data?.does, 500);
  const none = data?.without as Record<string, unknown> | null | undefined;
  const without = line(none?.note, 400);
  if (!data || !does || !none || !without) return null;
  const seen = new Set<string>();
  const substitutes = objects(data.substitutes).flatMap((item): Substitute[] => {
    const given = Array.isArray(item.lines) ? item.lines.map((each) => line(each, 160)).filter((each) => each !== undefined) : [];
    const lines = given.filter((each) => !isWater(each));
    const note = plain(line(item.note, 300) ?? '');
    const key = nameOf(lines[0] ?? '');
    if (!lines.length || lines.length > 3 || !note || seen.has(key)) return [];
    // The model likes to offer a missing egg's yolk and white
    if (isEgg(ingredients[index]) && lines.some((each) => eggPart.test(each))) return [];
    seen.add(key);
    const water = line(item.water, 80) ?? given.find(isWater);
    return [{ lines, ...(water ? { water } : {}), note, changes: changesFrom(item.changes, steps) }];
  });
  const place = line(data.place, 40);
  const crossed = [...substitutes, { changes: changesFrom(none.changes, steps) }]
    .map(({ changes }) => changes.flatMap(({ step, words }) => (words ? [{ step, words }] : [])))
    .find((words) => words.length);
  const own = nameOf(ingredients[index]).split(',')[0].replace(/\([^)]*\)/g, '').trim();
  const named = crossed ?? steps.flatMap((text, step) => (own && wordsAt(text, own) >= 0 ? [{ step, words: own }] : []));
  // The names as the lines write them ("double cream and stock")
  const instead = (lines: string[]) => lines.map((each) => withoutAmount(each).split(',')[0]).join(language === 'de' ? ' und ' : ' and ');
  const needed = none.needed === true;
  return {
    does,
    ...(place ? { place } : {}),
    substitutes: substitutes.slice(0, maxSubstitutes).map((each) => ({ ...each, changes: withWords(each.changes, named, instead(each.lines)) })),
    without: { needed, note: plain(without), changes: needed ? [] : advised(withWords(changesFrom(none.changes, steps), named), plain(without)) },
  };
}

/** Asks the model. Throws if the service cannot be reached or its answer is no use. */
export async function findSubstitutes(request: SubstituteRequest, options: Options): Promise<SubstituteAnswer> {
  const answer = substitutesFrom(await askModel([{ text: prompt(request) }], options, 30_000), request);
  if (!answer) throw new Error('The answer is not what was asked for');
  // Only said for a country the request gave
  if (!request.country) delete answer.place;
  return answer;
}
