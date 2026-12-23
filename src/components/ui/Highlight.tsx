import { useEffect, useState } from 'react';
import { Easing, Text as NativeText } from 'react-native';

import { colors } from '@/theme';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';

type Props = {
  children: string;
  /** Turning this on plays it once: the words fade into the text color, stay a moment and fade back. */
  play: boolean;
};

// 1.6s in all: in quickly, a moment to be seen, then slowly back
const fadeIn = 240;
const hold = 560;
const fadeOut = 800;
// In this many steps: more than the eye tells apart, and each step renders and lays out the text again
const shades = 12;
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
export function Highlight({ children, play }: Props) {
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    const id = progress.addListener(({ value }) => setAmount(Math.round(value * shades) / shades));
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
  return <NativeText style={amount ? { color: mix(colors.muted, colors.text, amount) } : undefined}>{children}</NativeText>;
}
