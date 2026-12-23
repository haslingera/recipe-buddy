// The thinking behind Just cook's steps: which part of the dish a thing plays, what to suggest beside it, which flavours
// suit it. No state and no texts here.
import type { FoodContent } from '@/types/recipe';

import { leftOut, type FoodPreferences } from '../diet/diet';
import { loose } from '../groceries';

import { flavours, type Flavour, type FlavourKey, type Jar } from './flavours';
import { ingredients, parts, type KnownIngredient, type Part } from './ingredients';

/**
 * Something in the dish. `id` is what the table knows it as; `name` how it was bought or typed, when that isn't the table's
 * own name (Gouda counts as parmesan does, but stays Gouda). Without an `id` the table doesn't know it.
 */
export type Thing = { id: string; name?: string } | { id?: undefined; name: string };
type Language = 'de' | 'en';

const byId = new Map(ingredients.map((each) => [each.id, each]));
const byName = new Map(ingredients.flatMap((each) => [each.en, each.de, ...(each.also ?? [])].map((name) => [loose(name), each] as const)));

export const known = (id: string): KnownIngredient | undefined => byId.get(id);

/** The thing a written or bought name means. */
export function thingFor(name: string): Thing {
  const written = name.trim();
  const found = byName.get(loose(written));
  if (!found) return { name: written };
  return [found.en, found.de].some((each) => loose(each) === loose(written)) ? { id: found.id } : { id: found.id, name: written };
}

/** Tells two things apart, and is a chip's key. */
export const thingKey = (thing: Thing) => (thing.name === undefined ? thing.id! : `~${loose(thing.name)}`);

export function thingName(thing: Thing, language: Language): string {
  if (thing.name === undefined) return byId.get(thing.id!)?.[language] ?? thing.id!;
  // Bought as "Cherry tomatoes", it reads on in a line like the table's names
  return language === 'en' ? thing.name.charAt(0).toLocaleLowerCase() + thing.name.slice(1) : thing.name;
}

const fits = (contains: FoodContent[] | undefined, names: string[], preferences: FoodPreferences) => {
  const left = leftOut(preferences);
  if (contains?.some((each) => left.includes(each))) return false;
  const lower = names.map((name) => name.toLocaleLowerCase());
  return !preferences.dislikes.some((each) => lower.some((name) => name.includes(each.trim().toLocaleLowerCase())));
};

/** Whether the person eats it, by their food preferences. */
export const eats = (each: KnownIngredient, preferences: FoodPreferences) =>
  fits(each.contains, [each.en, each.de], preferences) && !preferences.dislikes.some((disliked) => each.also?.some((name) => loose(name) === loose(disliked)));

/** Whether a name may be suggested: false only for what is known not to be eaten by this person. */
export function maySuggest(name: string, preferences: FoodPreferences): boolean {
  return fits(byName.get(loose(name))?.contains, [name], preferences);
}

/** The things bought lately that Just cook can start from: food it knows, that the person eats, each once. */
export function boughtThings(history: { name: string }[], preferences: FoodPreferences, limit = 10): Thing[] {
  const found = new Map<string, Thing>();
  for (const { name } of history) {
    const thing = thingFor(name);
    const about = thing.id ? byId.get(thing.id) : undefined;
    if (about && fits(about.contains, [name], preferences) && (thing.name !== undefined || eats(about, preferences))) found.set(thingKey(thing), thing);
    if (found.size === limit) break;
  }
  return [...found.values()];
}

const goTogether = (a: string, b: string) => Boolean(byId.get(a)?.goes.includes(b) || byId.get(b)?.goes.includes(a));
const idsOf = (things: Thing[]) => things.flatMap((thing) => (thing.id ? [thing.id] : []));

/** What is there for a part, in the order it was chosen. */
export const thingsFor = (part: Part, things: Thing[]) => things.filter((thing) => thing.id && byId.get(thing.id)?.parts.includes(part));

/** What the table doesn't know, so no part shows it. */
export const unplaced = (things: Thing[]) => things.filter((thing) => !(thing.id && byId.has(thing.id)));

/** The first part nothing is there for: the one that opens by itself. */
export const firstEmpty = (things: Thing[]): Part | null => parts.find((part) => !thingsFor(part, things).length) ?? null;

/**
 * What could fill a part, the best match first: what goes with most of the things there. Leaves out what is in the
 * dish and what the person doesn't eat. Only things whose own part it is: feta fills up too, but is offered as fat.
 */
export function suggestionsFor(part: Part, things: Thing[], preferences: FoodPreferences): string[] {
  const there = idsOf(things);
  return ingredients
    .filter((each) => each.parts[0] === part && !there.includes(each.id) && eats(each, preferences))
    .map((each) => ({ id: each.id, score: there.filter((id) => goTogether(id, each.id)).length }))
    .sort((a, b) => b.score - a.score)
    .map((each) => each.id);
}

/** The jars of a flavour that the person eats. */
export const jarsOf = (flavour: Flavour, preferences: FoodPreferences): Jar[] =>
  flavour.jars.filter((jar) => fits(jar.contains, [jar.en, jar.de], preferences));

/** The flavours that suit the dish, the best first and "as it is" last. */
export function flavoursFor(things: Thing[], preferences: FoodPreferences): FlavourKey[] {
  const there = idsOf(things);
  return flavours
    .filter((each) => !each.jars.length || jarsOf(each, preferences)[0] === each.jars[0])
    .map((each) => ({ key: each.key, score: each.key === 'plain' ? -1 : there.filter((id) => each.suits.includes(id)).length }))
    .sort((a, b) => b.score - a.score)
    .map((each) => each.key);
}

export const flavour = (key: FlavourKey): Flavour => flavours.find((each) => each.key === key)!;

/** What the dish is about, to name it by: its first two vegetables, or else the first two things in it. */
export function mainThings(things: Thing[]): Thing[] {
  const vegetables = things.filter((thing) => thing.id && byId.get(thing.id)?.parts[0] === 'vegetable');
  return (vegetables.length ? vegetables : things).slice(0, 2);
}
