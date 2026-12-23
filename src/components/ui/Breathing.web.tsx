import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from './Appear';
import { breaths, type Breath } from './breaths';

type Props = {
  breath: Breath;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none';
  children?: ReactNode;
};

/**
 * `Breathing` in a browser: a CSS animation (`WebStyles`), which the browser plays beside the page's scripts. Driven by
 * the page it would run code on every frame for as long as a timer is up.
 */
export function Breathing({ breath, style, pointerEvents, children }: Props) {
  const reduce = useReduceMotion();
  const data = reduce ? {} : ({ dataSet: { breath } } as object);
  return (
    <View {...data} pointerEvents={pointerEvents} style={[style, { opacity: breaths[breath].from }]}>
      {children}
    </View>
  );
}
