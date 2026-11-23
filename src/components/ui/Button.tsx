import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, type StyleProp, type View, type ViewStyle } from 'react-native';

import { colors, controlHeight, disabledOpacity, fonts, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'text';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: the one main action of a screen. secondary: other actions. text: small inline actions. */
  variant?: ButtonVariant;
  icon?: LucideIcon;
  disabled?: boolean;
  /** A quiet note at the right end of a primary button, e.g. a keyboard shortcut like "⌘ Enter". */
  hint?: string;
  style?: StyleProp<ViewStyle>;
  /** To move the focus to the button, e.g. after the last field of a form. */
  ref?: Ref<ComponentRef<typeof View>>;
};

export function Button({ label, onPress, variant = 'primary', icon: Icon, disabled, hint, style, ref }: Props) {
  const color = variant === 'primary' ? colors.onAccent : variant === 'secondary' ? colors.text : colors.accent;

  return (
    <Pressable
      {...instantPress}
      ref={ref}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={(state) => {
        const current = interaction(state);
        return [
          styles.base,
          styles[variant],
          current && styles[`${variant}${current === 'pressed' ? 'Pressed' : 'Hovered'}`],
          hint && variant === 'primary' && styles.withHint,
          disabled && styles.disabled,
          style,
        ];
      }}
    >
      {Icon ? <Icon size={variant === 'primary' ? 20 : 18} color={color} strokeWidth={2.2} /> : null}
      <Text style={[styles.label, styles[`${variant}Label`]]} color={color}>
        {label}
      </Text>
      {hint && variant === 'primary' ? (
        <Text color={color} style={styles.hint}>
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

const outlineWidth = 1.5;
const sidePadding = 20;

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
  label: { fontFamily: fonts.bodySemiBold },
  primaryLabel: { fontSize: 17, lineHeight: 22 },
  // With a hint, the label goes left and the hint right, so a long label can't run into it
  withHint: { justifyContent: 'space-between' },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, opacity: 0.7 },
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
