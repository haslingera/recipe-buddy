import { StyleSheet, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import type { Icon } from './icons';
import { Text } from './Text';

export type Fact = {
  icon: Icon;
  /** The figure, shown bold, e.g. "10 min". */
  value: string;
  /** What it is, after the figure, e.g. "prep". */
  label: string;
};

/** A few short facts side by side, each with an icon, without frames: nothing to tap. They wrap on a narrow screen. */
export function IconFacts({ facts }: { facts: Fact[] }) {
  return (
    <View style={styles.row}>
      {facts.map(({ icon: IconComponent, value, label }) => (
        <View key={label} style={styles.fact}>
          <IconComponent size={18} color={colors.accent} />
          <Text>
            <Text style={styles.value}>{`${value} `}</Text>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl, rowGap: spacing.s },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  value: { fontFamily: fonts.bodySemiBold },
});
