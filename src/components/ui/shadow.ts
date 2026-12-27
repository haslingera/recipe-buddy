import { Platform, type ViewStyle } from 'react-native';

import { shadow as designed } from '@/theme';

type Shadows = typeof designed;

/**
 * The theme's shadows as each platform draws them alike: the kit takes them from here, not from the theme. The theme's
 * radius is how far the blur reaches, as in CSS; iOS takes the blur's standard deviation instead, which is half of that,
 * and drew every shadow twice as wide (the timer chips' was cut off into a grey box).
 */
export const shadow: Shadows =
  Platform.OS === 'ios'
    ? (Object.fromEntries(
        Object.entries(designed).map(([name, style]) => [name, { ...style, shadowRadius: style.shadowRadius / 2 } satisfies ViewStyle]),
      ) as Shadows)
    : designed;
