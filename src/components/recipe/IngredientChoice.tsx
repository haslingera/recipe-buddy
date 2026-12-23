import { StyleSheet } from 'react-native';

import { smallCheckRow, Tappable, Text } from '@/components/ui';

type Props = {
  /** The ingredient as its row in the list shows it, amount included. */
  label: string;
  hint?: string | null;
  /** Left out of the dish: crossed out, with how to do without it as the hint. */
  out?: boolean;
  /** Among the rows to tick off: its text starts where theirs does, without a mark. */
  besideChecks?: boolean;
  onPress: () => void;
};

/**
 * An ingredient to choose, in the place of its row to tick off ("What are you missing?"): the same height, and its text
 * breaks where the row's does, so choosing moves nothing.
 */
export function IngredientChoice({ label, hint, out = false, besideChecks = false, onPress }: Props) {
  return (
    <Tappable size="small" label={[label, hint].filter(Boolean).join(', ')} onPress={onPress} style={[styles.choice, besideChecks && styles.besideChecks]}>
      <Text style={styles.text}>{out ? <Text mark="crossed">{label}</Text> : label}</Text>
      {hint ? <Text variant="hint">{hint}</Text> : null}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  // The room a row's mark and its gap take is at the end here
  choice: { marginHorizontal: -Tappable.inset, paddingVertical: (smallCheckRow.height - smallCheckRow.lineHeight) / 2, paddingEnd: Tappable.inset + smallCheckRow.indent },
  besideChecks: { paddingStart: Tappable.inset + smallCheckRow.indent, paddingEnd: Tappable.inset },
  text: { lineHeight: smallCheckRow.lineHeight },
});
