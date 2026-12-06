import { Text } from './Text';

export type TakeItem = {
  /** How much ("2 tbsp"); empty for an ingredient without an amount. */
  amount: string;
  /** The ingredient's short name. */
  name: string;
};

/**
 * What to take for a step as one quiet line of text in the step's own size and color: "Take: 1 piece ginger, 4 garlic
 * cloves, salt". No boxes and nothing to tap, so it doesn't compete with the step it belongs to. The line wraps like
 * any text.
 */
export function TakeLine({ label, items }: { label: string; items: TakeItem[] }) {
  const line = items.map(({ amount, name }) => (amount ? `${amount} ${name}` : name)).join(', ');
  return <Text>{`${label} ${line}`}</Text>;
}
