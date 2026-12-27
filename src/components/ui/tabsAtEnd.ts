// On the web only (tabsAtEnd.web.ts): on iOS and Android `tabsAwayMove` (floating.ts) ties the tabs to the page's end.

/** The page's scroll view has `left` to scroll to its end, while the tabs are away. */
export function tieTabsToEnd(_scroller: unknown, _left: number) {}

/** They are no longer part of the page's end: `change` says where they belong now, and they go there from where they are. */
export function untieTabs(change: () => void) {
  change();
}
