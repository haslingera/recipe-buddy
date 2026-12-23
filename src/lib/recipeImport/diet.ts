// What each ingredient contains that a diet or an allergy is about, and what could stand in for it, for the quiet hints
// on the recipe page (src/lib/diet/diet.ts). Asked with the nutrition (src/app/nutrition+api.ts), once per recipe and
// for every preference at once: whose question it was, or what they eat, is never sent. Server only, apart from the
// pure checks, which are tested.
import type { FoodContent, IngredientDiet } from '@/types/recipe';

import { foodContents } from '../diet/diet';

import { askModel, type Options } from './llm';

export type DietLine = { id: string; name: string };
/** What the app gets back for an ingredient; it adds the stamp itself. */
export type DietAnswer = { id: string } & Omit<IngredientDiet, 'stamp'>;

const maxInstead = 4;
const maxIngredients = 120;
/** Short: the nutrition asked for beside it waits for this answer. */
const dietTimeout = 15_000;

/** The ingredients to look at, or null if they aren't what the app sends. */
export function dietLines(value: unknown): DietLine[] | null {
  if (!Array.isArray(value) || value.length > maxIngredients) return null;
  const valid = value.every((item) => {
    const { id, name } = (item ?? {}) as Partial<DietLine>;
    return typeof id === 'string' && id.length > 0 && id.length <= 80 && typeof name === 'string' && name.length > 0 && name.length <= 300;
  });
  return valid ? (value as DietLine[]) : null;
}

const prompt = `You help a cooking app. For each ingredient of the RECIPE below, say what it contains that some people
don't eat, and what a good home cook would use instead in this dish.
Answer with one JSON object and nothing else, in exactly this shape:
{"ingredients": [{"id": string, "contains": [CONTENT], "maybe": [CONTENT], "instead": [{"en": string, "de": string, "contains": [CONTENT]}], "fine": boolean}]}
CONTENT is one of: ${foodContents.map((each) => `"${each}"`).join(', ')}
- One entry per ingredient, with its "id" as given. Go by what the ingredient is: "vegan butter", "oat milk" and
  "gluten-free pasta" don't contain what their usual kind does.
- "meat": meat, poultry, lard, meat stock, gelatine. "fish": fish, shellfish, fish sauce, anchovies. "dairy": milk,
  butter, cream, cheese, yoghurt. "eggs": eggs, mayonnaise. "animal": honey and other animal products that are none of
  the others. "gluten": wheat, spelt, rye, barley and what is made of them (flour, pasta, bread, couscous, soy sauce).
  "nuts": tree nuts and peanuts, not coconut or nutmeg. "soy": soya beans, tofu, soy sauce, miso.
- "contains": what the ingredient as it is usually sold surely contains.
- "maybe": only what clearly depends on the product or the kind, and often is in it: stock whose kind isn't named
  (meat), wine (animal), Parmesan (meat, for its rennet), fresh pasta (eggs), oats (gluten). Never for traces,
  and never what is in "contains" already. Mostly [].
- "instead": only where "contains" isn't []: up to ${maxInstead} things to use instead in THIS dish, the closest first, each with
  what it contains itself. Between them they should serve people with different needs: for butter in a cake
  margarine (nothing) and coconut oil (nothing); for flour a gluten-free flour mix; for cream in a soup oat cream
  (gluten) and coconut milk (nothing); for bacon smoked tofu (soy) and smoked paprika (nothing). Only what does the same job in
  this dish; [] when nothing really does (a salmon fillet in a salmon dish).
  "en" and "de" name it in one to three words as in a shopping list, without an amount or a brand: "oat milk",
  "Hafermilch"; English lower case, German nouns with a capital.
- "fine": true when the dish still works if it is simply left out (a garnish, chopped nuts on top), else false.
- Never say that something is safe.`;

const contentsOf = (value: unknown): FoodContent[] => (Array.isArray(value) ? foodContents.filter((each) => value.includes(each)) : []);
const nameOf = (value: unknown): string | null => {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return text && text.length <= 50 ? text : null;
};

/** The answers that fit what was asked, one per ingredient at most. */
export function dietAnswersFrom(answer: string, asked: DietLine[]): DietAnswer[] {
  let data: unknown;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return [];
  }
  const given = (data as { ingredients?: unknown } | null)?.ingredients;
  if (!Array.isArray(given)) return [];
  return asked.flatMap(({ id }) => {
    const item = given.find((entry) => (entry as { id?: unknown } | null)?.id === id) as Record<string, unknown> | undefined;
    // Without a list there is no answer, which is not the same as "contains nothing"
    if (!item || !Array.isArray(item.contains)) return [];
    const contains = contentsOf(item.contains);
    const maybe = contentsOf(item.maybe).filter((each) => !contains.includes(each));
    const instead = (contains.length && Array.isArray(item.instead) ? item.instead : []).slice(0, maxInstead).flatMap((each: unknown) => {
      const substitute = (each ?? {}) as Record<string, unknown>;
      const en = nameOf(substitute.en);
      const de = nameOf(substitute.de);
      // One that doesn't say what it contains could be the very thing to leave out
      return en && de && Array.isArray(substitute.contains) ? [{ en, de, contains: contentsOf(substitute.contains) }] : [];
    });
    return [{ id, contains, ...(maybe.length ? { maybe } : {}), ...(instead.length ? { instead } : {}), ...(contains.length && item.fine === true ? { fine: true } : {}) }];
  });
}

/** Asks the model. Throws if the service cannot be reached. */
export async function findDiet(title: string, lines: DietLine[], options: Options): Promise<DietAnswer[]> {
  const answer = await askModel([{ text: `${prompt}\n\nRECIPE:\n${JSON.stringify({ title, ingredients: lines })}` }], options, dietTimeout, 'minimal');
  return dietAnswersFrom(answer, lines);
}
