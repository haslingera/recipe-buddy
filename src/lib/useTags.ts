// The tags of the recipes shown, and changing one on all of them (the Tags page, and the sheet a held tag opens).
// The pure part, which recipe gets which tags, is `changeTag` in `src/lib/tags.ts`.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { canEdit, homeCollection, useCollections, type Collection } from '@/lib/collections';
import { changeTag, cleanTag, revertTagChanges, tagCounts, type AppliedTagChange, type TagChange, type TagCount } from '@/lib/tags';
import { shownIn } from '@/lib/translation';
import { useShownRecipes } from '@/lib/useTranslations';
import type { Recipe } from '@/types/recipe';

type TagRecipes = {
  /** The recipes of the set shown, as stored; null while loading. */
  recipes: Recipe[] | null;
  /** Their tags as shown (translated where they are), A to Z, with counts. */
  tags: TagCount[] | null;
  /** The set shown, signed in; null signed out (no sets). */
  collection: Collection | null;
  /** False for a set the person may only view. */
  editable: boolean;
  /** Reads the recipes again, resolving once they are in. */
  reload: () => Promise<void>;
};

/**
 * The recipes whose tags are managed: those of the set the overview shows (with two sets, the one chosen; signed out,
 * every recipe), the same set the overview's tag chips come from. `shown` false counts the tags as stored, without
 * asking for translations (the Settings row only says how many there are); `'kept'` shows the translations already
 * there without asking for more (a page that asks for its own, the overview and a recipe page, so they aren't asked
 * twice). `of` takes the set of that recipe instead (a recipe page, whose recipe may be in another set than the one the
 * overview shows). Signed in, nothing is changeable until the set is known: never every set's recipes at once.
 */
export function useTagRecipes({ shown: translated = true, of }: { shown?: boolean | 'kept'; of?: Pick<Recipe, 'collectionId'> } = {}): TagRecipes {
  const repository = useRecipeRepository();
  const { language } = useLanguage();
  const { collections, choice, userId } = useCollections();
  const [stored, setStored] = useState<Recipe[] | null>(null);
  const home = homeCollection(collections);

  const load = useCallback(
    () => repository.list().then((next) => setStored((shown) => (shown && JSON.stringify(shown) === JSON.stringify(next) ? shown : next))),
    [repository],
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useEffect(() => repository.subscribe(load, 'recipes'), [repository, load]);

  const ofId = of ? (of.collectionId ?? home?.id ?? null) : undefined;
  const collection = ofId !== undefined ? (collections?.find((other) => other.id === ofId) ?? null) : (choice?.collection ?? null);
  // Signed in without the set known (the sets still loading, or the recipe's not among them): nothing yet
  const unknown = userId !== null && !collection;
  const recipes = useMemo(
    () => (unknown || !stored ? null : collection ? stored.filter((recipe) => (recipe.collectionId ?? home?.id ?? null) === collection.id) : stored),
    [stored, collection, home, unknown],
  );
  const asked = useShownRecipes(translated === true ? recipes : null);
  const kept = useMemo(() => (translated === 'kept' && recipes ? recipes.map((recipe) => shownIn(recipe, language)) : null), [translated, recipes, language]);
  const counted = translated === true ? asked : translated === 'kept' ? kept : recipes;
  const tags = useMemo(() => (counted ? tagCounts(counted, language) : null), [counted, language]);
  return { recipes, tags, collection, editable: !unknown && (!collection || canEdit(collection)), reload: load };
}

/** What a change did, for its toast and its Undo. */
export type TagOutcome = { kind: 'renamed' | 'merged' | 'deleted'; from: string; to: string | null; applied: AppliedTagChange[] };

/** Renaming, merging and deleting a tag on every one of `recipes` that has it, and undoing that. */
export function useTagChanges(recipes: Recipe[] | null, tags: TagCount[] | null) {
  const repository = useRecipeRepository();
  const { language } = useLanguage();

  const write = useCallback(
    async (changes: TagChange[], before: Recipe[]) => {
      const applied: AppliedTagChange[] = [];
      for (const change of changes) {
        const recipe = before.find((other) => other.id === change.id);
        // A recipe changed meanwhile (a sync) is left as it is
        try {
          if (recipe && (await repository.setTags(change.id, change.basedOn, change.tags, change.translations))) {
            applied.push({ ...change, before: { tags: recipe.tags, translations: recipe.translations } });
          }
        } catch (error) {
          // Stopped half way: what was changed is handed back, so it can be undone
          if (!applied.length) throw error;
          console.warn('Changing the tags stopped half way', error);
          break;
        }
      }
      return applied;
    },
    [repository],
  );

  /** `to` null deletes the tag. */
  const change = useCallback(
    async (from: string, to: string | null): Promise<TagOutcome | null> => {
      if (!recipes) return null;
      const changes = changeTag(recipes, language, from, to);
      if (!changes.length) return null;
      const merging = to !== null && !!tags?.some((other) => other.tag === cleanTag(to));
      const applied = await write(changes, recipes);
      return { kind: to === null ? 'deleted' : merging ? 'merged' : 'renamed', from, to: to === null ? null : cleanTag(to), applied };
    },
    [recipes, tags, language, write],
  );

  const undo = useCallback(
    async (outcome: Pick<TagOutcome, 'applied'>) => {
      const current = await repository.list();
      for (const change of revertTagChanges(current, outcome.applied)) {
        await repository.setTags(change.id, change.basedOn, change.tags, change.translations);
      }
    },
    [repository],
  );

  return { change, write, undo };
}
