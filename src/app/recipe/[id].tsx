import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { CookingMode } from '@/components/recipe/CookingMode';
import { IngredientRow } from '@/components/recipe/IngredientRow';
import { StepRow } from '@/components/recipe/StepRow';
import { Appear, Button, Divider, EmptyState, Grid, GridCell, haptics, HeaderActions, IconFacts, LargeTitle, Menu, Photo, Screen, Text, useCompact, useScreenVisit } from '@/components/ui';
import { ChefHatIcon, ClockIcon, FireIcon, PencilSimpleIcon, TrashIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { formatMinutes } from '@/lib/format';
import { formatQuantity } from '@/lib/ingredient';
import { coverMaxHeight, pagePadding, pageWidth, photoAspectRatio, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

// From here the ingredients sit beside the preparation, the same width at which the recipe form splits
const sideBySideFrom = 900;

export default function RecipeDetailScreen() {
  const { width } = useWindowDimensions();
  const sideBySide = width >= sideBySideFrom;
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
  const visit = useScreenVisit();
  const compact = useCompact();
  const [cooking, setCooking] = useState(false);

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

  const times = [
    recipe.prepTime ? { icon: ClockIcon, value: formatMinutes(recipe.prepTime, t), label: t('detail.prepLabel') } : null,
    recipe.cookTime ? { icon: FireIcon, value: formatMinutes(recipe.cookTime, t), label: t('detail.cookLabel') } : null,
  ].filter((fact) => fact !== null);
  // Both sections are always there; an empty one says so

  const ingredients = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.ingredients')}
      </Text>
      {recipe.ingredients.length ? (
        <>
          {recipe.servings ? (
            // Worded as in the recipe form. The servings say what the amounts are for, so without any there is nothing to say
            <Text variant="hint" style={styles.section}>
              {`${t('form.servingsBefore')} ${recipe.servings} ${t(recipe.servings === 1 ? 'form.servingsAfterOne' : 'form.servingsAfter')}`}
            </Text>
          ) : null}
          {recipe.ingredients.map((ingredient, index) => (
            <IngredientRow key={index} amount={formatQuantity(ingredient, language)} name={ingredient.name} />
          ))}
        </>
      ) : (
        <Text variant="hint">{t('detail.noIngredients')}</Text>
      )}
    </View>
  );

  const steps = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.steps')}
      </Text>
      {recipe.steps.length ? (
        recipe.steps.map((step, index) => <StepRow key={index} label={t('detail.step', { number: index + 1 })} text={step.text} />)
      ) : (
        <Text variant="hint">{t('detail.noSteps')}</Text>
      )}
    </View>
  );

  // Beside the text the photo is 4:3 in its column. Across the page it is 4:3 only while that stays low enough (a
  // phone); wider, it keeps this height and is cropped to a banner
  const coverHeight = Math.min((Math.min(width, pageWidth) - 2 * pagePadding) / photoAspectRatio, coverMaxHeight);
  const cover = recipe.imagePath ? (
    <View style={sideBySide ? styles.coverColumn : { height: coverHeight }}>
      <Photo rounded fill source={photo} label={t('detail.photoAlt', { title: recipe.title })} />
    </View>
  ) : null;

  // What the recipe is: title, description, source and times
  const intro = (
    <View style={styles.intro}>
      <View style={styles.header}>
        <LargeTitle title={recipe.title} />
        {recipe.description ? <Text>{recipe.description}</Text> : null}
        {recipe.sourceNote ? <Text variant="hint">{t('detail.source', { source: recipe.sourceNote })}</Text> : null}
      </View>
      {times.length ? (
        <View style={styles.times}>
          <IconFacts facts={times} />
        </View>
      ) : null}
      {recipe.steps.length ? (
        <Button fit={!compact} icon={ChefHatIcon} label={t('cook.start')} onPress={() => setCooking(true)} />
      ) : null}
    </View>
  );

  // The page's blocks come in one after the other each time it shows, as the overview's rows do. A block that isn't
  // there gets no frame, which would still take the gap
  const arrive = (index: number, block: ReactNode) =>
    block ? (
      // Large blocks, so they rise less than the overview's rows
      <Appear replay={visit} delay={index * 40} distance={6}>
        {block}
      </Appear>
    ) : null;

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
      <Screen titleInContent contentContainerStyle={styles.content}>
        {sideBySide && cover ? (
          // The same columns as the lists below: the photo as wide as the ingredients, the rest as the preparation
          <Grid columns={12} columnGap={spacing.xxl}>
            <GridCell column={1} span={4}>
              {arrive(0, cover)}
            </GridCell>
            <GridCell column={5} span={8} stretch>
              {/* Ends where the photo ends. Text taller than the photo simply makes the row taller */}
              <View style={styles.besideCover}>{arrive(1, intro)}</View>
            </GridCell>
          </Grid>
        ) : (
          <>
            {arrive(0, cover)}
            {arrive(1, intro)}
          </>
        )}

        {/* Sets what the recipe is apart from how to cook it */}
        {arrive(3, <Divider />)}

        {sideBySide ? (
          // The ingredients are short lines, so the preparation gets the wider part. The gap is the form's middle gap
          <Grid columns={12} columnGap={spacing.xxl}>
            <GridCell column={1} span={4}>
              {arrive(4, ingredients)}
            </GridCell>
            <GridCell column={5} span={8}>
              {arrive(5, steps)}
            </GridCell>
          </Grid>
        ) : (
          <>
            {arrive(4, ingredients)}
            {arrive(5, steps)}
          </>
        )}
      </Screen>
      {/* Starts over once the recipe has been edited */}
      <CookingMode key={recipe.updatedAt} recipe={recipe} open={cooking} onClose={() => setCooking(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.l },
  intro: { gap: spacing.l },
  besideCover: { flex: 1, justifyContent: 'flex-end' },
  coverColumn: { width: '100%', aspectRatio: photoAspectRatio },
  // The title, description and source belong together
  header: { gap: spacing.xs },
  // A little room around the line, between the source above and whatever follows
  times: { marginTop: spacing.s, marginBottom: spacing.xs },
  section: { marginBottom: spacing.xs },
});
