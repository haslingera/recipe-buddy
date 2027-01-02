// The language model's part of every import: it reads a page's text or a post's caption, or tidies and completes a
// page's own recipe data, and writes the search card in the other languages. Server only.
import { unshout, type FilledIn, type ImportedDraft } from './jsonLd';

export type Options = {
  apiKey: string;
  /** The model's name, as the provider's API lists it */
  model: string;
};

const intro = {
  page: 'You read the text of a web page and copy out the recipe on it.',
  // A post's video shows the recipe, which the model can't see, so only what is written counts
  post: `You read the caption of a social media post with a cooking video and copy out the recipe written in it. Leave
out hashtags, mentions and calls to follow, like or comment. The title is the dish's name, not the post's first line.
A caption often names only some of the ingredients and no steps: copy out what it has.`,
  // A recipe's text the person pasted or shared from another app (a note, a message, an email)
  pasted: `You read a recipe's text that a person pasted or shared from another app (a note, a message, an email) and copy
out the recipe in it. Leave out greetings and chat around it. The text may hold only part of a recipe: copy out what is
there.`,
  // The page's own recipe data (schema.org), already read: only tidied and completed
  data: `You get a recipe as the web page's own recipe data gives it, as JSON. It is usually right: keep it as it is
wherever it is fine, word for word, and only tidy and complete it by the rules below.`,
};

export type Source = keyof typeof intro;

/** The rules every import shares: what to copy, how to tidy it, what may be filled in, and the answer's shape. */
export const answerShape = `Answer with one JSON object and nothing else, in exactly this shape:
{"found": boolean, "language": string, "title": string, "description": string | null, "servings": number | null, "prepTime": number | null, "cookTime": number | null, "totalTime": number | null, "ingredients": string[], "ingredientGroups": (string | null)[], "steps": string[], "stepIngredients": number[][], "tags": string[], "filled": {"title": boolean, "description": boolean, "servings": boolean, "prepTime": boolean, "cookTime": boolean, "ingredients": number[], "amounts": [{"ingredient": number, "was": string}]}, "cards": {"de"?: {"title": string, "tags": string[], "ingredients": string[], "groups": (string | null)[]}, "en"?: {...the same}}}
- "found" is false only if there is no recipe at all: no ingredients and no preparation steps.
- "language" is the language the recipe is written in, as a two-letter code ("de", "en", "it", …).
- Keep the recipe's language. Do not translate it (only "cards" is in other languages).
- Write everything in the normal capitalization of its language, never in capital letters only, even where the page
  prints it that way: "SPAGHETTI CARBONARA" is "Spaghetti carbonara", "APFELKUCHEN VOM BLECH" is "Apfelkuchen vom Blech".
- Ingredient names are written as they would be inside a sentence, not as a heading, even where the page starts each
  line with a capital: in English in lower case ("2 tbsp olive oil", "flat-leaf parsley", "salt") but for proper names
  ("Dijon mustard", "Parmesan"); in German nouns with a capital and everything else not ("4 kleine gelbe Zwiebeln",
  "glatte Petersilie", "Salz"). The app gives a line without an amount its capital itself.
- "ingredients": one entry per ingredient, as one line like "2 tbsp olive oil". Two ingredients in one line become two
  entries ("salt and pepper" is "salt" and "pepper"; "2 eggs and 1 yolk" is "2 eggs" and "1 egg yolk").
- "ingredientGroups": one entry per ingredient, in the same order: the title of the group the recipe lists it under
  ("Für den Teig", "For the dressing"), without a colon, or null when the recipe doesn't group its ingredients. A group's
  title is never an ingredient of its own.
- "steps": one entry per preparation step, without numbering. Leave out what is not a step of the recipe: stories,
  advertising, tips about the website, "jump to recipe", serving suggestions that are only a sales pitch. Where the
  source already divides the preparation into steps, keep its division: never split one of its steps, however many
  sentences it has, and never join two. Only a preparation written as one block of text is divided, into steps of a few
  sentences that belong together, never one step per sentence. Keep every word that matters.
- "stepIngredients": one entry per step, in the same order: the numbers of the ingredients that step uses, counting the
  entries of "ingredients" from 1, or [] for a step that uses none. Count an ingredient the step means without naming
  it exactly too ("the oil" for olive oil, "the vegetables" for the carrots and leeks). If an ingredient is listed
  twice (sugar for the dough and for the glaze), give the entry the step means.
- "prepTime", "cookTime" and "totalTime" are minutes. "prepTime" is the work before and besides the cooking:
  Vorbereitung, Vorbereitungszeit, Arbeitszeit, active or hands-on time. "cookTime" is the time on the stove or in the
  oven: Kochzeit, Garzeit, Backzeit, Backen, cook or bake time. "totalTime" is the time for the whole dish: Gesamtzeit,
  total time. German "Zubereitung" or "Zubereitungszeit" is the work besides the cooking ("prepTime") only next to a
  cooking or baking time; given on its own it is "totalTime".
- "description" is one or two short sentences that say what the dish is. Keep the source's own when it does that;
  shorten a longer one to its point, and replace one that doesn't describe this dish.
- "tags": up to 3 short tags in the recipe's language, lower case, that say what kind of dish it is ("vegetarian",
  "dessert", "pasta"). Prefer these, when they fit: KNOWN_TAGS. Never one that fits almost any dish and so helps to find
  none ("dinner", "lunch", "main course", "easy", "abendessen", "hauptgericht", "einfach"), unless it is among those.
- Filling in: never invent a recipe. Only where the source leaves something out that follows from what it does say, fill
  it in and say so in "filled" (true, or the numbers of the ingredients):
  - "description" when there is none (true in "filled"; a shortened or replaced one is not filled in).
  - "prepTime" and "cookTime" when not given: estimate them from the steps ("bake for 40 minutes"), and only if the
    steps are there. Never when "totalTime" is given.
  - "servings" when not given: estimate from the amounts, and only if there are amounts.
  - "title" when there is none: the name of the dish the recipe makes.
  - an ingredient a step uses that the list leaves out: add it to "ingredients" (with the amount the step gives, if
    any) and give its number in "filled.ingredients".
  - an ingredient without an amount whose amount a step gives ("add 150 ml of the water"): put it in the line, and in
    "filled.amounts" give the ingredient's number and the line as the source wrote it in "was".
  Never write steps the source doesn't have, never add an ingredient no step names, and never guess an amount no step
  gives. Leave a field null or empty rather than guess beyond these rules. Everything else in "filled" is false or [].
- "cards": the title, the tags and every ingredient line (in the same order, one per entry of "ingredients"), with the
  group titles ("groups", one per ingredient, null where "ingredientGroups" is null), translated into German ("de")
  and English ("en"), leaving out the one that is the recipe's own language. Write them as a cookbook in that language
  would, never word for word: the names shops there use for each ingredient, a dish known under its own name keeping
  it ("Spätzle", "Shakshuka"), one with a usual name there getting that. Keep every amount, unit and size
  as it is and never convert one, also inside a name: "1 28-ounce can chopped tomatoes" is "1 Dose (28 oz) gehackte
  Tomaten", never "(800 g)". Translate every word of the line, how it is prepared too ("minced" is "fein gehackt"). Leave out "cards" if "found" is false.`;

/** The rules with the collection's tags put in, for the model to prefer. */
export function rulesWith(knownTags: string[]): string {
  const tags = knownTags.slice(0, 60).map((tag) => JSON.stringify(tag)).join(', ');
  return answerShape.replace('KNOWN_TAGS', tags || '(none yet)');
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function lines(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean) : [];
}

/**
 * Turns the model's answer into a draft, or null if it is not a usable recipe. Never trusts its shape. With `partial`
 * (photos or a pasted text, which may hold only part of a recipe) a draft without a title is kept: the form asks for one.
 */
export function draftFromModelAnswer(answer: string, imageUrl: string | null, partial = false): ImportedDraft | null {
  let data: unknown;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  if (record.found === false) return null;

  const title = typeof record.title === 'string' ? unshout(record.title.trim()) : '';
  const ingredients = lines(record.ingredients);
  const steps = lines(record.steps);
  if ((!title && !partial) || (ingredients.length === 0 && steps.length === 0)) return null;

  const prepTime = numberOrNull(record.prepTime);
  const cookTime = numberOrNull(record.cookTime);
  // A page that only gives the total time: shown as cooking time rather than lost, as with the page's own data
  const totalTime = prepTime === null && cookTime === null ? numberOrNull(record.totalTime) : null;

  const kept = keptPlaces(record);
  return {
    title,
    description: typeof record.description === 'string' && record.description.trim() ? record.description.trim() : null,
    servings: numberOrNull(record.servings),
    prepTime,
    cookTime: cookTime ?? totalTime,
    ingredients,
    steps,
    ...stepLinks(record, steps.length),
    ...groups(record),
    imageUrl,
    ...(typeof record.language === 'string' && /^[a-z]{2}$/.test(record.language.trim().toLowerCase())
      ? { language: record.language.trim().toLowerCase() }
      : {}),
    ...(lines(record.tags).length ? { tags: lines(record.tags).map((tag) => tag.toLowerCase()).slice(0, 3) } : {}),
    ...filledIn(record.filled, kept),
    ...cards(record.cards, kept, ingredients.length),
  };
}

/** For each ingredient number the model gives (from 1), its place among the kept ingredients (from 0). */
function keptPlaces(record: Record<string, unknown>): Map<number, number> {
  const given = Array.isArray(record.ingredients) ? record.ingredients : [];
  const places = new Map<number, number>();
  given.forEach((item, index) => {
    if (typeof item === 'string' && item.trim()) places.set(index + 1, places.size);
  });
  return places;
}

/** What the model says it filled in, with its numbers as places; nothing when it filled in nothing. */
function filledIn(value: unknown, places: Map<number, number>): { filled?: FilledIn } {
  if (typeof value !== 'object' || value === null) return {};
  const record = value as Record<string, unknown>;
  const filled: FilledIn = {};
  for (const key of ['title', 'description', 'servings', 'prepTime', 'cookTime'] as const) if (record[key] === true) filled[key] = true;
  const added = Array.isArray(record.ingredients)
    ? [...new Set(record.ingredients.flatMap((number) => (typeof number === 'number' && places.has(number) ? [places.get(number)!] : [])))]
    : [];
  if (added.length) filled.ingredients = added;
  const amounts = Array.isArray(record.amounts)
    ? record.amounts.flatMap((item) => {
        const { ingredient, was } = (item ?? {}) as { ingredient?: unknown; was?: unknown };
        if (typeof ingredient !== 'number' || !places.has(ingredient) || typeof was !== 'string' || !was.trim()) return [];
        const place = places.get(ingredient)!;
        return added.includes(place) ? [] : [{ ingredient: place, was: was.trim() }];
      })
    : [];
  if (amounts.length) filled.amounts = amounts;
  return Object.keys(filled).length ? { filled } : {};
}

/** The search cards in the other languages, each only if it has a line for every kept ingredient. */
function cards(value: unknown, places: Map<number, number>, count: number): { cards?: ImportedDraft['cards'] } {
  if (typeof value !== 'object' || value === null) return {};
  const result: NonNullable<ImportedDraft['cards']> = {};
  for (const language of ['de', 'en'] as const) {
    const card = (value as Record<string, unknown>)[language];
    if (typeof card !== 'object' || card === null) continue;
    const { title, tags, ingredients, groups: titles } = card as Record<string, unknown>;
    if (typeof title !== 'string' || !title.trim() || !Array.isArray(ingredients)) continue;
    // Lines for the ingredients that were kept, by the model's numbering; a card that doesn't fit is left out
    const lineFor = new Map<number, string>();
    ingredients.forEach((line, index) => {
      const place = places.get(index + 1);
      if (place !== undefined && typeof line === 'string' && line.trim()) lineFor.set(place, line.trim());
    });
    if (lineFor.size !== count) continue;
    result[language] = {
      title: unshout(title.trim()),
      tags: lines(tags).map((tag) => tag.toLowerCase()),
      ingredients: Array.from({ length: count }, (_, place) => lineFor.get(place)!),
      groups: Array.from({ length: count }, (_, place) => {
        const number = [...places].find(([, kept]) => kept === place)?.[0];
        const group = Array.isArray(titles) && number !== undefined ? titles[number - 1] : null;
        return typeof group === 'string' && group.trim() ? group.trim().replace(/\s*:$/, '') : null;
      }),
    };
  }
  return Object.keys(result).length ? { cards: result } : {};
}

/** The group of each kept ingredient, or nothing when the answer has none or doesn't fit the ingredients. */
function groups(record: Record<string, unknown>): { ingredientGroups?: (string | null)[] } {
  const given = Array.isArray(record.ingredients) ? record.ingredients : [];
  const titles = record.ingredientGroups;
  if (!Array.isArray(titles) || titles.length !== given.length) return {};
  const kept = given.flatMap((item, index) => {
    if (typeof item !== 'string' || !item.trim()) return [];
    const title = titles[index];
    return [typeof title === 'string' && title.trim() ? title.trim().replace(/\s*:$/, '') : null];
  });
  return kept.some(Boolean) ? { ingredientGroups: kept } : {};
}

/**
 * Which ingredients each step uses, from the model's numbers (counting from 1) as places in the ingredients (from 0),
 * or nothing when its answer doesn't fit the recipe: one list per step, each number an ingredient that is there.
 */
function stepLinks(record: Record<string, unknown>, stepCount: number): { stepIngredients?: number[][] } {
  // The places of the ingredients that are kept, as an empty or broken entry is left out of the list
  const given = Array.isArray(record.ingredients) ? record.ingredients : [];
  const places = new Map<number, number>();
  given.forEach((item, index) => {
    if (typeof item === 'string' && item.trim()) places.set(index + 1, places.size);
  });
  const links = record.stepIngredients;
  if (!Array.isArray(links) || links.length !== stepCount || stepCount === 0) return {};
  const result: number[][] = [];
  for (const list of links) {
    if (!Array.isArray(list)) return {};
    const step = list.filter((number): number is number => typeof number === 'number').flatMap((number) => {
      const place = places.get(number);
      return place === undefined ? [] : [place];
    });
    result.push([...new Set(step)]);
  }
  return { stepIngredients: result };
}

/** Asks the model to read the recipe from a page's text, a post's caption or a pasted text. Throws if the service cannot be reached. */
export async function recipeFromText(text: string, imageUrl: string | null, options: Options, source: Source = 'page', knownTags: string[] = []): Promise<ImportedDraft | null> {
  const label = source === 'post' ? 'CAPTION' : source === 'data' ? 'RECIPE DATA' : source === 'pasted' ? 'RECIPE TEXT' : 'PAGE TEXT';
  const ask = (prompt: string) => askModel([{ text: `${prompt}\n\n${label}:\n${text}` }], options, 40_000);
  const prompt = `${intro[source]}\n${rulesWith(knownTags)}`;
  let answer: string;
  try {
    answer = await ask(prompt);
  } catch (error) {
    if (!(error instanceof RecitationError)) throw error;
    answer = await ask(`${prompt}\n${inOwnWords}`);
  }
  // A pasted text may hold only part of a recipe, like a photo of one page of it
  return draftFromModelAnswer(answer, imageUrl, source === 'pasted');
}

/**
 * The page's own steps in place of the model's when it split them after all, each with the ingredients of the parts it
 * was split into. Without a place for every part the links are left out, and the steps' text says what they use. A
 * page with a single step gave one block of text, which the model may divide; fewer steps are advertising left out.
 */
export function withPageSteps(reviewed: ImportedDraft, pageSteps: string[]): ImportedDraft {
  if (pageSteps.length < 2 || reviewed.steps.length <= pageSteps.length) return reviewed;
  const { stepIngredients, ...rest } = reviewed;
  const kept = { ...rest, steps: pageSteps };
  if (!stepIngredients) return kept;

  const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const whole = pageSteps.map(letters);
  const links = pageSteps.map(() => new Set<number>());
  // The parts come in the page's order, so a sentence said in two steps is found in the right one
  let step = 0;
  let from = 0;
  for (const [index, part] of reviewed.steps.map(letters).entries()) {
    let at = whole[step].indexOf(part, from);
    while (at < 0 && step < whole.length - 1) at = whole[++step].indexOf(part);
    if (at < 0) return kept;
    from = at + part.length;
    for (const place of stepIngredients[index]) links[step].add(place);
  }
  return { ...kept, stepIngredients: links.map((places) => [...places]) };
}

/**
 * A page's own recipe data, tidied and completed by the model like any other import. Its photo stays the page's.
 * Throws if the service cannot be reached; null if the model's answer is no use.
 */
export async function reviewDraft(draft: ImportedDraft, options: Options, knownTags: string[] = []): Promise<ImportedDraft | null> {
  const data = {
    title: draft.title,
    description: draft.description,
    servings: draft.servings,
    prepTime: draft.prepTime,
    cookTime: draft.cookTime,
    ingredients: draft.ingredients,
    steps: draft.steps,
  };
  const reviewed = await recipeFromText(JSON.stringify(data, null, 1), draft.imageUrl, options, 'data', knownTags);
  // The model keeps what the page said; a time the page gave stays the page's
  if (!reviewed) return null;
  // The page's own nutrition stays as the page gave it
  return { ...withPageSteps(reviewed, draft.steps), title: reviewed.title || draft.title, ...(draft.nutrition ? { nutrition: draft.nutrition } : {}) };
}

/**
 * Gemini refuses to repeat text it knows from the web word for word (its finish reason RECITATION), such as a recipe
 * from a big cooking site, and then answers nothing. Asked again with `inOwnWords`, it writes the steps itself.
 */
export class RecitationError extends Error {}

/** The model's own quota for all of the app is used up (429): asking again helps only later. */
export class QuotaError extends Error {}

/** Added to a question that was refused as a recitation: the steps in the model's own words, every fact kept. */
export const inOwnWords = `- Copying the steps word for word is not possible here. Write each step in your own words instead: short and clear,
  in the same order and language, keeping every ingredient, amount, time, temperature and tool the step itself names, and
  adding none it doesn't name (no amounts from the ingredient list). Copy the title and the ingredient lines as written.`;

/** A piece of the question: text, or an image as base64. */
export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

/** Sends one question to Gemini and gives back its JSON answer as text. Throws if the service cannot be reached. */
/**
 * Asked when the chosen model stays overloaded (503 twice): the bigger Flash, which has its own capacity. It costs a bit
 * more per call, and is only used for calls that would otherwise fail.
 */
export const overloadFallbackModel = 'gemini-3.5-flash';

/**
 * `minimal` asks the model to think as little as it can (Gemini 3 can't switch thinking off entirely): for a question
 * that needs no reasoning, where hidden thinking would only cost output tokens.
 */
export type Thinking = 'minimal';

export async function askModel(parts: Part[], options: Options, timeoutMs = 25_000, thinking?: Thinking, temperature = 0): Promise<string> {
  const { apiKey } = options;
  let model = options.model;
  // Dropped again if Google turns it down (a model that doesn't know the level), so the question is still answered
  let thinkingLevel = thinking;
  const send = () =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        },
      }),
    });
  // Google's models are overloaded now and then ("high demand", 503), each at its own moments and only briefly, so a
  // 503 is asked again: once more, then the bigger model, then once more after a longer pause
  const attempts = [
    { model: options.model, wait: 0 },
    { model: options.model, wait: 1500 },
    { model: overloadFallbackModel, wait: 0 },
    { model: options.model, wait: 3000 },
  ];
  let response!: Response;
  for (const attempt of attempts) {
    if (attempt.wait) await new Promise((resolve) => setTimeout(resolve, attempt.wait));
    if (attempt.model !== model) console.warn(`${model} is overloaded; asking ${attempt.model}`);
    model = attempt.model;
    response = await send();
    if (response.status === 400 && thinkingLevel) {
      console.warn(`${model} turned down thinking level ${thinkingLevel}; asking without it`);
      thinkingLevel = undefined;
      response = await send();
    }
    if (response.status !== 503) break;
  }
  if (!response.ok) {
    // Google's error message says what is wrong (a key without access, a model that's gone, the free quota used up)
    let message = '';
    try {
      message = ((await response.json()) as { error?: { message?: string } }).error?.message ?? '';
    } catch {
      // No details
    }
    // Which quota it was, and until when, stands at the end of a long message
    const said = `Gemini answered ${response.status} for ${model}${message ? `: ${message.slice(0, 900)}` : ''}`;
    throw response.status === 429 ? new QuotaError(said) : new Error(said);
  }
  const body = (await response.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] };
  const candidate = body.candidates?.[0];
  const text = candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  if (candidate?.finishReason === 'RECITATION') throw new RecitationError(`Gemini refused to copy the text word for word (RECITATION) for ${model}`);
  // Blocked or cut off without an answer: an error with the reason, rather than looking like a page without a recipe
  if (!text && candidate?.finishReason && candidate.finishReason !== 'STOP') throw new Error(`Gemini gave no answer (${candidate.finishReason}) for ${model}`);
  return text;
}
