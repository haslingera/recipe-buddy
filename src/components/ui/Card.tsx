import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';
import { SurfaceContext } from './surface';

type Props = {
  children: ReactNode;
  /** Makes the whole card tappable. */
  onPress?: () => void;
  accessibilityRole?: 'link' | 'button';
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, onPress, accessibilityRole = 'button', style }: Props) {
  if (!onPress) {
    return (
      <View style={[styles.card, style]}>
        <SurfaceContext.Provider value="raised">{children}</SurfaceContext.Provider>
      </View>
    );
  }

  return (
    <Pressable
      {...instantPress}
      accessibilityRole={accessibilityRole}
      onPress={onPress}
      style={(state) => [styles.card, style, interaction(state) && styles.active]}
    >
      <SurfaceContext.Provider value="raised">{children}</SurfaceContext.Provider>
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
  // Hovered and pressed: the frame darkens
  active: { borderColor: colors.borderStrong },
});
