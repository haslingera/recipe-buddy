import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, controlHeight, radius } from '@/theme';

import { instantPress, interaction } from './interaction';

type Props = {
  children: ReactNode;
  onPress: () => void;
  /** Accessible name, e.g. "Edit ingredient flour". */
  label: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Makes a piece of content tappable, as a pill like the buttons: one control height tall, with room around the
 * content for the hover and pressed fill. `Tappable.inset` is that room on each side, for pulling the content back
 * onto the left edge of the screen's content.
 */
export function Tappable({ children, onPress, label, style }: Props) {
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={(state) => [styles.base, style, states[interaction(state) ?? 'idle']]}
    >
      {children}
    </Pressable>
  );
}

const inset = 14;

Tappable.inset = inset;

const styles = StyleSheet.create({
  base: { minHeight: controlHeight, justifyContent: 'center', paddingHorizontal: inset, borderRadius: radius.pill },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.hoverFill },
  pressed: { backgroundColor: colors.pressedFill },
});
