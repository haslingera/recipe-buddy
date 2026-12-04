import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CollectionPickerSheet } from '@/components/recipe/CollectionPickerSheet';
import { IngredientGroupTitle } from '@/components/recipe/IngredientGroupTitle';
import { NotesSheet } from '@/components/recipe/NotesSheet';
import { ServingsControl } from '@/components/recipe/ServingsControl';
import { StepRow } from '@/components/recipe/StepRow';
import { Appear, Button, CheckRow, Chip, Divider, EmptyState, Grid, GridCell, haptics, HeaderActions, IconFacts, LargeTitle, Menu, Photo, Screen, StarRating, Text, TextLink, Toast, Toggle, useScreenVisit } from '@/components/ui';
import { useHasTouch } from '@/components/ui/interaction';
import { ChefHatIcon, ClockIcon, CopyIcon, MoveToFolderIcon, PencilSimpleIcon, PlusIcon, ShareIcon, TrashIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { canEdit, type Collection, useCollections, homeCollection } from '@/lib/collections';
import { confirmDestructive } from '@/lib/confirm';
import { formatMinutes } from '@/lib/format';
import { formatShownPart, formatShownQuantity } from '@/lib/ingredient';
import { startsGroup } from '@/lib/ingredientGroups';
import { ingredientListText } from '@/lib/ingredientList';
import { shareText } from '@/lib/shareText';
import { useUnitSystem } from '@/lib/unitPreference';
import { sourceLink } from '@/lib/source';
import { useCanStayAwake, useStayAwake } from '@/lib/useStayAwake';
import { coverMaxHeight, motion, pagePadding, pageWidth, photoAspectRatio, spacing } from '@/theme';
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
  const { collections } = useCollections();
  // Moving or copying to another collection: which of the two, while its sheet is open
  const [picking, setPicking] = useState<'move' | 'copy' | null>(null);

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
  const unitSystem = useUnitSystem();
  // A computer copies the list (as does a browser with no share sheet). The button's icon answers with a check for a
  // moment, and a toast says what was copied for a little longer
  const hasTouch = useHasTouch();
  const [copies, setCopies] = useState(0);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(false);
  useEffect(() => {
    if (!copies) return;
    const button = setTimeout(() => setCopied(false), 2000);
    const message = setTimeout(() => setToast(false), motion.toast);
    return () => {
      clearTimeout(button);
      clearTimeout(message);
    };
  }, [copies]);
  // Ticks of the ingredients under the steps are their own, by step: "2:<ingredient id>"
  const [view, setView] = useState<{ stamp?: string; ticks: Record<number, boolean>; stepTicks: Record<string, boolean>; servings: number | null }>({
    ticks: {},
    stepTicks: {},
    servings: null,
  });
  // Writing a note or rating while cooking must not clear what was ticked, so the stamp is what the recipe holds apart
  // from them (and from `updatedAt`, which a sync can change without the recipe changing)
  const stamp = recipe ? JSON.stringify({ ...recipe, notes: null, rating: null, updatedAt: null }) : undefined;
  const current = view.stamp === stamp ? view : { ticks: {}, stepTicks: {}, servings: null };
  const { ticks, stepTicks, servings } = current;
  const change = (update: Partial<typeof view>) => setView({ ...current, ...update, stamp });
  const [writingNotes, setWritingNotes] = useState(false);
  useStayAwake(cooking);
  // What the line under the switch promises depends on what this device can do, not on the switch
  const canStayAwake = useCanStayAwake();

  // The person's own notes and rating are saved straight from this page, without the form
  async function saveMine(mine: { notes: string | null } | { rating: number | null }) {
    if (!recipe) return;
    const { id: _id, createdAt: _created, updatedAt: _updated, ...input } = recipe;
    await repository.update(recipe.id, { ...input, ...mine });
  }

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

  // Signed in, a recipe can move or be copied to another collection the account may add to. One in no collection
  // yet (not synced) is on its way into the default one.
  const home = homeCollection(collections);
  const inside = collections?.find((collection) => collection.id === (recipe.collectionId ?? home?.id)) ?? null;
  const targets = (collections ?? []).filter((collection) => collection.id !== inside?.id && canEdit(collection));
  const movable = !!inside && canEdit(inside) && targets.length > 0;
  // In a collection the account may only view, the recipe is read only: copying it out is all there is
  const editable = !inside || canEdit(inside);

  async function moveTo(collection: Collection) {
    if (!recipe) return;
    haptics.success();
    await repository.move(recipe.id, collection.id);
  }

  async function copyTo(collection: Collection) {
    if (!recipe) return;
    haptics.success();
    const copyId = await repository.copy(recipe.id, collection.id);
    if (copyId) router.push(`/recipe/${copyId}`);
  }

  const times = [
    recipe.prepTime ? { value: formatMinutes(recipe.prepTime, t), label: t('detail.prepLabel') } : null,
    recipe.cookTime ? { value: formatMinutes(recipe.cookTime, t), label: t('detail.cookLabel') } : null,
  ].filter((fact) => fact !== null);
  // Both sections are always there; an empty one says so

  // The amounts are for this many servings; the stepper changes what they are shown for, not the recipe
  const shownServings = servings ?? recipe.servings;
  const factor = recipe.servings && shownServings ? shownServings / recipe.servings : 1;
  const wide = sideBySide;
  // In the unit system chosen in Settings, where an amount converts
  const quantities = recipe.ingredients.map((ingredient) => formatShownQuantity(ingredient, language, factor, unitSystem));
  const converted = quantities.some((quantity) => quantity.converted);

  const ingredients = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.ingredients')}
      </Text>
      {/* The servings say what the amounts are for, so without any (or without ingredients) there is nothing to say */}
      {recipe.servings && recipe.ingredients.length ? (
        <View style={styles.controls}>
          <ServingsControl value={shownServings} onChange={(value) => change({ servings: value })} />
        </View>
      ) : null}
      {/* Only when something on the list really is in other units than the recipe's */}
      {converted ? (
        <Text variant="hint" style={styles.controls}>
          {unitSystem === 'us' ? t('detail.shownInUs') : t('detail.shownInMetric')}
        </Text>
      ) : null}
      {recipe.ingredients.length ? (
        recipe.ingredients.map((ingredient, index) => (
          <Fragment key={index}>
          {startsGroup(recipe.ingredients, index) && ingredient.group ? <IngredientGroupTitle title={ingredient.group} first={index === 0} /> : null}
          <CheckRow
            size="small"
            value={quantities[index].text}
            label={ingredient.name}
            checked={Boolean(ticks[index])}
            onChange={(checked) => change({ ticks: { ...ticks, [index]: checked } })}
          />
          </Fragment>
        ))
      ) : (
        <Text variant="hint">{t('detail.noIngredients')}</Text>
      )}
      {recipe.ingredients.length ? (
        // To any app: a shopping list, a note, a message. For the servings shown
        <View style={styles.share}>
          <Button
            variant="secondary"
            size="small"
            fit
            // A touch device hands the list to the share sheet; a computer copies it
            icon={hasTouch ? ShareIcon : CopyIcon}
            confirmed={copied}
            label={hasTouch ? t('detail.share') : t('detail.copy')}
            onPress={async () => {
              const outcome = await shareText({
                sheet: hasTouch,
                title: shownServings ? t('detail.shareTitle', { title: recipe.title, count: shownServings }) : recipe.title,
                text: ingredientListText(recipe.ingredients, language, factor, unitSystem),
              });
              if (outcome === 'copied') {
                setCopied(true);
                setToast(true);
                setCopies((count) => count + 1);
              }
            }}
          />
        </View>
      ) : null}
    </View>
  );

  const steps = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.steps')}
      </Text>
      {recipe.steps.length ? (
        <View style={styles.controls}>
          {/* Level with the servings beside it. Once on, a line says what it does */}
          <Toggle size="small" icon={ChefHatIcon} label={t('cook.mode')} value={cooking} onChange={setCooking} />
          {cooking ? (
            <Text variant="hint" style={styles.cookingHint}>
              {canStayAwake === false ? t('cook.hintNoWake') : t('cook.hint')}
            </Text>
          ) : null}
        </View>
      ) : null}
      {recipe.steps.length ? (
        recipe.steps.map((step, index) => (
          <Fragment key={index}>
            {/* Large steps have a hairline between them, the plain ones only space */}
            {cooking && index ? <Divider tight /> : null}
            <StepRow label={t('detail.step', { number: index + 1 })} text={step.text} cooking={cooking} wide={wide} first={index === 0}>
              {/* While cooking, what the step uses, to tick off as it goes in: the part this step takes, scaled like the list */}
              {cooking && step.ingredients?.length
                ? step.ingredients.map((link) => {
                    const ingredient = recipe.ingredients.find((item) => item.id === link.ingredientId);
                    if (!ingredient) return null;
                    const key = `${index}:${ingredient.id}`;
                    return (
                      <CheckRow
                        key={key}
                        size="small"
                        value={
                          link.amount != null && ingredient.amount !== null
                            ? formatShownPart(ingredient.unit, link.amount, language, factor, unitSystem)
                            : formatShownQuantity(ingredient, language, factor, unitSystem).text
                        }
                        label={ingredient.name}
                        checked={Boolean(stepTicks[key])}
                        onChange={(checked) => change({ stepTicks: { ...stepTicks, [key]: checked } })}
                      />
                    );
                  })
                : null}
            </StepRow>
          </Fragment>
        ))
      ) : (
        <Text variant="hint">{t('detail.noSteps')}</Text>
      )}
    </View>
  );

  // The person's own rating and notes, under the ingredients. The rating has a label of its own, so it isn't read as part
  // of the notes. Without notes the block says so; the button under them is the same quiet one for adding and editing,
  // as writing a note is not done all the time
  const rating = (
    <View style={styles.rating}>
      <Text variant="label">{t('detail.rating')}</Text>
      <StarRating
        value={recipe.rating}
        onChange={editable ? (value) => saveMine({ rating: value }) : undefined}
        label={t('detail.rating')}
        starLabel={(count) => t('detail.ratingStar', { count })}
      />
    </View>
  );
  const notes = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.notes')}
      </Text>
      {recipe.notes ? <Text>{recipe.notes}</Text> : <Text variant="hint">{t('detail.notesEmpty')}</Text>}
      {editable ? (
        <View style={styles.share}>
          <Button
            variant="secondary"
            size="small"
            fit
            icon={recipe.notes ? PencilSimpleIcon : PlusIcon}
            label={recipe.notes ? t('detail.edit') : t('detail.notesAdd')}
            onPress={() => setWritingNotes(true)}
          />
        </View>
      ) : null}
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

  const sourceUrl = sourceLink(recipe.sourceNote, recipe.sourceUrl);
  // What the recipe is: title, description, source, times and tags
  const intro = (
    <View style={styles.intro}>
      <View style={styles.header}>
        <LargeTitle title={recipe.title} />
        {recipe.description ? <Text>{recipe.description}</Text> : null}
        {recipe.sourceNote ? (
          // A website can be opened (in a new tab on the web); any other source is just named
          sourceUrl ? (
            <Text variant="hint">
              {t('detail.sourceLabel')} <TextLink role="link" label={recipe.sourceNote} onPress={() => Linking.openURL(sourceUrl)} />
            </Text>
          ) : (
            <Text variant="hint">{t('detail.source', { source: recipe.sourceNote })}</Text>
          )
        ) : null}
      </View>
      {times.length ? <IconFacts icon={ClockIcon} facts={times} /> : null}
      {recipe.tags.length ? (
        <View style={styles.tags} accessibilityLabel={t('form.tags')}>
          {recipe.tags.map((tag) => (
            <Chip key={tag} label={tag} tone="quiet" />
          ))}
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
              {editable || targets.length ? (
                <Menu
                  label={t('detail.more')}
                  closeLabel={t('common.close')}
                  actions={[
                    ...(editable ? [{ label: t('detail.edit'), icon: PencilSimpleIcon, onPress: () => router.push(`/recipe/edit/${recipe.id}`) }] : []),
                    ...(movable ? [{ label: t('collections.move'), icon: MoveToFolderIcon, onPress: () => setPicking('move') }] : []),
                    ...(targets.length ? [{ label: t('collections.copy'), icon: CopyIcon, onPress: () => setPicking('copy') }] : []),
                    ...(editable ? [{ label: t('detail.delete'), icon: TrashIcon, onPress: remove, destructive: true }] : []),
                  ]}
                />
              ) : null}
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
              {/* Notes belong with what is read before cooking, so they sit under the ingredients */}
              {arrive(
                4,
                <View style={styles.column}>
                  {ingredients}
                  <Divider />
                  {rating}
                  {notes}
                </View>,
              )}
            </GridCell>
            <GridCell column={5} span={8}>
              {arrive(5, steps)}
            </GridCell>
          </Grid>
        ) : (
          <>
            {arrive(4, ingredients)}
            {/* Hairlines set the sections apart where they are one below the other */}
            {arrive(4, <Divider />)}
            {arrive(5, rating)}
            {arrive(5, notes)}
            {arrive(5, <Divider />)}
            {arrive(6, steps)}
          </>
        )}
      </Screen>
      {picking ? (
        <CollectionPickerSheet
          mode={picking}
          recipeTitle={recipe.title}
          from={inside}
          targets={targets}
          onPick={picking === 'move' ? moveTo : copyTo}
          onClose={() => setPicking(null)}
        />
      ) : null}
      {writingNotes ? (
        <NotesSheet
          initial={recipe.notes}
          onSave={(notes) => {
            setWritingNotes(false);
            saveMine({ notes });
          }}
          onClose={() => setWritingNotes(false)}
        />
      ) : null}
      <Toast
        visible={toast}
        title={recipe.ingredients.length === 1 ? t('detail.copiedTitleOne') : t('detail.copiedTitle', { count: recipe.ingredients.length })}
        text={t('detail.copiedHint')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.l },
  // The times follow the source note closely: they belong to the same block of facts about the recipe
  intro: { gap: spacing.s },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs },
  besideCover: { flex: 1, justifyContent: 'flex-end' },
  coverColumn: { width: '100%', aspectRatio: photoAspectRatio },
  // The title, description and source belong together
  header: { gap: spacing.xs },
  // The room under a heading, which the controls and then the list come after
  section: { marginBottom: spacing.s },
  controls: { marginBottom: spacing.xs },
  share: { marginTop: spacing.m },
  column: { gap: spacing.l },
  // The label, then the stars beside it; the stars' own room is part of their height
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  // Under the switch, in line with its label
  cookingHint: { marginTop: spacing.s, marginBottom: spacing.xs },
});
