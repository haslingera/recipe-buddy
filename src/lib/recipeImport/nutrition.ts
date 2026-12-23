// Working out a recipe's nutrition (src/app/nutrition+api.ts): the model says what each ingredient line weighs and
// which of our common foods it is, and how the sentence names it; the numbers come from the food table (`foods.ts`),
// never from the model. Server only, apart from the pure checks, which are tested.
import { foods } from '../nutrition/foods';
import type { NutritionValues } from '@/types/recipe';

import { dietLines, type DietLine } from './diet';
import { askModel, type Options } from './llm';

/** Ingredient lines per request. */
export const maxLines = 120;

/** One line to work out, as the app sends it. `grams` where the line says its weight exactly (g, kg). */
export type NutritionLine = { id: string; line: string; grams?: number };

/** What the app gets back for a line: its values (null when it can't be weighed) and its name for the sentence. */
export type NutritionLineAnswer = { id: string; values: NutritionValues | null; name?: { de?: string; en?: string } };

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

/** The request's title, lines and ingredients to look at for the diet hints, or null if they aren't what the app sends. */
export function nutritionBody(body: unknown): { title: string; lines: NutritionLine[]; diet: DietLine[] } | null {
  const { title, lines, diet: dietAsked = [] } = (body ?? {}) as { title?: unknown; lines?: unknown; diet?: unknown };
  if (typeof title !== 'string' || title.length > 300) return null;
  const diet = dietLines(dietAsked);
  if (!diet || !Array.isArray(lines) || lines.length > maxLines || !(lines.length || diet.length)) return null;
  const valid = lines.every((item) => {
    const { id, line, grams } = (item ?? {}) as Partial<NutritionLine>;
    return isText(id, 80) && isText(line, 300) && (grams === undefined || (typeof grams === 'number' && grams >= 0 && grams < 100_000));
  });
  return valid ? { title, lines: lines as NutritionLine[], diet } : null;
}

function prompt(): string {
  return `You help a cooking app estimate a recipe's nutrition. For each ingredient line below, say how much it weighs in
grams as it goes into the dish, which of the FOODS it is, and how a sentence names it.
Answer with one JSON object and nothing else, in exactly this shape:
{"ingredients": [{"id": string, "grams": number | null, "food": string | null, "en": string, "de": string}]}
- One entry per line, with its "id" as given.
- "grams": the weight of the whole line as written, as a cook would weigh it: a medium onion about 150, a clove of
  garlic about 3, an egg about 50 without its shell, a tablespoon of oil about 13.5, a cup of flour about 125, a can of
  tomatoes as its label says (400 where it doesn't). A range ("1-2 tbsp") counts its middle. A line given in g or kg
  is exactly that. Where "grams" is given with a line, use it.
- Seasoning to taste, a pinch, water, ice, a bay leaf and the like: their usual small weight (salt to taste about 2).
- null only for a line that matters but can't be weighed from the recipe: oil for deep-frying, a sauce "to serve"
  without an amount. Also give null for "food" then.
- "food": exactly one name from FOODS that is this ingredient or the closest to it in nutrition (fresh herbs of any
  kind are the herb named, or "parsley"; a cut of meat the nearest listed one). null if nothing in FOODS comes close.
- "en" and "de": the ingredient as it reads after "from" in English and after "in" in German, short, without amount
  or preparation, with the article: "the eggs", "the feta", "the olive oil", "the pasta"; German in the dative: "den
  Eiern", "dem Feta", "dem Olivenöl", "den Nudeln", "der Sahne". Lower case but for German nouns and proper names.

FOODS: ${Object.keys(foods).join(', ')}`;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** The values of `grams` of a food in the table, or null if the table doesn't have it. */
export function valuesOf(food: string, grams: number): NutritionValues | null {
  // Its own keys only: a name like "constructor" is no food
  if (!Object.hasOwn(foods, food)) return null;
  const entry = foods[food];
  const share = grams / 100;
  return { kcal: round(entry[0] * share), protein: round(entry[1] * share), carbs: round(entry[2] * share), fat: round(entry[3] * share) };
}

function name(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() && value.length <= 80 ? value.trim() : undefined;
}

/** The answers that fit what was asked: one per line asked, its weight taken exactly where the app knew it. */
export function answersFrom(answer: string, asked: NutritionLine[]): NutritionLineAnswer[] {
  let data: unknown;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return [];
  }
  const given = (data as { ingredients?: unknown } | null)?.ingredients;
  if (!Array.isArray(given)) return [];
  return asked.flatMap((line) => {
    const item = given.find((entry) => (entry as { id?: unknown } | null)?.id === line.id) as Record<string, unknown> | undefined;
    if (!item) return [];
    const grams = line.grams ?? (typeof item.grams === 'number' && item.grams >= 0 ? item.grams : null);
    const food = typeof item.food === 'string' ? item.food.trim().toLowerCase() : null;
    const values = grams !== null && food ? valuesOf(food, grams) : null;
    const en = name(item.en);
    const de = name(item.de);
    return [{ id: line.id, values, ...(en || de ? { name: { ...(en ? { en } : {}), ...(de ? { de } : {}) } } : {}) }];
  });
}

/** Asks the model for the lines' weights and foods. Throws if the service cannot be reached. */
export async function estimateNutrition(title: string, lines: NutritionLine[], options: Options): Promise<NutritionLineAnswer[]> {
  const recipe = { title, ingredients: lines.map(({ id, line, grams }) => ({ id, line, ...(grams !== undefined ? { grams } : {}) })) };
  const answer = await askModel([{ text: `${prompt()}\n\nRECIPE:\n${JSON.stringify(recipe)}` }], options, 30_000, 'minimal');
  return answersFrom(answer, lines);
}
