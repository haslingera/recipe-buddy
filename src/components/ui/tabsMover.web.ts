import { staysIn } from '@/lib/tabsAway';
import { motion } from '@/theme';

import { tabsAwayCurve, tabsAwayDrop, tabsAwayParts, type TabsMover } from './tabsPlace';

// In a browser: the browser moves the tabs along the page's scroll itself, in the same frame as the page, where it can
// (a scroll timeline); in one that can't they follow the scroll events. Every view that moves registers itself.

type Timeline = new (options: { source: Element; axis: 'block' }) => AnimationTimeline;
type Moving = { element: HTMLElement; further: number; along: Animation | null; plays: Animation | null };

const views = new Set<Moving>();
let scroller: HTMLElement | null = null;
let timeline: AnimationTimeline | null = null;
let watching: ResizeObserver | null = null;
let start = staysIn;
let held = false;
let playing = 0;

const easing = `cubic-bezier(${tabsAwayCurve.join(', ')})`;
const pageEnd = () => (scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : 0);

/** How far down a view is with the tabs `down`. */
function moved(down: number, further: number) {
  const { inputRange, outputRange } = tabsAwayParts(further);
  const part = Math.min(1, Math.max(0, down / tabsAwayDrop));
  const next = Math.max(1, inputRange.findIndex((at) => at >= part));
  const [from, to] = [inputRange[next - 1], inputRange[next]];
  return outputRange[next - 1] + ((outputRange[next] - outputRange[next - 1]) * (part - from)) / (to - from);
}

/** The same with the page scrolled to `at`: at its end no further down than it has left. */
const placeAt = (at: number, end: number, further: number) => Math.min(moved(at - start, further), Math.max(0, end - at));

/** Every place along the scroll where a view's speed changes, as keyframes from the page's top to its end. */
function keyframes(end: number, further: number): Keyframe[] {
  const bends = tabsAwayParts(further).inputRange.map((part) => start + part * tabsAwayDrop);
  // Where the page's end begins to take it up
  let low = 0;
  let high = end;
  while (high - low > 0.05) {
    const middle = (low + high) / 2;
    if (moved(middle - start, further) < end - middle) low = middle;
    else high = middle;
  }
  const stops = [0, ...bends, low, end].filter((at) => at >= 0 && at <= end).sort((one, other) => one - other);
  return stops.map((at) => ({ offset: at / end, transform: `translateY(${placeAt(at, end, further)}px)` }));
}

/** Puts a view where it belongs along the page's scroll. */
function tie(view: Moving) {
  if (view.plays) return;
  const end = pageEnd();
  if (held || !scroller || start >= end) {
    view.along?.cancel();
    view.along = null;
    view.element.style.removeProperty('transform');
  } else if (timeline) {
    const frames = keyframes(end, view.further);
    if (view.along) (view.along.effect as KeyframeEffect).setKeyframes(frames);
    else view.along = view.element.animate(frames, { timeline, fill: 'both' } as KeyframeAnimationOptions);
  } else {
    view.element.style.transform = `translateY(${placeAt(scroller.scrollTop, end, view.further)}px)`;
  }
}

const tieAll = () => views.forEach(tie);

/** Moves every view from where it is `from` down to `to`, whatever the page does; `done` once it is there. */
function play(from: (view: Moving) => number, to: (view: Moving) => number, points: (view: Moving) => number[], duration: number, done: () => void) {
  const mine = ++playing;
  views.forEach((view) => {
    const path = [from(view), ...points(view), to(view)];
    view.plays?.cancel();
    view.plays = view.element.animate(path.map((down) => ({ transform: `translateY(${down}px)` })), { duration, easing, fill: 'both' });
  });
  // Not by one view's end: that view can go meanwhile, with the page it is part of
  setTimeout(() => {
    if (mine === playing) done();
  }, duration);
}

function letGo() {
  playing += 1;
  views.forEach((view) => {
    view.plays?.cancel();
    view.plays = null;
  });
}

let settled: { from: number; to: number; page: number; done: (finished: boolean, start: number) => void } | null = null;

export const tabsMover: TabsMover = {
  setPage(next) {
    const view = next as { getScrollableNode?: () => HTMLElement } | HTMLElement | null;
    const node = (view && 'getScrollableNode' in view && view.getScrollableNode?.()) || (view as HTMLElement | null);
    if (node === scroller) return;
    // A timeline belongs to one page's scroll
    views.forEach((each) => {
      each.along?.cancel();
      each.along = null;
    });
    scroller = node;
    const ScrollTimeline = (window as unknown as { ScrollTimeline?: Timeline }).ScrollTimeline;
    timeline = node && ScrollTimeline ? new ScrollTimeline({ source: node, axis: 'block' }) : null;
    // The keyframes are parts of the page's length
    watching?.disconnect();
    watching = node ? new ResizeObserver(tieAll) : null;
    if (node) [node, ...Array.from(node.children)].forEach((element) => watching?.observe(element));
    tieAll();
  },
  scrolled() {
    if (!timeline) tieAll();
  },
  setStart(at) {
    start = at;
    tieAll();
  },
  jumpTo(at, to) {
    settled = null;
    letGo();
    start = at;
    held = to !== null;
    // Held by `WebStyles`, by this mark on the document
    if (to) document.documentElement.dataset.tabsHeld = to;
    else delete document.documentElement.dataset.tabsHeld;
    tieAll();
  },
  settle(from, to, page, done) {
    settled = { from, to, page, done };
    const left = pageEnd() - page;
    const at = (view: Moving, part: number) => Math.min(left, moved(from + (to - from) * part, view.further));
    play((view) => at(view, 0), (view) => at(view, 1), (view) => [1, 2, 3, 4, 5, 6, 7].map((step) => at(view, step / 8)), motion.base, () => {
      settled = null;
      done(true, page - to);
      letGo();
      tieAll();
    });
  },
  stop() {
    if (!settled) return;
    const { from, to, page, done } = settled;
    settled = null;
    const playingView = Array.from(views).find((view) => view.plays);
    const part = playingView?.plays?.effect?.getComputedTiming().progress ?? 1;
    letGo();
    done(false, page - (from + (to - from) * part));
    tieAll();
  },
  bringBack(done) {
    const shift = new Map(Array.from(views, (view) => [view, new DOMMatrixReadOnly(getComputedStyle(view.element).transform).m42]));
    settled = null;
    play((view) => shift.get(view) ?? 0, () => 0, () => [], motion.slow, done);
  },
};

/** A view that moves with the tabs is there; gives back what takes it out again. */
export function registerTabsView(element: unknown, further: number): (() => void) | undefined {
  if (!(element instanceof HTMLElement)) return undefined;
  const view: Moving = { element, further, along: null, plays: null };
  views.add(view);
  tie(view);
  return () => {
    views.delete(view);
    view.plays?.cancel();
    view.along?.cancel();
    element.style.removeProperty('transform');
  };
}

/** On iOS and Android only (`tabsMover.ts`). */
export function tabsAwayMove(_further: number, _scroll: unknown): number {
  return 0;
}
