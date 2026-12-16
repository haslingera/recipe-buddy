import { useCallback, useEffect, useMemo, useState } from 'react';

import { useRecipeRepository } from '@/db';
import type { Cookbook, Recipe } from '@/types/recipe';

import { homeCollection, useCollections } from './collections';

// Cookbooks: curated lists of recipes, like "Christmas" or "Weeknight dinners". A recipe can be in several (its
// `cookbookIds`); tags say what a recipe is, cookbooks gather recipes by hand. They live in a collection like its
// recipes and are shown for the collection the overview shows (signed out, there are none and all are shown).

/** The cookbooks to show, and the collection a new one goes into. Reloads whenever the repository changes. */
// Every cookbook as last read in this session
let lastCookbooks: Cookbook[] | null = null;

export function useCookbooks() {
  const repository = useRecipeRepository();
  const { collections, choice, newRecipeCollection } = useCollections();
  // From the list as last read, so a page opened from another draws its cookbooks at once (a cookbook's own page, the
  // line naming a recipe's cookbooks), then read again
  const [all, setAll] = useState<Cookbook[] | null>(() => lastCookbooks);
  const load = useCallback(() => {
    repository.listCookbooks().then((read) => {
      lastCookbooks = read;
      setAll(read);
    });
  }, [repository]);
  useEffect(() => {
    load();
    return repository.subscribe(load, 'recipes');
  }, [repository, load]);

  const home = homeCollection(collections);
  const shownId = choice?.kind === 'collection' ? choice.collection.id : null;
  const cookbooks = useMemo(
    () => (all && shownId ? all.filter((cookbook) => (cookbook.collectionId ?? home?.id) === shownId) : all),
    [all, shownId, home],
  );
  return { cookbooks, all, collectionId: newRecipeCollection?.id ?? null };
}

/** The cookbooks a recipe is in that exist (a deleted one may linger in its list until it is next saved). */
export function cookbooksOf(recipe: Pick<Recipe, 'cookbookIds'>, cookbooks: Cookbook[] | null): Cookbook[] {
  return (cookbooks ?? []).filter((cookbook) => recipe.cookbookIds.includes(cookbook.id));
}

// A new recipe started from a cookbook's page goes into that cookbook once it is saved. The way there (the add page,
// an import, the form) is the same as from the overview, so it is remembered here meanwhile.
let pendingCookbook: string | null = null;

export function setPendingCookbook(id: string | null) {
  pendingCookbook = id;
}

/** The cookbook a new recipe goes into, once; cleared as it is read. */
export function takePendingCookbook(): string | null {
  const id = pendingCookbook;
  pendingCookbook = null;
  return id;
}
