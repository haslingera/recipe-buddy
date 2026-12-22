// Suggesting how to tidy up a collection's tags (src/app/tag-suggestions+api.ts): the model reads every recipe's title, tags
// and ingredient names and says which tags to take off, join or add. The app asks the person about each
// (src/lib/tagTidy.ts), so nothing here changes a recipe. Server only, apart from the pure checks, which are tested.
import { cleanTag } from '../tags';
import { maxTagLength, maxTidyIngredients, maxTidyRecipes, minForNewTag, type TidyAnswer, type TidyRecipe } from '../tagTidy';
import type { AppLanguage } from '../translation';
import { askModel, type Options } from './llm';

// Room for all that the app's own limits allow (`tidyRecipe`)
const maxChars = 1_600_000;
const maxDeclined = 300;

const languageNames = { de: 'German', en: 'English' } as const;

export type TidyBody = { language: AppLanguage; recipes: TidyRecipe[]; keep: string[] };

function texts(value: unknown, count: number, length: number): value is string[] {
  return Array.isArray(value) && value.length <= count && value.every((item) => typeof item === 'string' && item.length <= length);
}

/** The request's language, recipes and the tags to keep, or null if they aren't what the app sends. */
export function tidyBody(body: unknown): TidyBody | null {
  const { language, recipes, keep = [] } = (body ?? {}) as { language?: unknown; recipes?: unknown; keep?: unknown };
  if (language !== 'de' && language !== 'en') return null;
  if (!Array.isArray(recipes) || recipes.length === 0 || recipes.length > maxTidyRecipes) return null;
  if (!texts(keep, maxDeclined, maxTagLength)) return null;
  const valid = recipes.every((item) => {
    const { title, tags, ingredients } = (item ?? {}) as Partial<TidyRecipe>;
    return typeof title === 'string' && title.length <= 200 && texts(tags, 30, maxTagLength) && texts(ingredients, maxTidyIngredients, 80);
  });
  if (!valid || JSON.stringify(recipes).length > maxChars) return null;
  return { language, recipes: recipes as TidyRecipe[], keep };
}

function prompt({ language, recipes, keep }: TidyBody): string {
  const name = languageNames[language];
  const other = languageNames[language === 'de' ? 'en' : 'de'];
  const counts = new Map<string, number>();
  for (const recipe of recipes) for (const tag of new Set(recipe.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const tags = [...counts].sort((a, b) => b[1] - a[1]).map(([tag, count]) => `${JSON.stringify(tag)} (${count})`);
  return `You tidy up the tags in a person's own recipe collection of ${recipes.length} recipes. They filter by a tag to
find something to cook, so a good tag picks out a small, clear group of dishes. You only suggest; the person is asked
about each suggestion. Suggest only what is clearly right, and nothing at all if the tags are fine.
Answer with one JSON object and nothing else, in exactly this shape:
{"remove": [{"tag": string, "why": string}], "merge": [{"from": string, "to": string}], "add": [{"tag": string, "other": string, "why": string, "recipes": number[]}]}
- "remove": tags that don't help to find anything, because they fit almost any dish or say nothing about it: meals of the
  day that fit most dishes ("dinner", "lunch", "main course"), "easy", "delicious", "recipe", "food", a website's name.
  Never a tag that says what a dish is, what is in it, where it comes from, how it is made, what diet it fits, or an
  occasion or person the person cooks for ("for guests", "christmas", "grandma"), even if only one recipe has it.
  "why" is one short, plain, friendly sentence that says why it doesn't help, without counting recipes.
- "merge": two tags that mean the same thing (another spelling, singular and plural, a short form, the same word in
  another language). "from" goes, "to" stays: the clearer one, usually the more used. Never a narrower into a wider one
  ("spaghetti" into "pasta", "vegan" into "vegetarian").
- "add": a tag that belongs on recipes which lack it. First of all tags the collection already uses. A new tag only if
  at least ${minForNewTag} recipes share it, it is not just another word for a tag there is, and it would really help to
  find them; at most 3 new ones. Never one of the kind under "remove".
  "recipes" are the numbers of ALL recipes that lack it and clearly fit, judged by title and ingredients. Be strict with
  diets: "vegetarian" only without any meat, fish, gelatine or stock made of them; "vegan" also without egg, dairy and
  honey. Leave a recipe out when in doubt, or when its ingredients aren't given and the title doesn't settle it.
  "why" is one short, plain sentence on what these recipes have in common. "other" is the same tag in ${other}.
- Tags are lower case, short, and in ${name}. "why" is in ${name}${language === 'de' ? ', addressing the person with "du"' : ''}.
- Name a tag exactly as it is written below. A tag is in at most one of "remove" and "merge".
${keep.length ? `- The person wants to keep these, so never remove them: ${keep.map((tag) => JSON.stringify(tag)).join(', ')}.\n` : ''}
TAGS, with how many recipes have each:
${tags.join(', ') || '(none)'}

RECIPES, one per line: number, title, tags, ingredients:
${recipes.map((recipe, index) => JSON.stringify([index + 1, recipe.title, recipe.tags, recipe.ingredients.join('; ')])).join('\n')}`;
}

function sentence(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 240) : '';
}

function objects(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null) : [];
}

function tagOf(value: unknown): string {
  const tag = typeof value === 'string' ? cleanTag(value) : '';
  // A comma would be two tags in the form
  return tag.length <= maxTagLength && !tag.includes(',') ? tag : '';
}

/** The suggestions that fit the recipes: tags that are there, recipes that lack the tag. Null if it isn't an answer. */
export function tidyAnswers(answer: string, recipes: TidyRecipe[]): TidyAnswer[] | null {
  let data: unknown;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const { remove, merge, add } = data as Record<string, unknown>;
  // The tags there are, as they are written on the recipes
  const used = new Map(recipes.flatMap((recipe) => recipe.tags.map((tag) => [cleanTag(tag), tag] as const)));
  // Tags that go, so nothing is asked twice about one and nothing is added that was just taken off
  const going = new Set<string>();
  const result: TidyAnswer[] = [];
  for (const item of objects(remove)) {
    const tag = used.get(tagOf(item.tag));
    if (!tag || going.has(tag)) continue;
    going.add(tag);
    result.push({ kind: 'remove', tag, why: sentence(item.why) });
  }
  const staying = new Set<string>();
  for (const item of objects(merge)) {
    const from = used.get(tagOf(item.from));
    const to = used.get(tagOf(item.to));
    if (!from || !to || from === to || going.has(from) || going.has(to) || staying.has(from)) continue;
    going.add(from);
    staying.add(to);
    result.push({ kind: 'merge', from, to });
  }
  const added = new Set<string>();
  for (const item of objects(add)) {
    const named = tagOf(item.tag);
    const tag = used.get(named) ?? named;
    if (!tag || going.has(tag) || added.has(tag)) continue;
    const numbers = Array.isArray(item.recipes) ? item.recipes : [];
    const places = [...new Set(numbers.map((number) => Number(number) - 1))].filter((place) => recipes[place] && !recipes[place].tags.includes(tag));
    if (places.length < (used.has(named) ? 1 : minForNewTag)) continue;
    added.add(tag);
    result.push({ kind: 'add', tag, other: tagOf(item.other) || tag, why: sentence(item.why), recipes: places });
  }
  return result;
}

/** Asks the model for its suggestions. Throws if the service cannot be reached or its answer is no use. */
export async function suggestTidying(body: TidyBody, options: Options): Promise<TidyAnswer[]> {
  const answers = tidyAnswers(await askModel([{ text: prompt(body) }], options, 60_000), body.recipes);
  if (!answers) throw new Error('The answer is not JSON');
  return answers;
}
