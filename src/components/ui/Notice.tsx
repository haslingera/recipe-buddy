import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import type { Icon } from './icons';
import { Text } from './Text';

type Props = {
  icon?: Icon;
  title: string;
  text?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * A short note at the top of a page about the page as a whole, like where an imported recipe came from.
 * Not something to tap and not an error: errors sit at their input (TextField error).
 */
export function Notice({ icon: IconComponent, title, text, style }: Props) {
  return (
    <View style={[styles.notice, style]} accessibilityRole="summary">
      {IconComponent ? (
        <View style={styles.circle}>
          <IconComponent size={20} color={colors.accent} />
        </View>
      ) : null}
      <View style={styles.texts}>
        <Text variant="bodyStrong">{title}</Text>
        {text ? <Text variant="hint">{text}</Text> : null}
      </View>
    </View>
  );
}

const circleSize = 36;

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.m,
    paddingVertical: 14,
    paddingHorizontal: spacing.l,
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  circle: {
    width: circleSize,
    height: circleSize,
    borderRadius: circleSize / 2,
    backgroundColor: colors.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, minWidth: 0, gap: 2 },
});
