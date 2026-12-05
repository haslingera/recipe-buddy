import { compactBelow } from '@/theme';

/** The window widths at which the app's layout changes (the same ones the screens use: 640px and 900px). */
export type Breakpoint = 'phone' | 'narrow' | 'wide';

export const wideFrom = 900;

export function breakpointOf(width: number): Breakpoint {
  if (width >= wideFrom) return 'wide';
  return width >= compactBelow ? 'narrow' : 'phone';
}
