import { useMemo, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';

import { motion } from '@/theme';

import type { CardMotion } from './cardMotion';
import { cardRise, cardSlide } from './cardMotion';

const still = { opacity: 1, transform: 'translate3d(0, 0, 0)' };
const aside = (side: 'left' | 'right') => ({ opacity: 0, transform: `translate3d(${side === 'left' ? -cardSlide : cardSlide}px, 0, 0)` });
// Out cubic and in quad, as on iOS and Android
const out = 'cubic-bezier(0.33, 1, 0.68, 1)';
const quad = 'cubic-bezier(0.11, 0, 0.5, 0)';

/**
 * The motion of a `QuestionCard` in a browser: the browser's own animations, which run apart from the page's code, so
 * they stay smooth while the page is busy (it saves the answer, other pages read the recipes again).
 */
export function useCardMotion(reduce: boolean): CardMotion {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const running = useRef<Animation | null>(null);
  return useMemo(() => {
    const play = (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const before = running.current;
      running.current = (ref.current as unknown as HTMLElement | null)?.animate?.(keyframes, options) ?? null;
      // Only now, so the card never shows in its place in between
      before?.cancel();
      return running.current;
    };
    return {
      ref,
      style: null,
      enter: (from) => {
        if (reduce) return running.current?.cancel();
        const start = from === 'below' ? { opacity: 0, transform: `translate3d(0, ${cardRise}px, 0)` } : aside(from);
        play([start, still], { duration: motion.back, easing: out });
      },
      leave: async (side) => {
        if (reduce) return;
        // It stays away until the next one comes in. Cancelled, the promise rejects: another motion took over
        await play([still, aside(side)], { duration: motion.fast, easing: quad, fill: 'forwards' })?.finished.catch(() => {});
      },
      hide: () => {},
    };
  }, [reduce]);
}
