// When the tab bar steps away: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/**
 * Whether the tabs are away, and what that is decided from: which way the page is scrolled (`way`, null: not known yet),
 * the furthest it has come that way (`furthest`, null: the next position counts as it), when it last turned round (`turns`,
 * ms, the latest first, at most three), how long it must go this way before the tabs follow (`wait`, ms), and when it last
 * moved at all (`last`, ms).
 */
export type TabsScroll = { away: boolean; way: 'up' | 'down' | null; furthest: number | null; turns: number[]; wait: number; last: number };

/** The tabs are there, and nothing is known of the scroll yet. */
export const tabsThere: TabsScroll = { away: false, way: null, furthest: null, turns: [], wait: 0, last: -Infinity };

/** This far the other way, the scroll has turned, and the tabs go or come: at once for a person, but not for a finger that only trembles or lifts. */
export const turnAfter = 12;
/**
 * Turned round again within `quickTurn` (ms), the tabs follow only once the page has gone that way for `quickWait`: a
 * short correction doesn't move them, a scroll does.
 */
export const quickTurn = 400;
export const quickWait = 350;
/**
 * Turned round for the fourth time within `restlessTurns` (ms), the page is scrolled up and down quickly, and the tabs stay
 * as they are unless it goes one way for `restlessWait`. It is the pace of several turns that tells: in the owner's
 * recordings (scripts/tabsAway.test.mjs) four turns took about 950ms up and down quickly, and never under 1660 otherwise,
 * while a single swing can be as short in both.
 */
export const restlessTurns = 1600;
export const restlessWait = 1200;
/** Not moved for this long (ms), what was before is forgotten, and the next move is a new one. A thumb rests up to 450ms between two swings. */
export const pause = 500;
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
  // Only a step further on moves them
  if (next.way === null || next.furthest !== offset) return next;
  // Turned round just before the end, where they were coming up with it: they come all the way, rather than sink again
  if (next.way === 'up' && tabs.way === 'down' && tabs.furthest !== null && end - tabs.furthest <= nearEnd) return { ...next, away: false };
  if (now - (next.turns[0] ?? -Infinity) < next.wait) return next;
  if (next.way === 'up') return { ...next, away: false };
  return { ...next, away: tabs.away || (offset >= awayFrom && left > nearEnd) };
}

/** Which way the page goes now that it is at `offset`; the tabs as they were. */
function turned(before: TabsScroll, offset: number, now: number, settling: boolean): TabsScroll {
  if (settling || before.furthest === null) return { ...before, way: null, furthest: offset };
  const moved = offset - before.furthest;
  const rested = now - before.last >= pause;
  // Forgotten with the first step after a rest, however small it is: the turn may only show with the next one
  const tabs = rested ? { ...before, turns: [], wait: 0 } : before;
  if ((tabs.way === 'down' && moved >= 0) || (tabs.way === 'up' && moved <= 0)) {
    return { ...tabs, furthest: offset, turns: rested ? [now] : tabs.turns };
  }
  if (Math.abs(moved) < turnAfter) return tabs;
  const [latest = -Infinity, , third = -Infinity] = tabs.turns;
  const wait = now - third < restlessTurns ? restlessWait : now - latest < quickTurn ? quickWait : 0;
  return { ...tabs, way: moved > 0 ? 'down' : 'up', furthest: offset, turns: [now, ...tabs.turns].slice(0, 3), wait };
}
