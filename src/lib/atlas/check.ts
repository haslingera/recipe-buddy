// What the iPhone check (.github/workflows/ios-check.yml) needs from the app while it photographs it: see check.ios.ts.
// Everywhere else this does nothing.

/** The page in front, for the check to scroll. */
export type CheckedPage = { measure: () => { y: number; height: number; full: number }; scrollTo: (y: number) => void };

export function setCheckedPage(_page: CheckedPage): () => void {
  return () => {};
}

export function reportCheck(_event: Record<string, unknown>) {}
