// The fallback for pages without schema.org data: a language model reads the page's text. Server only.
import { unshout, type ImportedDraft } from './jsonLd';

export type Options = {
  apiKey: string;
  /** The model's name, as the provider's API lists it */
  model: string;
};

const intro = {
  page: 'You read the text of a web page and copy out the recipe on it. Do not invent anything.',
  // A post's video shows the recipe, which the model can't see, so only what is written counts
  post: `You read the caption of a social media post with a cooking video and copy out the recipe written in it. Do not
invent anything, and do not add ingredients or steps the caption does not name. "found" is false if the caption does
not list the ingredients. Leave out hashtags, mentions and calls to follow, like or comment. The title is the dish's
name, not the post's first line.`,
};

export type Source = keyof typeof intro;

export const answerShape = `Answer with one JSON object and nothing else, in exactly this shape:
{"found": boolean, "title": string, "description": string | null, "servings": number | null, "prepTime": number | null, "cookTime": number | null, "totalTime": number | null, "ingredients": string[], "ingredientGroups": (string | null)[], "steps": string[], "stepIngredients": number[][]}
- "found" is false if the page does not contain one recipe.
- Keep the page's language. Do not translate.
- Write everything in the normal capitalization of its language, never in capital letters only, even where the page
  prints it that way: "SPAGHETTI CARBONARA" is "Spaghetti carbonara", "APFELKUCHEN VOM BLECH" is "Apfelkuchen vom Blech".
- "ingredients": one entry per ingredient, as one line like "2 tbsp olive oil".
- "ingredientGroups": one entry per ingredient, in the same order: the title of the group the page lists it under
  ("Für den Teig", "For the dressing"), without a colon, or null when the page doesn't group its ingredients. A group's
  title is never an ingredient of its own.
- "steps": one entry per preparation step, without numbering.
- "stepIngredients": one entry per step, in the same order: the numbers of the ingredients that step uses, counting the
  entries of "ingredients" from 1, or [] for a step that uses none. Count an ingredient the step means without naming
  it exactly too ("the oil" for olive oil, "the vegetables" for the carrots and leeks). If an ingredient is listed
  twice (sugar for the dough and for the glaze), give the entry the step means.
- "prepTime", "cookTime" and "totalTime" are minutes, or null if the page does not say. Leave a time null rather than guess it.
  "prepTime" is the work before and besides the cooking: Vorbereitung, Vorbereitungszeit, Arbeitszeit, active or hands-on
  time. "cookTime" is the time on the stove or in the oven: Kochzeit, Garzeit, Backzeit, Backen, cook or bake time.
  "totalTime" is the time for the whole dish: Gesamtzeit, total time. German "Zubereitung" or "Zubereitungszeit" is the
  work besides the cooking ("prepTime") only next to a cooking or baking time; given on its own it is "totalTime".
- "description" is at most two sentences taken from the page, or null.`;

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function lines(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean) : [];
}

/**
 * Turns the model's answer into a draft, or null if it is not a usable recipe. Never trusts its shape. With `partial`
 * (photos, which may show only a page of a recipe) a draft without a title is kept: the form asks for one.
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
  };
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

/** Asks the model to read the recipe from a page's text or a post's caption. Throws if the service cannot be reached. */
export async function recipeFromText(text: string, imageUrl: string | null, options: Options, source: Source = 'page'): Promise<ImportedDraft | null> {
  const ask = (prompt: string) => askModel([{ text: `${prompt}\n\n${source === 'post' ? 'CAPTION' : 'PAGE TEXT'}:\n${text}` }], options);
  const prompt = `${intro[source]}\n${answerShape}`;
  let answer: string;
  try {
    answer = await ask(prompt);
  } catch (error) {
    if (!(error instanceof RecitationError)) throw error;
    answer = await ask(`${prompt}\n${inOwnWords}`);
  }
  return draftFromModelAnswer(answer, imageUrl);
}

/**
 * Gemini refuses to repeat text it knows from the web word for word (its finish reason RECITATION), such as a recipe
 * from a big cooking site, and then answers nothing. Asked again with `inOwnWords`, it writes the steps itself.
 */
export class RecitationError extends Error {}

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

export async function askModel(parts: Part[], options: Options, timeoutMs = 25_000): Promise<string> {
  const { apiKey } = options;
  let model = options.model;
  const send = () =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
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
    throw new Error(`Gemini answered ${response.status} for ${model}${message ? `: ${message.slice(0, 300)}` : ''}`);
  }
  const body = (await response.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] };
  const candidate = body.candidates?.[0];
  const text = candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  if (candidate?.finishReason === 'RECITATION') throw new RecitationError(`Gemini refused to copy the text word for word (RECITATION) for ${model}`);
  // Blocked or cut off without an answer: an error with the reason, rather than looking like a page without a recipe
  if (!text && candidate?.finishReason && candidate.finishReason !== 'STOP') throw new Error(`Gemini gave no answer (${candidate.finishReason}) for ${model}`);
  return text;
}
