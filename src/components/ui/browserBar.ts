import type { ViewStyle } from 'react-native';

/** The place of what hangs from the window's bottom over a page (in a browser: `browserBar.web.ts`). */
export const overWindow: ViewStyle = { position: 'absolute' };

/** The least a page's content is tall to scroll by `by`, in a window `window` tall. */
export function tallEnoughToScroll(window: number, by: number): ViewStyle {
  return { minHeight: window + by };
}
