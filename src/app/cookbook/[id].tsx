import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddRecipesSheet } from '@/components/recipe/AddRecipesSheet';
import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { DeleteCookbookSheet } from '@/components/recipe/DeleteCookbookSheet';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import {
  Card,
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
  TextLink,
  Toast,
  useCompact,
  useRegisterBarActions,
  useScreenVisit,
  SheetPresence,
} from '@/components/ui';
import { pageBarDefaults } from '@/components/navigation/headerButtons';
import { BookIcon, MagnifierIcon, PencilSimpleIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { addedByName, addedByYou, homeCollection, useCollections } from '@/lib/collections';
import { setPendingCookbook, useCookbooks } from '@/lib/cookbooks';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { useShownRecipes } from '@/lib/useTranslations';
import { labelGap, motion, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

/** A cookbook: its name and line, then its recipes. A recipe added from here goes into it. */
export default function CookbookScreen() {
  const compact = useCompact();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const visit = useScreenVisit();
  const { all } = useCookbooks();
  const { collections, userId } = useCollections();
  const cookbook = all?.find((other) => other.id === id);
  // Every recipe, for choosing which to add, in the app's language
  const [stored, setStored] = useState<Recipe[] | null>(null);
  const translated = useShownRecipes(stored);
  const everyRecipe = useMemo(() => translated ?? [], [translated]);
  const recipes = useMemo(() => (translated ? translated.filter((recipe) => recipe.cookbookIds.includes(id)) : null), [translated, id]);
  const [adding, setAdding] = useState(() => atlasScene('addRecipes'));
  // The atlas shows the toast after adding, and keeps it there
  const [added, setAdded] = useState(() => (atlasScene('added') ? 1 : 0));
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const load = () => {
      repository.list().then(setStored);
    };
    load();
    return repository.subscribe(load);
  }, [repository, id]);

  const shown = useMemo(() => {
    const words = searchWords(query);
    return (recipes ?? []).filter((recipe) => matchesRecipe(recipe, words, []));
  }, [recipes, query]);
  // Selecting several recipes: only where there is more than one to choose from
  const ids = useMemo(() => (recipes ?? []).map((recipe) => recipe.id), [recipes]);
  // The atlas opens it with two recipes selected
  const [atlasSelect] = useState(() => atlasScene('select'));
  const selection = useSelection(ids, atlasSelect);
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
        <EmptyState title={t('cookbooks.gone')} />
      </Screen>
    );
  }
  if (!cookbook || !recipes) return null;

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
  const elsewhere = recipes.filter((recipe) => recipe.cookbookIds.length > 1).length;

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
    <Screen floating="bar" action={{ label: t('list.add'), onPress: addRecipe }} selection={selected ? selectAll : null}>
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
      <View style={styles.header}>
        <PageHeader title={title} trailing={selected ? undefined : menu} />
        {cookbook.description ? <Text variant="hint">{cookbook.description}</Text> : null}
      </View>
      {recipes.length > 5 ? (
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
      {recipes.length && !shown.length ? (
        <View style={styles.noMatch}>
          <Text variant="bodyStrong">{t('list.noMatch', { query: query.trim() })}</Text>
          <Text variant="hint">
            {t('list.noMatchHint')} <TextLink label={t('list.clearAll')} onPress={() => setQuery('')} />.
          </Text>
        </View>
      ) : null}
      {shown.length ? (
        <RowList
          items={shown}
          keyOf={(recipe) => recipe.id}
          replay={visit}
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
      {!recipes.length ? (
        <Card>
          <EmptyState icon={BookIcon} title={t('cookbooks.emptyCookbookTitle')} text={t('cookbooks.emptyCookbookText')} />
        </Card>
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
            count={recipes.length}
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
  noMatch: { gap: labelGap, paddingTop: spacing.s },
});
