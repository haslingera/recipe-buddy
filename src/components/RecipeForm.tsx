import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { useLanguage } from '@/i18n';
import { formatAmount, parseAmount, parseCount } from '@/lib/format';
import { colors, radius } from '@/theme';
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
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Field label={t('form.title')} value={title} onChangeText={setTitle} placeholder={t('form.titlePlaceholder')} />
        <Field
          label={t('form.description')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('form.optional')}
          multiline
        />

        <View style={styles.row}>
          <Field label={t('form.servings')} value={servings} onChangeText={setServings} keyboardType="number-pad" small />
          <Field label={t('form.prepTime')} value={prepTime} onChangeText={setPrepTime} keyboardType="number-pad" small />
          <Field label={t('form.cookTime')} value={cookTime} onChangeText={setCookTime} keyboardType="number-pad" small />
        </View>

        <Text style={styles.section}>{t('form.ingredients')}</Text>
        {ingredients.map((ingredient, index) => (
          <View key={index} style={styles.ingredientRow}>
            <TextInput
              accessibilityLabel={t('form.amountLabel', { number: index + 1 })}
              value={ingredient.amount}
              onChangeText={(v) => updateIngredient(index, 'amount', v)}
              placeholder={t('form.amount')}
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              style={[styles.input, styles.amountInput]}
            />
            <TextInput
              accessibilityLabel={t('form.unitLabel', { number: index + 1 })}
              value={ingredient.unit}
              onChangeText={(v) => updateIngredient(index, 'unit', v)}
              placeholder={t('form.unit')}
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.unitInput]}
            />
            <TextInput
              accessibilityLabel={t('form.ingredientLabel', { number: index + 1 })}
              value={ingredient.name}
              onChangeText={(v) => updateIngredient(index, 'name', v)}
              placeholder={t('form.ingredient')}
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.flex]}
            />
            <RemoveButton
              label={t('form.removeIngredient', { number: index + 1 })}
              onPress={() => setIngredients((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : [emptyIngredient]))}
            />
          </View>
        ))}
        <AddButton label={t('form.addIngredient')} onPress={() => setIngredients((list) => [...list, emptyIngredient])} />

        <Text style={styles.section}>{t('form.steps')}</Text>
        {steps.map((step, index) => (
          <View key={index} style={styles.stepRow}>
            <Text style={styles.stepNumber}>{index + 1}</Text>
            <TextInput
              accessibilityLabel={t('form.stepLabel', { number: index + 1 })}
              value={step}
              onChangeText={(v) => updateStep(index, v)}
              placeholder={t('form.stepPlaceholder')}
              placeholderTextColor={colors.muted}
              multiline
              style={[styles.input, styles.multiline, styles.flex]}
            />
            <RemoveButton
              label={t('form.removeStep', { number: index + 1 })}
              onPress={() => setSteps((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : ['']))}
            />
          </View>
        ))}
        <AddButton label={t('form.addStep')} onPress={() => setSteps((list) => [...list, ''])} />

        <Field
          label={t('form.source')}
          value={sourceNote}
          onChangeText={setSourceNote}
          placeholder={t('form.sourcePlaceholder')}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={submit}
          style={({ pressed }) => [styles.submit, (pressed || saving) && styles.pressed]}
        >
          <Text style={styles.submitText}>{saving ? t('form.saving') : submitLabel}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, small, multiline, style, ...props }: TextInputProps & { label: string; small?: boolean }) {
  return (
    <View style={[styles.field, small && styles.flex]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline, style]}
        {...props}
      />
    </View>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
    >
      <Text style={styles.addButtonText}>+ {label}</Text>
    </Pressable>
  );
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
    >
      <Text style={styles.removeText}>×</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  row: { flexDirection: 'row', gap: 10 },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontSize: 16,
    color: colors.text,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  section: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 10 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { width: 84 },
  unitInput: { width: 84 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNumber: { width: 22, paddingTop: 13, fontSize: 16, fontWeight: '700', color: colors.accent, textAlign: 'center' },
  addButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  addButtonText: { fontSize: 15, fontWeight: '600', color: colors.accent },
  removeButton: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 24, color: colors.muted },
  error: { fontSize: 15, color: colors.accent, fontWeight: '600' },
  submit: {
    marginTop: 8,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { fontSize: 17, fontWeight: '600', color: colors.onAccent },
  pressed: { opacity: 0.7 },
});
