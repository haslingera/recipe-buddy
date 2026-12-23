import { useImperativeHandle, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { pagePadding, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Card } from './Card';
import { Text } from './Text';
import { Animated } from './animated';
import type { CardSide } from './cardMotion';
import { usePageScroll } from './scrollContext';
import { useCardMotion } from './useCardMotion';
import { useCompact } from './useCompact';

export type { CardSide };

export type QuestionCardRef = {
  /** Slides the card off to a side; resolves once it is gone. The next `cardKey` then brings the next one up. */
  leave: (to: CardSide) => Promise<void>;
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

/**
 * One question on a card, answered with the two buttons of an `AnswerDock`. The card slides off to the side of the
 * answer, the next one comes up in its place, and one asked again comes back from the side it left to. Only its
 * position and opacity move, so nothing around it does; with reduced motion the next card is simply there.
 */
export function QuestionCard({ cardKey, from = 'below', question, reason, children, startsPage = false, ref }: Props) {
  const reduce = useReduceMotion();
  const { ref: view, style, enter, leave, hide } = useCardMotion(reduce);
  const last = useRef<string | null>(null);
  const page = usePageScroll();
  const compact = useCompact();

  useLayoutEffect(() => {
    if (last.current === cardKey) return;
    // While the card can't be seen
    if (startsPage && last.current !== null) page?.scrollTo(0);
    last.current = cardKey;
    enter(from);
  }, [cardKey, from, startsPage, page, enter]);

  useImperativeHandle(ref, () => ({ leave, hide }), [leave, hide]);

  return (
    // On a phone as wide as the page, so a card sliding off is cut at the page's edge and never makes the page scroll
    // sideways; from 640px the sheet has the room, and the page itself cuts what little goes past it
    <View style={compact ? styles.window : null}>
      <Animated.View ref={view} style={style}>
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

const styles = StyleSheet.create({
  window: { overflow: 'hidden', marginHorizontal: -pagePadding, paddingHorizontal: pagePadding },
  // As tall as a question about a few recipes, so the answers under it stay put from one ordinary card to the next
  wide: { minHeight: 256 },
  words: { gap: spacing.xs },
  // With the card's own gap above it, 16 under the reason
  about: { marginTop: spacing.m },
});
