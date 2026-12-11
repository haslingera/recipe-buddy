import { Stack, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';

import {
  Appear,
  CheckRow,
  ChipDock,
  Divider,
  FoldLine,
  HeaderActions,
  IconButton,
  ListLine,
  type ListLineRef,
  Menu,
  PageHeader,
  Presence,
  roomCurve,
  roomTime,
  rowButtonGap,
  Screen,
  SwipeAway,
  Toast,
  toastRoom,
  useCompact,
  useKeyboardKind,
  useKeyboardShown,
  useReduceMotion,
} from '@/components/ui';
import { CheckIcon, ClockIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { hoverGroup, useHasTouch } from '@/components/ui/interaction';
import { useToggleValue } from '@/components/ui/useToggleValue';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { confirmDestructive } from '@/lib/confirm';
import { boughtBeforeFor, lineSuggestions, withSuggestion, type GroceryRow, type LineSuggestions, type WrittenLine } from '@/lib/groceries';
import { dictionaryIn } from '@/lib/groceryDictionary';
import { formatIngredientLine, groceryQuantity, parseIngredientLine } from '@/lib/ingredient';
import { shownIngredientName } from '@/lib/ingredientName';
import { useBoughtBefore, useGroceries } from '@/lib/useGroceries';
import { useStayAwake } from '@/lib/useStayAwake';
import { motion, spacing } from '@/theme';
import { Animated } from '@/components/ui/animated';

/**
 * The grocery list, written like a note on the fridge: the rows still to buy, then an empty line that is always there
 * to write the next thing in, then what was ticked off, folded into one line under a hairline. Tapping a row crosses it
 * off; it stays where it is until the list is left, so a mis-tap is fixed on the spot. Holding a row (with a mouse, its
 * pencil) changes it in place. Swiping a row to the left (with a mouse, its cross) removes it, with Undo. While a line is
 * written, suggestions ride on the on-screen keyboard as chips, or, with a real keyboard, show in a card under the line
 * (Return adds what was typed, Tab the suggestion). The screen stays on while it is open.
 */
export default function GroceriesScreen() {
  const compact = useCompact();
  const hasTouch = useHasTouch();
  const keyboard = useKeyboardKind();
  const keyboardUp = useKeyboardShown();
  // The empty line takes the focus on open only where there's a mouse and no touch screen: on a phone
  // a caret without a keyboard (and the tab bar stepping aside for it) would be in the way
  const { t, language } = useLanguage();
  // Rows ticked during this visit stay where they were, crossed out, until the list is left
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const [tickedOpen, setTickedOpen] = useState(() => atlasScene('tickedOpen'));
  // The rows there as the person opens what was ticked off: they come in one after the other (a row that comes later
  // opens its own room instead)
  const [unfolded, setUnfolded] = useState<readonly string[]>([]);
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setKept(new Set());
        setTickedOpen(false);
      };
    }, []),
  );
  // Kept on while shopping: only while this page is the one in front
  useStayAwake(focused);

  const { items, rows: listed, add, tick, edit, remove, restore } = useGroceries({ order: 'newestLast', keepInPlace: kept });
  // A row's key holds its name, so a changed line would come back as a different row: the old one fading out and a new
  // one in. A changed row keeps the key it had for the rest of the visit, so it stays the same row (unless the change
  // made it part of a row that was there already, which keeps its own)
  const [renamed, setRenamed] = useState<readonly { id: string; key: string; others: ReadonlySet<string> }[]>([]);
  useFocusEffect(useCallback(() => () => setRenamed([]), []));
  const rows = useMemo(() => {
    if (!listed || !renamed.length) return listed;
    // Never a key another row has now (one added later under the old name)
    const now = new Set([...listed.open, ...listed.ticked].map((row) => row.key));
    const section = (key: string) => key.split('|')[0];
    const keyOf = (row: GroceryRow) => {
      const kept = [...renamed]
        .reverse()
        .find(
          (entry) =>
            row.items.some((item) => item.id === entry.id) &&
            // Still in the part of the list it was changed in (ticked off and folded is another row)
            section(entry.key) === section(row.key) &&
            !entry.others.has(row.key) &&
            (entry.key === row.key || !now.has(entry.key)),
        );
      return kept ? { ...row, key: kept.key } : row;
    };
    return { ...listed, open: listed.open.map(keyOf), ticked: listed.ticked.map(keyOf) };
  }, [listed, renamed]);
  const history = useBoughtBefore();
  const dictionary = useMemo(() => dictionaryIn(language), [language]);

  // Which line is being written in: the empty one at the end ('new'), a row by its key, or none
  const [active, setActive] = useState<string | null>(null);
  // Which end the list grows from follows the kind of keyboard, but never while a line is written: the page would jump
  const [anchored, setAnchored] = useState(keyboard === 'screen');
  if (active === null && anchored !== (keyboard === 'screen')) setAnchored(keyboard === 'screen');
  // The same, for a line's blur: a line left because the writing moved on (Return, the arrows, Escape) isn't saved again
  const activeNow = useRef<string | null>(null);
  const activate = (next: string | null) => {
    activeNow.current = next;
    setActive(next);
  };
  // The atlas's scenes: a few letters typed, or a name that is on the list already
  const [line, setLine] = useState(() => (atlasScene('typing') ? (language === 'de' ? 'hafer' : 'oa') : atlasScene('onList') ? (language === 'de' ? 'Mil' : 'mil') : ''));
  // A line just added, still shown until its row is there (see `addLine`); what it says isn't being written any more
  const [handedOver, setHandedOver] = useState<{ text: string; items: number; rows: number; quick: boolean } | null>(null);
  const writing = handedOver ? '' : line;
  const [change, setChange] = useState('');
  // How tall the chips on the keyboard are, for the page to keep that room at its end
  const [chipHeight, setChipHeight] = useState(0);
  const newLine = useRef<ListLineRef>(null);
  // The empty line takes the focus when it first appears, only where there's a mouse and no touch screen: on a phone a
  // caret without a keyboard (and the tab bar stepping aside for it) would be in the way
  const focusOnArrival = useRef<boolean | null>(null);
  const placeNewLine = useCallback((node: ListLineRef | null) => {
    newLine.current = node;
    if (!node || focusOnArrival.current === false || Platform.OS !== 'web' || atlasScene('editing')) return;
    focusOnArrival.current = false;
    const media = window.matchMedia?.bind(window);
    if (media?.('(pointer: fine)').matches && !media('(any-pointer: coarse)').matches) node.focus();
  }, []);
  const rowLine = useRef<ListLineRef>(null);

  // Removed, with Undo for a while
  const [removed, setRemoved] = useState<{ rows: GroceryRow[] } | null>(null);
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), motion.toast);
    return () => clearTimeout(timer);
  }, [removed]);

  const open = useMemo(() => rows?.open ?? [], [rows]);
  const editing = active && active !== 'new' ? ([...open, ...(rows?.ticked ?? [])].find((row) => row.key === active) ?? null) : null;
  // A row that went (synced away, removed elsewhere) can't be written in any more
  if (active && active !== 'new' && rows && !editing) setActive(null);

  // A row as the text it is written as ("500 g flour"), to change it in place
  // What the row shows, capital included, so changing a line starts from exactly that
  const rowText = (row: GroceryRow) =>
    formatIngredientLine({ amount: row.amount, unit: row.unit, name: shownIngredientName(row.name, row.amount !== null) }, language);
  // A name is saved as the list shows it: without an amount it starts with a capital, and keeps it for good
  const savedName = (name: string, amount: number | null) => shownIngredientName(name, amount !== null);
  const written = (text: string): WrittenLine => {
    const parts = parseIngredientLine(text);
    return { text, amount: parts.amount, name: parts.name };
  };
  const suggestions: LineSuggestions = useMemo(() => {
    const empty = { rows: [], tab: null, ghost: '' };
    if (!items || !active) return empty;
    // With a real keyboard only the first longer name shows, as the faint rest of the line that Tab takes; the chips on
    // an on-screen keyboard show them all
    if (active === 'new') return lineSuggestions(history, dictionary, written(writing), items);
    // A row being changed shows its completion as soon as the writing is in it; a crossed-off one shows none
    if (!editing || editing.ticked) return empty;
    return lineSuggestions(history, dictionary, written(change), items, { editing: editing.name });
  }, [items, active, history, dictionary, writing, change, editing]);

  const typeIn = (next: string) => {
    // Typing on before the added row is there: the line takes only what was typed after the added text
    if (handedOver && active === 'new') {
      setHandedOver(null);
      next = next.startsWith(handedOver.text) ? next.slice(handedOver.text.length) : next;
    }
    if (active === 'new') setLine(next);
    else setChange(next);
  };

  // The keyboard put away without leaving the line (Android's back): the writing ends, and the line is saved
  useEffect(() => {
    if (keyboard !== 'screen' || Platform.OS === 'web') return;
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => {
      newLine.current?.blur();
      rowLine.current?.blur();
    });
    return () => hide.remove();
  }, [keyboard]);

  // The rows there were before a line was added: the new row arrives where the line was, solid, and the line moves on
  const [writtenOver, setWrittenOver] = useState<ReadonlySet<string> | null>(null);
  const [lineMoves, setLineMoves] = useState(0);
  // When the last line was added, to tell a run of quick additions
  const lastAdded = useRef(0);
  // (`handedOver`, above:) a line just added keeps showing what was written until its row is on the list (saving
  // takes a frame or two), and only then empties and moves on, so the row takes its place without a frame where
  // neither is there
  const itemCount = items?.length ?? 0;
  if (handedOver && itemCount > handedOver.items) {
    setHandedOver(null);
    setLine('');
    // A new row: the line's room opens under it; added up onto a row already there: the line only empties. In a run
    // of quick additions the row arrives above the line instead (see `addLine`), which glides down and stays in sight
    if (open.length > handedOver.rows && !handedOver.quick) setLineMoves((count) => count + 1);
  }
  useEffect(() => {
    if (!handedOver) return;
    // Never kept longer than a moment, whatever saving does
    const timer = setTimeout(() => {
      setHandedOver(null);
      setLine('');
    }, motion.base);
    return () => clearTimeout(timer);
  }, [handedOver]);
  useEffect(() => {
    if (!writtenOver) return;
    const timer = setTimeout(() => setWrittenOver(null), motion.base * 2);
    return () => clearTimeout(timer);
  }, [writtenOver]);
  // ---- Changing the list ----

  const addLine = (text: string) => {
    const parts = parseIngredientLine(text);
    if (!parts.name) return;
    // One addition: the row takes the line's place and the line's room opens under it (mock A). Right after another
    // one (typing fast), the line is already where one types next: the row arrives above it, its room opening like any
    // row's, so the line glides down a row at a time and never goes out of sight or jumps
    const now = sinceStart();
    const quick = now - lastAdded.current < quickAdds;
    lastAdded.current = now;
    setWrittenOver(quick ? null : new Set(open.map((row) => row.key)));
    setHandedOver({ text, items: itemCount, rows: open.length, quick });
    setLine(text);
    add([{ name: savedName(parts.name, parts.amount), amount: parts.amount, unit: parts.unit, recipeId: null, recipeTitle: null }]);
  };
  const removeRows = (gone: GroceryRow[]) => {
    if (!gone.length) return;
    remove(gone);
    // Removed while Undo still shows: it brings back both
    setRemoved((current) => {
      const earlier = (current?.rows ?? []).filter((row) => !gone.some((next) => next.key === row.key));
      return { rows: [...earlier, ...gone] };
    });
  };
  const undo = () => {
    if (!removed) return;
    restore(removed.rows);
    setRemoved(null);
  };
  const toggle = (row: GroceryRow, checked: boolean) => {
    tick(row, checked);
    // Ticked here: it stays in its place; unticked from the folded ones: it goes back up into the list
    if (checked) setKept((current) => new Set([...current, ...row.items.map((item) => item.id)]));
  };

  // ---- Moving between lines ----

  const startEditing = (row: GroceryRow) => {
    activate(row.key);
    setChange(rowText(row));
  };
  // The line being changed is saved as it is: emptied, it is removed, without a toast (the person just cleared it)
  // Lines emptied and removed: they close empty, as they were left, rather than showing their old name on the way out
  const [cleared, setCleared] = useState<ReadonlySet<string>>(() => new Set());
  const clearAway = (row: GroceryRow) => {
    setCleared((current) => new Set([...current, row.key]));
    remove([row]);
  };
  // What a changed row says until its save comes back: shown at once, so leaving the line (Tab on to the add line,
  // Return, the arrows) never shows the old words for a moment. Dropped as soon as the list changes, the save with it
  const [saving, setSaving] = useState<{ items: typeof items; rows: ReadonlyMap<string, { name: string; amount: number | null; unit: string }> } | null>(null);
  if (saving && saving.items !== items) setSaving(null);
  const saveChange = (text = change) => {
    if (!editing) return;
    const parts = parseIngredientLine(text);
    if (!parts.name) clearAway(editing);
    else if (text.trim() !== rowText(editing)) {
      // The row keeps its first item (`editGroceries`), and with it its key on screen
      const id = editing.items[0].id;
      const others = new Set([...(listed?.open ?? []), ...(listed?.ticked ?? [])].filter((row) => !row.items.some((item) => item.id === id)).map((row) => row.key));
      setRenamed((current) => [...current, { id, key: editing.key, others }]);
      const name = savedName(parts.name, parts.amount);
      setSaving((current) => ({ items, rows: new Map(current?.items === items ? current.rows : []).set(editing.key, { name, amount: parts.amount, unit: parts.unit }) }));
      edit(editing, { name: savedName(parts.name, parts.amount), amount: parts.amount, unit: parts.unit });
    }
  };
  // The rows one can move through with the arrows: every row of the list, those crossed off in place too (a crossed-off
  // row is changed like any other and keeps its check)
  const writable = open;
  const goTo = (target: GroceryRow | 'new' | null) => {
    if (target === 'new') {
      activate('new');
      newLine.current?.focus();
    } else if (target) startEditing(target);
  };
  const step = (direction: 'up' | 'down') => {
    if (active === 'new') {
      // What was typed stays in the empty line for later
      if (direction === 'up') goTo(writable[writable.length - 1] ?? null);
      return;
    }
    if (!editing) return;
    const at = writable.findIndex((row) => row.key === editing.key);
    saveChange();
    // A ticked row being changed isn't among the lines to move through: the arrows just close it
    if (at < 0) {
      activate(null);
      return;
    }
    goTo(direction === 'up' ? (writable[at - 1] ?? null) : (writable[at + 1] ?? 'new'));
  };

  // ---- Suggestions ----

  const shown = suggestions.rows;
  const take = (index: number) => {
    const entry = shown[index];
    if (!entry) return;
    if (active === 'new') {
      if (entry.source === 'typed') return addLine(line);
      // On the list already: added once more all the same (a second line, or added up with an amount)
      addLine(withSuggestion(written(line), entry.name, language));
      return;
    }
    // Changing a line: the suggestion goes into it, and the line stays open to go on
    setChange(entry.source === 'typed' ? change : withSuggestion(written(change), entry.name, language));
  };
  const onReturn = () => {
    if (active === 'new') {
      // What was just added and is still shown while its row arrives counts as nothing written: Return again doesn't
      // add it twice
      if (!writing.trim()) {
        // Nothing written: the keyboard goes
        newLine.current?.blur();
        Keyboard.dismiss();
        return;
      }
      return addLine(writing);
    }
    // On the last line Return moves on to the empty line, saving this one. In the middle of the list it does nothing:
    // the caret stays where it is (↑ and ↓, a click elsewhere or Escape leave the line)
    const last = writable[writable.length - 1];
    if (editing && last && editing.key === last.key) {
      saveChange();
      goTo('new');
    }
  };
  const onTab = () => {
    if (suggestions.tab === null || !shown.length) return active !== 'new';
    // On the empty line Tab adds the name at once. Changing a row, the name goes into the line, which stays open; on
    // the last row it is saved so and the writing moves on to the empty line after it, as Return does there
    const entry = shown[suggestions.tab];
    const last = writable[writable.length - 1];
    if (editing && last && editing.key === last.key && entry) {
      saveChange(entry.source === 'typed' ? change : withSuggestion(written(change), entry.name, language));
      goTo('new');
      return true;
    }
    take(suggestions.tab);
    return true;
  };
  const onFill = () => {
    const tab = suggestions.tab === null ? null : shown[suggestions.tab];
    if (!tab || tab.source === 'typed') return;
    const filled = withSuggestion(written(active === 'new' ? line : change), tab.name, language);
    if (active === 'new') setLine(filled);
    else setChange(filled);
  };
  const onArrow = (direction: 'up' | 'down') => {
    step(direction);
    return true;
  };
  const onBackspaceEmpty = () => {
    if (active === 'new') {
      goTo(writable[writable.length - 1] ?? null);
      return;
    }
    if (!editing) return;
    // An emptied line goes, without a toast, and the caret moves to the end of the line above
    const at = writable.findIndex((row) => row.key === editing.key);
    clearAway(editing);
    goTo(writable[at - 1] ?? 'new');
  };

  // The chips on the keyboard: while the empty line has nothing in it, what was bought before
  const chipEntries = useMemo(() => {
    if (keyboard !== 'screen' || !active || !items) return [];
    if (active === 'new' && !writing.trim())
      return boughtBeforeFor(history, '', items).map((entry) => ({ name: entry.name, source: 'history' as const, onList: false, typed: false }));
    return shown.map((entry) => ({ name: entry.name, source: entry.source, onList: entry.onList, typed: entry.source === 'typed' }));
  }, [keyboard, active, items, writing, history, shown]);
  const onChip = (key: string) => {
    const index = Number(key);
    const entry = chipEntries[index];
    if (!entry) return;
    if (active === 'new' && !line.trim()) return addLine(entry.name);
    // On the list already: added once more, like any other (its check only says it is there)
    take(index);
  };

  // ---- What is shown ----

  // The atlas's scenes that need the list: the second row crossed off in place, the second row removed with Undo
  const [scenes, setScenes] = useState(() => ({ crossedOff: atlasScene('crossedOff'), undo: atlasScene('undo') }));
  if ((scenes.crossedOff || scenes.undo) && writable[1]) {
    setScenes({ crossedOff: false, undo: false });
    if (scenes.crossedOff) toggle(writable[1], true);
    if (scenes.undo) removeRows([writable[1]]);
  }
  const swipeScene = atlasScene('swipeReady') ? 'ready' : atlasScene('swipe') ? 'held' : undefined;

  // The atlas's editing scene: the first row being changed, once there is a list
  const [shownEditing, setShownEditing] = useState(() => atlasScene('editing'));
  if (shownEditing && writable[0]) {
    setShownEditing(false);
    // Only for the picture: set without the blur bookkeeping, which can't be touched while drawing
    setActive(writable[0].key);
    setChange(`${rowText(writable[0]).slice(0, -2)}`);
  }

  // What a row does, for the rows to call by their key: one function that never changes, so a row only renders again
  // when what it shows changes (not on every tick, fold or keyboard of the screen). The row is looked up when it is
  // pressed, so it is never one from an earlier render
  const latest = useRef({ rows: [] as GroceryRow[], toggle, startEditing, removeRows });
  useLayoutEffect(() => {
    latest.current = { rows: [...open, ...(rows?.ticked ?? [])], toggle, startEditing, removeRows };
  });
  const act = useCallback((what: RowAction, key: string) => {
    const now = latest.current;
    const entry = now.rows.find((row) => row.key === key);
    if (!entry) return;
    if (what === 'tick' || what === 'untick') now.toggle(entry, what === 'tick');
    else if (what === 'edit') now.startEditing(entry);
    else now.removeRows([entry]);
  }, []);

  const row = (entry: GroceryRow) => {
    if (editing?.key === entry.key)
      return {
        key: entry.key,
        raised: true,
        node: (
          <View style={styles.writing}>
            <ListLine
              ref={rowLine}
              mark={entry.ticked ? 'ticked' : 'open'}
              autoFocus
              value={change}
              onChangeText={typeIn}
              // A line being changed and emptied says nothing: it isn't a new line, and leaving it removes it
              placeholder=""
              label={t('groceries.edit', { name: entry.name })}
              ghost={keyboard === 'physical' ? suggestions.ghost || undefined : undefined}
              tabLabel={t('groceries.keyTab')}
              onReturn={onReturn}
              onTab={onTab}
              onFill={onFill}
              onArrow={onArrow}
              onBackspaceEmpty={onBackspaceEmpty}
              // Escape leaves the line as it was
              onEscape={() => {
                activate(null);
                rowLine.current?.blur();
              }}
              onBlur={() => {
                // Leaving the line saves it, unless the writing already moved on (a press in its card keeps the focus)
                if (activeNow.current !== entry.key) return;
                saveChange();
                activate(null);
              }}
            />
          </View>
        ),
      };
    const shownAs = saving?.rows.get(entry.key) ?? entry;
    const amount = groceryQuantity(shownAs, language);
    return {
      key: entry.key,
      still: writtenOver !== null && !writtenOver.has(entry.key),
      node: (
        <GroceryRowView
          rowKey={entry.key}
          value={cleared.has(entry.key) ? undefined : amount || undefined}
          label={cleared.has(entry.key) ? '' : shownIngredientName(shownAs.name, Boolean(amount))}
          name={entry.name}
          checked={entry.ticked}
          preview={swipeScene && writable[1]?.key === entry.key ? swipeScene : undefined}
          hasTouch={hasTouch}
          act={act}
        />
      ),
    };
  };

  if (!rows) return null;
  const any = open.length + rows.ticked.length > 0;
  // Writing on a phone: a line is being written and its keyboard is up (put away with Android's back, the line keeps
  // its focus while the page goes back to reading: the tab bar returns, the chips go)
  const writingOnScreen = keyboard === 'screen' && active !== null && keyboardUp;

  const menu = (
    <Menu
      label={t('detail.more')}
      closeLabel={t('common.close')}
      actions={[
        {
          label: t('groceries.removeAll'),
          icon: TrashIcon,
          destructive: true,
          onPress: async () => {
            const sure = await confirmDestructive({
              title: t('groceries.removeAllTitle'),
              message: t('groceries.removeAllText'),
              actionLabel: t('groceries.removeAll'),
              cancelLabel: t('common.cancel'),
            });
            if (sure) removeRows([...open, ...rows.ticked]);
          },
        },
      ]}
    />
  );

  const emptyLine = (
    // Over what follows only while it is written in: a row's card above must float over it
    <LineRoom moves={lineMoves} style={active === 'new' ? styles.writing : null}>
      <ListLine
        ref={placeNewLine}
        // With a real keyboard the list is ready to write in as it opens; on a phone it waits for a tap
        autoFocus={atlasScene('typing') || atlasScene('onList')}
        value={line}
        onChangeText={typeIn}
        placeholder={any ? t('groceries.addLine') : t('groceries.emptyLine')}
        ghost={keyboard === 'physical' && active === 'new' ? suggestions.ghost || undefined : undefined}
        tabLabel={t('groceries.keyTab')}
        onFocus={() => {
          if (activeNow.current !== 'new') activate('new');
        }}
        onBlur={() => {
          if (activeNow.current === 'new') activate(null);
        }}
        onReturn={onReturn}
        onTab={onTab}
        onFill={onFill}
        onArrow={onArrow}
        onBackspaceEmpty={onBackspaceEmpty}
        onEscape={() => {
          activate(null);
          newLine.current?.blur();
        }}
      />
    </LineRoom>
  );

  const removedTitle = removed
    ? removed.rows.length === 1
      ? t('groceries.removedOne', { name: shownIngredientName(removed.rows[0].name, false) })
      : t('groceries.removed', { count: removed.rows.length })
    : '';
  const undoAction = { label: t('groceries.undo'), onPress: undo };

  const list = (
    <>
      <Presence items={open.map(row)} />
      {emptyLine}
      <Presence
        items={
          rows.ticked.length
            ? [
                {
                  key: 'fold',
                  node: (
                    <View style={styles.fold}>
                      <Divider tight />
                      <FoldLine
                        label={t('groceries.tickedOff', { count: rows.ticked.length })}
                        open={tickedOpen}
                        onToggle={() => {
                          setUnfolded(tickedOpen ? [] : rows.ticked.map((entry) => entry.key));
                          setTickedOpen(!tickedOpen);
                        }}
                        action={{ label: t('groceries.clearTicked'), onPress: () => removeRows(rows.ticked) }}
                      />
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      {/* What was ticked off opens and closes as one piece, like a drawer: one edge closes over it from below, rather than
          every row closing its own room at once (each mark cut through at the same moment). Inside, a row that comes
          or goes while it is open (unticked, sent back up) opens and closes on its own */}
      <Presence
        quick
        items={
          tickedOpen && rows.ticked.length
            ? [
                {
                  key: 'ticked',
                  node: (
                    <View>
                      <Presence
                        items={rows.ticked.map((entry) => {
                          const item = row(entry);
                          const at = unfolded.indexOf(entry.key);
                          // One after the other from the top, each dropping into place from the line above
                          return at < 0 ? item : { ...item, node: <Appear delay={at * unfoldStep} distance={-4} duration={motion.fast}>{item.node}</Appear> };
                        })}
                      />
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      {compact || anchored ? <ToastRoom shown={removed !== null && !writingOnScreen} /> : null}
    </>
  );

  return (
    <>
      <Screen
        anchor={anchored ? 'end' : undefined}
        // The page follows its end when something is added, or the room under it changes
        endKey={`${(items ?? []).length}|${writingOnScreen ? chipHeight : 0}|${tickedOpen}`}
        liftWithKeyboard={anchored}
        docked={writingOnScreen ? chipHeight : 0}
        floating="bar"
      >
        <Stack.Screen
          options={{
            // Beside the title where it is in the content; in the navigation bar on a phone
            headerRight: any && compact ? () => <HeaderActions>{menu}</HeaderActions> : undefined,
          }}
        />
        <PageHeader title={t('groceries.title')} trailing={any ? menu : undefined} />
        {/* On a phone the list grows from the bottom, where the thumb is: the empty line right above the tab bar. The
            list keeps its place in the tree either way, so a line being written keeps the focus if that changes */}
        {anchored ? <View style={styles.grow} /> : null}
        {/* One block of the page: its rows keep to each other, without the page's gap between blocks */}
        <View>{list}</View>
      </Screen>
      {writingOnScreen ? (
        <ChipDock
          options={chipEntries.map((entry, index) => ({
            key: String(index),
            label: entry.typed ? entry.name : shownIngredientName(entry.name, false),
            icon: entry.onList ? CheckIcon : entry.source === 'history' ? ClockIcon : PlusIcon,
          }))}
          onSelect={onChip}
          onHeight={setChipHeight}
          // With the keyboard up the tab bar is away: Undo rises above the chips
          above={<Toast visible={removed !== null} inBar="row" title={removedTitle} action={undoAction} />}
        />
      ) : (
        <Toast visible={removed !== null} floating="bar" title={removedTitle} action={undoAction} />
      )}
    </>
  );
}

// How long after the row above each ticked row comes in, as they unfold
const unfoldStep = 25;


// Additions closer than this are a run, typed one after the other: while the line's room would still be opening
const quickAdds = 2 * roomTime;
/** Milliseconds, for telling how close two additions were (only called from a key or a tap, never while drawing). */
const sinceStart = () => Date.now();

/**
 * The empty line's place: each time a line is added (`moves` counts up), the written line has just become the row above
 * it, and the empty line's room opens under that row instead of the line jumping down. Its content is clipped while the
 * room opens, so nothing overlaps what is below.
 */
type RowAction = 'tick' | 'untick' | 'edit' | 'remove';

type GroceryRowViewProps = {
  rowKey: string;
  value: string | undefined;
  label: string;
  name: string;
  checked: boolean;
  preview: 'ready' | 'held' | undefined;
  hasTouch: boolean;
  act: (what: RowAction, key: string) => void;
};

/**
 * A row still to buy or ticked: a `CheckRow` to tick, hold or swipe away. Memoized on what it shows, so the screen
 * changing around it (another row ticked, the ticked ones folding, the keyboard) doesn't render every row again.
 */
const GroceryRowView = memo(function GroceryRowView({ rowKey, value, label, name, checked, preview, hasTouch, act }: GroceryRowViewProps) {
  const { t } = useLanguage();
  return (
    <SwipeAway removeLabel={t('groceries.removeItem')} onRemove={() => act('remove', rowKey)} preview={preview}>
      <CheckRow
        size="small"
        valueWeight="regular"
        value={value}
        label={label}
        checked={checked}
        onChange={(ticked) => act(ticked ? 'tick' : 'untick', rowKey)}
        onLongPress={() => act('edit', rowKey)}
        // With a mouse there is no holding or swiping: a pencil and a cross show while the row is hovered
        trailingSize="row"
        trailing={
          hasTouch ? undefined : (
            <View style={styles.rowButtons} {...hoverGroup.reveal}>
              <IconButton size="row" tone="muted" icon={PencilSimpleIcon} label={t('groceries.edit', { name })} onPress={() => act('edit', rowKey)} />
              <IconButton size="row" tone="muted" icon={XIcon} label={t('groceries.removeNamed', { name })} onPress={() => act('remove', rowKey)} />
            </View>
          )
        }
      />
    </SwipeAway>
  );
});

function LineRoom({ moves, style, children }: { moves: number; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReduceMotion();
  const [room] = useState(() => new Animated.Value(1));
  const [height, setHeight] = useState(0);
  const [opening, setOpening] = useState(false);
  const [seen, setSeen] = useState(moves);
  const outer = useRef<ComponentRef<typeof View>>(null);
  const inner = useRef<ComponentRef<typeof View>>(null);
  if (moves !== seen) {
    setSeen(moves);
    // iOS and Android: React Native's own animation (the browser's below). Added again while the room still opens
    // (typing fast): the line is simply there, rather than hidden again under each new row
    if (Platform.OS !== 'web' && !reduce && height > 0) setOpening(!opening);
  }
  // The browser: its own animation, started before the frame in which the row appears is drawn, so that very frame
  // already shows the room closed (a JavaScript-driven one started a frame or two late, and the line was gone meanwhile)
  const started = useRef(moves);
  const running = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || moves === started.current) return;
    started.current = moves;
    const box = outer.current as unknown as HTMLElement | null;
    const content = inner.current as unknown as HTMLElement | null;
    const full = content?.offsetHeight ?? 0;
    // Added again while the room still opens (typing fast): the line is simply there, under the newest row, rather than
    // hidden again by each one, with the earlier animations' ends undoing the clip of the later ones (a flicker)
    const busy = running.current.some((animation) => animation.playState === 'running');
    for (const animation of running.current) animation.cancel();
    running.current = [];
    if (reduce || busy || !box || !content || !full) return;
    const timing = { duration: roomTime, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' };
    box.style.overflow = 'hidden';
    const grow = box.animate([{ height: '0px' }, { height: `${full}px` }], timing);
    // The line stays centred in its growing room, as a row centres what it holds: it comes down from the row above
    // while it is uncovered from its middle, not cut off at its foot (the approved add, mock A)
    const fade = content.animate(
      [
        { opacity: 0, transform: `translateY(${-full / 2}px)` },
        { opacity: 1, transform: 'translateY(0px)' },
      ],
      timing,
    );
    running.current = [grow, fade];
    const done = () => {
      box.style.overflow = '';
    };
    grow.onfinish = done;
    grow.oncancel = done;
  }, [moves, reduce]);
  useEffect(() => {
    if (!opening) return;
    room.setValue(0);
    const open = Animated.timing(room, { toValue: 1, duration: roomTime, easing: roomCurve, useNativeDriver: false });
    open.start(({ finished }) => finished && setOpening(false));
    return () => open.stop();
  }, [opening, moves, room]);
  return (
    <Animated.View ref={outer} style={[style, opening ? { height: room.interpolate({ inputRange: [0, 1], outputRange: [0, height] }), overflow: 'hidden' } : null]}>
      {/* It fades in as its room opens, like a `Presence` item, rather than being uncovered */}
      <Animated.View ref={inner} style={opening ? { opacity: room } : null} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** The room the page keeps above the tab bar while the Undo toast shows on a phone: it opens and closes like a row's. */
function ToastRoom({ shown }: { shown: boolean }) {
  const room = useToggleValue(shown, motion.base);
  return <Animated.View style={{ height: room.interpolate({ inputRange: [0, 1], outputRange: [0, toastRoom] }) }} />;
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  // A line being written, with its card floating over what comes after it
  writing: { zIndex: 2 },
  rowButtons: { flexDirection: 'row', gap: rowButtonGap },
  // The space above the hairline is inside the item, so it opens and closes with it
  fold: { paddingTop: spacing.s, gap: spacing.xs },
});
