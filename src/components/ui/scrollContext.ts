import { createContext, useContext } from 'react';

/** What a page's scroll view lets its content do: read where it is, move it, and hear about it. Used to scroll while dragging. */
export type PageScroll = {
  offset: () => number;
  /** `animated` glides there (to bring something asked for into view); otherwise it jumps, as while dragging. */
  scrollTo: (y: number, animated?: boolean) => void;
  /** The visible part of the scroll view in window coordinates. */
  frame: () => Promise<{ top: number; height: number } | null>;
  subscribe: (listener: () => void) => () => void;
};

export const PageScrollContext = createContext<PageScroll | null>(null);

export function usePageScroll() {
  return useContext(PageScrollContext);
}
