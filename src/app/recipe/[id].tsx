import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { IngredientRow } from '@/components/recipe/IngredientRow';
import { StepRow } from '@/components/recipe/StepRow';
import { Chip, EmptyState, haptics, HeaderActions, Menu, Photo, Screen, Text, type ChipTone } from '@/components/ui';
import { PencilSimpleIcon, TrashIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { formatMinutes } from '@/lib/format';
import { formatQuantity } from '@/lib/ingredient';
import { pagePadding, spacing } from '@/theme';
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
  const photo = usePhotoUri(recipe?.imagePath ?? null);

  async function remove() {
    if (!recipe) return;
    haptics.warning();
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
  if (recipe === null) return <EmptyState title={t('detail.missing')} />;

  const chips = [
    recipe.servings ? { label: t('detail.servings', { count: recipe.servings }), tone: 'peach' } : null,
    recipe.prepTime ? { label: t('detail.prepTime', { time: formatMinutes(recipe.prepTime, t) }), tone: 'mustard' } : null,
    recipe.cookTime ? { label: t('detail.cookTime', { time: formatMinutes(recipe.cookTime, t) }), tone: 'mustard' } : null,
  ].filter((chip): chip is { label: string; tone: ChipTone } => chip !== null);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderActions>
              <Menu
                label={t('detail.more')}
                closeLabel={t('common.close')}
                actions={[
                  { label: t('detail.edit'), icon: PencilSimpleIcon, onPress: () => router.push(`/recipe/edit/${recipe.id}`) },
                  { label: t('detail.delete'), icon: TrashIcon, onPress: remove, destructive: true },
                ]}
              />
            </HeaderActions>
          ),
        }}
      />
      <Screen contentContainerStyle={styles.content}>
        {recipe.imagePath ? <Photo rounded source={photo} label={t('detail.photoAlt', { title: recipe.title })} /> : null}
        <View style={styles.header}>
          <Text variant="title">{recipe.title}</Text>
          {recipe.sourceNote ? <Text variant="hint">{t('detail.source', { source: recipe.sourceNote })}</Text> : null}
        </View>

        {chips.length ? (
          <View style={styles.chips}>
            {chips.map((chip) => (
              <Chip key={chip.label} label={chip.label} tone={chip.tone} />
            ))}
          </View>
        ) : null}

        {recipe.description ? <Text>{recipe.description}</Text> : null}

        {recipe.ingredients.length ? (
          <View>
            <Text variant="heading" style={styles.section}>
              {t('detail.ingredients')}
            </Text>
            {recipe.ingredients.map((ingredient, index) => (
              <IngredientRow
                key={index}
                amount={formatQuantity(ingredient, language)}
                name={ingredient.name}
              />
            ))}
          </View>
        ) : null}

        {recipe.steps.length ? (
          <View>
            <Text variant="heading" style={styles.section}>
              {t('detail.steps')}
            </Text>
            {recipe.steps.map((step, index) => (
              <StepRow key={index} label={t('detail.step', { number: index + 1 })} text={step.text} />
            ))}
          </View>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: pagePadding, gap: spacing.l },
  header: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  section: { marginBottom: spacing.xs },
});
