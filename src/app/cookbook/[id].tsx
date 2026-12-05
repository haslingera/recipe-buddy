import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { DeleteCookbookSheet } from '@/components/recipe/DeleteCookbookSheet';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import {
  Appear,
  Card,
  EmptyState,
  HeaderActions,
  IconButton,
  Menu,
  PageHeader,
  RowList,
  Screen,
  Text,
  TextField,
  TextLink,
  useCompact,
  useScreenVisit,
} from '@/components/ui';
import { BookIcon, MagnifierIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { addedByName, useCollections } from '@/lib/collections';
import { setPendingCookbook, useCookbooks } from '@/lib/cookbooks';
import { matchesRecipe, searchWords } from '@/lib/search';
import { labelGap, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

/** A cookbook: its name and line, then its recipes. A recipe added from here goes into it. */
export default function CookbookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const visit = useScreenVisit();
  const compact = useCompact();
  const { all } = useCookbooks();
  const { collections, userId } = useCollections();
  const cookbook = all?.find((other) => other.id === id);
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const load = () => {
      repository.list().then((list) => setRecipes(list.filter((recipe) => recipe.cookbookIds.includes(id))));
    };
    load();
    return repository.subscribe(load);
  }, [repository, id]);

  const shown = useMemo(() => {
    const words = searchWords(query);
    return (recipes ?? []).filter((recipe) => matchesRecipe(recipe, words, []));
  }, [recipes, query]);

  if (all && !cookbook) {
    return (
      <Screen>
        <EmptyState title={t('cookbooks.gone')} />
      </Screen>
    );
  }
  if (!cookbook || !recipes) return null;

  const addRecipe = () => {
    setPendingCookbook(cookbook.id);
    router.push('/add');
  };
  const elsewhere = recipes.filter((recipe) => recipe.cookbookIds.length > 1).length;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: cookbook.name,
          headerRight: () => (
            <HeaderActions>
              <Menu
                label={t('detail.more')}
                closeLabel={t('common.close')}
                actions={[
                  { label: t('cookbooks.edit'), icon: PencilSimpleIcon, onPress: () => setEditing(true) },
                  { label: t('cookbooks.delete'), icon: TrashIcon, onPress: () => setDeleting(true), destructive: true },
                ]}
              />
              {/* On a phone the title row is gone, so the add action is here, as in the overview */}
              {compact && recipes.length ? <IconButton icon={PlusIcon} label={t('list.add')} onPress={addRecipe} filled /> : null}
            </HeaderActions>
          ),
        }}
      />
      <View style={styles.header}>
        <PageHeader
          title={cookbook.name}
          action={recipes.length ? { label: t('list.add'), shortLabel: t('list.addShort'), onPress: addRecipe } : undefined}
        />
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
          trailing={query ? <IconButton size="small" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={() => setQuery('')} /> : undefined}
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
              onPress={() => router.push(`/recipe/${recipe.id}`)}
            />
          )}
        />
      ) : null}
      {!recipes.length ? (
        <Appear replay={visit}>
          <Card>
            <EmptyState
              icon={BookIcon}
              title={t('cookbooks.emptyCookbookTitle')}
              text={t('cookbooks.emptyCookbookText')}
              action={{ label: t('list.add'), icon: PlusIcon, onPress: addRecipe }}
            />
          </Card>
        </Appear>
      ) : null}
      {editing ? (
        <CookbookSheet cookbook={cookbook} onSave={(input) => repository.updateCookbook(cookbook.id, input)} onClose={() => setEditing(false)} />
      ) : null}
      {deleting ? (
        <DeleteCookbookSheet
          cookbook={cookbook}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: labelGap },
  noMatch: { gap: labelGap, paddingTop: spacing.s },
});
