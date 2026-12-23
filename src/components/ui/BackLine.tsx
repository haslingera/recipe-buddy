import { useEffect, useState, type ReactNode } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';

import { useLanguage } from '@/i18n';
import { backLine, colors, fonts, motion } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { ArrowLeftIcon, CaretRightIcon } from './icons';
import { Text } from './Text';
import { Animated } from './animated';
import { controlMetrics } from './size';
import { useCompact, useWindowWidth } from './useCompact';

/** One step of the way back: a page under this one, by the title it gave. */
export type BackStep = { title: string; onPress: () => void };

type Props = {
  /** The pages under this one, the nearest last. Below `backLine.trailFrom` only the nearest is shown, on a phone with ←. */
  steps: BackStep[];
  /** The page's own name, which joins the line after a › once its title has gone under it (`joined`). */
  current: string;
  joined: boolean;
  /** At the line's far end, always (a phone's ⋯, Cancel and Select all while selecting). */
  trailing?: ReactNode;
  /** At the line's far end only once the name has joined (from 640px the small copy of the button on the title's line, `LineCopy`). */
  joinedTrailing?: ReactNode;
  /** Right after the name once it has joined, as it sits beside the large title until then (from 640px the page's ⋯). */
  joinedMenu?: ReactNode;
};

// How far the name rises while it fades in, as the bar's title does
const rise = 6;
// A small text button's side room: the line is pulled out by it, so the steps' text sits on the content's edge
const stepPad = controlMetrics('small').padding;
// Everything on the line is the small size (`controlMetrics('small')`), its ⋯ too. The room around a small ⋯'s icon: the
// line's end is pulled out by it, so the icon sits on the content's edge
const small = controlMetrics('small');
export const lineEndPull = (small.height - small.icon) / 2;

/**
 * The line at the top of a page deeper than a tab, where its navigation bar was: where back leads, and the way there
 * (approved in docs/mocks/back-line.html). Below 900px the page one up, on a phone as “← Weeknight dinners”; from 900px the whole
 * way, each step a link: “Cookbooks › Weeknight dinners”. From 640px it has no arrow, so its words start
 * on the title's edge; on a phone the arrow shows that the small line leads back. Each step is a small text button. Once the page's title has
 * scrolled under the line, the page's name joins it after a ›, in the steps' type but the text's colour (it is where
 * you are, not a link), fading in and rising a little.
 *
 * At rest a step is only cut where it meets what is at the line's end. Once the name has joined and both don't fit,
 * the name is cut first; a step keeps at most half the line and `backLine.stepMax`.
 */
export function BackLine({ steps, current, joined, trailing, joinedTrailing, joinedMenu }: Props) {
  const { t } = useLanguage();
  const width = useWindowWidth();
  const compact = useCompact();
  const reduce = useReduceMotion();
  const whole = width >= backLine.trailFrom;
  const shown = whole ? steps : steps.slice(-1);

  const [opacity] = useState(() => new Animated.Value(joined ? 1 : 0));
  const [offset] = useState(() => new Animated.Value(joined ? 0 : rise));
  useEffect(() => {
    if (reduce) {
      opacity.setValue(joined ? 1 : 0);
      offset.setValue(0);
      return;
    }
    const timing = { duration: motion.fast, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' };
    const animation = Animated.parallel([
      Animated.timing(opacity, { ...timing, toValue: joined ? 1 : 0 }),
      Animated.timing(offset, { ...timing, toValue: joined ? 0 : rise }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [joined, reduce, opacity, offset]);

  const fade = { opacity, transform: [{ translateY: offset }] };

  return (
    <View style={styles.row}>
      <View style={styles.steps}>
        {shown.map((step, index) => (
          <View key={`${index}-${step.title}`} style={[styles.stepRow, joined && styles.stepJoined]}>
            {index > 0 ? <Separator /> : null}
            <Button
              variant="text"
              size="small"
              shrink
              icon={compact && index === 0 ? ArrowLeftIcon : undefined}
              label={step.title}
              // The nearest step is the way back; the others are read by their name
              accessibilityLabel={index === shown.length - 1 ? t('common.backTo', { title: step.title }) : undefined}
              onPress={step.onPress}
              style={[styles.step, joined && styles.stepCapped]}
            />
          </View>
        ))}
        {/* Without room until it joins, so it never cuts a step at rest */}
        <Animated.View aria-hidden={!joined} pointerEvents={joined && joinedMenu ? 'box-none' : 'none'} style={[styles.current, !joined && styles.currentAway, fade]}>
          {shown.length ? <Separator /> : null}
          {/* Only there once it has joined, so the page's name isn't twice on the page (its title is) */}
          <Text numberOfLines={1} style={styles.currentText}>
            {joined ? current : ''}
          </Text>
          {joinedMenu && joined ? <View style={styles.menu}>{joinedMenu}</View> : null}
        </Animated.View>
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      {joinedTrailing ? (
        <Animated.View aria-hidden={!joined} pointerEvents={joined ? 'box-none' : 'none'} style={[styles.trailing, { opacity }]}>
          {joinedTrailing}
        </Animated.View>
      ) : null}
    </View>
  );
}

function Separator() {
  return (
    <View style={styles.separator}>
      <CaretRightIcon size={14} color={colors.borderStrong} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: backLine.row, flexDirection: 'row', alignItems: 'center', gap: 8 },
  steps: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', marginStart: -stepPad },
  stepRow: { flexDirection: 'row', alignItems: 'center', minWidth: 0, flexShrink: 1 },
  // Once the name has joined it gives way first; a step keeps at most half the line
  stepJoined: { flexShrink: 0, maxWidth: '50%' },
  step: { flexShrink: 1, minWidth: 0 },
  stepCapped: { maxWidth: backLine.stepMax },
  // As far from the step's text before it as the mock has it, and into the room of the step or name after it
  separator: { marginStart: 1, marginEnd: -6, zIndex: 1 },
  current: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, minWidth: 0 },
  currentAway: { maxWidth: 0, overflow: 'hidden' },
  // The steps' type (a small text button's label), in the text's colour
  currentText: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: colors.text, paddingStart: stepPad, flexShrink: 1 },
  // As far after the name as the ⋯ is after the large title: its button 8px after the text, so its fill never covers it
  menu: { marginStart: 8, flexShrink: 0 },
  trailing: { marginEnd: -lineEndPull, flexDirection: 'row', alignItems: 'center' },
});
