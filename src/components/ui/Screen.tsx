import { ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';

import { pagePadding, spacing } from '@/theme';

type Props = ScrollViewProps & {
  /** Widest the content gets. On a wide window the column stays this wide and centered instead of stretching. */
  maxWidth?: number;
};

/** Scrollable screen content with the standard padding and spacing between blocks. */
export function Screen({ contentContainerStyle, maxWidth = 720, ...props }: Props) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { maxWidth }, contentContainerStyle]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});
