import * as Crypto from 'expo-crypto';
import { Plus, X } from 'lucide-react-native';
import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Chip, ChoiceChips, IconButton, Tappable, Text, TextField, type TextFieldRef } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { formatIngredientLine, formatQuantity, parseIngredientLine, unitBeingTyped } from '@/lib/ingredient';
import { findUnitKey, suggestUnits, unitLabel } from '@/lib/units';
import { colors, fonts, spacing } from '@/theme';
import type { Ingredient } from '@/types/recipe';

import { QuantityEditor } from './QuantityEditor';

export type IngredientEditorHandle = {
  /** Takes in a line that is still being typed and returns the final list. Call before saving. */
  commitPending: () => Ingredient[];
};

type Props = {
  ingredients: Ingredient[];
  onChange: (ingredients: Ingredient[]) => void;
  ref?: Ref<IngredientEditorHandle>;
};

/** Units in this recipe that are not in the table of known units: the ones the user made up. */
function ownUnitsOf(list: Ingredient[]): string[] {
  return [...new Set(list.map((item) => item.unit).filter((unit) => unit && !findUnitKey(unit)))];
}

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
  const input = useRef<TextFieldRef>(null);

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
    const parts = parseIngredientLine(draftRef.current, ownUnitsOf(latest.current.ingredients));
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
  const parsed = parseIngredientLine(draft, ownUnitsOf(ingredients));
  const enterKey = Platform.OS === 'web' ? t('form.keyEnter') : t('form.keyNext');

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
          returnKeyType="next"
          onSubmitEditing={submit}
          onBlur={blur}
        />
        {typing ? (
          <ChoiceChips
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
            <View style={styles.rowContent}>
              {formatQuantity(item, language) ? (
                <Tappable label={t('form.editQuantity', { name: item.name })} onPress={() => setQuantityId(item.id)} style={styles.segment}>
                  <Text color={colors.accent} style={styles.quantityText}>
                    {formatQuantity(item, language)}
                  </Text>
                </Tappable>
              ) : null}
              <Tappable label={t('form.editIngredient', { name: item.name })} onPress={() => startEditing(item)} style={[styles.segment, styles.name]}>
                <Text>{item.name}</Text>
              </Tappable>
            </View>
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
      {/* Always there: what is typed above counts as written, and this adds it and opens the next line */}
      <View style={styles.add}>
        <Button
          variant="text"
          flush
          icon={Plus}
          label={t('form.addIngredient')}
          onPress={() => {
            if (open && draftRef.current.trim()) {
              submit();
              return;
            }
            setOpen(true);
            setSession((value) => value + 1);
          }}
        />
        {open ? <Text variant="hint">{t('form.orPressKey', { key: enterKey })}</Text> : null}
      </View>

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
  // The tappable parts have a little padding for their hover fill, pulled back so the text lines up with the rest
  rowContent: { flex: 1, flexDirection: 'row', alignItems: 'center', marginStart: -spacing.s },
  segment: { paddingHorizontal: spacing.s },
  quantityText: { fontFamily: fonts.bodySemiBold },
  name: { flex: 1 },
  line: { gap: spacing.s, marginTop: spacing.xs },
  add: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  preview: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
});
