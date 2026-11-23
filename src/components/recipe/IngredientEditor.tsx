import * as Crypto from 'expo-crypto';
import { X } from 'lucide-react-native';
import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AddButton, ChoiceChips, IconButton, Text, TextField, type TextFieldRef } from '@/components/ui';
import { hasTouch } from '@/components/ui/interaction';
import { useLanguage } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { formatIngredientLine, formatQuantity, parseIngredientLine, unitBeingTyped } from '@/lib/ingredient';
import { findUnitKey, suggestUnits, unitLabel } from '@/lib/units';
import { colors, fonts, spacing } from '@/theme';
import type { Ingredient } from '@/types/recipe';

import { IngredientRow } from './IngredientRow';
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
  // Chips help only with a finger, and only while a unit is still being typed, not once it is complete
  const suggestions = typing && !findUnitKey(typing.prefix) ? suggestUnits(language, typing.prefix) : [];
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
        {hasTouch && suggestions.length > 0 ? (
          <ChoiceChips
            options={suggestions}
            onSelect={pickUnit}
            onTouchStart={() => {
              chipTouched.current = true;
            }}
          />
        ) : null}
        {parsed.amount !== null ? (
          <Text variant="hint">
            <Text variant="hint" color={colors.accent} style={styles.recognized}>
              {formatAmount(parsed.amount, language)}
              {parsed.unit ? ` · ${unitLabel(parsed.unit, language)}` : ''}
            </Text>
            {parsed.name ? ` · ${parsed.name}` : ''}
          </Text>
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
          <IngredientRow
            key={item.id}
            amount={formatQuantity(item, language)}
            amountLabel={t('form.editQuantity', { name: item.name })}
            onAmountPress={() => setQuantityId(item.id)}
            name={item.name}
            nameLabel={t('form.editIngredient', { name: item.name })}
            onNamePress={() => startEditing(item)}
            trailing={
              <IconButton
                icon={X}
                tone="muted"
                label={t('form.removeIngredient', { name: item.name })}
                onPress={() => onChange(ingredients.filter((other) => other.id !== item.id))}
              />
            }
          />
        ),
      )}

      {open && !editingId ? lineInput() : null}
      {/* Always there: what is typed above counts as written, and this adds it and opens the next line */}
      <View style={styles.add}>
        <AddButton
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
  line: { gap: spacing.s, marginTop: spacing.xs },
  add: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  recognized: { fontFamily: fonts.bodySemiBold },
});
