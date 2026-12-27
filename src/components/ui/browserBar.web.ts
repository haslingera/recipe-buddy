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

/** The least a page's content is tall to scroll by `by`: counted from the window without the address bar (`lvh`). */
export function tallEnoughToScroll(_window: number, by: number): ViewStyle {
  return { minHeight: `calc(100lvh + ${by}px)` } as unknown as ViewStyle;
}
