import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { controlHeight, spacing } from '@/theme';

import { AddButton } from './AddButton';
import { IconButton } from './IconButton';
import type { Icon } from './icons';
import { Text } from './Text';

// Narrower than this, the action takes its short label so the title keeps its line
const shortLabelBelow = 480;

type Props = {
  title: string;
  /** Adds something to what the page lists, at the right end of the title's line. `shortLabel` is for a narrow window. */
  action?: { label: string; shortLabel?: string; onPress: () => void };
  /** A quiet icon button before the action (or at the end if there is none), e.g. the settings on the overview. */
  secondary?: { icon: Icon; label: string; onPress: () => void };
};

// An icon button has empty space around its icon; the last one gives it up so the icon ends on the content's edge
const endHang = (IconButton.size - IconButton.iconSize) / 2;

/**
 * The large title of a page, in the content (the navigation bar above it stays without a title). Put it first in the
 * content, with `spacing.m` between the content's blocks, so every page has the same room under its title.
 */
export function PageHeader({ title, action, secondary }: Props) {
  const { width } = useWindowDimensions();

  return (
    <View style={styles.header}>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {secondary ? (
        <View style={!action && styles.last}>
          <IconButton icon={secondary.icon} label={secondary.label} onPress={secondary.onPress} />
        </View>
      ) : null}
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
  // As tall as a button with or without one, so the title sits at the same height on every page
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: controlHeight + spacing.m, paddingBottom: spacing.m },
  title: { flex: 1, marginEnd: spacing.s },
  last: { marginEnd: -endHang },
});
