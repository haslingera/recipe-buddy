import { StyleSheet, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import type { Icon } from './icons';
import { Text } from './Text';

export type Fact = {
  /** The figure, shown bold, e.g. "10 min". */
  value: string;
  /** What it is, after the figure, e.g. "prep". */
  label: string;
};

// The height of a line of body text, so the icon sits on the first line when the sentence wraps
const lineHeight = 23;

/**
 * A few short facts as one sentence with a comma between them ("10 min prep, 25 min cooking"), after one icon. Not
 * framed and not colored like something to press: there is nothing to tap. The sentence wraps like any text.
 */
export function IconFacts({ icon: IconComponent, facts }: { icon?: Icon; facts: Fact[] }) {
  return (
    <View style={styles.row}>
      {IconComponent ? (
        <View style={styles.icon}>
          <IconComponent size={18} color={colors.text} />
        </View>
      ) : null}
      <Text style={styles.sentence}>
        {facts.map(({ value, label }, index) => (
          <Text key={label}>
            <Text style={styles.value}>{`${value} `}</Text>
            {index < facts.length - 1 ? `${label}, ` : label}
          </Text>
        ))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  icon: { height: lineHeight, justifyContent: 'center' },
  sentence: { flex: 1 },
  value: { fontFamily: fonts.bodySemiBold },
});
