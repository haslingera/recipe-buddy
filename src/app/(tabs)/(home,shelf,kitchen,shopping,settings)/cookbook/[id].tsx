import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { AddRecipesSheet } from '@/components/recipe/AddRecipesSheet';
import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { DeleteCookbookSheet } from '@/components/recipe/DeleteCookbookSheet';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import {
  EmptyState,
  IconButton,
  Menu,
  PageHeader,
  RowList,
  Screen,
  SelectionControls,
  type SelectionProps,
  TextField,
  Toast,
  useCompact,
  useRegisterBarActions,
  SheetPresence,
} from '@/components/ui';
import { useTabsHeldAway } from '@/components/ui/floating';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { MagnifierIcon, PencilSimpleIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { EmptyPlateDrawing, OpenBookDrawing, SearchPlateDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { useOpened, WhenOpened } from '@/lib/useOpened';
import { homeCollection, useCollections } from '@/lib/collections';
import { setPendingCookbook, useCookbooks } from '@/lib/cookbooks';
import { matchesRecipe, searchWords } from '@/lib/search';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { useUncheckedRecipes } from '@/lib/uncheckedRecipes';
import { useShownRecipes } from '@/lib/useTranslations';
import { motion } from '@/theme';
import type { Recipe } from '@/types/recipe';

/** A cookbook: its name and line, then its recipes. A recipe added from here goes into it. */
export default function CookbookScreen() {
  const compact = useCompact();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const unchecked = useUncheckedRecipes();
  const { all } = useCookbooks();
  const { collections } = useCollections();
  const cookbook = all?.find((other) => other.id === id);
  // Every recipe, for choosing which to add, in the app's language
  const [stored, setStored] = useState<Recipe[] | null>(null);
  const translated = useShownRecipes(stored);
  const everyRecipe = useMemo(() => translated ?? [], [translated]);
  const recipes = useMemo(() => (translated ? translated.filter((recipe) => recipe.cookbookIds.includes(id)) : null), [translated, id]);
  // What the page is switched to from the dev panel or the screen atlas (src/lib/knobs.ts)
  const knobs = useKnobs('cookbook');
  useTabsHeldAway(knobs.tabs === 'away');
  // Which sheet is open, not state of the page: opening or closing one would render all of it again just as it should move
  const opened = useOpened<'adding' | 'editing' | 'deleting'>();
  const setSheet = opened.set;
  const closeSheet = () => setSheet(null);
  useEffect(() => setSheet(knobs.sheet === 'addRecipes' ? 'adding' : null), [knobs.sheet, setSheet]);
  // Switched to the toast after adding, which then stays
  const [added, setAdded] = useState(0);
  useOnKnob(knobs.added, (value) => setAdded(value === 'one' ? 1 : value === 'several' ? 3 : 0));
  const [query, setQuery] = useState('');

  useEffect(() => {
    const load = () => {
      repository.list().then(setStored);
    };
    load();
    return repository.subscribe(load, 'recipes');
  }, [repository, id]);

  const shown = useMemo(() => {
    const words = searchWords(query);
    return (recipes ?? []).filter((recipe) => matchesRecipe(recipe, words));
  }, [recipes, query]);
  // Selecting several recipes: only where there is more than one to choose from
  const ids = useMemo(() => (recipes ?? []).map((recipe) => recipe.id), [recipes]);
  const selection = useSelection(ids, knobs.selecting === 'several');
  const selected = selection.selected;
  // The way back, on the line at the page's top; the page is named by the cookbook's name in what is opened above it
  const trail = usePageTrail(cookbook?.name ?? null);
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
    selectAllShort: t('select.allShort'),
    selectNoneShort: t('select.noneShort'),
    cancelLabel: t('common.cancel'),
  };

  if (all && !cookbook) {
    return (
      <Screen floating="bar" header={{ steps: trail }}>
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
    closeSheet();
    setPendingCookbook(cookbook.id);
    router.push('/add');
  };
  // The recipes of the cookbook's collection that aren't in it yet; without any, there is only a new one to write
  const home = homeCollection(collections);
  const place = (collectionId: string | null) => collectionId ?? home?.id ?? null;
  const candidates = everyRecipe.filter((recipe) => !recipe.cookbookIds.includes(cookbook.id) && place(recipe.collectionId) === place(cookbook.collectionId));
  const addRecipe = () => (candidates.length ? setSheet('adding') : newRecipe());
  const title = selected ? t('select.count', { count: selected.size }) : cookbook.name;
  const elsewhere = inIt.filter((recipe) => recipe.cookbookIds.length > 1).length;

  // Small on the back-to line, like everything there; the default size beside the large title
  const menuOf = (size?: 'small') => (
    <Menu
      size={size}
      label={t('detail.more')}
      closeLabel={t('common.close')}
      actions={[
        {
          label: t('cookbooks.edit'),
          icon: PencilSimpleIcon,
          onPress: () => setSheet('editing'),
        },
        {
          label: t('cookbooks.delete'),
          icon: TrashIcon,
          onPress: () => setSheet('deleting'),
          destructive: true,
        },
      ]}
    />
  );
  const menu = menuOf();
  const lineMenu = menuOf('small');

  return (
    // While it is empty, the button in the empty state takes over
    <Screen
      floating="bar"
      action={{ label: t('list.add'), onPress: addRecipe }}
      selection={selected ? selectAll : null}
      // Its title (from 640px) and description on the frame, its recipes on the sheet
      // The back-to line at its top. Its ⋯ at the line's end on a phone (from 640px beside the title, and on the line
      // once the title is under it); while selecting on a phone, Select all and Cancel there instead
      header={{
        steps: trail,
        trailing: compact ? (selected ? <SelectionControls {...selectAll} placement="line" /> : lineMenu) : undefined,
        joinedMenu: compact || selected ? undefined : lineMenu,
        startScrolled: knobs.scroll === 'scrolled',
      }}
      // Its title and description on the frame, its recipes on the sheet
      above={<PageHeader introduced title={title} trailing={selected || compact ? undefined : menu} description={cookbook.description} />}
    >
      {/* Swiping back would leave the page instead of ending the selection */}
      <Stack.Screen options={{ title, gestureEnabled: !selected }} />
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
          // Its first picture the sheet's room under its edge, when nothing comes before it
          flushEnd
          flushTop={inIt.length <= 5}
          items={shown}
          keyOf={(recipe) => recipe.id}
          renderItem={(recipe) => (
            <RecipeRow
              recipe={recipe}
              unchecked={unchecked.includes(recipe.id)}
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
      {actions.sheets}
      <Toast
        visible={added > 0}
        title={added === 1 ? t('cookbooks.recipeAdded') : t('cookbooks.recipesAdded', { count: added })}
        text={cookbook.name}
        floating="action"
      />
      <WhenOpened opened={opened}>
        {(open) => (
          <>
            <SheetPresence>
              {open === 'adding' ? (
                <AddRecipesSheet
                  recipes={candidates}
                  onNew={newRecipe}
                  onAdd={async (ids) => {
                    for (const recipeId of ids) {
                      const recipe = everyRecipe.find((other) => other.id === recipeId);
                      if (recipe) await repository.setCookbooks(recipeId, [...recipe.cookbookIds, cookbook.id]);
                    }
                    closeSheet();
                    setAdded(ids.length);
                    setTimeout(() => setAdded(0), motion.toast);
                  }}
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
            <SheetPresence>
              {open === 'editing' ? (
                <CookbookSheet
                  cookbook={cookbook}
                  onSave={(input) => repository.updateCookbook(cookbook.id, input)}
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
            <SheetPresence>
              {open === 'deleting' ? (
                <DeleteCookbookSheet
                  cookbooks={[cookbook]}
                  count={inIt.length}
                  elsewhere={elsewhere}
                  onDelete={async (withRecipes) => {
                    await repository.removeCookbook(cookbook.id, withRecipes);
                    closeSheet();
                    if (router.canGoBack()) router.back();
                    else router.replace('/cookbooks');
                  }}
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
          </>
        )}
      </WhenOpened>
    </Screen>
  );
}
