import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

import { Text } from './Text';

export type ChipTone = 'neutral' | 'mustard' | 'peach' | 'green' | 'quiet';

const backgrounds: Record<ChipTone, string> = {
  neutral: colors.surface,
  mustard: colors.mustard,
  peach: colors.peach,
  green: colors.green,
  // A recipe's tags: there, but not asking to be looked at
  quiet: colors.track,
};

/** A small label for facts such as time or servings, or a recipe's tags (`quiet`). */
export function Chip({ label, tone = 'neutral' }: { label: string; tone?: ChipTone }) {
  return (
    <View style={[styles.chip, { backgroundColor: backgrounds[tone] }, tone === 'neutral' && styles.outlined]}>
      <Text variant="label" color={tone === 'green' ? colors.onAccent : colors.text} style={styles.text}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill },
  outlined: { borderWidth: 1.5, borderColor: colors.border, paddingVertical: 5.5 },
  text: { fontSize: 13, lineHeight: 18 },
});
