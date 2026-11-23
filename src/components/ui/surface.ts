import { createContext, useContext } from 'react';

import { colors } from '@/theme';

import type { Interaction } from './interaction';

/**
 * What a control sits on. Normally the page. In a row that is already filled because the row is hovered (see
 * hoverGroup), a control at its end would not show its own hover, so there it takes the darker pressed fill.
 */
export type Surface = 'page' | 'filled';

export const SurfaceContext = createContext<Surface>('page');

type Fills = { hovered: string; pressed: string };

export function fillsFor(surface: Surface): Fills {
  return surface === 'filled'
    ? { hovered: colors.pressedFill, pressed: colors.pressedFill }
    : { hovered: colors.hoverFill, pressed: colors.pressedFill };
}

/** The fills for the surface the control is on. */
export function useFills(): Fills {
  return fillsFor(useContext(SurfaceContext));
}

/** The background of a control in a state, or nothing when it is idle. */
export function fillStyle(state: Interaction, fills: Fills = fillsFor('page')) {
  return state ? { backgroundColor: fills[state] } : null;
}
