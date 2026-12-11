import { StyleSheet, View } from 'react-native';

import { colors, labelGap, radius, spacing } from '@/theme';

import { Button } from './Button';
import type { Icon } from './icons';
import { Text } from './Text';
import { useWindowWidth } from './useCompact';

type Feature = { icon: Icon; title: string; text: string };

type Props = {
  title: string;
  features: Feature[];
  action: { label: string; onPress: () => void };
  /** A quiet line under the button. */
  note?: string;
};

/**
 * The one place the app talks about itself: a green band with what it does, a feature per line (two columns from
 * 640px) and one button. Under a recipe someone sent, for whoever opens it without the app.
 */
export function FeatureBand({ title, features, action, note }: Props) {
  const width = useWindowWidth();
  const columns = width >= 640;
  return (
    <View style={styles.band}>
      <Text variant="heading" color={colors.onAccent}>
        {title}
      </Text>
      <View style={[styles.features, columns && styles.columns]}>
        {features.map(({ icon: FeatureIcon, title: featureTitle, text }) => (
          <View key={featureTitle} style={[styles.feature, columns && styles.half]}>
            <View style={styles.icon}>
              <FeatureIcon size={22} color={colors.mustard} />
            </View>
            <View style={styles.text}>
              <Text variant="bodyStrong" color={colors.onAccent}>
                {featureTitle}
              </Text>
              <Text variant="hint" color={colors.onAccent} style={styles.quiet}>
                {text}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.action}>
        <Button onDark label={action.label} onPress={action.onPress} />
        {note ? (
          <Text variant="hint" color={colors.onAccent} style={[styles.quiet, styles.note]}>
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.green, borderRadius: radius.large, padding: spacing.xl, gap: spacing.xl },
  features: { gap: spacing.l },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
  feature: { flexDirection: 'row', gap: spacing.m },
  half: { width: '47%', flexGrow: 1 },
  // A lighter green disc behind the mustard icon
  icon: { width: 38, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245, 237, 224, 0.14)' },
  text: { flex: 1, gap: labelGap / 2 },
  quiet: { opacity: 0.8 },
  action: { gap: spacing.s },
  note: { textAlign: 'center' },
});
