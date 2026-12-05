import { StyleSheet } from 'react-native';

import { colors, fonts } from '@/theme';

import { Text } from './Text';

export type TakeItem = {
  /** How much, shown semibold ("2 tbsp"); empty for an ingredient without an amount. */
  amount: string;
  /** The ingredient's short name. */
  name: string;
};

/**
 * What to take for a step as one quiet line of text: a small label, then "1 piece ginger · 4 garlic cloves · salt". No
 * boxes and nothing to tap, so it doesn't compete with the step it belongs to. The line wraps like any text.
 */
export function TakeLine({ label, items }: { label: string; items: TakeItem[] }) {
  return (
    <Text color={colors.muted}>
      <Text variant="eyebrow">{`${label}  `}</Text>
      {items.map(({ amount, name }, index) => (
        <Text key={`${index}:${name}`}>
          {amount ? <Text style={styles.amount}>{`${amount} `}</Text> : null}
          {name}
          {index < items.length - 1 ? <Text style={styles.dot}>{'  ·  '}</Text> : null}
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  amount: { fontFamily: fonts.bodySemiBold, color: colors.text },
  dot: { color: colors.borderStrong },
});
