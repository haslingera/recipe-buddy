import { Platform, type ViewStyle } from 'react-native';

import { shadowAround } from '@/theme';

import { shadow } from './shadow';

/**
 * The shadows of what fades in and out (`Toast`, `Sheet`, the timer chips, `SuggestionCard`). On Android an elevation's
 * shadow lies under the whole view and shows through as a grey frame while it is half transparent, so there the shadow is
 * only drawn around it (`shadowAround`). The elevation stays, as it also decides what is drawn on top there (a toast over
 * the tab bar), with a shadow of its own that can't be seen: transparent white, as `transparent` is 0, which React Native
 * also takes for no color at all, and that is black.
 */
function fading(from: (typeof shadow)[keyof typeof shadow]): ViewStyle {
  return Platform.OS === 'android' ? { ...shadowAround(from), elevation: from.elevation, shadowColor: '#FFFFFF00' } : from;
}

export const fadingShadow = { raised: fading(shadow.raised), chip: fading(shadow.chip) };
