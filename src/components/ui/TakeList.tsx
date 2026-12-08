import { StyleSheet, View } from 'react-native';

import { fonts } from '@/theme';

import { Text } from './Text';

export type TakeItem = {
  /** How much ("2 tbsp"); empty for an ingredient without an amount. */
  amount: string;
  /** The ingredient's short name. */
  name: string;
};

/**
 * What to take for a step, under its text: one ingredient per line, written as it would be ("2 tbsp olive oil") with the
 * amount and unit in bold, in the text color and a little smaller than the step. No columns, boxes or anything to tap,
 * so it reads as what to grab and the step stays the main thing. `wide` is the larger size, for windows from 900px.
 */
export function TakeList({ items, label, wide = false }: { items: TakeItem[]; label: string; wide?: boolean }) {
  const variant = wide ? 'cookTakeLarge' : 'cookTake';
  return (
    <View accessibilityLabel={`${label} ${items.map(({ amount, name }) => (amount ? `${amount} ${name}` : name)).join(', ')}`}>
      {items.map(({ amount, name }, index) => (
        <Text key={index} variant={variant}>
          {amount ? <Text variant={variant} style={styles.amount}>{`${amount} `}</Text> : null}
          {name}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  amount: { fontFamily: fonts.bodySemiBold },
});
