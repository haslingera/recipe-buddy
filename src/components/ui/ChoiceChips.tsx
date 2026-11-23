import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';
import { Text } from './Text';

export type ChoiceOption = { key: string; label: string };

type Props = {
  options: ChoiceOption[];
  /** Key of the chosen option. Leave out when the chips are suggestions rather than a choice. */
  selected?: string;
  onSelect: (key: string) => void;
  /** Adds a first chip that selects the empty key, e.g. "none". */
  noneLabel?: string;
  /** Called as soon as a chip is touched, before the press completes. Lets a text field keep its focus. */
  onTouchStart?: () => void;
};

/** Options to pick from, as a row of pills that wraps. */
export function ChoiceChips({ options, selected, onSelect, noneLabel, onTouchStart }: Props) {
  const all = noneLabel ? [{ key: '', label: noneLabel }, ...options] : options;

  return (
    <View style={styles.row}>
      {all.map((option) => {
        const isSelected = selected === option.key;
        return (
          <Pressable
            key={option.key || 'none'}
            {...instantPress}
            accessibilityRole="button"
            aria-pressed={selected === undefined ? undefined : isSelected}
            onPressIn={onTouchStart}
            onPress={() => onSelect(option.key)}
            style={(state) => [styles.chip, isSelected ? styles.selected : states[interaction(state) ?? 'idle']]}
          >
            <Text variant="label" color={isSelected ? colors.onAccent : colors.text} style={styles.label}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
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

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.hoverFill },
  pressed: { backgroundColor: colors.pressedFill },
});
