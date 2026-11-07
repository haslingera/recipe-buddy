import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionMenu } from '@/components/ActionMenu';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { formatAmount, formatMinutes } from '@/lib/format';
import { colors, radius } from '@/theme';
import type { Recipe } from '@/types/recipe';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);

  const load = useCallback(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  useFocusEffect(load);
  useEffect(() => repository.subscribe(load), [repository, load]);

  async function remove() {
    if (!recipe) return;
    const confirmed = await confirmDestructive({
      title: t('detail.deleteConfirmTitle'),
      message: t('detail.deleteConfirmMessage', { title: recipe.title }),
      actionLabel: t('detail.deleteConfirmAction'),
      cancelLabel: t('common.cancel'),
    });
    if (!confirmed) return;
    await repository.remove(recipe.id);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (recipe === undefined) return null;
  if (recipe === null) {
    return (
      <View style={styles.missing}>
        <Text style={styles.body}>{t('detail.missing')}</Text>
      </View>
    );
  }

  const chips = [
    recipe.servings ? t('detail.servings', { count: recipe.servings }) : null,
    recipe.prepTime ? t('detail.prepTime', { time: formatMinutes(recipe.prepTime, t) }) : null,
    recipe.cookTime ? t('detail.cookTime', { time: formatMinutes(recipe.cookTime, t) }) : null,
  ].filter((chip): chip is string => chip !== null);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <ActionMenu
              label={t('detail.more')}
              closeLabel={t('common.close')}
              actions={[
                { label: t('detail.edit'), icon: Pencil, onPress: () => router.push(`/recipe/edit/${recipe.id}`) },
                { label: t('detail.delete'), icon: Trash2, onPress: remove, destructive: true },
              ]}
            />
          ),
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>{recipe.title}</Text>
        {recipe.sourceNote ? <Text style={styles.source}>{t('detail.source', { source: recipe.sourceNote })}</Text> : null}

        {chips.length ? (
          <View style={styles.chips}>
            {chips.map((chip) => (
              <Text key={chip} style={styles.chip}>
                {chip}
              </Text>
            ))}
          </View>
        ) : null}

        {recipe.description ? <Text style={styles.body}>{recipe.description}</Text> : null}

        {recipe.ingredients.length ? (
          <View style={styles.block}>
            <Text style={styles.section}>{t('detail.ingredients')}</Text>
            {recipe.ingredients.map((ingredient, index) => (
              <View key={index} style={styles.ingredient}>
                <Text style={styles.ingredientAmount}>
                  {[formatAmount(ingredient.amount, language), ingredient.unit].filter(Boolean).join(' ')}
                </Text>
                <Text style={styles.ingredientName}>{ingredient.name}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {recipe.steps.length ? (
          <View style={styles.block}>
            <Text style={styles.section}>{t('detail.steps')}</Text>
            {recipe.steps.map((step, index) => (
              <View key={index} style={styles.step}>
                <Text style={styles.stepNumber}>{index + 1}</Text>
                <Text style={[styles.body, styles.stepText]}>{step.text}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { fontSize: 34, fontWeight: '700', color: colors.text, lineHeight: 38 },
  source: { fontSize: 15, color: colors.muted, marginTop: -8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.small,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    overflow: 'hidden',
  },
  body: { fontSize: 16, lineHeight: 23, color: colors.text },
  block: { gap: 4 },
  section: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 6 },
  ingredient: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 44,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  ingredientAmount: { width: 88, fontSize: 16, fontWeight: '600', color: colors.muted },
  ingredientName: { flex: 1, fontSize: 16, color: colors.text },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.green,
    color: colors.onAccent,
    textAlign: 'center',
    lineHeight: 28,
    fontSize: 14,
    fontWeight: '700',
    overflow: 'hidden',
  },
  stepText: { flex: 1, paddingTop: 2 },
});
