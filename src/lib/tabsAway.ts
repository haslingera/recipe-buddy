// When the tab bar steps away on a phone: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/**
 * Whether the tabs are away, and where the scroll last turned (null: not known yet, the next position counts as it).
 * `stays`: they came back near the page's end, and stay until the page is scrolled well away from it (`staysFor`).
 */
export type TabsScroll = { away: boolean; turn: number | null; stays?: boolean };

/** Down this far from where the scroll last turned, the tabs go. */
export const awayAfter = 24;
/** Up this far, they are back: quicker than they went, as whoever scrolls up may be after them. */
export const backAfter = 12;
/** Nowhere before this, so a tab page's title has long finished shrinking (after 72px at most) when they start to go. */
export const awayFrom = 120;
/**
 * This near the page's top they are there whatever the direction, before the title starts to grow; a little less than
 * `awayFrom`, so a resting thumb there doesn't flip them.
 */
export const nearTop = 96;
/**
 * This near the page's end, tabs that are there never go. While they are away they are part of its end and come up with it
 * (`tabsAwayMove`, `tabsAtEnd.web.ts`), so leaving here they would only come straight back.
 */
export const nearEnd = 240;
/**
 * Tabs that came back with the page's end, or by scrolling up within `endStretch` of it, stay until the page is scrolled
 * further than `staysFor` from it: flicking up and down there had them leave and come back each time (the owner). Not
 * simply never leaving in this stretch, or a short page would never hide them at all.
 */
export const endStretch = 600;
export const staysFor = 1200;
/**
 * At the speed the page is scrolled at, it must be at least this long (ms) before the page is at its end, or the tabs
 * don't go: on their way out for 400ms, a flick to the end had them come straight back. They go once it slows down.
 */
export const timeAway = 500;
/** Scrolled to the page's end they are all the way in, and count as there from then on. Positions are fractions. */
export const atEnd = 1;

/**
 * The tabs after the page has scrolled to `at` of at most `end`. `settling`: the page moved by itself (it glides
 * somewhere, its content changed size), which sends them neither away nor back. `speed`: how fast it is scrolled (px/ms).
 */
export function followScroll(tabs: TabsScroll, at: number, end: number, settling = false, speed = 0): TabsScroll {
  // Bounced past its end (iOS) it is at its end, so bouncing back isn't scrolling up
  const offset = Math.min(at, Math.max(0, end));
  if (offset < nearTop) return { away: false, turn: offset };
  const left = end - offset;
  if (left <= atEnd) return { away: false, turn: offset, stays: true };
  const stays = Boolean(tabs.stays) && left <= staysFor;
  if (settling || tabs.turn === null) return { away: tabs.away, turn: offset, stays };
  if (tabs.away) {
    const turn = Math.max(tabs.turn, offset);
    return turn - offset >= backAfter ? { away: false, turn: offset, stays: stays || left <= endStretch } : { away: true, turn, stays };
  }
  const turn = Math.min(tabs.turn, offset);
  const goes = !stays && offset >= awayFrom && left > Math.max(nearEnd, speed * timeAway) && offset - turn >= awayAfter;
  return goes ? { away: true, turn: offset, stays } : { away: false, turn, stays };
}

/** How fast a page is scrolled: `speed` in px/ms, Infinity while that isn't known yet. The rest is what it is worked out from. */
export type Pace = { offset: number; time: number; began: number; down: boolean; kept: number; speed: number };

/** A pause this long (ms) starts a new scroll, whose first step says nothing about its speed. */
const pause = 100;
/** A flick speeds up at first and would look slow: its speed counts once it has gone one way for this long (ms). */
const speedingUp = 100;

/** The pace after a scroll event at `time`, given the one before (null: another page). It slows down gradually, so one short step between two long ones doesn't count as slow. */
export function followPace(before: Pace | null, offset: number, time: number): Pace {
  if (!before || time - before.time >= pause) return { offset, time, began: time, down: true, kept: 0, speed: Infinity };
  const since = time - before.time;
  // Two events in the same millisecond are taken together
  if (since <= 0) return before;
  const down = offset === before.offset ? before.down : offset > before.offset;
  const turned = down !== before.down;
  const began = turned ? before.time : before.began;
  const kept = Math.max(Math.abs(offset - before.offset) / since, turned ? 0 : before.kept * 0.8);
  return { offset, time, began, down, kept, speed: time - began < speedingUp ? Infinity : kept };
}
