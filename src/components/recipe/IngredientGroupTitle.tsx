import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { spacing } from '@/theme';

type Props = {
  title: string;
  /** The first thing in the list: no room above it. */
  first?: boolean;
};

/** The title of a group of ingredients on the recipe page ("Für den Teig"), set apart from the group before it. */
export function IngredientGroupTitle({ title, first = false }: Props) {
  return (
    <View style={[styles.title, first ? null : styles.apart]} accessibilityRole="header">
      <Text variant="label">{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: spacing.xs, paddingBottom: spacing.xs },
  apart: { paddingTop: spacing.m },
});
