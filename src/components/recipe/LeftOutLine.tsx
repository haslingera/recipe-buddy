import { StyleSheet } from 'react-native';

import { smallCheckRow, Tappable, Text } from '@/components/ui';

type Props = {
  /** The ingredient as its row in the list shows it, amount included. */
  label: string;
  /** How to do without it. */
  hint: string;
  onPress: () => void;
};

/**
 * An ingredient left out of the dish, in its place among the rows to tick off: crossed out, with how to do without it.
 * It has nothing to tick; its text starts where theirs does, and pressing it opens its sheet, where it can come back.
 */
export function LeftOutLine({ label, hint, onPress }: Props) {
  return (
    <Tappable size="small" label={`${label}, ${hint}`} onPress={onPress} style={styles.line}>
      <Text style={styles.text}>
        <Text mark="crossed">{label}</Text>
      </Text>
      <Text variant="hint">{hint}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  line: { marginHorizontal: -Tappable.inset, paddingVertical: (smallCheckRow.height - smallCheckRow.lineHeight) / 2, paddingStart: Tappable.inset + smallCheckRow.indent, paddingEnd: Tappable.inset },
  text: { lineHeight: smallCheckRow.lineHeight },
});
