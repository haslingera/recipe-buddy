// When the tab bar steps away: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/**
 * Whether the tabs are away, and what that is decided from: which way the page is scrolled (`way`, null: not known yet),
 * the furthest it has come that way (`furthest`, null: the next position counts as it), whether a finger is on the page
 * (`finger`), and whether the tabs have come back under it and stay until the next one (`held`).
 */
export type TabsScroll = { away: boolean; way: 'up' | 'down' | null; furthest: number | null; finger: boolean; held: boolean };

/** The tabs are there, and nothing is known of the scroll yet. */
export const tabsThere: TabsScroll = { away: false, way: null, furthest: null, finger: false, held: false };

/** This far down the tabs go, this far up they are back: at once for a person, but not for a finger that only trembles or lifts. */
export const turnAfter = 12;
/** Nowhere before this, so a tab page's title has long finished shrinking (after 72px at most) when they start to go. */
export const awayFrom = 120;
/**
 * This near the page's top they are there whatever the direction, before the title starts to grow; a little less than
 * `awayFrom`, so a resting thumb there doesn't flip them.
 */
export const nearTop = 96;
/**
 * This near the page's end, tabs that are there never go. While they are away they are part of its end and come up with it
 * (`tabsAwayMove`, `tabsAtEnd.web.ts`), so leaving here they would only come straight back. With `awayFrom` it also says
 * how short a page can be for them to go at all: at 240 a list of eleven recipes (about 300px to scroll) kept them.
 */
export const nearEnd = 120;
/** Scrolled to the page's end they are all the way in, and count as there from then on. Positions are fractions. */
export const atEnd = 1;

/**
 * The tabs after the page has scrolled to `at` of at most `end`. `settling`: the page moved by itself (it glides
 * somewhere, its content changed size), which sends them neither away nor back.
 *
 * Once they have come back under a finger they stay until it is lifted and the page is touched again, so moving up and
 * down without lifting it doesn't have them go and come each time.
 */
export function followScroll(tabs: TabsScroll, at: number, end: number, settling = false): TabsScroll {
  // Bounced past its top or end (iOS) it is at its top or end, so bouncing back isn't scrolling
  const offset = Math.max(0, Math.min(at, end));
  const left = end - offset;
  const next = turned(tabs, offset, settling);
  const back = { ...next, away: false, held: next.held || (tabs.away && tabs.finger) };
  if (offset < nearTop || left <= atEnd) return back;
  // Only a step further on moves them
  if (next.way === null || next.furthest !== offset) return next;
  if (next.way === 'up') return back;
  return { ...next, away: tabs.away || (!tabs.held && offset >= awayFrom && left > nearEnd) };
}

/** A finger is put on the page or lifted from it. Each one starts afresh: the way counts from where it is put down. */
export function followFinger(tabs: TabsScroll, down: boolean): TabsScroll {
  return down ? { ...tabs, way: null, furthest: null, finger: true, held: false } : { ...tabs, finger: false };
}

/** Which way the page goes now that it is at `offset`; the tabs as they were. */
function turned(tabs: TabsScroll, offset: number, settling: boolean): TabsScroll {
  if (settling || tabs.furthest === null) return { ...tabs, way: null, furthest: offset };
  const moved = offset - tabs.furthest;
  if ((tabs.way === 'down' && moved >= 0) || (tabs.way === 'up' && moved <= 0)) return { ...tabs, furthest: offset };
  if (Math.abs(moved) < turnAfter) return tabs;
  return { ...tabs, way: moved > 0 ? 'down' : 'up', furthest: offset };
}
