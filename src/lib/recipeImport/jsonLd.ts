// Reads a recipe from the schema.org/Recipe data that most recipe sites put in their pages (JSON-LD).
// Pure code with no imports from the app but types, so it runs on the server (the import API route) and in tests alike.
import type { NutritionValues } from '@/types/recipe';

/** What the import finds on a page. The app turns it into a recipe (ids, units) when it opens the draft. */
export type ImportedDraft = {
  title: string;
  description: string | null;
  servings: number | null;
  /** Minutes */
  prepTime: number | null;
  /** Minutes */
  cookTime: number | null;
  /** One typed line each, like "2 tbsp olive oil" */
  ingredients: string[];
  steps: string[];
  /**
   * For each step, the ingredients it uses, as places in `ingredients` (from 0). Only from the model, which reads the
   * whole recipe and knows which of two sugars a step means; without it the app links what the steps' text mentions.
   */
  stepIngredients?: number[][];
  /** The group each ingredient is in ("Für den Teig"), or null, one per ingredient. Only from the model. */
  ingredientGroups?: (string | null)[];
  /** Where the page's cover photo is, as an absolute address */
  imageUrl: string | null;
  /** The language the recipe is written in ("de", "en", …), as the model saw it. Only from the model. */
  language?: string;
  /** Tags the model suggests, lower case. Only from the model. */
  tags?: string[];
  /** What the model filled in that the source didn't say, so the review form can mark it and take it out. */
  filled?: FilledIn;
  /** The search card in the app's languages other than the recipe's own. Only from the model. */
  cards?: Partial<Record<'de' | 'en', DraftCard>>;
  /** The page's own nutrition per serving (schema.org `nutrition`), when it gives the calories. Only from a page's data. */
  nutrition?: NutritionValues;
};

/**
 * What the model added to a recipe because the source didn't say it, worked out only from what the recipe does say
 * (times from the steps, servings from the amounts, an ingredient a step names). Places count from 0.
 */
export type FilledIn = {
  title?: boolean;
  description?: boolean;
  servings?: boolean;
  prepTime?: boolean;
  cookTime?: boolean;
  /** Ingredients that weren't in the list (a step names them), as places in `ingredients`. */
  ingredients?: number[];
  /** Ingredients whose amount was missing and comes from a step: the place, and the line as the source wrote it. */
  amounts?: { ingredient: number; was: string }[];
};

/** A recipe's title, tags and ingredient lines in another language, one line per ingredient of the draft. */
export type DraftCard = { title: string; tags: string[]; ingredients: string[]; groups: (string | null)[] };

const namedEntities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  deg: '°',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (whole, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    }
    return namedEntities[entity.toLowerCase()] ?? whole;
  });
}

/** Plain text from a bit of markup: tags gone, entities decoded, white space collapsed. */
export function plainText(markup: string): string {
  return decodeEntities(markup.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div)>/gi, '\n').replace(/<[^>]*>/g, ''))
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

type Json = unknown;
type JsonObject = Record<string, Json>;

function isObject(value: Json): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasType(node: JsonObject, type: string): boolean {
  const declared = node['@type'];
  return Array.isArray(declared) ? declared.includes(type) : declared === type;
}

/** The first Recipe in a parsed JSON-LD value, wherever the site put it: top level, a list, or an `@graph`. */
function findRecipe(value: Json, depth = 0): JsonObject | null {
  if (depth > 4) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipe(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (!isObject(value)) return null;
  if (hasType(value, 'Recipe')) return value;
  return findRecipe(value['@graph'], depth + 1) ?? findRecipe(value.mainEntity, depth + 1) ?? findRecipe(value.mainEntityOfPage, depth + 1);
}

/** The contents of every `<script type="application/ld+json">` of a page, as far as they are valid JSON. */
function jsonLdBlocks(html: string): Json[] {
  const blocks: Json[] = [];
  const scripts = html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  for (const match of scripts) {
    const source = match[1].trim().replace(/^<!--/, '').replace(/-->$/, '').trim();
    try {
      blocks.push(JSON.parse(source));
    } catch {
      // Sites sometimes leave line breaks inside strings; one more try with them taken out
      try {
        blocks.push(JSON.parse(source.replace(/[\u0000-\u001f]+/g, ' ')));
      } catch {
        // Not usable; the next block may be
      }
    }
  }
  return blocks;
}

/** "PT1H30M" -> 90. Also "P0DT45M". Null if it is not a duration or is zero. */
export function parseDuration(value: Json): number | null {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!match) return null;
  const minutes = Number(match[1] ?? 0) * 24 * 60 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0) + Math.round(Number(match[4] ?? 0) / 60);
  return minutes > 0 ? minutes : null;
}

/** "4", 4, "4 servings", ["4", "4 servings"], "Serves 6-8" -> the first number. */
function parseServings(value: Json): number | null {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    const match = String(candidate ?? '').match(/\d+/);
    if (match) {
      const count = Number(match[0]);
      if (count > 0 && count <= 999) return count;
    }
  }
  return null;
}

function text(value: Json): string {
  if (typeof value === 'string') return plainText(value);
  if (typeof value === 'number') return String(value);
  return '';
}

/** Ingredients are one line each. Some sites write them as one long text with line breaks. */
function parseIngredients(value: Json): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\n+/) : [];
  return list.map((item) => text(item).replace(/\s+/g, ' ')).filter(Boolean);
}

/** Steps come as text, a list of text, a list of HowToStep, or sections of those. */
function parseSteps(value: Json, depth = 0): string[] {
  if (depth > 5) return [];
  if (typeof value === 'string') {
    return plainText(value)
      .split(/\n+/)
      .map((line) => line.replace(/^\s*(step\s*)?\d+\s*[.):]\s+/i, '').trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) return value.flatMap((item) => parseSteps(item, depth + 1));
  if (isObject(value)) {
    if (value.itemListElement) return parseSteps(value.itemListElement, depth + 1);
    return parseSteps(value.text ?? value.name, depth + 1);
  }
  return [];
}

function parseImage(value: Json, base: string): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  const address = typeof first === 'string' ? first : isObject(first) && typeof first.url === 'string' ? first.url : null;
  if (!address) return null;
  try {
    const url = new URL(address.trim(), base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * A title in capital letters only ("SPAGHETTI CARBONARA"), as cookbooks print them, in sentence case: "Spaghetti
 * carbonara". A last resort, as code can't know which words German capitalises: the model is asked for proper casing.
 */
export function unshout(text: string): string {
  const letters = text.replace(/[^\p{L}]/gu, '');
  if (letters.length < 4 || letters !== letters.toUpperCase() || letters === letters.toLowerCase()) return text;
  const lower = text.toLocaleLowerCase();
  const first = lower.search(/\p{L}/u);
  return lower.slice(0, first) + lower.charAt(first).toLocaleUpperCase() + lower.slice(first + 1);
}

/** A number at the start of a nutrition value ("420 kcal", "22 g", "12,5 g", 7), or null. */
function amountIn(value: Json): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d+(?:[.,]\d+)?)/);
  return match ? Number(match[1].replace(',', '.')) : null;
}

/**
 * The page's nutrition per serving (schema.org `NutritionInformation`), only when it gives the calories (in kcal; a
 * value in kJ is converted). Missing grams count as 0, as a page leaves out what isn't there.
 */
export function parseNutrition(value: Json): NutritionValues | null {
  const info = (Array.isArray(value) ? value[0] : value) as JsonObject | undefined;
  if (!info || typeof info !== 'object') return null;
  let kcal = amountIn(info.calories);
  if (kcal !== null && typeof info.calories === 'string' && /kj/i.test(info.calories)) kcal = kcal / 4.184;
  if (kcal === null || kcal <= 0 || kcal > 10_000) return null;
  const grams = (key: string) => {
    const amount = amountIn(info[key]);
    return amount !== null && amount < 2000 ? amount : 0;
  };
  return { kcal: Math.round(kcal), protein: grams('proteinContent'), carbs: grams('carbohydrateContent'), fat: grams('fatContent') };
}

function withNutrition(nutrition: NutritionValues | null): { nutrition?: NutritionValues } {
  return nutrition ? { nutrition } : {};
}

/** The recipe in a page's JSON-LD, or null when there is none or it has no title, ingredients or steps to speak of. */
export function recipeFromJsonLd(html: string, pageUrl: string): ImportedDraft | null {
  for (const block of jsonLdBlocks(html)) {
    const recipe = findRecipe(block);
    if (!recipe) continue;

    const title = text(recipe.name);
    const ingredients = parseIngredients(recipe.recipeIngredient ?? recipe.ingredients);
    const steps = parseSteps(recipe.recipeInstructions);
    if (!title || (ingredients.length === 0 && steps.length === 0)) continue;

    const prepTime = parseDuration(recipe.prepTime);
    const cookTime = parseDuration(recipe.cookTime);
    // A page that only gives the total time: shown as cooking time rather than lost
    const totalTime = prepTime === null && cookTime === null ? parseDuration(recipe.totalTime) : null;

    return {
      title: unshout(title),
      description: text(recipe.description) || null,
      servings: parseServings(recipe.recipeYield),
      prepTime,
      cookTime: cookTime ?? totalTime,
      ingredients,
      steps,
      imageUrl: parseImage(recipe.image, pageUrl),
      ...withNutrition(parseNutrition(recipe.nutrition)),
    };
  }
  return null;
}
