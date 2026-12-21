import type { ReactNode } from 'react';

/**
 * Puts what it holds over everything, placed from the window (`OnTop.web.tsx`). Only the web needs it, for a tooltip
 * on a piece of text; elsewhere nothing is shown.
 */
export function OnTop(_props: { children: ReactNode }) {
  return null;
}
