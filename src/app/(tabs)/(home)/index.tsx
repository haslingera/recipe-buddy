import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CollectionSheet } from '@/components/recipe/CollectionSheet';
import { QueuedLinkRow } from '@/components/recipe/QueuedLinkRow';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import { useTagSheet } from '@/components/recipe/useTagSheet';
import {
  ChoiceChips,
  DockedSearch,
  EmptyState,
  IconButton,
  Menu,
  RowList,
  Screen,
  type SelectionProps,
  SheetPresence,
  TextField,
  Toast,
  useCompact,
  useFloatingLayout,
  useRegisterBarActions,
} from '@/components/ui';
import { useTabsHeldAway } from '@/components/ui/floating';
import { MagnifierIcon, XIcon } from '@/components/ui/icons';
import { ChefHatDrawing, SearchPlateDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { addedByName, addedByYou, homeCollection, spaceName, useCollections, visibleCollections } from '@/lib/collections';
import { setPendingCookbook } from '@/lib/cookbooks';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { queuedLinks } from '@/lib/atlas/fixtures';
import { openQueuedLink, removeQueuedLink, takeQueuedToast, useLinkQueueRunner, useQueuedLinks } from '@/lib/linkQueue';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allTags } from '@/lib/tags';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { useUncheckedRecipes } from '@/lib/uncheckedRecipes';
import { useShownRecipes } from '@/lib/useTranslations';
import { colors, floating as floatingSizes, motion, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

export default function RecipeListScreen() {
  const compact = useCompact();
  const floating = useFloatingLayout();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  const [stored, setStored] = useState<Recipe[] | null>(null);
  // Signed in, the list is one collection or all of them; signed out (no collections) it is every recipe, as before
  const { userId, collections, choice, choose } = useCollections();
  const [choosing, setChoosing] = useState(false);
  const home = homeCollection(collections);
  // A recipe in no collection yet (made while signed out, not synced yet) is on its way into the default one
  const collectionOf = useCallback((recipe: Recipe) => recipe.collectionId ?? home?.id ?? null, [home]);
  const recipes = useMemo(
    () => (choice && stored ? stored.filter((recipe) => collectionOf(recipe) === choice.collection.id) : stored),
    [stored, choice, collectionOf],
  );
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const recipe of stored ?? []) {
      const id = collectionOf(recipe);
      if (id) result.set(id, (result.get(id) ?? 0) + 1);
    }
    return result;
  }, [stored, collectionOf]);
  // Only someone with two sets of recipes sees them: then the title names the one shown and switches
  const spaces = visibleCollections(collections, counts, choice?.collection.id ?? null);
  const switching = !!choice && spaces.length > 1;
  // Selecting several recipes: only where there is more than one to choose from
  const ids = useMemo(() => (recipes ?? []).map((recipe) => recipe.id), [recipes]);
  // The atlas opens the list with two recipes selected
  // What the page is switched to from the dev panel or the screen atlas (src/lib/knobs.ts); all real elsewhere
  const knobs = useKnobs('overview');
  useTabsHeldAway(knobs.tabs === 'away');
  const selection = useSelection(ids, knobs.selecting === 'several');
  const selected = selection.selected;
  const several = ids.length > 1;
  const actions = useRecipeActions({ list: true, onSelect: several ? selection.start : undefined });
  const title = selected
    ? t('select.count', { count: selected.size })
    : switching
      ? spaceName(choice.collection, t)
      : t('list.title');
  const titleMenu = switching && !selected ? { label: t('spaces.choose'), onPress: () => setChoosing(true) } : undefined;
  // Only while the list is open: nothing about a search is stored
  // The atlas opens it searching for the curry, or for something that isn't there
  const [query, setQuery] = useState('');
  useOnKnob(knobs.search, (value) => setQuery(value === 'typing' ? 'cur' : value === 'noMatch' ? 'lasagne' : ''));
  const [chosenTags, setChosenTags] = useState<string[]>([]);
  // In the app's language: what is translated in place of what is written (the search cards it lacks are asked for)
  const translated = useShownRecipes(recipes);
  const tags = useMemo(() => allTags(translated ?? []), [translated]);
  // A tag no recipe has any more (its last one was changed) no longer filters
  const filterTags = useMemo(() => chosenTags.filter((tag) => tags.includes(tag)), [chosenTags, tags]);
  const shown = useMemo(() => {
    const words = searchWords(query);
    // A search finds a recipe in its translation and as it is written
    return (translated ?? []).filter(
      (recipe, index) => matchesRecipe(recipe, words, filterTags) || (recipes?.[index] && matchesRecipe({ ...recipes[index], tags: recipe.tags }, words, filterTags)),
    );
  }, [translated, recipes, query, filterTags]);
  // Saved from the browser extension and not opened since
  const unchecked = useUncheckedRecipes();
  // Links added without a connection, read once there is one
  // The atlas shows made-up links in each state, and the note that one was put on the list
  const atlasQueued = knobs.links === 'waiting';
  const storedQueue = useQueuedLinks();
  const queued = useMemo(() => (atlasQueued ? queuedLinks(language) : storedQueue), [atlasQueued, language, storedQueue]);
  useLinkQueueRunner(!atlasQueued);
  const [queuedToast, setQueuedToast] = useState(false);
  useOnKnob(knobs.links, (value) => setQueuedToast(value === 'waiting'));
  useFocusEffect(
    useCallback(() => {
      if (!takeQueuedToast()) return;
      setQueuedToast(true);
      const timer = setTimeout(() => setQueuedToast(false), motion.toast);
      return () => clearTimeout(timer);
    }, []),
  );
  // Holding a filter chip opens the tag's sheet; a chosen tag follows its new name (a deleted one stops filtering by
  // itself, and filters again if Undo brings it back). The atlas holds the first.
  const chosenBefore = useRef<string[]>([]);
  const tagSheet = useTagSheet({
    kept: true,
    onRenamed: (from, to) => {
      chosenBefore.current = chosenTags;
      if (to !== null) setChosenTags((chosen) => (chosen.includes(from) ? [...new Set(chosen.map((tag) => (tag === from ? to : tag)))] : chosen));
    },
    // Undo brings back the filters as they were chosen, a merged one apart again
    onUndone: () => setChosenTags(chosenBefore.current),
    // The `tag` knob holds the first chip
    knobs: { sheet: knobs.tag },
    knobTag: language === 'de' ? 'vegetarisch' : 'vegetarian',
  });
  const holdTag = (tag: string) => (tagSheet.editable ? () => tagSheet.open(tag) : undefined);
  // One toast at a time where the toasts go: a tag's change, or a link put on the list; the one that showed last keeps
  // its words while it goes
  const queuedToastProps = { visible: queuedToast, title: t('queue.savedTitle'), text: t('queue.savedText') };
  const [lastToast, setLastToast] = useState<'tag' | 'queued'>('queued');
  const showing = tagSheet.toast.visible ? 'tag' : queuedToast ? 'queued' : lastToast;
  if (showing !== lastToast) setLastToast(showing);
  const toast = showing === 'tag' ? tagSheet.toast : queuedToastProps;
  // While selecting, the tab bar holds what can be done with the selected recipes
  const shownIds = shown.map((recipe) => recipe.id);
  const rows = useMemo(
    () => [
      ...queued.map((link) => ({ kind: 'link' as const, link })),
      ...shown.map((recipe) => ({ kind: 'recipe' as const, recipe })),
    ],
    [queued, shown],
  );
  const selectedRecipes = selected ? (translated ?? []).filter((recipe) => selected.has(recipe.id)) : [];
  useRegisterBarActions(selected ? actions.bulkActions(selectedRecipes, selection.end) : null);
  const selectAll: SelectionProps = {
    allSelected: selected ? allShownSelected(selected, shownIds) : false,
    onToggleAll: () => selection.toggleShown(shownIds),
    onCancel: selection.end,
    selectAllLabel: t('select.all'),
    selectNoneLabel: t('select.none'),
    cancelLabel: t('common.cancel'),
  };

  // On a phone the search is docked above the tab bar with the add button at its end; its height (and the tags' over
  // it) is kept free at the list's end
  const [dock, setDock] = useState({ line: 0, chips: 0 });
  const tagFilters = tags.length
    ? {
        options: tags.map((tag) => ({ key: tag, label: tag, onLongPress: holdTag(tag), longPressLabel: t('tags.holdAction') })),
        selectedKeys: filterTags,
        onSelect: (tag: string) =>
          setChosenTags(filterTags.includes(tag) ? filterTags.filter((other) => other !== tag) : [...filterTags, tag]),
      }
    : undefined;

  const load = useCallback(() => {
    // Loading again (on coming back to the list, after a change elsewhere) gives new objects even when nothing changed:
    // the ones shown are kept then, so the whole list isn't rendered again for nothing
    repository.list().then((next) => setStored((shown) => (shown && JSON.stringify(shown) === JSON.stringify(next) ? shown : next)));
  }, [repository]);

  useFocusEffect(load);
  useEffect(() => repository.subscribe(load, 'recipes'), [repository, load]);

  const addRecipe = () => {
    setPendingCookbook(null);
    router.push('/add');
  };

  // No recipes at all: nothing to search, so on a phone the page's add button takes the docked search's place (the
  // empty state has none of its own)
  const empty = Boolean(recipes && !recipes.length && !queued.length);
  const docked = compact && !empty;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title }} />
      <Screen
        // From 640px the add button is at the end of the title's line; on a phone the docked line's plus adds, or the
        // full-width button above the tab bar while there are no recipes
        action={docked ? undefined : { label: t('list.add'), onPress: addRecipe }}
        floating="bar"
        selection={selected ? selectAll : null}
        // On a phone the docked line's room, and its tags' over it
        contentContainerStyle={docked ? { paddingBottom: floating.room('bar') + dock.line + floatingSizes.lineGap + dock.chips } : undefined}
        // The title shrinks into the bar as the list scrolls; with two sets of recipes it switches them
        shrinkingTitle={{ title, menu: titleMenu }}
      >
        {recipes?.length && !compact ? (
          <View style={styles.finding}>
            <TextField
              accessibilityLabel={t('list.search')}
              placeholder={t('list.search')}
              icon={MagnifierIcon}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              inputMode="search"
              trailing={
                query ? (
                  <IconButton size="small" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={() => setQuery('')} />
                ) : undefined
              }
            />
            {tags.length ? (
              <View accessibilityRole="toolbar" accessibilityLabel={t('list.tagFilters')}>
                <ChoiceChips
                  scroll={compact}
                  options={tags.map((tag) => ({ key: tag, label: tag, onLongPress: holdTag(tag), longPressLabel: t('tags.holdAction') }))}
                  selectedKeys={filterTags}
                  onSelect={(tag) =>
                    setChosenTags(filterTags.includes(tag) ? filterTags.filter((other) => other !== tag) : [...filterTags, tag])
                  }
                />
              </View>
            ) : null}
          </View>
        ) : null}
        {/* The links waiting to be imported first, then the recipes: one list, so a hairline parts them as it parts
            any two rows */}
        {rows.length ? (
          <RowList
            items={rows}
            keyOf={(row) => (row.kind === 'link' ? `link-${row.link.id}` : row.recipe.id)}
            renderItem={(row) =>
              row.kind === 'link' ? (
                <QueuedLinkRow link={row.link} onOpen={() => openQueuedLink(row.link)} onRemove={() => removeQueuedLink(row.link.id)} />
              ) : (
                <RecipeRow
                  recipe={row.recipe}
                  unchecked={unchecked.includes(row.recipe.id)}
                  addedBy={addedByName(row.recipe, collections, userId)}
                  addedByYou={addedByYou(row.recipe, collections, userId)}
                  onPress={() => (selected ? selection.toggle(row.recipe.id) : router.push(`/recipe/${row.recipe.id}`))}
                  selected={selected ? selected.has(row.recipe.id) : undefined}
                  onLongPress={several ? () => selection.start(row.recipe.id) : undefined}
                  menu={
                    <Menu
                      size="small"
                      tone="muted"
                      label={t('select.rowActions', { title: row.recipe.title })}
                      closeLabel={t('common.close')}
                      actions={actions.rowActions(row.recipe)}
                    />
                  }
                />
              )
            }
          />
        ) : null}
        {recipes?.length && !shown.length ? (
          <View accessibilityLiveRegion="polite">
            <EmptyState
              drawing={SearchPlateDrawing}
              title={query.trim() ? t('list.noMatch', { query: query.trim() }) : t('list.noMatchTags')}
              text={!query.trim() ? t('list.noMatchTagsHint') : filterTags.length ? t('list.noMatchHint') : t('list.noMatchWordHint')}
            />
          </View>
        ) : null}
        {empty ? (
          <EmptyState
            drawing={ChefHatDrawing}
            title={t('list.emptyTitle')}
            text={t('list.emptyText')}
          />
        ) : null}
      </Screen>
      {actions.sheets}
      {tagSheet.sheet}
      {docked ? (
        <DockedSearch
          value={query}
          onChangeText={setQuery}
          placeholder={t('list.searchShort')}
          label={t('list.search')}
          clearLabel={t('list.clearSearch')}
          action={{ label: t('list.add'), onPress: addRecipe }}
          filters={tagFilters}
          away={Boolean(selected)}
          above={<Toast {...toast} inBar="row" />}
          onHeight={setDock}
        />
      ) : (
        <Toast {...toast} floating="action" />
      )}
      <SheetPresence>
        {choosing && choice ? (
          <CollectionSheet
            collections={spaces}
            shownId={choice.collection.id}
            counts={counts}
            onChoose={choose}
            onClose={() => setChoosing(false)}
          />
        ) : null}
      </SheetPresence>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.frame },
  // The search and its chips 16 apart, and the first row's photo 32 under them, as far as the search is under the sheet's
  // edge (`sheetTopRoom` from 640px, the only widths with this field): the page's gap between blocks (16) and the room
  // the row keeps around its photo (`MediaRow`, 8) make 24 of it
  finding: { gap: spacing.l, marginBottom: spacing.xxl - spacing.l - spacing.s },
});
