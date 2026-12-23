import { StyleSheet, View } from 'react-native';

import { smallCheckRow, Tappable, Text } from '@/components/ui';
import { colors, spacing } from '@/theme';

type Props = {
  /** The ingredient as its row in the list shows it, amount included. */
  label: string;
  hint?: string | null;
  /** The last of the list, or of its group: no hairline under it. */
  last?: boolean;
  onPress: () => void;
};

/**
 * An ingredient to choose, in the place of its row to tick off ("What are you missing?"): the same height, and its text
 * breaks where the row's does, so choosing moves nothing.
 */
export function IngredientChoice({ label, hint, last = false, onPress }: Props) {
  return (
    <View>
      <Tappable size="small" label={[label, hint].filter(Boolean).join(', ')} onPress={onPress} style={styles.choice}>
        <Text style={styles.text}>{label}</Text>
        {hint ? <Text variant="hint">{hint}</Text> : null}
      </Tappable>
      {last ? null : <View style={styles.line} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // The room a row's mark and its gap take is at the end here
  choice: { marginHorizontal: -Tappable.inset, paddingVertical: (smallCheckRow.height - smallCheckRow.lineHeight) / 2, paddingEnd: Tappable.inset + smallCheckRow.indent },
  text: { lineHeight: smallCheckRow.lineHeight },
  // In the middle of the gap between two rows
  line: { position: 'absolute', left: 0, right: 0, bottom: -(spacing.xs + 1) / 2, height: 1, backgroundColor: colors.border },
});
