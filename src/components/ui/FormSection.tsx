import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Text } from './Text';

/** A titled block of a form. `hint` is a quiet note beside the title, e.g. "optional". */
export function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text variant="heading">{title}</Text>
        {hint ? <Text variant="hint">{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.s },
});
