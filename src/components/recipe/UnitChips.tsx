import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { instantPress, interaction } from '@/components/ui/interaction';
import { colors, radius, spacing } from '@/theme';
import type { UnitOption } from '@/lib/units';

type Props = {
  options: UnitOption[];
  /** Key of the chosen unit. Use '' for "no unit". */
  selected?: string;
  onSelect: (key: string) => void;
  /** Shown first and selects "no unit", e.g. "none". */
  noneLabel?: string;
  /** Called as soon as a chip is touched, before the press completes. Lets a text field keep its focus. */
  onTouchStart?: () => void;
};

/** Units to pick from, as a row of pills that wraps. */
export function UnitChips({ options, selected, onSelect, noneLabel, onTouchStart }: Props) {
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
