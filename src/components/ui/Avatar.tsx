import { StyleSheet, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import { Text } from './Text';

// A person's colors, picked by their name so the same person always looks the same: the app's four warm tones
const tones = [
  { fill: colors.accent, text: colors.onAccent },
  { fill: colors.green, text: colors.onAccent },
  { fill: colors.mustard, text: colors.text },
  { fill: colors.peach, text: colors.text },
];

function toneOf(name: string) {
  let sum = 0;
  for (const char of name) sum = (sum * 31 + char.codePointAt(0)!) % 9973;
  return tones[sum % tones.length];
}

const sizes = { small: 28, default: 40 };

type Props = {
  /** The person's name; the circle shows its first letter. An empty name shows a question mark. */
  name: string;
  size?: keyof typeof sizes;
};

/** A person in the app: the first letter of their name in a colored circle. Only visual; say the name beside it. */
export function Avatar({ name, size = 'default' }: Props) {
  const diameter = sizes[size];
  const tone = toneOf(name);
  const letter = [...name.trim()][0]?.toLocaleUpperCase() ?? '?';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: tone.fill }]}
    >
      <Text style={[styles.letter, { fontSize: diameter * 0.45, lineHeight: diameter * 0.6 }]} color={tone.text}>
        {letter}
      </Text>
    </View>
  );
}

/** A few people at once, their circles overlapping (the first on top), like the people in a shared collection. */
export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  return (
    <View style={styles.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {names.slice(0, max).map((name, index) => (
        <View key={index} style={[styles.ring, index > 0 && styles.overlap, { zIndex: max - index }]}>
          <Avatar name={name} size="small" />
        </View>
      ))}
    </View>
  );
}

/** The people of a shared collection and a line about them, under the overview's title: "With Lena · 24 recipes". */
export function PeopleLine({ names, text }: { names: string[]; text: string }) {
  return (
    <View style={styles.line}>
      <AvatarStack names={names} />
      <Text variant="hint" style={styles.lineText}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  lineText: { flex: 1 },
  circle: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.bodySemiBold, textAlign: 'center' },
  stack: { flexDirection: 'row' },
  // A ring in the page's color sets overlapping circles apart
  ring: { borderRadius: 16, borderWidth: 2, borderColor: colors.background },
  overlap: { marginLeft: -10 },
});
