import { useLayoutEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { Animated } from './animated';
import { useFloatingPageScroll } from './tabsFollow';
import { registerTabsView, tabsAwayMove } from './tabsMover';

/** What moves with the tabs: the tabs and the sheet's end `sink` out of the window, what is docked over them `drop`s with them. */
export type TabsAwayMove = 'sink' | 'drop';

type Props = {
  moves?: TabsAwayMove;
  /** `sink` only: how much further than what is docked over the tabs it goes, to be out of the window. */
  further?: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none' | 'box-none';
  children: ReactNode;
};

/**
 * A view that goes along with the page's scroll as the tabs do (`TabBar hideOnScroll`, `tabsFollow.ts`); without `moves`
 * it stays. It only does that move, without fading: what else its content animates goes in a view of its own inside. The
 * native driver moves it on iOS and Android, the browser itself on the web.
 */
export function TabsAwayView({ moves, further = 0, ...props }: Props) {
  const extra = moves === 'sink' ? further : 0;
  return Platform.OS === 'web' ? <WebView moves={moves} extra={extra} {...props} /> : <NativeView moves={moves} extra={extra} {...props} />;
}

type ViewProps = Omit<Props, 'further'> & { extra: number };

function NativeView({ moves, extra, style, pointerEvents, children }: ViewProps) {
  const scroll = useFloatingPageScroll();
  // A page that doesn't hand over its scroll keeps them
  const moved = useMemo(() => ({ transform: [{ translateY: scroll ? tabsAwayMove(extra, scroll) : 0 }] }), [extra, scroll]);
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, moves && moved]}>
      {children}
    </Animated.View>
  );
}

function WebView({ moves, extra, style, pointerEvents, children }: ViewProps) {
  const view = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => (moves ? registerTabsView(view.current, extra) : undefined), [moves, extra]);
  const data = moves ? ({ dataSet: { tabsMove: moves } } as object) : {};
  return (
    <View {...data} ref={view} pointerEvents={pointerEvents} style={[style, moves && ({ '--tabs-further': `${extra}px` } as ViewStyle)]}>
      {children}
    </View>
  );
}
