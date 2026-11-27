import * as Crypto from 'expo-crypto';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AddButton, Button, FormSection, haptics, Screen, Stepper, Text, TextField, type TextFieldRef } from '@/components/ui';
import { focusMovesToButton, hasTouch } from '@/components/ui/interaction';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { parseCount } from '@/lib/format';
import { normalizeUnit } from '@/lib/units';
import { spacing } from '@/theme';
import type { Ingredient, RecipeInput, StepIngredient } from '@/types/recipe';

import { CoverPhotoField } from './CoverPhotoField';
import { IngredientEditor, type IngredientEditorHandle } from './IngredientEditor';
import { StepField } from './StepField';

type StepDraft = { key: string; text: string; ingredients?: StepIngredient[] };

const defaultServings = 2;
// From this window width on, the basics are one band and the lists sit side by side below it
const twoColumnsFrom = 900;

type Props = {
  initial?: RecipeInput;
  submitLabel: string;
  onSubmit: (input: RecipeInput) => Promise<void>;
};

type Extra = 'description' | 'source';

export function RecipeForm({ initial, submitLabel, onSubmit }: Props) {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const headerHeight = useHeaderHeight();
  const { width } = useWindowDimensions();
  const twoColumns = width >= twoColumnsFrom;

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [servings, setServings] = useState<number | null>(initial ? initial.servings : defaultServings);
  const [prepTime, setPrepTime] = useState(initial?.prepTime?.toString() ?? '');
  const [cookTime, setCookTime] = useState(initial?.cookTime?.toString() ?? '');
  const [sourceNote, setSourceNote] = useState(initial?.sourceNote ?? '');
  // The cover photo: untouched, a newly picked one (a file that is only stored when the recipe is saved), or removed
  const [photoChange, setPhotoChange] = useState<{ uri: string } | 'removed' | null>(null);
  const storedPhoto = usePhotoUri(initial?.imagePath ?? null);
  const photoUri = photoChange === 'removed' ? null : photoChange ? photoChange.uri : storedPhoto;
  // Description and source stay out of the way until asked for; a recipe that has them shows them
  // In the order they were asked for, so a field never jumps above one the user opened before it
  const [shown, setShown] = useState<Extra[]>([
    ...(initial?.description ? (['description'] as const) : []),
    ...(initial?.sourceNote ? (['source'] as const) : []),
  ]);
  const showDescription = shown.includes('description');
  const showSource = shown.includes('source');
  const [revealed, setRevealed] = useState<Extra | null>(null);

  function reveal(kind: Extra) {
    setShown((list) => (list.includes(kind) ? list : [...list, kind]));
    setRevealed(kind);
  }

  function hide(kind: Extra) {
    setShown((list) => list.filter((item) => item !== kind));
  }
  // Recipes saved before ingredients had an id get one here, and units typed as text become keys where they are known
  const [ingredients, setIngredients] = useState<Ingredient[]>(() =>
    (initial?.ingredients ?? []).map((item) => ({ ...item, id: item.id ?? Crypto.randomUUID(), unit: normalizeUnit(item.unit) })),
  );
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    (initial?.steps ?? []).map((step) => ({ key: Crypto.randomUUID(), text: step.text, ingredients: step.ingredients })),
  );
  const [newStepKey, setNewStepKey] = useState<string | null>(null);
  const [focusedStep, setFocusedStep] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  async function submit() {
    // A line still being typed in the ingredients counts too
    const finalIngredients = ingredientEditor.current?.commitPending() ?? ingredients;
    if (!title.trim()) {
      setError(t('form.titleMissing'));
      return;
    }
    if (servings === null) {
      setError(t('form.servingsMissing'));
      return;
    }
    setError(null);
    setSaving(true);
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
            ...(step.ingredients?.length ? { ingredients: step.ingredients.filter((link) => kept.some((item) => item.id === link.ingredientId)) } : {}),
          })),
        imagePath,
        sourceNote: sourceNote.trim() || null,
        sourceUrl: initial?.sourceUrl ?? null,
        tags: initial?.tags ?? [],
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
      onPicked={(uri) => setPhotoChange({ uri })}
      onRemove={() => setPhotoChange('removed')}
    />
  );

  const titleField = (
    <TextField
      label={t('form.title')}
      value={title}
      onChangeText={setTitle}
      placeholder={t('form.titlePlaceholder')}
      autoFocus={!initial}
      returnKeyType="next"
      onEnter={() => servingsInput.current?.focus()}
      containerStyle={styles.flex}
    />
  );

  // Enter adds a step on every platform; Shift+Enter for a line break only exists with a keyboard on the web
  const stepHint =
    Platform.OS === 'web'
      ? `${t('form.orPressKey', { key: t('form.keyEnter') })} · ${t('form.shiftEnterNewLine')}`
      : t('form.orPressKey', { key: t('form.keyReturn') });

  const focusedStepEmpty = !steps.find((step) => step.key === focusedStep)?.text.trim();
  const stepDoneHint = t('form.stepsDoneHint', { key: Platform.OS === 'web' ? t('form.keyEnter') : t('form.keyReturn') });

  const stepper = (
    <Stepper
      ref={servingsInput}
      onEnter={() => prepInput.current?.focus()}
      value={servings}
      onChange={setServings}
      label={t('form.servings')}
      decreaseLabel={t('form.servingsDecrease')}
      increaseLabel={t('form.servingsIncrease')}
    />
  );

  const timeFields = (
    <>
      <TextField
        label={t('form.prepTime')}
        hint={t('form.optionalHint')}
        suffix={t('form.minutes')}
        ref={prepInput}
        value={prepTime}
        onChangeText={setPrepTime}
        numeric
        maxLength={4}
        returnKeyType="next"
        onEnter={() => cookInput.current?.focus()}
        containerStyle={twoColumns ? styles.time : styles.flex}
      />
      <TextField
        label={t('form.cookTime')}
        hint={t('form.optionalHint')}
        suffix={t('form.minutes')}
        ref={cookInput}
        value={cookTime}
        onChangeText={setCookTime}
        numeric
        maxLength={4}
        returnKeyType="next"
        onEnter={() => ingredientEditor.current?.startAdding()}
        containerStyle={twoColumns ? styles.time : styles.flex}
      />
    </>
  );

  const extras = (
    <>
      {shown.map((kind) =>
        kind === 'description' ? (
          <TextField
            key="description"
            label={t('form.description')}
            value={description}
            onChangeText={setDescription}
            multiline
            maxLines={5}
            autoFocus={revealed === 'description'}
            onBlur={(event) => {
              // Left empty: back to the button, unless the click is on a button (the page would move before it lands)
              if (!description.trim() && !focusMovesToButton(event)) hide('description');
            }}
          />
        ) : (
          <TextField
            key="source"
            label={t('form.source')}
            value={sourceNote}
            onChangeText={setSourceNote}
            placeholder={t('form.sourcePlaceholder')}
            autoFocus={revealed === 'source'}
            onBlur={(event) => {
              if (!sourceNote.trim() && !focusMovesToButton(event)) hide('source');
            }}
          />
        ),
      )}
      {!showDescription || !showSource ? (
        <View style={twoColumns ? styles.addInline : undefined}>
          {!showDescription ? (
            <AddButton label={t('form.addDescription')} onPress={() => reveal('description')} />
          ) : null}
          {!showSource ? (
            <AddButton
              flush={!twoColumns || showDescription}
              label={t('form.addSource')}
              onPress={() => reveal('source')}
            />
          ) : null}
        </View>
      ) : null}
    </>
  );

  const ingredientsSection = (
    <FormSection title={t('form.ingredients')}>
      <IngredientEditor ref={ingredientEditor} ingredients={ingredients} onChange={changeIngredients} onDone={goToSteps} />
    </FormSection>
  );

  const stepsSection = (
    <FormSection title={t('form.steps')}>
      <View style={styles.steps}>
        {steps.length > 0 ? (
          <View style={styles.stepList}>
            {steps.map((step, index) => (
              <StepField
                key={step.key}
                ref={(node) => {
                  if (node) stepInputs.current.set(step.key, node);
                  else stepInputs.current.delete(step.key);
                }}
                value={step.text}
                onChangeText={(text) => setSteps((list) => list.map((item) => (item.key === step.key ? { ...item, text } : item)))}
                onRemove={() => setSteps((list) => list.filter((item) => item.key !== step.key))}
                placeholder={t('form.stepPlaceholder')}
                label={t('form.stepLabel', { number: index + 1 })}
                removeLabel={t('form.removeStep', { number: index + 1 })}
                autoFocus={step.key === newStepKey}
                onSubmit={() => addStepAfter(step.key)}
                onFocus={() => setFocusedStep(step.key)}
                onBlur={(event) => {
                  setFocusedStep((current) => (current === step.key ? null : current));
                  // Leaving an empty step takes it away, like an empty ingredient line. Not when the focus goes to a
                  // button: the page would move before its click arrives. Empty steps are dropped when saving anyway.
                  if (focusMovesToButton(event)) return;
                  setSteps((list) => list.filter((item) => item.key !== step.key || item.text.trim() !== ''));
                }}
              />
            ))}
          </View>
        ) : null}
        <View style={styles.addRow}>
          <AddButton label={t('form.addStep')} onPress={addStep} />
          {focusedStep ? <Text variant="hint">{focusedStepEmpty ? stepDoneHint : stepHint}</Text> : null}
        </View>
      </View>
    </FormSection>
  );

  const footer = (
    <View style={twoColumns ? styles.footerWide : undefined}>
      {error ? <Text variant="error">{error}</Text> : null}
      <Button
        ref={saveButton}
        label={saving ? t('form.saving') : submitLabel}
        hint={Platform.OS === 'web' && !hasTouch ? (isMac ? '⌘ Enter' : 'Ctrl+Enter') : undefined}
        onPress={submit}
        disabled={saving}
      />
    </View>
  );

  return (
    // Android apps are edge-to-edge, so the window no longer shrinks for the keyboard; padding is needed on both platforms
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <Screen maxWidth={twoColumns ? 960 : 560} contentContainerStyle={styles.content}>
        {twoColumns ? (
          <>
            {/* The photo is as tall as the fields beside it (title, the row below it, the buttons) */}
            <View style={styles.top}>
              <View style={styles.photoWide}>{photoField}</View>
              <View style={[styles.basics, styles.flex]}>
                {titleField}
                {/* The stepper is as tall as the fields, so aligned to the bottom they sit on one line */}
                <View style={styles.band}>
                  <View style={styles.servingsColumn}>
                    <Text variant="label">{t('form.servings')}</Text>
                    {stepper}
                  </View>
                  {timeFields}
                </View>
                {extras}
              </View>
            </View>
            <View style={styles.columns}>
              <View style={styles.column}>{ingredientsSection}</View>
              <View style={styles.column}>{stepsSection}</View>
            </View>
            {footer}
          </>
        ) : (
          <>
            <View style={styles.basics}>
              {photoField}
              {titleField}
              <View style={styles.servings}>
                <Text variant="bodyStrong" style={styles.flex}>
                  {t('form.servings')}
                </Text>
                {stepper}
              </View>
              <View style={styles.times}>{timeFields}</View>
              {extras}
            </View>
            {ingredientsSection}
            {stepsSection}
            {footer}
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.xl },
  basics: { gap: spacing.l },
  // On a wide window the photo sits left of the basics and stretches to their height
  top: { flexDirection: 'row', gap: spacing.xl },
  photoWide: { width: 280 },
  band: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xl },
  servingsColumn: { gap: 6 },
  time: { width: 190 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  column: { flex: 1, minWidth: 0 },
  servings: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  // Labels can wrap on a narrow screen; aligned to the bottom, the two fields stay on one line
  times: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.m },
  addInline: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s },
  steps: { gap: spacing.s },
  // The steps are a list of fields, further apart than the add button below them
  stepList: { gap: spacing.l },
  footerWide: { alignSelf: 'flex-start', width: 280, gap: spacing.s },
});
