import { Platform, type ViewStyle } from 'react-native';

import { raisedAround, shadow } from '@/theme';

/**
 * `shadow.raised` for what fades in and out (`Toast`, `Sheet`). On Android an elevation's shadow lies under the whole view
 * and shows through as a grey frame while it is half transparent, so there the shadow is only drawn around it
 * (`raisedAround`). The elevation stays, as it also decides what is drawn on top there (a toast over the tab bar), with a
 * shadow of its own that can't be seen: transparent white, as `transparent` is 0, which React Native also takes for no
 * color at all, and that is black.
 */
export const fadingRaised: ViewStyle =
  Platform.OS === 'android' ? { ...raisedAround, elevation: shadow.raised.elevation, shadowColor: '#FFFFFF00' } : shadow.raised;
