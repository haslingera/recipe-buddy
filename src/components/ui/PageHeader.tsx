import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { controlHeight, spacing, titleGap } from '@/theme';

import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import { useOnSheet } from './RoomyTitle';
import { useCompact, useWindowWidth } from './useCompact';

type Props = {
  title: string;
  /** Makes the title a button that opens a choice, like the overview's collections (`BarTitleButton` on a phone). */
  titleMenu?: TitleMenu;
  /** The title is in the navigation bar on a phone, so there is nothing to show; this shows it anyway (the catalog). */
  forceShow?: boolean;
  /** A control right beside the title (the page's "⋯" menu). On a phone, where the title is in the navigation bar, the page puts it there instead. */
  trailing?: ReactNode;
  /** A control at the far end of the title's line, the content's right edge (a form's Save button from 640px). */
  action?: ReactNode;
};

/**
 * The large title of a page, in the content (the navigation bar above it stays without a title; on a phone the title is in the bar instead and this renders nothing). Put it first in the
 * content, with `spacing.m` between the content's blocks, so every page has the same room under its title.
 */
export function PageHeader({ title, titleMenu, forceShow, trailing, action }: Props) {
  const width = useWindowWidth();
  const compact = useCompact();
  // On a tab page's card the title stands above the card instead (`Screen roomy`)
  const onSheet = useOnSheet();

  // The same height on every page, so the title sits at the same height everywhere
  const bottom = titleGap(width);
  if ((compact || onSheet) && !forceShow) return null;

  return (
    <View style={[styles.header, { minHeight: controlHeight + bottom, paddingBottom: bottom }]}>
      {/* The catalog's specimens are not the catalog's own title */}
      <LargeTitle title={title} watch={!forceShow} menu={titleMenu} trailing={trailing} style={styles.title} />
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  title: { flex: 1 },
});
