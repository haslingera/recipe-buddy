import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { controlHeight, spacing, titleGap } from '@/theme';

import { AddButton } from './AddButton';
import { Text } from './Text';
import { useCompact } from './useCompact';

// Narrower than this, the action takes its short label so the title keeps its line
const shortLabelBelow = 480;

type Props = {
  title: string;
  /** Adds something to what the page lists, right after the title on its line. `shortLabel` is for a narrow window. */
  action?: { label: string; shortLabel?: string; onPress: () => void };
  /** The title is in the navigation bar on a phone, so there is nothing to show; this shows it anyway (the catalog). */
  forceShow?: boolean;
};

/**
 * The large title of a page, in the content (the navigation bar above it stays without a title; on a phone the title is in the bar instead and this renders nothing). Put it first in the
 * content, with `spacing.m` between the content's blocks, so every page has the same room under its title.
 */
export function PageHeader({ title, action, forceShow }: Props) {
  const { width } = useWindowDimensions();
  const compact = useCompact();

  // The same height with or without the action, so the title sits at the same height on every page
  const bottom = titleGap(width);
  if (compact && !forceShow) return null;

  return (
    <View style={[styles.header, { minHeight: controlHeight + bottom, paddingBottom: bottom }]}>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {action ? (
        <AddButton
          flush={false}
          label={width < shortLabelBelow ? (action.shortLabel ?? action.label) : action.label}
          onPress={action.onPress}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  // The action follows the title closely instead of drifting to the far edge of the column
  title: { flexShrink: 1 },
});
