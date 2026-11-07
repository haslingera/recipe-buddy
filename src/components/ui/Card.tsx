import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, pressedOpacity, radius, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  /** Makes the whole card tappable. */
  onPress?: () => void;
  accessibilityRole?: 'link' | 'button';
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, onPress, accessibilityRole = 'button', style }: Props) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      onPress={onPress}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 18,
    gap: spacing.xs,
  },
  pressed: { opacity: pressedOpacity },
});
