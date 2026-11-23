import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tappable, Text } from '@/components/ui';
import { colors, fonts, spacing } from '@/theme';

type Props = {
  /** The quantity, e.g. "400 g". Empty if the ingredient has none. */
  amount: string;
  name: string;
  /** With these, amount and name can be tapped, to edit them. */
  onAmountPress?: () => void;
  amountLabel?: string;
  onNamePress?: () => void;
  nameLabel?: string;
  /** Something at the end of the row, e.g. a remove button. */
  trailing?: ReactNode;
};

// Tappable parts have a little padding for their hover fill; the row pulls it back so the text lines up
const tapPadding = spacing.s - 2;

/** One ingredient: the quantity in accent color, then the name, both on the left. */
export function IngredientRow({ amount, name, onAmountPress, amountLabel, onNamePress, nameLabel, trailing }: Props) {
  const amountText = (
    <Text color={colors.accent} style={styles.amount}>
      {amount}
    </Text>
  );

  return (
    <View style={styles.row}>
      <View style={[styles.content, (onAmountPress || onNamePress) && styles.tappable]}>
        {amount ? (
          onAmountPress ? (
            <Tappable label={amountLabel ?? amount} onPress={onAmountPress} style={styles.segment}>
              {amountText}
            </Tappable>
          ) : (
            <View style={styles.plainAmount}>{amountText}</View>
          )
        ) : null}
        {onNamePress ? (
          <Tappable label={nameLabel ?? name} onPress={onNamePress} style={[styles.segment, styles.name]}>
            <Text>{name}</Text>
          </Tappable>
        ) : (
          <Text style={styles.name}>{name}</Text>
        )}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingVertical: spacing.xs },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  tappable: { marginStart: -tapPadding },
  segment: { paddingHorizontal: tapPadding },
  plainAmount: { marginEnd: tapPadding * 2 },
  amount: { fontFamily: fonts.bodySemiBold },
  name: { flex: 1 },
});
