import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, type View } from 'react-native';

import { colors, controlHeight, pressedOpacity, radius } from '@/theme';

type Props = {
  icon: LucideIcon;
  /** Accessible name, since there is no visible text. */
  label: string;
  onPress: () => void;
  /** plain: no frame, for headers and rows. outline: a round frame, for standalone buttons. */
  variant?: 'plain' | 'outline';
  /** muted: for secondary actions such as removing a row. */
  tone?: 'default' | 'muted';
  ref?: Ref<ComponentRef<typeof View>>;
};

export function IconButton({ icon: Icon, label, onPress, variant = 'plain', tone = 'default', ref }: Props) {
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.base, variant === 'outline' && styles.outline, pressed && styles.pressed]}
    >
      <Icon size={22} color={tone === 'muted' ? colors.muted : colors.text} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Round even without a frame, so the keyboard focus ring is round too
  base: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  outline: {
    width: controlHeight,
    height: controlHeight,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.text,
  },
  pressed: { opacity: pressedOpacity },
});
