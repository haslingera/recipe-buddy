import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { useRecipeRepository } from '@/db';
import type { GroceryInput, GroceryItem, GroceryPlace } from '@/types/recipe';

import { useCollections } from './collections';
import { forgetBought, groceryRows, rememberBought, staleTicked, type BoughtBefore, type GroceryRow } from './groceries';

// The grocery list: one per collection, shared by everyone in it like its recipes, and shown for the collection the
// overview shows. Signed out there is one, on the device. Something put on it before signing in (no collection yet)
// shows on the list shown until sync puts it there.

/**
 * The list shown, as rows, and what changes it. Reloads whenever the repository changes. `options` as `groceryRows`:
 * the order of the rows still to buy, and the items ticked during this visit that stay where they were.
 */
export function useGroceries(options: Parameters<typeof groceryRows>[2] = {}) {
  const repository = useRecipeRepository();
  const { userId, choice, newRecipeCollection } = useCollections();
  const [all, setAll] = useState<GroceryItem[] | null>(null);
  const load = useCallback(() => {
    repository.listGroceries().then(setAll);
  }, [repository]);
  useEffect(() => {
    load();
    return repository.subscribe(load, 'groceries');
  }, [repository, load]);

  const shownId = choice?.collection.id ?? null;
  const items = useMemo(
    () => (all && shownId ? all.filter((item) => item.collectionId === null || item.collectionId === shownId) : all),
    [all, shownId],
  );
  const { order, keepInPlace } = options;
  const rows = useMemo(() => (items ? groceryRows(items, userId, { order, keepInPlace }) : null), [items, userId, order, keepInPlace]);
  const collectionId = newRecipeCollection?.id ?? null;

  /** Puts things on the list: at the end, or between two rows (`place`). Returns the items made. */
  const add = useCallback(
    async (inputs: GroceryInput[], place?: GroceryPlace) => {
      if (!inputs.length) return [];
      const added = await repository.addGroceries(inputs, collectionId, place);
      // Typed in or picked: offered again next time. A recipe's ingredients never are ("small carrots" isn't what one adds)
      remember(inputs.filter((input) => !fromRecipe(input)));
      return added;
    },
    [repository, collectionId],
  );
  const tick = useCallback(
    async (row: GroceryRow, ticked: boolean, position?: string) => {
      // Back on the list: the older ones of the same name it hid among the recently ticked off aren't needed any more
      if (!ticked && row.duplicates?.length) await repository.removeGroceries(row.duplicates.map((item) => item.id));
      await repository.tickGroceries(
        row.items.map((item) => item.id),
        ticked,
        position,
      );
      if (ticked && !row.items.some(fromRecipe)) remember([row], { added: false });
    },
    [repository],
  );
  const edit = useCallback(
    (row: GroceryRow, change: Pick<GroceryItem, 'name' | 'amount' | 'unit'>) =>
      repository.editGroceries(
        row.items.map((item) => item.id),
        change,
      ),
    [repository],
  );
  // A row goes with the duplicates it hides (`GroceryRow.duplicates`), and comes back with them
  const remove = useCallback(
    (removed: GroceryRow[]) => repository.removeGroceries(removed.flatMap((row) => withDuplicates(row).map((item) => item.id))),
    [repository],
  );

  // Undo of a removal: the rows' items come back as they were
  const restore = useCallback((removed: GroceryRow[]) => repository.restoreGroceries(removed.flatMap(withDuplicates)), [repository]);

  // What was ticked off long enough ago goes by itself (`staleTicked`), for everyone the list is shared with
  const removeStale = useCallback(
    async (keep: Iterable<string>) => {
      if (!items) return;
      const stale = staleTicked(items, Date.now(), keep);
      if (stale.length) await repository.removeGroceries(stale);
    },
    [repository, items],
  );

  return { items, rows, add, tick, edit, remove, restore, removeStale };
}

/** One of a recipe's ingredients, also of one that isn't saved (an idea of Just cook: it has only the title). */
const fromRecipe = (item: Pick<GroceryInput, 'recipeId' | 'recipeTitle'>) => Boolean(item.recipeId ?? item.recipeTitle);

/** How many things are still to buy, for the tab's badge. */
export function useGroceryCount(): number {
  const { rows } = useGroceries();
  return rows?.open.length ?? 0;
}

// Things bought before, for the suggestions while typing: kept on the device only (in `localStorage`, like settings)

const historyKey = 'groceries.boughtBefore';
let history: BoughtBefore | null = null;
const historyListeners = new Set<() => void>();

function readHistory(): BoughtBefore {
  if (history) return history;
  try {
    const raw = localStorage.getItem(historyKey);
    history = raw ? (JSON.parse(raw) as BoughtBefore) : [];
  } catch {
    history = [];
  }
  return history;
}

/** Puts things into the history of what was bought before (also used by the screen atlas's made-up list). */
export function remember(items: (Pick<GroceryItem, 'name' | 'unit'> & { amount?: number | null })[], options?: { added?: boolean }) {
  if (!items.length) return;
  history = rememberBought(readHistory(), items, options);
  try {
    localStorage.setItem(historyKey, JSON.stringify(history));
  } catch {
    // Without storage the suggestions last until the app closes
  }
  historyListeners.forEach((listener) => listener());
}

/** Forgets a suggestion from the history (holding its chip, or its row in Settings › Suggestions). */
export function forget(name: string) {
  history = forgetBought(readHistory(), name);
  try {
    localStorage.setItem(historyKey, JSON.stringify(history));
  } catch {
    // Without storage it is forgotten until the app closes
  }
  historyListeners.forEach((listener) => listener());
}

/** Forgets every suggestion from the history (Settings › Suggestions). */
export function forgetAll() {
  history = [];
  try {
    localStorage.setItem(historyKey, JSON.stringify(history));
  } catch {
    // Without storage it is forgotten until the app closes
  }
  historyListeners.forEach((listener) => listener());
}

const empty: BoughtBefore = [];

/** Things bought before on this device, the last one first. */
export function useBoughtBefore(): BoughtBefore {
  return useSyncExternalStore(
    (listener) => {
      historyListeners.add(listener);
      return () => {
        historyListeners.delete(listener);
      };
    },
    readHistory,
    () => empty,
  );
}

/** A row's items and the ticked ones of the same name it hides. */
const withDuplicates = (row: GroceryRow) => [...row.items, ...(row.duplicates ?? [])];
