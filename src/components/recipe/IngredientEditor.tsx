import * as Crypto from 'expo-crypto';
import { useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddButton, DragHandle, IconButton, Lifted, Presence, Text, TextField, useReorder, type TextFieldRef } from '@/components/ui';
import { Animated } from '@/components/ui/animated';
import { PlusIcon, XIcon } from '@/components/ui/icons';
import { afterClick, focusAtEnd, focusMovesToButton, hoverGroup, useHasTouch } from '@/components/ui/interaction';
import { useLanguage, type Language } from '@/i18n';
import { formatIngredientLine, parseIngredientLine } from '@/lib/ingredient';
import { groupTitleKeys, groupTitleOf, renameGroup, startsGroup } from '@/lib/ingredientGroups';
import { findUnitKey } from '@/lib/units';
import { controlHeight, labelGap, spacing } from '@/theme';
import type { Ingredient } from '@/types/recipe';

export type IngredientEditorHandle = {
  /** Takes in what is still being typed (a group's title) and returns the final list. Call before saving. */
  commitPending: () => Ingredient[];
  /** Puts the cursor in a new ingredient at the end, or in the empty one already there. */
  startAdding: () => void;
};

type Props = {
  ingredients: Ingredient[];
  onChange: (ingredients: Ingredient[]) => void;
  /** The language the units are written in: the recipe's, as its names are (`unitLanguageOf`). */
  unitLanguage: Language;
  /** Enter in an empty ingredient: the ingredients are done, move on. */
  onDone?: () => void;
  /** Ingredients the import filled in (or whose amount it did), by id: their fields get the mustard frame. */
  marked?: ReadonlySet<string>;
  ref?: Ref<IngredientEditorHandle>;
};

/** Units in this recipe that are not in the table of known units: the ones the user made up. */
function ownUnitsOf(list: Ingredient[]): string[] {
  return [...new Set(list.map((item) => item.unit).filter((unit) => unit && !findUnitKey(unit)))];
}

// A group's title field has this key: the prefix and the id of the group's first ingredient
const groupPrefix = 'group:';
// The rows of group titles in the list and while dragging, by the group's lasting key (`groupTitleKeys`)
const titlePrefix = 'title:';

const emptyIngredient = (group?: string): Ingredient => ({ id: Crypto.randomUUID(), amount: null, unit: '', name: '', ...(group ? { group } : {}) });

/**
 * The ingredients of a recipe, each a text field typed as one line ("2 tbsp olive oil", the amount and unit are
 * recognized as it is typed) with its remove button at the end, like the steps. Enter adds the next ingredient right
 * under it; Enter in an empty one means the list is done. Groups ("Für den Teig") have a field of their own for their
 * title, with a button to add to the group and one to remove it; "Add group" starts one at the end, and so does Enter
 * in a line ending in a colon ("Für die Glasur:").
 */
export function IngredientEditor({ ingredients, onChange, unitLanguage, onDone, marked, ref }: Props) {
  const { t, language } = useLanguage();
  const hasTouch = useHasTouch();
  // What the fields being typed in hold, by key; the others show the ingredient as it is understood
  const [drafts, setDraftsState] = useState<Record<string, string>>({});
  const draftsRef = useRef(drafts);
  const [focused, setFocused] = useState<string | null>(null);

  // A group's title is one row for as long as the group lasts, also when its first ingredient changes (one dragged out
  // of its top or in there): its key is kept, so it stays put instead of one title going as another comes
  // Worked out again while rendering whenever the list changes, from the keys before, so they never lag a frame behind
  const [titleState, setTitleState] = useState(() => ({ for: ingredients, ...groupTitleKeys(ingredients, new Map()) }));
  let titles = titleState;
  if (titleState.for !== ingredients) {
    titles = { for: ingredients, ...groupTitleKeys(ingredients, titleState.byIngredient) };
    setTitleState(titles);
  }
  const titleRow = (firstId: string) => `${titlePrefix}${titles.keys.get(firstId) ?? `title-${firstId}`}`;
  const isTitle = (key: string) => key.startsWith(titlePrefix);
  const firstOf = new Map([...titles.keys.keys()].map((firstId) => [titleRow(firstId), firstId]));

  // Dragging: every ingredient and every group title is a row; a group's title moves with its ingredients
  const rowKeys = ingredients.flatMap((item, index) => [...(startsGroup(ingredients, index) && item.group ? [titleRow(item.id)] : []), item.id]);
  const reorder = useReorder({
    keys: rowKeys,
    blockOf: (key) => {
      if (!isTitle(key)) return [key];
      const list = latest.current;
      const start = list.findIndex((item) => item.id === firstOf.get(key));
      let end = start + 1;
      while (end < list.length && list[end].group === list[start].group) end += 1;
      return [key, ...list.slice(start, end).map((item) => item.id)];
    },
    // A group can only land before another group's title, or at the end: never inside one, or above ingredients without a group
    canDropAt: (block, others, insert) => !isTitle(block[0]) || insert === others.length || isTitle(others[insert]),
    onMove: (block, insert) => {
      const list = latest.current;
      const byId = new Map(list.map((item) => [item.id, item]));
      const groupOf = (key: string) => byId.get(isTitle(key) ? firstOf.get(key) ?? '' : key)?.group;
      const others = rowKeys.filter((key) => !block.includes(key));
      const rows = [...others.slice(0, insert), ...block, ...others.slice(insert)];
      let next = rows.filter((key) => !isTitle(key)).map((key) => byId.get(key)!);
      if (!isTitle(block[0])) {
        // One ingredient joins the group of the row above it, or has none at the very top
        const at = rows.indexOf(block[0]);
        const group = at > 0 ? groupOf(rows[at - 1]) : undefined;
        next = next.map((item) => {
          if (item.id !== block[0]) return item;
          const { group: _old, ...rest } = item;
          return group ? { ...rest, group } : rest;
        });
      }
      onChange(next);
    },
  });
  const handleFor = (key: string, name: string) =>
    rowKeys.length > 1 ? (
      <DragHandle
        handle={reorder.handle(key)}
        label={t('form.moveItem', { name })}
        moveUpLabel={t('form.moveUp')}
        moveDownLabel={t('form.moveDown')}
      />
    ) : null;
  // A group started with "Add group", whose title is being typed: it has no ingredients yet
  const [pendingGroup, setPendingGroupState] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  const latest = useRef(ingredients);
  useLayoutEffect(() => {
    latest.current = ingredients;
  });
  const inputs = useRef(new Map<string, TextFieldRef>());
  // A field to put the cursor in once it is there, at the end of its text
  const [focusRequest, setFocusRequest] = useState<{ key: string; at: number; serial: number } | null>(null);
  const serial = useRef(0);
  useLayoutEffect(() => {
    if (!focusRequest) return;
    const input = inputs.current.get(focusRequest.key);
    if (!input) return;
    // Only once: a later render must not take the cursor back
    focusAtEnd(input, focusRequest.at);
  }, [focusRequest]);

  function setDrafts(update: (current: Record<string, string>) => Record<string, string>) {
    draftsRef.current = update(draftsRef.current);
    setDraftsState(draftsRef.current);
  }

  function forget(key: string) {
    setDrafts(({ [key]: _gone, ...rest }) => rest);
  }

  function setPendingGroup(key: string | null) {
    pendingRef.current = key;
    setPendingGroupState(key);
  }

  function focusSoon(key: string) {
    serial.current += 1;
    setFocusRequest({ key, at: (draftsRef.current[key] ?? textOf(key)).length, serial: serial.current });
  }

  /** What a field shows when nothing is being typed in it. */
  function textIn(list: Ingredient[], key: string): string {
    if (key.startsWith(groupPrefix)) return list.find((item) => item.id === key.slice(groupPrefix.length))?.group ?? '';
    const item = list.find((other) => other.id === key);
    return item ? formatIngredientLine(item, language, unitLanguage) : '';
  }

  const textOf = (key: string) => textIn(latest.current, key);
  const valueOf = (key: string) => drafts[key] ?? textIn(ingredients, key);

  // Ingredients

  function changeText(id: string, typed: string) {
    // An ingredient is one line that wraps in its field; a line break (Shift+Enter, a paste) becomes a space
    const text = typed.replace(/\s*\n\s*/g, ' ');
    setDrafts((current) => ({ ...current, [id]: text }));
    const list = latest.current;
    const parts = parseIngredientLine(text, ownUnitsOf(list.filter((item) => item.id !== id)));
    onChange(list.map((item) => (item.id === id ? { ...item, ...parts } : item)));
  }

  /** Puts a new, empty ingredient after `index` (or at the end), in `group`, unless an empty one is already there. */
  function addAfter(index: number, group: string | undefined) {
    const list = latest.current;
    const next = list[index + 1];
    if (next && !next.name.trim() && next.amount === null) return focusSoon(next.id);
    const item = emptyIngredient(group);
    setDrafts((current) => ({ ...current, [item.id]: '' }));
    onChange([...list.slice(0, index + 1), item, ...list.slice(index + 1)]);
    focusSoon(item.id);
  }

  /**
   * Turns an ingredient typed as a title ("Für die Glasur:") into a group: from it on, the ingredients of its group are
   * in the new one, and the ingredient is empty again, under the title, for the group's first ingredient.
   */
  function startGroupAt(id: string, title: string) {
    const list = latest.current;
    const start = list.findIndex((item) => item.id === id);
    if (start < 0) return;
    const old = list[start].group;
    let end = start;
    while (end < list.length && list[end].group === old) end += 1;
    setDrafts((current) => ({ ...current, [id]: '' }));
    onChange(
      list.map((item, index) => {
        if (index < start || index >= end) return item;
        return index === start ? { id, amount: null, unit: '', name: '', group: title } : { ...item, group: title };
      }),
    );
  }

  function enter(id: string) {
    const text = draftsRef.current[id] ?? textOf(id);
    // Enter in an empty ingredient says the list is done; leaving takes the empty one away
    if (!text.trim()) return onDone?.();
    const title = groupTitleOf(text);
    if (title) return startGroupAt(id, title);
    const index = latest.current.findIndex((item) => item.id === id);
    addAfter(index, latest.current[index]?.group);
  }

  function remove(id: string) {
    onChange(latest.current.filter((item) => item.id !== id));
    forget(id);
  }

  /** Backspace in an empty ingredient: it goes, and the cursor moves to the end of the one before. Says whether it did. */
  function backspace(id: string): boolean {
    const list = latest.current;
    const index = list.findIndex((item) => item.id === id);
    const previous = list[index - 1];
    if (!previous || (draftsRef.current[id] ?? textOf(id))) return false;
    remove(id);
    focusSoon(previous.id);
    return true;
  }

  function leave(id: string, event: unknown) {
    const finish = () => {
      setFocused((current) => (current === id ? null : current));
      const text = draftsRef.current[id];
      if (text === undefined) return;
      // An empty ingredient goes when it is left, a title becomes its group, and the rest is shown as understood
      if (!text.trim()) remove(id);
      else {
        const title = groupTitleOf(text);
        if (title) startGroupAt(id, title);
        forget(id);
      }
    };
    // On the way to a button the page must not move before the click arrives
    if (focusMovesToButton(event)) afterClick(event, finish);
    else finish();
  }

  // Groups

  /** Takes in a group's title: renames the group, removes it when cleared, or starts the one waiting with "Add group". */
  function commitGroup(key: string, then?: 'focus') {
    const text = draftsRef.current[key];
    forget(key);
    const id = key.slice(groupPrefix.length);
    const title = text === undefined ? undefined : groupTitleOf(text.trim()) ?? (text.trim() || null);
    if (pendingRef.current === id) {
      setPendingGroup(null);
      if (!title) return;
      // Its first ingredient takes the title field's id, so the title stays where it is
      setDrafts((current) => ({ ...current, [id]: '' }));
      onChange([...latest.current, { id, amount: null, unit: '', name: '', group: title }]);
      if (then) focusSoon(id);
      return;
    }
    if (title !== undefined) onChange(renameGroup(latest.current, id, title));
    if (then) focusSoon(id);
  }

  /** "+" on a group's title: a new ingredient at the end of the group. */
  function addToGroup(firstId: string) {
    const list = latest.current;
    let index = list.findIndex((item) => item.id === firstId);
    const group = list[index]?.group;
    while (index + 1 < list.length && list[index + 1].group === group) index += 1;
    addAfter(index, group);
  }

  function focusGroup(key: string) {
    setFocused(key);
    setDrafts((current) => ({ ...current, [key]: current[key] ?? textOf(key) }));
  }

  function leaveGroup(key: string, event: unknown) {
    const finish = () => {
      setFocused((current) => (current === key ? null : current));
      if (draftsRef.current[key] !== undefined) commitGroup(key);
    };
    if (focusMovesToButton(event)) afterClick(event, finish);
    else finish();
  }

  function removeGroup(firstId: string, pending: boolean) {
    forget(`${groupPrefix}${firstId}`);
    if (pending) setPendingGroup(null);
    else onChange(renameGroup(latest.current, firstId, null));
  }

  function addGroup() {
    if (pendingRef.current) return focusSoon(`${groupPrefix}${pendingRef.current}`);
    const id = Crypto.randomUUID();
    setPendingGroup(id);
    setDrafts((current) => ({ ...current, [`${groupPrefix}${id}`]: '' }));
    focusSoon(`${groupPrefix}${id}`);
  }

  function startAdding() {
    const list = latest.current;
    addAfter(list.length - 1, list[list.length - 1]?.group);
  }

  useImperativeHandle(ref, () => ({
    commitPending: () => {
      // A title typed but not yet taken in becomes its group, as leaving the field would make it
      const id = focused;
      const text = id ? draftsRef.current[id] : undefined;
      if (id && !id.startsWith(groupPrefix) && text) {
        const title = groupTitleOf(text);
        if (title) {
          startGroupAt(id, title);
          return latest.current.map((item) => (item.id === id ? { id, amount: null, unit: '', name: '', group: title } : item));
        }
      }
      return latest.current;
    },
    startAdding,
  }));

  /** What shows under the field with the cursor: what Enter does, with a keyboard. */
  function underField(key: string) {
    // A held row shows its field alone, so its shadow hugs the field
    if (focused !== key || reorder.dragging) return [];
    const text = drafts[key] ?? '';
    if (key.startsWith(groupPrefix)) {
      return [{ key: 'hint', node: <View style={styles.hint}><Text variant="hint">{t('form.groupTitleHint')}</Text></View> }];
    }
    // About a keyboard, so nothing on touch
    if (hasTouch) return [];
    const hintKey = !text.trim() ? 'form.ingredientsEnterDone' : groupTitleOf(text) ? 'form.groupEnterStarts' : 'form.ingredientEnterAdds';
    return [{ key: `hint-${hintKey}`, node: <View style={styles.hint}><Text variant="hint">{t(hintKey, { key: t('form.keyEnter') })}</Text></View> }];
  }

  return (
    <View>
      <Presence
        items={[
          ...ingredients.flatMap((item, index) => [
            ...(startsGroup(ingredients, index) && item.group
              ? [
              {
                key: titleRow(item.id),
                raised: reorder.raised(titleRow(item.id)),
                node: (
                  <Animated.View {...reorder.row(titleRow(item.id))}>
                  <GroupTitleField
                    lifted={reorder.lifted(titleRow(item.id))}
                    handle={handleFor(titleRow(item.id), item.group ?? '')}
                    inputRef={(node) => {
                      if (node) inputs.current.set(`${groupPrefix}${item.id}`, node);
                      else inputs.current.delete(`${groupPrefix}${item.id}`);
                    }}
                    first={index === 0}
                    pending={false}
                    value={valueOf(`${groupPrefix}${item.id}`)}
                    under={underField(`${groupPrefix}${item.id}`)}
                    onChangeText={(text) => setDrafts((current) => ({ ...current, [`${groupPrefix}${item.id}`]: text }))}
                    onEnter={() => commitGroup(`${groupPrefix}${item.id}`, 'focus')}
                    onFocus={() => focusGroup(`${groupPrefix}${item.id}`)}
                    onBlur={(event) => leaveGroup(`${groupPrefix}${item.id}`, event)}
                    onAdd={() => addToGroup(item.id)}
                    onRemove={() => removeGroup(item.id, false)}
                  />
                  </Animated.View>
                ),
              },
              ]
              : []),
            {
              key: item.id,
              raised: reorder.raised(item.id),
              node: (
                <Animated.View {...reorder.row(item.id)}>
                <View style={styles.item} {...hoverGroup.row('field')}>
                  <Lifted on={reorder.lifted(item.id)}>
                  <TextField
                    ref={(node) => {
                      if (node) inputs.current.set(item.id, node);
                      else inputs.current.delete(item.id);
                    }}
                    accessibilityLabel={t('form.ingredientLine')}
                    marked={marked?.has(item.id)}
                    value={valueOf(item.id)}
                    onChangeText={(text) => changeText(item.id, text)}
                    placeholder={t('form.ingredientPlaceholder')}
                    // Multiline so a long line wraps instead of scrolling sideways; Enter still adds the next one
                    multiline
                    returnKeyType="next"
                    onEnter={() => enter(item.id)}
                    onFocus={() => {
                      setFocused(item.id);
                      setDrafts((current) => ({ ...current, [item.id]: current[item.id] ?? textOf(item.id) }));
                    }}
                    onBlur={(event) => leave(item.id, event)}
                    onKeyPress={(event) => {
                      // A held-down key stops at the empty ingredient instead of running on through the ones before
                      const { repeat } = event.nativeEvent as { repeat?: boolean };
                      if (event.nativeEvent.key !== 'Backspace' || repeat) return;
                      // On the web the key would otherwise also delete the last character of the one it moves to
                      if (backspace(item.id)) event.preventDefault();
                    }}
                    trailing={
                      <View {...hoverGroup.reveal} style={styles.actions}>
                        <IconButton
                          size="small"
                          icon={XIcon}
                          tone="muted"
                          label={t('form.removeIngredient', { name: item.name.trim() || t('form.ingredientLine') })}
                          onPress={() => remove(item.id)}
                        />
                        {handleFor(item.id, item.name.trim() || t('form.ingredientLine'))}
                      </View>
                    }
                  />
                  </Lifted>
                  <Presence items={underField(item.id)} />
                </View>
                </Animated.View>
              ),
            },
          ]),
          // A group started with "Add group", waiting for its title
          ...(pendingGroup
            ? [
              {
                // The key its title keeps once the group has its first ingredient (which takes this id)
                key: titleRow(pendingGroup),
                node: (
                  <GroupTitleField
                    inputRef={(node) => {
                      if (node) inputs.current.set(`${groupPrefix}${pendingGroup}`, node);
                      else inputs.current.delete(`${groupPrefix}${pendingGroup}`);
                    }}
                    first={ingredients.length === 0}
                    pending={true}
                    value={valueOf(`${groupPrefix}${pendingGroup}`)}
                    under={underField(`${groupPrefix}${pendingGroup}`)}
                    onChangeText={(text) => setDrafts((current) => ({ ...current, [`${groupPrefix}${pendingGroup}`]: text }))}
                    onEnter={() => commitGroup(`${groupPrefix}${pendingGroup}`, 'focus')}
                    onFocus={() => focusGroup(`${groupPrefix}${pendingGroup}`)}
                    onBlur={(event) => leaveGroup(`${groupPrefix}${pendingGroup}`, event)}
                    onAdd={() => addToGroup(pendingGroup)}
                    onRemove={() => removeGroup(pendingGroup, true)}
                  />
                ),
              },
              ]
            : []),
        ]}
      />

      <View style={styles.adds}>
        <AddButton label={t('form.addIngredient')} onPress={startAdding} />
        <AddButton label={t('form.addGroup')} onPress={addGroup} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The space under each field belongs to it, so it opens and closes with it
  item: { paddingBottom: spacing.s },
  // A group's title stands apart from the ingredients before it
  groupApart: { paddingTop: spacing.m },
  hint: { paddingTop: labelGap },
  actions: { flexDirection: 'row', gap: spacing.xs },
  // Both buttons are flush, so a wrapped one is on the same edge as the first; the column gap makes up for the pull left
  adds: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s + (controlHeight - 28) / 2 },
});

type GroupTitleFieldProps = {
  /** The handle that drags the group, once there is more than one row. */
  handle?: ReactNode;
  /** Held by its handle (`useReorder`'s `lifted`). */
  lifted?: boolean;
  inputRef: (node: TextFieldRef | null) => void;
  /** The first thing in the list: no room above it. */
  first: boolean;
  /** Started with "Add group" and still without ingredients: nothing to add to yet. */
  pending: boolean;
  value: string;
  /** What shows under the field (its hint). */
  under: { key: string; node: ReactNode }[];
  onChangeText: (text: string) => void;
  onEnter: () => void;
  onFocus: () => void;
  onBlur: (event: unknown) => void;
  onAdd: () => void;
  onRemove: () => void;
};

/** The field of a group's title among the ingredients, in the semibold face, with its add and remove buttons. */
function GroupTitleField({ handle, lifted = false, inputRef, first, pending, value, under, onChangeText, onEnter, onFocus, onBlur, onAdd, onRemove }: GroupTitleFieldProps) {
  const { t } = useLanguage();
  const title = value.trim() || t('form.groupTitle');
  return (
    <View style={[styles.item, first ? null : styles.groupApart]} {...hoverGroup.row('field')}>
      <Lifted on={lifted}>
      <TextField
        ref={inputRef}
        strong
        accessibilityLabel={t('form.groupTitle')}
        value={value}
        onChangeText={onChangeText}
        placeholder={t('form.groupPlaceholder')}
        returnKeyType="next"
        onEnter={onEnter}
        onFocus={onFocus}
        onBlur={onBlur}
        trailing={
          <View {...hoverGroup.reveal} style={styles.actions}>
            {pending ? null : <IconButton size="small" icon={PlusIcon} tone="muted" label={t('form.addToGroup', { name: title })} onPress={onAdd} />}
            <IconButton size="small" icon={XIcon} tone="muted" label={t('form.removeGroup', { name: title })} onPress={onRemove} />
            {handle}
          </View>
        }
      />
      </Lifted>
      <Presence items={under} />
    </View>
  );
}
