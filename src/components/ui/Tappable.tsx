import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius } from '@/theme';

import { instantPress, interaction } from './interaction';

type Props = {
  children: ReactNode;
  onPress: () => void;
  /** Accessible name, e.g. "Edit ingredient flour". */
  label: string;
  style?: StyleProp<ViewStyle>;
};

/** Makes a piece of content tappable, with a comfortable hit area and the hover and pressed fill of the kit. */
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

const styles = StyleSheet.create({
  base: { minHeight: 44, justifyContent: 'center', borderRadius: radius.small },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.hoverFill },
  pressed: { backgroundColor: colors.pressedFill },
});
