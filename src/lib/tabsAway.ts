// When the tab bar steps away on a phone: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/floating.ts` feeds them the scroll and moves what floats.

/** Whether the tabs are away, and where the scroll last turned (null: not known yet, the next position counts as it). */
export type TabsScroll = { away: boolean; turn: number | null };

/** Down this far from where the scroll last turned, the tabs go. */
export const awayAfter = 24;
/** Up this far, they are back: quicker than they went, as whoever scrolls up may be after them. */
export const backAfter = 12;
/** This near the page's top they are there whatever the direction. Its end is no reason to come back: the owner asked. */
export const nearTop = 24;

/**
 * The tabs after the page has scrolled to `at` of at most `end`. `settling`: the page moved by itself (it glides
 * somewhere, its content changed size), which sends them neither away nor back.
 */
export function followScroll(tabs: TabsScroll, at: number, end: number, settling = false): TabsScroll {
  // Bounced past its end (iOS) it is at its end, so bouncing back isn't scrolling up
  const offset = Math.min(at, Math.max(0, end));
  if (offset < nearTop) return { away: false, turn: offset };
  if (settling || tabs.turn === null) return { away: tabs.away, turn: offset };
  if (tabs.away) {
    const turn = Math.max(tabs.turn, offset);
    return turn - offset >= backAfter ? { away: false, turn: offset } : { away: true, turn };
  }
  const turn = Math.min(tabs.turn, offset);
  return offset - turn >= awayAfter ? { away: true, turn: offset } : { away: false, turn };
}
