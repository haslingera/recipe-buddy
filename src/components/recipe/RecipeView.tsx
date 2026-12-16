import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { IngredientGroupTitle } from './IngredientGroupTitle';
import { GrocerySheet } from './GrocerySheet';
import { NotesSheet } from './NotesSheet';
import { ServingsControl } from './ServingsControl';
import { CookingGuard, StepAnchor, StepTextWithTimes, StepTimerRow, useAtlasTimer } from './CookingTimers';
import { StepRow } from './StepRow';
import { Button, CheckRow, Chip, Divider, Grid, GridCell, IconFacts, LargeTitle, Photo, Presence, Screen, SheetPresence, Skeleton, StarRating, TakeList, Text, TextLink, Toast, Toggle, useWindowWidth } from '@/components/ui';
import { useHasTouch } from '@/components/ui/interaction';
import { BasketIcon, ChefHatFaceIcon, ClockIcon, CopyIcon, PencilSimpleIcon, PlusIcon, ShareIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { useCookingProgress } from '@/lib/cookingProgress';
import { formatAmount, formatMinutes } from '@/lib/format';
import { formatShownName, formatShownPart, formatShownQuantity } from '@/lib/ingredient';
import { shortIngredientName, shownIngredientName } from '@/lib/ingredientName';
import { startsGroup } from '@/lib/ingredientGroups';
import { ingredientListText } from '@/lib/ingredientList';
import type { ShownNutrition } from '@/lib/nutrition/nutrition';
import { nutritionSentence } from '@/lib/nutrition/sentence';
import { shareText } from '@/lib/shareText';
import { useUnitSystem } from '@/lib/unitPreference';
import { shortSource, sourceLink } from '@/lib/source';
import { useStepTarget } from '@/lib/stepTarget';
import { useTimers } from '@/lib/timers';
import { useCanStayAwake, useStayAwake } from '@/lib/useStayAwake';
import { coverMaxHeight, motion, pagePadding, pageWidth, photoAspectRatio, spacing, textStyles } from '@/theme';
import type { GroceryInput, GroceryItem, Recipe } from '@/types/recipe';

// From here the ingredients sit beside the preparation, the same width at which the recipe form splits
const sideBySideFrom = 900;

/** The person's own rating and notes, on a recipe of their own: saved straight from the page. */
export type RecipeMine = {
  /** False in a collection the account may only view: then they are only shown. */
  editable: boolean;
  onSave: (mine: { notes: string | null } | { rating: number | null }) => void;
};

type Props = {
  recipe: Recipe;
  /** Where the cover photo loads from, once it is known. */
  photo: string | null;
  /** The person's own rating and notes; without it (a recipe someone sent) there are none. */
  mine?: RecipeMine;
  /** A block above everything else, like the note on a recipe someone sent. */
  top?: ReactNode;
  /** Who added it, in a collection shared with others ("Added by Lena"); none for the account's own. */
  addedBy?: string | null;
  /** Hints that invite trying the servings, the ticks and cooking mode (a recipe someone sent, for a newcomer). */
  tryIt?: boolean;
  /** A block after everything else, like what the app does under a recipe someone sent. */
  bottom?: ReactNode;
  /** The cookbooks it is in, each opening its page. */
  cookbooks?: { id: string; name: string; onPress: () => void }[];
  /** The grocery list, for "Add to grocery list" beside sharing the ingredients (the recipe page). */
  groceries?: { items: GroceryItem[]; onAdd: (items: GroceryInput[]) => void };
  /** The page has the floating tab bar under it (the recipe page), so its end and the toast leave room for it. */
  tabBar?: boolean;
  /** A control right beside the title, like the recipe page's "⋯" menu. */
  titleAction?: ReactNode;
  /**
   * The recipe is shown in the app's language but written in another (`from`, a language code): being translated
   * (lines stand in for its description and steps), translated, or as written for want of a connection.
   */
  translation?: { state: 'translating' | 'translated' | 'offline'; from: string } | null;
  /**
   * What decides when the ticks and servings start over: by default the recipe's contents. The recipe page passes the
   * recipe as written, so its translation arriving clears nothing.
   */
  version?: string;
  /**
   * The recipe's id where it is kept (the recipe page): then the ticks, servings and cooking mode stay on this device
   * for a while (src/lib/cookingProgress.ts), and its times start timers. Without one (a recipe someone sent) they
   * last only while the page is open, and there are no timers.
   */
  progressKey?: string;
  /**
   * What is in it, said in a sentence under the ingredients (src/lib/nutrition/). `shown` is worked out from the recipe
   * as written; while it is being worked out (`working`), lines stand in for it. Without either, there is no sentence.
   */
  nutrition?: { shown: ShownNutrition | null; working: boolean; perIngredient?: boolean };
};

/**
 * A recipe as it is read and cooked: the cover, what it is, the ingredients (servings, units, ticks, sharing them),
 * the person's rating and notes, and the preparation with cooking mode. The recipe page and a recipe someone sent
 * (`/sent/[token]`) show it the same way.
 */
export function RecipeView({ recipe, photo, mine, top, addedBy, cookbooks, tryIt = false, bottom, tabBar = false, groceries, titleAction, translation, version, progressKey, nutrition }: Props) {
  const width = useWindowWidth();
  const sideBySide = width >= sideBySideFrom;
  const { t, language } = useLanguage();
  const editable = mine?.editable ?? false;
  const unitSystem = useUnitSystem();
  // A computer copies the list (as does a browser with no share sheet). The button's icon answers with a check for a
  // moment, and a toast says what was copied for a little longer
  const hasTouch = useHasTouch();
  const [copies, setCopies] = useState(0);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(false);
  // What the toast says: what was copied, or what went on the grocery list
  const [toastText, setToastText] = useState<{ title: string; text: string }>({ title: '', text: '' });
  // The screen atlas can open it with the grocery sheet open (see src/lib/atlas/frame.web.ts)
  const [shopping, setShopping] = useState(() => atlasScene('groceries'));
  useEffect(() => {
    if (!copies) return;
    const button = setTimeout(() => setCopied(false), 2000);
    const message = setTimeout(() => setToast(false), motion.toast);
    return () => {
      clearTimeout(button);
      clearTimeout(message);
    };
  }, [copies]);
  // Writing a note or rating while cooking must not clear what was ticked, so the stamp is what the recipe holds apart
  // from them (and from `updatedAt`, which a sync can change without the recipe changing)
  const stamp =
    version ?? JSON.stringify({ ...recipe, notes: null, rating: null, cookbookIds: null, updatedAt: null, language: null, translations: null });
  // Cooking mode, the ticked ingredients and the servings: kept for a while on the recipe page, and started over once
  // the recipe has been edited (they were made for what it was)
  // The screen atlas can open it cooking, or with a timer
  const atlasTimer = useAtlasTimer(recipe, Boolean(progressKey));
  const [progress, change] = useCookingProgress(progressKey ?? null, stamp, {
    cooking: atlasScene('cooking') || atlasScene('cookingTicked') || atlasTimer,
    // The atlas: the first ingredients ticked off, as halfway through cooking
    ticks: atlasScene('cookingTicked') ? { 0: true, 1: true, 3: true } : undefined,
  });
  const { ticks, servings, cooking } = progress;
  const setCooking = (value: boolean) => change({ cooking: value });
  // This recipe's timers, one per step at most
  const allTimers = useTimers();
  const timers = progressKey ? allTimers.filter((timer) => timer.recipeId === progressKey) : [];
  // A timer's chip or notification opens its step, which only shows the timer while cooking
  const target = useStepTarget(recipe.id);
  useEffect(() => {
    if (target && progressKey && !cooking) change({ cooking: true });
  }, [target, progressKey, cooking, change]);
  const translating = translation?.state === 'translating';
  // The language's name in the app's language ("German"); one the app has no name for, by its code
  const fromLanguage = translation ? t(`languageNames.${translation.from}`, { defaultValue: translation.from.toUpperCase() }) : '';
  const [writingNotes, setWritingNotes] = useState(() => atlasScene('notes'));
  useStayAwake(cooking);
  // What the line under the switch promises depends on what this device can do, not on the switch
  const canStayAwake = useCanStayAwake();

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
  const names = recipe.ingredients.map((ingredient) => formatShownName(ingredient.name, language, unitSystem));
  const converted = quantities.some((quantity) => quantity.converted) || names.some((name, index) => name !== recipe.ingredients[index].name);

  // Each ingredient's calories for the servings shown, and what they come to, while the menu has them shown
  const estimate = nutrition?.shown?.source === 'estimate' ? nutrition.shown : null;
  const perIngredient = Boolean(nutrition?.perIngredient && estimate);
  const kcalText = (kcal: number) => t('nutrition.kcal', { kcal: formatAmount(Math.round(kcal * factor), language) });
  const ingredientKcal = (id: string) => {
    // None for a line that couldn't be weighed, nor for one that has next to none (salt)
    const values = estimate?.byIngredient[id];
    return values && Math.round(values.kcal * factor) > 0 ? kcalText(values.kcal) : null;
  };
  const totalText =
    perIngredient && estimate
      ? recipe.servings && shownServings
        ? t(shownServings === 1 ? 'nutrition.totalOne' : 'nutrition.total', { kcal: formatAmount(Math.round(estimate.total.kcal * factor), language), count: shownServings })
        : t('nutrition.totalWhole', { kcal: formatAmount(Math.round(estimate.total.kcal), language) })
      : null;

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
      {tryIt && recipe.ingredients.length ? (
        <Text variant="hint" style={styles.controls}>
          {recipe.servings ? t('tryIt.ingredients') : t('tryIt.ticks')}
        </Text>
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
            label={shownIngredientName(names[index], Boolean(quantities[index].text))}
            checked={Boolean(ticks[index])}
            onChange={(checked) => change({ ticks: { ...ticks, [index]: checked } })}
            detail={perIngredient ? ingredientKcal(ingredient.id) : null}
          />
          </Fragment>
        ))
      ) : (
        <Text variant="hint">{t('detail.noIngredients')}</Text>
      )}
      {/* What is in it, closing the list as a cookbook's footnote does: quiet, and only where there is something to say */}
      {/* What the ingredients come to, for the servings shown, while the calories are shown per ingredient */}
      <Presence items={totalText ? [{ key: 'total', node: <Text variant="hint" style={styles.nutritionTotal}>{totalText}</Text> }] : []} />
      <Presence
        swap
        items={
          nutrition?.shown
            ? [
                {
                  key: 'nutrition',
                  node: <NutritionSentence {...nutritionSentence(nutrition.shown, recipe, language, t, (value) => formatAmount(value, language))} afterTotal={Boolean(totalText)} />,
                },
              ]
            : nutrition?.working
              ? [
                  {
                    key: 'nutritionWorking',
                    node: (
                      <View style={styles.nutrition}>
                        <Skeleton small lines={3} label={t('nutrition.working')} />
                      </View>
                    ),
                  },
                ]
              : []
        }
      />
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
                setToastText({
                  title:
                    recipe.ingredients.length === 1 ? t('detail.copiedTitleOne') : t('detail.copiedTitle', { count: recipe.ingredients.length }),
                  text: t('detail.copiedHint'),
                });
                setToast(true);
                setCopies((count) => count + 1);
              }
            }}
          />
          {groceries ? (
            <Button
              variant="secondary"
              size="small"
              fit
              icon={BasketIcon}
              label={t('detail.addToGroceries')}
              onPress={() => setShopping(true)}
            />
          ) : null}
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
          <Toggle size="small" icon={ChefHatFaceIcon} label={t('cook.mode')} value={cooking} onChange={setCooking} />
          {cooking ? (
            <Text variant="hint" style={styles.cookingHint}>
              {canStayAwake === false ? t('cook.hintNoWake') : t('cook.hint')}
            </Text>
          ) : tryIt ? (
            <Text variant="hint" style={styles.cookingHint}>
              {canStayAwake === false ? t('tryIt.cookingNoWake') : t('tryIt.cooking')}
            </Text>
          ) : null}
        </View>
      ) : null}
      {recipe.steps.length ? (
        recipe.steps.map((step, index) => {
          const timer = timers.find((each) => each.step === index);
          return (
            <Fragment key={index}>
              {/* Large steps have a hairline between them, the plain ones only space */}
              {cooking && index ? <Divider tight /> : null}
              <StepAnchor recipeId={recipe.id} step={index}>
                <StepRow
                  label={t('detail.step', { number: index + 1 })}
                  text={step.text}
                  content={
                    // While cooking, the times in it start a timer
                    cooking && progressKey && !translating ? (
                      <CookingGuard fallback={step.text}>
                        <StepTextWithTimes text={step.text} recipeId={progressKey} recipeTitle={recipe.title} step={index} timer={timer} />
                      </CookingGuard>
                    ) : undefined
                  }
                  cooking={cooking}
                  wide={wide}
                  first={index === 0}
                  pending={translating ? t('translation.translating', { language: fromLanguage }) : undefined}
                >
                  {/* While cooking, what the step uses, one per line: the part this step takes, scaled like the list. Ticking stays in the list above */}
                  {cooking && step.ingredients?.length ? (
                    <CookingGuard fallback={null}>
                      <TakeList
                        label={t('cook.take')}
                        wide={wide}
                        items={step.ingredients.flatMap((link) => {
                          const ingredient = recipe.ingredients.find((item) => item.id === link.ingredientId);
                          if (!ingredient) return [];
                          const amount =
                            link.amount != null && ingredient.amount !== null
                              ? formatShownPart(ingredient.unit, link.amount, language, factor, unitSystem)
                              : formatShownQuantity(ingredient, language, factor, unitSystem).text;
                          const name = formatShownName(shortIngredientName(ingredient.name), language, unitSystem);
                          return [{ amount, name: shownIngredientName(name, Boolean(amount)) }];
                        })}
                      />
                    </CookingGuard>
                  ) : null}
                  {/* The timer started from a time in this step */}
                  {/* Its room opens as it starts and closes as it stops, so the steps below glide instead of jumping */}
                  <Presence
                    items={
                      cooking && timer
                        ? [
                            {
                              key: timer.id,
                              node: (
                                <View style={styles.timerSlot}>
                                  <CookingGuard fallback={null}>
                                    <StepTimerRow timer={timer} />
                                  </CookingGuard>
                                </View>
                              ),
                            },
                          ]
                        : []
                    }
                  />
                </StepRow>
              </StepAnchor>
            </Fragment>
          );
        })
      ) : (
        <Text variant="hint">{t('detail.noSteps')}</Text>
      )}
    </View>
  );

  // The person's own rating sits under the title and their notes under the ingredients (below the preparation on a phone).
  // Without notes the block says so; the button under them is the same quiet one for adding and editing,
  // as writing a note is not done all the time
  const rating = (
    <StarRating
      value={recipe.rating}
      onChange={editable && mine ? (value) => mine.onSave({ rating: value }) : undefined}
      label={t('detail.rating')}
      starLabel={(count) => t('detail.ratingStar', { count })}
    />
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
        <LargeTitle title={recipe.title} trailing={titleAction} />
        {/* Right under the title: how it was liked is the first thing to know about it */}
        {mine && (recipe.rating || editable) ? <View style={styles.rating}>{rating}</View> : null}
        {recipe.description ? (
          translating ? <Skeleton label={t('translation.translating', { language: fromLanguage })} /> : <Text>{recipe.description}</Text>
        ) : null}
        {recipe.sourceNote ? (
          // A website can be opened (in a new tab on the web); any other source is just named
          sourceUrl ? (
            <Text variant="hint">
              {t('detail.sourceLabel')} <TextLink role="link" label={shortSource(recipe.sourceNote) ?? recipe.sourceNote} onPress={() => Linking.openURL(sourceUrl)} />
            </Text>
          ) : (
            <Text variant="hint">{t('detail.source', { source: shortSource(recipe.sourceNote) })}</Text>
          )
        ) : null}
        {addedBy ? <Text variant="hint">{t('detail.addedBy', { name: addedBy })}</Text> : null}
        {translation ? (
          // A quiet line, so it is clear where the text comes from (and why a phrase may read a little off)
          <Text variant="hint" accessibilityLiveRegion="polite">
            {translation.state === 'translating'
              ? t('translation.translating', { language: fromLanguage })
              : translation.state === 'offline'
                ? t('translation.offline', { language: fromLanguage })
                : t('translation.translated', { language: fromLanguage })}
          </Text>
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
      {cookbooks?.length ? (
        <Text variant="hint">
          {t('cookbooks.inCookbooks', { names: '' })}
          {cookbooks.map((cookbook, index) => (
            <Fragment key={cookbook.id}>
              {index ? ', ' : null}
              <TextLink role="link" label={cookbook.name} onPress={cookbook.onPress} />
            </Fragment>
          ))}
        </Text>
      ) : null}
    </View>
  );

  // The page shows at once, its blocks with it (no entrance on arriving: it was in the way when moving between pages).
  // A block that isn't there gets no frame, which would still take the gap
  const arrive = (_index: number, block: ReactNode) => (block ? <View>{block}</View> : null);

  return (
    <>
      <Screen
        titleInContent
        floating={tabBar ? 'bar' : undefined}
        contentContainerStyle={styles.content}
        // What the recipe is sits on the frame; how to cook it on the sheet, which sets the two apart
        above={
          <View style={styles.above}>
            {top ? arrive(0, top) : null}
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
          </View>
        }
      >
        {sideBySide ? (
          // The ingredients are short lines, so the preparation gets the wider part. The gap is the form's middle gap
          <Grid columns={12} columnGap={spacing.xxl}>
            <GridCell column={1} span={4}>
              {/* Notes belong with what is read before cooking, so they sit under the ingredients */}
              {arrive(
                4,
                <View style={styles.column}>
                  {ingredients}
                  {mine ? (
                    <>
                      <Divider />
                      {notes}
                    </>
                  ) : null}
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
            {arrive(5, steps)}
            {/* Notes after the preparation, where a phone's long page ends */}
            {mine ? arrive(6, <Divider />) : null}
            {mine ? arrive(6, notes) : null}
          </>
        )}
        {bottom ? arrive(7, bottom) : null}
      </Screen>
      <SheetPresence>
        {writingNotes ? (
          <NotesSheet
            initial={recipe.notes}
            onSave={(notes) => {
              setWritingNotes(false);
              mine?.onSave({ notes });
            }}
            onClose={() => setWritingNotes(false)}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {shopping && groceries ? (
          <GrocerySheet
            recipe={recipe}
            factor={factor}
            servings={recipe.servings ? shownServings : null}
            onListNow={groceries.items}
            onAdd={(items) => {
              setShopping(false);
              groceries.onAdd(items);
              setToastText({
                title: items.length === 1 ? t('groceries.addedOne') : t('groceries.added', { count: items.length }),
                text: items.length === 1 ? t('groceries.addedHintOne') : t('groceries.addedHint'),
              });
              setToast(true);
              setCopies((count) => count + 1);
            }}
            onClose={() => setShopping(false)}
          />
        ) : null}
      </SheetPresence>
      <Toast
        visible={toast}
        title={toastText.title}
        text={toastText.text}
        floating={tabBar ? 'bar' : undefined}
      />
    </>
  );
}

/** What is in it, closing the ingredient list; a website's own figures say where they are from on a line of their own. */
function NutritionSentence({ sentence, from, afterTotal }: { sentence: string; from: string | null; afterTotal: boolean }) {
  return (
    <View style={afterTotal ? styles.nutritionAfterTotal : styles.nutrition}>
      <Text variant="hint">{sentence}</Text>
      {from ? (
        <Text variant="hint" style={styles.nutritionFrom}>
          {from}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.l },
  // On the frame, with the page's gap between its blocks
  above: { gap: spacing.l },
  // Room above a timer for its halo, inside it so the room opens and closes with it
  timerSlot: { paddingTop: spacing.s },
  // The times follow the source note closely: they belong to the same block of facts about the recipe
  intro: { gap: spacing.s },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs },
  besideCover: { flex: 1, justifyContent: 'flex-end' },
  coverColumn: { width: '100%', aspectRatio: photoAspectRatio },
  // The title, description and source belong together
  header: { gap: spacing.xs },
  // The room under a heading, which the controls and then the list come after
  // A heading sits low in its line: pulled up by its line's room, a heading looks as far below the hairline above it
  // as the buttons ending the section before look above that hairline
  section: { marginTop: -(textStyles.heading.lineHeight - textStyles.heading.fontSize), marginBottom: spacing.s },
  controls: { marginBottom: spacing.xs },
  // Looks as far below the last ingredient's text as the buttons are below the sentence's: the row already keeps room
  // under its box, a little more than that gap, so the sentence moves up into it
  nutrition: { marginTop: -spacing.xs / 2 },
  // The total sits where the sentence would, and the sentence a line's gap below it
  nutritionTotal: { marginTop: -spacing.xs / 2 },
  nutritionAfterTotal: { marginTop: spacing.s },
  nutritionFrom: { marginTop: spacing.xs },
  // Sharing them and putting them on the grocery list, side by side while there is room
  share: { marginTop: spacing.m, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  column: { gap: spacing.l },
  // The stars' own room is part of their height, so they sit on the title's edge with a little pulled back
  rating: { marginStart: -spacing.s, marginVertical: -spacing.xs },
  // Under the switch, in line with its label
  cookingHint: { marginTop: spacing.s, marginBottom: spacing.xs },
});
