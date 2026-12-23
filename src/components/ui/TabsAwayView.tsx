import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { tabsAwayMotion } from './floating';
import { Animated } from './animated';

/** What moves as the tabs step away: the tabs `sink`, what floats over them `drop`s into their place, a fade goes with them. */
export type TabsAwayMove = 'sink' | 'drop' | 'fade' | 'dropFade';

const nativeStyles = {
  sink: { opacity: tabsAwayMotion.fade, transform: [{ translateY: tabsAwayMotion.sink }] },
  drop: { transform: [{ translateY: tabsAwayMotion.drop }] },
  fade: { opacity: tabsAwayMotion.fade },
  dropFade: { opacity: tabsAwayMotion.fade, transform: [{ translateY: tabsAwayMotion.drop }] },
};

/**
 * A view that moves as the tabs step away on a phone (`TabBar hideOnScroll`, `floating.ts`); without `moves` it stays.
 * It only does that move: what else its content animates goes in a view of its own inside. On iOS and Android the native
 * driver moves it; on the web a CSS transition (`WebStyles`), which the browser plays beside the page's scripts, so it
 * stays smooth while the page is busy scrolling.
 */
export function TabsAwayView({
  moves,
  style,
  pointerEvents,
  children,
}: {
  moves?: TabsAwayMove;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none' | 'box-none';
  children: ReactNode;
}) {
  if (Platform.OS === 'web') {
    const data = moves ? ({ dataSet: { tabsMove: moves } } as object) : {};
    return (
      <View {...data} pointerEvents={pointerEvents} style={style}>
        {children}
      </View>
    );
  }
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, moves && nativeStyles[moves]]}>
      {children}
    </Animated.View>
  );
}
