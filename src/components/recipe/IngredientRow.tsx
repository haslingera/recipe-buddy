import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, fonts, spacing } from '@/theme';

/** One ingredient in the recipe: name on the left, amount and unit on the right. */
export function IngredientRow({ amount, name }: { amount: string; name: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      {amount ? (
        <Text color={colors.muted} style={styles.amount}>
          {amount}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    minHeight: 52,
    paddingVertical: spacing.s,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  name: { flex: 1 },
  amount: { fontFamily: fonts.bodyMedium, fontSize: 15, textAlign: 'right' },
});
