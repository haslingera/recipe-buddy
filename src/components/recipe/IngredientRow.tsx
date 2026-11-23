import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tappable, Text } from '@/components/ui';
import { colors, fonts, spacing } from '@/theme';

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

// The row's hover fill reaches a little beyond the text; the row is pulled back so the text lines up
const padding = spacing.s - 2;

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
    <View style={styles.row}>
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
  button: { flex: 1, paddingHorizontal: padding, marginStart: -padding },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', columnGap: padding * 2 },
  amount: { fontFamily: fonts.bodySemiBold },
  name: { flex: 1 },
});
