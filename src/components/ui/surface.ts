import { createContext, useContext } from 'react';

import { colors } from '@/theme';

import type { Interaction } from './interaction';

/**
 * What a control sits on. The hover of a control on the page is a lift, lighter than the beige. On a raised surface
 * (cream: frames, sheets, menus) a lighter fill would not show, so the hover there is a touch darker.
 */
export type Surface = 'page' | 'raised';

export const SurfaceContext = createContext<Surface>('page');

type Fills = { hovered: string; pressed: string };

export function fillsFor(surface: Surface): Fills {
  return { hovered: surface === 'raised' ? colors.hoverFillRaised : colors.hoverFill, pressed: colors.pressedFill };
}

/** The fills for the surface the control is on. */
export function useFills(): Fills {
  return fillsFor(useContext(SurfaceContext));
}

/** The background of a control in a state, or nothing when it is idle. */
export function fillStyle(state: Interaction, fills: Fills) {
  return state ? { backgroundColor: fills[state] } : null;
}
