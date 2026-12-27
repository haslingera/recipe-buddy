// On the web only (documentScroll.web.ts): an app has no address bar.

/** The page in front, by its scroll view: gives back what says it no longer is. */
export function scrollWithDocument(_scroller: unknown): () => void {
  return () => {};
}

export function documentScrolls(): boolean {
  return false;
}
