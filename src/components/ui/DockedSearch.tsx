import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';

import { type ChoiceOption } from './ChoiceChips';
import { DockedLine } from './DockedLine';
import { useKeyboardShown } from './floating';
import { IconButton } from './IconButton';
import { XIcon } from './icons';
import { ListLine, type ListLineRef } from './ListLine';
import { revealRoomyList } from './RoomyTitle';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** The faint words in the empty line and its accessible name, e.g. "Search recipes". */
  placeholder: string;
  /** What a screen reader calls the line, where the placeholder is short ("Search" for "Search recipes"). */
  label?: string;
  /** The cross that empties the line, e.g. "Clear search". */
  clearLabel: string;
  /**
   * The page's add action beside the line, a round plus ("Add recipe"). It steps aside while the line has the focus, so
   * the search has the whole width.
   */
  action: { label: string; onPress: () => void };
  /**
   * Filters to choose beside the words (the overview's tags), as chips over the line: there while the line is written
   * in, has words, or a filter is chosen, so it is clear the list is filtered.
   */
  filters?: { options: ChoiceOption[]; selectedKeys: string[]; onSelect: (key: string) => void };
  /** Steps aside (while rows are selected). */
  away?: boolean;
  /** Rises above the line, e.g. a `Toast inBar="row"`. */
  above?: ReactNode;
  /**
   * The line's height and the chips' over it while they show and no on-screen keyboard is up, for the page's end room.
   * Keep it the same function between renders (a state setter).
   */
  onHeight?: (height: { line: number; chips: number }) => void;
};

/**
 * A page's search on a phone, docked above the tab bar like the grocery list's line (`DockedLine`): a magnifier, the
 * words, a cross to clear them while there are some, and the page's add action as the round plus at the end. Return or
 * Escape puts the keyboard away and keeps the search. While an on-screen keyboard is up for it, it rides on the keyboard
 * with any filter chips over it, and the tab bar steps aside.
 */
export function DockedSearch({ value, onChangeText, placeholder, label, clearLabel, action, filters, away, above, onHeight }: Props) {
  const line = useRef<ListLineRef>(null);
  const [focused, setFocused] = useState(false);
  const keyboardUp = useKeyboardShown();
  const onKeyboard = focused && keyboardUp;
  // The keyboard put away without leaving the line (Android's back): the search lets go of the focus, so the add
  // action comes back and the line goes back above the tab bar
  useEffect(() => {
    if (!focused || Platform.OS === 'web') return;
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => line.current?.blur());
    return () => hide.remove();
  }, [focused]);
  // Told only when a height changes (the dock reports again whenever this callback changes)
  const seen = useRef('');
  const reportHeight = useCallback(
    (height: { line: number; chips: number }) => {
      const next = { line: height.line, chips: onKeyboard ? 0 : height.chips };
      const key = `${next.line}:${next.chips}`;
      if (key === seen.current) return;
      seen.current = key;
      onHeight?.(next);
    },
    [onKeyboard, onHeight],
  );
  const chipsShown = Boolean(filters && filters.options.length && (focused || value || filters.selectedKeys.length));
  return (
    <DockedLine
      onKeyboard={onKeyboard}
      chips={chipsShown ? filters : undefined}
      action={action}
      actionAway={focused}
      away={away}
      above={above}
      onPressPaper={() => line.current?.focus()}
      onHeight={reportHeight}
    >
      <ListLine
        ref={line}
        mark="search"
        noHover
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        label={label}
        onFocus={() => {
          setFocused(true);
          // On a roomy page the room above the title goes, so the matches have room over the keyboard
          revealRoomyList();
        }}
        onBlur={() => setFocused(false)}
        onReturn={() => line.current?.blur()}
        onEscape={() => line.current?.blur()}
        trailing={value ? <IconButton size="row" tone="muted" icon={XIcon} label={clearLabel} onPress={() => onChangeText('')} /> : null}
      />
    </DockedLine>
  );
}
