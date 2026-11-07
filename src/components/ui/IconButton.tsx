import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, type View } from 'react-native';

import { colors, pressedOpacity, radius } from '@/theme';

type Props = {
  icon: LucideIcon;
  /** Accessible name, since there is no visible text. */
  label: string;
  onPress: () => void;
  /** muted: for secondary actions such as removing a row. */
  tone?: 'default' | 'muted';
  ref?: Ref<ComponentRef<typeof View>>;
};

const size = 44;
const iconSize = 22;

/** Space between the button's edge and its icon; used to line the icon up with content edges. */
export const iconButtonInset = (size - iconSize) / 2;

/** A frameless icon button, e.g. in the header or next to a form row. */
export function IconButton({ icon: Icon, label, onPress, tone = 'default', ref }: Props) {
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon size={iconSize} color={tone === 'muted' ? colors.muted : colors.text} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Round even without a frame, so the keyboard focus ring is round too
  button: { width: size, height: size, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: pressedOpacity },
});
