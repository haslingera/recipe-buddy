import { useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';

import { motion, pagePadding, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Card } from './Card';
import { Text } from './Text';
import { Animated } from './animated';
import { usePageScroll } from './scrollContext';
import { useCompact } from './useCompact';

/** The side a card leaves to or comes back from: the side of the answer (`AnswerDock`). */
export type CardSide = 'left' | 'right';

export type QuestionCardRef = {
  /** Slides the card off to a side; resolves once it is gone. The next `cardKey` then brings the next one up. */
  leave: (to: CardSide) => Promise<void>;
  /** Puts the card back in its place, when its answer couldn't be stored. */
  stay: () => void;
  /** Out of sight at once, right before the card asked again takes its place. */
  hide: () => void;
};

type Props = {
  /** Which card it is: another one comes in with its motion. */
  cardKey: string;
  /** Where the card comes in from: up in its place (default), or from the side it left to when it is asked again. */
  from?: 'below' | CardSide;
  question?: string;
  /** Why it is asked, under the question. */
  reason?: string;
  /** What it is about, under both. */
  children?: ReactNode;
  /** The page starts at its top with each card, so a long card before it never leaves the next question out of sight. */
  startsPage?: boolean;
  ref?: Ref<QuestionCardRef>;
};

// How far a card slides while it fades, and how far down and how much smaller the next one starts
const slide = 96;
const rise = 7;
const small = 0.96;

/**
 * One question on a card, answered with the two buttons of an `AnswerDock`. The card slides off to the side of the
 * answer, the next one comes up in its place, and one asked again comes back from the side it left to. Only its
 * position and opacity move, so nothing around it does; with reduced motion the next card is simply there.
 */
export function QuestionCard({ cardKey, from = 'below', question, reason, children, startsPage = false, ref }: Props) {
  const reduce = useReduceMotion();
  const [x] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));
  // 1 while the card comes up from below; one from the side keeps its size
  const [up] = useState(() => new Animated.Value(1));
  const last = useRef<string | null>(null);
  const page = usePageScroll();
  const compact = useCompact();

  useLayoutEffect(() => {
    if (last.current === cardKey) return;
    // While the card can't be seen
    if (startsPage && last.current !== null) page?.scrollTo(0);
    last.current = cardKey;
    x.stopAnimation();
    shown.stopAnimation();
    up.stopAnimation();
    const below = from === 'below';
    x.setValue(reduce || below ? 0 : from === 'left' ? -slide : slide);
    shown.setValue(reduce ? 1 : 0);
    up.setValue(reduce || !below ? 1 : 0);
    if (reduce) return;
    const timing = { toValue: 1, duration: below ? motion.base : motion.back, easing: Easing.out(Easing.cubic), useNativeDriver };
    Animated.parallel([Animated.timing(shown, timing), below ? Animated.timing(up, timing) : Animated.timing(x, { ...timing, toValue: 0 })]).start();
  }, [cardKey, from, reduce, startsPage, page, x, shown, up]);

  useImperativeHandle(
    ref,
    () => ({
      leave: (to) =>
        reduce
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              const timing = { duration: motion.back, easing: Easing.in(Easing.quad), useNativeDriver };
              Animated.parallel([
                Animated.timing(x, { ...timing, toValue: to === 'left' ? -slide : slide }),
                Animated.timing(shown, { ...timing, toValue: 0 }),
              ]).start(() => resolve());
            }),
      hide: () => {
        if (!reduce) shown.setValue(0);
      },
      stay: () => {
        const timing = { duration: reduce ? 0 : motion.back, easing: Easing.out(Easing.cubic), useNativeDriver };
        Animated.parallel([Animated.timing(x, { ...timing, toValue: 0 }), Animated.timing(shown, { ...timing, toValue: 1 })]).start();
      },
    }),
    [reduce, x, shown],
  );

  return (
    // On a phone as wide as the page, so a card sliding off is cut at the page's edge and never makes the page scroll
    // sideways; from 640px the sheet has the room, and the page itself cuts what little goes past it
    <View style={compact ? styles.window : null}>
      <Animated.View
        style={{
          opacity: shown,
          transform: [
            { translateX: x },
            { translateY: up.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) },
            { scale: up.interpolate({ inputRange: [0, 1], outputRange: [small, 1] }) },
          ],
        }}
      >
        <Card style={compact ? null : styles.wide}>
          {question ? (
            <View accessibilityLiveRegion="polite" style={styles.words}>
              <Text variant="heading">{question}</Text>
              {reason ? <Text variant="hint">{reason}</Text> : null}
            </View>
          ) : null}
          {children ? <View style={question ? styles.about : null}>{children}</View> : null}
        </Card>
      </Animated.View>
    </View>
  );
}

const useNativeDriver = Platform.OS !== 'web';

const styles = StyleSheet.create({
  window: { overflow: 'hidden', marginHorizontal: -pagePadding, paddingHorizontal: pagePadding },
  // As tall as a question about a few recipes, so the answers under it stay put from one ordinary card to the next
  wide: { minHeight: 256 },
  words: { gap: spacing.xs },
  // With the card's own gap above it, 16 under the reason
  about: { marginTop: spacing.m },
});
