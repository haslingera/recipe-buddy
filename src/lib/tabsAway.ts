// When the tab bar steps away: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/**
 * Whether the tabs are away, and what that is decided from: which way the page is scrolled (`way`, null: not known yet),
 * the furthest it has come that way (`furthest`, null: the next position counts as it), since when it goes that way
 * (`since`, ms), whether it turned round quickly to go there (`quick`), and when it last moved at all (`last`, ms).
 */
export type TabsScroll = { away: boolean; way: 'up' | 'down' | null; furthest: number | null; since: number; quick: boolean; last: number };

/** The tabs are there, and nothing is known of the scroll yet. */
export const tabsThere: TabsScroll = { away: false, way: null, furthest: null, since: -Infinity, quick: false, last: -Infinity };

/** This far the other way, the scroll has turned, and the tabs go or come: at once for a person, but not for a finger that only trembles or lifts. */
export const turnAfter = 12;
/**
 * Turned round again within this long (ms), the turn is ignored: scrolled up and down quickly, the tabs stay as they are.
 * Only once the page has gone one way for this long do they follow it again.
 */
export const quickTurn = 400;
/** Not moved for this long (ms), the page's next move is a new one, also if it goes on the same way. */
export const pause = 200;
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
 * The tabs after the page has scrolled to `at` of at most `end`, at the time `now` (ms). `settling`: the page moved by
 * itself (it glides somewhere, its content changed size), which sends them neither away nor back.
 */
export function followScroll(tabs: TabsScroll, at: number, end: number, now: number, settling = false): TabsScroll {
  // Bounced past its top or end (iOS) it is at its top or end, so bouncing back isn't scrolling
  const offset = Math.max(0, Math.min(at, end));
  const left = end - offset;
  const next = { ...turned(tabs, offset, now, settling), last: now };
  if (offset < nearTop || left <= atEnd) return { ...next, away: false };
  // Only a step further on moves them, and after a quick turn only once it has gone that way for a while
  const follows = next.way !== null && next.furthest === offset && (!next.quick || now - next.since >= quickTurn);
  if (!follows) return next;
  if (next.way === 'up') return { ...next, away: false };
  return { ...next, away: tabs.away || (offset >= awayFrom && left > nearEnd) };
}

/** Which way the page goes now that it is at `offset`; the tabs as they were. */
function turned(tabs: TabsScroll, offset: number, now: number, settling: boolean): TabsScroll {
  if (settling || tabs.furthest === null) return { ...tabs, way: null, furthest: offset };
  const moved = offset - tabs.furthest;
  if ((tabs.way === 'down' && moved >= 0) || (tabs.way === 'up' && moved <= 0)) {
    return now - tabs.last >= pause ? { ...tabs, furthest: offset, since: now, quick: false } : { ...tabs, furthest: offset };
  }
  if (Math.abs(moved) < turnAfter) return tabs;
  return { ...tabs, way: moved > 0 ? 'down' : 'up', furthest: offset, since: now, quick: now - tabs.since < quickTurn };
}
