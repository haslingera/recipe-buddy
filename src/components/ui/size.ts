import { controlHeight } from '@/theme';

export type ControlSize = 'default' | 'small';

/** The outline of a secondary button, and of an icon button beside one. */
export const outlineWidth = 1.5;

/**
 * What a size means in pixels. Default is the shared control height. Small is 36px, for dense lists. A control looks
 * the same on every device; a small one gets a larger touch area (`hitSlop`) instead of a larger look, so a finger
 * still reaches 44px. A Button, an IconButton and a Tappable of the same size are always the same height.
 */
export function controlMetrics(size: ControlSize) {
  const small = size === 'small';
  return {
    height: small ? 36 : controlHeight,
    /** Invisible extra touch area on each side. Only has an effect on iOS and Android. */
    hitSlop: small ? 4 : 0,
    /** An icon on its own, in an IconButton. */
    icon: small ? 18 : 22,
    /** An icon next to a label, in a Button. */
    inlineIcon: small ? 16 : 18,
    /** Space at the sides of a text or secondary button's label. */
    padding: small ? 14 : 20,
  };
}
