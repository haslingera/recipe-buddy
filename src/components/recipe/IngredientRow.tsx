import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tappable, Text } from '@/components/ui';
import { colors, controlHeight, fonts, spacing } from '@/theme';

type Props = {
  /** The quantity, e.g. "400 g". Empty if the ingredient has none. */
  amount: string;
  name: string;
  /** Makes the whole row a button, e.g. to edit the ingredient. */
  onPress?: () => void;
  /** Accessible name of that button. */
  label?: string;
  /** Something at the end of the row, outside the button, e.g. a remove button. */
  trailing?: ReactNode;
};


/** One ingredient: the quantity in accent color, then the name, both on the left. */
export function IngredientRow({ amount, name, onPress, label, trailing }: Props) {
  const content = (
    <View style={styles.content}>
      {amount ? (
        <Text color={colors.accent} style={styles.amount}>
          {amount}
        </Text>
      ) : null}
      <Text style={styles.name}>{name}</Text>
    </View>
  );

  return (
    <View style={[styles.row, onPress && styles.buttonRow]}>
      {onPress ? (
        <Tappable label={label ?? name} onPress={onPress} style={styles.button}>
          {content}
        </Tappable>
      ) : (
        content
      )}
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  // A button row is one control height tall; pulled back so its text lines up with the content's left edge
  buttonRow: { minHeight: controlHeight },
  button: { flex: 1, marginStart: -Tappable.inset },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', columnGap: spacing.m },
  amount: { fontFamily: fonts.bodySemiBold },
  name: { flex: 1 },
});
