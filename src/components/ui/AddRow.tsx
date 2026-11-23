import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { instantPress, interaction } from './interaction';
import { StepNumber } from './StepNumber';
import { Text } from './Text';

/** "+ Add …" at the end of a list. The plus sits in the same column as the numbers of the rows above it. */
export function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => [styles.row, states[interaction(state) ?? 'idle']]}
    >
      <View style={styles.icon}>
        <Plus size={20} color={colors.accent} strokeWidth={2.4} />
      </View>
      <Text variant="bodyStrong" color={colors.accent}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: 44,
    paddingEnd: spacing.l,
    borderRadius: radius.pill,
  },
  icon: { width: StepNumber.size, alignItems: 'center' },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.accentHoverFill },
  pressed: { backgroundColor: colors.accentPressedFill },
});
