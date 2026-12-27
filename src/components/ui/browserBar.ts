import type { ViewStyle } from 'react-native';

/** The place of what hangs from the window's bottom over a page (in a browser: `browserBar.web.ts`). */
export const overWindow: ViewStyle = { position: 'absolute' };

/** How much taller a page's window is while the browser's address bar is away. No browser here. */
export function barAwayRoom(_scroller: unknown): number {
  return 0;
}

/** The least a page's content is tall to scroll by `by`, in a window `window` tall. */
export function tallEnoughToScroll(window: number, by: number): ViewStyle {
  return { minHeight: window + by };
}

/** How much of the browser's own bar is away (0 to 1). An app has none. */
export function barGone(): number {
  return 0;
}

export function watchBar(_moved: () => void) {}
