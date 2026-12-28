import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { colors, fonts, motion, spacing } from '@/theme';

import { Button } from './Button';
import { roomCurve } from './Presence';
import { Text } from './Text';
import { useReduceMotion } from './Appear';
import { usePageRoom } from './pageRoom';
import { drawingSize, type Drawing } from './drawings';
import type { Icon } from './icons';

type Props = {
  /** One of the app's drawings (`drawings.tsx`), for the centred block. */
  drawing?: Drawing;
  /** An icon, for the inline line (the centred block takes a drawing). */
  icon?: Icon;
  title: string;
  /** medium: a step lighter, where it stands beside other light titles (the browser extension's popup). */
  titleWeight?: 'semibold' | 'medium';
  text?: string;
  /** A button that leads straight to filling the gap. quiet: a secondary one, for a way back rather than on ("Undo everything"). */
  action?: { label: string; icon?: Icon; onPress: () => void; busy?: boolean; quiet?: boolean };
  /**
   * One quiet line instead of the centred block: the icon where a list's tick boxes are and the title where their words
   * start, as tall as a small row (`CheckRow size="small"`). For a list that isn't empty but has nothing left to do,
   * e.g. a grocery list with everything ticked off. Takes no text or action.
   */
  inline?: boolean;
  /**
   * On a tab's own page: up near the top of the room, while an on-screen keyboard and what is docked on it cover the
   * place it has otherwise (the grocery list while one writes), so its words aren't cut through.
   */
  raised?: boolean;
  /** On a tab's own page: how much of the room the page keeps for what comes under it, so a page that fits doesn't scroll. */
  under?: number;
};

/**
 * Shown in place of content that isn't there (yet). It fills the room left on the page and stands in its middle, so
 * on a page (`Screen`) it is centred between the sheet's top and what floats at the bottom: it grows into the room, or on
 * a tab's own page, whose blocks are measured, it is as tall as the room (`PageRoom`), and its drawing is pinned where the
 * room says, the same on every tab, the words under it.
 */
export function EmptyState({ drawing: DrawingComponent, icon: IconComponent, title, titleWeight = 'semibold', text, action, inline = false, raised = false, under = 0 }: Props) {
  // On a page whose blocks are measured it takes the room's height itself, as growing into it isn't possible there
  const room = usePageRoom();
  const pinned = room !== null && DrawingComponent ? Math.max(styles.empty.paddingVertical, room.drawing - drawingSize / 2) : 0;
  const lift = useLift(raised ? Math.max(0, pinned - spacing.xxl) : 0);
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
    <Animated.View
      style={[
        styles.empty,
        room !== null && { minHeight: Math.max(0, room.height - under) },
        // On a tab's own page the drawing is pinned (the same height on every tab) and the words hang under it
        room !== null && DrawingComponent && { justifyContent: 'flex-start', paddingTop: pinned },
        room !== null && !room.known && styles.unplaced,
        { transform: [{ translateY: lift }] },
      ]}
    >
      {DrawingComponent ? (
        // A picture of what the words say: screen readers skip it
        <View style={styles.drawing} aria-hidden>
          <DrawingComponent />
        </View>
      ) : null}
      <Text variant="subheading" style={[styles.center, titleWeight === 'medium' && styles.mediumTitle]}>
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
          variant={action.quiet ? 'secondary' : 'primary'}
          icon={action.icon}
          onPress={action.onPress}
          busy={action.busy}
          style={styles.action}
        />
      ) : null}
    </Animated.View>
  );
}

/** Glides up by `distance` and back, moving nothing else. */
function useLift(distance: number) {
  const reduce = useReduceMotion();
  const [lift] = useState(() => new Animated.Value(-distance));
  useEffect(() => {
    if (reduce) {
      lift.setValue(-distance);
      return;
    }
    const glide = Animated.timing(lift, { toValue: -distance, duration: motion.base, easing: roomCurve, useNativeDriver: Platform.OS !== 'web' });
    glide.start();
    return () => glide.stop();
  }, [distance, reduce, lift]);
  return lift;
}

// As big as a list's tick box, in a row as tall as a small one
const inlineIcon = 24;
const inlineHeight = 36;
// About 30 characters of the hint style a line, like a printed caption
const textWidth = 280;

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: inlineHeight },
  inlineText: { flex: 1, minWidth: 0 },
  empty: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    // Inside a card's own 18: about 26 above and below, 20 at the sides
    paddingVertical: spacing.s,
    paddingHorizontal: 2,
  },
  // Its place on the page isn't known yet (`PageRoom`)
  unplaced: { opacity: 0 },
  // A little more room under the drawing than between the words
  drawing: { marginBottom: spacing.m },
  center: { textAlign: 'center' },
  mediumTitle: { fontFamily: fonts.bodyMedium },
  // Close under its title, in short lines
  text: { marginTop: spacing.xs, maxWidth: textWidth },
  action: { alignSelf: 'center', marginTop: spacing.l },
});
