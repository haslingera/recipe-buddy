// Translating recipes into the app's other language, when the app needs them there (src/app/translate+api.ts). The
// app sends only what is missing: a recipe's search card (title, tags, ingredients) for lists and search, its
// description and steps once it is opened. Server only, apart from the pure checks, which are tested.
import type { TranslationAnswer, TranslationRequest } from '../translation';
import { askModel, type Options } from './llm';

/** Recipes per request, and characters of text in all of them, so one request stays one quick answer. */
export const maxRecipes = 20;
const maxChars = 40_000;

const languageNames = { de: 'German', en: 'English' } as const;
export type Target = keyof typeof languageNames;

function isText(value: unknown, max = 4000): value is string {
  return typeof value === 'string' && value.length <= max;
}

/** The request's target and recipes, or null if they aren't what the app sends. */
export function translationBody(body: unknown): { target: Target; recipes: TranslationRequest[] } | null {
  const { target, recipes } = (body ?? {}) as { target?: unknown; recipes?: unknown };
  if (target !== 'de' && target !== 'en') return null;
  if (!Array.isArray(recipes) || recipes.length === 0 || recipes.length > maxRecipes) return null;
  if (JSON.stringify(recipes).length > maxChars) return null;
  const valid = recipes.every((item) => {
    const { id, card, body: rest, known } = (item ?? {}) as Partial<TranslationRequest>;
    if (!isText(id, 80) || (!card && !rest)) return false;
    if (known !== undefined) {
      if (!known || typeof known !== 'object' || Array.isArray(known)) return false;
      if (!Object.entries(known).every(([text, translated]) => isText(text) && isText(translated))) return false;
    }
    if (card) {
      if (!isText(card.title, 300) || !Array.isArray(card.tags) || !card.tags.every((tag) => isText(tag, 60))) return false;
      if (!Array.isArray(card.ingredients) || card.ingredients.length > 120) return false;
      if (!card.ingredients.every((ingredient) => isText(ingredient?.id, 80) && isText(ingredient.name, 300) && isText(ingredient.unit, 40))) return false;
    }
    if (rest) {
      if (rest.description !== null && !isText(rest.description)) return false;
      if (!Array.isArray(rest.steps) || rest.steps.length > 80 || !rest.steps.every((step) => isText(step))) return false;
    }
    return true;
  });
  return valid ? { target, recipes: recipes as TranslationRequest[] } : null;
}

function prompt(target: Target): string {
  const language = languageNames[target];
  return `You translate recipes into ${language} for a cooking app. For each recipe below, say which language it is
written in, and write the parts given in ${language} the way a good ${language} cookbook author would have written
them in the first place: idiomatic recipe language, never a word-for-word translation.
Answer with one JSON object and nothing else, in exactly this shape:
{"recipes": [{"id": string, "language": string, "card"?: {"title": string, "tags": string[], "ingredients": [{"id": string, "name": string, "unit": string, "group": string | null}]}, "body"?: {"description": string | null, "steps": string[]}}]}
How it should read:
- Use the phrasing, verbs and terms cooks in ${language} actually use, not the source's sentence structure. Rebuild a
  sentence freely (split, join, reorder its parts) as long as its meaning, every amount, time, temperature, sign of
  doneness and the order of the steps stay. Steps stay short, direct instructions.
${target === 'de' ? `- German recipe style: instructions in the infinitive, as German cookbooks write them ("Die Zwiebeln schälen und fein
  würfeln.", "Im vorgeheizten Ofen bei 180 °C 25 Minuten backen."), the usual kitchen words ("anbraten", "andünsten",
  "unterheben", "abschmecken", "glatt rühren", "zugedeckt", "Ober-/Unterhitze", "Umluft") and German names for
  ingredients as German shops sell them ("Schlagsahne", "Speisestärke", "Frühlingszwiebeln", "Schmand").` : `- English recipe style: short imperatives as English cookbooks write them ("Finely chop the onions.", "Bake in the
  preheated oven at 180°C for 25 minutes until golden."), the usual kitchen words ("sauté", "fold in", "season to
  taste", "until smooth", "covered") and the names shops use for ingredients ("heavy cream", "cornstarch",
  "all-purpose flour", "scallions").`}
- A dish known under its own name keeps it ("Spätzle", "Kaiserschmarrn", "Shakshuka", "Pad Thai"); one with a usual
  name in ${language} gets that; otherwise give the dish a title as a ${language} cookbook would name it, not a literal
  rendering of every word.
- One entry per recipe, with its "id" as given.
- "language" is the language the recipe is written in, as a two-letter code ("de", "en", "it", …).
- If a recipe is already written in ${language}, give only "id" and "language".
- Otherwise give "card" if the recipe has one, and "body" if it has one, in ${language}:
  - "card": the title, every tag (lower case), and every ingredient with its "id" as given: its name, its unit (only
    a unit that is given; keep "" as ""), and its group title (null as null). Keep the order.
  - "body": the description (null as null) and every step, one entry per step in the same order, nothing added or left out.
- "known", where given, holds texts of the recipe whose translation is settled already (text as written → its
  translation): use exactly that translation for each of them, and translate the other texts so they fit it in
  wording and terms. These are what the person wrote before; never improve them.
- Keep every amount, size, unit, time, temperature and number exactly as written, and never convert one ("(28 oz)" stays
  "(28 oz)", never "(800 g)"). Write in normal casing.
- Ingredient names as they would be written inside a sentence, not as a heading: in English in lower case ("olive oil",
  "flat-leaf parsley") but for proper names ("Dijon mustard"); in German nouns with a capital and everything else not
  ("kleine gelbe Zwiebeln", "glatte Petersilie").`;
}

function trimmed(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** The answers that fit what was asked: a card with every ingredient, a body with every step. Never trusts its shape. */
export function answersFrom(answer: string, asked: TranslationRequest[]): TranslationAnswer[] {
  let data: unknown;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return [];
  }
  const given = (data as { recipes?: unknown } | null)?.recipes;
  if (!Array.isArray(given)) return [];
  return asked.flatMap((request) => {
    const item = given.find((entry) => (entry as { id?: unknown } | null)?.id === request.id) as Record<string, unknown> | undefined;
    if (!item) return [];
    const language = trimmed(item.language)?.toLowerCase().slice(0, 2) ?? null;
    const result: TranslationAnswer = { id: request.id, language };
    const card = item.card as Record<string, unknown> | undefined;
    if (request.card && card && trimmed(card.title) && Array.isArray(card.ingredients)) {
      const translated = card.ingredients as { id?: unknown; name?: unknown; unit?: unknown; group?: unknown }[];
      const ingredients: NonNullable<TranslationAnswer['card']>['ingredients'] = {};
      for (const ingredient of request.card.ingredients) {
        const match = translated.find((entry) => entry?.id === ingredient.id);
        const name = trimmed(match?.name);
        if (!name) continue;
        const unit = ingredient.unit ? trimmed(match?.unit) : null;
        const group = ingredient.group ? trimmed(match?.group) : null;
        ingredients[ingredient.id] = { name, ...(unit ? { unit } : {}), ...(group ? { group } : {}) };
      }
      if (Object.keys(ingredients).length === request.card.ingredients.length) {
        const tags = Array.isArray(card.tags) ? card.tags.flatMap((tag) => (trimmed(tag) ? [trimmed(tag)!.toLowerCase()] : [])) : [];
        result.card = { title: trimmed(card.title)!, tags: tags.length === request.card.tags.length ? tags : request.card.tags, ingredients };
      }
    }
    const body = item.body as Record<string, unknown> | undefined;
    if (request.body && body && Array.isArray(body.steps)) {
      const steps = body.steps.map(trimmed);
      if (steps.length === request.body.steps.length && steps.every(Boolean)) {
        result.body = { description: request.body.description ? trimmed(body.description) : null, steps: steps as string[] };
      }
    }
    return [result];
  });
}

/** Asks the model for the translations. Throws if the service cannot be reached. */
export async function translateRecipes(target: Target, recipes: TranslationRequest[], options: Options): Promise<TranslationAnswer[]> {
  const answer = await askModel([{ text: `${prompt(target)}\n\nRECIPES:\n${JSON.stringify(recipes)}` }], options, 40_000);
  return answersFrom(answer, recipes);
}
