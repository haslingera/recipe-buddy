import * as Crypto from 'expo-crypto';
import { usePreventRemove } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from '@/components/ui/keyboard';

import { AddButton, DragHandle, Lifted, useReorder, useCompact, FormSection, Grid, GridCell, haptics, LineCopy, PageHeader, PageSubmit, Presence, Screen, TagField, Text, TextField, Toast, usePageSubmitRoom, type TextFieldRef, SheetPresence, useWindowWidth } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { Animated } from '@/components/ui/animated';
import { afterClick, focusAtEnd, focusMovesToButton, useHasTouch } from '@/components/ui/interaction';
import { useRecipeRepository } from '@/db';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { useOpened, WhenOpened } from '@/lib/useOpened';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { parseCount } from '@/lib/format';
import { hasAmounts, scaleAmounts, unscaleAmounts, type Scaling } from '@/lib/formScaling';
import { clearlyMentioned, startingAmount, usedBefore } from '@/lib/stepIngredients';
import { addTags, tagSuggestions, tagsIn } from '@/lib/tags';
import { normalizeUnit, unitLanguageOf } from '@/lib/units';
import { controlHeight, labelGap, motion, spacing } from '@/theme';
import type { Fills } from '@/lib/linkImport';
import type { Ingredient, RecipeInput, StepIngredient } from '@/types/recipe';

import { CoverPhotoField } from './CoverPhotoField';
import { UnsavedChangesSheet } from './UnsavedChangesSheet';
import { IngredientEditor, type IngredientEditorHandle } from './IngredientEditor';
import { ServingsControl } from './ServingsControl';
import { StepField } from './StepField';
import { ScaleAmountsLine } from './ScaleAmountsLine';
import { StepIngredientsLine } from './StepIngredientsLine';
import { StepIngredientsSheet } from './StepIngredientsSheet';

// A link the form made by itself, because the text mentions the ingredient. It goes again when the mention does; one
// that was changed or ticked by hand is never taken away
type DraftLink = StepIngredient & { auto?: boolean };
// seen: the ingredients the text mentioned when it was last looked at, so only a new mention links one
type StepDraft = { key: string; text: string; ingredients?: DraftLink[]; seen?: string[] };

// How long typing has to pause before a step is looked at for ingredients it mentions
const detectAfter = 700;
// How long a name that was just linked lights up in the step's line (Highlight)
const freshFor = 1600;

const defaultServings = 2;
// From this window width on, the lists sit side by side below the basics
const twoColumnsFrom = 900;

type Props = {
  /** The page's title, e.g. "New recipe". */
  heading: string;
  initial?: RecipeInput;
  /** A photo that isn't stored yet but should be saved with the recipe, like the one of an imported recipe. */
  initialPhoto?: { uri: string } | null;
  /** A short note above the form, like where an imported recipe came from (`Notice`). */
  notice?: ReactNode;
  /** What the import filled in: marked in the form, and taken out and put back by the switch in `fillNotice`. */
  fills?: Fills | null;
  /** The note about what was filled in, with its switch, in place of `notice` when there are `fills`. */
  fillNotice?: (on: boolean, onChange: (on: boolean) => void) => ReactNode;
  submitLabel: string;
  /** A quiet line at the end of the form, like which collection a new recipe goes into. */
  submitHint?: string;
  /** Nothing of it is stored yet (an imported recipe): leaving asks even when nothing was changed. */
  draft?: boolean;
  onSubmit: (input: RecipeInput) => Promise<void>;
};

type Extra = 'description' | 'source';

export function RecipeForm({ heading, initial, initialPhoto, notice, fills, fillNotice, submitLabel, submitHint, draft = false, onSubmit }: Props) {
  const { t, language } = useLanguage();
  // The form shows the recipe as written, so its units are in its language too
  const unitLanguage = unitLanguageOf(initial?.language, language);
  const hasTouch = useHasTouch();
  const repository = useRecipeRepository();
  const headerHeight = useHeaderHeight();
  const width = useWindowWidth();
  const twoColumns = width >= twoColumnsFrom;

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [servings, setServings] = useState<number | null>(initial ? initial.servings : defaultServings);
  // The servings the amounts are written for. The stepper only changes the number; the amounts follow only when asked
  const [writtenFor, setWrittenFor] = useState<number | null>(initial ? initial.servings : defaultServings);
  // The last scaling, kept for Undo and for scaling again from the amounts as written
  const [scaling, setScaling] = useState<Scaling | null>(null);
  const [prepTime, setPrepTime] = useState(initial?.prepTime?.toString() ?? '');
  const [cookTime, setCookTime] = useState(initial?.cookTime?.toString() ?? '');
  const [sourceNote, setSourceNote] = useState(initial?.sourceNote ?? '');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  // The tags of every recipe, to offer while typing, in the language the recipe is written in (a recipe in the other
  // language gives its translated tags)
  const [knownTags, setKnownTags] = useState<string[]>([]);
  useEffect(() => {
    repository.list().then((recipes) => setKnownTags(tagsIn(recipes, unitLanguage)));
  }, [repository, unitLanguage]);
  // The cover photo: untouched, a newly picked one (a file that is only stored when the recipe is saved), or removed
  const [photoChange, setPhotoChange] = useState<{ uri: string } | 'removed' | null>(initialPhoto ?? null);
  const storedPhoto = usePhotoUri(initial?.imagePath ?? null);
  const photoUri = photoChange === 'removed' ? null : photoChange ? photoChange.uri : storedPhoto;
  // A cover replaced by a paste on a computer, with what was there before, for the toast's Undo
  const [replacedCover, setReplacedCover] = useState<{ before: typeof photoChange } | null>(null);
  // Switched from the dev panel or the screen atlas (src/lib/knobs.ts): that toast, which then stays
  const knobs = useKnobs('recipeForm');
  const coverKnob = knobs.cover;
  useOnKnob(coverKnob, (value) => setReplacedCover(value === 'replaced' ? { before: null } : null));
  useEffect(() => {
    if (!replacedCover || coverKnob) return;
    const timer = setTimeout(() => setReplacedCover(null), motion.toast);
    return () => clearTimeout(timer);
  }, [replacedCover, coverKnob]);
  // Description and source stay out of the way until asked for; a recipe that has them shows them
  // In the order they were asked for, so a field never jumps above one the user opened before it
  const [shown, setShown] = useState<Extra[]>([
    ...(initial?.description ? (['description'] as const) : []),
    ...(initial?.sourceNote ? (['source'] as const) : []),
  ]);
  const showDescription = shown.includes('description');
  const showSource = shown.includes('source');
  const [revealed, setRevealed] = useState<Extra | null>(null);
  // The room a new field starts with: the add button that goes as it comes leaves a gap, which the field takes over
  const [openFrom, setOpenFrom] = useState(0);

  function reveal(kind: Extra) {
    // Side by side, the row of buttons stays while the other one is left; otherwise a button's room goes
    setOpenFrom(twoColumns && shown.length === 0 ? 0 : controlHeight);
    setShown((list) => (list.includes(kind) ? list : [...list, kind]));
    setRevealed(kind);
  }

  // Recipes saved before ingredients had an id get one here, and units typed as text become keys where they are known
  const [ingredients, setIngredients] = useState<Ingredient[]>(() =>
    (initial?.ingredients ?? []).map((item) => ({ ...item, id: item.id ?? Crypto.randomUUID(), unit: normalizeUnit(item.unit) })),
  );
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    (initial?.steps ?? []).map((step, index, all) => ({
      key: Crypto.randomUUID(),
      text: step.text,
      ingredients: step.ingredients,
      // What a saved step already mentions isn't new, so opening a recipe links nothing by itself
      seen: [...clearlyMentioned(step.text, initial?.ingredients ?? [], usedBefore(all.map((item) => item.ingredients), index))],
    })),
  );
  // Ingredients just linked by themselves, as "step key:ingredient id"
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const detectTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const latest = useRef({ steps, ingredients });
  useEffect(() => {
    latest.current = { steps, ingredients };
  });
  // An ingredient added or renamed after the steps were written links to the steps that mention it, once typing pauses
  const ingredientsSeen = useRef(ingredients);
  useEffect(() => {
    if (ingredientsSeen.current === ingredients) return;
    ingredientsSeen.current = ingredients;
    const timer = setTimeout(() => latest.current.steps.forEach((step) => detect(step.key)), 700);
    return () => clearTimeout(timer);
  }, [ingredients]);
  useEffect(() => {
    const timers = detectTimers.current;
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, []);
  // What the import filled in is in the form while this is on; the switch takes it out and puts it back. A field
  // changed by hand since keeps what was typed
  const [fillOn, setFillOn] = useState(true);
  const baseServings = initial?.servings === fills?.servings ? defaultServings : (initial?.servings ?? defaultServings);
  function switchFill(on: boolean) {
    if (!fills) return;
    setFillOn(on);
    const swap = <T,>(current: T, filled: T, base: T): T => (on ? (current === base ? filled : current) : current === filled ? base : current);
    const { title: filledTitle, description: filledDescription, prepTime: filledPrep, cookTime: filledCook, servings: filledServings } = fills;
    if (filledTitle !== undefined) setTitle((value) => swap(value, filledTitle, ''));
    if (filledDescription !== undefined) setDescription((value) => swap(value, filledDescription, ''));
    if (filledPrep !== undefined) setPrepTime((value) => swap(value, String(filledPrep), ''));
    if (filledCook !== undefined) setCookTime((value) => swap(value, String(filledCook), ''));
    if (filledServings !== undefined) {
      setServings((value) => swap<number | null>(value, filledServings, baseServings));
      setWrittenFor((value) => swap<number | null>(value, filledServings, baseServings));
    }
    let next = [...ingredients];
    if (on) {
      for (const { index, ingredient } of [...fills.added].sort((a, b) => a.index - b.index)) {
        if (!next.some((item) => item.id === ingredient.id)) next.splice(Math.min(index, next.length), 0, ingredient);
      }
      next = next.map((item) => fills.amounts.find(({ was }) => was.id === item.id && sameIngredient(item, was))?.filled ?? item);
    } else {
      const added = new Set(fills.added.map(({ ingredient }) => ingredient.id));
      next = next.filter((item) => !added.has(item.id)).map((item) => fills.amounts.find(({ filled }) => filled.id === item.id && sameIngredient(item, filled))?.was ?? item);
    }
    changeIngredients(next);
    // The steps that used an ingredient put back use it again
    if (on) {
      setSteps((list) =>
        list.map((step, index) => {
          const links = fills.added.flatMap(({ links: uses }) => uses.filter((use) => use.step === index).map((use) => use.link));
          const have = step.ingredients ?? [];
          const extra = links.filter((link) => !have.some((other) => other.ingredientId === link.ingredientId));
          return extra.length ? { ...step, ingredients: [...have, ...extra] } : step;
        }),
      );
    }
  }
  // Marked while it is in the form as it was filled in
  const isFilled = <T,>(value: T, filled: T | undefined) => !!fills && fillOn && filled !== undefined && value === filled;
  const markedIngredients = new Set(
    fills && fillOn
      ? [
          ...fills.added.map(({ ingredient }) => ingredient.id),
          ...fills.amounts.filter(({ filled }) => ingredients.some((item) => item.id === filled.id && sameIngredient(item, filled))).map(({ filled }) => filled.id),
        ].filter((id) => ingredients.some((item) => item.id === id))
      : [],
  );
  const [newStepKey, setNewStepKey] = useState<string | null>(null);
  const [focusedStep, setFocusedStep] = useState<string | null>(null);
  // The step whose ingredients are being picked
  // (not state of the form: opening or closing its sheet would render every field again just as it should move)
  const linking = useOpened<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set by trying to save without a title, so an untouched form shows nothing wrong; typing takes it back
  const [titleMissing, setTitleMissing] = useState(false);
  const titleInput = useRef<TextFieldRef>(null);
  const ingredientEditor = useRef<IngredientEditorHandle>(null);
  const stepInputs = useRef(new Map<string, TextFieldRef>());
  // Enter moves through the first fields in this order: title, servings, prep, cook, then the ingredients
  const servingsInput = useRef<TextFieldRef>(null);
  const prepInput = useRef<TextFieldRef>(null);
  const cookInput = useRef<TextFieldRef>(null);
  const saveButton = useRef<ComponentRef<typeof View>>(null);

  function changeIngredients(next: Ingredient[]) {
    setIngredients(next);
    // A step can't point at an ingredient that was removed
    setSteps((list) =>
      list.map((step) =>
        step.ingredients ? { ...step, ingredients: step.ingredients.filter((link) => next.some((item) => item.id === link.ingredientId)) } : step,
      ),
    );
  }

  /**
   * Links the ingredients a step's text newly mentions, and unlinks those it linked by itself that the text no longer
   * mentions. Runs once typing pauses and when the step is left.
   */
  function detect(key: string) {
    clearTimeout(detectTimers.current.get(key));
    detectTimers.current.delete(key);
    const { steps: list, ingredients: all } = latest.current;
    const index = list.findIndex((step) => step.key === key);
    if (index < 0) return;
    const step = list[index];
    const named = all.filter((item) => item.name.trim());
    const now = clearlyMentioned(
      step.text,
      named,
      usedBefore(
        list.map((item) => item.ingredients),
        index,
      ),
    );
    const seen = new Set(step.seen ?? []);
    const links = [...(step.ingredients ?? [])];
    const added: string[] = [];
    for (const ingredient of named) {
      if (!now.has(ingredient.id) || seen.has(ingredient.id) || links.some((link) => link.ingredientId === ingredient.id)) continue;
      const amount = startingAmount(
        list.map((item) => item.ingredients),
        index,
        ingredient,
      );
      links.push({ ingredientId: ingredient.id, ...(amount !== undefined ? { amount } : {}), auto: true });
      added.push(ingredient.id);
    }
    const kept = links
      .filter((link) => !(link.auto && !now.has(link.ingredientId)))
      .sort((a, b) => all.findIndex((item) => item.id === a.ingredientId) - all.findIndex((item) => item.id === b.ingredientId));
    const changed = kept.length !== (step.ingredients ?? []).length || added.length > 0;
    setSteps((current) =>
      current.map((item) => (item.key === key ? { ...item, seen: [...now], ...(changed ? { ingredients: kept } : {}) } : item)),
    );
    if (!added.length) return;
    const marks = added.map((id) => `${key}:${id}`);
    setFresh((current) => new Set([...current, ...marks]));
    setTimeout(() => setFresh((current) => new Set([...current].filter((mark) => !marks.includes(mark)))), freshFor);
  }

  function addStep() {
    // An empty step is already waiting for text, so don't pile up empty ones
    const last = steps[steps.length - 1];
    if (last && !last.text.trim()) {
      stepInputs.current.get(last.key)?.focus();
      return;
    }
    const key = Crypto.randomUUID();
    setNewStepKey(key);
    setSteps((list) => [...list, { key, text: '' }]);
  }

  /** Enter on an empty line of the ingredients: on to the steps, starting the first one if there is none yet. */
  function goToSteps() {
    if (steps.length === 0) addStep();
    else stepInputs.current.get(steps[0].key)?.focus();
  }

  /** Enter in a step: a new step right after it. In an empty step it means the steps are done: on to Save. */
  function addStepAfter(key: string) {
    const index = steps.findIndex((step) => step.key === key);
    if (index < 0) return;
    if (!steps[index].text.trim()) {
      // Right away: no click follows that the removal would have to wait for
      setSteps((list) => list.filter((step) => step.key !== key));
      saveButton.current?.focus();
      return;
    }
    const next = steps[index + 1];
    if (next && !next.text.trim()) {
      stepInputs.current.get(next.key)?.focus();
      return;
    }
    const newKey = Crypto.randomUUID();
    setNewStepKey(newKey);
    setSteps((list) => [...list.slice(0, index + 1), { key: newKey, text: '' }, ...list.slice(index + 1)]);
  }

  /** Backspace in an empty step takes it away and goes back to the end of the one before. The first step stays. */
  function removeEmptyStep(key: string): boolean {
    const index = steps.findIndex((step) => step.key === key);
    if (index <= 0) return false;
    const previous = steps[index - 1];
    const input = stepInputs.current.get(previous.key);
    if (input) focusAtEnd(input, previous.text.length);
    setSteps((list) => list.filter((step) => step.key !== key));
    return true;
  }

  // Unsaved changes: leaving (back, a swipe, the browser's back, closing the tab) asks first. What the form holds is
  // compared with what it opened with; an imported draft is unsaved from the start
  const snapshot = JSON.stringify([title, description, servings, prepTime, cookTime, sourceNote, tags, photoChange, ingredients, steps.map((step) => [step.text, step.ingredients])]);
  const [opened] = useState(snapshot);
  const dirty = draft || snapshot !== opened;
  // The way out that was held up, taken once the person decides to leave anyway
  const leaving = useOpened<{ go: () => void }>();
  const askToLeave = leaving.set;
  // Switched to asking about leaving unsaved, from the dev panel or the screen atlas (src/lib/knobs.ts)
  useEffect(() => askToLeave(knobs.sheet === 'unsaved' ? { go: () => {} } : null), [knobs.sheet, askToLeave]);
  // Back, the swipe back, Android's back button and the browser's are held up by the navigator, which on the web also
  // has the browser ask before the tab is closed or reloaded
  const disablePrevention = usePreventRemove(dirty && !saving, ({ repeat }) => askToLeave({ go: repeat }));

  async function submit() {
    // A line still being typed in the ingredients counts too
    const finalIngredients = ingredientEditor.current?.commitPending() ?? ingredients;
    if (!title.trim()) {
      // Said at the title itself, with the cursor in it, not down by the button
      setError(null);
      setTitleMissing(true);
      titleInput.current?.focus();
      return;
    }
    if (servings === null) {
      setError(t('form.servingsMissing'));
      return;
    }
    setError(null);
    setSaving(true);
    // The page the save opens is never held up by the question
    disablePrevention();
    try {
      let imagePath = initial?.imagePath ?? null;
      if (photoChange === 'removed') imagePath = null;
      else if (photoChange) imagePath = await repository.savePhoto(photoChange);
      const kept = finalIngredients.filter((item) => item.name.trim()).map((item) => ({ ...item, name: item.name.trim() }));
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        servings,
        prepTime: parseCount(prepTime),
        cookTime: parseCount(cookTime),
        ingredients: kept,
        steps: steps
          .filter((step) => step.text.trim())
          .map((step) => ({
            text: step.text.trim(),
            // Stored without the form's own mark of a link it made by itself
            ...(step.ingredients?.length
              ? {
                  ingredients: step.ingredients
                    .filter((link) => kept.some((item) => item.id === link.ingredientId))
                    .map(({ ingredientId, amount }) => ({ ingredientId, ...(amount != null ? { amount } : {}) })),
                }
              : {}),
          })),
        imagePath,
        sourceNote: sourceNote.trim() || null,
        sourceUrl: initial?.sourceUrl ?? null,
        tags,
        // Written on the recipe page, not here, but kept through an edit
        notes: initial?.notes ?? null,
        rating: initial?.rating ?? null,
        // Kept as they are: a translation of an older version of the recipe is simply no longer used
        language: initial?.language ?? null,
        translations: initial?.translations ?? {},
        // Kept as it is: each line's values count only while the line is as it was (`src/lib/nutrition/nutrition.ts`)
        nutrition: initial?.nutrition ?? null,
      });
      haptics.success();
    } catch {
      setError(t('form.saveFailed'));
      setSaving(false);
    }
  }

  // Cmd+Enter (Ctrl+Enter) saves from anywhere in the form. Typed fields keep their own Enter.
  const latestSubmit = useRef(submit);
  useLayoutEffect(() => {
    latestSubmit.current = submit;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        latestSubmit.current();
      }
    }
    // Capture phase: a web text input stops key events before they bubble up, so the bubbling phase never sees them
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
  const isMac = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  const photoField = (
    <CoverPhotoField
      fill={twoColumns}
      source={photoUri}
      title={title}
      onPicked={(uri, pasted) => {
        // Undo only ever undoes the paste just made: any other change of the photo ends its offer
        setReplacedCover(pasted && photoUri !== null ? { before: photoChange } : null);
        setPhotoChange({ uri });
      }}
      onRemove={() => {
        setReplacedCover(null);
        setPhotoChange('removed');
      }}
      covered={() => linking.get() !== null || leaving.get() !== null}
    />
  );

  // How many of the twelve columns a half-width block takes: six beside another, all twelve alone
  const half = twoColumns ? 6 : 12;

  const titleField = (
    <TextField
      ref={titleInput}
      label={t('form.title')}
      error={titleMissing ? t('form.titleMissing') : null}
      value={title}
      onChangeText={(text) => {
        setTitle(text);
        setTitleMissing(false);
      }}
      placeholder={t('form.titlePlaceholder')}
      marked={isFilled(title, fills?.title)}
      mark={t('fill.filledIn')}
      autoFocus={!initial}
      returnKeyType="next"
      onEnter={() => prepInput.current?.focus()}
      containerStyle={styles.flex}
    />
  );

  const focusedStepEmpty = !steps.find((step) => step.key === focusedStep)?.text.trim();
  // About a keyboard, so there is none on touch devices
  const stepHint =
    focusedStep && !hasTouch
      ? focusedStepEmpty
        ? t('form.stepsEnterDone', { key: t('form.keyEnter') })
        : `${t('form.stepEnterAdds', { key: t('form.keyEnter') })} · ${t('form.shiftEnterNewLine')}`
      : null;

  const prepField = (
    <TextField
        label={t('form.prepTime')}
        hint={t('form.optionalHint')}
        suffix={t('form.minutes')}
        ref={prepInput}
        marked={isFilled(prepTime, fills?.prepTime?.toString())}
        mark={t('fill.estimate')}
        value={prepTime}
        onChangeText={setPrepTime}
        numeric
        maxLength={4}
        returnKeyType="next"
        onEnter={() => cookInput.current?.focus()}
        containerStyle={styles.flex}
      />
  );

  const cookField = (
    <TextField
        label={t('form.cookTime')}
        hint={t('form.optionalHint')}
        suffix={t('form.minutes')}
        ref={cookInput}
        marked={isFilled(cookTime, fills?.cookTime?.toString())}
        mark={t('fill.estimate')}
        value={cookTime}
        onChangeText={setCookTime}
        numeric
        maxLength={4}
        returnKeyType="next"
        onEnter={() => servingsInput.current?.focus()}
        containerStyle={styles.flex}
      />
  );

  const hasAddExtra = !showDescription || !showSource;
  const extras = (
    <View>
      <Presence
        items={shown.map((kind, index) => ({
          key: kind,
          // Arrives like an ingredient's line: its room opens and what is below glides down, from where its add button was
          openFrom,
          node: (
            // The space to what follows is part of the field, so it opens with it
            <View style={index < shown.length - 1 || hasAddExtra ? styles.extra : undefined}>
              {kind === 'description' ? (
                <TextField
                        label={t('form.description')}
                  marked={isFilled(description, fills?.description)}
                  mark={t('fill.filledIn')}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  autoFocus={revealed === 'description'}
                />
              ) : (
                <TextField
                        label={t('form.source')}
                  value={sourceNote}
                  onChangeText={setSourceNote}
                  placeholder={t('form.sourcePlaceholder')}
                  autoFocus={revealed === 'source'}
                />
              )}
            </View>
          ),
        }))}
      />
      {hasAddExtra ? (
        <View style={twoColumns ? styles.addInline : undefined}>
          {!showDescription ? <AddButton label={t('form.addDescription')} onPress={() => reveal('description')} /> : null}
          {!showSource ? (
            <AddButton flush={!twoColumns || showDescription} label={t('form.addSource')} onPress={() => reveal('source')} />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  /** Puts in the amounts for another number of servings, or back as written. */
  function applyAmounts(next: { ingredients: Ingredient[]; steps: StepDraft[] }) {
    setIngredients(next.ingredients);
    setSteps(next.steps);
  }

  function scaleToServings() {
    if (servings === null || writtenFor === null) return;
    const result = scaleAmounts(ingredients, steps, writtenFor, servings, scaling);
    applyAmounts(result);
    setScaling(result.scaling);
    setWrittenFor(servings);
  }

  function undoScaling() {
    if (!scaling) return;
    applyAmounts(unscaleAmounts(ingredients, steps, scaling));
    setWrittenFor(scaling.from);
    setScaling(null);
  }

  // The line under the ingredients heading: undo right after scaling, or scaling while the servings differ
  const scaleLine =
    scaling && servings === scaling.to && writtenFor === scaling.to ? (
      <ScaleAmountsLine state="scaled" servings={scaling.from} onPress={undoScaling} />
    ) : servings !== null && writtenFor !== null && servings > 0 && servings !== writtenFor && hasAmounts(ingredients) ? (
      <ScaleAmountsLine state="offer" servings={writtenFor} onPress={scaleToServings} />
    ) : null;

  const ingredientsSection = (
    <FormSection
      title={t('form.ingredients')}
      mark={isFilled(servings, fills?.servings) ? t('fill.servingsEstimate') : null}
      accessory={
        // The amounts below are for this many servings
        <ServingsControl
          ref={servingsInput}
          value={servings}
          onChange={(value) => {
            setServings(value);
            // Before there are amounts, the number simply says what they will be written for
            if (!hasAmounts(ingredients)) setWrittenFor(value);
          }}
          onEnter={() => ingredientEditor.current?.startAdding()}
        />
      }
    >
      <View>
        {/* Its room opens and closes with it; the space under it is inside, so nothing jumps */}
        <Presence items={scaleLine ? [{ key: 'scale', node: <View style={styles.scaleLine}>{scaleLine}</View> }] : []} />
        <IngredientEditor
          ref={ingredientEditor}
          ingredients={ingredients}
          onChange={changeIngredients}
          unitLanguage={unitLanguage}
          onDone={goToSteps}
          marked={markedIngredients}
        />
      </View>
    </FormSection>
  );

  const unlinked = ingredients
    .filter((item) => item.name.trim() && !steps.some((step) => step.ingredients?.some((link) => link.ingredientId === item.id)))
    .map((item) => item.name.trim());

  const stepOrder = useReorder({
    keys: steps.map((step) => step.key),
    onMove: ([key], insert) =>
      setSteps((list) => {
        const moved = list.find((step) => step.key === key);
        if (!moved) return list;
        const rest = list.filter((step) => step.key !== key);
        return [...rest.slice(0, insert), moved, ...rest.slice(insert)];
      }),
  });

  const stepsSection = (
    <FormSection title={t('form.steps')}>
      <View>
        <Presence
          items={steps.map((step, index) => ({
            key: step.key,
            raised: stepOrder.raised(step.key),
            node: (
              <Animated.View {...stepOrder.row(step.key)}>
              <View style={styles.step}>
                <Lifted on={stepOrder.lifted(step.key)}>
                <StepField
                  handle={
                    steps.length > 1 ? (
                      <DragHandle
                        handle={stepOrder.handle(step.key)}
                        label={t('form.moveItem', { name: t('form.stepLabel', { number: index + 1 }) })}
                        moveUpLabel={t('form.moveUp')}
                        moveDownLabel={t('form.moveDown')}
                      />
                    ) : undefined
                  }
                  ref={(node) => {
                    if (node) stepInputs.current.set(step.key, node);
                    else stepInputs.current.delete(step.key);
                  }}
                  value={step.text}
                  onChangeText={(text) => {
                    setSteps((list) => list.map((item) => (item.key === step.key ? { ...item, text } : item)));
                    clearTimeout(detectTimers.current.get(step.key));
                    detectTimers.current.set(
                      step.key,
                      setTimeout(() => detect(step.key), detectAfter),
                    );
                  }}
                  // The only step has nothing to make way for
                  onRemove={steps.length > 1 ? () => setSteps((list) => list.filter((item) => item.key !== step.key)) : undefined}
                  placeholder={t('form.stepPlaceholder', { number: index + 1 })}
                  number={index + 1}
                  label={t('form.stepLabel', { number: index + 1 })}
                  removeLabel={t('form.removeStep', { number: index + 1 })}
                  autoFocus={step.key === newStepKey}
                  // A held step shows its field alone, so its shadow hugs the field
                  note={step.key === focusedStep && !stepOrder.dragging ? stepHint : null}
                  // What the step uses, once there are ingredients to choose from and the step has something in it
                  footer={
                    ingredients.length && (step.text.trim() || step.ingredients?.length) ? (
                      <StepIngredientsLine
                        ingredients={ingredients}
                        links={step.ingredients}
                        unitLanguage={unitLanguage}
                        fresh={new Set([...fresh].filter((mark) => mark.startsWith(`${step.key}:`)).map((mark) => mark.slice(step.key.length + 1)))}
                        onOpen={() => linking.set(step.key)} />
                    ) : undefined
                  }
                  onFooterPress={() => linking.set(step.key)}
                  onSubmit={() => addStepAfter(step.key)}
                  onBackspaceEmpty={() => removeEmptyStep(step.key)}
                  onFocus={() => setFocusedStep(step.key)}
                  onBlur={(event) => {
                    detect(step.key);
                    // Leaving an empty step takes it away, like an empty ingredient line, and the hint under the step goes.
                    // On the way to a button, that waits for the click, because the page moves
                    const leave = () => {
                      setFocusedStep((current) => (current === step.key ? null : current));
                      setSteps((list) => list.filter((item) => item.key !== step.key || item.text.trim() !== ''));
                    };
                    if (focusMovesToButton(event)) afterClick(event, leave);
                    else leave();
                  }}
                />
                </Lifted>
              </View>
              </Animated.View>
            ),
          }))}
        />
        <View style={styles.addRow}>
          <AddButton label={t('form.addStep')} onPress={addStep} />
        </View>
        {/* Once steps say what they use, what none of them uses yet is easy to miss */}
        {unlinked.length && steps.some((step) => step.ingredients?.length) ? (
          <Text variant="hint" style={styles.unlinked}>
            <Text variant="label">{`${t('form.stepIngredientsUnused')} `}</Text>
            {unlinked.join(', ')}
          </Text>
        ) : null}
      </View>
      <WhenOpened opened={linking}>
        {(open) => {
          const linkingIndex = steps.findIndex((step) => step.key === open);
          return (
            <SheetPresence>
              {linkingIndex >= 0 ? (
                <StepIngredientsSheet
                  stepIndex={linkingIndex}
                  text={steps[linkingIndex].text}
                  ingredients={ingredients.filter((item) => item.name.trim())}
                  allLinks={steps.map((step) => step.ingredients)}
                  unitLanguage={unitLanguage}
                  onChange={(links) =>
                    setSteps((list) =>
                      list.map((item, index) => {
                        if (index !== linkingIndex) return item;
                        // A link left as it was keeps its mark; one changed by hand is the cook's own and stays
                        const before = item.ingredients ?? [];
                        const next = links.map((link) => {
                          const old = before.find((other) => other.ingredientId === link.ingredientId);
                          return old?.auto && old.amount === link.amount ? { ...link, auto: true } : link;
                        });
                        return { ...item, ingredients: next };
                      }),
                    )
                  }
                  onClose={() => linking.set(null)}
                />
              ) : null}
            </SheetPresence>
          );
        }}
      </WhenOpened>
    </FormSection>
  );

  const compact = useCompact();
  const submitRoom = usePageSubmitRoom();
  const trail = usePageTrail(heading);
  const saveButtonNode = (
    <PageSubmit
      ref={saveButton}
      label={saving ? t('form.saving') : submitLabel}
      hint={hasTouch ? undefined : isMac ? '⌘ Enter' : 'Ctrl+Enter'}
      onPress={submit}
      busy={saving}
      error={compact ? error : null}
    />
  );

  // Which collection it goes into, and (from 640px, where the button is at the top) a problem with saving
  const footer =
    submitHint || (error && !compact) ? (
      <View style={styles.footer}>
        {submitHint ? <Text variant="hint">{submitHint}</Text> : null}
        {error && !compact ? <Text variant="error">{error}</Text> : null}
      </View>
    ) : null;

  return (
    // Android apps are edge-to-edge, so the window no longer shrinks for the keyboard; padding is needed on both platforms
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      {/* The page and its docked Save button in a box of their own: the keyboard's room is padding on the box above,
          and a docked (absolute) button is placed against the padding's outer edge, so in that box it sat under the
          keyboard on Android. Here it sits on the keyboard */}
      <View style={styles.flex}>
        <Screen
          // The way back on the line at its top; the title, and from 640px Save at its far end, on the frame under it
          // From 640px a small Save at the line's end once the title (and the Save on its line) has gone under it
          header={{
            steps: trail,
            joinedTrailing: compact ? undefined : (
              <LineCopy label={saving ? t('form.saving') : submitLabel} hint={hasTouch ? undefined : isMac ? '⌘ Enter' : 'Ctrl+Enter'} onPress={submit} busy={saving} last />
            ),
            startScrolled: knobs.scroll === 'scrolled',
          }}
          above={<PageHeader introduced title={heading} action={compact ? undefined : saveButtonNode} />}
          contentContainerStyle={compact ? { paddingBottom: submitRoom } : null}
          // The one Save button: docked at the bottom on a phone, always in reach; from 640px part of the page, on the
          // title's line at the top right, scrolling with it
          over={compact ? saveButtonNode : undefined}
        >
          {/* One grid of twelve columns at every width. From 900px the title with prep and cook time below it sits beside the
              photo, six columns each, and the two lists and the Save button take six each; narrower, every block spans all
              twelve, with the photo first. The description and source always span all twelve */}
          <Grid columns={12} middleGap={spacing.xxl}>
            {fills && fillNotice ? (
              <GridCell column={1} span={12}>
                {fillNotice(fillOn, switchFill)}
              </GridCell>
            ) : notice ? (
              <GridCell column={1} span={12}>
                {notice}
              </GridCell>
            ) : null}
            {twoColumns ? null : (
              <GridCell column={1} span={12}>
                {photoField}
              </GridCell>
            )}
            <GridCell column={1} span={half}>
              <View style={styles.basics}>
                {titleField}
                <View style={styles.times}>
                  {prepField}
                  {cookField}
                </View>
              </View>
            </GridCell>
            {twoColumns ? (
              // As tall as the title and the times beside it
              <GridCell column={7} span={6} stretch>
                {photoField}
              </GridCell>
            ) : null}
            <GridCell column={1} span={12}>
              <View style={styles.basics}>{extras}</View>
            </GridCell>
            <GridCell column={1} span={12}>
              <TagField
                label={t('form.tags')}
                hint={t('form.optionalHint')}
                tags={tags}
                onChange={setTags}
                addTags={addTags}
                suggestionsFor={(typed) => tagSuggestions(knownTags, tags, typed)}
                placeholder={t('form.tagsPlaceholder')}
                removeLabel={(tag) => t('form.removeTag', { tag })}
                note={hasTouch ? t('form.tagsNoteTouch') : t('form.tagsNote')}
              />
            </GridCell>
            <GridCell column={1} span={half}>
              <View style={styles.nextBlock}>{ingredientsSection}</View>
            </GridCell>
            <GridCell column={twoColumns ? 7 : 1} span={half}>
              <View style={styles.nextBlock}>{stepsSection}</View>
            </GridCell>
            {footer ? (
              <GridCell column={1} span={half}>
                <View style={styles.nextBlock}>{footer}</View>
              </GridCell>
            ) : null}
          </Grid>
        </Screen>
        {/* Above the docked Save button where there is one */}
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, compact ? { bottom: submitRoom } : null]}>
          <Toast
            visible={replacedCover !== null}
            title={t('form.photoReplaced')}
            action={{
              label: t('form.photoUndo'),
              onPress: () => {
                if (replacedCover) setPhotoChange(replacedCover.before);
                setReplacedCover(null);
              },
            }}
          />
        </View>
      </View>
      <WhenOpened opened={leaving}>
        {(open) => (
          <SheetPresence>
            {open ? (
              <UnsavedChangesSheet
                isNew={!initial || draft}
                onSave={() => {
                  askToLeave(null);
                  submit();
                }}
                onDiscard={() => {
                  askToLeave(null);
                  open.go();
                }}
                onClose={() => askToLeave(null)}
              />
            ) : null}
          </SheetPresence>
        )}
      </WhenOpened>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  basics: { gap: spacing.l },
  // Labels can wrap on a narrow screen; aligned to the bottom, the two fields stay on one line
  times: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.l },
  addInline: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  addRow: { flexDirection: 'row' },
  unlinked: { marginTop: spacing.s },
  scaleLine: { paddingBottom: spacing.s },
  extra: { paddingBottom: spacing.l },
  // Each step carries the space under it, to the next step or the add button, so it opens and closes with the step
  step: { paddingBottom: spacing.m },
  footer: { gap: labelGap },
  // On top of the grid's row gap, which fits fields: a new block starts 32px below the one before
  nextBlock: { paddingTop: spacing.l },
});

/** The same ingredient as written: amount, range, unit and name. */
function sameIngredient(a: Ingredient, b: Ingredient): boolean {
  return a.amount === b.amount && (a.amountMax ?? null) === (b.amountMax ?? null) && a.unit === b.unit && a.name === b.name;
}
