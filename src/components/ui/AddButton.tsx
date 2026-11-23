import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, controlHeight, fonts, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';
import { StepNumber } from './StepNumber';
import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * Pulls the button left so its circle sits on the content's left edge, in line with the headings and the numbers
   * of the list above it. Leave it out for a second button next to the first.
   */
  flush?: boolean;
};

const inset = (controlHeight - StepNumber.size) / 2;

/** "+ Add …" at the end of a list: a plus in a circle as big as a StepNumber, and a label. */
export function AddButton({ label, onPress, flush = true }: Props) {
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => [styles.button, flush && styles.flush, states[interaction(state) ?? 'idle']]}
    >
      <View style={styles.badge}>
        <Plus size={18} color={colors.accent} strokeWidth={2.2} />
      </View>
      <Text color={colors.accent} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The circle sits in the round end of the pill with the same margin all around
  button: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: controlHeight,
    paddingStart: inset,
    paddingEnd: 20,
    borderRadius: radius.pill,
  },
  flush: { marginStart: -inset },
  badge: {
    width: StepNumber.size,
    height: StepNumber.size,
    borderRadius: StepNumber.size / 2,
    backgroundColor: colors.accentPressedFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20 },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.accentHoverFill },
  pressed: { backgroundColor: colors.accentPressedFill },
});
