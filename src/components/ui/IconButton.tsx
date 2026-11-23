import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, type View } from 'react-native';

import { colors, radius } from '@/theme';

import { instantPress, interaction } from './interaction';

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

/** A frameless icon button, e.g. in the header or next to a form row. */
export function IconButton({ icon: Icon, label, onPress, tone = 'default', ref }: Props) {
  return (
    <Pressable
      {...instantPress}
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={(state) => [styles.button, states[interaction(state) ?? 'idle']]}
    >
      <Icon size={iconSize} color={tone === 'muted' ? colors.muted : colors.text} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Round even without a frame, so the keyboard focus ring is round too
  button: { width: size, height: size, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.hoverFill },
  pressed: { backgroundColor: colors.pressedFill },
});

/** Size of the button and of the icon in it, so a header can line the icon up with the content. */
IconButton.size = size;
IconButton.iconSize = iconSize;
