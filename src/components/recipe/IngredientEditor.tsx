import * as Crypto from 'expo-crypto';
import { X } from 'lucide-react-native';
import { Fragment, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AddButton, ChoiceChips, Divider, IconButton, Text, TextField, type TextFieldRef } from '@/components/ui';
import { focusMovesToButton, hasTouch } from '@/components/ui/interaction';
import { useLanguage } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { formatQuantity, parseIngredientLine, unitBeingTyped } from '@/lib/ingredient';
import { findUnitKey, suggestUnits, unitLabel } from '@/lib/units';
import { colors, fonts, spacing } from '@/theme';
import type { Ingredient } from '@/types/recipe';

import { IngredientRow } from './IngredientRow';
import { IngredientSheet } from './IngredientSheet';

export type IngredientEditorHandle = {
  /** Takes in a line that is still being typed and returns the final list. Call before saving. */
  commitPending: () => Ingredient[];
  /** Opens the line for a new ingredient and puts the cursor in it. */
  startAdding: () => void;
};

type Props = {
  ingredients: Ingredient[];
  onChange: (ingredients: Ingredient[]) => void;
  /** Enter on an empty line: the ingredients are done, move on. */
  onDone?: () => void;
  ref?: Ref<IngredientEditorHandle>;
};

/** Units in this recipe that are not in the table of known units: the ones the user made up. */
function ownUnitsOf(list: Ingredient[]): string[] {
  return [...new Set(list.map((item) => item.unit).filter((unit) => unit && !findUnitKey(unit)))];
}

/**
 * The ingredients of a recipe. A new one is typed as a single line ("2 tbsp olive oil"); the amount and unit are
 * recognized while typing. A row is one button that opens a sheet to change its name, amount or unit.
 */
export function IngredientEditor({ ingredients, onChange, onDone, ref }: Props) {
  const { t, language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [draft, setDraftState] = useState('');
  const [session, setSession] = useState(0);
  const input = useRef<TextFieldRef>(null);

  // Handlers can run after the state they were created with is stale (a blur right after Return), so they read these
  const draftRef = useRef('');
  const latest = useRef({ ingredients });
  useLayoutEffect(() => {
    latest.current = { ingredients };
  });
  const chipTouched = useRef(false);

  function setDraft(text: string) {
    draftRef.current = text;
    setDraftState(text);
  }

  /** The list with the current line added, or null if the line holds no ingredient. */
  function withDraft(): Ingredient[] | null {
    const list = latest.current.ingredients;
    const parts = parseIngredientLine(draftRef.current, ownUnitsOf(list));
    if (!parts.name) return null;
    return [...list, { id: Crypto.randomUUID(), ...parts }];
  }

  function close() {
    setOpen(false);
    setDraft('');
  }

  function submit() {
    const next = withDraft();
    // Enter on an empty line says the list is done
    if (!next) {
      onDone?.();
      return;
    }
    onChange(next);
    // Stay open for the next ingredient. The new session remounts the field, which takes the focus.
    setDraft('');
    setSession((value) => value + 1);
  }

  function blur(event: unknown) {
    // Pressing a button (Add ingredient, Save) takes the line in itself; closing it here would move the page first
    if (focusMovesToButton(event)) return;
    // Touching a unit chip blurs the field on the web; the chip puts the focus back
    if (chipTouched.current) {
      chipTouched.current = false;
      return;
    }
    const next = withDraft();
    if (next) onChange(next);
    close();
  }

  function startAdding() {
    if (open) {
      input.current?.focus();
      return;
    }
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
    startAdding,
  }));

  function pickUnit(key: string) {
    const typing = unitBeingTyped(draftRef.current);
    if (!typing) return;
    setDraft(`${typing.amountText} ${unitLabel(key, language)} `);
    input.current?.focus();
  }

  const sheetItem = ingredients.find((item) => item.id === sheetId);
  const typing = unitBeingTyped(draft);
  // Chips help only with a finger, and only while a unit is still being typed, not once it is complete
  const suggestions = typing && !findUnitKey(typing.prefix) ? suggestUnits(language, typing.prefix) : [];
  const parsed = parseIngredientLine(draft, ownUnitsOf(ingredients));
  const enterKey = Platform.OS === 'web' ? t('form.keyEnter') : t('form.keyNext');

  return (
    <View>
      {ingredients.map((item, index) => (
        <Fragment key={item.id}>
          {index > 0 ? <Divider tight /> : null}
          <IngredientRow
            amount={formatQuantity(item, language)}
            name={item.name}
            label={t('form.editIngredient', { name: item.name })}
            onPress={() => setSheetId(item.id)}
            trailing={
              <IconButton
                icon={X}
                tone="muted"
                label={t('form.removeIngredient', { name: item.name })}
                onPress={() => onChange(ingredients.filter((other) => other.id !== item.id))}
              />
            }
          />
        </Fragment>
      ))}

      {open ? (
        <View key={`new-${session}`} style={[styles.line, ingredients.length > 0 && styles.below]}>
          <TextField
            ref={input}
            accessibilityLabel={t('form.ingredientLine')}
            value={draft}
            onChangeText={setDraft}
            placeholder={t('form.ingredientPlaceholder')}
            autoFocus
            returnKeyType="next"
            onEnter={submit}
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
                {parsed.unit ? ` · ${unitLabel(parsed.unit, language, parsed.amount)}` : ''}
              </Text>
              {parsed.name ? ` · ${parsed.name}` : ''}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Always there: what is typed above counts as written, and this adds it and opens the next line */}
      <View style={[styles.add, (open || ingredients.length > 0) && styles.below]}>
        <AddButton
          label={t('form.addIngredient')}
          onPress={() => {
            if (open && draftRef.current.trim()) {
              submit();
              return;
            }
            startAdding();
          }}
        />
        {open ? (
          <Text variant="hint">
            {draft.trim() ? t('form.orPressKey', { key: enterKey }) : t('form.ingredientsDoneHint', { key: enterKey })}
          </Text>
        ) : null}
      </View>

      {sheetItem ? (
        <IngredientSheet
          ingredient={sheetItem}
          onClose={() => setSheetId(null)}
          onSave={(changes) => {
            onChange(ingredients.map((item) => (item.id === sheetItem.id ? { ...item, ...changes } : item)));
            setSheetId(null);
          }}
        />
      ) : null}
    </View>
  );
}

// Rows touch each other; everything else in the list is one step apart, so a focus ring has room
const styles = StyleSheet.create({
  // The section already puts one step between its heading and the content, so the first thing needs no margin
  line: { gap: spacing.s },
  add: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.s },
  below: { marginTop: spacing.s },
  recognized: { fontFamily: fonts.bodySemiBold },
});
