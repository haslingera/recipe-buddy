import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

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
   * Text buttons only. Pulls the button left so the icon's circle sits on the content's left edge, in line with the
   * headings and the numbers of the list above it. Use it on the first button of a line.
   */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', icon: Icon, disabled, flush, style }: Props) {
  const color = variant === 'primary' ? colors.onAccent : variant === 'secondary' ? colors.text : colors.accent;
  // A text button with an icon shows the icon in a circle as big as a StepNumber
  const badged = variant === 'text' && Icon !== undefined;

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
          badged && styles.badged,
          badged && flush && styles.flush,
          style,
        ];
      }}
    >
      {Icon ? (
        badged ? (
          <View style={styles.badge}>
            <Icon size={iconSize} color={color} strokeWidth={2.2} />
          </View>
        ) : (
          <Icon size={variant === 'primary' ? 20 : iconSize} color={color} strokeWidth={2.2} />
        )
      ) : null}
      <Text style={[styles.label, styles[`${variant}Label`]]} color={color}>
        {label}
      </Text>
    </Pressable>
  );
}

const outlineWidth = 1.5;
const sidePadding = 20;
const iconSize = 18;
const badgeInset = (controlHeight - StepNumber.size) / 2;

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
  // The badge sits in the round end of the pill with the same margin all around
  badged: { paddingStart: badgeInset },
  flush: { marginStart: -badgeInset },
  badge: {
    width: StepNumber.size,
    height: StepNumber.size,
    borderRadius: StepNumber.size / 2,
    backgroundColor: colors.accentPressedFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
