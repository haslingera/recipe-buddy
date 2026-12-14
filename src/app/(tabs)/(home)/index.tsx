import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CollectionSheet } from '@/components/recipe/CollectionSheet';
import { QueuedLinkRow } from '@/components/recipe/QueuedLinkRow';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import {
  Card,
  ChoiceChips,
  DockedSearch,
  EmptyState,
  FloatingAction,
  IconButton,
  Menu,
  PageHeader,
  pageScroll,
  RowList,
  Screen,
  SelectionControls,
  type SelectionProps,
  SheetCentre,
  SheetPresence,
  Text,
  TextField,
  Toast,
  useCollapsingTitle,
  useCompact,
  useFloatingLayout,
  useRegisterBarActions,
  useWindowWidth,
} from '@/components/ui';
import { ChefHatFaceIcon, MagnifierIcon, XIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { addedByName, addedByYou, homeCollection, spaceName, useCollections, visibleCollections } from '@/lib/collections';
import { setPendingCookbook } from '@/lib/cookbooks';
import { atlasScene } from '@/lib/atlas/frame';
import { queuedLinks } from '@/lib/atlas/fixtures';
import { openQueuedLink, removeQueuedLink, takeQueuedToast, useLinkQueueRunner, useQueuedLinks } from '@/lib/linkQueue';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allTags } from '@/lib/tags';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { useShownRecipes } from '@/lib/useTranslations';
import { colors, floating as floatingSizes, labelGap, motion, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

export default function RecipeListScreen() {
  const width = useWindowWidth();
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
  const [atlasSelect] = useState(() => atlasScene('select'));
  const selection = useSelection(ids, atlasSelect);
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
  const [query, setQuery] = useState(() => (atlasScene('search') ? 'cur' : atlasScene('noMatch') ? 'lasagne' : ''));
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
  // Links added without a connection, read once there is one
  // The atlas shows made-up links in each state, and the note that one was put on the list
  const [atlasQueued] = useState(() => atlasScene('queued'));
  const storedQueue = useQueuedLinks();
  const queued = useMemo(() => (atlasQueued ? queuedLinks(language) : storedQueue), [atlasQueued, language, storedQueue]);
  useLinkQueueRunner(!atlasQueued);
  const [queuedToast, setQueuedToast] = useState(atlasQueued);
  useFocusEffect(
    useCallback(() => {
      if (!takeQueuedToast()) return;
      setQueuedToast(true);
      const timer = setTimeout(() => setQueuedToast(false), motion.toast);
      return () => clearTimeout(timer);
    }, []),
  );
  // While selecting, the tab bar holds what can be done with the selected recipes
  const shownIds = shown.map((recipe) => recipe.id);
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
        options: tags.map((tag) => ({ key: tag, label: tag })),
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
  // The list has no back button
  const collapsing = useCollapsingTitle({ back: false });
  useEffect(() => repository.subscribe(load, 'recipes'), [repository, load]);

  const addRecipe = () => {
    setPendingCookbook(null);
    router.push('/add');
  };

  // The list itself: the same on a phone (on the roomy title's sheet) and from 640px
  const list = (
    <>
      {queued.length ? (
        <RowList
          items={queued}
          keyOf={(link) => link.id}
          renderItem={(link) => (
            <QueuedLinkRow link={link} onOpen={() => openQueuedLink(link)} onRemove={() => removeQueuedLink(link.id)} />
          )}
        />
      ) : null}
      {recipes?.length && !shown.length ? (
        <View style={styles.noMatch} accessibilityLiveRegion="polite">
          <Text variant="bodyStrong">{query.trim() ? t('list.noMatch', { query: query.trim() }) : t('list.noMatchTags')}</Text>
        </View>
      ) : null}
      {shown.length ? (
        <RowList
          items={shown}
          keyOf={(recipe) => recipe.id}
          renderItem={(recipe) => (
            <RecipeRow
              recipe={recipe}
              addedBy={addedByName(recipe, collections, userId)}
              addedByYou={addedByYou(recipe, collections, userId)}
              onPress={() => (selected ? selection.toggle(recipe.id) : router.push(`/recipe/${recipe.id}`))}
              selected={selected ? selected.has(recipe.id) : undefined}
              onLongPress={several ? () => selection.start(recipe.id) : undefined}
              menu={
                <Menu
                  size="small"
                  tone="muted"
                  label={t('select.rowActions', { title: recipe.title })}
                  closeLabel={t('common.close')}
                  actions={actions.rowActions(recipe)}
                />
              }
            />
          )}
        />
      ) : null}
      {recipes && !recipes.length && !queued.length ? (
        compact ? (
          // On the sheet, which is already the paper, centred in it
          <SheetCentre>
            <EmptyState icon={ChefHatFaceIcon} title={t('list.emptyTitle')} text={t('list.emptyText')} />
          </SheetCentre>
        ) : (
          <Card>
            <EmptyState icon={ChefHatFaceIcon} title={t('list.emptyTitle')} text={t('list.emptyText')} />
          </Card>
        )
      ) : null}
    </>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title,
          // On a phone the page draws its own bar (`Screen roomy`); from 640px the title is in the content
        }}
      />
      {compact ? (
        <Screen
          floating="bar"
          selection={selected ? selectAll : null}
          // The docked line's room (and the tags' over it) at the sheet's end
          contentContainerStyle={{ paddingBottom: floating.room('bar') + dock.line + floatingSizes.lineGap + dock.chips }}
          // The title stands on the list's sheet and folds into the page's bar; with two sets of recipes it switches them
          roomy={{ title, menu: titleMenu, startFolded: atlasScene('folded') }}
        >
          {list}
        </Screen>
      ) : (
        <>
          {collapsing.bar}
          <ScrollView
            contentInsetAdjustmentBehavior="automatic"
            // With the search's keyboard up, the first tap on a result opens it
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.list,
              {
                paddingTop: pageTopPadding(width),
                paddingBottom: floating.room('action'),
              },
            ]}
            {...pageScroll}
            {...collapsing.scrollProps}
          >
            {collapsing.wrap(<PageHeader title={title} titleMenu={titleMenu} />)}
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
                      options={tags.map((tag) => ({ key: tag, label: tag }))}
                      selectedKeys={filterTags}
                      onSelect={(tag) =>
                        setChosenTags(filterTags.includes(tag) ? filterTags.filter((other) => other !== tag) : [...filterTags, tag])
                      }
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
            {list}
            {/* Part of the page: from 640px on the title's line, scrolling with it (on a phone the tab bar draws it) */}
            {/* Part of the page from 640px: on the title's line, scrolling with it. On a phone the docked line's plus adds */}
            {collapsing.wrap(selected ? <SelectionControls {...selectAll} /> : compact ? null : <FloatingAction label={t('list.add')} onPress={addRecipe} />)}
          </ScrollView>
        </>
      )}
      {actions.sheets}
      {compact ? (
        <DockedSearch
          value={query}
          onChangeText={setQuery}
          placeholder={t('list.searchShort')}
          label={t('list.search')}
          clearLabel={t('list.clearSearch')}
          action={{ label: t('list.add'), onPress: addRecipe }}
          filters={tagFilters}
          away={Boolean(selected)}
          above={<Toast visible={queuedToast} inBar="row" title={t('queue.savedTitle')} text={t('queue.savedText')} />}
          onHeight={setDock}
        />
      ) : (
        <Toast visible={queuedToast} title={t('queue.savedTitle')} text={t('queue.savedText')} floating="action" />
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
  screen: { flex: 1, backgroundColor: colors.background },
  finding: { gap: spacing.m, paddingBottom: spacing.xs },
  noMatch: { gap: labelGap, paddingTop: spacing.s },
  list: {
    width: '100%',
    maxWidth: pageWidth,
    alignSelf: 'center',
    padding: pagePadding,
    gap: spacing.m,
    paddingBottom: 48,
  },
});
