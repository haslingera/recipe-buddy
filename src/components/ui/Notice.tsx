import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius, spacing } from '@/theme';

import { Avatar } from './Avatar';
import type { Icon } from './icons';
import { CheckCircleIcon, DangerCircleIcon } from './icons';
import { Text } from './Text';

type Props = {
  icon?: Icon;
  title: string;
  /** May hold a `TextLink` as its last words. */
  text?: ReactNode;
  /** A person's name instead of an icon: their avatar, for a note about who something is from. */
  avatar?: string;
  /** One control at the end, like a small button: what the note offers to do. */
  action?: ReactNode;
  /**
   * How something the person just did turned out, where they pressed the button (the extension's popup): no card, a small
   * check or a cherry exclamation mark beside the title, and a lighter title.
   */
  outcome?: 'done' | 'failed';
  /** Under the text, e.g. a switch that changes what the note is about. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * A short note at the top of a page about the page as a whole, like where an imported recipe came from. Information
 * from the app, so its icon sits on a mustard circle.
 * Not something to tap and not an error: errors sit at their input (TextField error).
 */
export function Notice({ icon: IconComponent, title, text, avatar, action, outcome, children, style }: Props) {
  if (outcome) {
    const OutcomeIcon = outcome === 'done' ? CheckCircleIcon : DangerCircleIcon;
    return (
      <View style={[styles.outcome, style]} accessibilityRole="summary">
        <View style={styles.outcomeIcon}>
          <OutcomeIcon size={outcomeIconSize} color={outcome === 'done' ? colors.text : colors.danger} />
        </View>
        <View style={styles.outcomeTexts}>
          <Text style={styles.outcomeTitle}>{title}</Text>
          {text ? <Text variant="hint">{text}</Text> : null}
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.notice, action ? styles.withAction : null, style]} accessibilityRole="summary">
      {avatar !== undefined ? (
        <Avatar name={avatar} />
      ) : IconComponent ? (
        <View style={styles.circle}>
          <IconComponent size={20} color={colors.text} />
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
// As tall as the title's letters look, level with its line
const outcomeIconSize = 18;
const outcomeLine = 22;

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
    backgroundColor: colors.mustardWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  below: { paddingTop: spacing.s },
  // The control sits level with the middle of the note
  withAction: { alignItems: 'center' },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  action: { flexShrink: 0 },
  outcome: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s, paddingVertical: 2 },
  outcomeIcon: { paddingTop: (outcomeLine - outcomeIconSize) / 2 },
  outcomeTexts: { flex: 1, minWidth: 0 },
  outcomeTitle: { fontFamily: fonts.bodyMedium, lineHeight: outcomeLine },
});
