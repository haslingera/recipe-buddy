import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { Text } from './Text';

type Props = { label: string };

const dot = 7;

/**
 * A small mustard dot and a quiet word, beside a label or heading: what is under it was filled in for the person
 * ("Filled in", "Estimate"), so it is easy to check. Goes with the mustard frame of a `TextField marked`.
 */
export function FilledMark({ label }: Props) {
  return (
    <View style={styles.mark}>
      <View style={styles.dot} />
      <Text variant="hint">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: colors.mustard },
});
