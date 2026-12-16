import { pageWidth } from '@/theme';

/** The styled scrollbar's width where there is a mouse (`WebStyles`). */
export const scrollbarWidth = 12;
/** From this wide a page keeps a scrollbar's room on both sides, so its column stays centred whether it scrolls or not. */
export const gutterFrom = pageWidth + 2 * scrollbarWidth;

/**
 * How far in from the window's sides the sheet stops: the scrollbar's room a page keeps on both sides in a wide browser
 * (`scrollbar-gutter`), which a scroll view's own content can't paint. On iOS and Android scroll bars float, so always 0.
 */
export function useSheetInset(): number {
  return 0;
}
