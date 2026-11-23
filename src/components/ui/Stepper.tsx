import { Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { useState, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, controlHeight, disabledOpacity, fonts, radius } from '@/theme';

import { insetFocusRing } from './focusRing';
import { fillStyle, fillsFor } from './surface';
import { instantPress, interaction, keyOf, noAutofill } from './interaction';
import type { TextFieldRef } from './TextField';

// This sits on a cream surface, where a lighter hover would not show
const raised = fillsFor('raised');

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Accessible name of the number field. */
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  min?: number;
  max?: number;
  /** Enter in the number field, e.g. to move on to the next field. */
  onEnter?: () => void;
  ref?: Ref<TextFieldRef>;
};

// The frame is one control height tall; its three parts fill it edge to edge
const border = 1.5;
const segmentWidth = 44;
const frameProps = Platform.OS === 'web' ? ({ dataSet: { stepper: 'true' } } as object) : {};

/**
 * A whole number with − and + buttons, in one frame like a text field. The number in the middle is a field too, so
 * it can be typed, and the arrow keys up and down change it.
 */
export function Stepper({ value, onChange, label, decreaseLabel, increaseLabel, min = 1, max = 99, onEnter, ref }: Props) {
  // What is being typed, while the field has focus. Otherwise the field shows the value itself.
  const [typed, setTyped] = useState<string | null>(null);

  function parse(input: string): number | null {
    const number = parseInt(input, 10);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : null;
  }

  function step(delta: 1 | -1) {
    setTyped(null);
    onChange(delta > 0 ? Math.min(max, (value ?? min - 1) + 1) : Math.max(min, (value ?? min + 1) - 1));
  }

  return (
    <View {...frameProps} style={styles.frame}>
      <StepButton icon={Minus} label={decreaseLabel} disabled={value !== null && value <= min} onPress={() => step(-1)} />
      <TextInput
        {...noAutofill}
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
        onKeyPress={(event) => {
          if (Platform.OS !== 'web') return;
          const { key, mod } = keyOf(event);
          if (key === 'ArrowUp' || key === 'ArrowDown') {
            event.preventDefault();
            step(key === 'ArrowUp' ? 1 : -1);
          } else if (key === 'Enter' && !mod && onEnter) {
            event.preventDefault();
            onEnter();
          }
        }}
        style={styles.input}
      />
      <StepButton icon={Plus} label={increaseLabel} disabled={value !== null && value >= max} onPress={() => step(1)} />
    </View>
  );
}

function StepButton({ icon: Icon, label, disabled, onPress }: { icon: LucideIcon; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      {...insetFocusRing}
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={(state) => [styles.button, fillStyle(interaction(state), raised), disabled && styles.disabled]}
    >
      <Icon size={20} color={colors.text} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    alignItems: 'center',
    height: controlHeight,
    // The buttons are plain segments; the frame clips their hover fill to its rounded corners
    overflow: 'hidden',
    borderRadius: radius.small,
    borderWidth: border,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // Stretched to the frame, whatever the screen makes of its 1.5px border, so no sliver of background shows
  button: { width: segmentWidth, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  input: {
    width: segmentWidth,
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: fonts.bodySemiBold,
    fontSize: 17,
    color: colors.text,
    padding: 0,
  },
  disabled: { opacity: disabledOpacity },
});

