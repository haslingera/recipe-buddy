import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

type Props = {
  /** How many steps are reached, the current one included. */
  current: number;
  total: number;
  /** Accessible name, e.g. "Step 2 of 5". */
  label: string;
};

/** How far along a sequence is: one segment per step, filled up to the current one. */
export function StepProgress({ current, total, label }: Props) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: current }}
      style={styles.row}
    >
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={[styles.segment, index < current && styles.reached]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: colors.track },
  reached: { backgroundColor: colors.accent },
});
