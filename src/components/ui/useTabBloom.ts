import { useEffect, useRef, useState } from 'react';
import { Easing, Platform } from 'react-native';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';

/** How far the icon sinks under the finger: a touch, so it reads as pressed rather than as a bounce. */
export const tabSink = 0.92;
/** How small the pill starts as it blooms out from behind the icon. */
export const tabPillFrom = 0.75;

// Times and curves, as in the mock (`docs/mocks/tab-icon-motion.html`)
const sinkTime = 110;
const riseTime = 260;
const bloomTime = 300;
const sinkCurve = Easing.out(Easing.quad);
const outCurve = Easing.out(Easing.cubic);

/**
 * A tab pressed: its icon (already filled, at once) sinks a little and comes back, and when the tab has just become
 * selected its soft pill blooms out from behind it as it does. Pressed again while selected only the sink plays, the
 * pill staying as it is. Each `play` change plays it once (0 never plays, so the tab selected from the start stays
 * still); `bloom` says whether that change selected the tab. With reduced motion nothing moves. Both values run on the
 * native driver: `icon` is the icon's scale, `pill` how far the pill has bloomed (0 to 1).
 */
export function useTabBloom(play: number, bloom: boolean): { icon: Animated.Value; pill: Animated.Value } {
  const reduce = useReduceMotion();
  const [icon] = useState(() => new Animated.Value(1));
  const [pill] = useState(() => new Animated.Value(1));
  const played = useRef(play);
  const running = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (play === played.current) return;
    played.current = play;
    running.current?.stop();
    if (reduce) {
      icon.setValue(1);
      pill.setValue(1);
      return;
    }
    const native = Platform.OS !== 'web';
    const press = Animated.sequence([
      Animated.timing(icon, { toValue: tabSink, duration: sinkTime, easing: sinkCurve, useNativeDriver: native }),
      Animated.timing(icon, { toValue: 1, duration: riseTime, easing: outCurve, useNativeDriver: native }),
    ]);
    if (bloom) pill.setValue(0);
    const run = bloom
      ? Animated.parallel([press, Animated.timing(pill, { toValue: 1, duration: bloomTime, easing: outCurve, useNativeDriver: native })])
      : press;
    running.current = run;
    run.start();
  }, [play, bloom, reduce, icon, pill]);
  useEffect(() => () => running.current?.stop(), []);

  return { icon, pill };
}
