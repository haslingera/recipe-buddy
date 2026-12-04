import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { controlHeight, spacing, titleGap } from '@/theme';

import { Button } from './Button';
import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import { PlusIcon } from './icons';
import { useCompact } from './useCompact';

// Narrower than this, the action takes its short label so the title keeps its line
const shortLabelBelow = 480;

type Props = {
  title: string;
  /** Adds something to what the page lists, at the right end of the title's line. `shortLabel` is for a narrow window. */
  action?: { label: string; shortLabel?: string; onPress: () => void };
  /** Makes the title a button that opens a choice, like the overview's collections (`BarTitleButton` on a phone). */
  titleMenu?: TitleMenu;
  /** The title is in the navigation bar on a phone, so there is nothing to show; this shows it anyway (the catalog). */
  forceShow?: boolean;
};

/**
 * The large title of a page, in the content (the navigation bar above it stays without a title; on a phone the title is in the bar instead and this renders nothing). Put it first in the
 * content, with `spacing.m` between the content's blocks, so every page has the same room under its title.
 */
export function PageHeader({ title, titleMenu, action, forceShow }: Props) {
  const { width } = useWindowDimensions();
  const compact = useCompact();

  // The same height with or without the action, so the title sits at the same height on every page
  const bottom = titleGap(width);
  if (compact && !forceShow) return null;

  return (
    <View style={[styles.header, { minHeight: controlHeight + bottom, paddingBottom: bottom }]}>
      {/* The catalog's specimens are not the catalog's own title */}
      <LargeTitle title={title} watch={!forceShow} menu={titleMenu} style={styles.title} />
      {action ? (
        // A solid button, so adding reads as the page's main action
        <Button
          variant="primary"
          size="small"
          fit
          icon={PlusIcon}
          label={width < shortLabelBelow ? (action.shortLabel ?? action.label) : action.label}
          onPress={action.onPress}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  title: { flex: 1 },
  action: { alignSelf: 'center' },
});
