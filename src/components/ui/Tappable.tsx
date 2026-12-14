import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { radius } from '@/theme';

import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';
import { fillStyle, useFills } from './surface';
import { controlMetrics, type ControlSize } from './size';

type Props = {
  children: ReactNode;
  onPress: () => void;
  /** Accessible name, e.g. "Edit ingredient flour". */
  label: string;
  /** small: for dense lists. As tall as a small Button. */
  size?: ControlSize;
  /** false when the row around it shows the hover itself (see hoverGroup). The pressed fill stays. */
  hoverFill?: boolean;
  /** For a control that shows or hides something: whether it is shown (read out as expanded or collapsed). */
  expanded?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Makes a piece of content tappable, as a pill like the buttons: one control height tall, with room around the
 * content for the hover and pressed fill. `Tappable.inset` is that room on each side, for pulling the content back
 * onto the left edge of the screen's content.
 */
export function Tappable({ children, onPress, label, size = 'default', hoverFill = true, expanded, style }: Props) {
  const { height, hitSlop } = controlMetrics(size);
  const fills = useFills();

  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={expanded}
      onPress={withTap(onPress)}
      hitSlop={hitSlop}
      style={(state) => {
        const current = interaction(state);
        return [styles.base, { minHeight: height }, style, current === 'hovered' && !hoverFill ? null : fillStyle(current, fills)];
      }}
    >
      {children}
    </Pressable>
  );
}

const inset = 14;

Tappable.inset = inset;

const styles = StyleSheet.create({
  base: { justifyContent: 'center', paddingHorizontal: inset, borderRadius: radius.pill },
});

