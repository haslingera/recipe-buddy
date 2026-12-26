// When the tab bar steps away: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/**
 * Whether the tabs are away, and what that is decided from: where the way down counts from (`turn`, null: not known yet,
 * the next position counts as it), the furthest down since the page last went up (`lowest`), and when it last went up
 * (`upAt`, ms).
 */
export type TabsScroll = { away: boolean; turn: number | null; lowest: number; upAt: number };

/** The tabs are there, and nothing is known of the scroll yet. */
export const tabsThere: TabsScroll = { away: false, turn: null, lowest: 0, upAt: -Infinity };

/** Down this far from where the scroll last turned, the tabs go. */
export const awayAfter = 80;
/** Up this far counts as scrolling up, and has them back: at once for a person, but not for a finger that only trembles or lifts. */
export const upAfter = 12;
/**
 * For this long (ms) after the page last went up they don't go, however far down it is scrolled. So scrolling up and
 * down quickly has them come back once and then stay, rather than go and come each time.
 */
export const stayAfterUp = 600;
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
  const from = tabs.turn ?? offset;
  const lowest = tabs.turn === null ? offset : Math.max(tabs.lowest, offset);
  const up = !settling && lowest - offset >= upAfter;
  const upAt = up ? now : tabs.upAt;
  // Down from the very top counts from there, so they always go at `awayFrom`, however far apart the scroll events are
  if (offset < nearTop) return { away: false, turn: tabs.away || up ? offset : Math.min(from, offset), lowest: up ? offset : lowest, upAt };
  const left = end - offset;
  if (left <= atEnd || settling) return { away: tabs.away && left > atEnd, turn: offset, lowest: offset, upAt };
  if (up) return { away: false, turn: offset, lowest: offset, upAt };
  if (tabs.away) return { ...tabs, lowest };
  const turn = Math.min(from, offset);
  const away = offset >= awayFrom && left > nearEnd && offset - turn >= awayAfter && now - upAt >= stayAfterUp;
  return { away, turn, lowest, upAt };
}
