import { useState, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, disabledOpacity, fonts, radius } from '@/theme';

import { caret } from './caret';
import { insetFocusRing } from './focusRing';
import { type Icon, MinusIcon, PlusIcon } from './icons';
import { fillStyle, useFills } from './surface';
import { haptics } from './haptics';
import { instantPress, interaction, keyOf, noAutofill, oneLine, oneLineStyle } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { Text } from './Text';
import type { TextFieldRef } from './TextField';

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Accessible name of the number field. */
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  min?: number;
  max?: number;
  /** Small is as tall as a small button, e.g. beside a heading. */
  size?: ControlSize;
  /** Enter in the number field, e.g. to move on to the next field. */
  onEnter?: () => void;
  /** How much one press changes the value. 1 by default. */
  step?: number;
  /**
   * Writes the value, e.g. as "1½". With it the middle is a plain label, not a field to type in: for values that aren't
   * whole numbers.
   */
  format?: (value: number) => string;
  ref?: Ref<TextFieldRef>;
};

// The frame is one control height (or small control height) tall; its three parts fill it edge to edge
const border = 1.5;
const segmentWidths: Record<ControlSize, number> = { default: 44, small: 32 };
/**
 * A web textarea (`oneLine`) starts its text at the top, where an input centers it: one line of the font's own height,
 * as in an input, centered in the frame by the layout. The same padding above and below keeps it there and makes
 * nearly the whole height a place to tap.
 */
function webInput(size: ControlSize) {
  return { alignSelf: 'center' as const, paddingVertical: Math.floor((controlMetrics(size).height - 2 * border - 24) / 2) };
}
const frameProps = Platform.OS === 'web' ? ({ dataSet: { stepper: 'true' } } as object) : {};

/**
 * A whole number with − and + buttons, in one frame like a text field. The number in the middle is a field too, so
 * it can be typed, and the arrow keys up and down change it.
 */
export function Stepper({ value, onChange, label, decreaseLabel, increaseLabel, min = 1, max = 99, size = 'default', onEnter, step: stepSize = 1, format, ref }: Props) {
  // What is being typed, while the field has focus. Otherwise the field shows the value itself.
  const [typed, setTyped] = useState<string | null>(null);

  function parse(input: string): number | null {
    const number = parseInt(input, 10);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : null;
  }

  function step(delta: 1 | -1) {
    setTyped(null);
    onChange(delta > 0 ? Math.min(max, (value ?? min - stepSize) + stepSize) : Math.max(min, (value ?? min + stepSize) - stepSize));
  }

  function keyPress(event: Parameters<NonNullable<TextInputProps['onKeyPress']>>[0]) {
    if (Platform.OS !== 'web') return;
    const { key, mod } = keyOf(event);
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      step(key === 'ArrowUp' ? 1 : -1);
    } else if (key === 'Enter' && !mod && onEnter) {
      event.preventDefault();
      onEnter();
    }
  }

  return (
    <View {...frameProps} style={[styles.frame, { height: controlMetrics(size).height }]}>
      <StepButton size={size} icon={MinusIcon} label={decreaseLabel} disabled={value !== null && value <= min} onPress={() => step(-1)} />
      {format ? (
        <View accessibilityLabel={label} style={[styles.label, { width: segmentWidths[size] }]}>
          <Text style={[styles.value, size === 'small' && styles.inputSmall]}>{value === null ? '' : format(value)}</Text>
        </View>
      ) : (
        <TextInput
          {...noAutofill}
          {...caret}
          ref={ref}
          accessibilityLabel={label}
          value={typed ?? (value === null ? '' : String(value))}
          onChangeText={(input) => {
            const digits = input.replace(/\D/g, '').slice(0, 2);
            setTyped(digits);
            onChange(parse(digits));
          }}
          // Clearing the field is fine while editing; show the real value again once leaving
          onBlur={() => setTyped(null)}
          keyboardType="number-pad"
          inputMode="numeric"
          selectTextOnFocus
          maxLength={2}
          returnKeyType="next"
          onSubmitEditing={Platform.OS === 'web' ? undefined : onEnter}
          onKeyPress={keyPress}
          {...oneLine({ onKeyPress: keyPress, returnKeyType: 'next' })}
          style={[
            styles.input,
            { width: segmentWidths[size] },
            size === 'small' && styles.inputSmall,
            oneLineStyle,
            Platform.OS === 'web' && webInput(size),
          ]}
        />
      )}
      <StepButton size={size} icon={PlusIcon} label={increaseLabel} disabled={value !== null && value >= max} onPress={() => step(1)} />
    </View>
  );
}

type StepButtonProps = { size: ControlSize; icon: Icon; label: string; disabled: boolean; onPress: () => void };

function StepButton({ size, icon: IconComponent, label, disabled, onPress }: StepButtonProps) {
  // Inside a row that is filled while hovered, the buttons take the darker fill for their own hover
  const fills = useFills();
  return (
    <Pressable
      {...insetFocusRing}
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      hitSlop={controlMetrics(size).hitSlop}
      style={(state) => [styles.button, { width: segmentWidths[size] }, fillStyle(interaction(state), fills), disabled && styles.disabled]}
    >
      <IconComponent size={size === 'small' ? controlMetrics(size).inlineIcon : 20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    alignItems: 'center',
    // The buttons are plain segments; the frame clips their hover fill to its rounded corners
    overflow: 'hidden',
    borderRadius: radius.small,
    borderWidth: border,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // Stretched to the frame, whatever the screen makes of its 1.5px border, so no sliver of background shows
  button: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  input: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: fonts.bodySemiBold,
    fontSize: 17,
    color: colors.text,
    padding: 0,
  },
  inputSmall: { fontSize: 15 },
  label: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.text },
  disabled: { opacity: disabledOpacity },
});

