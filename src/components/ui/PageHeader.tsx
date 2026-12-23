import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { controlHeight, pageSide, spacing, textStyles, titleGap, titlePlace } from '@/theme';

import { FadeUnderLine, LargeTitle, type TitleMenu } from './CollapsingTitle';
import { Text } from './Text';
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
  /**
   * What introduces a page under its back-to line (`Screen header`), on the frame: shown at every width, without room
   * of its own under it (the sheet's gap follows), what is beside the title by its first line.
   */
  introduced?: boolean;
  /** A line under the title (a cookbook's description), 4px under its line, as a line under a name. */
  description?: string | null;
};

/**
 * The large title of a page, in the content (the navigation bar above it stays without a title; on a phone the title is in the bar instead and this renders nothing). Put it first in the
 * content, with `spacing.m` between the content's blocks, so every page has the same room under its title.
 */
export function PageHeader({ title, titleMenu, forceShow, trailing, action, introduced, description }: Props) {
  const width = useWindowWidth();
  const compact = useCompact();

  // The same height on every page, so the title sits at the same height everywhere
  const bottom = titleGap(width);
  if (compact && !forceShow && !introduced) return null;

  const line = description ? (
    <Text variant="hint" style={styles.description}>
      {description}
    </Text>
  ) : null;
  if (introduced) {
    // The page leaves its side room above the sheet's edge; under a title it is `titlePlace`'s
    const place = titlePlace(width);
    const under = (description ? place.underHint : place.under) - pageSide(width);
    return (
      <View style={{ marginBottom: under }}>
        <View style={[styles.header, styles.introduced]}>
          <LargeTitle title={title} watch={!forceShow} menu={titleMenu} trailing={trailing} style={styles.title} />
          {/* Fades out with the title under the back-to line, so the bar never cuts it */}
          {action ? (
            <View style={styles.beside}>
              <FadeUnderLine>{action}</FadeUnderLine>
            </View>
          ) : null}
        </View>
        {line}
      </View>
    );
  }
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
  introduced: { alignItems: 'flex-start' },
  // Taller than the title's line, it gives that room back above and below, centred on the first line
  beside: { marginVertical: (textStyles.title.lineHeight - controlHeight) / 2 },
  description: { marginTop: spacing.xs },
});
