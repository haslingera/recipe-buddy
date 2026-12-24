import { useMemo, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { tabsAwayMove, useFloatingPageLeft } from './floating';
import { Animated } from './animated';

/** What moves as the tabs step away: the tabs `sink` out of the window (and the band behind them, with nothing over them), what floats over them and its band `drop` into their place. */
export type TabsAwayMove = 'sink' | 'drop';

/**
 * A view that moves as the tabs step away on a phone (`TabBar hideOnScroll`, `floating.ts`); without `moves` it stays.
 * It only does that move, without fading: what else its content animates goes in a view of its own inside. On iOS and Android the native
 * driver moves it; on the web a CSS transition (`WebStyles`), which the browser plays beside the page's scripts, so it
 * stays smooth while the page is busy scrolling. Over the page's last pixels it comes back with the page
 * (`tabsAwayMove`, on the web `tabsAtEnd.web.ts`).
 */
export function TabsAwayView({
  moves,
  further = 0,
  style,
  pointerEvents,
  children,
}: {
  moves?: TabsAwayMove;
  /** `sink` only: how much further than what floats over the tabs it goes, to be out of the window. */
  further?: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none' | 'box-none';
  children: ReactNode;
}) {
  const extra = moves === 'sink' ? further : 0;
  const left = useFloatingPageLeft();
  const moved = useMemo(() => ({ transform: [{ translateY: tabsAwayMove(extra, left) }] }), [extra, left]);
  if (Platform.OS === 'web') {
    const data = moves ? ({ dataSet: { tabsMove: moves } } as object) : {};
    return (
      <View {...data} pointerEvents={pointerEvents} style={[style, extra ? ({ '--tabs-further': `${extra}px` } as ViewStyle) : null]}>
        {children}
      </View>
    );
  }
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, moves && moved]}>
      {children}
    </Animated.View>
  );
}
