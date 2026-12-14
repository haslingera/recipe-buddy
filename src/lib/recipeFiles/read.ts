// Reads the recipes out of a file another recipe app exported, or this app's own export. Pure, and tested.
//
// The format is told by what is in the file, never by its name: a zip is opened and each file in it read the same way,
// a gzip unpacked, JSON looked at for the fields each app writes, and a web page for its schema.org recipe data.
// Nothing is asked of a model, so it works offline and counts against no limit.
import { gunzipSync, strFromU8, unzipSync, type Unzipped } from 'fflate';

import type { Ingredient, RecipeInput, Step } from '@/types/recipe';

import { groupTitleOf } from '../ingredientGroups';
import { parseDuration, plainText, recipeFromJsonLd, unshout, type ImportedDraft } from '../recipeImport/jsonLd';

/** A recipe read as text, the way a link import reads one, plus what a recipe app keeps beside it. */
export type FileDraft = Omit<ImportedDraft, 'nutrition'> & {
  sourceUrl: string | null;
  /** Where it came from, when the file says so in words ("Grandma", a book) */
  sourceNote: string | null;
  tags: string[];
  notes: string | null;
  /** Nutrition facts as the other app wrote them; the app keeps them in the notes. */
  nutrition: string | null;
  rating: number | null;
};

/** A recipe found in a file: this app's own, exactly as it was, or one read from another app's format. */
export type FileRecipe = {
  /** The cover photo's bytes, still to be cropped to 4:3 */
  photo: Uint8Array | null;
} & ({ exact: RecipeInput; draft?: undefined } | { draft: FileDraft; exact?: undefined });

/** The name this app's export marks its file with. */
export const exportFormat = 'recipe-buddy';
/** The file inside an export with the recipes in it; the photos are in `photos/`. */
export const exportIndex = 'recipes.json';

export function titleOf(recipe: FileRecipe): string {
  return recipe.exact ? recipe.exact.title : recipe.draft.title;
}

export function sourceUrlOf(recipe: FileRecipe): string | null {
  return recipe.exact ? recipe.exact.sourceUrl : recipe.draft.sourceUrl;
}

/** Every recipe in the file. An empty list means it has none we can read. */
export function readRecipeFile(bytes: Uint8Array): FileRecipe[] {
  try {
    return readBytes(bytes, 0);
  } catch {
    return [];
  }
}

// A zip in a zip is common (an export zipped again to send it); deeper than that is not a recipe export
const maxDepth = 3;

function readBytes(bytes: Uint8Array, depth: number): FileRecipe[] {
  if (depth > maxDepth || bytes.length < 2) return [];
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readZip(unzipSync(bytes), depth);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return readBytes(gunzipSync(bytes), depth + 1);
  return readText(strFromU8(bytes));
}

function readZip(entries: Unzipped, depth: number): FileRecipe[] {
  const names = Object.keys(entries).filter((name) => !name.endsWith('/') && !name.split('/').some((part) => part.startsWith('.') || part === '__MACOSX'));
  // This app's export: the recipes, and their photos beside them
  const index = names.find((name) => name === exportIndex || name.endsWith(`/${exportIndex}`));
  if (index) {
    const own = readOwn(parseJson(strFromU8(entries[index])), entries, index.slice(0, -exportIndex.length));
    if (own) return own;
  }
  return names.filter((name) => !isImage(name)).flatMap((name) => readBytes(entries[name], depth + 1));
}

const isImage = (name: string) => /\.(jpe?g|png|gif|webp|heic)$/i.test(name);

function readText(text: string): FileRecipe[] {
  const trimmed = text.replace(/^﻿/, '').trim();
  const json = parseJson(trimmed);
  if (json !== undefined) return readJson(json);
  if (/application\/ld\+json/i.test(trimmed)) return draftOnly(recipeFromJsonLd(trimmed, 'https://example.invalid/'));
  return [];
}

function parseJson(text: string): Json | undefined {
  if (!/^[[{]/.test(text.trim())) return undefined;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return undefined;
  }
}

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const isObject = (value: Json | undefined): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

function readJson(json: Json, depth = 0): FileRecipe[] {
  if (Array.isArray(json)) return depth > 1 ? [] : json.flatMap((item) => readJson(item, depth + 1));
  if (!isObject(json)) return [];
  if (json.format === exportFormat) return readOwn(json, {}, '') ?? [];
  if ('@context' in json || '@type' in json || '@graph' in json) {
    return draftOnly(recipeFromJsonLd(`<script type="application/ld+json">${JSON.stringify(json)}</script>`, 'https://example.invalid/'));
  }
  // Mela names it "title", Paprika and Crouton "name"
  if (typeof json.title === 'string' && ('instructions' in json || typeof json.ingredients === 'string')) return compact([readMela(json)]);
  if (typeof json.name === 'string' && Array.isArray(json.ingredients) && json.ingredients.some(isObject)) return compact([readCrouton(json)]);
  if (typeof json.name === 'string' && ('directions' in json || typeof json.ingredients === 'string')) return compact([readPaprika(json)]);
  // A list of recipes under a key of its own
  if (depth === 0 && Array.isArray(json.recipes)) return readJson(json.recipes, depth + 1);
  return [];
}

const compact = (list: (FileRecipe | null)[]) => list.filter((item): item is FileRecipe => item !== null);

/** A page's recipe data, which a file can have too. Its photo is a web address, which `draft.imageUrl` keeps. */
function draftOnly(draft: ImportedDraft | null): FileRecipe[] {
  if (!draft) return [];
  return [{ photo: null, draft: { ...draft, imageUrl: draft.imageUrl, sourceUrl: null, sourceNote: null, tags: [], notes: null, nutrition: null, rating: null } }];
}

// ---------------------------------------------------------------------------------------------------------------------
// This app's own export

function readOwn(json: Json | undefined, entries: Unzipped, folder: string): FileRecipe[] | null {
  if (!isObject(json) || json.format !== exportFormat || !Array.isArray(json.recipes)) return null;
  return compact(
    json.recipes.map((item) => {
      if (!isObject(item) || typeof item.title !== 'string') return null;
      const photoName = typeof item.photo === 'string' ? item.photo : null;
      return { exact: ownRecipe(item), photo: photoName ? (entries[folder + photoName] ?? null) : null };
    }),
  );
}

function ownRecipe(item: JsonObject): RecipeInput {
  const ingredients = (Array.isArray(item.ingredients) ? item.ingredients : []).filter(isObject).map((raw): Ingredient => {
    const ingredient: Ingredient = {
      id: str(raw.id) ?? '',
      amount: typeof raw.amount === 'number' && Number.isFinite(raw.amount) ? raw.amount : null,
      unit: str(raw.unit) ?? '',
      name: str(raw.name) ?? '',
    };
    const group = str(raw.group);
    return group ? { ...ingredient, group } : ingredient;
  });
  const steps = (Array.isArray(item.steps) ? item.steps : []).flatMap((raw): Step[] => {
    if (typeof raw === 'string') return [{ text: raw }];
    if (!isObject(raw) || typeof raw.text !== 'string') return [];
    const links = (Array.isArray(raw.ingredients) ? raw.ingredients : []).filter(isObject).flatMap((link) =>
      typeof link.ingredientId === 'string'
        ? [typeof link.amount === 'number' ? { ingredientId: link.ingredientId, amount: link.amount } : { ingredientId: link.ingredientId }]
        : [],
    );
    return [links.length ? { text: raw.text, ingredients: links } : { text: raw.text }];
  });
  return {
    // A file from this app says its language; the first translation finds out that of the others
    language: str(item.language),
    translations: {},
    nutrition: null,
    title: str(item.title) ?? '',
    description: str(item.description),
    servings: positive(item.servings),
    prepTime: positive(item.prepTime),
    cookTime: positive(item.cookTime),
    ingredients,
    steps,
    imagePath: null,
    sourceNote: str(item.sourceNote),
    sourceUrl: str(item.sourceUrl),
    tags: strings(item.tags),
    notes: str(item.notes),
    rating: stars(item.rating),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Other apps. Each writes one JSON object per recipe; the fields are as those apps name them.

/** Paprika: `.paprikarecipes` is a zip of gzipped JSON, one `.paprikarecipe` per recipe. */
function readPaprika(json: JsonObject): FileRecipe | null {
  const title = str(json.name);
  if (!title) return null;
  const photos = Array.isArray(json.photos) ? json.photos.filter(isObject).map((photo) => photo.data) : [];
  return {
    photo: base64Bytes(json.photo_data) ?? base64Bytes(photos[0]),
    draft: {
      ...lines(json.ingredients),
      title: unshout(title),
      description: str(json.description),
      servings: servingsOf(json.servings),
      ...times(json.prep_time, json.cook_time, json.total_time),
      steps: stepLines(json.directions),
      imageUrl: webAddress(json.image_url),
      sourceUrl: webAddress(json.source_url),
      sourceNote: str(json.source),
      tags: strings(json.categories),
      notes: str(json.notes),
      nutrition: str(json.nutritional_info),
      rating: stars(json.rating),
    },
  };
}

/** Mela: `.melarecipe` is JSON, `.melarecipes` a zip of them. Lines starting with "#" are group titles. */
function readMela(json: JsonObject): FileRecipe | null {
  const title = str(json.title);
  if (!title) return null;
  const images = Array.isArray(json.images) ? json.images : [];
  return {
    photo: base64Bytes(images[0]),
    draft: {
      ...lines(json.ingredients),
      title: unshout(title),
      description: str(json.text),
      servings: servingsOf(json.yield),
      ...times(json.prepTime, json.cookTime, json.totalTime),
      steps: stepLines(json.instructions),
      imageUrl: null,
      sourceUrl: webAddress(json.link),
      sourceNote: webAddress(json.link) ? null : str(json.link),
      tags: strings(json.categories),
      notes: str(json.notes),
      nutrition: str(json.nutrition),
      rating: null,
    },
  };
}

// Crouton's units, as the typed unit the app knows (src/lib/units.ts reads these)
const croutonUnits: Record<string, string> = {
  CUP: 'cup',
  TABLESPOON: 'tbsp',
  TEASPOON: 'tsp',
  GRAMS: 'g',
  GRAM: 'g',
  KGS: 'kg',
  KILOGRAM: 'kg',
  OUNCE: 'oz',
  FLUID_OUNCE: 'fl oz',
  POUND: 'lb',
  MILLS: 'ml',
  MILLILITER: 'ml',
  LITRES: 'l',
  LITER: 'l',
  PINCH: 'pinch',
  CAN: 'can',
  BUNCH: 'bunch',
  PACKET: 'packet',
};

/** Crouton: `.crumb` is JSON per recipe, usually zipped together, with structured ingredients and steps. */
function readCrouton(json: JsonObject): FileRecipe | null {
  const title = str(json.name);
  if (!title) return null;
  const ingredients = ordered(json.ingredients).flatMap((item) => {
    const name = isObject(item.ingredient) ? str(item.ingredient.name) : str(item.name);
    if (!name) return [];
    const quantity = isObject(item.quantity) ? item.quantity : {};
    const amount = typeof quantity.amount === 'number' && quantity.amount > 0 ? quantity.amount : null;
    const unit = amount !== null ? (croutonUnits[String(quantity.quantityType ?? '').toUpperCase()] ?? '') : '';
    const note = str(item.notes);
    return [[amount !== null ? String(amount) : '', unit, name + (note ? `, ${note}` : '')].filter(Boolean).join(' ')];
  });
  const steps = ordered(json.steps).flatMap((item) => (item.isSection === true ? [] : compactText(str(item.step))));
  const images = Array.isArray(json.images) ? json.images : [];
  const tags = (Array.isArray(json.tags) ? json.tags : []).flatMap((tag) => (typeof tag === 'string' ? [tag] : isObject(tag) && typeof tag.name === 'string' ? [tag.name] : []));
  const link = webAddress(json.webLink);
  return {
    photo: base64Bytes(images[0]),
    draft: {
      title: unshout(title),
      description: null,
      servings: positive(json.serves),
      prepTime: positive(json.duration),
      cookTime: positive(json.cookingDuration),
      ingredients,
      steps,
      imageUrl: null,
      sourceUrl: link,
      sourceNote: str(json.sourceName),
      tags,
      notes: str(json.notes),
      nutrition: str(json.neutritionalInfo) ?? str(json.nutritionalInfo),
      rating: null,
    },
  };
}

function ordered(value: Json | undefined): JsonObject[] {
  const list = (Array.isArray(value) ? value : []).filter(isObject);
  return list.some((item) => typeof item.order === 'number') ? [...list].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0)) : list;
}

// ---------------------------------------------------------------------------------------------------------------------
// Shared readers

function str(value: Json | undefined): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text ? text : null;
}

function strings(value: Json | undefined): string[] {
  return (Array.isArray(value) ? value : []).flatMap((item) => compactText(str(item)));
}

const compactText = (text: string | null) => (text ? [text] : []);

function positive(value: Json | undefined): number | null {
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
}

/** 1 to 5 whole stars; 0 (Paprika's "not rated") and anything else is none. */
function stars(value: Json | undefined): number | null {
  const number = positive(value);
  return number !== null && number <= 5 ? number : null;
}

/** "4", "4 servings", "Serves 6-8", "für 4 Personen": the first number. */
export function servingsOf(value: Json | undefined): number | null {
  if (typeof value === 'number') return positive(value);
  const match = typeof value === 'string' ? value.match(/\d+/) : null;
  const count = match ? Number(match[0]) : 0;
  return count > 0 && count <= 999 ? count : null;
}

/**
 * Minutes from a time as recipe apps write it: "15 min", "1 hr 30 mins", "1h30", "1 Std. 20 Min.", "1.5 hours", "PT20M",
 * or a bare number of minutes. Null when there is none.
 */
export function minutesOf(value: Json | undefined): number | null {
  if (typeof value === 'number') return positive(value);
  if (typeof value !== 'string' || !value.trim()) return null;
  const iso = parseDuration(value);
  if (iso !== null) return iso;
  let total = 0;
  let found = false;
  for (const [, number, unit] of value.toLowerCase().matchAll(/(\d+(?:[.,]\d+)?)\s*([a-zäöü]*)/g)) {
    const amount = Number(number.replace(',', '.'));
    found = true;
    if (/^(h|hr|hrs|hour|hours|std|stunde|stunden)$/.test(unit)) total += amount * 60;
    else if (/^(d|day|days|tag|tage)$/.test(unit)) total += amount * 24 * 60;
    else if (/^(s|sec|secs|second|seconds|sek|sekunden)$/.test(unit)) total += amount / 60;
    else total += amount;
  }
  return found && total >= 1 ? Math.round(total) : null;
}

/** Prep and cooking time; a file with only the total shows it as cooking time rather than losing it, like a page. */
function times(prep: Json | undefined, cook: Json | undefined, total: Json | undefined) {
  const prepTime = minutesOf(prep);
  const cookTime = minutesOf(cook);
  return { prepTime, cookTime: cookTime ?? (prepTime === null ? minutesOf(total) : null) };
}

/** Ingredients written one per line. A line ending in a colon, or starting with "#", is the title of a group. */
function lines(value: Json | undefined): Pick<ImportedDraft, 'ingredients' | 'ingredientGroups'> {
  const ingredients: string[] = [];
  const groups: (string | null)[] = [];
  let group: string | null = null;
  const text = Array.isArray(value) ? value.filter((item) => typeof item === 'string').join('\n') : typeof value === 'string' ? value : '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*[-•*]\s+/, '').trim();
    if (!line) continue;
    const heading = line.startsWith('#') ? line.replace(/^#+\s*/, '').replace(/:$/, '').trim() || null : groupTitleOf(line);
    if (heading !== null) {
      group = heading;
      continue;
    }
    ingredients.push(line);
    groups.push(group);
  }
  return groups.some(Boolean) ? { ingredients, ingredientGroups: groups } : { ingredients };
}

/** Steps written one per paragraph, sometimes numbered. Headings ("# For the sauce") have no place among the steps. */
function stepLines(value: Json | undefined): string[] {
  const text = Array.isArray(value) ? value.filter((item) => typeof item === 'string').join('\n') : typeof value === 'string' ? value : '';
  return plainText(text)
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(step\s*|schritt\s*)?\d+\s*[.):]\s+/i, '').trim())
    .filter((line) => line && !line.startsWith('#'));
}

function webAddress(value: Json | undefined): string | null {
  const text = str(value);
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** A photo written into the JSON as base64, with or without a "data:" prefix. */
function base64Bytes(value: Json | undefined): Uint8Array | null {
  if (typeof value !== 'string' || value.length < 100) return null;
  try {
    const binary = atob(value.replace(/^data:[^,]*,/, '').replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  } catch {
    return null;
  }
}
