import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, textStyles } from '@/theme';

import { Keycap } from './Keycap';
import { Text } from './Text';

type Props = {
  /** What is typed, which the field over this shows: here it only keeps its room. */
  value: string;
  /** The rest of the name it could become. */
  ghost: string;
  /** The key that takes it, as printed on it ("tab"). */
  keyLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Lies on the text of a field being typed in (`ListLine`, `TextField`): the rest of a name, faint, right where the typing ends, and the key that takes it. */
export function GhostText({ value, ghost, keyLabel, style }: Props) {
  return (
    <View pointerEvents="none" style={[styles.row, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Text style={styles.text} numberOfLines={1}>
        <Text style={styles.hidden}>{value}</Text>
        {ghost}
      </Text>
      {keyLabel ? <Keycap label={keyLabel} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { ...textStyles.body, flexShrink: 1, color: colors.borderStrongPressed, includeFontPadding: false },
  hidden: { color: 'transparent' },
});
