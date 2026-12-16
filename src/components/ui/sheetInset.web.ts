import { pageWidth } from '@/theme';

import { useWindowWidth } from './useCompact';

/** The styled scrollbar's width where there is a mouse (`WebStyles`). */
export const scrollbarWidth = 12;
/** From this wide a page keeps a scrollbar's room on both sides, so its column stays centred whether it scrolls or not. */
export const gutterFrom = pageWidth + 2 * scrollbarWidth;

let measured: number | undefined;
/** The room a scrollbar takes here, as the browser draws it (0 where it floats over the page, as on a touch screen). */
function scrollbarRoom(): number {
  if (measured !== undefined) return measured;
  if (typeof document === 'undefined' || !document.body) return 0;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll';
  document.body.appendChild(probe);
  measured = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  return measured;
}

/**
 * How far in from the window's sides the sheet stops: the scrollbar's room a page keeps on both sides in a wide browser
 * (`scrollbar-gutter: stable both-edges`), which a scroll view's own content can't paint. So the sheet ends there with
 * its corners, the frame showing in that room and the scrollbar on it. 0 below `gutterFrom` and where scrollbars float.
 */
export function useSheetInset(): number {
  return useWindowWidth() >= gutterFrom ? scrollbarRoom() : 0;
}
