import * as Crypto from 'expo-crypto';
import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddButton, ChoiceChips, Divider, IconButton, Presence, Tappable, Text, TextField, type TextFieldRef } from '@/components/ui';
import { XIcon } from '@/components/ui/icons';
import { afterClick, focusAtEnd, focusMovesToButton, useHasTouch } from '@/components/ui/interaction';
import { useLanguage } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { formatIngredientLine, formatQuantity, parseIngredientLine, unitBeingTyped } from '@/lib/ingredient';
import { findUnitKey, suggestUnits, unitLabel } from '@/lib/units';
import { colors, controlHeight, fonts, labelGap, spacing } from '@/theme';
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
  /** Ingredients whose amount just changed by itself (scaled), by id: their amounts light up for a moment. */
  changed?: ReadonlySet<string>;
  ref?: Ref<IngredientEditorHandle>;
};

/** Units in this recipe that are not in the table of known units: the ones the user made up. */
function ownUnitsOf(list: Ingredient[]): string[] {
  return [...new Set(list.map((item) => item.unit).filter((unit) => unit && !findUnitKey(unit)))];
}

/**
 * How a press on a row changes it: 'text' turns the row into the text field it was typed in; 'sheet' opens
 * IngredientSheet (name, amount and unit as separate fields). The sheet is kept for later, switch it here.
 */
const rowEditor: 'text' | 'sheet' = 'text';

/**
 * The ingredients of a recipe. A new one is typed as a single line ("2 tbsp olive oil"); the amount and unit are
 * recognized while typing. A row is one button that turns into that line again (or opens a sheet, see `rowEditor`).
 */
export function IngredientEditor({ ingredients, onChange, onDone, changed, ref }: Props) {
  const { t, language } = useLanguage();
  const hasTouch = useHasTouch();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [sheetId, setSheetId] = useState<string | null>(null);
  // The ingredient being edited as text: its row is the field. It stays in the list, as steps may point at it
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraftState] = useState('');
  const [session, setSession] = useState(0);
  // How tall the line is, and how much of the next line's room is open from the start: what the old line leaves
  // beyond the row made of it, so nothing below moves backwards
  const [lineHeight, setLineHeight] = useState(0);
  const [openFrom, setOpenFrom] = useState(0);
  const input = useRef<TextFieldRef>(null);
  // Only takes a field that appears: one going away must not clear the ref the new one already has
  const attach = useCallback((node: TextFieldRef | null) => {
    if (node) input.current = node;
  }, []);
  const sessionRef = useRef(0);

  /** A new field, which takes the focus. */
  function newField() {
    sessionRef.current += 1;
    setSession(sessionRef.current);
  }

  // A field that comes back with an ingredient's text has the cursor after it
  const [caret, setCaret] = useState({ field: 0, at: 0 });
  useLayoutEffect(() => {
    if (caret.field && input.current) focusAtEnd(input.current, caret.at);
  }, [caret]);

  // Handlers can run after the state they were created with is stale (a blur right after Return), so they read these
  const draftRef = useRef('');
  const editingRef = useRef<{ id: string; text: string } | null>(null);
  const latest = useRef({ ingredients });
  useLayoutEffect(() => {
    latest.current = { ingredients };
  });
  const chipTouched = useRef(false);
  // The row made of the line that Enter just finished: it takes the line's place at once. A row made any other way
  // (the focus left the line) arrives, as its room opens while the line's closes
  const [justTyped, setJustTyped] = useState<string | null>(null);

  function setDraft(text: string) {
    draftRef.current = text;
    setDraftState(text);
  }

  function setEditing(item: { id: string; text: string } | null) {
    editingRef.current = item;
    setEditingId(item?.id ?? null);
  }

  /**
   * The list with the current line taken in, or null if that changes nothing. A new line is added; the line of an
   * ingredient being edited replaces it, and removes it if it was cleared.
   */
  function withDraft(): Ingredient[] | null {
    const list = latest.current.ingredients;
    const editing = editingRef.current;
    const parts = parseIngredientLine(draftRef.current, ownUnitsOf(list));
    if (!editing) return parts.name ? [...list, { id: Crypto.randomUUID(), ...parts }] : null;
    if (!draftRef.current.trim()) return list.filter((item) => item.id !== editing.id);
    // Left as it was, or without a name: the ingredient stays exactly as it is
    if (draftRef.current === editing.text || !parts.name) return null;
    return list.map((item) => (item.id === editing.id ? { ...item, ...parts } : item));
  }

  /** Empties the line. */
  function clearLine() {
    setDraft('');
    setEditing(null);
  }

  function submit() {
    const empty = !draftRef.current.trim();
    const next = withDraft();
    setJustTyped(!editingRef.current && next ? next[next.length - 1].id : null);
    if (next) onChange(next);
    // Enter on an empty line says the list is done
    if (empty) {
      setEditing(null);
      onDone?.();
      return;
    }
    // Stay open for the next ingredient. The new session is a new line, which takes the focus
    // A line that was typed in the new line's place goes at once, so the next line's room starts open by what it
    // leaves. A row being edited stays, and what is under it closes on its own
    const first = ingredients.length === 0;
    const typedLine = !editingRef.current;
    setOpenFrom(typedLine ? Math.max(0, lineHeight - (controlHeight + (first ? spacing.s : 1))) : 0);
    setEditing(null);
    setDraft('');
    newField();
  }

  /** Takes in what the line holds. Text that is no ingredient yet (an amount without a name) stays in the line. */
  function takeIn(): Ingredient[] | null {
    setJustTyped(null);
    const next = withDraft();
    const unfinished = !next && draftRef.current.trim() && !parseIngredientLine(draftRef.current, ownUnitsOf(latest.current.ingredients)).name;
    if (next) onChange(next);
    if (!unfinished) clearLine();
    return next;
  }

  /** The focus has left the line: its hint goes, and an empty line goes with it. */
  function leave() {
    setFocused(false);
    if (!draftRef.current.trim()) setOpen(false);
  }

  function blur(event: unknown, field: number) {
    if (field !== sessionRef.current) return;
    // Pressing a button (Add ingredient, Save) takes the line in itself. Changing the list or closing the line now
    // would move the page before the click arrives, so that waits for it
    if (focusMovesToButton(event)) {
      afterClick(event, () => {
        if (!draftRef.current.trim()) takeIn();
        leave();
      });
      return;
    }
    // Touching a unit chip blurs the field on the web; the chip puts the focus back
    if (chipTouched.current) {
      chipTouched.current = false;
      return;
    }
    takeIn();
    leave();
  }

  function startAdding() {
    if (open) {
      input.current?.focus();
      return;
    }
    setOpenFrom(0);
    setOpen(true);
    newField();
  }

  useImperativeHandle(ref, () => ({
    commitPending: () => (open ? takeIn() : null) ?? latest.current.ingredients,
    startAdding,
  }));

  /** Backspace on an empty line goes back into the ingredient before it, like in the steps. Says whether it did. */
  function editPrevious(): boolean {
    if (draftRef.current) return false;
    const list = latest.current.ingredients;
    const editing = editingRef.current;
    // Backspace on a cleared ingredient removes it and carries on with the one before
    const rest = editing ? list.filter((item) => item.id !== editing.id) : list;
    const end = editing ? list.findIndex((item) => item.id === editing.id) : list.length;
    const previous = list[end - 1];
    if (editing) onChange(rest);
    if (!previous) {
      setEditing(null);
      return Boolean(editing);
    }
    const text = formatIngredientLine(previous, language);
    setEditing({ id: previous.id, text });
    setDraft(text);
    newField();
    setCaret({ field: sessionRef.current, at: text.length });
    return true;
  }

  /** A press on a row. Opens the line in its place, or the sheet (see `rowEditor`). */
  function editRow(item: Ingredient) {
    if (rowEditor === 'sheet') {
      setSheetId(item.id);
      return;
    }
    if (editingRef.current?.id === item.id) return;
    // What is in the line now (a new ingredient or another one being changed) is taken in first
    setJustTyped(null);
    const next = withDraft();
    const list = next ?? latest.current.ingredients;
    if (next) onChange(next);
    const target = list.find((other) => other.id === item.id);
    if (!target) return;
    const text = formatIngredientLine(target, language);
    setOpen(true);
    setEditing({ id: target.id, text });
    setDraft(text);
    newField();
    setCaret({ field: sessionRef.current, at: text.length });
  }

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
  const enterKey = t('form.keyEnter');
  // Says what Enter does right now
  const hintKey = draft.trim() ? 'form.ingredientEnterAdds' : 'form.ingredientsEnterDone';

  /** The field of the line. */
  const lineField = (
    <TextField
      ref={attach}
      accessibilityLabel={t('form.ingredientLine')}
      value={draft}
      onChangeText={setDraft}
      placeholder={t('form.ingredientPlaceholder')}
      autoFocus
      returnKeyType="next"
      onEnter={submit}
      onFocus={() => setFocused(true)}
      // The field it was bound to: one that is on its way out still reports losing the focus
      onBlur={(event) => blur(event, session)}
      onKeyPress={(event) => {
        // A held-down key stops at the empty line instead of running on into the sheet
        const { repeat } = event.nativeEvent as { repeat?: boolean };
        if (event.nativeEvent.key !== 'Backspace' || repeat) return;
        // On the web the key would otherwise also delete the last character of the text it brings back
        if (editPrevious()) event.preventDefault();
      }}
    />
  );

  /**
   * What is under the field: the hint, the unit chips and the recognized amount. They come and go through a
   * Presence of their own that stays mounted under the row being edited, so they also fade and close their room when
   * the focus leaves and the field turns back into a row, instead of the rows below jumping.
   */
  const underItems = [
      // About a keyboard, so not on touch devices, and only while the keyboard is in the line
      ...(hasTouch || !focused
        ? []
        : [
            {
              key: 'hint',
              node: (
                <View style={styles.hint}>
                  <Text variant="hint">{t(hintKey, { key: enterKey })}</Text>
                </View>
              ),
            },
          ]),
      ...(hasTouch && suggestions.length > 0
        ? [
            {
              key: 'units',
              node: (
                <View style={styles.underLine}>
                  <ChoiceChips
                    options={suggestions}
                    onSelect={pickUnit}
                    onTouchStart={() => {
                      chipTouched.current = true;
                    }}
                  />
                </View>
              ),
            },
          ]
        : []),
      ...(parsed.amount !== null
        ? [
            {
              key: 'recognized',
              node: (
                <View style={styles.underLine}>
                  <Text variant="hint">
                    <Text variant="hint" color={colors.accent} style={styles.recognized}>
                      {formatAmount(parsed.amount, language)}
                      {parsed.unit ? ` · ${unitLabel(parsed.unit, language, parsed.amount)}` : ''}
                    </Text>
                    {parsed.name ? ` · ${parsed.name}` : ''}
                  </Text>
                </View>
              ),
            },
          ]
        : []),
  ];

  return (
    <View>
      <Presence
        items={[
          ...ingredients.map((item, index) => ({
            key: item.id,
            // The line Enter just finished, in its place, doesn't arrive; a row the focus leaving made does
            still: item.id === justTyped,
            // As wide as the row's hover pill. Without it only the text would fade, as the pill goes with the click
            leavingBox: item.id === editingId ? undefined : styles.rowBox,
            node: (
              <>
                {index > 0 ? <Divider tight /> : null}
                <View onLayout={item.id === editingId ? (event) => setLineHeight(event.nativeEvent.layout.height) : undefined}>
                  {item.id === editingId ? (
                    lineField
                  ) : (
                    <IngredientRow
                      amount={formatQuantity(item, language)}
                      name={item.name}
                      amountChanged={Boolean(changed?.has(item.id))}
                      label={t('form.editIngredient', { name: item.name })}
                      onPress={() => editRow(item)}
                      trailing={
                        <IconButton
                          icon={XIcon}
                          tone="muted"
                          label={t('form.removeIngredient', { name: item.name })}
                          onPress={() => onChange(ingredients.filter((other) => other.id !== item.id))}
                        />
                      }
                    />
                  )}
                  <Presence items={item.id === editingId ? underItems : []} />
                </View>
              </>
            ),
          })),
          // The space between the rows and what follows comes and goes with them
          ...(ingredients.length > 0 ? [{ key: 'after-rows', still: justTyped !== null, node: <View style={styles.space} /> }] : []),
        ]}
      />

      {/* A new line for each ingredient, which fades in under the row just made; the one before is gone at once */}
      <Presence
        swap
        items={
          open && !editingId
            ? [
                {
                  key: `line-${session}`,
                  openFrom,
                  node: (
                    <View style={styles.line} onLayout={(event) => setLineHeight(event.nativeEvent.layout.height)}>
                      {lineField}
                      <Presence items={underItems} />
                    </View>
                  ),
                },
              ]
            : []
        }
      />

      {/* Always there: what is typed above counts as written, and this adds it and opens the next line */}
      <View style={styles.add}>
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
  // With the space to the add button, so it opens and closes with the line
  line: { paddingBottom: spacing.s },
  // The space above what is under the line is part of it, so they open and close together
  hint: { paddingTop: labelGap },
  underLine: { paddingTop: spacing.s },
  space: { height: spacing.s },
  rowBox: { left: -Tappable.inset, right: -Tappable.inset },
  add: { flexDirection: 'row' },
  recognized: { fontFamily: fonts.bodySemiBold },
});
