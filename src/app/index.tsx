import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CollectionSheet } from '@/components/recipe/CollectionSheet';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import {
  Appear,
  BarTitleButton,
  Card,
  ChoiceChips,
  EmptyState,
  HeaderActions,
  IconButton,
  PageHeader,
  pageScroll,
  RowList,
  Text,
  TextField,
  TextLink,
  useCollapsingTitle,
  useCompact,
  useScreenVisit,
} from '@/components/ui';
import { BookIcon, ChefHatIcon, MagnifierIcon, PlusIcon, SlidersHorizontalIcon, XIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { addedByName, homeCollection, spaceName, useCollections, visibleCollections } from '@/lib/collections';
import { setPendingCookbook } from '@/lib/cookbooks';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allTags } from '@/lib/tags';
import { colors, labelGap, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

export default function RecipeListScreen() {
  const { width } = useWindowDimensions();
  const compact = useCompact();
  const repository = useRecipeRepository();
  const { t } = useLanguage();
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
  const title = switching ? spaceName(choice.collection, t) : t('list.title');
  const titleMenu = switching ? { label: t('spaces.choose'), onPress: () => setChoosing(true) } : undefined;
  // Only while the list is open: nothing about a search is stored
  const [query, setQuery] = useState('');
  const [chosenTags, setChosenTags] = useState<string[]>([]);
  const tags = useMemo(() => allTags(recipes ?? []), [recipes]);
  // A tag no recipe has any more (its last one was changed) no longer filters
  const filterTags = useMemo(() => chosenTags.filter((tag) => tags.includes(tag)), [chosenTags, tags]);
  const shown = useMemo(() => {
    const words = searchWords(query);
    return (recipes ?? []).filter((recipe) => matchesRecipe(recipe, words, filterTags));
  }, [recipes, query, filterTags]);
  const clearSearch = () => {
    setQuery('');
    setChosenTags([]);
  };

  const load = useCallback(() => {
    repository.list().then(setStored);
  }, [repository]);

  useFocusEffect(load);
  const visit = useScreenVisit();
  // The list has no back button
  const collapsing = useCollapsingTitle({ back: false });
  useEffect(() => repository.subscribe(load), [repository, load]);

  const addRecipe = () => {
    setPendingCookbook(null);
    router.push('/add');
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title,
          // On a phone the title is in the bar, so there it is the button that switches collections
          ...(compact && titleMenu ? { headerTitle: () => <BarTitleButton title={title} label={titleMenu.label} onPress={titleMenu.onPress} /> } : null),
          headerRight: () => (
            <HeaderActions>
              <IconButton icon={SlidersHorizontalIcon} label={t('settings.title')} onPress={() => router.push('/settings')} />
              <IconButton icon={BookIcon} label={t('cookbooks.open')} onPress={() => router.push('/cookbooks')} />
              {/* On a phone the title row is gone, so the add action is here, after settings. Only once there are recipes */}
              {compact && recipes?.length ? <IconButton icon={PlusIcon} label={t('list.add')} onPress={addRecipe} filled /> : null}
            </HeaderActions>
          ),
        }}
      />
      {collapsing.bar}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.list, { paddingTop: pageTopPadding(width) }]}
        {...pageScroll}
        {...collapsing.scrollProps}
      >
        {collapsing.wrap(
        <PageHeader
          title={title}
          titleMenu={titleMenu}
          // While the list is empty, the button in the empty state takes over
          action={recipes?.length ? { label: t('list.add'), shortLabel: t('list.addShort'), onPress: addRecipe } : undefined}
        />,
        )}
        {recipes?.length ? (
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
              trailing={query ? <IconButton size="small" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={() => setQuery('')} /> : undefined}
            />
            {tags.length ? (
              <View accessibilityRole="toolbar" accessibilityLabel={t('list.tagFilters')}>
                <ChoiceChips
                  scroll={compact}
                  options={tags.map((tag) => ({ key: tag, label: tag }))}
                  selectedKeys={filterTags}
                  onSelect={(tag) => setChosenTags(filterTags.includes(tag) ? filterTags.filter((other) => other !== tag) : [...filterTags, tag])}
                />
              </View>
            ) : null}
          </View>
        ) : null}
        {recipes?.length && !shown.length ? (
          <View style={styles.noMatch} accessibilityLiveRegion="polite">
            <Text variant="bodyStrong">{query.trim() ? t('list.noMatch', { query: query.trim() }) : t('list.noMatchTags')}</Text>
            <Text variant="hint">
              {t('list.noMatchHint')} <TextLink label={t('list.clearAll')} onPress={clearSearch} />.
            </Text>
          </View>
        ) : null}
        {shown.length ? (
          <RowList
            items={shown}
            keyOf={(recipe) => recipe.id}
            // Rows come in one after the other each time the list shows
            replay={visit}
            renderItem={(recipe) => (
              <RecipeRow
                recipe={recipe}
                addedBy={addedByName(recipe, collections, userId)}
                onPress={() => router.push(`/recipe/${recipe.id}`)}
              />
            )}
          />
        ) : null}
        {recipes && !recipes.length ? (
          <Appear replay={visit}>
            <Card>
              <EmptyState
                icon={ChefHatIcon}
                title={t('list.emptyTitle')}
                text={t('list.emptyText')}
                action={{ label: t('list.add'), icon: PlusIcon, onPress: addRecipe }}
              />
            </Card>
          </Appear>
        ) : null}
      </ScrollView>
      {choosing && choice ? (
        <CollectionSheet
          collections={spaces}
          shownId={choice.collection.id}
          counts={counts}
          onChoose={choose}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  finding: { gap: spacing.m, paddingBottom: spacing.xs },
  noMatch: { gap: labelGap, paddingTop: spacing.s },
  list: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});
