import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { Button } from './Button';
import { Text } from './Text';
import type { Icon } from './icons';

type Props = {
  icon?: Icon;
  title: string;
  text?: string;
  /** A button that leads straight to filling the gap. */
  action?: { label: string; icon?: Icon; onPress: () => void };
  /** The page's own add button is in the tab bar too: the button here is quiet, so the two don't compete. */
  quietAction?: boolean;
};

/** Shown in place of content that isn't there (yet). */
export function EmptyState({ icon: IconComponent, title, text, action, quietAction }: Props) {
  return (
    <View style={styles.empty}>
      {IconComponent ? <IconComponent size={32} color={colors.text} /> : null}
      <Text variant="subheading" style={styles.center}>
        {title}
      </Text>
      {text ? (
        <Text variant="hint" style={[styles.center, styles.text]}>
          {text}
        </Text>
      ) : null}
      {action ? (
        <Button
          label={action.label}
          icon={action.icon}
          variant={quietAction ? 'secondary' : undefined}
          onPress={action.onPress}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: spacing.xxl,
    gap: spacing.s,
  },
  center: { textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 21 },
  action: { alignSelf: 'center', marginTop: spacing.xl },
});
