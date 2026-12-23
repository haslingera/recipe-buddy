import { useEffect, useState, type ReactNode } from 'react';
import { Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';
import { breaths, type Breath } from './breaths';

type Props = {
  breath: Breath;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none';
  children?: ReactNode;
};

/**
 * Something that breathes for as long as it is there: a timer that is up (`halo`), lines standing in for text on its
 * way (`waiting`). Its opacity goes to and fro (`breaths`), run by the native driver; in a browser by a CSS animation
 * (Breathing.web.tsx). Still with reduced motion.
 */
export function Breathing({ breath, style, pointerEvents, children }: Props) {
  const reduce = useReduceMotion();
  const { from, to, half } = breaths[breath];
  const [opacity] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (reduce) {
      opacity.setValue(from);
      return;
    }
    const go = (toValue: number) => Animated.timing(opacity, { toValue, duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([go(to), go(from)]));
    loop.start();
    return () => loop.stop();
  }, [reduce, opacity, from, to, half]);
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, { opacity }]}>
      {children}
    </Animated.View>
  );
}
