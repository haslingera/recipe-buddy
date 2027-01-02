import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { IngredientGroupTitle } from './IngredientGroupTitle';
import { GrocerySheet } from './GrocerySheet';
import { IngredientSheet } from './IngredientSheet';
import { MissingSheet } from './MissingSheet';
import { NotesSheet } from './NotesSheet';
import { OwnRating } from './OwnRating';
import { ServingsControl } from './ServingsControl';
import { CookingGuard, StepAnchor, StepTextWithTimes, StepTimerRow, useKnobTimer } from './CookingTimers';
import { StepRow } from './StepRow';
import { Appear, type BackStep, Button, CheckRow, Chip, Divider, Grid, GridCell, IconButton, IconFacts, LargeTitle, Menu, MenuOpenContext, Photo, PhotoViewer, Presence, Screen, SheetPresence, Skeleton, StarRating, TakeList, Text, TextLink, Toast, Toggle, useWindowWidth } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { hoverGroup, useHasTouch } from '@/components/ui/interaction';
import { usePageScroll } from '@/components/ui/scrollContext';
import { BasketIcon, ChefHatFaceIcon, CopyIcon, PencilSimpleIcon, PlusIcon, ShareIcon, SwapIcon } from '@/components/ui/icons';
import { localeFor, useLanguage } from '@/i18n';
import { swapScene } from '@/lib/atlas/substitutes';
import { recipeGroceries } from '@/lib/groceries';
import { useOnKnob } from '@/lib/knobs';
import { useCookingProgress } from '@/lib/cookingProgress';
import { dishKind, type DishKind } from '@/lib/dishDrawing';
import { formatAmount, formatMinutes } from '@/lib/format';
import { formatShownName, formatShownPart, formatShownQuantity, parseIngredientLine } from '@/lib/ingredient';
import { shortIngredientName, shownIngredientName } from '@/lib/ingredientName';
import { startsGroup } from '@/lib/ingredientGroups';
import { ingredientListText } from '@/lib/ingredientList';
import type { ShownNutrition } from '@/lib/nutrition/nutrition';
import { nutritionSentence } from '@/lib/nutrition/sentence';
import { shareText } from '@/lib/shareText';
import { shownStepText } from '@/lib/stepAmounts';
import { changedStep, changesByStep, requestKey, swappedIngredients, textKey, type StepChange, type Swap } from '@/lib/substitutes';
import { swapItems, swapRow, swapSentence, type Shown } from '@/lib/swapText';
import { substituteRequest } from '@/lib/useSubstitutes';
import { useUnitSystem } from '@/lib/unitPreference';
import { shortSource, sourceLink } from '@/lib/source';
import { useStepTarget } from '@/lib/stepTarget';
import { useOpened, WhenOpened } from '@/lib/useOpened';
import { useTimers, type CookingTimer } from '@/lib/timers';
import { useCanStayAwake, useStayAwake } from '@/lib/useStayAwake';
import { colors, contentEdge, coverMaxHeight, motion, photoAspectRatio, radius, spacing } from '@/theme';
import type { GroceryInput, GroceryItem, Ingredient, Recipe, Step } from '@/types/recipe';

/** The dish drawing on a recipe without a photo: across the page, and beside the text (from 900px). */
const drawnCoverAcross = 128;
const drawnCoverBeside = 96;

// From here the ingredients sit beside the preparation, the same width at which the recipe form splits
const sideBySideFrom = 900;

/** The person's own rating and notes, on a recipe of their own: saved straight from the page. */
export type RecipeMine = {
  /** False in a collection the account may only view: then they are only shown. */
  editable: boolean;
  /** Done once the recipe the page is given holds it. */
  onSave: (mine: { notes: string | null } | { rating: number | null }) => Promise<void>;
};

/** The sheets over the page. "Swap it out" asks which ingredient (`missing`), then that one's opens (its place in the list). */
type OpenSheet = { kind: 'notes' } | { kind: 'groceries' } | { kind: 'missing' } | { kind: 'ingredient'; index: number };

type Props = {
  recipe: Recipe;
  /** Where the cover photo loads from, once it is known (or a bundled one, the photo knob's sample). */
  photo: string | number | null;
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
  groceries?: { items: GroceryItem[]; onAdd: (items: GroceryInput[]) => void; /** What starts ticked in its sheet; everything without it. */ only?: string[] };
  /** The page has the floating tab bar under it (the recipe page), so its end and the toast leave room for it. */
  tabBar?: boolean;
  /** A control right beside the title, like the recipe page's "⋯" menu. */
  titleAction?: ReactNode;
  /**
   * The back-to line at the page's top instead of a navigation bar (`Screen header`): the way back, what sits at the
   * line's end (a phone's ⋯), and what joins it once the title has scrolled under it (the ⋯ from 640px).
   */
  header?: { steps: BackStep[]; trailing?: ReactNode; joinedTrailing?: ReactNode; joinedMenu?: ReactNode; startScrolled?: boolean };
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
  /**
   * Where an ingredient may not fit what the person eats, by its id: "(not vegan, try oat milk)", quietly after it
   * (src/lib/diet/diet.ts). None after one that was swapped.
   */
  dietHints?: Record<string, string>;
  /** Holding one of its tags (as shown) opens that tag's sheet, to change it on every recipe. Left out where it can't. */
  onHoldTag?: (tag: string) => void;
  /** Another toast of the page's (a tag changed, with Undo), in the same place as the page's own: the newer shows. */
  otherToast?: { visible: boolean; title: string; action?: { label: string; onPress: () => void } };
  /** Its drawing where the recipe comes with one; else the title says which. */
  drawing?: DishKind;
  /** How long it takes in all, in place of its times (an idea of Just cook, whose time is known before its recipe). */
  minutes?: number;
  /** Its ingredients and steps are still being written: lines stand in for them, read out as this. */
  writing?: string;
  /** The recipe page's knobs (src/lib/knobs.ts): cooking mode, a timer, writing a note, the grocery sheet. */
  knobs?: Readonly<Record<string, string | undefined>>;
};

/**
 * A recipe as it is read and cooked: the cover, what it is, the ingredients (servings, units, ticks, sharing them),
 * the person's rating and notes, and the preparation with cooking mode. The recipe page and a recipe someone sent
 * (`/sent/[token]`) show it the same way.
 */
export function RecipeView({ recipe, photo, mine, top, addedBy, cookbooks, tryIt = false, bottom, tabBar = false, groceries, titleAction, header, translation, version, progressKey, nutrition, dietHints, drawing, minutes, writing, knobs = noKnobs, onHoldTag, otherToast }: Props) {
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
  // One toast at a time in the toast's place: the one that came last, which keeps its words while it goes
  const otherVisible = otherToast?.visible ?? false;
  const [toasts, setToasts] = useState({ own: toast, other: otherVisible, last: 'own' as 'own' | 'other' });
  if (toasts.own !== toast || toasts.other !== otherVisible) {
    setToasts({ own: toast, other: otherVisible, last: otherVisible && !toasts.other ? 'other' : toast && !toasts.own ? 'own' : toasts.last });
  }
  // Which sheet is open, not state of the page: opening or closing one would render the whole recipe again just as it
  // should move
  const opened = useOpened<OpenSheet>();
  const setSheet = opened.set;
  const closeSheet = () => setSheet(null);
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
  const stamp = useMemo(
    () => version ?? JSON.stringify({ ...recipe, notes: null, rating: null, cookbookIds: null, updatedAt: null, language: null, translations: null }),
    [version, recipe],
  );
  // Cooking mode, the ticked ingredients and the servings: kept for a while on the recipe page, and started over once
  // the recipe has been edited (they were made for what it was)
  // Switched to cooking, some ingredients ticked off (as halfway through) or with a timer, from the knobs
  const knobTimer = useKnobTimer(recipe, progressKey ? knobs.timer : undefined);
  const [progress, change] = useCookingProgress(progressKey ?? null, stamp, { cooking: knobTimer });
  const { ticks, servings, cooking } = progress;
  // Made up for the screen atlas and the dev panel, and never kept
  const swapKnob = useMemo(() => swapScene(knobs.swap, language), [knobs.swap, language]);
  // Shown in another language, the recipe has other words: what was swapped there waits until it is back
  const texts = useMemo(() => textKey([language, recipe.ingredients.map(({ name }) => name), recipe.steps.map(({ text }) => text)]), [language, recipe]);
  const swaps = useMemo(
    () => swapKnob?.swaps ?? (Object.fromEntries(Object.entries(progress.swaps).filter(([, swap]) => swap.texts === texts)) as Record<number, Swap>),
    [swapKnob, progress.swaps, texts],
  );
  // A sheet switched open from the knobs
  const swapSheet = swapKnob?.picking ? 'missing' : (swapKnob?.asked ?? null);
  useEffect(() => {
    if (knobs.sheet === 'groceries') setSheet({ kind: 'groceries' });
    else if (knobs.notes === 'writing') setSheet({ kind: 'notes' });
    else if (swapSheet === 'missing') setSheet({ kind: 'missing' });
    else setSheet(swapSheet === null ? null : { kind: 'ingredient', index: swapSheet });
  }, [knobs.sheet, knobs.notes, swapSheet, setSheet]);
  const askAbout = useCallback((index: number) => setSheet({ kind: 'ingredient', index }), [setSheet]);
  const latestBuy = useRef<(index: number) => void>(() => {});
  const buyOne = useCallback((index: number) => latestBuy.current(index), []);
  const stepChanges = useMemo(() => changesByStep(swaps), [swaps]);
  // What is cooked with, for sharing the ingredients and the grocery list
  const cookedWith = useMemo(() => swappedIngredients(recipe.ingredients, swaps, (line) => parseIngredientLine(line)), [recipe.ingredients, swaps]);
  const setCooking = (value: boolean) => change({ cooking: value });
  // The same function for good, so ticking one ingredient renders that row and not every other one
  const latest = useRef({ ticks, change });
  useLayoutEffect(() => {
    latest.current = { ticks, change };
  });
  const tick = useCallback((index: number, checked: boolean) => latest.current.change({ ticks: { ...latest.current.ticks, [index]: checked } }), []);
  // This recipe's timers, one per step at most
  const allTimers = useTimers();
  const timers = progressKey ? allTimers.filter((timer) => timer.recipeId === progressKey) : [];
  // A timer's chip or notification opens its step, which only shows the timer while cooking
  const target = useStepTarget(recipe.id);
  useEffect(() => {
    if (target && progressKey && !cooking) change({ cooking: true });
  }, [target, progressKey, cooking, change]);
  // Written while the page is open, the ingredients and steps fade in where the lines stood
  const [arrives] = useState(Boolean(writing));
  const arriving = (node: ReactNode) => (arrives && !writing ? <Appear distance={0} duration={motion.base}>{node}</Appear> : node);
  const translating = translation?.state === 'translating';
  // The language's name in the app's language ("German"); one the app has no name for, by its code
  const fromLanguage = translation ? t(`languageNames.${translation.from}`, { defaultValue: translation.from.toUpperCase() }) : '';
  // Cooking mode switched from the knobs, after which the switch is the person's again; a timer needs it on
  const cookingKnob = knobs.cooking ?? (knobs.timer ? 'on' : undefined);
  useEffect(() => {
    if (!cookingKnob) return;
    change({ cooking: cookingKnob !== 'off', ticks: cookingKnob === 'ticked' ? { 0: true, 1: true, 3: true } : {} });
    // Only when the knob is switched
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cookingKnob]);
  // The cover opened large (docs/mocks/photo-viewer.html); switched open, or zoomed in, from the dev panel or the atlas
  const [viewing, setViewing] = useState(false);
  useOnKnob(knobs.viewer, (value) => setViewing(value !== undefined));
  useStayAwake(cooking);
  // What the line under the switch promises depends on what this device can do, not on the switch
  const canStayAwake = useCanStayAwake();

  const times = minutes
    ? [{ value: formatMinutes(minutes, t), label: t('detail.totalLabel') }]
    : [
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

  const shown: Shown = { t, language, factor, system: unitSystem };
  // Its row as it is cooked: what stands in for it, and what for
  const lineOf = (index: number) => {
    const swap = swaps[index];
    const written = { value: quantities[index].text, label: shownIngredientName(names[index], Boolean(quantities[index].text)), hint: null };
    if (!swap) return written;
    // Left out, it stays where it was, crossed out, with how to do without it: gone from the list it would seem lost
    if (swap.without) return { ...written, hint: [t('swap.left'), swap.note ? swapSentence(swap.note, shown) : ''].filter(Boolean).join(' ') };
    return { ...swapRow(swap, shown), hint: t('swap.insteadOf', { name: swap.name }) };
  };
  // Not while its text is still being translated: the answer is written into the steps as they read
  const canAsk = recipe.ingredients.length > 0 && !translating;
  // While cooking beside the steps the line is away, and with it the ways to the sheet
  const offered = canAsk && !(cooking && sideBySide);
  const setSwap = (index: number, swap: Swap | null) => {
    const { [index]: _gone, ...others } = progress.swaps;
    // Another thing to get out: not ticked yet
    change({ swaps: swap ? { ...others, [index]: { ...swap, texts } } : others, ticks: { ...ticks, [index]: false } });
    closeSheet();
  };

  // Each ingredient's calories for the servings shown, while the menu has them shown
  const estimate = nutrition?.shown?.source === 'estimate' ? nutrition.shown : null;
  const perIngredient = Boolean(nutrition?.perIngredient && estimate);
  const kcalText = (kcal: number) => t('nutrition.kcal', { kcal: formatAmount(Math.round(kcal * factor), language) });
  const ingredientKcal = (id: string) => {
    // None for what was swapped: the figures are for the recipe as written; none for a line
    // that couldn't be weighed, nor for one that has next to none (salt)
    const values = estimate?.byIngredient[id];
    return values && Math.round(values.kcal * factor) > 0 ? kcalText(values.kcal) : null;
  };

  // Not while cooking. What is in it and the tags, a block of its own set apart by a hairline: quiet, and only where there is something to
  // say (the sentence or it being worked out, the tags). It comes
  // after the notes: beside the preparation last in its column, one below the other last on the page
  const aboutFood = (
      <Presence
        items={
          !cooking && (nutrition?.shown || nutrition?.working || recipe.tags.length)
            ? [
                {
                  key: 'nutritionBlock',
                  roomAtOnce: true,
                  node: (
                    <View style={styles.nutritionBlock}>
                      <Divider />
                      <Presence
                        swap
                        items={
                          nutrition?.shown
                            ? [
                                {
                                  key: 'nutrition',
                                  node: <NutritionSentence {...nutritionSentence(nutrition.shown, recipe, language, t, (value) => formatAmount(value, language))} />,
                                },
                              ]
                            : nutrition?.working
                              ? [{ key: 'nutritionWorking', node: <Skeleton small lines={3} label={t('nutrition.working')} /> }]
                              : []
                        }
                      />
                      {/* A hairline between what is in it and the tags, when there are both */}
                      {recipe.tags.length && (nutrition?.shown || nutrition?.working) ? <Divider /> : null}
                      {recipe.tags.length ? (
                        <View style={styles.tags} accessibilityLabel={t('form.tags')}>
                          {recipe.tags.map((tag) => (
                            <Chip
                              key={tag}
                              label={tag}
                              tone="quiet"
                              onLongPress={onHoldTag ? () => onHoldTag(tag) : undefined}
                              longPressLabel={t('tags.holdAction')}
                            />
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ),
                },
              ]
            : []
        }
      />
  );
  const list = (
    <>
      <Text variant="heading" style={styles.section}>
        {t('detail.ingredients')}
      </Text>
      {arriving(
        <>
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
      {writing ? (
        <Skeleton label={writing} widths={[62, 54, 38, 44, 58, 40]} />
      ) : recipe.ingredients.length ? (
        // Close together, as a list: each row already has room above and below its line, so 4px more sets one ingredient
        // on two lines apart from the next
        <View style={styles.ingredientRows}>
        {recipe.ingredients.map((ingredient, index) => {
          const line = lineOf(index);
          return (
          <Fragment key={index}>
          {startsGroup(recipe.ingredients, index) && ingredient.group ? <IngredientGroupTitle title={ingredient.group} first={index === 0} /> : null}
            <IngredientLine
              index={index}
              value={line.value}
              label={line.label}
              hint={line.hint}
              aside={swaps[index] ? null : (dietHints?.[ingredient.id] ?? null)}
              checked={Boolean(ticks[index])}
              // Left out, there is nothing to tick: pressing it opens its sheet, where it can come back
              onOutPress={swaps[index]?.without ? askAbout : undefined}
              onTick={tick}
              onAsk={offered ? askAbout : undefined}
              onBuy={groceries ? buyOne : undefined}
              detail={perIngredient && !swaps[index] ? ingredientKcal(ingredient.id) : null}
            />
          </Fragment>
          );
        })}
        </View>
      ) : (
        <Text variant="hint">{t('detail.noIngredients')}</Text>
      )}
        </>,
      )}
    </>
  );
  const sharing = {
    // A touch device hands the list to the share sheet; a computer copies it
    icon: hasTouch ? ShareIcon : CopyIcon,
    label: hasTouch ? t('detail.share') : t('detail.copy'),
    confirmed: copied,
    onPress: async () => {
      const outcome = await shareText({
        sheet: hasTouch,
        title: shownServings ? t('detail.shareTitle', { title: recipe.title, count: shownServings }) : recipe.title,
        text: ingredientListText(cookedWith, language, factor, unitSystem),
      });
      if (outcome === 'copied') {
        setCopied(true);
        setToastText({
          title:
            cookedWith.length === 1 ? t('detail.copiedTitleOne') : t('detail.copiedTitle', { count: cookedWith.length }),
          text: t('detail.copiedHint'),
        });
        setToast(true);
        setCopies((count) => count + 1);
      }
    },
  };
  const ingredients = (
    <View>
      {list}
      {/* Not while cooking beside the steps: what is at the stove is the list itself. One below the other they stay, as
          they are above the cooking-mode switch, and closing them would move it from under the finger */}
      <Presence
        items={
          recipe.ingredients.length && !(cooking && sideBySide)
            ? [
                {
                  key: 'share',
                  // Back as the steps beside it get smaller again: the page keeps its place (as `edit` and `nutritionBlock` below)
                  roomAtOnce: true,
                  node: (
        <View>
        {canAsk ? (
          <Text variant="hint" style={styles.ask}>
            {`${t('swap.ask')} `}
            <TextLink label={t('swap.askAction')} onPress={() => setSheet({ kind: 'missing' })} />
          </Text>
        ) : null}
        {/* To any app: a shopping list, a note, a message. For the servings shown; nothing to share once all were left out */}
        {cookedWith.length ? (
        <View style={[styles.share, canAsk && styles.shareAfterAsk]}>
          {groceries ? (
            <>
              <Button
                variant="secondary"
                size="small"
                fit
                icon={BasketIcon}
                label={t('detail.addToGroceries')}
                onPress={() => setSheet({ kind: 'groceries' })}
              />
              <IconButton framed size="small" {...sharing} />
            </>
          ) : (
            // On its own it says what it does
            <Button variant="secondary" size="small" fit {...sharing} />
          )}
        </View>
        ) : null}
        </View>
                  ),
                },
              ]
            : []
        }
      />
    </View>
  );

  const steps = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.steps')}
      </Text>
      {arriving(
        <>
      {recipe.steps.length ? (
        <View style={styles.controls}>
          {/* Under the heading of what it changes; what it does shows at once, so it needs no words. Someone trying the
              app is told it is worth trying */}
          <CookingSwitch cooking={cooking} onChange={setCooking} />
          {tryIt && !cooking ? (
            <Text variant="hint" style={styles.cookingHint}>
              {canStayAwake === false ? t('tryIt.cookingNoWake') : t('tryIt.cooking')}
            </Text>
          ) : null}
        </View>
      ) : null}
      {writing ? (
        <View style={{ gap: spacing.l }}>
          <Skeleton label={writing} widths={[96, 88, 42]} />
          <Skeleton label={writing} widths={[92, 70]} />
        </View>
      ) : recipe.steps.length ? (
        recipe.steps.map((step, index) => (
          <RecipeStep
            key={index}
            step={step}
            index={index}
            recipeId={recipe.id}
            recipeTitle={recipe.title}
            ingredients={recipe.ingredients}
            progressKey={progressKey}
            timer={timers.find((each) => each.step === index)}
            cooking={cooking}
            wide={wide}
            factor={factor}
            changes={stepChanges[index]}
            swaps={swaps}
            pending={translating ? t('translation.translating', { language: fromLanguage }) : undefined}
          />
        ))
      ) : (
        <Text variant="hint">{t('detail.noSteps')}</Text>
      )}
        </>,
      )}
    </View>
  );

  // The person's own rating sits under the title and their notes under the ingredients (below the preparation on a phone).
  // Without notes the block says so; the button under them is the same quiet one for adding and editing,
  // as writing a note is not done all the time
  const rating = (
    <OwnRating value={recipe.rating} onSave={editable && mine ? (value) => mine.onSave({ rating: value }) : undefined} />
  );
  const notes = (
    <View>
      <Text variant="heading" style={styles.section}>
        {t('detail.notes')}
      </Text>
      {recipe.notes ? <Text>{recipe.notes}</Text> : <Text variant="hint">{t('detail.notesEmpty')}</Text>}
      <Presence
        items={
          editable && !cooking
            ? [
                {
                  key: 'edit',
                  roomAtOnce: true,
                  node: (
        <View style={styles.notesEdit}>
          <Button
            variant="secondary"
            size="small"
            fit
            icon={recipe.notes ? PencilSimpleIcon : PlusIcon}
            label={recipe.notes ? t('detail.edit') : t('detail.notesAdd')}
            onPress={() => setSheet({ kind: 'notes' })}
          />
        </View>
                  ),
                },
              ]
            : []
        }
      />
    </View>
  );

  // Beside the text the cover is at least 4:3 in its column, the whole photo or the drawing's frame (taller only where the
  // text beside it is taller, a photo then cropped from its center). Across the page it is 4:3 only while that stays low
  // enough (a phone); wider, it keeps this height and is cropped to a banner
  const kind = useMemo(() => drawing ?? dishKind(recipe.title, recipe.tags), [drawing, recipe.title, recipe.tags]);
  const coverHeight = Math.min((width - 2 * contentEdge(width)) / photoAspectRatio, coverMaxHeight);
  // Without a photo, a drawing of the dish takes its place, in the same frame (docs/mocks/dish-drawings.html)
  const cover = (
    <View style={sideBySide ? styles.coverColumn : { height: coverHeight }}>
      {/* Holds the column open at 4:3, so a wide column doesn't flatten the cover into a strip */}
      {sideBySide ? <View style={styles.coverRatio} /> : null}
      {recipe.imagePath ? (
        <Photo
          rounded
          fill
          source={photo}
          label={t('detail.photoAlt', { title: recipe.title })}
          pressHint={t('photoViewer.openHint')}
          onPress={() => setViewing(true)}
        />
      ) : (
        <View style={styles.drawnCover}>
          <DishDrawing kind={kind} size={sideBySide ? drawnCoverBeside : drawnCoverAcross} />
        </View>
      )}
    </View>
  );

  const sourceUrl = sourceLink(recipe.sourceNote, recipe.sourceUrl);
  // What the recipe is: title and description, the rating, the facts (times, source and cookbooks, who added it, the
  // translation); the tags close the ingredients. The space is only between blocks that are there (a gap, no block has a margin of its
  // own), so a recipe without a description, a rating, times or a source is spaced just as evenly
  // Where it is from and which cookbooks it is in, one line: "Source: example.com • in Weeknight dinners"
  const inCookbooks = cookbooks?.length ? (
    <>
      {recipe.sourceNote ? t('cookbooks.inCookbooksAfter', { names: '' }) : t('cookbooks.inCookbooks', { names: '' })}
      {cookbooks.map((cookbook, index) => (
        <Fragment key={cookbook.id}>
          {index ? ', ' : null}
          <TextLink role="link" label={cookbook.name} onPress={cookbook.onPress} />
        </Fragment>
      ))}
    </>
  ) : null;
  const sourceLine =
    recipe.sourceNote || inCookbooks ? (
      <Text variant="hint">
        {recipe.sourceNote ? (
          // A website can be opened (in a new tab on the web); any other source is just named
          sourceUrl ? (
            <>
              {t('detail.sourceLabel')} <TextLink role="link" label={shortSource(recipe.sourceNote) ?? recipe.sourceNote} onPress={() => Linking.openURL(sourceUrl)} />
            </>
          ) : (
            t('detail.source', { source: shortSource(recipe.sourceNote) })
          )
        ) : null}
        {recipe.sourceNote && inCookbooks ? ' • ' : null}
        {inCookbooks}
      </Text>
    ) : null;
  const facts = times.length || sourceLine || addedBy || translation;
  const intro = (
    <View style={styles.intro}>
      <View style={styles.about}>
        <View style={styles.titleBlock}>
          <LargeTitle title={recipe.title} trailing={titleAction} />
          {recipe.description ? (
            translating ? <Skeleton label={t('translation.translating', { language: fromLanguage })} /> : <Text>{recipe.description}</Text>
          ) : null}
        </View>
        {/* The stars one can press have room around them to press: pulled out by it, they line up with the title and
            look as far from what is above and below as the other blocks */}
        {mine && (recipe.rating || editable) ? <View style={editable ? styles.ratingPressable : undefined}>{rating}</View> : null}
        {facts ? (
          // The times as a plain sentence, the numbers in the semibold, with the source and the bylines close under it
          <View style={styles.facts}>
            {times.length ? <IconFacts facts={times} /> : null}
            {sourceLine}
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
        ) : null}
      </View>
    </View>
  );

  const addGroceries = (items: GroceryInput[]) => {
    groceries?.onAdd(items);
    setToastText({
      title: items.length === 1 ? t('groceries.addedOne') : t('groceries.added', { count: items.length }),
      text: items.length === 1 ? t('groceries.addedHintOne') : t('groceries.addedHint'),
    });
    setToast(true);
    setCopies((count) => count + 1);
  };

  // Straight onto the list, without the sheet that asks which ones
  const buy = (ingredients: Ingredient[]) =>
    addGroceries(recipeGroceries({ ...recipe, ingredients }, factor, unitSystem, localeFor(language)).map(({ key, ...item }) => item));
  useLayoutEffect(() => {
    // One that was swapped: what is cooked with instead. One left out is what is missing at home
    latestBuy.current = (index) =>
      buy(swappedIngredients([recipe.ingredients[index]], swaps[index] && !swaps[index].without ? { 0: swaps[index] } : {}, (line) => parseIngredientLine(line)));
  });

  // The page shows at once, its blocks with it (no entrance on arriving: it was in the way when moving between pages).
  // A block that isn't there gets no frame, which would still take the gap
  const arrive = (_index: number, block: ReactNode) => (block ? <View>{block}</View> : null);

  return (
    <>
      <Screen
        titleInContent={!header}
        // A recipe with a photo starts with it under the line, one without with its title
        header={header ? { ...header, photoFirst: Boolean(cover) || Boolean(top) } : undefined}
        floating={tabBar ? 'bar' : undefined}
        contentContainerStyle={styles.content}
        // What the recipe is sits on the frame; how to cook it on the sheet, which sets the two apart
        above={
          <View style={styles.above}>
            {top ? arrive(0, top) : null}
            {sideBySide ? (
              // The same columns as the lists below: the photo as wide as the ingredients, the rest as the preparation
              <Grid columns={12} columnGap={spacing.xxl}>
                <GridCell column={1} span={5} stretch>
                  {/* As tall as the text beside it (never a sliver), cropped from its center */}
                  {cover}
                </GridCell>
                <GridCell column={6} span={7} stretch>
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
            <GridCell column={1} span={5}>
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
                  {aboutFood}
                </View>,
              )}
            </GridCell>
            <GridCell column={6} span={7}>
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
            {arrive(6, aboutFood)}
          </>
        )}
        {bottom ? arrive(7, bottom) : null}
      </Screen>
      {viewing && recipe.imagePath ? (
        <PhotoViewer
          photos={[{ key: 'cover', source: photo ?? null, ratio: photoAspectRatio }]}
          index={0}
          caption={() => recipe.title}
          photoLabel={() => t('detail.photoAlt', { title: recipe.title })}
          closeLabel={t('common.close')}
          previousLabel={t('photoViewer.previous')}
          nextLabel={t('photoViewer.next')}
          still={knobs.viewer !== undefined}
          zoom={knobs.viewer === 'zoomed' ? 2.5 : undefined}
          onClose={() => setViewing(false)}
        />
      ) : null}
      <WhenOpened opened={opened}>
        {(open) => (
          <>
            <SheetPresence>
              {open?.kind === 'notes' ? (
                <NotesSheet
                  initial={recipe.notes}
                  onSave={(notes) => {
                    closeSheet();
                    mine?.onSave({ notes });
                  }}
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
            <SheetPresence>
              {open?.kind === 'groceries' && groceries ? (
                <GrocerySheet
                  recipe={{ ...recipe, ingredients: cookedWith }}
                  factor={factor}
                  unitSystem={unitSystem}
                  servings={recipe.servings ? shownServings : null}
                  onListNow={groceries.items}
                  only={groceries.only}
                  onAdd={(items) => {
                    closeSheet();
                    addGroceries(items);
                  }}
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
            <SheetPresence>
              {open?.kind === 'missing' && canAsk ? (
                <MissingSheet
                  lines={recipe.ingredients.map((ingredient, index) => {
                    const { value, label, hint } = lineOf(index);
                    return { title: [value, label].filter(Boolean).join(' '), hint, group: startsGroup(recipe.ingredients, index) ? ingredient.group : undefined };
                  })}
                  onPick={askAbout}
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
            <SheetPresence>
              {open?.kind === 'ingredient' && recipe.ingredients[open.index] ? (
                <IngredientSheet
                  // Another ingredient, or the recipe changed meanwhile: another question
                  key={requestKey(substituteRequest(recipe, open.index, language))}
                  name={shortIngredientName(names[open.index])}
                  request={substituteRequest(recipe, open.index, language)}
                  swap={swaps[open.index]}
                  factor={factor}
                  unitSystem={unitSystem}
                  made={swapKnob?.made}
                  onSwap={(swap) => setSwap(open.index, swap)}
                  onUndo={() => setSwap(open.index, null)}
                  onGroceries={
                    groceries
                      ? () => {
                          buy([recipe.ingredients[open.index]]);
                          closeSheet();
                        }
                      : undefined
                  }
                  onClose={closeSheet}
                />
              ) : null}
            </SheetPresence>
          </>
        )}
      </WhenOpened>
      {toasts.last === 'other' && otherToast ? (
        <Toast {...otherToast} floating={tabBar ? 'bar' : undefined} />
      ) : (
        <Toast visible={toast} title={toastText.title} text={toastText.text} floating={tabBar ? 'bar' : undefined} />
      )}
    </>
  );
}

/**
 * The switch for cooking mode. It turns at once and the page follows right after it has been drawn: every step then
 * renders and is laid out larger, which would otherwise hold the switch still for a moment under the finger.
 */
function CookingSwitch({ cooking, onChange }: { cooking: boolean; onChange: (cooking: boolean) => void }) {
  const { t } = useLanguage();
  const page = usePageScroll();
  // What was just pressed, until the page has it
  const [pressed, setPressed] = useState<boolean | null>(null);
  const latest = useRef(onChange);
  useLayoutEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    if (pressed === null) return;
    // The next frame draws the switch turning; what comes after it is the page's
    let after: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      after = setTimeout(() => {
        // The switch stays under the finger, whatever comes and goes around it
        page?.holdStill(2 * motion.base);
        latest.current(pressed);
        setPressed(null);
      }, 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(after);
    };
  }, [pressed, page]);
  return <Toggle size="small" icon={ChefHatFaceIcon} label={t('cook.mode')} value={pressed ?? cooking} onChange={setPressed} />;
}

/** What is in it, closing the ingredient list; a website's own figures say where they are from on a line of their own. */
function NutritionSentence({ sentence, from }: { sentence: string; from: string | null }) {
  return (
    <View>
      <Text variant="hint">{sentence}</Text>
      {from ? (
        <Text variant="hint" style={styles.nutritionFrom}>
          {from}
        </Text>
      ) : null}
    </View>
  );
}

type IngredientLineProps = {
  index: number;
  value: string;
  label: string;
  checked: boolean;
  /** What it stands in for, for a substitute. */
  hint: string | null;
  /** Where it may not fit what the person eats. */
  aside: string | null;
  detail: string | null;
  onTick: (index: number, checked: boolean) => void;
  /** It is left out of the dish; what pressing it does then. */
  onOutPress?: (index: number) => void;
  /** What it is for and what can replace it: by holding it, and with a mouse from its menu. */
  onAsk?: (index: number) => void;
  /** Puts it on the grocery list, from its menu. */
  onBuy?: (index: number) => void;
};

/**
 * One ingredient to tick off. Memoized on what it shows, like `RecipeStep`: a tick, the servings or cooking mode then
 * render what they change and not the whole recipe, so the motion they start isn't held up.
 */
const IngredientLine = memo(function IngredientLine({ index, value, label, hint, aside, checked, detail, onTick, onOutPress, onAsk, onBuy }: IngredientLineProps) {
  const { t } = useLanguage();
  const hasTouch = useHasTouch();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <CheckRow
      size="small"
      valueWeight="regular"
      value={value}
      label={label}
      hint={hint}
      aside={aside}
      checked={checked}
      onChange={(next) => onTick(index, next)}
      onOutPress={onOutPress ? () => onOutPress(index) : undefined}
      onLongPress={onAsk ? () => onAsk(index) : undefined}
      longPressLabel={t('swap.hold')}
      detail={detail}
      // With a mouse nobody holds a row: a menu shows while the row is hovered. Its room stays while there is none
      // (cooking), so no text moves
      trailingSize="row"
      held={menuOpen}
      trailing={
        hasTouch ? undefined : onAsk ? (
          <View {...(menuOpen ? {} : hoverGroup.reveal)}>
            <MenuOpenContext.Provider value={setMenuOpen}>
              <Menu
                size="row"
                atRowEnd
                tone="muted"
                label={t('swap.more', { name: label })}
                closeLabel={t('common.close')}
                actions={[
                  { label: t('swap.hold'), icon: SwapIcon, onPress: () => onAsk(index) },
                  ...(onBuy ? [{ label: t('detail.addToGroceries'), icon: BasketIcon, onPress: () => onBuy(index) }] : []),
                ]}
              />
            </MenuOpenContext.Provider>
          </View>
        ) : null
      }
    />
  );
});

type RecipeStepProps = {
  step: Step;
  index: number;
  recipeId: string;
  recipeTitle: string;
  ingredients: Ingredient[];
  /** The recipe's id where it is kept: only then its times start timers. */
  progressKey: string | undefined;
  timer: CookingTimer | undefined;
  cooking: boolean;
  wide: boolean;
  factor: number;
  pending: string | undefined;
  /** What the ingredients swapped change in it, and those swaps, by the ingredient's place in the list. */
  changes: StepChange[] | undefined;
  swaps: Record<number, Swap>;
};

/** One step, and while cooking its hairline, the times that start a timer, what it takes and its timer. */
const RecipeStep = memo(function RecipeStep({ step, index, recipeId, recipeTitle, ingredients, progressKey, timer, cooking, wide, factor, pending, changes, swaps }: RecipeStepProps) {
  const { t, language } = useLanguage();
  const unitSystem = useUnitSystem();
  const shown: Shown = { t, language, factor, system: unitSystem };
  // The amounts in its sentences follow the servings and the unit system. What was swapped is looked for in the words as written, so they are
  // written anew after it
  const amounts = (text: string) => shownStepText(text, factor, language, unitSystem, ingredients.map(({ name }) => name));
  const parts = changes ? changedStep(step.text, changes.map((change) => (change.advice ? { ...change, advice: swapSentence(change.advice, shown) } : change))) : null;
  // While cooking, the times in it start a timer
  const words = (text: string) =>
    cooking && progressKey && !pending ? (
      <CookingGuard fallback={text}>
        <StepTextWithTimes text={text} recipeId={progressKey} recipeTitle={recipeTitle} step={index} timer={timer} />
      </CookingGuard>
    ) : (
      text
    );
  return (
    <>
      {/* Large steps have a hairline between them, the plain ones only space */}
      {cooking && index ? <Divider tight /> : null}
      <StepAnchor recipeId={recipeId} step={index}>
        <StepRow
          label={t('detail.step', { number: index + 1 })}
          text={amounts(step.text)}
          content={
            // What was swapped is crossed out, with what to use written beside it like a correction in a cookbook
            parts
              ? parts.map((part, at) =>
                  part.mark ? (
                    <Text key={at} mark={part.mark}>
                      {part.mark === 'crossed' ? amounts(part.text) : part.text}
                    </Text>
                  ) : (
                    <Fragment key={at}>{words(amounts(part.text))}</Fragment>
                  ),
                )
              : words(amounts(step.text))
          }
          cooking={cooking}
          wide={wide}
          first={index === 0}
          pending={pending}
        >
          {/* While cooking, what the step uses, one per line: the part this step takes, scaled like the list. Ticking stays in the list above */}
          {cooking && step.ingredients?.length ? (
            <CookingGuard fallback={null}>
              <TakeList
                label={t('cook.take')}
                wide={wide}
                items={step.ingredients.flatMap((link) => {
                  const place = ingredients.findIndex((item) => item.id === link.ingredientId);
                  const ingredient = ingredients[place];
                  if (!ingredient) return [];
                  if (swaps[place]) return swapItems(swaps[place], shown, link.amount != null && ingredient.amount ? link.amount / ingredient.amount : 1);
                  const amount =
                    link.amount != null && ingredient.amount !== null
                      ? formatShownPart(ingredient.unit, link.amount, language, factor, unitSystem, ingredient.name)
                      : formatShownQuantity(ingredient, language, factor, unitSystem).text;
                  const name = formatShownName(shortIngredientName(ingredient.name), language, unitSystem);
                  return [{ amount, name: shownIngredientName(name, Boolean(amount)) }];
                })}
              />
            </CookingGuard>
          ) : null}
          {/* The timer started from a time in this step. Its room opens as it starts and closes as it stops, so the steps
              below glide instead of jumping */}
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
    </>
  );
});

const styles = StyleSheet.create({
  content: { gap: spacing.l },
  ingredientRows: { gap: spacing.xs },
  // On the frame, with the page's gap between its blocks
  above: { gap: spacing.l },
  // Room above a timer for its halo, inside it so the room opens and closes with it
  timerSlot: { paddingTop: spacing.s },
  // The times follow the source note closely: they belong to the same block of facts about the recipe
  intro: { gap: spacing.s },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  besideCover: { flex: 1, justifyContent: 'flex-end' },
  // Beside the text: at least 4:3 (`coverRatio`), taller where the text is, the photo cropped to fill
  coverColumn: { width: '100%', flex: 1 },
  coverRatio: { width: '100%', aspectRatio: photoAspectRatio },
  // The frame a photo would fill, in the grey of a photo still loading, the drawing in its middle
  drawnCover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.medium, backgroundColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  // The title, description and source belong together
  // Under the description and under the stars a line's gap; the source close under the times
  // The blocks of what the recipe is, a gap between those that are there: the title with its description, the rating,
  // the facts
  about: { gap: spacing.m },
  // The description 8px under the title
  titleBlock: { gap: spacing.s },
  // The pressable stars' room around them (their box is taller and wider than the star): pulled out by it on the start
  // and on both edges, the star lines up with the title and the gaps above and below look like the others
  ratingPressable: { marginStart: -StarRating.room, marginVertical: -StarRating.room },
  // The times, the source and the bylines, close together
  facts: { gap: spacing.xs },
  // One gap between the blocks of a column, box to box: under a heading, between the list, what is in it and the
  // buttons. Two buttons together are closer (8), sections further (24). Under the controls (servings, cooking mode) a
  // little more (16), a pause before the list and the steps they introduce, the same in both columns so they stay level
  section: { marginBottom: spacing.s },
  controls: { marginBottom: spacing.l },
  // Looks as far from the last ingredient's mark as from the buttons
  ask: { marginTop: spacing.s },
  shareAfterAsk: { marginTop: spacing.l },
  // A hairline and what is in it, as far from the buttons above as the notes' hairline is from them (24 each side)
  nutritionBlock: { gap: spacing.l },
  nutritionFrom: { marginTop: spacing.xs },
  // Sharing them and putting them on the grocery list, side by side while there is room
  // The notes' button, as far under them as the ingredients' buttons are under the list
  notesEdit: { marginTop: spacing.m, flexDirection: 'row' },
  share: { marginTop: spacing.m, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  column: { gap: spacing.l },
  // The stars' own room is part of their height, so they sit on the title's edge with a little pulled back
  // Under the switch, in line with its label
  cookingHint: { marginTop: spacing.s },
});

const noKnobs: Readonly<Record<string, string | undefined>> = {};
