import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { controlMetrics } from './size';
import { Text } from './Text';

type Box = { y: number; height: number };

type Props = {
  title: string;
  /**
   * A control at the end of the heading's line, e.g. a switch. It is told whether there was no room for it beside the
   * heading and it went below it, so it can change how it is drawn.
   */
  control?: (below: boolean) => ReactNode;
};

/**
 * A section heading, with an optional control at the end of its line (the heading at the start, the control at the end,
 * the space between). Where the control doesn't fit beside the heading it goes below it. The row is as tall as a small
 * control, so headings with and without a control sit at the same height.
 */
export function HeadingRow({ title, control }: Props) {
  const [heading, setHeading] = useState<Box | null>(null);
  const [controlTop, setControlTop] = useState<number | null>(null);
  // Below the heading once it starts where the heading ends. Beside it, the two overlap in height
  const below = heading !== null && controlTop !== null && controlTop >= heading.y + heading.height - 1;

  return (
    <View style={styles.row}>
      <View onLayout={({ nativeEvent: { layout } }) => setHeading({ y: layout.y, height: layout.height })}>
        <Text variant="heading">{title}</Text>
      </View>
      {control ? <View onLayout={({ nativeEvent: { layout } }) => setControlTop(layout.y)}>{control(below)}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.l,
    rowGap: spacing.xs,
    minHeight: controlMetrics('small').height,
    // The room under the heading, which belongs to it so a control that goes below keeps it too
    marginBottom: spacing.s,
  },
});
