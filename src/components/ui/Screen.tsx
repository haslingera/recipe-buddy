import { ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';

import { spacing } from '@/theme';

/** Scrollable screen content with the standard padding and spacing between blocks. */
export function Screen({ contentContainerStyle, ...props }: ScrollViewProps) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, contentContainerStyle]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.l, gap: spacing.m, paddingBottom: 48 },
});
