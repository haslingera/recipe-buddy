import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { ServingsControl } from '@/components/recipe/ServingsControl';
import { StepRow } from '@/components/recipe/StepRow';
import { Appear, CheckRow, Divider, EmptyState, Grid, GridCell, haptics, HeaderActions, IconFacts, LargeTitle, Menu, Photo, Screen, Text, Toggle, useScreenVisit } from '@/components/ui';
import { ChefHatIcon, ClockIcon, FireIcon, PencilSimpleIcon, TrashIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { formatMinutes } from '@/lib/format';
import { formatScaledQuantity } from '@/lib/ingredient';
import { useCanStayAwake, useStayAwake } from '@/lib/useStayAwake';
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
  // Cooking mode, the ticked ingredients and the servings are only kept while this page is open, and the ticks and
  // servings start over once the recipe has been edited (they were made for what it was)
  const [cooking, setCooking] = useState(false);
  const [view, setView] = useState<{ stamp?: string; ticks: Record<number, boolean>; servings: number | null }>({ ticks: {}, servings: null });
  const updatedAt = recipe?.updatedAt;
  const current = view.stamp === updatedAt ? view : { ticks: {}, servings: null };
  const { ticks, servings } = current;
  const change = (update: Partial<typeof view>) => setView({ ...current, ...update, stamp: updatedAt });
  useStayAwake(cooking);
  // What the switch promises doesn't change when it is pressed, only with what this device can do
  const canStayAwake = useCanStayAwake();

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

  // The amounts are for this many servings; the stepper changes what they are shown for, not the recipe
  const shownServings = servings ?? recipe.servings;
  const factor = recipe.servings && shownServings ? shownServings / recipe.servings : 1;
  const wide = sideBySide;

  // The pieces of the two sections. Side by side they go into one grid, so the controls share a row and the lists start
  // level; one below the other, each section is its own block
  const ingredientsHeading = (
    <Text variant="heading" style={!wide ? (recipe.servings ? styles.sectionOpen : styles.section) : undefined}>
      {t('detail.ingredients')}
    </Text>
  );
  // The servings say what the amounts are for, so without any there is nothing to say
  const servingsControl =
    recipe.servings && recipe.ingredients.length ? (
      <ServingsControl value={shownServings} onChange={(value) => change({ servings: value })} />
    ) : null;
  const ingredientList = recipe.ingredients.length ? (
    <View>
      {recipe.ingredients.map((ingredient, index) => (
        <CheckRow
          key={index}
          size="small"
          value={formatScaledQuantity(ingredient, language, factor)}
          label={ingredient.name}
          checked={Boolean(ticks[index])}
          onChange={(checked) => change({ ticks: { ...ticks, [index]: checked } })}
        />
      ))}
    </View>
  ) : (
    <Text variant="hint">{t('detail.noIngredients')}</Text>
  );

  const stepsHeading = (
    <Text variant="heading" style={!wide ? (recipe.steps.length ? styles.sectionOpen : styles.section) : undefined}>
      {t('detail.steps')}
    </Text>
  );
  const cookingSwitch = recipe.steps.length ? (
    <Toggle
      framed
      icon={ChefHatIcon}
      label={t('cook.mode')}
      hint={canStayAwake === false ? t('cook.hintNoWake') : t('cook.hint')}
      value={cooking}
      onChange={setCooking}
    />
  ) : null;
  const stepList = recipe.steps.length ? (
    <View>
      {recipe.steps.map((step, index) => (
        <Fragment key={index}>
          {/* Large steps have a hairline between them, the plain ones only space */}
          {cooking && index ? <Divider tight /> : null}
          <StepRow label={t('detail.step', { number: index + 1 })} text={step.text} cooking={cooking} wide={wide} first={index === 0} />
        </Fragment>
      ))}
    </View>
  ) : (
    <Text variant="hint">{t('detail.noSteps')}</Text>
  );

  const ingredients = (
    <View>
      {ingredientsHeading}
      {servingsControl ? <View style={styles.controls}>{servingsControl}</View> : null}
      {ingredientList}
    </View>
  );
  const steps = (
    <View>
      {stepsHeading}
      {cookingSwitch ? <View style={styles.controls}>{cookingSwitch}</View> : null}
      {stepList}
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
          // The ingredients are short lines, so the preparation gets the wider part. The gap is the form's middle gap. One
          // grid for both: the headings, then the controls (the stepper centered against the taller switch), then the lists
          <Grid columns={12} columnGap={spacing.xxl} rowGap={spacing.m}>
            <GridCell column={1} span={4}>
              {arrive(4, ingredientsHeading)}
            </GridCell>
            <GridCell column={5} span={8}>
              {arrive(5, stepsHeading)}
            </GridCell>
            {servingsControl || cookingSwitch ? (
              <GridCell column={1} span={4} stretch>
                <View style={styles.centered}>{arrive(4, servingsControl)}</View>
              </GridCell>
            ) : null}
            {servingsControl || cookingSwitch ? (
              <GridCell column={5} span={8}>
                {arrive(5, cookingSwitch)}
              </GridCell>
            ) : null}
            <GridCell column={1} span={4}>
              {arrive(4, ingredientList)}
            </GridCell>
            <GridCell column={5} span={8}>
              {arrive(5, stepList)}
            </GridCell>
          </Grid>
        ) : (
          <>
            {arrive(4, ingredients)}
            {arrive(5, steps)}
          </>
        )}
      </Screen>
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
  // A heading with controls under it: a little more room, then the controls, then the list
  sectionOpen: { marginBottom: spacing.m },
  controls: { marginBottom: spacing.m },
  // The stepper in the middle of a row that the framed switch beside it makes taller
  centered: { flex: 1, justifyContent: 'center' },
});
