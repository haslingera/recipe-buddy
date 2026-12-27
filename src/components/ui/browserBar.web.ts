import type { ViewStyle } from 'react-native';

// Chrome on Android hides its address bar while a page scrolls down, and lets the page's own scroll view do that as if
// it were the document (its "implicit root scroller"), as long as that view fills the window and nothing around it clips
// it (see `WebStyles`). The window then grows by the bar, but the layout doesn't: everything is as tall as the window with
// the bar there. So what hangs from the window's bottom is `fixed`, which the browser keeps at the bottom as it grows.

/**
 * The place of what hangs from the window's bottom over a page: on the window itself. Its `top` stays open: Chrome moves
 * a fixed view along with its bar only if it is held at the bottom alone (`ComputedStyle::IsFixedToBottom`). Held at both
 * ends it stays where the window's bottom was until the finger lifts, and then jumps. So it comes last in a style.
 */
export const overWindow = { position: 'fixed', top: 'auto' } as unknown as ViewStyle;

/**
 * How tall the window is now. While a finger moves the bar only the visual viewport says so, whichever way: `innerHeight`
 * stays what it was before until the scroll is over (as the bar comes back that is the taller one). Zoomed in the visual
 * viewport is only a part of the window.
 */
function windowHeight(): number {
  const visual = window.visualViewport;
  return visual && Math.abs(visual.scale - 1) < 0.01 ? visual.height : window.innerHeight;
}

type Scroller = { getScrollableNode?: () => HTMLElement } | HTMLElement | null;

/** How much taller the window is than the page's scroll view while the address bar is away: the page scrolls that much less far. */
export function barAwayRoom(scroller: unknown): number {
  const view = scroller as Scroller;
  const node = (view && 'getScrollableNode' in view && view.getScrollableNode?.()) || (view as HTMLElement | null);
  // Only a page as tall as the layout's window: another (under a navigation bar) stays as it is
  if (!node || Math.abs(node.clientHeight - document.documentElement.clientHeight) > 1) return 0;
  return Math.max(0, windowHeight() - node.clientHeight);
}

/** The least a page's content is tall to scroll by `by`: counted from the window without the address bar (`lvh`). */
export function tallEnoughToScroll(_window: number, by: number): ViewStyle {
  return { minHeight: `calc(100lvh + ${by}px)` } as unknown as ViewStyle;
}

// The window's height with the browser's bars there (`svh`) and without them (`lvh`). They only change with the window
let probe: HTMLElement | null = null;
let measured = { width: 0, height: 0, small: 0, bars: 0 };

function measure() {
  if (measured.width === window.innerWidth && measured.height === window.innerHeight) return measured;
  if (!probe) {
    probe = document.createElement('div');
    probe.setAttribute('data-browser-bar', '');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none;contain:strict';
    const bars = document.createElement('div');
    bars.style.height = 'calc(100lvh - 100svh)';
    probe.appendChild(bars);
    document.body.appendChild(probe);
  }
  const bars = (probe.firstElementChild as HTMLElement).getBoundingClientRect().height;
  measured = { width: window.innerWidth, height: window.innerHeight, small: probe.getBoundingClientRect().height, bars };
  return measured;
}

/** How much of the browser's own bars is away (0 to 1), frame by frame while a finger moves them. 0 where they never go. */
export function barGone(): number {
  if (typeof window === 'undefined' || !window.visualViewport) return 0;
  const { small, bars } = measure();
  // Under a pixel is a rounded height, not a bar
  if (bars < 1) return 0;
  const part = (windowHeight() - small) / bars;
  return part < 0.01 ? 0 : part > 0.99 ? 1 : part;
}

/** Calls back whenever the browser may have moved its bars. */
export function watchBar(moved: () => void) {
  if (typeof window !== 'undefined') window.visualViewport?.addEventListener('resize', moved);
}
