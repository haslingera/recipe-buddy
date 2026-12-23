import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { CollectionPickerSheet } from '@/components/recipe/CollectionPickerSheet';
import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { CookbooksPickerSheet } from '@/components/recipe/CookbooksPickerSheet';
import { DeleteRecipeSheet } from '@/components/recipe/DeleteRecipeSheet';
import { SendRecipeSheet } from '@/components/recipe/SendRecipeSheet';
import { haptics, Toast, type BarAction, type MenuAction, SheetPresence } from '@/components/ui';
import { BookIcon, CheckCircleIcon, CopyIcon, MoveToFolderIcon, PencilSimpleIcon, ShareIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { canEdit, type Collection, homeCollection, spaceName, useCollections, visibleCollections } from '@/lib/collections';
import { useCookbooks } from '@/lib/cookbooks';
import { useOpened, WhenOpened } from '@/lib/useOpened';
import { motion } from '@/theme';
import type { Cookbook, Recipe } from '@/types/recipe';

type Options = {
  /** The cookbook the list belongs to: its rows offer "Remove from cookbook", and the selection's bar "Remove". */
  cookbook?: Cookbook | null;
  /** After the recipe of a single action was deleted (the recipe page goes back to where it came from). */
  onDeleted?: () => void;
  /** After a copy was made (the recipe page opens it). */
  onCopied?: (copyId: string) => void;
  /** "Select multiple" in a row's menu starts selecting with that recipe; without it the menu doesn't offer it. */
  onSelect?: (id: string) => void;
  /** The page is a list with an add button: on a phone the toast takes that button's row (`Toast floating="action"`). */
  list?: boolean;
};

/** The sheets the recipe page can open from outside its menu (its `sheet` knob). */
export type RecipeSheet = 'send' | 'delete' | 'cookbooks' | 'cookbooksNoMatch' | 'cookbooksNone' | 'cookbooksSeveral';
/** What the cookbooks sheet shows instead of what is there (the screen atlas). */
type CookbooksSample = 'noMatch' | 'none';

type Open =
  | { kind: 'cookbooks'; recipes: Recipe[]; made?: string; sample?: CookbooksSample; opening?: number }
  | { kind: 'newCookbook'; recipes: Recipe[]; name: string; opening: number }
  | { kind: 'move' | 'copy'; recipes: Recipe[] }
  | { kind: 'delete'; recipes: Recipe[] }
  | { kind: 'send'; recipe: Recipe };

/**
 * What can be done with a recipe from its menu (the recipe page's "⋯", or a row's in a list) and with several selected
 * in a list (the tab bar's actions while selecting): the menu actions, and the sheets and the toast they open. The
 * page puts `sheets` in its view.
 */
export function useRecipeActions({ cookbook, onDeleted, onCopied, onSelect, list }: Options = {}) {
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const account = useAccount();
  const { collections } = useCollections();
  const { all: allCookbooks } = useCookbooks();
  // Not state of the page: opening a sheet would render the whole recipe or list again as it comes up
  const opened = useOpened<Open>();
  const setOpen = opened.set;
  // What to do once the sheet of a selection's action is done (end the selection)
  const after = useRef<(() => void) | null>(null);
  // The cookbook just made in the sheet for a new one, for the list it goes back to
  const made = useRef<string | undefined>(undefined);
  // The two sheets take turns, quicker than one is gone: each opening is a sheet of its own (its `key`), or the one
  // still leaving would come back with what was in it, its Create already pressed
  const openings = useRef(0);
  const [toast, setToast] = useState<{ title: string; text?: string } | null>(null);
  // How many recipes each collection has here, so an empty one left behind isn't offered as a place to move to
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  // Every recipe as stored, so a sheet works with what a recipe is in now (a cookbook made a moment ago)
  const [stored, setStored] = useState<Recipe[]>([]);

  useEffect(() => {
    const count = () =>
      repository.list().then((list) => {
        const result = new Map<string, number>();
        for (const other of list) if (other.collectionId) result.set(other.collectionId, (result.get(other.collectionId) ?? 0) + 1);
        setCounts(result);
        setStored(list);
      });
    count();
    return repository.subscribe(count, 'recipes');
  }, [repository]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), motion.toast);
    return () => clearTimeout(timer);
  }, [toast]);

  const home = homeCollection(collections);
  // A recipe in no collection yet (not synced) is on its way into the default one
  const place = useCallback((collectionId: string | null) => collectionId ?? home?.id ?? null, [home]);

  /** Where a recipe is, and where it may go: with two sets of recipes it can move or be copied to the other. */
  function context(recipe: Recipe) {
    const inside = collections?.find((collection) => collection.id === place(recipe.collectionId)) ?? null;
    const targets = visibleCollections(collections, counts, inside?.id ?? null).filter(
      (collection) => collection.id !== inside?.id && canEdit(collection),
    );
    return {
      inside,
      targets,
      only: targets.length === 1 ? targets[0] : null,
      movable: !!inside && canEdit(inside) && targets.length > 0,
      // In a collection the account may only view, the recipe is read only: copying it out (or sending it) is all there is
      editable: !inside || canEdit(inside),
    };
  }

  // Its cookbooks are those of the collection it is in
  const cookbooksFor = (recipe: Recipe) => (allCookbooks ?? []).filter((other) => place(other.collectionId) === place(recipe.collectionId));

  const fresh = (recipes: Recipe[]) => recipes.map((recipe) => stored.find((other) => other.id === recipe.id) ?? recipe);

  const end = () => {
    after.current?.();
    after.current = null;
  };
  const close = () => {
    setOpen(null);
    end();
  };

  async function moveTo(recipes: Recipe[], collection: Collection) {
    haptics.success();
    for (const recipe of recipes) await repository.move(recipe.id, collection.id);
    setToast({
      title: recipes.length === 1 ? t('select.movedRecipe') : t('select.movedRecipes', { count: recipes.length }),
      text: spaceName(collection, t),
    });
    end();
  }

  async function copyTo(recipe: Recipe, collection: Collection) {
    haptics.success();
    const copyId = await repository.copy(recipe.id, collection.id);
    if (copyId) (onCopied ?? ((id: string) => router.push(`/recipe/${id}`)))(copyId);
  }

  async function removeFromCookbook(recipes: Recipe[]) {
    if (!cookbook) return;
    for (const recipe of recipes) await repository.setCookbooks(recipe.id, recipe.cookbookIds.filter((id) => id !== cookbook.id));
    setToast({
      title: recipes.length === 1 ? t('select.removedRecipe') : t('select.removedRecipes', { count: recipes.length }),
      text: cookbook.name,
    });
    end();
  }

  /** The actions of one recipe's menu. */
  function rowActions(recipe: Recipe): MenuAction[] {
    const { targets, only, movable, editable } = context(recipe);
    const sendable = account.status === 'signedIn';
    // In groups (`MenuAction.group`): what can be done with it, then taking it away (`group: 'destructive'`)
    return [
      ...(editable ? [{ label: t('detail.edit'), icon: PencilSimpleIcon, onPress: () => router.push(`/recipe/edit/${recipe.id}`) }] : []),
      ...(onSelect ? [{ label: t('select.action'), icon: CheckCircleIcon, onPress: () => onSelect(recipe.id) }] : []),
      ...(editable ? [{ label: t('cookbooks.addTo'), icon: BookIcon, onPress: () => setOpen({ kind: 'cookbooks', recipes: [recipe] }) }] : []),
      ...(sendable ? [{ label: t('send.action'), icon: ShareIcon, onPress: () => setOpen({ kind: 'send', recipe }) }] : []),
      ...(movable
        ? [{
            label: only ? t('spaces.moveTo', { name: spaceName(only, t) }) : t('collections.move'),
            icon: MoveToFolderIcon,
           
            onPress: () => (only ? moveTo([recipe], only) : setOpen({ kind: 'move', recipes: [recipe] })),
          }]
        : []),
      ...(targets.length
        ? [{
            label: only ? t('spaces.copyTo', { name: spaceName(only, t) }) : t('collections.copy'),
            icon: CopyIcon,
           
            onPress: () => (only ? copyTo(recipe, only) : setOpen({ kind: 'copy', recipes: [recipe] })),
          }]
        : []),
      // Taking it out of the cookbook sits with Delete: both take it off this page, but only Delete is cherry
      ...(cookbook && editable
        ? [{ label: t('select.removeFromCookbook'), icon: XIcon, group: 'destructive', onPress: () => removeFromCookbook([recipe]) }]
        : []),
      ...(editable
        ? [{
            label: t('detail.delete'),
            icon: TrashIcon,
            onPress: () => {
              haptics.warning();
              setOpen({ kind: 'delete', recipes: [recipe] });
            },
            destructive: true,
          }]
        : []),
    ];
  }

  /**
   * What the tab bar offers for the selected recipes (all of one collection, as a list shows one), every one a verb.
   * `done` ends the selection once an action is through.
   */
  function bulkActions(recipes: Recipe[], done: () => void): BarAction[] {
    const first = recipes[0];
    const { only, movable, editable } = first ? context(first) : { only: null, movable: false, editable: true };
    const none = recipes.length === 0;
    const start = (next: Open) => {
      after.current = done;
      setOpen(next);
    };
    if (!editable) return [];
    return [
      ...(cookbook
        ? [{
            key: 'remove',
            label: t('select.remove'),
            icon: XIcon,
            disabled: none,
            onPress: () => {
              after.current = done;
              removeFromCookbook(recipes);
            },
          }]
        : []),
      { key: 'cookbooks', label: t('select.addToCookbook'), icon: BookIcon, disabled: none, onPress: () => start({ kind: 'cookbooks', recipes }) },
      ...(movable && !cookbook
        ? [{
            key: 'move',
            label: t('select.move'),
            icon: MoveToFolderIcon,
            disabled: none,
            onPress: () => {
              after.current = done;
              if (only) moveTo(recipes, only);
              else setOpen({ kind: 'move', recipes });
            },
          }]
        : []),
      {
        key: 'delete',
        label: t('select.delete'),
        icon: TrashIcon,
        destructive: true,
        disabled: none,
        onPress: () => {
          haptics.warning();
          start({ kind: 'delete', recipes });
        },
      },
    ];
  }

  // A sheet opened from outside the menu: the recipe page's sheet knob (src/lib/knobs.ts)
  const openSheet = useCallback((kind: RecipeSheet, recipe: Recipe) => {
    if (kind === 'send') setOpen({ kind: 'send', recipe });
    else if (kind === 'cookbooksNoMatch') setOpen({ kind: 'cookbooks', recipes: [recipe], sample: 'noMatch' });
    else if (kind === 'cookbooksNone') setOpen({ kind: 'cookbooks', recipes: [recipe], sample: 'none' });
    // The recipe and one in no cookbook
    else if (kind === 'cookbooksSeveral') setOpen({ kind: 'cookbooks', recipes: [recipe, { ...recipe, id: 'sample', cookbookIds: [] }] });
    else setOpen({ kind, recipes: [recipe] });
  }, [setOpen]);

  const sheetsFor = (open: Open | null) => (
    <>
      <SheetPresence>
        {/* Once the cookbooks are read: the sheet starts from what is ticked as it opens */}
        {open?.kind === 'cookbooks' && allCookbooks ? (
          <CookbooksSheet
            key={open.opening}
            recipes={fresh(open.recipes)}
            cookbooks={open.sample === 'none' ? [] : cookbooksFor(open.recipes[0])}
            made={open.made}
            query={open.sample === 'noMatch' ? 'Pizza' : undefined}
            onNew={(name) => {
              made.current = undefined;
              setOpen({ kind: 'newCookbook', recipes: open.recipes, name, opening: (openings.current += 1) });
            }}
            onClose={close}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {open?.kind === 'newCookbook' ? (
          <CookbookSheet
            key={open.opening}
            initialName={open.name}
            onSave={async (input) => {
              const id = await repository.createCookbook(input, place(open.recipes[0].collectionId));
              made.current = id;
              for (const recipe of open.recipes) {
                const now = await repository.get(recipe.id);
                if (now) await repository.setCookbooks(recipe.id, [...now.cookbookIds, id]);
              }
            }}
            onClose={() => setOpen({ kind: 'cookbooks', recipes: open.recipes, made: made.current, opening: (openings.current += 1) })}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {open?.kind === 'move' || open?.kind === 'copy' ? (
          <CollectionPickerSheet
            mode={open.kind}
            recipeTitle={open.recipes[0].title}
            count={open.recipes.length}
            from={context(open.recipes[0]).inside}
            targets={context(open.recipes[0]).targets}
            onPick={(collection) => (open.kind === 'move' ? moveTo(open.recipes, collection) : copyTo(open.recipes[0], collection))}
            onClose={() => setOpen(null)}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {open?.kind === 'delete' ? (
          <DeleteRecipeSheet
            title={open.recipes[0].title}
            count={open.recipes.length}
            onDelete={async () => {
              const several = open.recipes.length > 1;
              for (const recipe of open.recipes) await repository.remove(recipe.id);
              setOpen(null);
              end();
              if (onDeleted && !several) onDeleted();
              else setToast({ title: several ? t('select.deletedRecipes', { count: open.recipes.length }) : t('select.deletedRecipe') });
            }}
            onClose={close}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {open?.kind === 'send' && account.status === 'signedIn' ? (
          <SendRecipeSheet userId={account.userId} recipe={open.recipe} onClose={() => setOpen(null)} />
        ) : null}
      </SheetPresence>
    </>
  );

  const sheets: ReactNode = (
    <>
      <WhenOpened opened={opened}>{(open) => sheetsFor(open)}</WhenOpened>
      <Toast visible={toast !== null} title={toast?.title ?? ''} text={toast?.text} floating={list ? 'action' : 'bar'} />
    </>
  );

  return { rowActions, bulkActions, sheets, openSheet };
}

/**
 * The cookbooks one recipe or several are in, ticked at once. With several, a cookbook only some of them are in shows a
 * dash; ticking it puts all of them in, unticking takes all of them out.
 */
type CookbooksSheetProps = {
  recipes: Recipe[];
  cookbooks: Cookbook[];
  /** The cookbook just made for them: they are in it, even if the recipes here don't know yet. */
  made?: string;
  query?: string;
  onNew: (name: string) => void;
  onClose: () => void;
};

function CookbooksSheet({ recipes, cookbooks, made, query, onNew, onClose }: CookbooksSheetProps) {
  const repository = useRecipeRepository();
  // Each recipe's cookbooks as the ticks leave them, so quick ticks in a row build on each other
  const current = useRef(new Map(recipes.map((recipe) => [recipe.id, made && !recipe.cookbookIds.includes(made) ? [...recipe.cookbookIds, made] : recipe.cookbookIds])));
  const inAll = cookbooks.filter((cookbook) => cookbook.id === made || recipes.every((recipe) => recipe.cookbookIds.includes(cookbook.id))).map((cookbook) => cookbook.id);
  const inSome = cookbooks
    .filter((cookbook) => !inAll.includes(cookbook.id) && recipes.some((recipe) => recipe.cookbookIds.includes(cookbook.id)))
    .map((cookbook) => cookbook.id);

  return (
    <CookbooksPickerSheet
      cookbooks={cookbooks}
      selected={inAll}
      mixed={inSome}
      count={recipes.length}
      made={made}
      initialQuery={query}
      onChange={(_, { id, on }) => {
        for (const recipe of recipes) {
          const ids = current.current.get(recipe.id) ?? [];
          const next = on ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((other) => other !== id);
          current.current.set(recipe.id, next);
          repository.setCookbooks(recipe.id, next);
        }
      }}
      onNew={onNew}
      onClose={onClose}
    />
  );
}
