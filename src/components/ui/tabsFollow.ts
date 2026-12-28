import { useEffect, useSyncExternalStore, type RefObject } from 'react';

import { atEnd, downAt, followScroll, settlesAt, startWhenOut, staysIn } from '@/lib/tabsAway';

import type { Animated } from './animated';
import { tabsMover } from './tabsMover';
import { tabsAwayDrop, type TabsHeld } from './tabsPlace';

// The tabs follow the finger, at every width and on every platform: they sink out of the window with the page as it
// scrolls down and come back with it (`TabBar hideOnScroll`, spec mock docs/mocks/tabs-follow-the-finger.html). The
// platform works out where they are from the scroll itself and `startsAt` (`tabsMover`), so they stick to the page and
// nothing renders while one scrolls. Here is when `startsAt` changes (the rules: src/lib/tabsAway.ts) and what plays by
// itself: settling where a finger left them halfway, and coming back for a selection or the keyboard.

/** The scroll has been quiet for this long (ms) with no finger on the page: it has come to rest. */
const scrollRests = 120;

/** Where the page is scrolled as the tabs begin to sink. */
let startsAt = staysIn;
/** What `tabsMover` was told last: `startsAt` also changes while nothing of it can be seen, and is handed on as the scroll turns. */
let told = staysIn;
// Whether the tabs may go along now, and whether what plays jumps instead
let hiding = false;
let hidingStill = false;
let held: TabsHeld | null = null;
// The page in front: where it is scrolled, how far it can, which way it went last, and whether a finger is on it
let pageAt = 0;
let pageEnd = 0;
let fingerOn = false;
let restTimer: ReturnType<typeof setTimeout> | undefined;
// `stopping`: touched while settling, and not known yet where that was
let plays: 'settling' | 'stopping' | 'back' | null = null;

function tell() {
  if (told === startsAt) return;
  told = startsAt;
  tabsMover.setStart(startsAt);
}

/** Lets nothing play any more, and has them at `start`. */
function jumpTo(start: number) {
  clearTimeout(restTimer);
  plays = null;
  startsAt = start;
  told = start;
  tabsMover.jumpTo(start, held);
}

/** The tabs are back, from wherever they are: gliding, or at once. */
function bringBack(still: boolean) {
  if (held) return;
  const there = !plays && downAt(startsAt, pageAt, tabsAwayDrop) === 0;
  if (still || there || !pageScroll) return jumpTo(staysIn);
  if (plays === 'back') return;
  clearTimeout(restTimer);
  plays = 'back';
  tabsMover.bringBack(() => jumpTo(staysIn));
}

/** What the tab bar allows: whether it may go along with the scroll (`on`), and whether what it plays jumps (`still`). */
export function setTabsHiding({ on, still }: { on: boolean; still: boolean }) {
  const changed = on !== hiding;
  hiding = on;
  hidingStill = still;
  // Not allowed any more (a selection, the keyboard): back, and there until the page is scrolled down again
  if (!on && changed) bringBack(still);
  // Asked to jump while on its way back: it is there
  else if (still && plays === 'back') jumpTo(staysIn);
}

/** The scroll of the page in front: how far it is scrolled and what it has left, on the native side, and its scroll view. */
export type FloatingPageScroll = { offset: Animated.Value; left: Animated.AnimatedInterpolation<number>; scroller: RefObject<unknown> };
let pageScroll: FloatingPageScroll | null = null;
const pageScrollListeners = new Set<() => void>();

/** The page in front hands over its scroll (`Screen`). Gives back what takes it away again. */
export function setFloatingPageScroll(scroll: FloatingPageScroll) {
  // The tabs are in on a page that comes in front, wherever it is scrolled to
  jumpTo(staysIn);
  fingerOn = false;
  pageScroll = scroll;
  tabsMover.setPage(scroll.scroller.current);
  pageScrollListeners.forEach((listener) => listener());
  return () => {
    // The next page may have handed over its own already
    if (pageScroll !== scroll) return;
    jumpTo(staysIn);
    pageScroll = null;
    tabsMover.setPage(null);
    pageScrollListeners.forEach((listener) => listener());
  };
}

export function useFloatingPageScroll() {
  return useSyncExternalStore(
    (listener) => {
      pageScrollListeners.add(listener);
      return () => pageScrollListeners.delete(listener);
    },
    () => pageScroll,
    () => null,
  );
}

/**
 * The page in front has scrolled to `offset` of at most `end`: the tabs have gone along already; this only says where
 * they start from next (`followScroll`). Only `useCollapsingTitle` calls it.
 */
export function trackFloatingScroll(offset: number, end: number) {
  const at = Math.min(offset, Math.max(0, end));
  const by = at - pageAt;
  pageAt = at;
  pageEnd = end;
  if (!hiding || held || !pageScroll) return;
  const now = Date.now();
  // A long glide takes as long as it takes: it lasts until the scroll has been quiet for a moment
  // (at most `longestGlide`, so a person who scrolls on right after it isn't taken for it)
  if (now < glidingUntil) glidingUntil = Math.min(Math.max(glidingUntil, now + 120), glideStarted + longestGlide);
  if (plays === 'settling' && by !== 0) stopSettling();
  if (plays) return;
  if (now < settlingUntil || now < glidingUntil) {
    // As they were before it moved
    holdTabs(pageAt - by);
  } else {
    // Handed on before the scroll goes the way they would move: all the way in as it goes down, out as it goes up
    const before = downAt(startsAt, pageAt - by, tabsAwayDrop);
    if ((by > 0 && before <= 0) || (by < 0 && before >= tabsAwayDrop)) tell();
    startsAt = followScroll(startsAt, offset, end, tabsAwayDrop);
    if (startsAt === staysIn) tell();
  }
  tabsMover.scrolled();
  settleOnceQuiet();
}

/** The page is about to move by itself: tabs that are in or out stay so (out only until the page is near its top); on their way they go along. */
function holdTabs(at = pageAt) {
  const down = downAt(startsAt, at, tabsAwayDrop);
  if (down <= 0 || pageEnd - pageAt <= atEnd) startsAt = staysIn;
  else if (down >= tabsAwayDrop) startsAt = startWhenOut(0, tabsAwayDrop);
  tell();
}

/** A finger is on the page (it holds the tabs where they are), or has let go of it (they settle once it is at rest). */
export function floatingPageTouched(on: boolean) {
  fingerOn = on;
  if (on) {
    clearTimeout(restTimer);
    if (plays === 'settling') stopSettling();
    // Known before it moves, as the page has just come to a stop under the finger
    else if (!plays && !held && pageScroll) tell();
  } else {
    settleOnceQuiet();
  }
}

function settleOnceQuiet() {
  clearTimeout(restTimer);
  if (!fingerOn && !plays) restTimer = setTimeout(settleTabs, scrollRests);
}

/** Left on their way, they go to the nearer side. */
function settleTabs() {
  if (!hiding || held || fingerOn || plays || !pageScroll) return;
  tell();
  const to = settlesAt(startsAt, pageAt, pageEnd, tabsAwayDrop);
  if (to === null) return;
  // From there they wait again before they move; the page rests, so this isn't seen
  const next = to === 0 ? followScroll(staysIn, pageAt, pageEnd, tabsAwayDrop) : startWhenOut(pageAt, tabsAwayDrop);
  if (hidingStill) return jumpTo(next);
  plays = 'settling';
  tabsMover.settle(downAt(startsAt, pageAt, tabsAwayDrop), to, pageAt, (finished, start) => {
    // Something else has them meanwhile
    if (plays !== 'settling' && plays !== 'stopping') return;
    plays = null;
    // Touched on the way, they go on with the finger from where they are
    startsAt = finished ? next : start;
    told = startsAt;
    tabsMover.setStart(startsAt);
    if (!finished) settleOnceQuiet();
  });
}

function stopSettling() {
  plays = 'stopping';
  tabsMover.stop();
}

// Until then the scroll is the page moving by itself, not the person
let settlingUntil = 0;
let glidingUntil = 0;
let glideStarted = 0;
const longestGlide = 1200;

/**
 * A page's content changed size (and `scrollable` says whether it can scroll at all now): what the scroll position
 * does for a moment after is not the person scrolling. A page that doesn't scroll has nothing to make room for.
 */
export function floatingContentResized(scrollable: boolean) {
  settlingUntil = Date.now() + 300;
  if (!scrollable) showTabs();
  else if (hiding && !held && pageScroll && !plays) holdTabs();
}

/** The page is about to scroll somewhere by itself (to a step, to its top), or jumps there: the tabs stay as they are meanwhile. */
export function floatingPageGlides(animated: boolean) {
  glideStarted = Date.now();
  glidingUntil = glideStarted + (animated ? 600 : 100);
  // Before it moves, as they would go along with its first step
  if (hiding && !held && pageScroll && !plays) holdTabs();
}

/** The tabs are back: another page or tab is in front, or the keyboard's focus has come to them. */
export function showTabs() {
  bringBack(hidingStill);
}

/** While set, the tabs are away or halfway whatever the scroll (a screen's `tabs` knob, for the screen atlas). */
export function useTabsHeld(at: string | undefined) {
  const next = at === 'away' || at === 'half' ? at : null;
  useEffect(() => {
    if (!next) return;
    held = next;
    jumpTo(staysIn);
    return () => {
      held = null;
      jumpTo(staysIn);
    };
  }, [next]);
}
