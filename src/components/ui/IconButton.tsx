import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, type View } from 'react-native';

import { colors, controlHeight, radius, shadow } from '@/theme';

import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';
import { fillStyle, useFills } from './surface';
import { controlMetrics, type ControlSize } from './size';

type Props = {
  icon: LucideIcon;
  /** Accessible name, since there is no visible text. */
  label: string;
  onPress: () => void;
  /** muted: for secondary actions such as removing a row. */
  tone?: 'default' | 'muted';
  /** small: for dense lists. As tall as a small Button. */
  size?: ControlSize;
  /** A raised round button for sitting on top of a photo, where a frameless one would not show. */
  floating?: boolean;
  ref?: Ref<ComponentRef<typeof View>>;
};

/** A frameless icon button, e.g. in the header or next to a form row. As tall as a Button of the same size. */
export function IconButton({ icon: Icon, label, onPress, tone = 'default', size = 'default', floating = false, ref }: Props) {
  const metrics = controlMetrics(size);
  const fills = useFills();

  return (
    <Pressable
      {...instantPress}
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={withTap(onPress)}
      hitSlop={6}
      style={(state) => [
        styles.button,
        { width: metrics.height, height: metrics.height },
        floating && styles.floating,
        fillStyle(interaction(state), fills),
      ]}
    >
      <Icon size={metrics.icon} color={tone === 'muted' ? colors.muted : colors.text} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Round even without a frame, so the keyboard focus ring is round too
  button: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  floating: { backgroundColor: colors.surface, ...shadow.raised },
});


/** Size of a default button and of the icon in it, so a header can line the icon up with the content. */
IconButton.size = controlHeight;
IconButton.iconSize = controlMetrics('default').icon;
