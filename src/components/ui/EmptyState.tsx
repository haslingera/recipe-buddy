import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { Button } from './Button';
import { Text } from './Text';

type Props = {
  icon?: LucideIcon;
  title: string;
  text?: string;
  /** A button that leads straight to filling the gap. */
  action?: { label: string; icon?: LucideIcon; onPress: () => void };
};

/** Shown in place of content that isn't there (yet). */
export function EmptyState({ icon: Icon, title, text, action }: Props) {
  return (
    <View style={styles.empty}>
      {Icon ? (
        <View style={styles.icon}>
          <Icon size={30} color={colors.onAccent} strokeWidth={2} />
        </View>
      ) : null}
      <Text variant="heading" style={styles.center}>
        {title}
      </Text>
      {text ? (
        <Text variant="hint" style={[styles.center, styles.text]}>
          {text}
        </Text>
      ) : null}
      {action ? <Button label={action.label} icon={action.icon} onPress={action.onPress} style={styles.action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', paddingVertical: 64, paddingHorizontal: spacing.xxl, gap: spacing.s },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.mustard,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s,
  },
  center: { textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 21 },
  action: { alignSelf: 'center', marginTop: spacing.m },
});
