// How the tab bar goes along with the scroll: the rules alone, without a screen, so they can be tested
// (scripts/tabsAway.test.mjs). `src/components/ui/tabsFollow.ts` feeds them the scroll, `tabsMover` moves what floats.
//
// All there is to know is one number, `start`: how far the page is scrolled where the tabs begin to sink. Past it they
// are as far down as the page has scrolled since, 1px for each px, up to `travel`, both ways. The native driver works
// that out from the scroll itself; `start` only changes while the tabs are all the way in or out, where it can't be
// seen, so it doesn't matter that it comes a moment after the scroll.

/** Up or down this far they stay as they are, all the way in or out: the small ups and downs of a resting or searching thumb (20 to 60px in the owner's recording) had them go and come all the time. */
export const waits = 48;
/** Nowhere before this, so a tab page's title has long finished shrinking (after 72px at most) when they start to go, and they are back before it grows. */
export const awayFrom = 120;
/** `start` for tabs that don't go, wherever the page scrolls. */
export const staysIn = 1e6;
/** Scrolled to the page's end they are all the way in, and count as there from then on. Positions are fractions. */
export const atEnd = 1;

/** How far down the tabs are (0 to `travel`), before the page's end takes them up with it. */
export function downAt(start: number, offset: number, travel: number): number {
  return Math.min(travel, Math.max(0, offset - start));
}

/** Where tabs that are all the way out start to come back, `waits` further up than `offset`. */
export function startWhenOut(offset: number, travel: number): number {
  return Math.max(awayFrom, offset - travel - waits);
}

/** `start` after the page has scrolled to `at` of at most `end`. */
export function followScroll(start: number, at: number, end: number, travel: number): number {
  // Bounced past its end (iOS) it is at its end, so bouncing back isn't scrolling up
  const offset = Math.min(at, Math.max(0, end));
  if (end - offset <= atEnd) return staysIn;
  const down = downAt(start, offset, travel);
  // Out: they come back counted from the furthest the page has been since
  if (down >= travel) return Math.max(start, startWhenOut(offset, travel));
  // On their way they follow, both ways
  if (down > 0) return start;
  // In: they go counted from the furthest up it has been since, and only with room to go all the way out and come back
  // with the page's end
  const next = Math.max(awayFrom, Math.min(start, offset + waits));
  return end - next < 2 * travel ? staysIn : next;
}

/** Let go of the page: where tabs that are on their way settle (0 in, `travel` out), or null where they stay. */
export function settlesAt(start: number, at: number, end: number, travel: number): number | null {
  const offset = Math.min(at, Math.max(0, end));
  const down = downAt(start, offset, travel);
  if (down <= 0 || down >= travel) return null;
  // Up with the page's end: part of it, wherever it stops
  if (end - offset <= down) return null;
  // Near the page's top there isn't enough scrolled for them to be out
  if (offset - awayFrom < travel) return 0;
  return down > travel / 2 ? travel : 0;
}
