import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, controlHeight, disabledOpacity, fonts, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';
import { StepNumber } from './StepNumber';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'text';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: the one main action of a screen. secondary: other actions. text: small inline actions. */
  variant?: ButtonVariant;
  icon?: LucideIcon;
  disabled?: boolean;
  /**
   * Text buttons only. Hangs the button's side padding outside its box, so the icon lines up with the numbers of a
   * list above it (the center of a StepNumber) instead of being indented. Needs about 15px of room on its left.
   */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', icon: Icon, disabled, flush, style }: Props) {
  const color = variant === 'primary' ? colors.onAccent : variant === 'secondary' ? colors.text : colors.accent;

  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={(state) => {
        const current = interaction(state);
        return [
          styles.base,
          styles[variant],
          current && styles[`${variant}${current === 'pressed' ? 'Pressed' : 'Hovered'}`],
          disabled && styles.disabled,
          flush && variant === 'text' && styles.flush,
          style,
        ];
      }}
    >
      {Icon ? <Icon size={variant === 'primary' ? 20 : iconSize} color={color} strokeWidth={2.2} /> : null}
      <Text style={[styles.label, styles[`${variant}Label`]]} color={color}>
        {label}
      </Text>
    </Pressable>
  );
}

const outlineWidth = 1.5;
const sidePadding = 20;
const iconSize = 18;

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s },
  primary: {
    alignSelf: 'stretch',
    minHeight: controlHeight,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  secondary: {
    alignSelf: 'flex-start',
    minHeight: controlHeight,
    // The frame takes its width out of the padding, so it is as big as a text button
    paddingHorizontal: sidePadding - outlineWidth,
    borderRadius: radius.pill,
    borderWidth: outlineWidth,
    borderColor: colors.borderStrong,
  },
  // A secondary button without the frame, so both have the same shape (and focus ring)
  text: {
    alignSelf: 'flex-start',
    minHeight: controlHeight,
    paddingHorizontal: sidePadding,
    borderRadius: radius.pill,
  },
  // The icon is centered in a StepNumber-wide column
  flush: { marginStart: -(sidePadding - (StepNumber.size - iconSize) / 2) },
  label: { fontFamily: fonts.bodySemiBold },
  primaryLabel: { fontSize: 17, lineHeight: 22 },
  // secondary and text share one label, so both buttons are the same size
  secondaryLabel: { fontSize: 15, lineHeight: 20 },
  textLabel: { fontSize: 15, lineHeight: 20 },
  primaryHovered: { backgroundColor: colors.accentHover },
  primaryPressed: { backgroundColor: colors.accentPressed },
  secondaryHovered: { backgroundColor: colors.hoverFill, borderColor: colors.muted },
  secondaryPressed: { backgroundColor: colors.pressedFill, borderColor: colors.muted },
  textHovered: { backgroundColor: colors.accentHoverFill },
  textPressed: { backgroundColor: colors.accentPressedFill },
  disabled: { opacity: disabledOpacity },
});
