import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { controlHeight, spacing } from '@/theme';

import { DockedLine, paperEnd } from './DockedLine';
import { useKeyboardShown } from './floating';
import { IconButton } from './IconButton';
import { FilterIcon, XIcon } from './icons';
import { KeyboardEvents } from './keyboard';
import { ListLine, type ListLineRef } from './ListLine';
import { controlMetrics, outlineWidth } from './size';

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
   * The page's add action beside the line, a plus ("Add recipe"). It steps aside while the line has the focus, so
   * the search has the whole width.
   */
  action: { label: string; onPress: () => void };
  /**
   * The page's filters, at the end of the line (after the cross while there is text); `on` while some are chosen. The
   * keyboard goes before they open.
   */
  filter?: { label: string; on: boolean; onPress: () => void };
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
 * words, a cross to clear them while there are some, the page's filters if it has them, and the page's add action as the
 * plus at the end. Return or Escape puts the keyboard away and keeps the search. While an on-screen keyboard is up
 * for it, it rides on the keyboard, and the tab bar steps aside.
 */
export function DockedSearch({ value, onChangeText, placeholder, label, clearLabel, action, filter, away, above, aboveShown, onHeight }: Props) {
  const line = useRef<ListLineRef>(null);
  const [focused, setFocused] = useState(false);
  const keyboardUp = useKeyboardShown();
  const onKeyboard = focused && keyboardUp;
  // The keyboard put away without leaving the line (Android's back): the search lets go of the focus as the
  // keyboard starts to go, so the add action comes back while the line rides down to the tab bar. Once more when it is
  // gone, as Android can leave out the first event
  useEffect(() => {
    if (!focused || Platform.OS === 'web') return;
    const letGo = () => line.current?.blur();
    const hide = KeyboardEvents.addListener('keyboardWillHide', letGo);
    const hidden = KeyboardEvents.addListener('keyboardDidHide', letGo);
    return () => {
      hide.remove();
      hidden.remove();
    };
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
      actionStill
      away={away}
      above={above}
      aboveShown={aboveShown}
      onPressPaper={() => line.current?.focus()}
      onHeight={reportHeight}
    >
      <View style={styles.row}>
        <View style={styles.line}>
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
        </View>
        {filter ? (
          <View style={styles.filter}>
            <IconButton
              size="small"
              inField
              tone="muted"
              icon={FilterIcon}
              label={filter.label}
              on={filter.on}
              onPress={() => {
                line.current?.blur();
                filter.onPress();
              }}
            />
          </View>
        ) : null}
      </View>
    </DockedLine>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { flex: 1 },
  // As far from the line's end as from its top and bottom (6), as in a `TextField`: the paper keeps more there for the words
  filter: { marginStart: spacing.xs, marginEnd: -(paperEnd + outlineWidth - (controlHeight - controlMetrics('small').height) / 2) },
});
