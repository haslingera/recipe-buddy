import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, spacing } from '@/theme';

type Props = {
  label: string;
  text: string;
  /** Large type, for cooking: a step is read from a distance. */
  cooking?: boolean;
  /** With cooking: the larger of the two sizes, for a wide window. */
  wide?: boolean;
  /** The first of the list, which sits right under the controls above it. */
  first?: boolean;
};

/** One step of the preparation: "Step 1" above its text. */
export function StepRow({ label, text, cooking = false, wide = false, first = false }: Props) {
  return (
    <View style={[cooking ? styles.cooking : styles.row, first && styles.first]}>
      <Text variant={cooking ? (wide ? 'cookLabelLarge' : 'cookLabel') : 'label'} color={colors.muted}>
        {label}
      </Text>
      <Text variant={cooking ? (wide ? 'cookStepLarge' : 'cookStep') : 'body'}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs, paddingVertical: spacing.s },
  // The space between steps belongs inside each step, so a hairline between two has room on both sides
  cooking: { gap: spacing.s, paddingTop: spacing.l, paddingBottom: spacing.l + spacing.xs },
  // Level with the first ingredient's line, which has the room of its own row above its text
  first: { paddingTop: spacing.s },
});
