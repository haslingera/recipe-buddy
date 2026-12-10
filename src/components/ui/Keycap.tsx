import { StyleSheet, View } from 'react-native';

import { colors, fonts } from '@/theme';

import { Text } from './Text';

type Props = {
  /** The key's name as printed on it, e.g. "return" or "tab" (not translated: the keys say it in English). */
  label: string;
};

/**
 * A key of a real keyboard, small and quiet: says which key does what beside a suggestion ("tab" takes it, "return"
 * adds what was typed). Only shown where there is such a keyboard (`useKeyboardKind`).
 */
export function Keycap({ label }: Props) {
  return (
    <View style={styles.cap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={styles.label} color={colors.muted}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cap: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderBottomWidth: 2,
    borderRadius: 5,
    paddingHorizontal: 5,
    backgroundColor: colors.background,
  },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 18 },
});
