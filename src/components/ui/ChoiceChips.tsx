import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, pagePadding, radius, spacing } from '@/theme';

import { fillStyle } from './surface';
import { haptics } from './haptics';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';

export type ChoiceOption = { key: string; label: string };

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
  /** With `scroll`: a tap on a chip leaves the keyboard up (chips over a text field being typed in). */
  keepKeyboard?: boolean;
};

/** Options to pick from, as a row of pills that wraps. */
export function ChoiceChips({ options, selected, selectedKeys, onSelect, noneLabel, onTouchStart, scroll = false, keepKeyboard = false }: Props) {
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
        onPressIn={onTouchStart}
        onPress={() => {
          haptics.select();
          onSelect(option.key);
        }}
        style={(state) => [styles.chip, isSelected ? styles.selected : fillStyle(interaction(state))]}
      >
        <Text variant="label" color={isSelected ? colors.onAccent : colors.text} style={styles.label}>
          {option.label}
        </Text>
      </Pressable>
    );
  });

  return scroll ? (
    // Runs to the page's edges, so a chip cut off there shows the row goes on; its first chip is on the content's edge
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps={keepKeyboard ? 'always' : undefined}
      style={styles.scroller} contentContainerStyle={[styles.row, styles.scrollRow]}>
      {chips}
    </ScrollView>
  ) : (
    <View style={styles.row}>{chips}</View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  // Room above and below inside the scroller, so a keyboard focus ring isn't cut off
  scroller: { marginHorizontal: -pagePadding, marginVertical: -spacing.s, flexGrow: 0 },
  scrollRow: { flexWrap: 'nowrap', paddingHorizontal: pagePadding, paddingVertical: spacing.s },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.green, borderColor: colors.green },
  label: { fontSize: 14 },
});

