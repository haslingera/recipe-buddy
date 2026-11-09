import { router, Stack, useFocusEffect } from 'expo-router';
import { ChefHat, Plus, SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { RecipeCard } from '@/components/recipe/RecipeCard';
import { Card, EmptyState, Fab, HeaderActions, IconButton } from '@/components/ui';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { colors, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

export default function RecipeListScreen() {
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
        data={recipes ?? []}
        keyExtractor={(recipe) => recipe.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <RecipeCard recipe={item} onPress={() => router.push(`/recipe/${item.id}`)} />}
        ListEmptyComponent={
          recipes ? (
            <Card>
              <EmptyState
                icon={ChefHat}
                title={t('list.emptyTitle')}
                text={t('list.emptyText')}
                action={{ label: t('list.add'), icon: Plus, onPress: addRecipe }}
              />
            </Card>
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
  list: { padding: spacing.l, gap: spacing.m, paddingBottom: 120 },
});
