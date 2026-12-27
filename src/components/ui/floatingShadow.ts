import { Platform } from 'react-native';

import { shadowAround } from '@/theme';

import { shadow } from './shadow';

/**
 * The shadows of what floats over the page above the tab bar (a docked line, its plus, `Button floating`, `AnswerDock`).
 * Android draws an elevation's shadow by its own rules and takes neither the opacity, the blur nor the offset from the
 * theme, so there these are drawn as a `boxShadow` (`shadowAround`) and look as they do on iOS and the web.
 */
export const floatingShadow = {
  bar: Platform.OS === 'android' ? shadowAround(shadow.floatingBar) : shadow.floatingBar,
  action: Platform.OS === 'android' ? shadowAround(shadow.floatingAction) : shadow.floatingAction,
};
