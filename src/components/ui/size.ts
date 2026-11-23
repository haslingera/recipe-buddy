import { controlHeight } from '@/theme';

import { hasTouch } from './interaction';

export type ControlSize = 'default' | 'small';

/**
 * What a size means in pixels. Default is the shared control height. Small is 36px with a mouse, for dense lists;
 * with a finger it stays 44px, the smallest comfortable target. A Button, an IconButton and a Tappable of the
 * same size are always the same height.
 */
export function controlMetrics(size: ControlSize) {
  const small = size === 'small';
  return {
    height: small ? (hasTouch ? 44 : 36) : controlHeight,
    /** An icon on its own, in an IconButton. */
    icon: small ? 18 : 22,
    /** An icon next to a label, in a Button. */
    inlineIcon: small ? 16 : 18,
    /** Space at the sides of a text or secondary button's label. */
    padding: small ? 14 : 20,
  };
}
