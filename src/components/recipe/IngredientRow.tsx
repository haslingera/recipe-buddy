import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tappable, Text, type ControlSize } from '@/components/ui';
import { hoverReveal } from '@/components/ui/interaction';
import { controlMetrics } from '@/components/ui/size';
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
  /** The trailing content shows only while the row is hovered or has the keyboard focus (with a mouse). */
  revealTrailing?: boolean;
  /** The height of a button row. Use small with a small trailing IconButton for a dense list. */
  size?: ControlSize;
};


/** One ingredient: the quantity in accent color, then the name, both on the left. */
export function IngredientRow({ amount, name, onPress, label, trailing, revealTrailing, size = 'default' }: Props) {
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
    <View {...(revealTrailing ? hoverReveal.row : {})} style={[styles.row, onPress && { minHeight: controlMetrics(size).height }]}>
      {onPress ? (
        <Tappable label={label ?? name} onPress={onPress} size={size} style={styles.button}>
          {content}
        </Tappable>
      ) : (
        content
      )}
      {trailing ? <View {...(revealTrailing ? hoverReveal.target : {})}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  // The button is pulled back so its text lines up with the content's left edge
  button: { flex: 1, marginStart: -Tappable.inset },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', columnGap: spacing.m },
  amount: { fontFamily: fonts.bodySemiBold },
  name: { flex: 1 },
});
