import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddRecipesSheet } from '@/components/recipe/AddRecipesSheet';
import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { DeleteCookbookSheet } from '@/components/recipe/DeleteCookbookSheet';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import {
  EmptyState,
  HeaderActions,
  IconButton,
  Menu,
  PageHeader,
  RowList,
  Screen,
  selectionBarOptions,
  type SelectionProps,
  Text,
  TextField,
  Toast,
  useCompact,
  useRegisterBarActions,
  SheetPresence,
  useWindowWidth,
} from '@/components/ui';
import { pageBarDefaults } from '@/components/navigation/headerButtons';
import { MagnifierIcon, PencilSimpleIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { EmptyPlateDrawing, OpenBookDrawing, SearchPlateDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { addedByName, addedByYou, homeCollection, useCollections } from '@/lib/collections';
import { setPendingCookbook, useCookbooks } from '@/lib/cookbooks';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { useShownRecipes } from '@/lib/useTranslations';
import { controlHeight, labelGap, motion, spacing, textStyles, titleGap } from '@/theme';
import type { Recipe } from '@/types/recipe';

/** A cookbook: its name and line, then its recipes. A recipe added from here goes into it. */
export default function CookbookScreen() {
  const compact = useCompact();
  const width = useWindowWidth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const { all } = useCookbooks();
  const { collections, userId } = useCollections();
  const cookbook = all?.find((other) => other.id === id);
  // Every recipe, for choosing which to add, in the app's language
  const [stored, setStored] = useState<Recipe[] | null>(null);
  const translated = useShownRecipes(stored);
  const everyRecipe = useMemo(() => translated ?? [], [translated]);
  const recipes = useMemo(() => (translated ? translated.filter((recipe) => recipe.cookbookIds.includes(id)) : null), [translated, id]);
  // What the page is switched to from the dev panel or the screen atlas (src/lib/knobs.ts)
  const knobs = useKnobs('cookbook');
  const [adding, setAdding] = useState(false);
  useOnKnob(knobs.sheet, (value) => setAdding(value === 'addRecipes'));
  // Switched to the toast after adding, which then stays
  const [added, setAdded] = useState(0);
  useOnKnob(knobs.added, (value) => setAdded(value === 'one' ? 1 : value === 'several' ? 3 : 0));
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const load = () => {
      repository.list().then(setStored);
    };
    load();
    return repository.subscribe(load, 'recipes');
  }, [repository, id]);

  const shown = useMemo(() => {
    const words = searchWords(query);
    return (recipes ?? []).filter((recipe) => matchesRecipe(recipe, words, []));
  }, [recipes, query]);
  // Selecting several recipes: only where there is more than one to choose from
  const ids = useMemo(() => (recipes ?? []).map((recipe) => recipe.id), [recipes]);
  const selection = useSelection(ids, knobs.selecting === 'several');
  const selected = selection.selected;
  const several = ids.length > 1;
  const actions = useRecipeActions({ list: true, cookbook, onSelect: several ? selection.start : undefined });
  const selectedRecipes = selected ? (recipes ?? []).filter((recipe) => selected.has(recipe.id)) : [];
  // While selecting, the tab bar holds what can be done with the selected recipes
  useRegisterBarActions(selected ? actions.bulkActions(selectedRecipes, selection.end) : null);
  const shownIds = shown.map((recipe) => recipe.id);
  const selectAll: SelectionProps = {
    allSelected: selected ? allShownSelected(selected, shownIds) : false,
    onToggleAll: () => selection.toggleShown(shownIds),
    onCancel: selection.end,
    selectAllLabel: t('select.all'),
    selectNoneLabel: t('select.none'),
    cancelLabel: t('common.cancel'),
  };

  if (all && !cookbook) {
    return (
      <Screen floating="bar">
        <EmptyState drawing={EmptyPlateDrawing} title={t('cookbooks.gone')} />
      </Screen>
    );
  }
  if (!cookbook) return null;
  // The cookbook is known at once; its recipes load a moment later. The page is there already, its rows arriving then,
  // so opening it shows no bare frame first
  const loaded = recipes !== null;
  const inIt = recipes ?? [];

  const newRecipe = () => {
    setAdding(false);
    setPendingCookbook(cookbook.id);
    router.push('/add');
  };
  // The recipes of the cookbook's collection that aren't in it yet; without any, there is only a new one to write
  const home = homeCollection(collections);
  const place = (collectionId: string | null) => collectionId ?? home?.id ?? null;
  const candidates = everyRecipe.filter((recipe) => !recipe.cookbookIds.includes(cookbook.id) && place(recipe.collectionId) === place(cookbook.collectionId));
  const addRecipe = () => (candidates.length ? setAdding(true) : newRecipe());
  const title = selected ? t('select.count', { count: selected.size }) : cookbook.name;
  const elsewhere = inIt.filter((recipe) => recipe.cookbookIds.length > 1).length;

  const menu = (
    <Menu
      label={t('detail.more')}
      closeLabel={t('common.close')}
      actions={[
        {
          label: t('cookbooks.edit'),
          icon: PencilSimpleIcon,
          onPress: () => setEditing(true),
        },
        {
          label: t('cookbooks.delete'),
          icon: TrashIcon,
          onPress: () => setDeleting(true),
          destructive: true,
        },
      ]}
    />
  );

  return (
    // While it is empty, the button in the empty state takes over
    <Screen
      floating="bar"
      action={{ label: t('list.add'), onPress: addRecipe }}
      selection={selected ? selectAll : null}
      // Its title (from 640px) and description on the frame, its recipes on the sheet
      above={
        <View style={styles.header}>
          <PageHeader title={title} trailing={selected ? undefined : menu} />
          {/* Right under the title, 4px under its line, as a line under a name: the title's own room below it (the
              header's row is taller than the title's line, and keeps the title's gap under it) is for the content */}
          {cookbook.description ? (
            <Text variant="hint" style={!compact && { marginTop: -titleGap(width) - (controlHeight - textStyles.title.lineHeight) / 2 - labelGap + spacing.xs }}>
              {cookbook.description}
            </Text>
          ) : null}
        </View>
      }
    >
      <Stack.Screen
        options={{
          title,
          // Beside the title where it is in the content; in the navigation bar on a phone
          // While selecting on a phone, the bar holds Cancel and Select all around the count
          ...selectionBarOptions(selected ? selectAll : null, compact, {
            ...pageBarDefaults,
            headerRight: compact ? () => <HeaderActions>{menu}</HeaderActions> : undefined,
          }),
        }}
      />
      {inIt.length > 5 ? (
        <TextField
          accessibilityLabel={t('cookbooks.search', { name: cookbook.name })}
          placeholder={t('cookbooks.search', { name: cookbook.name })}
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
      {inIt.length && !shown.length ? (
        <View accessibilityLiveRegion="polite">
          <EmptyState drawing={SearchPlateDrawing} title={t('list.noMatch', { query: query.trim() })} text={t('cookbooks.noMatchHint')} />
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
      {loaded && !inIt.length ? (
        <EmptyState drawing={OpenBookDrawing} title={t('cookbooks.emptyCookbookTitle')} text={t('cookbooks.emptyCookbookText')} />
      ) : null}
      <SheetPresence>
        {adding ? (
          <AddRecipesSheet
            recipes={candidates}
            onNew={newRecipe}
            onAdd={async (ids) => {
              for (const recipeId of ids) {
                const recipe = everyRecipe.find((other) => other.id === recipeId);
                if (recipe) await repository.setCookbooks(recipeId, [...recipe.cookbookIds, cookbook.id]);
              }
              setAdding(false);
              setAdded(ids.length);
              setTimeout(() => setAdded(0), motion.toast);
            }}
            onClose={() => setAdding(false)}
          />
        ) : null}
      </SheetPresence>
      {actions.sheets}
      <Toast
        visible={added > 0}
        title={added === 1 ? t('cookbooks.recipeAdded') : t('cookbooks.recipesAdded', { count: added })}
        text={cookbook.name}
        floating="action"
      />
      <SheetPresence>
        {editing ? (
          <CookbookSheet
            cookbook={cookbook}
            onSave={(input) => repository.updateCookbook(cookbook.id, input)}
            onClose={() => setEditing(false)}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {deleting ? (
          <DeleteCookbookSheet
            cookbooks={[cookbook]}
            count={inIt.length}
            elsewhere={elsewhere}
            onDelete={async (withRecipes) => {
              await repository.removeCookbook(cookbook.id, withRecipes);
              setDeleting(false);
              if (router.canGoBack()) router.back();
              else router.replace('/cookbooks');
            }}
            onClose={() => setDeleting(false)}
          />
        ) : null}
      </SheetPresence>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: labelGap },
});
