import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { listRecipes } from '@/db/recipes';
import { formatMinutes, totalTime } from '@/lib/format';
import { colors, radius } from '@/theme';
import type { Recipe } from '@/types/recipe';

export default function RecipeListScreen() {
  const db = useSQLiteContext();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      listRecipes(db).then(setRecipes);
    }, [db]),
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={recipes ?? []}
        keyExtractor={(recipe) => recipe.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        ListEmptyComponent={
          recipes ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Noch keine Rezepte</Text>
              <Text style={styles.emptyText}>Tippe auf das Plus, um dein erstes Rezept hinzuzufügen.</Text>
            </View>
          ) : undefined
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Rezept hinzufügen"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
      >
        <Text style={styles.fabIcon}>+</Text>
      </Pressable>
    </View>
  );
}

function RecipeCard({ recipe }: { recipe: Recipe }) {
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  const meta = [time !== null ? formatMinutes(time) : null, recipe.sourceNote].filter(Boolean).join(' · ');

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
