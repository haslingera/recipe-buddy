import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts, motion } from '@/theme';

import { withTap } from './haptics';
import { CaretDownIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { fillStyle, useFills } from './surface';
import { Text } from './Text';
import { useToggleValue } from './useToggleValue';

type Props = {
  /** What the line says, e.g. "Ticked off · 3". */
  label: string;
  open: boolean;
  onToggle: () => void;
  /** The action at the end, e.g. "Clear": shown folded or not. */
  action?: { label: string; onPress: () => void };
};

/**
 * The line that folds a part of a list away, e.g. what was ticked off: the whole line (44px) is one button that shows
 * or hides it, with a caret that turns over as it opens (`motion.base`). An action can sit at its end, as an accent
 * word with its own 44px room, e.g. "Clear". The text starts where the rows' text starts.
 */
export function FoldLine({ label, open, onToggle, action }: Props) {
  const fills = useFills();
  const turn = useToggleValue(open, motion.base, open, true);
  return (
    <View style={styles.line}>
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={label}
        onPress={withTap(onToggle)}
        style={(state) => [styles.toggle, fillStyle(interaction(state), fills)]}
      >
        <Text variant="body" color={colors.muted} numberOfLines={1}>
          {label}
        </Text>
        <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
          <CaretDownIcon size={18} color={colors.muted} />
        </Animated.View>
      </Pressable>
      {action ? (
        <Pressable
          {...instantPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={withTap(action.onPress)}
          style={(state) => [styles.action, fillStyle(interaction(state), fills)]}
        >
          <Text variant="body" style={styles.actionText} numberOfLines={1}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const height = 44;
const corners = 15;

const styles = StyleSheet.create({
  // Pulled out by the toggle's padding, so its text lines up with the rows' and the action ends at the content's edge
  line: { flexDirection: 'row', alignItems: 'stretch', minHeight: height, marginStart: -6, marginEnd: -14 },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6, borderRadius: corners },
  action: { justifyContent: 'center', paddingHorizontal: 14, borderRadius: corners },
  actionText: { color: colors.accent, fontFamily: fonts.bodySemiBold },
});
