import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, controlHeight, disabledOpacity, fonts, pressedOpacity, radius, spacing } from '@/theme';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'text';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: the one main action of a screen. secondary: other actions. text: small inline actions. */
  variant?: ButtonVariant;
  icon?: LucideIcon;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', icon: Icon, disabled, style }: Props) {
  const color = variant === 'primary' ? colors.onAccent : variant === 'secondary' ? colors.text : colors.accent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {Icon ? <Icon size={variant === 'text' ? 18 : 20} color={color} strokeWidth={2.2} /> : null}
      <Text style={[styles.label, styles[`${variant}Label`]]} color={color}>
        {label}
      </Text>
    </Pressable>
  );
}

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
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  // A secondary button without the frame, so both have the same shape (and focus ring)
  text: {
    alignSelf: 'flex-start',
    minHeight: controlHeight,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
  },
  label: { fontFamily: fonts.bodySemiBold },
  primaryLabel: { fontSize: 17, lineHeight: 22 },
  secondaryLabel: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 21 },
  textLabel: { fontSize: 15, lineHeight: 20 },
  pressed: { opacity: pressedOpacity },
  disabled: { opacity: disabledOpacity },
});
