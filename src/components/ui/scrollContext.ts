import { createContext, useContext } from 'react';

/** What a page's scroll view lets its content do: read where it is, move it, and hear about it. Used to scroll while dragging. */
export type PageScroll = {
  offset: () => number;
  /** `animated` glides there (to bring something asked for into view); otherwise it jumps, as while dragging. */
  scrollTo: (y: number, animated?: boolean) => void;
  /** The visible part of the scroll view in window coordinates. */
  frame: () => Promise<{ top: number; height: number } | null>;
  subscribe: (listener: () => void) => () => void;
  /**
   * How far up from the bottom of the scroll view something floating over this page covers it, on iOS and Android (the
   * docked Save button of a form, `PageSubmit`): a focused field is kept above it as well as above the keyboard. Kept
   * per page, so a form further down the stack or in another tab doesn't move the fields of this one.
   */
  coveredBottom: () => number;
  coverBottom: (height: number) => void;
};

export const PageScrollContext = createContext<PageScroll | null>(null);

export function usePageScroll() {
  return useContext(PageScrollContext);
}
