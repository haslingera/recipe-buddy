import * as Crypto from 'expo-crypto';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AddRow, Button, Disclosure, FormSection, Screen, Stepper, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { parseCount } from '@/lib/format';
import { normalizeUnit } from '@/lib/units';
import { spacing } from '@/theme';
import type { Ingredient, RecipeInput, StepIngredient } from '@/types/recipe';

import { IngredientEditor, type IngredientEditorHandle } from './IngredientEditor';
import { StepField } from './StepField';

type StepDraft = { key: string; text: string; ingredients?: StepIngredient[] };

const defaultServings = 2;
// From this window width on, the form is two columns: the basics on the left, the long lists on the right
const twoColumnsFrom = 800;
const leftColumnWidth = 300;

type Props = {
  initial?: RecipeInput;
  submitLabel: string;
  onSubmit: (input: RecipeInput) => Promise<void>;
};

export function RecipeForm({ initial, submitLabel, onSubmit }: Props) {
  const { t } = useLanguage();
  const headerHeight = useHeaderHeight();
  const { width } = useWindowDimensions();
  const twoColumns = width >= twoColumnsFrom;

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [servings, setServings] = useState<number | null>(initial ? initial.servings : defaultServings);
  const [prepTime, setPrepTime] = useState(initial?.prepTime?.toString() ?? '');
  const [cookTime, setCookTime] = useState(initial?.cookTime?.toString() ?? '');
  // Recipes saved before ingredients had an id get one here, and units typed as text become keys where they are known
  const [ingredients, setIngredients] = useState<Ingredient[]>(() =>
    (initial?.ingredients ?? []).map((item) => ({ ...item, id: item.id ?? Crypto.randomUUID(), unit: normalizeUnit(item.unit) })),
  );
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    (initial?.steps ?? []).map((step) => ({ key: Crypto.randomUUID(), text: step.text, ingredients: step.ingredients })),
  );
  const [newStepKey, setNewStepKey] = useState<string | null>(null);
  const [sourceNote, setSourceNote] = useState(initial?.sourceNote ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ingredientEditor = useRef<IngredientEditorHandle>(null);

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
    const key = Crypto.randomUUID();
    setNewStepKey(key);
    setSteps((list) => [...list, { key, text: '' }]);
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
        imagePath: initial?.imagePath ?? null,
        sourceNote: sourceNote.trim() || null,
        sourceUrl: initial?.sourceUrl ?? null,
        tags: initial?.tags ?? [],
      });
    } catch {
      setError(t('form.saveFailed'));
      setSaving(false);
    }
  }

  const titleField = (
    <TextField label={t('form.title')} value={title} onChangeText={setTitle} placeholder={t('form.titlePlaceholder')} autoFocus={!initial} />
  );

  const servingsRow = (
    <View style={styles.servings}>
      <Text variant="bodyStrong" style={styles.flex}>
        {t('form.servings')}
      </Text>
      <Stepper
        value={servings}
        onChange={setServings}
        label={t('form.servings')}
        decreaseLabel={t('form.servingsDecrease')}
        increaseLabel={t('form.servingsIncrease')}
      />
    </View>
  );

  const ingredientsSection = (
    <FormSection title={t('form.ingredients')} hint={t('form.optionalHint')}>
      <IngredientEditor ref={ingredientEditor} ingredients={ingredients} onChange={changeIngredients} />
    </FormSection>
  );

  const stepsSection = (
    <FormSection title={t('form.steps')} hint={t('form.optionalHint')}>
      <View style={styles.steps}>
        {steps.map((step, index) => (
          <StepField
            key={step.key}
            number={index + 1}
            value={step.text}
            onChangeText={(text) => setSteps((list) => list.map((item) => (item.key === step.key ? { ...item, text } : item)))}
            onRemove={() => setSteps((list) => list.filter((item) => item.key !== step.key))}
            placeholder={t('form.stepPlaceholder')}
            label={t('form.stepLabel', { number: index + 1 })}
            removeLabel={t('form.removeStep', { number: index + 1 })}
            autoFocus={step.key === newStepKey}
          />
        ))}
        <AddRow label={t('form.addStep')} onPress={addStep} />
      </View>
    </FormSection>
  );

  const details = (
    <Disclosure title={t('form.details')} description={t('form.detailsHint')} hint={t('form.optionalHint')}>
      <View style={styles.times}>
        <TextField
          label={t('form.prepTime')}
          value={prepTime}
          onChangeText={setPrepTime}
          keyboardType="number-pad"
          containerStyle={styles.flex}
        />
        <TextField
          label={t('form.cookTime')}
          value={cookTime}
          onChangeText={setCookTime}
          keyboardType="number-pad"
          containerStyle={styles.flex}
        />
      </View>
      <TextField label={t('form.description')} value={description} onChangeText={setDescription} multiline minLines={3} maxLines={6} />
      <TextField label={t('form.source')} value={sourceNote} onChangeText={setSourceNote} placeholder={t('form.sourcePlaceholder')} />
    </Disclosure>
  );

  const footer = (
    <>
      {error ? <Text variant="error">{error}</Text> : null}
      <Button label={saving ? t('form.saving') : submitLabel} onPress={submit} disabled={saving} />
    </>
  );

  return (
    // Android apps are edge-to-edge, so the window no longer shrinks for the keyboard; padding is needed on both platforms
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <Screen maxWidth={twoColumns ? 880 : 560} contentContainerStyle={styles.content}>
        {twoColumns ? (
          <View style={styles.columns}>
            <Column style={styles.left}>
              {titleField}
              {servingsRow}
              {details}
              {footer}
            </Column>
            <Column style={styles.right}>
              {ingredientsSection}
              {stepsSection}
            </Column>
          </View>
        ) : (
          <>
            {titleField}
            {servingsRow}
            {ingredientsSection}
            {stepsSection}
            {details}
            {footer}
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Column({ children, style }: { children: ReactNode; style: object }) {
  return <View style={[styles.column, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.xl },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  column: { gap: spacing.xl },
  left: { width: leftColumnWidth },
  right: { flex: 1 },
  servings: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  times: { flexDirection: 'row', gap: spacing.m },
  steps: { gap: spacing.s },
});
