import { floating, motion } from '@/theme';

import { tabsAwayDrop } from './tabsAwayDrop';

// While they are away, the tabs and what floats over them are part of the page's end: over its last pixels
// they come up from under the window exactly as far as the page scrolls (docs/mocks/tabs-at-page-end.html). Where the
// browser can, it moves them along the scroll itself, in the same frame as the page; otherwise they follow the scroll
// events. Every one is tied from where it is, so a page flung to its end while they are still on their way out has them
// wait there until the page comes to them.

type Tied = { element: HTMLElement; from: number; along: Animation | null };
let tied: Tied[] | null = null;
let awaySince: number | null = null;

/** The furthest any of them goes: the tabs with the fade over them. */
const furthest = floating.barHeight + floating.gap + floating.fade;
/** Tied this long before the end once they are out, so the browser has it in time for a fling. */
const ahead = 600;

type Timeline = new (options: { source: Element; axis: 'block' }) => AnimationTimeline;

/** How far down a view is drawn now, whatever moves it. */
const shift = (element: HTMLElement) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42;

const nodeOf = (scroller: unknown) => {
  const view = scroller as { getScrollableNode?: () => HTMLElement } | HTMLElement | null;
  return (view && 'getScrollableNode' in view && view.getScrollableNode?.()) || (view as HTMLElement | null);
};

export function tieTabsToEnd(scroller: unknown, left: number) {
  const now = performance.now();
  awaySince ??= now;
  if (!tied) {
    const out = now - awaySince > motion.slow + 50;
    if (left > (out ? ahead : furthest)) return;
    const source = nodeOf(scroller);
    if (!source) return;
    const ScrollTimeline = (window as unknown as { ScrollTimeline?: Timeline }).ScrollTimeline;
    const timeline = ScrollTimeline ? new ScrollTimeline({ source, axis: 'block' }) : null;
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-tabs-move]'));
    // Read all, then write
    tied = elements.map((element) => ({ element, from: shift(element), along: null }));
    for (const view of tied) {
      view.element.style.transition = 'none';
      if (!timeline || view.from <= 0) continue;
      view.along = view.element.animate([{ transform: `translateY(${view.from}px)` }, { transform: 'translateY(0px)' }], {
        timeline,
        rangeStart: `calc(100% - ${view.from}px)`,
        rangeEnd: '100%',
        fill: 'both',
      } as KeyframeAnimationOptions);
    }
  }
  for (const { element, from, along } of tied) if (!along) element.style.transform = `translateY(${Math.min(from, left)}px)`;
}

/** How far down each piece goes when it is away. */
const wayOut = (element: HTMLElement) => tabsAwayDrop + (parseFloat(element.style.getPropertyValue('--tabs-further')) || 0);

/** How much of their way out the tabs have gone now (0 to 1), whatever moves them. */
export function tabsPart(): number {
  // Of them all: a piece that isn't drawn now (the empty place of a toast) says it hasn't moved
  const parts = Array.from(document.querySelectorAll<HTMLElement>('[data-tabs-move]'), (element) => shift(element) / wayOut(element));
  return Math.min(1, Math.max(0, ...parts));
}

/** Puts them `part` of their way out, along with the browser's own bar, but no further down than the page has `left` to scroll. */
export function tieTabsToBar(part: number, left: number) {
  if (!tied || tied.some(({ along }) => along)) {
    tied?.forEach(({ along }) => along?.cancel());
    tied = Array.from(document.querySelectorAll<HTMLElement>('[data-tabs-move]')).map((element) => ({ element, from: wayOut(element), along: null }));
    for (const { element } of tied) element.style.transition = 'none';
  }
  for (const { element, from } of tied) element.style.transform = `translateY(${Math.min(part * from, Math.max(0, left))}px)`;
}

export function untieTabs(change: () => void) {
  awaySince = null;
  const views = tied;
  tied = null;
  if (!views) return change();
  // Held where they are while what they belong to changes, then let go: their transition takes them on from there
  const at = views.map(({ element }) => shift(element));
  views.forEach(({ element, along }, index) => {
    along?.cancel();
    element.style.transform = `translateY(${at[index]}px)`;
  });
  change();
  views.forEach(({ element }) => shift(element));
  for (const { element } of views) {
    element.style.removeProperty('transition');
    element.style.removeProperty('transform');
  }
}
