import { StyleSheet, View } from 'react-native';

import { StepNumber, Text } from '@/components/ui';
import { spacing } from '@/theme';

/** One step of the preparation with its number. */
export function StepRow({ number, text }: { number: number; text: string }) {
  return (
    <View style={styles.row}>
      <StepNumber number={number} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.m, paddingVertical: spacing.s },
  text: { flex: 1, paddingTop: 2 },
});
