import { router, Stack } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { DeleteCookbookSheet } from '@/components/recipe/DeleteCookbookSheet';
import {
  DockedSearch,
  EmptyState,
  haptics,
  IconButton,
  MediaRow,
  Menu,
  PhotoCollage,
  RowList,
  Screen,
  type SelectionProps,
  Toast,
  useCompact,
  useRegisterBarActions,
  SheetPresence,
  TextField,
  useFloatingLayout,
} from '@/components/ui';
import { CheckCircleIcon, MagnifierIcon, PencilSimpleIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { BooksDrawing, SearchPlateDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { useCookbooks } from '@/lib/cookbooks';
import { useOpened, WhenOpened } from '@/lib/useOpened';
import { matchesCookbook, searchWords } from '@/lib/search';
import { allShownSelected } from '@/lib/selection';
import { useSelection } from '@/lib/useSelection';
import { controlHeight, motion, pagePadding, spacing } from '@/theme';
import type { Cookbook, Recipe } from '@/types/recipe';

/** Every cookbook (of the collection shown), alphabetical, each with a cover made from its recipes' photos. */
export default function CookbooksScreen() {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const { cookbooks, collectionId } = useCookbooks();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  // The sheet for a new cookbook, or for the one edited: not state of the page, or every row would render as it comes up
  const sheet = useOpened<'new' | Cookbook | { deleting: Cookbook[] }>();
  const compact = useCompact();
  // The cookbooks a delete is asked for: one from its row's menu, or the selected ones
  const [deleted, setDeleted] = useState(0);
  // Selecting several cookbooks: only where there is more than one
  const ids = useMemo(() => (cookbooks ?? []).map((cookbook) => cookbook.id), [cookbooks]);
  // What the page is switched to from the dev panel or the screen atlas (src/lib/knobs.ts): two cookbooks selected,
  // or with the question about deleting them
  const knobs = useKnobs('cookbooks');
  const atlas = knobs.selecting === 'several' ? 'select' : knobs.selecting === 'deleting' ? 'delete' : null;
  const selection = useSelection(ids, atlas !== null);
  const selected = selection.selected;
  const several = ids.length > 1;
  // On a phone a search is docked above the tab bar, the add button at its end; from 640px a field under the title, as
  // on the overview. Only while the page is open
  // Switched to searching, for a word in the description of one (in either language), or for one nothing has
  const [query, setQuery] = useState('');
  useOnKnob(knobs.search, (value) => setQuery(value === 'typing' ? 'menu' : value === 'noMatch' ? 'lasagne' : ''));
  const shown = useMemo(() => {
    const words = searchWords(query);
    return (cookbooks ?? []).filter((cookbook) => matchesCookbook(cookbook, words));
  }, [cookbooks, query]);
  // Its height from the start (one line), so the page's length doesn't change once it is measured
  const [dock, setDock] = useState<number>(controlHeight);
  // No cookbooks at all: nothing to search, so on a phone the add button takes the docked search's place.
  // Until they are read neither is there, or the one would be seen turning into the other
  const loading = !cookbooks;
  const docked = compact && Boolean(cookbooks?.length);
  const layout = useFloatingLayout();

  useEffect(() => {
    const load = () => {
      repository.list().then(setRecipes);
    };
    load();
    return repository.subscribe(load, 'recipes');
  }, [repository]);

  const inside = useMemo(() => {
    const result = new Map<string, Recipe[]>();
    for (const recipe of recipes) {
      for (const id of recipe.cookbookIds) {
        const others = result.get(id);
        if (others) others.push(recipe);
        else result.set(id, [recipe]);
      }
    }
    return result;
  }, [recipes]);

  const selectedCookbooks = selected ? (cookbooks ?? []).filter((cookbook) => selected.has(cookbook.id)) : [];
  // While selecting, the tab bar holds what can be done with them: only deleting, as editing is one at a time
  useRegisterBarActions(
    selected
      ? [
          {
            key: 'delete',
            label: t('select.delete'),
            icon: TrashIcon,
            destructive: true,
            disabled: !selected.size,
            onPress: () => {
              haptics.warning();
              sheet.set({ deleting: selectedCookbooks });
            },
          },
        ]
      : null,
  );
  // Select all takes what the search shows, never a cookbook it hides
  const shownIds = shown.map((cookbook) => cookbook.id);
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
  const atlasDelete = atlas === 'delete' && selected?.size === 2;
  const atlasAsked = useRef(false);
  useEffect(() => {
    if (!atlasDelete || atlasAsked.current) return;
    atlasAsked.current = true;
    sheet.set({ deleting: selectedCookbooks });
  });
  const title = selected ? t('select.count', { count: selected.size }) : t('cookbooks.title');
  const deletedTitle = deleted === 1 ? t('select.deletedCookbook') : t('select.deletedCookbooks', { count: deleted });

  // The recipes in the cookbooks being deleted, and how many of them are in another cookbook too (those stay)
  const recipesOf = (deleting: Cookbook[]) => {
    const ids = new Set(deleting.map((cookbook) => cookbook.id));
    const inside = recipes.filter((recipe) => recipe.cookbookIds.some((id) => ids.has(id)));
    return { count: inside.length, elsewhere: inside.filter((recipe) => recipe.cookbookIds.some((id) => !ids.has(id))).length };
  };
  const remove = async (deleting: Cookbook[], withRecipes: boolean) => {
    // One after the other: a recipe in two of them goes with the last
    for (const cookbook of deleting) await repository.removeCookbook(cookbook.id, withRecipes);
    setDeleted(deleting.length);
    setTimeout(() => setDeleted(0), motion.toast);
    sheet.set(null);
    selection.end();
  };

  const create = async (input: Parameters<typeof repository.createCookbook>[0]) => {
    const id = await repository.createCookbook(input, collectionId);
    router.push(`/cookbook/${id}`);
  };

  return (
    // While there are none, the button in the empty state takes over
    <>
      <Screen
        floating="bar"
        // From 640px the add button is on the title's line; on a phone it is the docked line's plus, or the full-width
        // button above the tab bar while there are no cookbooks
        action={docked || (compact && loading) ? undefined : { label: t('cookbooks.add'), onPress: () => sheet.set('new') }}
        selection={selected ? selectAll : null}
        contentContainerStyle={docked ? { paddingBottom: layout.room('docked') + dock + pagePadding } : undefined}
        // The title shrinks into the bar as the list scrolls; while selecting it is the count
        shrinkingTitle={{ title }}
      >
        <Stack.Screen options={{ title }} />
        {cookbooks?.length && !compact ? (
          // From 640px, as on the overview (cookbooks have no tags to filter by)
          <View style={styles.finding}>
            <TextField
              accessibilityLabel={t('cookbooks.searchAll')}
              placeholder={t('cookbooks.searchAll')}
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
          </View>
        ) : null}
        {cookbooks?.length && !shown.length ? (
          <View accessibilityLiveRegion="polite">
            <EmptyState drawing={SearchPlateDrawing} title={t('cookbooks.noMatch', { query: query.trim() })} text={t('cookbooks.noMatchHint')} />
          </View>
        ) : null}
        {shown.length ? (
          <RowList
            flushEnd
            items={shown}
            keyOf={(cookbook) => cookbook.id}
            renderItem={(cookbook) => (
              <CookbookRow
                cookbook={cookbook}
                recipes={inside.get(cookbook.id) ?? []}
                selected={selected ? selected.has(cookbook.id) : undefined}
                onPress={() => (selected ? selection.toggle(cookbook.id) : router.push(`/cookbook/${cookbook.id}`))}
                onLongPress={several ? () => selection.start(cookbook.id) : undefined}
                menu={
                  <Menu
                    size="small"
                    tone="muted"
                    label={t('select.rowActions', { title: cookbook.name })}
                    closeLabel={t('common.close')}
                    actions={[
                      { label: t('cookbooks.edit'), icon: PencilSimpleIcon, onPress: () => sheet.set(cookbook) },
                      ...(several ? [{ label: t('select.action'), icon: CheckCircleIcon, onPress: () => selection.start(cookbook.id) }] : []),
                      {
                        label: t('cookbooks.delete'),
                        icon: TrashIcon,
                        destructive: true,
                        onPress: () => {
                          haptics.warning();
                          sheet.set({ deleting: [cookbook] });
                        },
                      },
                    ]}
                  />
                }
              />
            )}
          />
        ) : cookbooks && !cookbooks.length ? (
          <EmptyState drawing={BooksDrawing} title={t('cookbooks.emptyTitle')} text={t('cookbooks.emptyText')} />
        ) : null}
        <WhenOpened opened={sheet}>
          {(open) => (
            <>
              <SheetPresence>
                {open === 'new' ? <CookbookSheet onSave={create} onClose={() => sheet.set(null)} /> : null}
              </SheetPresence>
              <SheetPresence>
                {open && open !== 'new' && !('deleting' in open) ? (
                  <CookbookSheet
                    cookbook={open}
                    onSave={(input) => repository.updateCookbook(open.id, input)}
                    onClose={() => sheet.set(null)}
                  />
                ) : null}
              </SheetPresence>
              <SheetPresence>
                {open && open !== 'new' && 'deleting' in open && open.deleting.length ? (
                  <DeleteCookbookSheet
                    cookbooks={open.deleting}
                    {...recipesOf(open.deleting)}
                    onDelete={(withRecipes) => remove(open.deleting, withRecipes)}
                    onClose={() => sheet.set(null)}
                  />
                ) : null}
              </SheetPresence>
            </>
          )}
        </WhenOpened>
        {docked ? null : <Toast visible={deleted > 0} title={deletedTitle} floating="action" />}
      </Screen>
      {docked ? (
        <DockedSearch
          value={query}
          onChangeText={setQuery}
          placeholder={t('cookbooks.searchAll')}
          clearLabel={t('list.clearSearch')}
          action={{ label: t('cookbooks.add'), onPress: () => sheet.set('new') }}
          away={Boolean(selected)}
          above={<Toast visible={deleted > 0} inBar="row" title={deletedTitle} />}
          aboveShown={deleted > 0}
          onHeight={setDock}
        />
      ) : null}
    </>
  );
}

type RowProps = {
  cookbook: Cookbook;
  recipes: Recipe[];
  onPress: () => void;
  onLongPress?: () => void;
  /** While selecting: whether this one is ticked. */
  selected?: boolean;
  menu: ReactNode;
};

function CookbookRow({ cookbook, recipes, onPress, onLongPress, selected, menu }: RowProps) {
  const { t } = useLanguage();
  const count = recipes.length === 1 ? t('cookbooks.countOne') : t('cookbooks.countMany', { count: recipes.length });
  return (
    <MediaRow
      title={cookbook.name}
      description={cookbook.description ? `${count} · ${cookbook.description}` : count}
      media={<Cover cookbook={cookbook} recipes={recipes} />}
      onPress={onPress}
      onLongPress={onLongPress}
      selected={selected}
      trailing={menu}
      revealTrailing
    />
  );
}

/** The photos of its most recently changed recipes. */
function Cover({ cookbook, recipes }: { cookbook: Cookbook; recipes: Recipe[] }) {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const paths = recipes
    .filter((recipe) => recipe.imagePath)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4)
    .map((recipe) => recipe.imagePath!);
  const key = paths.join('|');
  const [sources, setSources] = useState<(string | null)[]>([]);
  useEffect(() => {
    let current = true;
    const list = key ? key.split('|') : [];
    Promise.all(list.map((path) => repository.photoUrl(path))).then((urls) => {
      if (current) setSources(urls);
    });
    return () => {
      current = false;
    };
  }, [key, repository]);
  return <PhotoCollage sources={sources} label={t('cookbooks.coverAlt', { name: cookbook.name })} />;
}

const styles = StyleSheet.create({
  // The first row's photo 32 under the search, as far as the search is under the sheet's edge, as on the overview
  finding: { marginBottom: spacing.xxl - spacing.l - spacing.s },
});
