import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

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
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [servings, setServings] = useState(initial?.servings?.toString() ?? '');
  const [prepTime, setPrepTime] = useState(initial?.prepTime?.toString() ?? '');
  const [cookTime, setCookTime] = useState(initial?.cookTime?.toString() ?? '');
  const [ingredients, setIngredients] = useState<IngredientDraft[]>(
    initial?.ingredients.length
      ? initial.ingredients.map((i) => ({ amount: formatAmount(i.amount), unit: i.unit, name: i.name }))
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
      setError('Bitte gib dem Rezept einen Titel.');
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
      setError('Speichern hat nicht geklappt. Bitte versuch es nochmal.');
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. Shakshuka" />
        <Field
          label="Beschreibung"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional"
          multiline
        />

        <View style={styles.row}>
          <Field label="Portionen" value={servings} onChangeText={setServings} keyboardType="number-pad" small />
          <Field label="Vorbereitung (Min)" value={prepTime} onChangeText={setPrepTime} keyboardType="number-pad" small />
          <Field label="Kochzeit (Min)" value={cookTime} onChangeText={setCookTime} keyboardType="number-pad" small />
        </View>

        <Text style={styles.section}>Zutaten</Text>
        {ingredients.map((ingredient, index) => (
          <View key={index} style={styles.ingredientRow}>
            <TextInput
              accessibilityLabel={`Menge Zutat ${index + 1}`}
              value={ingredient.amount}
              onChangeText={(v) => updateIngredient(index, 'amount', v)}
              placeholder="Menge"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              style={[styles.input, styles.amountInput]}
            />
            <TextInput
              accessibilityLabel={`Einheit Zutat ${index + 1}`}
              value={ingredient.unit}
              onChangeText={(v) => updateIngredient(index, 'unit', v)}
              placeholder="Einheit"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.unitInput]}
            />
            <TextInput
              accessibilityLabel={`Zutat ${index + 1}`}
              value={ingredient.name}
              onChangeText={(v) => updateIngredient(index, 'name', v)}
              placeholder="Zutat"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.flex]}
            />
            <RemoveButton
              label={`Zutat ${index + 1} entfernen`}
              onPress={() => setIngredients((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : [emptyIngredient]))}
            />
          </View>
        ))}
        <AddButton label="Zutat hinzufügen" onPress={() => setIngredients((list) => [...list, emptyIngredient])} />

        <Text style={styles.section}>Zubereitung</Text>
        {steps.map((step, index) => (
          <View key={index} style={styles.stepRow}>
            <Text style={styles.stepNumber}>{index + 1}</Text>
            <TextInput
              accessibilityLabel={`Schritt ${index + 1}`}
              value={step}
              onChangeText={(v) => updateStep(index, v)}
              placeholder="Was ist zu tun?"
              placeholderTextColor={colors.muted}
              multiline
              style={[styles.input, styles.multiline, styles.flex]}
            />
            <RemoveButton
              label={`Schritt ${index + 1} entfernen`}
              onPress={() => setSteps((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : ['']))}
            />
          </View>
        ))}
        <AddButton label="Schritt hinzufügen" onPress={() => setSteps((list) => [...list, ''])} />

        <Field
          label="Woher ist das Rezept?"
          value={sourceNote}
          onChangeText={setSourceNote}
          placeholder="z. B. Omas Kochbuch, chefkoch.de"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={submit}
          style={({ pressed }) => [styles.submit, (pressed || saving) && styles.pressed]}
        >
          <Text style={styles.submitText}>{saving ? 'Speichert …' : submitLabel}</Text>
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
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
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
