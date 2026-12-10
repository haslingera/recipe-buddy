import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';

import {
  Appear,
  CheckRow,
  ChipDock,
  Divider,
  FoldLine,
  HeaderActions,
  IconButton,
  lineCardStart,
  ListLine,
  type ListLineRef,
  Menu,
  PageHeader,
  Presence,
  rowButtonGap,
  Screen,
  SuggestionCard,
  SwipeAway,
  Toast,
  toastRoom,
  useCompact,
  useKeyboardKind,
  useScreenVisit,
} from '@/components/ui';
import { CheckIcon, ClockIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { hoverGroup, useHasTouch } from '@/components/ui/interaction';
import { useToggleValue } from '@/components/ui/useToggleValue';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { confirmDestructive } from '@/lib/confirm';
import { boughtBeforeFor, lineSuggestions, onList, withSuggestion, type GroceryRow, type LineSuggestions, type WrittenLine } from '@/lib/groceries';
import { dictionaryIn } from '@/lib/groceryDictionary';
import { formatIngredientLine, groceryQuantity, parseIngredientLine } from '@/lib/ingredient';
import { shownIngredientName } from '@/lib/ingredientName';
import { useBoughtBefore, useGroceries } from '@/lib/useGroceries';
import { useStayAwake } from '@/lib/useStayAwake';
import { motion, spacing } from '@/theme';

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
  const { t, language } = useLanguage();
  const visit = useScreenVisit();

  // Rows ticked during this visit stay where they were, crossed out, until the list is left
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const [tickedOpen, setTickedOpen] = useState(() => atlasScene('tickedOpen'));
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

  const { items, rows, add, tick, edit, remove, restore } = useGroceries({ order: 'newestLast', keepInPlace: kept });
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
  const [change, setChange] = useState('');
  // The suggestions under a line show once something was typed or deleted in it, not on just landing there
  const [typedHere, setTypedHere] = useState(() => atlasScene('typing') || atlasScene('onList'));
  const [highlight, setHighlight] = useState<number | null>(0);
  // Whether the highlight was moved on purpose (arrows, mouse): only then Return takes it instead of what was typed
  const [picked, setPicked] = useState(false);
  // How tall the chips on the keyboard are, for the page to keep that room at its end
  const [chipHeight, setChipHeight] = useState(0);
  const newLine = useRef<ListLineRef>(null);
  const rowLine = useRef<ListLineRef>(null);

  // Removed, with Undo for a while
  const [removed, setRemoved] = useState<{ rows: GroceryRow[] } | null>(null);
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), motion.toast);
    return () => clearTimeout(timer);
  }, [removed]);

  const open = useMemo(() => rows?.open ?? [], [rows]);
  const editing = active && active !== 'new' ? (open.find((row) => row.key === active) ?? null) : null;
  // A row that went (synced away, removed elsewhere) can't be written in any more
  if (active && active !== 'new' && rows && !editing) setActive(null);

  // A row as the text it is written as ("500 g flour"), to change it in place
  const rowText = (row: GroceryRow) => formatIngredientLine({ amount: row.amount, unit: row.unit, name: row.name }, language);
  const written = (text: string): WrittenLine => {
    const parts = parseIngredientLine(text);
    return { text, amount: parts.amount, name: parts.name };
  };
  const suggestions: LineSuggestions = useMemo(() => {
    const empty = { rows: [], tab: null, ghost: '' };
    if (!items || !active || !typedHere) return empty;
    if (active === 'new') return lineSuggestions(history, dictionary, written(line), items);
    if (!editing) return empty;
    const found = lineSuggestions(history, dictionary, written(change), items, { editing: editing.name });
    // Nothing to show when all it offers is the line as it was
    return found.rows.length === 1 && found.rows[0].source === 'typed' && change === rowText(editing) ? empty : found;
  }, [items, active, typedHere, history, dictionary, line, change, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const typeIn = (next: string) => {
    setTypedHere(true);
    setHighlight(0);
    setPicked(false);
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
  useEffect(() => {
    if (!writtenOver) return;
    const timer = setTimeout(() => setWrittenOver(null), motion.base * 2);
    return () => clearTimeout(timer);
  }, [writtenOver]);
  // A row already on the list shakes a little instead of being added again
  const [nudged, setNudged] = useState<{ key: string; count: number } | null>(null);
  const nudge = (name: string) => {
    const found = open.find((row) => !row.ticked && onList(name, row.items));
    if (!found) return false;
    setNudged((current) => ({ key: found.key, count: (current?.count ?? 0) + 1 }));
    return true;
  };

  // ---- Changing the list ----

  const addLine = (text: string) => {
    const parts = parseIngredientLine(text);
    if (!parts.name) return;
    // On the list already and no amount to add up: nothing is added twice
    if (parts.amount === null && nudge(parts.name)) return;
    setWrittenOver(new Set(open.map((row) => row.key)));
    add([{ name: parts.name, amount: parts.amount, unit: parts.unit, recipeId: null, recipeTitle: null }]);
    setLine('');
    setTypedHere(false);
    setHighlight(0);
    setPicked(false);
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
    setTypedHere(false);
    setHighlight(0);
    setPicked(false);
  };
  // The line being changed is saved as it is: emptied, it is removed (with Undo)
  const saveChange = () => {
    if (!editing) return;
    const parts = parseIngredientLine(change);
    if (!parts.name) removeRows([editing]);
    else if (change.trim() !== rowText(editing)) edit(editing, { name: parts.name, amount: parts.amount, unit: parts.unit });
  };
  // The rows one can move through with the arrows: those still to buy, not those crossed off in place
  const writable = open.filter((row) => !row.ticked);
  const goTo = (target: GroceryRow | 'new' | null) => {
    if (target === 'new') {
      activate('new');
      setTypedHere(false);
      setHighlight(0);
      newLine.current?.focus();
    } else if (target) startEditing(target);
  };
  const step = (direction: 'up' | 'down') => {
    if (active === 'new') {
      if (direction === 'up' && !line) goTo(writable[writable.length - 1] ?? null);
      return;
    }
    if (!editing) return;
    const at = writable.findIndex((row) => row.key === editing.key);
    saveChange();
    goTo(direction === 'up' ? (writable[at - 1] ?? null) : (writable[at + 1] ?? 'new'));
  };

  // ---- Suggestions ----

  const shown = suggestions.rows;
  const take = (index: number) => {
    const entry = shown[index];
    if (!entry) return;
    if (active === 'new') {
      if (entry.source === 'typed') return addLine(line);
      // On the list already: nothing is added twice, unless an amount was typed, which adds up
      if (entry.onList && written(line).amount === null) {
        nudge(entry.name);
        return;
      }
      addLine(withSuggestion(written(line), entry.name, language));
      return;
    }
    // Changing a line: the suggestion goes into it, and the line stays open to go on
    setChange(entry.source === 'typed' ? change : withSuggestion(written(change), entry.name, language));
    setTypedHere(false);
    setHighlight(0);
  };
  const onReturn = () => {
    if (active === 'new') {
      if (!line.trim()) {
        // Nothing written: the keyboard goes
        newLine.current?.blur();
        Keyboard.dismiss();
        return;
      }
      if (picked && highlight !== null && shown[highlight]) return take(highlight);
      return addLine(line);
    }
    if (picked && highlight !== null && shown[highlight] && shown[highlight].source !== 'typed') return take(highlight);
    saveChange();
    activate(null);
    rowLine.current?.blur();
  };
  const onTab = () => {
    if (suggestions.tab === null || !shown.length) return active !== 'new';
    take(suggestions.tab);
    return true;
  };
  const onFill = () => {
    const tab = suggestions.tab === null ? null : shown[suggestions.tab];
    if (!tab || tab.source === 'typed') return;
    const filled = withSuggestion(written(active === 'new' ? line : change), tab.name, language);
    if (active === 'new') setLine(filled);
    else setChange(filled);
    setTypedHere(false);
  };
  const onArrow = (direction: 'up' | 'down') => {
    // In an open card the arrows move its highlight; past its top they go back to the line's own words
    if (keyboard === 'physical' && shown.length) {
      const now = highlight ?? -1;
      const next = direction === 'down' ? Math.min(shown.length - 1, now + 1) : now - 1;
      if (direction === 'up' && now <= 0) {
        if (active === 'new' || typedHere) {
          setHighlight(0);
          return true;
        }
      } else {
        setHighlight(next);
        setPicked(true);
        return true;
      }
    }
    step(direction);
    return true;
  };
  const onBackspaceEmpty = () => {
    if (active === 'new') {
      // With a real keyboard only: on a phone an extra Backspace mustn't open the last item
      if (keyboard === 'physical') goTo(writable[writable.length - 1] ?? null);
      return;
    }
    if (!editing) return;
    // An emptied line goes, and the caret moves to the end of the line above
    const at = writable.findIndex((row) => row.key === editing.key);
    removeRows([editing]);
    goTo(writable[at - 1] ?? 'new');
  };

  // The chips on the keyboard: while the empty line has nothing in it, what was bought before
  const chipEntries = useMemo(() => {
    if (keyboard !== 'screen' || !active || !items) return [];
    if (active === 'new' && !line.trim())
      return boughtBeforeFor(history, '', items).map((entry) => ({ name: entry.name, source: 'history' as const, onList: false, typed: false }));
    return shown.map((entry) => ({ name: entry.name, source: entry.source, onList: entry.onList, typed: entry.source === 'typed' }));
  }, [keyboard, active, items, line, history, shown]);
  const onChip = (key: string) => {
    const index = Number(key);
    const entry = chipEntries[index];
    if (!entry) return;
    if (active === 'new' && !line.trim()) return addLine(entry.name);
    // On the list already: tapping it takes it off, as before, unless an amount was typed, which adds up
    if (active === 'new' && entry.onList && items && written(line).amount === null) {
      removeRows(open.filter((row) => !row.ticked && onList(entry.name, row.items)));
      return;
    }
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
    setTypedHere(true);
  }

  // The card under a line, with a real keyboard: Return takes the highlighted row, Tab the suggestion
  const cardSpot = useRef<ComponentRef<typeof View>>(null);
  const showCard = keyboard === 'physical' && shown.length > 0;
  // The card floats out of its line; the page keeps that much room at its end, so it can be scrolled clear of the bar
  const [cardHeight, setCardHeight] = useState(0);
  // Make room: a card opening near the bottom glides the page up until it clears the tab bar (web, a real keyboard)
  useEffect(() => {
    if (!showCard || Platform.OS !== 'web') return;
    // Once the card and the room for it are laid out
    const frame = requestAnimationFrame(() => {
      const node = cardSpot.current as unknown as HTMLElement | null;
      node?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [showCard, shown.length, active, cardHeight]);
  const cardFor = () => (
    <View ref={cardSpot} style={styles.cardSpot} onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)} {...(Platform.OS === 'web' ? ({ dataSet: { cardSpot: 'true' } } as object) : {})}>
      <SuggestionCard
        label={t('groceries.suggestions')}
        rows={shown.map((entry, index) => ({
          key: `${entry.source}:${entry.name}`,
          label: entry.source === 'typed' ? entry.name : shownIngredientName(entry.name, false),
          icon: entry.onList ? CheckIcon : entry.source === 'history' ? ClockIcon : PlusIcon,
          match: entry.match,
          onList: entry.onList,
          note: entry.onList ? t('groceries.onListNote') : undefined,
          keys: [...(index === highlight ? [t('groceries.keyReturn')] : []), ...(index === suggestions.tab ? [t('groceries.keyTab')] : [])],
        }))}
        highlighted={highlight}
        onHighlight={(index) => {
          setHighlight(index);
          setPicked(true);
        }}
        onPick={take}
      />
    </View>
  );

  const row = (entry: GroceryRow) => {
    if (editing?.key === entry.key)
      return {
        key: entry.key,
        raised: true,
        node: (
          <View style={styles.writing}>
            <ListLine
              ref={rowLine}
              mark="open"
              autoFocus
              value={change}
              onChangeText={typeIn}
              placeholder={t('groceries.addLine')}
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
            {showCard ? cardFor() : null}
          </View>
        ),
      };
    const amount = groceryQuantity(entry, language);
    return {
      key: entry.key,
      opaque: writtenOver !== null && !writtenOver.has(entry.key),
      node: (
        <SwipeAway
          nudge={nudged?.key === entry.key ? nudged.count : 0}
          removeLabel={t('groceries.removeItem')}
          onRemove={() => removeRows([entry])}
          preview={swipeScene && writable[1]?.key === entry.key ? swipeScene : undefined}
        >
          <CheckRow
            size="small"
            valueWeight="regular"
            value={amount || undefined}
            label={shownIngredientName(entry.name, Boolean(amount))}
            checked={entry.ticked}
            onChange={(checked) => toggle(entry, checked)}
            onLongPress={entry.ticked ? undefined : () => startEditing(entry)}
            // With a mouse there is no holding or swiping: a pencil and a cross show while the row is hovered
            trailingSize="row"
            trailing={
              hasTouch ? undefined : (
                <View style={styles.rowButtons} {...hoverGroup.reveal}>
                  {entry.ticked ? null : (
                    <IconButton size="row" tone="muted" icon={PencilSimpleIcon} label={t('groceries.edit', { name: entry.name })} onPress={() => startEditing(entry)} />
                  )}
                  <IconButton size="row" tone="muted" icon={XIcon} label={t('groceries.removeNamed', { name: entry.name })} onPress={() => removeRows([entry])} />
                </View>
              )
            }
          />
        </SwipeAway>
      ),
    };
  };

  if (!rows) return null;
  const any = open.length + rows.ticked.length > 0;
  const writingOnScreen = keyboard === 'screen' && active !== null;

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
    <View style={active === 'new' ? styles.writing : null}>
      <ListLine
        ref={newLine}
        // With a real keyboard the list is ready to write in as it opens; on a phone it waits for a tap
        autoFocus={atlasScene('typing') || atlasScene('onList') || (keyboard === 'physical' && !atlasScene('editing'))}
        value={line}
        onChangeText={typeIn}
        placeholder={any ? t('groceries.addLine') : t('groceries.emptyLine')}
        ghost={keyboard === 'physical' && active === 'new' ? suggestions.ghost || undefined : undefined}
        tabLabel={t('groceries.keyTab')}
        onFocus={() => {
          if (activeNow.current !== 'new') {
            activate('new');
            setHighlight(0);
          }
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
      {active === 'new' && showCard ? cardFor() : null}
    </View>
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
                        onToggle={() => setTickedOpen((current) => !current)}
                        action={{ label: t('groceries.clearTicked'), onPress: () => removeRows(rows.ticked) }}
                      />
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      <Presence items={tickedOpen ? rows.ticked.map(row) : []} />
      {compact || anchored ? <ToastRoom shown={removed !== null && !writingOnScreen} /> : null}
      <View style={{ height: showCard ? cardHeight : 0 }} />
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
        <Appear replay={visit}>{list}</Appear>
      </Screen>
      {writingOnScreen ? (
        <ChipDock
          options={chipEntries.map((entry, index) => ({
            key: String(index),
            label: entry.typed ? entry.name : shownIngredientName(entry.name, false),
            icon: entry.onList ? CheckIcon : entry.source === 'history' ? ClockIcon : PlusIcon,
          }))}
          selectedKeys={chipEntries.flatMap((entry, index) => (entry.onList ? [String(index)] : []))}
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

/** The room the page keeps above the tab bar while the Undo toast shows on a phone: it opens and closes like a row's. */
function ToastRoom({ shown }: { shown: boolean }) {
  const room = useToggleValue(shown, motion.base);
  return <Animated.View style={{ height: room.interpolate({ inputRange: [0, 1], outputRange: [0, toastRoom] }) }} />;
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  // A line being written, with its card floating over what comes after it
  writing: { zIndex: 2 },
  cardSpot: { position: 'absolute', top: '100%', start: lineCardStart, zIndex: 3 },
  rowButtons: { flexDirection: 'row', gap: rowButtonGap },
  // The space above the hairline is inside the item, so it opens and closes with it
  fold: { paddingTop: spacing.s, gap: spacing.xs },
});
