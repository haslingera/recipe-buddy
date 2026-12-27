// When the tab bar steps away: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/** Whether the tabs are away, and where the scroll last turned (null: not known yet, the next position counts as it). */
export type TabsScroll = { away: boolean; turn: number | null };

/**
 * Down this far from where the scroll last turned, the tabs go. Less, and the small ups and downs of a resting or
 * searching thumb (20 to 60px in the owner's recording) had them go and come all the time.
 */
export const awayAfter = 80;
/** Up this far, they are back: quicker than they went, as whoever scrolls up may be after them. */
export const backAfter = 48;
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
  // Down from the very top counts from there, so they always go at `awayFrom`, however far apart the scroll events are
  if (offset < nearTop) return { away: false, turn: tabs.away || tabs.turn === null ? offset : Math.min(tabs.turn, offset) };
  const left = end - offset;
  if (left <= atEnd) return { away: false, turn: offset };
  if (settling || tabs.turn === null) return { away: tabs.away, turn: offset };
  if (tabs.away) {
    const turn = Math.max(tabs.turn, offset);
    return turn - offset >= backAfter ? { away: false, turn: offset } : { away: true, turn };
  }
  const turn = Math.min(tabs.turn, offset);
  const goes = offset >= awayFrom && left > Math.max(nearEnd, speed * timeAway) && offset - turn >= awayAfter;
  return goes ? { away: true, turn: offset } : { away: false, turn };
}

/** How fast a page is scrolled: `speed` in px/ms, Infinity while that isn't known yet. The rest is what it is worked out from. */
export type Pace = { offset: number; time: number; began: number; down: boolean; kept: number; speed: number };

/** A pause this long (ms) starts a new scroll, whose first step says nothing about its speed. */
export const scrollPause = 100;
/** A flick speeds up at first and would look slow: its speed counts once it has gone one way for this long (ms). */
const speedingUp = 100;

/** The pace after a scroll event at `time`, given the one before (null: another page). It slows down gradually, so one short step between two long ones doesn't count as slow. */
export function followPace(before: Pace | null, offset: number, time: number): Pace {
  if (!before || time - before.time >= scrollPause) return { offset, time, began: time, down: true, kept: 0, speed: Infinity };
  const since = time - before.time;
  // Two events in the same millisecond are taken together
  if (since <= 0) return before;
  const down = offset === before.offset ? before.down : offset > before.offset;
  const turned = down !== before.down;
  const began = turned ? before.time : before.began;
  const kept = Math.max(Math.abs(offset - before.offset) / since, turned ? 0 : before.kept * 0.8);
  return { offset, time, began, down, kept, speed: time - began < speedingUp ? Infinity : kept };
}

/**
 * The tabs in a browser whose own bar goes as the page scrolls (Chrome on Android): how much of their way out they have
 * gone (0 to 1), once that bar went from `was` to `gone` (0 there, 1 away). They go and come with it, and never turn back
 * for it: already further on its way, they wait until it has caught up.
 */
export function followBar(tabs: number, was: number, gone: number): number {
  return gone > was ? Math.max(tabs, gone) : Math.min(tabs, gone);
}

/**
 * What the scroll alone says (`next`), where the browser's bar leads: the tabs go by it only if that bar is away already,
 * and come by it only if it is there already, or at the page's top and end (`edge`). Otherwise they wait for the bar.
 */
export function unlessBarLeads(before: TabsScroll, next: TabsScroll, gone: number, edge: boolean): TabsScroll {
  const waits = next.away ? !before.away && gone < 1 : before.away && gone > 0 && !edge;
  return waits ? { away: before.away, turn: next.turn } : next;
}
