import { radius } from '@/theme';

import { dockRise } from './floating';

// How far the tabs and what floats over them go, the same on every platform (`TabsAwayView`, `tabsFollow.ts`)

/** How far the tabs, the sheet's end and what is docked in it move: until what is docked is as far from the window's bottom as it was from the sheet's end. The same for all, so the room between them stays as it is most of the way. */
export const tabsAwayDrop = dockRise;
/** The tabs and the sheet's end go on by this and what they sit higher over a gesture bar, so its round corners are out of the window too. */
export const tabsAwayFurther = radius.sheet + 2;
/** The part of the way after which they do, where they are nearly out. */
const furtherFrom = 0.6;
/** How far they are at `part` of the way (0 to 1): they never fade, so they go all the way out of the window. */
export const tabsAwayAt = (part: number, further: number) => part * tabsAwayDrop + further * (Math.max(0, part - furtherFrom) / (1 - furtherFrom)) ** 2;
const steps = [0, 0.6, 0.7, 0.8, 0.9, 1];
/** The same as points to go between in a line. */
export const tabsAwayParts = (further: number) => ({ inputRange: steps, outputRange: steps.map((part) => tabsAwayAt(part, further)) });
/** For what they do play by themselves (settling, coming back for a selection): it starts and lands gently. */
export const tabsAwayCurve = [0.4, 0, 0.2, 1] as const;

/** Where a knob holds the tabs, for the screen atlas. */
export type TabsHeld = 'away' | 'half';

/** What moves the tabs: the native driver (`tabsMover.ts`), or the browser along the scroll (`tabsMover.web.ts`). */
export type TabsMover = {
  /** The scroll view of the page in front (web). */
  setPage: (scroller: unknown) => void;
  /** The page has scrolled, for a browser that can't move them along the scroll itself. */
  scrolled: () => void;
  /** From where on they sink, 1px for each px the page scrolls. */
  setStart: (at: number) => void;
  /** The same at once, whatever plays, or `held` there. */
  jumpTo: (at: number, held: TabsHeld | null) => void;
  /** The page rests at `page`, the tabs `from` down: they glide to `to`. `done` says where they start from after, if they were stopped. */
  settle: (from: number, to: number, page: number, done: (finished: boolean, start: number) => void) => void;
  stop: () => void;
  /** They glide back in from wherever they are. */
  bringBack: (done: () => void) => void;
};
