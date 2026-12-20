import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Skeleton, Text } from '@/components/ui';
import { colors, spacing } from '@/theme';

type Props = {
  label: string;
  text: string;
  /** The text with something written into it (the times that start a timer while cooking); `text` is then unused. */
  content?: ReactNode;
  /** Large type, for cooking: a step is read from a distance. */
  cooking?: boolean;
  /** With cooking: the larger of the two sizes, for a wide window. */
  wide?: boolean;
  /** The first of the list, which sits right under the controls above it. */
  first?: boolean;
  /** The text is on its way (being translated): lines stand in for it, read out as this. */
  pending?: string;
  /** Under the text, inside the step's room: e.g. the ingredients it uses, to tick off. */
  children?: ReactNode;
};

/** One step of the preparation: "Step 1" above its text. */
export function StepRow({ label, text, content, cooking = false, wide = false, first = false, pending, children }: Props) {
  return (
    <View style={[cooking ? styles.cooking : styles.row, first && styles.first]}>
      <Text variant={cooking ? (wide ? 'cookLabelLarge' : 'cookLabel') : 'label'} color={colors.muted}>
        {label}
      </Text>
      {pending ? <Skeleton label={pending} /> : <Text variant={cooking ? (wide ? 'cookStepLarge' : 'cookStep') : 'body'}>{content ?? text}</Text>}
      {children ? <View style={styles.below}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 12px between two steps (4 above, 8 below), so the preparation reads as one list rather than separate blocks
  row: { gap: spacing.xs, paddingTop: spacing.xs, paddingBottom: spacing.s },
  below: { paddingTop: spacing.xs },
  // The space between steps belongs inside each step, so a hairline between two has room on both sides
  cooking: { gap: spacing.s, paddingTop: spacing.l, paddingBottom: spacing.l + spacing.xs },
  // Level with the first ingredient's line, which has the room of its own row above its text
  first: { paddingTop: spacing.s },
});
