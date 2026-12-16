import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Puts what it holds at the end of the document, so a position fixed to the window is the window's: inside a page, an
 * ancestor that moves (a page sliding in) would be what it is fixed to instead.
 */
export function OnTop({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
