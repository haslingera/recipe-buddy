import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadow } from '@/theme';

import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';

type Props = {
  label: string;
  onPress: () => void;
  /** Floats in the bottom right corner unless overridden (the catalog shows it inline). */
  style?: StyleProp<ViewStyle>;
};

/** The round main button of a screen, e.g. to add a recipe. */
export function Fab({ label, onPress, style }: Props) {
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={withTap(onPress)}
      style={(state) => [styles.fab, style, states[interaction(state) ?? 'idle']]}
    >
      <Plus size={30} color={colors.onAccent} strokeWidth={2.4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 40,
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.raised,
  },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.accentHover },
  pressed: { backgroundColor: colors.accentPressed },
});
