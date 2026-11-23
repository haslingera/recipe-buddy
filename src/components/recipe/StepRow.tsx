import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, spacing } from '@/theme';

/** One step of the preparation: "Step 1" above its text. */
export function StepRow({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.row}>
      <Text variant="label" color={colors.muted}>
        {label}
      </Text>
      <Text>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs, paddingVertical: spacing.s },
});
