import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { Avatar } from './Avatar';
import type { Icon } from './icons';
import { Text } from './Text';

type Props = {
  icon?: Icon;
  title: string;
  text?: string;
  /** A person's name instead of an icon: their avatar, for a note about who something is from. */
  avatar?: string;
  /** One control at the end, like a small button: what the note offers to do. */
  action?: ReactNode;
  /** Under the text, e.g. a switch that changes what the note is about. */
  children?: ReactNode;
  /** A mustard circle behind the icon, for a note about something done for the person (filled in). */
  tone?: 'mustard';
  style?: StyleProp<ViewStyle>;
};

/**
 * A short note at the top of a page about the page as a whole, like where an imported recipe came from.
 * Not something to tap and not an error: errors sit at their input (TextField error).
 */
export function Notice({ icon: IconComponent, title, text, avatar, action, children, tone, style }: Props) {
  return (
    <View style={[styles.notice, action ? styles.withAction : null, style]} accessibilityRole="summary">
      {avatar !== undefined ? (
        <Avatar name={avatar} />
      ) : IconComponent ? (
        <View style={[styles.circle, tone === 'mustard' ? styles.mustard : null]}>
          <IconComponent size={20} color={colors.accent} />
        </View>
      ) : null}
      <View style={styles.texts}>
        <Text variant="bodyStrong">{title}</Text>
        {text ? <Text variant="hint">{text}</Text> : null}
        {children ? <View style={styles.below}>{children}</View> : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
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
  mustard: { backgroundColor: colors.mustardWash },
  below: { paddingTop: spacing.s },
  // The control sits level with the middle of the note
  withAction: { alignItems: 'center' },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  action: { flexShrink: 0 },
});
