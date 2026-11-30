import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { estimateRecipeCardHeight, RecipeCard } from '@/components/recipe/RecipeCard';
import { Appear, Card, EmptyState, HeaderActions, IconButton, Masonry, PageBar, PageHeader, pageScroll, useCompact, usePageBarInContent, useScreenVisit } from '@/components/ui';
import { ChefHatIcon, PlusIcon, SlidersHorizontalIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { colors, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

// On a wide window the cards (4:3 photo on top) sit in a grid instead of one very wide column
function columnsFor(width: number) {
  return width >= pageWidth ? 3 : width >= 640 ? 2 : 1;
}

export default function RecipeListScreen() {
  const { width } = useWindowDimensions();
  const columns = columnsFor(width);
  const compact = useCompact();
  const barInContent = usePageBarInContent();
  // Only for the layout's height estimate; the columns themselves share the room equally
  const cardWidth = (Math.min(width, pageWidth) - 2 * pagePadding - (columns - 1) * spacing.m) / columns;
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);

  const load = useCallback(() => {
    repository.list().then(setRecipes);
  }, [repository]);

  useFocusEffect(load);
  const visit = useScreenVisit();
  useEffect(() => repository.subscribe(load), [repository, load]);

  const addRecipe = () => router.push('/add');

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderActions>
              <IconButton icon={SlidersHorizontalIcon} label={t('settings.title')} onPress={() => router.push('/settings')} />
              {/* On a phone the title row is gone, so the add action is here, after settings. Only once there are recipes */}
              {compact && recipes?.length ? <IconButton icon={PlusIcon} label={t('list.add')} onPress={addRecipe} /> : null}
            </HeaderActions>
          ),
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[styles.list, { paddingTop: barInContent ? spacing.xs : pageTopPadding(width) }]} {...pageScroll}>
        <PageBar />
        <PageHeader
          title={t('list.title')}
          // While the list is empty, the button in the empty state takes over
          action={recipes?.length ? { label: t('list.add'), shortLabel: t('list.addShort'), onPress: addRecipe } : undefined}
        />
        {recipes?.length ? (
          <Masonry
            items={recipes}
            columns={columns}
            keyOf={(recipe) => recipe.id}
            estimateHeight={(recipe) => estimateRecipeCardHeight(recipe, cardWidth)}
            renderItem={(recipe, index) => (
              // Cards come in one after the other each time the list shows
              <Appear replay={visit} delay={Math.min(index, 8) * 40}>
                <RecipeCard recipe={recipe} onPress={() => router.push(`/recipe/${recipe.id}`)} />
              </Appear>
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});
