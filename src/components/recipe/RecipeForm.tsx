import { useHeaderHeight } from 'expo-router/react-navigation';
import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';

import { Button, IconButton, Screen, StepNumber, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatAmount, parseAmount, parseCount } from '@/lib/format';
import { spacing } from '@/theme';
import type { RecipeInput } from '@/types/recipe';

type IngredientDraft = { amount: string; unit: string; name: string };

const emptyIngredient: IngredientDraft = { amount: '', unit: '', name: '' };

type Props = {
  initial?: RecipeInput;
  submitLabel: string;
  onSubmit: (input: RecipeInput) => Promise<void>;
};

export function RecipeForm({ initial, submitLabel, onSubmit }: Props) {
  const { t, language } = useLanguage();
  const headerHeight = useHeaderHeight();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [servings, setServings] = useState(initial?.servings?.toString() ?? '');
  const [prepTime, setPrepTime] = useState(initial?.prepTime?.toString() ?? '');
  const [cookTime, setCookTime] = useState(initial?.cookTime?.toString() ?? '');
  const [ingredients, setIngredients] = useState<IngredientDraft[]>(
    initial?.ingredients.length
      ? initial.ingredients.map((i) => ({ amount: formatAmount(i.amount, language), unit: i.unit, name: i.name }))
      : [emptyIngredient],
  );
  const [steps, setSteps] = useState<string[]>(initial?.steps.length ? initial.steps.map((s) => s.text) : ['']);
  const [sourceNote, setSourceNote] = useState(initial?.sourceNote ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateIngredient(index: number, field: keyof IngredientDraft, value: string) {
    setIngredients((list) => list.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  function updateStep(index: number, value: string) {
    setSteps((list) => list.map((item, i) => (i === index ? value : item)));
  }

  async function submit() {
    if (!title.trim()) {
      setError(t('form.titleMissing'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        servings: parseCount(servings),
        prepTime: parseCount(prepTime),
        cookTime: parseCount(cookTime),
        ingredients: ingredients
          .filter((i) => i.name.trim())
          .map((i) => ({ amount: parseAmount(i.amount), unit: i.unit.trim(), name: i.name.trim() })),
        steps: steps.filter((s) => s.trim()).map((s) => ({ text: s.trim() })),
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

  return (
    // Android apps are edge-to-edge, so the window no longer shrinks for the keyboard; padding is needed on both platforms
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <Screen contentContainerStyle={styles.content}>
        <TextField label={t('form.title')} value={title} onChangeText={setTitle} placeholder={t('form.titlePlaceholder')} />
        <TextField
          label={t('form.description')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('form.optional')}
          multiline
        />

        <View style={styles.row}>
          <TextField
            label={t('form.servings')}
            value={servings}
            onChangeText={setServings}
            keyboardType="number-pad"
            containerStyle={styles.flex}
          />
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

        <Text variant="heading" style={styles.section}>
          {t('form.ingredients')}
        </Text>
        {ingredients.map((ingredient, index) => (
          <View key={index} style={styles.ingredientRow}>
            <TextField
              accessibilityLabel={t('form.amountLabel', { number: index + 1 })}
              value={ingredient.amount}
              onChangeText={(v) => updateIngredient(index, 'amount', v)}
              placeholder={t('form.amount')}
              keyboardType="decimal-pad"
              containerStyle={styles.shortInput}
            />
            <TextField
              accessibilityLabel={t('form.unitLabel', { number: index + 1 })}
              value={ingredient.unit}
              onChangeText={(v) => updateIngredient(index, 'unit', v)}
              placeholder={t('form.unit')}
              containerStyle={styles.shortInput}
            />
            <TextField
              accessibilityLabel={t('form.ingredientLabel', { number: index + 1 })}
              value={ingredient.name}
              onChangeText={(v) => updateIngredient(index, 'name', v)}
              placeholder={t('form.ingredient')}
              containerStyle={styles.flex}
            />
            <IconButton
              icon={X}
              tone="muted"
              label={t('form.removeIngredient', { number: index + 1 })}
              onPress={() => setIngredients((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : [emptyIngredient]))}
            />
          </View>
        ))}
        <Button
          variant="text"
          icon={Plus}
          label={t('form.addIngredient')}
          onPress={() => setIngredients((list) => [...list, emptyIngredient])}
        />

        <Text variant="heading" style={styles.section}>
          {t('form.steps')}
        </Text>
        {steps.map((step, index) => (
          <View key={index} style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <StepNumber number={index + 1} />
            </View>
            <TextField
              accessibilityLabel={t('form.stepLabel', { number: index + 1 })}
              value={step}
              onChangeText={(v) => updateStep(index, v)}
              placeholder={t('form.stepPlaceholder')}
              multiline
              containerStyle={styles.flex}
            />
            <IconButton
              icon={X}
              tone="muted"
              label={t('form.removeStep', { number: index + 1 })}
              onPress={() => setSteps((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : ['']))}
            />
          </View>
        ))}
        <Button variant="text" icon={Plus} label={t('form.addStep')} onPress={() => setSteps((list) => [...list, ''])} />

        <TextField
          label={t('form.source')}
          value={sourceNote}
          onChangeText={setSourceNote}
          placeholder={t('form.sourcePlaceholder')}
          containerStyle={styles.section}
        />

        {error ? <Text variant="error">{error}</Text> : null}

        <Button
          label={saving ? t('form.saving') : submitLabel}
          onPress={submit}
          disabled={saving}
          style={styles.submit}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: 14 },
  // Bottom-aligned so the fields stay in line when a label wraps
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  section: { marginTop: 10 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  shortInput: { width: 84 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  stepNumber: { paddingTop: 10 },
  submit: { marginTop: spacing.s },
});
