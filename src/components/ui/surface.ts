import { createContext, useContext } from 'react';

import { colors } from '@/theme';

import type { Interaction } from './interaction';

/**
 * What a control sits on. Normally the page. In a row that is already filled because the row is hovered (see
 * hoverGroup), a control at its end would not show its own hover, so there it takes the darker pressed fill. On a white
 * card (`ListGroup`) the fills are lighter, so a hovered card isn't the sheet's grey with only a faint edge around it.
 * On the frame (the tabs) they are darker than it.
 */
export type Surface = 'page' | 'filled' | 'card' | 'frame';

export const SurfaceContext = createContext<Surface>('page');

type Fills = { hovered: string; pressed: string };

export function fillsFor(surface: Surface): Fills {
  if (surface === 'filled') return { hovered: colors.pressedFill, pressed: colors.pressedFill };
  if (surface === 'card') return { hovered: colors.cardHoverFill, pressed: colors.hoverFill };
  if (surface === 'frame') return { hovered: colors.frameHoverFill, pressed: colors.framePressedFill };
  return { hovered: colors.hoverFill, pressed: colors.pressedFill };
}

/** The fills for the surface the control is on. */
export function useFills(): Fills {
  return fillsFor(useContext(SurfaceContext));
}

/** The background of a control in a state, or nothing when it is idle. */
export function fillStyle(state: Interaction, fills: Fills = fillsFor('page')) {
  return state ? { backgroundColor: fills[state] } : null;
}
