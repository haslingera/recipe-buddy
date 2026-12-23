import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { KeyboardEvents } from './keyboard';

import { DockedLine } from './DockedLine';
import { useKeyboardShown } from './floating';
import { IconButton } from './IconButton';
import { XIcon } from './icons';
import { ListLine, type ListLineRef } from './ListLine';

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
  /** Steps aside (while rows are selected). */
  away?: boolean;
  /** Rises above the line, e.g. a `Toast inBar="row"`. */
  above?: ReactNode;
  /** Whether `above` shows now (`DockedLine`). */
  aboveShown?: boolean;
  /** The line's height, for the page's end room. Keep it the same function between renders (a state setter). */
  onHeight?: (height: number) => void;
};

/**
 * A page's search on a phone, docked above the tab bar like the grocery list's line (`DockedLine`): a magnifier, the
 * words, a cross to clear them while there are some, and the page's add action as the round plus at the end. Return or
 * Escape puts the keyboard away and keeps the search. While an on-screen keyboard is up for it, it rides on the keyboard,
 * and the tab bar steps aside.
 */
export function DockedSearch({ value, onChangeText, placeholder, label, clearLabel, action, away, above, aboveShown, onHeight }: Props) {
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
  const seen = useRef(0);
  const reportHeight = useCallback(
    ({ line: height }: { line: number }) => {
      if (height === seen.current) return;
      seen.current = height;
      onHeight?.(height);
    },
    [onHeight],
  );
  return (
    <DockedLine
      onKeyboard={onKeyboard}
      action={action}
      actionAway={focused}
      away={away}
      above={above}
      aboveShown={aboveShown}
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
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onReturn={() => line.current?.blur()}
        onEscape={() => line.current?.blur()}
        trailing={value ? <IconButton size="row" tone="muted" icon={XIcon} label={clearLabel} onPress={() => onChangeText('')} /> : null}
      />
    </DockedLine>
  );
}
