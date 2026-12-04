import { useEffect, useState } from 'react';
import { Animated, Easing, Text as NativeText } from 'react-native';

import { colors } from '@/theme';

import { useReduceMotion } from './Appear';

type Props = {
  children: string;
  /** Turning this on plays it once: the words fade into the text color, stay a moment and fade back. */
  play: boolean;
  /**
   * "quiet" (default): words in a muted line, which fade into the text color. "text": words already in the text color,
   * like an amount just scaled, which fade into the accent.
   */
  tone?: 'quiet' | 'text';
};

// 1.6s in all: in quickly, a moment to be seen, then slowly back
const fadeIn = 240;
const hold = 560;
const fadeOut = 800;
const curve = Easing.inOut(Easing.ease);

/** Mixes two #rrggbb colors; driven from state because an animated color on nested text doesn't work on every platform. */
function mix(from: string, to: string, amount: number): string {
  const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  const parts = [0, 1, 2].map((index) => Math.round(channel(from, index) + (channel(to, index) - channel(from, index)) * amount));
  return `rgb(${parts.join(', ')})`;
}

/**
 * Words inside a quiet line (a hint) that were just added by themselves, like an ingredient a step was linked to: they
 * fade into the text color, stay a moment and fade back to the line's muted color, so the change is noticed. Nothing
 * moves. Nested in a `Text`.
 */
export function Highlight({ children, play, tone = 'quiet' }: Props) {
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    const id = progress.addListener(({ value }) => setAmount(value));
    return () => progress.removeListener(id);
  }, [progress]);

  useEffect(() => {
    if (!play || reduce) return;
    const animation = Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: fadeIn, easing: curve, useNativeDriver: false }),
      Animated.delay(hold),
      Animated.timing(progress, { toValue: 0, duration: fadeOut, easing: curve, useNativeDriver: false }),
    ]);
    animation.start();
    return () => {
      animation.stop();
      progress.setValue(0);
    };
  }, [play, reduce, progress]);

  // Takes the line's own font; only the color is its own while it plays
  const [from, to] = tone === 'text' ? [colors.text, colors.accent] : [colors.muted, colors.text];
  return <NativeText style={amount ? { color: mix(from, to, amount) } : undefined}>{children}</NativeText>;
}
