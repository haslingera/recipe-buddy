import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { controlMetrics } from './size';
import { FilledMark } from './FilledMark';
import { Text } from './Text';

type Props = {
  title: string;
  /** Follows right after the heading, e.g. a small setting that applies to the whole block. */
  accessory?: ReactNode;
  /** Says something in the block was filled in for the person (`FilledMark`), after the accessory. */
  mark?: string | null;
  children: ReactNode;
};

/** A titled block of a form. */
export function FormSection({ title, accessory, mark, children }: Props) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text variant="heading">{title}</Text>
        {accessory}
        {mark ? <FilledMark label={mark} /> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
  // As tall as a small control with or without one, so blocks side by side stay level. On a narrow screen the
  // accessory goes to a line of its own
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // A wrapping row keeps its lines at the top unless told otherwise
    alignContent: 'center',
    minHeight: controlMetrics('small').height,
    columnGap: spacing.s,
    rowGap: spacing.s,
  },
});
