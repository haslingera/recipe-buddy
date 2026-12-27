import { useMemo, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { tabsAwayCss, tabsAwayMove, useFloatingPageLeft } from './floating';
import { Animated } from './animated';

/** What moves as the tabs step away: the tabs and the sheet's end `sink` out of the window, what is docked over them `drop`s with them. */
export type TabsAwayMove = 'sink' | 'drop';

/**
 * A view that moves as the tabs step away (`TabBar hideOnScroll`, `floating.ts`); without `moves` it stays.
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
  /** `sink` only: how much further than what is docked over the tabs it goes, to be out of the window. */
  further?: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none' | 'box-none';
  children: ReactNode;
}) {
  const extra = moves === 'sink' ? further : 0;
  const left = useFloatingPageLeft();
  const moved = useMemo(() => ({ transform: [{ translateY: tabsAwayMove(extra, left) }] }), [extra, left]);
  const css = useMemo(() => (Platform.OS === 'web' && extra ? tabsAwayCss() : null), [extra]);
  if (Platform.OS === 'web') {
    const data = moves ? ({ dataSet: { tabsMove: moves } } as object) : {};
    return (
      <View {...data} pointerEvents={pointerEvents} style={style}>
        {/* The way they share is moved here above, in the same time for all of them; what they go further is a move of its
            own inside. As one, turning back midway had them out of step: a browser shortens a move it turns by how far it was */}
        {extra ? (
          <View {...({ dataSet: { tabsMove: 'further' } } as object)} pointerEvents={pointerEvents} style={{ '--tabs-further': `${extra}px`, ...(css ? { '--tabs-out': css.out, '--tabs-back': css.back } : null) } as ViewStyle}>
            {children}
          </View>
        ) : (
          children
        )}
      </View>
    );
  }
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, moves && moved]}>
      {children}
    </Animated.View>
  );
}
