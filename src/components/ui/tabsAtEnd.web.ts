import { motion } from '@/theme';

import { tabsAwayDrop, tabsAwayFurther } from './floating';

// While they are away, the tabs and what floats over them are part of the page's end: over its last pixels
// they come up from under the window exactly as far as the page scrolls (docs/mocks/tabs-at-page-end.html). Where the
// browser can, it moves them along the scroll itself, in the same frame as the page; otherwise they follow the scroll
// events. Every one is tied from where it is, so a page flung to its end while they are still on their way out has them
// wait there until the page comes to them.

/** `after`: how much of the way the view around it takes first (the tabs and the sheet's end, which go further inside it). */
type Tied = { element: HTMLElement; from: number; after: number; along: Animation | null };
let tied: Tied[] | null = null;
let awaySince: number | null = null;

/** The furthest any of them goes: the tabs and the sheet's end. */
const furthest = () => tabsAwayDrop + tabsAwayFurther;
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
    if (left > (out ? ahead : furthest())) return;
    const source = nodeOf(scroller);
    if (!source) return;
    const ScrollTimeline = (window as unknown as { ScrollTimeline?: Timeline }).ScrollTimeline;
    const timeline = ScrollTimeline ? new ScrollTimeline({ source, axis: 'block' }) : null;
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-tabs-move]'));
    // Read all, then write
    tied = elements.map((element) => ({ element, from: shift(element), after: element.dataset.tabsMove === 'further' ? shift(element.parentElement!) : 0, along: null }));
    for (const view of tied) {
      view.element.style.transition = 'none';
      if (!timeline || view.from <= 0) continue;
      view.along = view.element.animate([{ transform: `translateY(${view.from}px)` }, { transform: 'translateY(0px)' }], {
        timeline,
        rangeStart: `calc(100% - ${view.after + view.from}px)`,
        rangeEnd: `calc(100% - ${view.after}px)`,
        fill: 'both',
      } as KeyframeAnimationOptions);
    }
  }
  for (const { element, from, after, along } of tied) if (!along) element.style.transform = `translateY(${Math.max(0, Math.min(from, left - after))}px)`;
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
