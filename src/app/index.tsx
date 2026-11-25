import { router, Stack, useFocusEffect } from 'expo-router';
import { Plus, SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

import { RecipeCard } from '@/components/recipe/RecipeCard';
import { Appear, EmptyState, Fab, HeaderActions, IconButton, PotIllustration } from '@/components/ui';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { colors, pagePadding, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

// On a wide window the cards (4:3 photo on top) sit in a grid instead of one very wide column
const listMaxWidth = 1100;
function columnsFor(width: number) {
  return width >= 1000 ? 3 : width >= 640 ? 2 : 1;
}

export default function RecipeListScreen() {
  const { width } = useWindowDimensions();
  const columns = columnsFor(width);
  const cardWidth = (Math.min(width, listMaxWidth) - 2 * pagePadding - (columns - 1) * spacing.m) / columns;
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);

  const load = useCallback(() => {
    repository.list().then(setRecipes);
  }, [repository]);

  useFocusEffect(load);
  useEffect(() => repository.subscribe(load), [repository, load]);

  const addRecipe = () => router.push('/add');

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderActions>
              <IconButton icon={SlidersHorizontal} label={t('settings.title')} onPress={() => router.push('/settings')} />
            </HeaderActions>
          ),
        }}
      />
      <FlatList
        // The number of columns can't change on a mounted list
        key={columns}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        data={recipes ?? []}
        keyExtractor={(recipe) => recipe.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (
          // Cards come in one after the other on first showing; ones scrolled in later just appear
          <Appear delay={Math.min(index, 8) * 40} style={{ width: cardWidth }}>
            <RecipeCard recipe={item} onPress={() => router.push(`/recipe/${item.id}`)} />
          </Appear>
        )}
        ListEmptyComponent={
          recipes ? (
            <EmptyState
              illustration={<PotIllustration />}
              title={t('list.emptyTitle')}
              text={t('list.emptyText')}
              action={{ label: t('list.add'), icon: Plus, onPress: addRecipe }}
            />
          ) : undefined
        }
      />
      {/* While the list is empty, the button in the empty state takes over */}
      {recipes?.length ? <Fab label={t('list.add')} onPress={addRecipe} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { width: '100%', maxWidth: listMaxWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 120 },
  // Cards keep their own height, so one without a photo doesn't stretch to the height of its neighbours
  row: { gap: spacing.m, alignItems: 'flex-start' },
});
