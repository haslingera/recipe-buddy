import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { controlHeight, spacing, titleGap } from '@/theme';

import { AddButton } from './AddButton';
import { Text } from './Text';

// Narrower than this, the action takes its short label so the title keeps its line
const shortLabelBelow = 480;

type Props = {
  title: string;
  /** Adds something to what the page lists, at the right end of the title's line. `shortLabel` is for a narrow window. */
  action?: { label: string; shortLabel?: string; onPress: () => void };
};

/**
 * The large title of a page, in the content (the navigation bar above it stays without a title). Put it first in the
 * content, with `spacing.m` between the content's blocks, so every page has the same room under its title.
 */
export function PageHeader({ title, action }: Props) {
  const { width } = useWindowDimensions();

  // The same height with or without the action, so the title sits at the same height on every page
  const bottom = titleGap(width);

  return (
    <View style={[styles.header, { minHeight: controlHeight + bottom, paddingBottom: bottom }]}>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {action ? (
        <AddButton
          flush={false}
          flushEnd
          label={width < shortLabelBelow ? (action.shortLabel ?? action.label) : action.label}
          onPress={action.onPress}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  title: { flex: 1 },
});
