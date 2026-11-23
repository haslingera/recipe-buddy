import * as Crypto from 'expo-crypto';
import { X } from 'lucide-react-native';
import { useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AddRow, Chip, IconButton, Text, TextField } from '@/components/ui';
import { instantPress } from '@/components/ui/interaction';
import { useLanguage } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { formatIngredientLine, formatQuantity, parseIngredientLine, unitBeingTyped } from '@/lib/ingredient';
import { suggestUnits, unitLabel } from '@/lib/units';
import { colors, fonts, spacing } from '@/theme';
import type { Ingredient } from '@/types/recipe';

import { QuantityEditor } from './QuantityEditor';
import { UnitChips } from './UnitChips';

export type IngredientEditorHandle = {
  /** Takes in a line that is still being typed and returns the final list. Call before saving. */
  commitPending: () => Ingredient[];
};

type Props = {
  ingredients: Ingredient[];
  onChange: (ingredients: Ingredient[]) => void;
  ref?: Ref<IngredientEditorHandle>;
};

/**
 * The ingredients of a recipe. Each one is typed as a single line ("2 tbsp olive oil"); the amount and unit are
 * recognized while typing, and a row can be tapped to change either. Nothing here needs three separate fields.
 */
export function IngredientEditor({ ingredients, onChange, ref }: Props) {
  const { t, language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quantityId, setQuantityId] = useState<string | null>(null);
  const [draft, setDraftState] = useState('');
  const [session, setSession] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // Handlers can run after the state they were created with is stale (a blur right after Return), so they read these
  const draftRef = useRef('');
  const latest = useRef({ ingredients, editingId });
  useLayoutEffect(() => {
    latest.current = { ingredients, editingId };
  });
  const chipTouched = useRef(false);

  function setDraft(text: string) {
    draftRef.current = text;
    setDraftState(text);
  }

  /** The list with the current line taken in, or null if the line holds no ingredient. */
  function withDraft(): Ingredient[] | null {
    const parts = parseIngredientLine(draftRef.current);
    if (!parts.name) return null;
    const { ingredients: list, editingId: id } = latest.current;
    if (id) return list.map((item) => (item.id === id ? { ...item, ...parts } : item));
    return [...list, { id: Crypto.randomUUID(), ...parts }];
  }

  function close() {
    setOpen(false);
    setEditingId(null);
    setDraft('');
  }

  function submit() {
    const next = withDraft();
    if (!next) {
      close();
      return;
    }
    onChange(next);
    // Stay open for the next ingredient. The new session remounts the field, which takes the focus.
    setEditingId(null);
    setDraft('');
    setSession((value) => value + 1);
  }

  function blur() {
    // Touching a unit chip blurs the field on the web; the chip puts the focus back
    if (chipTouched.current) {
      chipTouched.current = false;
      return;
    }
    const next = withDraft();
    if (next) onChange(next);
    close();
  }

  function startEditing(item: Ingredient) {
    setEditingId(item.id);
    setDraft(formatIngredientLine(item, language));
    setOpen(true);
    setSession((value) => value + 1);
  }

  useImperativeHandle(ref, () => ({
    commitPending: () => {
      const next = open ? withDraft() : null;
      if (!next) return latest.current.ingredients;
      onChange(next);
      close();
      return next;
    },
  }));

  function pickUnit(key: string) {
    const typing = unitBeingTyped(draftRef.current);
    if (!typing) return;
    setDraft(`${typing.amountText} ${unitLabel(key, language)} `);
    input.current?.focus();
  }

  const quantityItem = ingredients.find((item) => item.id === quantityId);
  const typing = unitBeingTyped(draft);
  const parsed = parseIngredientLine(draft);

  function lineInput(item?: Ingredient) {
    return (
      <View key={item?.id ?? `new-${session}`} style={styles.line}>
        <TextField
          ref={input}
          accessibilityLabel={t('form.ingredientLine')}
          value={draft}
          onChangeText={setDraft}
          placeholder={t('form.ingredientPlaceholder')}
          autoFocus
          submitBehavior="submit"
          returnKeyType="done"
          onSubmitEditing={submit}
          onBlur={blur}
        />
        {typing ? (
          <UnitChips
            options={suggestUnits(language, typing.prefix)}
            onSelect={pickUnit}
            onTouchStart={() => {
              chipTouched.current = true;
            }}
          />
        ) : parsed.name ? (
          <View style={styles.preview}>
            {parsed.amount !== null ? <Chip label={formatAmount(parsed.amount, language)} tone="peach" /> : null}
            {parsed.unit ? <Chip label={unitLabel(parsed.unit, language)} tone="peach" /> : null}
            <Text variant="hint">{parsed.name}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {ingredients.map((item) =>
        open && editingId === item.id ? (
          lineInput(item)
        ) : (
          <View key={item.id} style={styles.row}>
            {formatQuantity(item, language) ? (
              <Pressable
                {...instantPress}
                accessibilityRole="button"
                accessibilityLabel={t('form.editQuantity', { name: item.name })}
                onPress={() => setQuantityId(item.id)}
                style={styles.quantity}
              >
                <Text color={colors.accent} style={styles.quantityText}>
                  {formatQuantity(item, language)}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              {...instantPress}
              accessibilityRole="button"
              accessibilityLabel={t('form.editIngredient', { name: item.name })}
              onPress={() => startEditing(item)}
              style={styles.name}
            >
              <Text>{item.name}</Text>
            </Pressable>
            <IconButton
              icon={X}
              tone="muted"
              label={t('form.removeIngredient', { name: item.name })}
              onPress={() => onChange(ingredients.filter((other) => other.id !== item.id))}
            />
          </View>
        ),
      )}

      {open && !editingId ? lineInput() : null}
      {!open ? (
        <AddRow
          label={t('form.addIngredient')}
          onPress={() => {
            setOpen(true);
            setSession((value) => value + 1);
          }}
        />
      ) : null}

      {quantityItem ? (
        <QuantityEditor
          name={quantityItem.name}
          amount={quantityItem.amount}
          unit={quantityItem.unit}
          onClose={() => setQuantityId(null)}
          onSave={(amount, unit) => {
            onChange(ingredients.map((item) => (item.id === quantityItem.id ? { ...item, amount, unit } : item)));
            setQuantityId(null);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  quantity: { minHeight: 44, justifyContent: 'center', paddingEnd: spacing.m },
  quantityText: { fontFamily: fonts.bodySemiBold },
  name: { flex: 1, minHeight: 44, justifyContent: 'center' },
  line: { gap: spacing.s, marginTop: spacing.xs },
  preview: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
});
