import { Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, controlHeight, disabledOpacity, fonts, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Accessible name of the number field. */
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  min?: number;
  max?: number;
};

const buttonSize = controlHeight;

/** A whole number with − and + buttons. The number in the middle is a field too, so it can be typed. */
export function Stepper({ value, onChange, label, decreaseLabel, increaseLabel, min = 1, max = 99 }: Props) {
  // What is being typed, while the field has focus. Otherwise the field shows the value itself.
  const [typed, setTyped] = useState<string | null>(null);

  function parse(input: string): number | null {
    const number = parseInt(input, 10);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : null;
  }

  return (
    <View style={styles.row}>
      <StepButton
        icon={Minus}
        label={decreaseLabel}
        disabled={value !== null && value <= min}
        onPress={() => {
          setTyped(null);
          onChange(Math.max(min, (value ?? min + 1) - 1));
        }}
      />
      <TextInput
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
        style={styles.input}
      />
      <StepButton
        icon={Plus}
        label={increaseLabel}
        disabled={value !== null && value >= max}
        onPress={() => {
          setTyped(null);
          onChange(Math.min(max, (value ?? min - 1) + 1));
        }}
      />
    </View>
  );
}

function StepButton({ icon: Icon, label, disabled, onPress }: { icon: LucideIcon; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={(state) => [styles.button, states[interaction(state) ?? 'idle'], disabled && styles.disabled]}
    >
      <Icon size={20} color={colors.text} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  button: {
    width: buttonSize,
    height: buttonSize,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    width: 56,
    height: buttonSize,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    textAlign: 'center',
    fontFamily: fonts.bodySemiBold,
    fontSize: 17,
    color: colors.text,
    padding: 0,
  },
  disabled: { opacity: disabledOpacity },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.hoverFill },
  pressed: { backgroundColor: colors.pressedFill },
});
