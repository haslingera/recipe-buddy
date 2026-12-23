import { useEffect, useState, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type View, type ViewStyle } from 'react-native';

import { colors, controlHeight, disabledOpacity, fonts, motion, radius, shadow, spacing } from '@/theme';

import { ConfirmIcon } from './ConfirmIcon';
import { withTap } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics, outlineWidth, type ControlSize } from './size';
import { fillStyle, useFills } from './surface';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'text';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: the one main action of a screen. secondary: other actions. text: small inline actions. */
  variant?: ButtonVariant;
  icon?: Icon;
  /** The icon is answered by a drawn check, in the same place (copied, saved). The label stays, so the button keeps its length. */
  confirmed?: boolean;
  disabled?: boolean;
  /** Working on it: a spinner in place of the icon, and the button can't be pressed again meanwhile. */
  busy?: boolean;
  /** A quiet note at the right end of a primary button, e.g. a keyboard shortcut like "⌘ Enter". */
  hint?: string;
  /** A primary button on a dark green band: mustard with dark text, as the band's icons are. */
  onDark?: boolean;
  /** A secondary button on the accent (a timer that is up): a light wash with light text, no frame. */
  inverse?: boolean;
  /** Deletes or ends something: the button is cherry instead of eucalyptus (a primary one filled, a text one its label). */
  destructive?: boolean;
  /** small: for dense lists. See controlMetrics. */
  size?: ControlSize;
  /** A primary button only as wide as its content, at the start of its line, instead of the full width. */
  fit?: boolean;
  /** A secondary or text button as wide as the space it is in, like the stacked choices of a sheet (a primary one always is). */
  wide?: boolean;
  /**
   * Floats over the page, above the tab bar (a cookbook's add button on a phone): lifted with `shadow.chip`, the stronger
   * shadow a dark fill needs to show it floats beside the docked line's softer one.
   */
  floating?: boolean;
  /** A white secondary button right beside a primary one, equal to it (Back beside Next): its label as large, no frame. */
  paired?: boolean;
  /** A text button whose words, not its padding, start on the page's edge. */
  flush?: boolean;
  /** Read out instead of the label where the label alone doesn't say what it does (“Back to Weeknight dinners” for “Weeknight dinners”). */
  accessibilityLabel?: string;
  /** Its label gives way where the button is narrower than it, cut with … (a long step of `BackLine`). */
  shrink?: boolean;
  style?: StyleProp<ViewStyle>;
  /** To move the focus to the button, e.g. after the last field of a form. */
  ref?: Ref<ComponentRef<typeof View>>;
};

export function Button({ label, onPress, variant = 'primary', icon: IconComponent, confirmed, disabled, busy, hint, onDark, inverse, destructive, size = 'default', fit, wide, floating, paired, flush, accessibilityLabel, shrink, style, ref }: Props) {
  const color = inverse ? colors.onAccent : variant === 'primary' ? (onDark ? colors.text : colors.onAccent) : variant === 'secondary' ? colors.text : destructive ? colors.danger : colors.accent;
  const metrics = controlMetrics(size);
  const fills = useFills();
  const small = size === 'small';
  const spinner = useShownAfter(Boolean(busy), motion.busyDelay);

  return (
    <Pressable
      {...instantPress}
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled || busy}
      accessibilityState={{ disabled: disabled || busy, busy }}
      onPress={withTap(onPress)}
      hitSlop={metrics.hitSlop}
      style={(state) => {
        const current = interaction(state);
        return [
          styles.base,
          styles[variant],
          onDark && variant === 'primary' && styles.onDark,
          destructive && variant === 'primary' && styles.destructive,
          current && variant === 'primary' && destructive && styles[current === 'pressed' ? 'destructivePressed' : 'destructiveHovered'],
          current && variant === 'primary' && !destructive && (onDark ? styles[`onDark${current === 'pressed' ? 'Pressed' : 'Hovered'}`] : styles[`primary${current === 'pressed' ? 'Pressed' : 'Hovered'}`]),
          current && variant !== 'primary' && !inverse && fillStyle(current, fills),
          current && variant === 'secondary' && !inverse && styles.secondaryActive,
          inverse && [styles.inverse, current && styles[current === 'pressed' ? 'inversePressed' : 'inverseHovered']],
          small && smallPadding(variant, metrics),
          hint && variant === 'primary' && styles.withHint,
          fit && styles.fit,
          wide && styles.wide,
          floating && styles.floating,
          paired && styles.paired,
          flush && { marginStart: -(small ? metrics.padding : sidePadding) },
          disabled && !busy && styles.disabled,
          style,
        ];
      }}
    >
      {spinner ? (
        <ActivityIndicator size="small" color={color} />
      ) : IconComponent ? (
        <ConfirmIcon icon={IconComponent} size={variant === 'primary' ? (small ? 18 : 20) : metrics.inlineIcon} color={color} confirmed={Boolean(confirmed)} />
      ) : null}
      <Text
        // A label stays on one line: Android can find it too wide for the width it was measured at and push its last
        // word onto a line of its own, out of sight ("Add" for "Add cookbook"; on a full-width button "Add 1" for
        // "Add 1 recipe", which then also sat off center)
        numberOfLines={1}
        style={[styles.label, styles[`${variant}Label`], small && styles.smallLabel, paired && styles.primaryLabel, shrink && styles.shrinkLabel]}
        color={color}
      >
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

/**
 * True once `on` has lasted `delay` ms, false again as soon as it ends. A busy button takes no presses at once but shows
 * its spinner only for a wait that is long enough to notice, so a quick save doesn't flash one before its sheet closes.
 */
function useShownAfter(on: boolean, delay: number) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setShown(true), delay);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [on, delay]);
  return on && shown;
}

const sidePadding = 20;

/** Height and side padding of a small button. The frame of a secondary button takes its width out of the padding. */
function smallPadding(variant: ButtonVariant, metrics: ReturnType<typeof controlMetrics>) {
  const side = variant === 'secondary' ? metrics.padding - outlineWidth : metrics.padding;
  return { minHeight: metrics.height, paddingHorizontal: side };
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s },
  primary: {
    alignSelf: 'stretch',
    minHeight: controlHeight,
    paddingHorizontal: sidePadding,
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
  fit: { alignSelf: 'flex-start' },
  floating: { ...shadow.chip },
  paired: { borderColor: 'transparent' },
  wide: { alignSelf: 'stretch' },
  label: { fontFamily: fonts.bodyMedium },
  shrinkLabel: { flexShrink: 1 },
  smallLabel: { fontSize: 14, lineHeight: 20 },
  primaryLabel: { fontSize: 17, lineHeight: 22 },
  // With a hint, the label goes left and the hint right, so a long label can't run into it
  // The wider gap keeps them apart where the button is only as wide as its content
  withHint: { justifyContent: 'space-between', gap: spacing.l },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, opacity: 0.7 },
  // secondary and text share one label, so both buttons are the same size
  secondaryLabel: { fontSize: 15, lineHeight: 20 },
  textLabel: { fontSize: 15, lineHeight: 20 },
  onDark: { backgroundColor: colors.mustard },
  onDarkHovered: { backgroundColor: colors.mustardHover },
  onDarkPressed: { backgroundColor: colors.mustardPressed },
  destructive: { backgroundColor: colors.danger },
  destructiveHovered: { backgroundColor: colors.dangerHover },
  destructivePressed: { backgroundColor: colors.dangerPressed },
  primaryHovered: { backgroundColor: colors.accentHover },
  primaryPressed: { backgroundColor: colors.accentPressed },
  // The fill comes from the surface (see fillStyle); the frame of a secondary button darkens too
  secondaryActive: { borderColor: colors.muted },
  disabled: { opacity: disabledOpacity },
  inverse: { backgroundColor: colors.onAccentWash, borderColor: 'transparent' },
  inverseHovered: { backgroundColor: colors.onAccentWashHover },
  inversePressed: { backgroundColor: colors.onAccentWashPressed },
});
