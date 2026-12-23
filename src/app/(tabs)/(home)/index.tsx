import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { FilterSentence } from '@/components/recipe/FilterSentence';
import type { RecipeFilterRowsProps } from '@/components/recipe/RecipeFilterRows';
import { RecipeFiltersCard } from '@/components/recipe/RecipeFiltersCard';
import { RecipeFiltersSheet } from '@/components/recipe/RecipeFiltersSheet';
import { CollectionSheet } from '@/components/recipe/CollectionSheet';
import { QueuedLinkRow } from '@/components/recipe/QueuedLinkRow';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import { useTagSheet } from '@/components/recipe/useTagSheet';
import {
  DockedSearch,
  EmptyState,
  IconButton,
  Menu,
  MenuPopup,
  type MenuPlace,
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
import { homeCollection, spaceName, useCollections, visibleCollections } from '@/lib/collections';
import { setPendingCookbook } from '@/lib/cookbooks';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { queuedLinks } from '@/lib/atlas/fixtures';
import { openQueuedLink, removeQueuedLink, takeQueuedToast, useLinkQueueRunner, useQueuedLinks } from '@/lib/linkQueue';
import { activeFilters, anyFilter, fitsFilters, indexIngredients, ingredientKey, noFilters, type RecipeFilters } from '@/lib/recipeFilters';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allTags } from '@/lib/tags';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { useUncheckedRecipes } from '@/lib/uncheckedRecipes';
import { useShownRecipes } from '@/lib/useTranslations';
import { colors, floating as floatingSizes, motion, recipeFiltersCard, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

/** What the atlas chooses in the filters, from the made-up recipes (src/lib/atlas/fixtures.ts). */
function filterSamples(language: 'de' | 'en') {
  const garlic = ingredientKey(language === 'de' ? 'Knoblauch' : 'garlic', language);
  const chosen: RecipeFilters = { stars: 4, minutes: 60, tags: [], ingredients: [garlic] };
  return {
    chosen,
    zero: { ...chosen, minutes: 30, stars: 5 } as RecipeFilters,
    noFit: { ...chosen, tags: language === 'de' ? ['kuchen', 'für gäste', 'backen'] : ['cake', 'for guests', 'baking'] },
    typed: language === 'de' ? 'kno' : 'ga',
  };
}

export default function RecipeListScreen() {
  const compact = useCompact();
  const floating = useFloatingLayout();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  const [stored, setStored] = useState<Recipe[] | null>(null);
  // Signed in, the list is one collection or all of them; signed out (no collections) it is every recipe, as before
  const { collections, choice, choose } = useCollections();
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
  const [chosen, setChosen] = useState<RecipeFilters>(noFilters);
  // In the app's language: what is translated in place of what is written (the search cards it lacks are asked for)
  const translated = useShownRecipes(recipes);
  const tags = useMemo(() => allTags(translated ?? []), [translated]);
  const ingredients = useMemo(() => indexIngredients(translated ?? [], language), [translated, language]);
  // A tag or ingredient no recipe has any more (its last one was changed) no longer filters
  const filters = useMemo(() => activeFilters(chosen, tags, ingredients.all), [chosen, tags, ingredients]);
  const shown = useMemo(() => {
    const words = searchWords(query);
    // A search finds a recipe in its translation and as it is written
    return (translated ?? []).filter(
      (recipe, index) =>
        fitsFilters(recipe, filters, ingredients.byRecipe) &&
        (matchesRecipe(recipe, words) || (recipes?.[index] && matchesRecipe({ ...recipes[index], tags: recipe.tags }, words))),
    );
  }, [translated, recipes, query, filters, ingredients]);
  // The filters open in a sheet on a phone, and from 640px in a card under the sentence, or the sheet too where there is
  // no room for the card. Crossing 640px while they are open closes them
  const { height: windowHeight } = useWindowDimensions();
  const sentence = useRef<ComponentRef<typeof View>>(null);
  const [filterSheet, setFilterSheet] = useState(false);
  const [filterCard, setFilterCard] = useState<MenuPlace | null>(null);
  // Where the card starts, kept while it fades out, so its height doesn't change on the way
  const [cardTop, setCardTop] = useState(0);
  // Opened on a scrolled page, the page stays this long until the card has closed: with only a few recipes left it would
  // scroll back, and the sentence slide in under the card
  const [heldHeight, setHeldHeight] = useState(0);
  const restTop = useRef(0);
  const [wasCompact, setWasCompact] = useState(compact);
  if (wasCompact !== compact) {
    setWasCompact(compact);
    setFilterSheet(false);
    setFilterCard(null);
  }
  const openFilters = useCallback(() => {
    if (compact) setFilterSheet(true);
    else {
      sentence.current?.measureInWindow((x, y, _width, height) => {
        const top = y + height + spacing.xs;
        // A low window, or one a keyboard on the screen will take about half of
        if (windowHeight * (Platform.OS === 'web' ? 1 : 0.55) - top < recipeFiltersCard.leastRoom) {
          setFilterSheet(true);
          return;
        }
        const scrolled = restTop.current - y;
        setHeldHeight(scrolled > 0 ? windowHeight + 2 * scrolled : 0);
        setCardTop(top);
        setFilterCard({ top, left: x });
      });
    }
  }, [compact, windowHeight]);
  const closeFilters = () => {
    setFilterSheet(false);
    setFilterCard(null);
  };
  // Closing the card gives the keyboard's focus back to the button that opened it. Once something was chosen the sentence
  // is another button than the question was, so the browser finds nothing to go back to
  const onCardShown = useCallback((cardShown: boolean) => {
    if (cardShown) return;
    setHeldHeight(0);
    if (Platform.OS !== 'web') return;
    setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      (sentence.current as unknown as HTMLElement | null)?.querySelector<HTMLElement>('button, [role="button"]')?.focus();
    });
  }, []);
  // The atlas opens them, with made-up choices
  const samples = useMemo(() => filterSamples(language), [language]);
  const [opening, setOpening] = useState(false);
  useOnKnob(knobs.filter, (value) => {
    setChosen(value === 'chosen' || value === 'filtered' ? samples.chosen : value === 'noFit' ? samples.noFit : value === 'zero' ? samples.zero : noFilters);
    closeFilters();
    setOpening(value === 'open' || value === 'chosen' || value === 'typing' || value === 'zero' || value === 'nothing');
  });
  useEffect(() => {
    if (!opening) return;
    // Once the sentence has its place on the page
    const timer = setTimeout(() => {
      openFilters();
      setOpening(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [opening, openFilters]);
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
  // Holding a tag in the filters opens its sheet; a chosen tag follows its new name (a deleted one stops filtering by
  // itself, and filters again if Undo brings it back). The atlas holds the first.
  const chosenBefore = useRef<string[]>([]);
  const tagSheet = useTagSheet({
    kept: true,
    onRenamed: (from, to) => {
      chosenBefore.current = chosen.tags;
      if (to !== null) {
        setChosen((current) => (current.tags.includes(from) ? { ...current, tags: [...new Set(current.tags.map((tag) => (tag === from ? to : tag)))] } : current));
      }
    },
    // Undo brings back the filters as they were chosen, a merged one apart again
    onUndone: () => setChosen((current) => ({ ...current, tags: chosenBefore.current })),
    // The `tag` knob holds one
    knobs: { sheet: knobs.tag },
    knobTag: language === 'de' ? 'vegetarisch' : 'vegetarian',
  });
  // The filters go first, then the tag's sheet comes: never one sheet over another (and iOS shows no modal while one is
  // still closing)
  const holding = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(holding.current ?? undefined), []);
  const holdTag = (tag: string) => {
    closeFilters();
    holding.current = setTimeout(() => tagSheet.open(tag), Platform.OS === 'ios' ? motion.sheet : motion.back);
  };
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

  // On a phone the search is docked above the tab bar with the add button at its end; its height is kept free at the
  // list's end
  const [dock, setDock] = useState(0);
  const filterRows: RecipeFilterRowsProps = {
    filters,
    onChange: setChosen,
    tags,
    ingredients: ingredients.all,
    onHoldTag: tagSheet.editable ? holdTag : undefined,
    initialTyped: knobs.filter === 'typing' ? samples.typed : knobs.filter === 'nothing' ? 'xyz' : undefined,
  };
  const chosenNames = filters.ingredients.map((key) => ingredients.all.find((entry) => entry.key === key)?.name ?? key);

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
        // On a phone the docked line's room
        contentContainerStyle={docked ? { paddingBottom: floating.room('docked') + dock + floatingSizes.lineGap } : heldHeight ? { minHeight: heldHeight } : undefined}
        // The title shrinks into the bar as the list scrolls; with two sets of recipes it switches them
        shrinkingTitle={{ title, menu: titleMenu }}
      >
        {recipes?.length && !compact ? (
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
        ) : null}
        {recipes?.length ? (
          <View
            style={compact ? styles.sentence : styles.sentenceWide}
            // Laid out as the page opens, before it can be scrolled
            onLayout={() => sentence.current?.measureInWindow((_x, y) => {
              restTop.current = Math.max(restTop.current, y);
            })}
          >
            <FilterSentence
              ref={sentence}
              filters={filters}
              ingredientNames={chosenNames}
              onPress={openFilters}
              onClear={() => setChosen(noFilters)}
              oneLine={!compact}
            />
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
              title={query.trim() ? t('list.noMatch', { query: query.trim() }) : t('filters.none')}
              text={!query.trim() ? t('filters.noneHint') : anyFilter(filters) ? t('list.noMatchHint') : t('list.noMatchWordHint')}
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
      <SheetPresence>{filterSheet ? <RecipeFiltersSheet {...filterRows} count={shown.length} onClose={closeFilters} /> : null}</SheetPresence>
      <MenuPopup place={filterCard} onClose={closeFilters} closeLabel={t('common.close')} role="dialog" label={t('filters.ask')} onShownChange={onCardShown} style={styles.filterCard}>
        <RecipeFiltersCard {...filterRows} top={cardTop} />
      </MenuPopup>
      {tagSheet.sheet}
      {docked ? (
        <DockedSearch
          value={query}
          onChangeText={setQuery}
          placeholder={t('list.searchShort')}
          label={t('list.search')}
          clearLabel={t('list.clearSearch')}
          action={{ label: t('list.add'), onPress: addRecipe }}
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
  // Close to the first row, which keeps 8 around its photo itself (`MediaRow`), and under the search field (from 640px)
  // rather than apart from it: the page's gap between blocks is 16
  sentence: { marginBottom: -spacing.m },
  sentenceWide: { marginTop: -spacing.s, marginBottom: -spacing.m },
  filterCard: { padding: 0 },
});
