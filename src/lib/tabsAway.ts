// When the tab bar steps away on a phone: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/**
 * Whether the tabs are away, and where the scroll last turned (null: not known yet, the next position counts as it).
 * `stays`: they came back near the page's end, and stay until the page is scrolled well away from it (`endStretch`).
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
 * Tabs that came back within this much of the page's end (with it, or by scrolling up) stay until the page is scrolled
 * further from it: flicking up and down there had them leave and come back each time (the owner). Not simply never
 * leaving in this stretch, or a short page would never hide them at all.
 */
export const endStretch = 600;
/** Scrolled to the page's end they are all the way in, and count as there from then on. Positions are fractions. */
export const atEnd = 1;

/**
 * The tabs after the page has scrolled to `at` of at most `end`. `settling`: the page moved by itself (it glides
 * somewhere, its content changed size), which sends them neither away nor back.
 */
export function followScroll(tabs: TabsScroll, at: number, end: number, settling = false): TabsScroll {
  // Bounced past its end (iOS) it is at its end, so bouncing back isn't scrolling up
  const offset = Math.min(at, Math.max(0, end));
  if (offset < nearTop) return { away: false, turn: offset };
  const left = end - offset;
  if (left <= atEnd) return { away: false, turn: offset, stays: true };
  const stays = Boolean(tabs.stays) && left <= endStretch;
  if (settling || tabs.turn === null) return { away: tabs.away, turn: offset, stays };
  if (tabs.away) {
    const turn = Math.max(tabs.turn, offset);
    return turn - offset >= backAfter ? { away: false, turn: offset, stays: left <= endStretch } : { away: true, turn, stays };
  }
  const turn = Math.min(tabs.turn, offset);
  const goes = !stays && offset >= awayFrom && left > nearEnd && offset - turn >= awayAfter;
  return goes ? { away: true, turn: offset, stays } : { away: false, turn, stays };
}
