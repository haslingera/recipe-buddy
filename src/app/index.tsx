import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { formatMinutes, totalTime } from '@/lib/format';
import { colors, radius } from '@/theme';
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

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/settings')}
              hitSlop={8}
              style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
            >
              <Text style={styles.headerButtonText}>{t('settings.title')}</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={recipes ?? []}
        keyExtractor={(recipe) => recipe.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        ListEmptyComponent={
          recipes ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t('list.emptyTitle')}</Text>
              <Text style={styles.emptyText}>{t('list.emptyText')}</Text>
            </View>
          ) : undefined
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('list.add')}
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
      >
        <Text style={styles.fabIcon}>+</Text>
      </Pressable>
    </View>
  );
}

function RecipeCard({ recipe }: { recipe: Recipe }) {
  const { t } = useLanguage();
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  const meta = [time !== null ? formatMinutes(time, t) : null, recipe.sourceNote].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(`/recipe/${recipe.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.cardTitle}>{recipe.title}</Text>
      {meta ? <Text style={styles.cardMeta}>{meta}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 12, paddingBottom: 120 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 18,
    gap: 4,
  },
  cardTitle: { fontSize: 19, fontWeight: '600', color: colors.text },
  cardMeta: { fontSize: 14, color: colors.muted },
  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: colors.text },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  headerButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  headerButtonText: { fontSize: 16, fontWeight: '600', color: colors.accent },
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 40,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.text,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  fabIcon: { fontSize: 34, lineHeight: 38, color: colors.onAccent, fontWeight: '400' },
  pressed: { opacity: 0.7 },
});
