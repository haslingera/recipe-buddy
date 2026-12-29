// Groups of ingredients ("Für den Teig", "For the glaze") and ingredients listed twice. Pure, and tested.
//
// A group is not a list of its own: each ingredient carries the title of its group (`group`), and a group is a run of
// ingredients with the same title, so the list keeps one order and the steps keep pointing at ingredients.
import type { Ingredient, Step, StepIngredient } from '@/types/recipe';

/** A line typed as a group's title ("Für die Glasur:"): text ending in a colon, with no amount. Null if it isn't one. */
export function groupTitleOf(line: string): string | null {
  const match = line.trim().match(/^(\D.*?)\s*:$/);
  const title = match?.[1].trim();
  return title ? title : null;
}

/** Whether the ingredient at `index` starts a group: it has one, and the one before it is in another. */
export function startsGroup(ingredients: Pick<Ingredient, 'group'>[], index: number): boolean {
  const group = ingredients[index]?.group;
  return Boolean(group) && (index === 0 || ingredients[index - 1].group !== group);
}

/**
 * Renames the group that starts at the ingredient `firstId` (the run of ingredients with its title from there). A
 * title of null removes the group: its ingredients join the group before it, or none.
 */
export function renameGroup(ingredients: Ingredient[], firstId: string, title: string | null): Ingredient[] {
  const start = ingredients.findIndex((item) => item.id === firstId);
  if (start < 0) return ingredients;
  const old = ingredients[start].group;
  const next = title ?? ingredients[start - 1]?.group;
  let end = start;
  while (end < ingredients.length && ingredients[end].group === old) end += 1;
  return ingredients.map((item, index) => {
    if (index < start || index >= end) return item;
    const { group: _old, ...rest } = item;
    return next ? { ...rest, group: next } : rest;
  });
}

/**
 * A lasting key for each group's title, by the id of the ingredient it starts at. A group keeps its key while its first
 * ingredient changes (one dragged out of it or in at its top): it takes the key one of its ingredients had before
 * (`previous`, by ingredient id, from the last call), so the title stays the same row instead of one going as another
 * comes. A new group takes a key of its own. Returns the keys and the next `previous`.
 */
export function groupTitleKeys(
  ingredients: Pick<Ingredient, 'id' | 'group'>[],
  previous: ReadonlyMap<string, string>,
): { keys: Map<string, string>; byIngredient: Map<string, string> } {
  const keys = new Map<string, string>();
  const byIngredient = new Map<string, string>();
  const taken = new Set<string>();
  ingredients.forEach((item, index) => {
    if (!startsGroup(ingredients, index)) return;
    let end = index;
    while (end < ingredients.length && ingredients[end].group === item.group) end += 1;
    const run = ingredients.slice(index, end);
    const kept = run.map((member) => previous.get(member.id)).find((key) => key !== undefined && !taken.has(key));
    const key = kept ?? `title-${item.id}`;
    taken.add(key);
    keys.set(item.id, key);
    for (const member of run) byIngredient.set(member.id, key);
  });
  return { keys, byIngredient };
}

/**
 * An imported recipe's ingredients in the order its steps first use them, as cookbooks list them. Each group stays where
 * it is and is sorted on its own; ingredients of the same step keep the source's order, and one no step uses stays
 * behind the ingredient it followed (at a group's start: before the one it came before).
 */
export function inOrderOfUse(ingredients: Ingredient[], steps: Step[]): Ingredient[] {
  const firstUse = new Map<string, number>();
  steps.forEach((step, index) => {
    for (const { ingredientId } of step.ingredients ?? []) if (!firstUse.has(ingredientId)) firstUse.set(ingredientId, index);
  });
  if (!firstUse.size) return ingredients;
  const sorted: Ingredient[] = [];
  for (let start = 0; start < ingredients.length; ) {
    let end = start;
    while (end < ingredients.length && ingredients[end].group === ingredients[start].group) end += 1;
    const run = ingredients.slice(start, end);
    let step = run.map((item) => firstUse.get(item.id)).find((use) => use !== undefined) ?? 0;
    const placed = run.map((item) => {
      step = firstUse.get(item.id) ?? step;
      return { item, step };
    });
    sorted.push(...placed.sort((a, b) => a.step - b.step).map(({ item }) => item));
    start = end;
  }
  return sorted;
}

const sameKey = (item: Ingredient) => `${item.group ?? ''}\n${item.name.trim().toLocaleLowerCase()}\n${item.unit}\n${item.amount === null ? 'none' : 'some'}`;

/**
 * An imported recipe with an ingredient that is listed twice in the same group (olive oil for frying and again for the
 * dressing) as one line, the amounts added up. Each step that used one of them keeps its part of the whole, so cooking
 * mode still shows how much goes in where. Ingredients in different groups stay apart: there the list says what each
 * is for.
 */
export function mergeDuplicates(ingredients: Ingredient[], steps: Step[]): { ingredients: Ingredient[]; steps: Step[] } {
  const kept = new Map<string, Ingredient>();
  // Which ingredient each one went into, and the amount it brought
  const into = new Map<string, { id: string; amount: number | null }>();
  const merged = new Set<string>();
  const list: Ingredient[] = [];
  for (const item of ingredients) {
    const key = sameKey(item);
    const first = item.name.trim() ? kept.get(key) : undefined;
    if (first) {
      if (first.amount !== null && item.amount !== null) first.amount += item.amount;
      merged.add(first.id);
      into.set(item.id, { id: first.id, amount: item.amount });
    } else {
      const copy = { ...item };
      kept.set(key, copy);
      list.push(copy);
      into.set(item.id, { id: item.id, amount: item.amount });
    }
  }
  if (!merged.size) return { ingredients, steps };

  return {
    ingredients: list,
    steps: steps.map((step) => {
      if (!step.ingredients?.length) return step;
      const links: StepIngredient[] = [];
      for (const link of step.ingredients) {
        const target = into.get(link.ingredientId);
        if (!target) continue;
        // What this link meant, in the merged ingredient: its own amount, or the part of it the step used
        const part = !merged.has(target.id) ? link.amount : (link.amount ?? target.amount);
        const existing = links.find((other) => other.ingredientId === target.id);
        if (existing) {
          existing.amount = existing.amount == null || part == null ? undefined : existing.amount + part;
        } else {
          links.push(part == null ? { ingredientId: target.id } : { ingredientId: target.id, amount: part });
        }
      }
      // A part that is all of it is no part
      const total = new Map(list.map((item) => [item.id, item.amount]));
      const clean = links.map((link) => {
        const whole = total.get(link.ingredientId);
        return link.amount != null && whole != null && link.amount >= whole ? { ingredientId: link.ingredientId } : link;
      });
      return clean.length ? { ...step, ingredients: clean } : { text: step.text };
    }),
  };
}
