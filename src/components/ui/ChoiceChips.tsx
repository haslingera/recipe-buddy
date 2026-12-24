import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, fonts, pagePadding, radius, spacing } from '@/theme';

import { Button } from './Button';
import { Presence } from './Presence';
import { fillStyle } from './surface';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';

export type ChoiceOption = {
  key: string;
  label: string;
  /** A small accent icon before the label, saying what kind of suggestion it is (bought before, from the dictionary). */
  icon?: Icon;
  /** A quieter word after the label, e.g. the amount bought last time ("1 l"). */
  detail?: string;
  /**
   * The part of the label that matches what is typed, [start, end): then the label is set in the regular weight with
   * only that part bold, as a suggestion while typing.
   */
  match?: [number, number] | null;
  /** Holding the chip (touch, or a long click): e.g. forgetting a suggestion. */
  onLongPress?: () => void;
  /** What holding does, offered to screen readers as an action (e.g. "Rename or delete tag"). */
  longPressLabel?: string;
};

type Props = {
  options: ChoiceOption[];
  /** Key of the chosen option. Leave out when the chips are suggestions rather than a choice. */
  selected?: string;
  /** Several can be chosen (filters): the keys of the chosen ones. Instead of `selected`. */
  selectedKeys?: string[];
  /** One row that scrolls sideways instead of wrapping, e.g. filters on a phone. */
  scroll?: boolean;
  onSelect: (key: string) => void;
  /** Adds a first chip that selects the empty key, e.g. "none". */
  noneLabel?: string;
  /** Called as soon as a chip is touched, before the press completes. Lets a text field keep its focus. */
  onTouchStart?: () => void;
  /**
   * Smaller and calmer, for several sets on one white surface (the recipe filters): light grey without an outline, 32
   * tall and 6 apart, the label a little lighter than a heading. A chosen one is blueberry as always.
   */
  quiet?: boolean;
  /** A tap on a chip leaves the keyboard up (chips over or under a text field being typed in). */
  keepKeyboard?: boolean;
  /** With `scroll`: the page's color solid along the row's outline and between the chips, scrolling with them, where the page goes on behind (`DockedLine`). */
  backdrop?: boolean;
  /** More of them behind a small text button right after the last chip ("More"): pressed, it goes and they open their room below. */
  more?: { label: string; options: ChoiceOption[] };
};

/** Options to pick from, as a row of pills that wraps. */
export function ChoiceChips({ more, ...props }: Props) {
  return more?.options.length ? <WithMore {...props} more={more} /> : <Chips {...props} />;
}

function WithMore({ more, ...props }: Props & { more: NonNullable<Props['more']> }) {
  const [open, setOpen] = useState(false);
  // Alone on its line, the button takes that line with it: the room then opens from there, so nothing below jumps up first
  const [alone, setAlone] = useState(false);
  // The button that had the focus is gone: on to the first chip it brought
  const room = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!open || Platform.OS !== 'web' || document.activeElement !== document.body) return;
    (room.current as unknown as HTMLElement | null)?.querySelector<HTMLElement>('[role="button"]')?.focus({ preventScroll: true });
  }, [open]);
  const button = (
    <View style={styles.more} onLayout={(event) => setAlone(event.nativeEvent.layout.x <= 0)}>
      <Button variant="text" size="small" label={more.label} onPress={() => setOpen(true)} />
    </View>
  );
  return (
    <View>
      <Chips {...props} trailing={open ? undefined : button} />
      <Presence
        items={
          open
            ? [{ key: 'more', openFrom: alone ? quietHeight + quietGap : 0, node: <View ref={room} style={styles.moreRow}><Chips {...props} options={more.options} noneLabel={undefined} /></View> }]
            : []
        }
      />
    </View>
  );
}

function Chips({ options, selected, selectedKeys, onSelect, noneLabel, onTouchStart, scroll = false, quiet = false, keepKeyboard = false, backdrop = false, trailing }: Omit<Props, 'more'> & { trailing?: ReactNode }) {
  const all = noneLabel ? [{ key: '', label: noneLabel }, ...options] : options;
  const choosing = selected !== undefined || selectedKeys !== undefined;

  const chips = all.map((option) => {
    const isSelected = selectedKeys ? selectedKeys.includes(option.key) : selected === option.key;
    return (
      <Pressable
        key={option.key || 'none'}
        {...instantPress}
        accessibilityRole="button"
        aria-pressed={choosing ? isSelected : undefined}
        // Up to 38px to touch, half the gap to the next chip on each side
        hitSlop={quiet ? 3 : undefined}
        onPressIn={onTouchStart}
        onPress={() => {
          haptics.select();
          onSelect(option.key);
        }}
        onLongPress={
          option.onLongPress
            ? () => {
                haptics.tap();
                option.onLongPress?.();
              }
            : undefined
        }
        accessibilityActions={option.onLongPress && option.longPressLabel ? [{ name: 'longpress', label: option.longPressLabel }] : undefined}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'longpress') option.onLongPress?.();
        }}
        // A chosen chip held (a filter whose sheet opens) darkens like the blueberry does everywhere
        style={(state) => [
          styles.chip,
          !scroll && styles.wrapping,
          quiet && styles.quiet,
          option.icon && styles.withIcon,
          isSelected ? [styles.selected, state.pressed && styles.selectedPressed] : quiet ? interaction(state) && styles.quietActive : fillStyle(interaction(state)),
        ]}
      >
        {option.icon ? <option.icon size={16} color={isSelected ? colors.onAccent : colors.muted} /> : null}
        <Text variant="label" numberOfLines={scroll ? undefined : 1} color={isSelected ? colors.onAccent : colors.text} style={[styles.label, !scroll && styles.shrinks, quiet && styles.quietLabel, option.match !== undefined && styles.regular]}>
          {option.match
            ? [
                option.label.slice(0, option.match[0]),
                <Text key="match" variant="label" style={styles.label}>
                  {option.label.slice(option.match[0], option.match[1])}
                </Text>,
                option.label.slice(option.match[1]),
              ]
            : option.label}
          {option.detail ? <Text variant="hint" color={isSelected ? colors.onAccent : undefined} style={styles.label}>{` · ${option.detail}`}</Text> : null}
        </Text>
      </Pressable>
    );
  });

  // On the web a press would take the focus from the field, and the keyboard with it
  const keepsFocus = keepKeyboard && Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {};

  return scroll ? (
    // Runs to the page's edges, so a chip cut off there shows the row goes on; its first chip is on the content's edge
    <View {...keepsFocus}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps={keepKeyboard ? 'always' : undefined}
        style={styles.scroller}
        contentContainerStyle={[styles.row, styles.scrollRow]}
      >
        {backdrop ? <View pointerEvents="none" style={styles.backdrop} /> : null}
        {chips}
      </ScrollView>
    </View>
  ) : (
    <View
      style={[styles.row, quiet && styles.quietRow]}
      {...keepsFocus}
    >
      {chips}
      {trailing}
    </View>
  );
}

/** How tall a chip is at least (one in a row that scrolls is one line, so exactly). */
export const scrollChipHeight = 36;
const quietHeight = 32;
const quietGap = 6;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  // Room above and below inside the scroller, so a keyboard focus ring isn't cut off
  scroller: { marginHorizontal: -pagePadding, marginVertical: -spacing.s, flexGrow: 0 },
  scrollRow: { flexWrap: 'nowrap', gap: 6, paddingHorizontal: pagePadding, paddingVertical: spacing.s },
  // From the first chip's round end to the last one's, wherever the row is scrolled to
  backdrop: { position: 'absolute', top: spacing.s, bottom: spacing.s, left: pagePadding, right: pagePadding, borderRadius: radius.pill, backgroundColor: colors.background },
  chip: {
    minHeight: scrollChipHeight,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  // A name longer than the line is cut with …
  wrapping: { maxWidth: '100%' },
  shrinks: { flexShrink: 1 },
  quietRow: { gap: quietGap },
  // The button is taller than a quiet chip; the line stays as tall as the chips
  // Its words, not its padding, a gap after the last chip
  more: { height: quietHeight, justifyContent: 'center', marginStart: -quietGap },
  moreRow: { paddingTop: quietGap },
  quiet: { minHeight: quietHeight, paddingHorizontal: 12, borderWidth: 0, backgroundColor: colors.track },
  quietActive: { backgroundColor: colors.trackPressed },
  quietLabel: { fontFamily: fonts.bodyMedium },
  withIcon: { paddingStart: 10 },
  selected: { backgroundColor: colors.green, borderColor: colors.green },
  selectedPressed: { backgroundColor: colors.greenPressed, borderColor: colors.greenPressed },
  label: { fontSize: 14 },
  // A suggestion while typing: only the part that matches is bold
  regular: { fontFamily: fonts.body },
});

