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
  /**
   * One quiet line instead of the centred block: the icon where a list's tick boxes are and the title where their words
   * start, as tall as a small row (`CheckRow size="small"`). For a list that isn't empty but has nothing left to do,
   * e.g. a grocery list with everything ticked off. Takes no text or action.
   */
  inline?: boolean;
};

/** Shown in place of content that isn't there (yet). */
export function EmptyState({ icon: IconComponent, title, text, action, inline = false }: Props) {
  if (inline) {
    return (
      <View style={styles.inline}>
        {IconComponent ? <IconComponent size={inlineIcon} color={colors.muted} /> : null}
        <Text color={colors.muted} style={styles.inlineText}>
          {title}
        </Text>
      </View>
    );
  }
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
                    onPress={action.onPress}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

// As big as a list's tick box, in a row as tall as a small one
const inlineIcon = 24;
const inlineHeight = 36;

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: inlineHeight },
  inlineText: { flex: 1, minWidth: 0 },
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
